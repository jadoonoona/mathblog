"""Paired 12-month rate-change bootstrap, applied once for the whole scenario."""
from __future__ import annotations
import math
from typing import Any
import numpy as np
from scipy.stats import spearmanr
from .cashflow import DEFAULTS, model


class Random:
    """Portable LCG + Box-Muller, also implemented in TypeScript for reproducibility."""
    def __init__(self, seed: int):
        self.state = seed & 0xffffffff

    def uniform(self) -> float:
        self.state = (1664525 * self.state + 1013904223) & 0xffffffff
        return (self.state + 0.5) / 4294967296

    def normal(self) -> float:
        return math.sqrt(-2 * math.log(self.uniform())) * math.cos(2 * math.pi * self.uniform())


def bootstrap_pairs(history: list[dict[str, Any]]) -> list[list[float]]:
    """Match by calendar month, never by row offset across missing observations."""
    by_month = {r["date"][:7]: r for r in history}
    pairs = []
    for month, row in sorted(by_month.items()):
        prior = by_month.get(f"{int(month[:4])-1:04d}{month[4:]}")
        if prior:
            values = [row[k] - prior[k] for k in ("treasury", "cd")]
            if all(math.isfinite(v) for v in values):
                pairs.append(values)
    if len(pairs) < 24:
        raise ValueError("At least 24 valid paired 12-month changes are required")
    return pairs


def simulate(inputs: dict[str, Any], macro: dict[str, float], history: list[dict[str, Any]]) -> dict[str, Any]:
    """Recalculate every cash flow for every draw; bounded subjective risks are independent."""
    p = DEFAULTS | inputs
    base = model(p, macro)
    pairs = bootstrap_pairs(history)
    rng = Random(int(p["seed"]))
    samples = []
    bounded = lambda x, low, high: max(low, min(high, x))
    for _ in range(int(p["iterations"])):
        shock = pairs[int(rng.uniform() * len(pairs))]
        growth = bounded(p["rental_growth"] + p["growth_sd"] * rng.normal(), -0.15, 0.15)
        vacancy = bounded(p["vacancy"] + p["vacancy_sd"] * rng.normal(), 0, 1)
        overrun = bounded(p["overrun_mean"] + p["overrun_sd"] * rng.normal(), 0, 1)
        delay = 1 if rng.uniform() < p["delay_probability"] else 0
        premium = bounded(p["property_premium"] + p["premium_sd"] * rng.normal(), 0.001, 0.15)
        exit_noise = p["exit_cap_sd"] * rng.normal()
        q = p | {"rental_growth": growth, "vacancy": vacancy, "construction_cost": p["construction_cost"] * (1 + overrun),
                 "other_cost": p["other_cost"] * (1 + overrun), "delay_years": min(10, p["delay_years"] + delay),
                 "going_cap": max(0.005, base["going_cap"] + shock[0] + premium - p["property_premium"]),
                 "exit_cap": max(0.005, base["exit_cap"] + shock[0] + premium - p["property_premium"] + exit_noise)}
        rate = max(0, macro["cd"] + shock[1])
        r = model(q, macro | {"cd": rate})
        samples.append({"equity_irr": r["equity_irr"], "equity_npv": r["equity_npv"],
                        "nominal_loss": r["invested_equity"] - r["distributions"], "invested_equity": r["invested_equity"], "distributions": r["distributions"],
                        "min_dscr": r["min_dscr"], "ltv": r["ltv"], "shortfall": r["shortfall"],
                        "cd": rate, "treasury_shock": shock[0], "cd_shock": shock[1], "growth": growth, "vacancy": vacancy,
                        "overrun": overrun, "delay": delay, "premium": premium, "exit_cap": q["exit_cap"]})
    valid = [s["equity_irr"] for s in samples if s["equity_irr"] is not None]
    probability = lambda predicate: sum(bool(predicate(s)) for s in samples) / len(samples)
    # Positive part of nominal invested-capital loss, KRW. ES = mean worst ceil(5% * n) losses.
    losses = sorted([max(0, s["nominal_loss"]) for s in samples])
    tail = max(1, math.ceil(0.05 * len(samples)))
    result = {"iterations": len(samples), "seed": p["seed"], "undefined_irr": len(samples) - len(valid),
              "mean_irr": float(np.mean(valid)) if valid else None, "median_irr": float(np.median(valid)) if valid else None,
              "sd_irr": float(np.std(valid)) if valid else None,
              "percentiles": {str(k): float(np.percentile(valid, k)) if valid else None for k in (5, 25, 50, 75, 95)},
              "probabilities": {"nominal_loss": probability(lambda s: s["nominal_loss"] > 0), "negative_npv": probability(lambda s: s["equity_npv"] < 0),
                                "below_target": probability(lambda s: s["equity_irr"] is not None and s["equity_irr"] < p["target_irr"]),
                                "dscr_1": probability(lambda s: s["min_dscr"] is not None and s["min_dscr"] < 1),
                                "dscr_125": probability(lambda s: s["min_dscr"] is not None and s["min_dscr"] < 1.25),
                                "ltv_70": probability(lambda s: s["ltv"] is None or s["ltv"] > 0.70), "shortfall": probability(lambda s: s["shortfall"] > 1)},
              "var95": float(np.percentile(losses, 95)), "es95": float(np.mean(losses[-tail:])), "samples": samples}
    drivers = []
    for key in ("cd_shock", "treasury_shock", "growth", "vacancy", "overrun", "delay", "premium", "exit_cap"):
        xs, ys = [s[key] for s in samples], [s["equity_npv"] for s in samples]
        rho = float(spearmanr(xs, ys).statistic) if len(set(xs)) > 1 and len(set(ys)) > 1 else 0.0
        drivers.append({"driver": key, "rho": rho})
    result["drivers"] = sorted(drivers, key=lambda x: -abs(x["rho"]))
    return result
