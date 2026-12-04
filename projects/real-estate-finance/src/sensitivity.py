"""Scenario and two-variable sensitivities reuse the complete model."""
from __future__ import annotations
from typing import Any
from .cashflow import DEFAULTS, model
from .optimisation import summary


def scenarios(inputs: dict[str, Any], macro: dict[str, float]) -> list[dict[str, Any]]:
    p = DEFAULTS | inputs
    definitions = [
        ("Upside", -0.005, -0.005, 0.05, 0.03, 0, 0, 0),
        ("Current base", 0, 0, p["vacancy"], p["rental_growth"], 0, 0, 0),
        ("Stress", 0.01, 0.015, 0.18, 0.0, 0.10, 0, 0),
        ("Severe combined", 0.02, 0.03, 0.30, -0.01, 0.25, 2, 0.015),
    ]
    return [scenario(p, macro, name, treasury, cd, vacancy, growth, overrun, delay, expansion)
            for name, treasury, cd, vacancy, growth, overrun, delay, expansion in definitions]


def scenario(p: dict[str, Any], macro: dict[str, float], name: str, treasury: float, cd: float, vacancy: float, growth: float, overrun: float, delay: int, expansion: float) -> dict[str, Any]:
    q = p | {"vacancy": vacancy, "rental_growth": growth, "construction_cost": p["construction_cost"] * (1 + overrun),
             "other_cost": p["other_cost"] * (1 + overrun), "delay_years": min(10, p["delay_years"] + delay),
             "going_cap": (p["going_cap"] or macro["treasury"] + p["property_premium"]) + treasury,
             "exit_cap": (p["exit_cap"] or macro["treasury"] + p["property_premium"]) + treasury + expansion}
    q["going_cap"], q["exit_cap"] = max(0.005, q["going_cap"]), max(0.005, q["exit_cap"])
    result = model(q, macro | {"cd": max(0, macro["cd"] + cd)})
    return {"name": name, **summary(result)}


def sensitivities(inputs: dict[str, Any], macro: dict[str, float]) -> list[dict[str, Any]]:
    p = DEFAULTS | inputs
    base = model(p, macro)
    defs = [("Property value", "going_cap", "vacancy", "property_value", 0.005, 0.03),
            ("Equity return", "exit_cap", "rental_growth", "equity_irr", 0.005, 0.01),
            ("Debt coverage", "fixed_rate", "vacancy", "min_dscr", 0.01, 0.03),
            ("Development feasibility", "land_cost", "overrun", "equity_npv", 5e9, 0.10),
            ("Capital structure", "ltc", "fixed_rate", "equity_irr", 0.10, 0.01)]
    maps = []
    for title, xkey, ykey, output, dx, dy in defs:
        centres = {**p, "going_cap": base["going_cap"], "exit_cap": base["exit_cap"], "fixed_rate": base["senior_rate"], "overrun": 0}
        def axis(k: str, d: float) -> list[float]:
            values = [centres[k] + i * d for i in range(-2, 3)]
            if k in ("vacancy", "ltc"):
                return sorted(set(min(0.95 - p["mezz_ltc"] if k == "ltc" else 1, max(0, v)) for v in values))
            if k in ("going_cap", "exit_cap", "fixed_rate", "land_cost"):
                return sorted(set(max(0.005 if "cap" in k else 0, v) for v in values))
            return values
        xs, ys = axis(xkey, dx), axis(ykey, dy)
        cells = []
        for y in ys:
            row = []
            for x in xs:
                q = p | {xkey: x, ykey: y}
                if "fixed_rate" in (xkey, ykey):
                    q["rate_type"] = "fixed"
                if ykey == "overrun":
                    q["construction_cost"] *= 1 + y
                row.append(model(q, macro)[output])
            cells.append(row)
        maps.append({"title": title, "xkey": xkey, "ykey": ykey, "output": output, "xs": xs, "ys": ys, "values": cells, "base_x": centres[xkey], "base_y": centres[ykey]})
    return maps
