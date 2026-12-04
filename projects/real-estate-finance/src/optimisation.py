"""Capital structures evaluated with the complete development model."""
from __future__ import annotations
from typing import Any
from .cashflow import DEFAULTS, model

SUMMARY_KEYS = ("property_value", "completion_dcf", "total_cost", "funding_equity", "total_interest", "project_irr", "equity_irr", "project_npv", "equity_npv", "ltv", "min_dscr", "shortfall", "completion_debt", "exit_coverage")


def summary(result: dict[str, Any]) -> dict[str, Any]:
    return {k: result[k] for k in SUMMARY_KEYS}


def optimise(inputs: dict[str, Any], macro: dict[str, float]) -> dict[str, Any]:
    """Grid search. Objectives are selected independently; ties prefer lower LTC."""
    p = DEFAULTS | inputs
    step = p["ltc_step"]
    if not 0.001 <= step <= 0.85:
        raise ValueError("LTC step must be between 0.1% and 85%")
    ceiling = min(0.85, 0.95 - p["mezz_ltc"])
    levels = sorted(set([round(i * step, 10) for i in range(int(ceiling / step) + 1)] + [ceiling]))
    points = []
    for ltc in levels:
        r = model(p | {"ltc": ltc}, macro)
        points.append(summary(r) | {"ltc": ltc, "feasible": r["feasible"]})
    feasible = [r for r in points if r["feasible"]]
    return {"points": points, "feasible_count": len(feasible),
            "max_debt": max(feasible, key=lambda x: x["completion_debt"]) if feasible else None,
            "max_irr": max(feasible, key=lambda x: x["equity_irr"]) if feasible else None,
            "max_npv": max(feasible, key=lambda x: x["equity_npv"]) if feasible else None,
            "min_equity": min(feasible, key=lambda x: x["funding_equity"]) if feasible else None}
