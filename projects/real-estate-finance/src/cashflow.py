"""Annual KRW cash flows. See README for timing and financing conventions."""
from __future__ import annotations

import json
import math
from pathlib import Path
from typing import Any

CONFIG = json.loads((Path(__file__).parents[1] / "config.json").read_text())
DEFAULTS = CONFIG["assumptions"]


def npv(rate: float, flows: list[float]) -> float:
    """NPV at time zero, including the time-zero cash flow."""
    return sum(v / (1 + rate) ** t for t, v in enumerate(flows))


def irr(flows: list[float]) -> float | None:
    """Unique conventional IRR; ambiguous sign patterns deliberately return None."""
    signs = [1 if v > 0 else -1 for v in flows if abs(v) > 1e-5]
    if not signs or signs[0] != -1 or signs[-1] != 1 or sum(a != b for a, b in zip(signs, signs[1:])) != 1:
        return None
    lo, hi = -0.999, 1.0
    while npv(hi, flows) > 0 and hi < 1024:
        hi *= 2
    if npv(lo, flows) * npv(hi, flows) > 0:
        return None
    for _ in range(90):
        mid = (lo + hi) / 2
        if npv(mid, flows) > 0:
            lo = mid
        else:
            hi = mid
    return (lo + hi) / 2


def validate(p: dict[str, Any], macro: dict[str, float]) -> None:
    """Reject invalid assumptions instead of allowing NaN/Infinity into public outputs."""
    for k, default in DEFAULTS.items():
        if isinstance(default, (int, float)) and not isinstance(default, bool):
            if not isinstance(p[k], (float, int)) or not math.isfinite(p[k]):
                raise ValueError(f"{k}: enter a finite number")
    for k in ("vacancy", "opex_ratio", "ltc", "mezz_ltc", "selling_cost", "contingency", "financing_fee", "delay_probability", "max_ltv"):
        if not 0 <= p[k] <= 1:
            raise ValueError(f"{k}: must be between 0 and 1")
    if p["ltc"] + p["mezz_ltc"] > 0.95 + 1e-12:
        raise ValueError("Combined senior and mezzanine LTC must not exceed 95%")
    for k in ("rentable_area", "land_cost", "construction_cost", "other_cost", "monthly_rent", "liquidity_reserve", "parking_income", "other_income", "annual_capex", "annual_leasing", "site_area", "growth_sd", "vacancy_sd", "overrun_sd", "premium_sd", "exit_cap_sd", "min_dscr"):
        if p[k] < 0:
            raise ValueError(f"{k}: cannot be negative")
    for k in ("construction_years", "holding_years", "amortisation_years"):
        if not 1 <= p[k] <= 40 or int(p[k]) != p[k]:
            raise ValueError(f"{k}: use whole years between 1 and 40")
    if not 0 <= p["delay_years"] <= 10 or int(p["delay_years"]) != p["delay_years"]:
        raise ValueError("delay_years: use whole years between 0 and 10")
    for k in ("rental_growth", "project_discount", "equity_discount", "target_irr"):
        if p[k] <= -0.95 or p[k] > 2:
            raise ValueError(f"{k}: outside supported range (-95%, 200%]")
    for k in ("base", "treasury", "cd"):
        if k not in macro or not math.isfinite(macro[k]):
            raise ValueError("Missing or invalid macroeconomic benchmark")
    if p["rate_type"] not in ("fixed", "floating") or p["repayment"] not in ("interest-only", "amortising"):
        raise ValueError("Invalid debt convention")
    if not isinstance(p["capitalise_interest"], bool):
        raise ValueError("capitalise_interest must be boolean")
    weights = p["construction_draws"]
    if len(weights) != p["construction_years"] or any(not math.isfinite(x) or x < 0 for x in weights) or sum(weights) <= 0:
        raise ValueError("Draw schedule needs one non-negative weight per construction year and a positive total")
    if not 1 <= p["iterations"] <= 20000 or int(p["iterations"]) != p["iterations"]:
        raise ValueError("iterations: use an integer between 1 and 20,000")
    if int(p["seed"]) != p["seed"] or not 0 <= p["seed"] <= 4294967295:
        raise ValueError("seed: use an unsigned 32-bit integer")
    if not 0.001 <= p["ltc_step"] <= 0.85:
        raise ValueError("ltc_step: use 0.1% to 85%")


