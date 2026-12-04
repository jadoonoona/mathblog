"""Rule-based educational feasibility, not appraisal or credit approval."""
from typing import Any
from .cashflow import model


def decision(inputs: dict[str, Any], macro: dict[str, float]) -> dict[str, Any]:
    r = model(inputs, macro)
    if not r["feasible"]:
        status = "Fail"
    elif (r["min_dscr"] is not None and r["min_dscr"] < inputs.get("min_dscr", 1.25) + 0.1) or (r["ltv"] is not None and r["ltv"] > inputs.get("max_ltv", 0.7) - 0.05):
        status = "Conditional"
    else:
        status = "Pass"
    return {"status": status, "constraints": r["constraints"]}
