"""Property valuation views, using the central cash flow engine."""
from typing import Any
from .cashflow import model


def valuation(inputs: dict[str, Any], macro: dict[str, float]) -> dict[str, Any]:
    """Return distinct completion value, completion DCF and time-zero DCF."""
    r = model(inputs, macro)
    return {k: r[k] for k in ("noi", "property_value", "completion_dcf", "present_dcf", "terminal_value")}
