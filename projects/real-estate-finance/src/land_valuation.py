"""Residual land valuation with all financing and investor constraints."""
from __future__ import annotations
from typing import Any
from .cashflow import DEFAULTS, model


def residual_land(inputs: dict[str, Any], macro: dict[str, float]) -> dict[str, Any]:
    """Check monotonic constraint margins on a grid, then bisect the boundary."""
    p = DEFAULTS | inputs
    def evaluate(price: float) -> tuple[dict[str, Any], list[float]]:
        r = model(p | {"land_cost": price}, macro)
        margins = [r["equity_irr"] - p["target_irr"] if r["equity_irr"] is not None else -100,
                   (r["min_dscr"] - p["min_dscr"]) if r["min_dscr"] is not None else (1 if r["completion_debt"] == 0 else -100),
                   p["max_ltv"] - r["ltv"] if r["ltv"] is not None else -100,
                   (r["net_exit"] - r["exit_debt"]) / max(1, r["eligible_cost"])]
        return r, margins
    upper = max(p["land_cost"] * 2, p["construction_cost"] + p["other_cost"], 1e9)
    for _ in range(15):
        if not evaluate(upper)[0]["feasible"]:
            break
        upper *= 2
    grid = [(upper * i / 100, *evaluate(upper * i / 100)) for i in range(101)]
    monotone = all(all(b <= a + 1e-8 for a, b in zip(grid[i][2], grid[i + 1][2])) for i in range(100))
    feasible = [item for item in grid if item[1]["feasible"]]
    if not feasible:
        return {"maximum": None, "discount": None, "per_pyeong": None, "binding": "No feasible land price on the search grid", "method": "grid", "search_upper": upper}
    lo = feasible[-1][0]
    hi = min(upper, lo + upper / 100)
    if monotone:
        for _ in range(60):
            mid = (lo + hi) / 2
            if evaluate(mid)[0]["feasible"]:
                lo = mid
            else:
                hi = mid
    r, margins = evaluate(lo)
    binding = ["Target equity IRR", "Minimum DSCR", "Maximum LTV", "Exit repayment"][min(range(4), key=lambda i: abs(margins[i]))]
    return {"maximum": lo, "discount": max(0, p["land_cost"] - lo), "per_pyeong": lo / p["site_area"] if p["site_area"] else None,
            "binding": binding, "method": "bisection after monotonic grid check" if monotone else "grid only; monotonicity not established; resolution = upper bound / 100",
            "search_upper": upper, "search_capped": r["feasible"] and lo >= upper}
