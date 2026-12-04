"""Financing views of the shared model."""
from typing import Any
from .cashflow import model


def sources_uses(inputs: dict[str, Any], macro: dict[str, float]) -> dict[str, float]:
    """Debt sources include capitalised interest; equity balances total project uses."""
    r = model(inputs, macro)
    return {"debt": r["completion_debt"], "equity": r["funding_equity"], "sources": r["completion_debt"] + r["funding_equity"], "uses": r["total_cost"]}