def _calculate_model(inputs: dict[str, Any] | None, macro: dict[str, float]) -> dict[str, Any]:
    """Recalculate valuation, financing, annual project/equity cash flows and constraints."""
    p = DEFAULTS | (inputs or {})
    validate(p, macro)
    cap = p["going_cap"] or macro["treasury"] + p["property_premium"]
    exit_cap = p["exit_cap"] or macro["treasury"] + p["property_premium"]
    if min(cap, exit_cap) <= 0:
        raise ValueError("Going-in and exit capitalisation rates must be positive (0 selects benchmark + premium)")
    sr = p["fixed_rate"] if p["rate_type"] == "fixed" else macro["cd"] + p["senior_spread"]
    mr = p["fixed_rate"] + p["mezz_spread"] - p["senior_spread"] if p["rate_type"] == "fixed" else macro["cd"] + p["mezz_spread"]
    if min(sr, mr) < 0:
        raise ValueError("Debt rates must be non-negative")
    c = int(p["construction_years"] + p["delay_years"])
    h = int(p["holding_years"])
    costs = (p["construction_cost"] + p["other_cost"]) * (1 + p["contingency"])
    eligible = p["land_cost"] + costs
    facility, mezz = eligible * p["ltc"], eligible * p["mezz_ltc"]
    fees = (facility + mezz) * p["financing_fee"]
    weights = [w / sum(p["construction_draws"]) for w in p["construction_draws"]]
    gross = p["rentable_area"] * p["monthly_rent"] * 12
    vacancy_loss = gross * p["vacancy"]
    egi = gross - vacancy_loss + p["parking_income"] + p["other_income"]
    opex = egi * p["opex_ratio"]
    noi = egi - opex
    value = noi / cap
    senior, junior = p["land_cost"] * p["ltc"], p["land_cost"] * p["mezz_ltc"]
    initial_draw = senior + junior
    rows = [{"year": 0, "phase": "Acquisition", "development": p["land_cost"], "debt_draw": initial_draw,
             "interest": 0.0, "capitalised_interest": 0.0, "fees": fees, "noi": 0.0, "capex": 0.0,
             "debt_service": 0.0, "principal": 0.0, "exit": 0.0, "balloon": 0.0,
             "balance": initial_draw, "senior_balance": senior, "mezz_balance": junior,
             "project_cf": -p["land_cost"], "equity_cf": -p["land_cost"] + initial_draw - fees - p["liquidity_reserve"], "dscr": None, "icr": None}]
    construction_interest = 0.0
    for t in range(1, c + 1):
        spend = costs * weights[t - 1] if t <= len(weights) else 0.0
        sd, md = spend * p["ltc"], spend * p["mezz_ltc"]
        si, mi = (senior + sd / 2) * sr, (junior + md / 2) * mr
        interest = si + mi
        construction_interest += interest
        capitalised = interest if p["capitalise_interest"] else 0.0
        senior += sd + (si if p["capitalise_interest"] else 0)
        junior += md + (mi if p["capitalise_interest"] else 0)
        rows.append({"year": t, "phase": "Construction" if spend else "Delay", "development": spend,
                     "debt_draw": sd + md, "interest": interest, "capitalised_interest": capitalised, "fees": 0.0,
                     "noi": 0.0, "capex": 0.0, "debt_service": interest - capitalised, "principal": 0.0,
                     "exit": 0.0, "balloon": 0.0, "balance": senior + junior, "senior_balance": senior, "mezz_balance": junior,
                     "project_cf": -spend, "equity_cf": -spend + sd + md - interest + capitalised, "dscr": None, "icr": None})
    completion_debt = senior + junior
    senior_amort, junior_amort = senior / p["amortisation_years"], junior / p["amortisation_years"]
    terminal = noi * (1 + p["rental_growth"]) ** h / exit_cap
    net_exit = terminal * (1 - p["selling_cost"])
    op_flows, dscrs, icrs = [], [], []
    exit_debt = 0.0
    for j in range(1, h + 1):
        n = noi * (1 + p["rental_growth"]) ** (j - 1)
        interest = senior * sr + junior * mr
        sp = min(senior, senior_amort) if p["repayment"] == "amortising" else 0.0
        mp = min(junior, junior_amort) if p["repayment"] == "amortising" else 0.0
        principal = sp + mp
        senior, junior = max(0.0, senior - sp), max(0.0, junior - mp)
        service = interest + principal
        dscr = n / service if service > 0 else None
        icr = n / interest if interest > 0 else None
        if dscr is not None:
            dscrs.append(dscr)
        if icr is not None:
            icrs.append(icr)
        capex = p["annual_capex"] + p["annual_leasing"]
        op = n - capex
        op_flows.append(op)
        sale = net_exit if j == h else 0.0
        balloon = senior + junior if j == h else 0.0
        if j == h:
            exit_debt = balloon
            senior, junior = 0.0, 0.0
        rows.append({"year": c + j, "phase": "Exit" if j == h else "Operation", "development": 0.0,
                     "debt_draw": 0.0, "interest": interest, "capitalised_interest": 0.0, "fees": 0.0,
                     "noi": n, "capex": capex, "debt_service": service, "principal": principal,
                     "exit": sale, "balloon": balloon, "balance": senior + junior, "senior_balance": senior, "mezz_balance": junior,
                     "project_cf": op + sale, "equity_cf": op - service + sale - balloon + (p["liquidity_reserve"] if j == h else 0), "dscr": dscr, "icr": icr})
    for row in rows:
        growth_factor = (1 + p["rental_growth"]) ** (row["year"] - c - 1) if row["year"] > c else 0.0
        row.update({"gross_rent": gross * growth_factor, "vacancy_loss": vacancy_loss * growth_factor,
                    "egi": egi * growth_factor, "opex": opex * growth_factor})
    project = [r["project_cf"] for r in rows]
    equity = [r["equity_cf"] for r in rows]
    invested = -sum(min(0, f) for f in equity)
    distributions = sum(max(0, f) for f in equity)
    total_cost = eligible + fees + construction_interest + p["liquidity_reserve"]
    completion_dcf = sum(f / (1 + p["project_discount"]) ** (i + 1) for i, f in enumerate(op_flows)) + net_exit / (1 + p["project_discount"]) ** h
    equity_irr, project_irr = irr(equity), irr(project)
    warnings = []
    if equity_irr is None or project_irr is None:
        warnings.append("IRR undefined or ambiguous: cash flows lack a unique conventional sign change.")
    if p["capitalise_interest"] and completion_debt:
        warnings.append("Capitalised construction interest increases debt above the base LTC commitment; additional lender approval is assumed.")
    if p["repayment"] == "interest-only" and completion_debt:
        warnings.append("Operating DSCR covers interest only; balloon repayment is assessed separately at exit.")
    ltv = completion_debt / value if value > 0 else (None if completion_debt else 0.0)
    min_dscr = min(dscrs) if dscrs else None
    shortfall = max(0.0, exit_debt - net_exit)
    constraints = {"return": equity_irr is not None and equity_irr >= p["target_irr"],
                   "dscr": completion_debt == 0 or (min_dscr is not None and min_dscr >= p["min_dscr"]),
                   "ltv": ltv is not None and ltv <= p["max_ltv"], "exit": shortfall < 1.0}
    initial_service = rows[c + 1]["debt_service"]
    rental_capacity = gross * (1 - p["opex_ratio"])
    extra_noi = (p["parking_income"] + p["other_income"]) * (1 - p["opex_ratio"])
    required_noi = initial_service + p["annual_capex"] + p["annual_leasing"]
    rent_denominator = p["rentable_area"] * 12 * (1 - p["vacancy"]) * (1 - p["opex_ratio"])
    # Required net exit proceeds for equity NPV = 0 at the investor hurdle.
    hurdle_pv = npv(p["target_irr"], equity) - net_exit / (1 + p["target_irr"]) ** (c + h)
    required_exit = -hurdle_pv * (1 + p["target_irr"]) ** (c + h)
    return {"gross_rent": gross, "vacancy_loss": vacancy_loss, "egi": egi, "opex": opex, "noi": noi,
            "going_cap": cap, "exit_cap": exit_cap, "senior_rate": sr, "mezz_rate": mr,
            "property_value": value, "completion_dcf": completion_dcf, "present_dcf": completion_dcf / (1 + p["project_discount"]) ** c,
            "terminal_value": terminal, "net_exit": net_exit, "eligible_cost": eligible,
            "total_cost": total_cost, "fees": fees, "construction_interest": construction_interest,
            "total_interest": sum(r["interest"] for r in rows), "senior_commitment": facility, "mezz_commitment": mezz,
            "completion_debt": completion_debt, "funding_equity": total_cost - completion_debt,
            "invested_equity": invested, "distributions": distributions, "ltc": completion_debt / eligible if eligible else 0,
            "ltv": ltv, "min_dscr": min_dscr, "min_icr": min(icrs) if icrs else None,
            "debt_yield": noi / completion_debt if completion_debt else None,
            "exit_debt": exit_debt, "exit_coverage": net_exit / exit_debt if exit_debt else None,
            "shortfall": shortfall, "project_irr": project_irr, "equity_irr": equity_irr,
            "project_npv": npv(p["project_discount"], project), "equity_npv": npv(p["equity_discount"], equity),
            "equity_multiple": distributions / invested if invested else None,
            "return_on_cost": noi / eligible if eligible else None, "development_profit": value - eligible,
            "development_margin": (value - eligible) / value if value else None,
            "cash_on_cash": (op_flows[0] - initial_service) / invested if invested else None,
            "profit_on_equity": (distributions - invested) / invested if invested else None,
            "break_even_rent": max(0, required_noi - extra_noi) / rent_denominator if rent_denominator else None,
            "break_even_occupancy": max(0, required_noi - extra_noi) / rental_capacity if rental_capacity else None,
            "break_even_exit_cap": noi * (1 + p["rental_growth"]) ** h * (1 - p["selling_cost"]) / required_exit if required_exit > 0 else None,
            "constraints": constraints, "feasible": all(constraints.values()), "warnings": warnings, "rows": rows}


def model(inputs: dict[str, Any] | None, macro: dict[str, float]) -> dict[str, Any]:
    """Validate all numeric outputs, including overflow from extreme finite inputs."""
    def finite(value: Any) -> bool:
        if isinstance(value, (int, float)):
            return math.isfinite(value)
        if isinstance(value, dict):
            return all(finite(v) for v in value.values())
        if isinstance(value, list):
            return all(finite(v) for v in value)
        return True
    try:
        result = _calculate_model(inputs, macro)
    except (OverflowError, ZeroDivisionError):
        raise ValueError("Assumptions exceed numerical limits; reduce extreme input values") from None
    if not finite(result):
        raise ValueError("Assumptions produce non-finite financial outputs; reduce extreme input values")
    return result
