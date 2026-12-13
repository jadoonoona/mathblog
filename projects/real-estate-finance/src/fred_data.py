"""Native-frequency FRED observations and an explicitly relabelled Korean rate model."""
from __future__ import annotations

from datetime import datetime, timezone
import json
import math
from pathlib import Path
import re
from time import perf_counter
from typing import Any

import pandas as pd

from .fred_client import FredClient, FredError

CATALOG = json.loads((Path(__file__).resolve().parents[1] / "fred-series.json").read_text())
ALIGNMENT = "FRED monthly Korean call/interbank, 3-month interbank and 10-year government rates; common observation months only. No interpolation. These are not the BOK policy rate, verified CD 91-day or 3-year Treasury series."


def clean(rows: list[dict[str, Any]], start: str, end: str) -> list[dict[str, Any]]:
    values = {}
    for row in rows:
        try:
            date = datetime.strptime(str(row["date"]), "%Y-%m-%d").strftime("%Y-%m-%d")
            if not start <= date <= end:
                raise FredError("FRED observation is outside the requested window")
            if row.get("value") in (None, "", "."):
                continue
            value = float(row["value"])
            if not math.isfinite(value):
                raise FredError("FRED observation is not finite")
            if date in values and values[date] != value:
                raise FredError("FRED returned conflicting duplicate observations")
            values[date] = value
        except (KeyError, TypeError, ValueError):
            raise FredError("FRED observation failed date or value validation") from None
    if not values:
        raise FredError("FRED returned no usable observations")
    return [{"date": date, "value": value} for date, value in sorted(values.items())]


def year_over_year(observations: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Match the same calendar period a year earlier, including gaps; never shift rows."""
    lookup = {r["date"]: r["value"] for r in observations}
    result = []
    for row in observations:
        date = row["date"]
        previous = lookup.get(f"{int(date[:4]) - 1:04d}" + date[4:])
        if previous is not None and previous > 0:
            result.append({"date": date, "value": 100 * (row["value"] / previous - 1)})
    return result


def collect(as_of: str | None = None, client: FredClient | None = None) -> dict[str, Any]:
    started = perf_counter()
    client = client or FredClient()
    today = pd.Timestamp(as_of or datetime.now(timezone.utc).date())
    start, end = "2010-01-01", today.strftime("%Y-%m-%d")
    indicators, unavailable, rates, metadata = {}, {}, {}, {}
    retrieved = datetime.now(timezone.utc).isoformat()
    for spec in CATALOG:
        series_id = spec["id"]
        try:
            meta = client.metadata(series_id)
            if spec.get("role") and (meta["units"] != spec["units"] or
                    meta["frequency_short"] != spec["frequency"] or
                    not re.search(spec["title_pattern"], str(meta["title"]), re.I)):
                raise FredError("FRED benchmark title, frequency or units do not match")
            if spec.get("transform") == "yoy" and meta["frequency_short"] not in ("M", "Q"):
                raise FredError("Year-over-year transformation requires monthly or quarterly data")
            observations = clean(client.observations(series_id, start, end), start, end)
            indicator = {**spec, "metadata": meta, "observations": observations,
                         "latest": observations[-1], "retrieved_at": retrieved}
            if spec.get("transform") == "yoy":
                indicator["yoy"] = year_over_year(observations)
            indicators[series_id] = indicator
            if spec.get("role"):
                # Exclude an incomplete calendar month from financial model calibration.
                frame = pd.Series({pd.Timestamp(r["date"]): r["value"] / 100 for r in observations
                                   if r["date"][:7] < today.strftime("%Y-%m")})
                if frame.empty or (frame.index.day != 1).any() or frame.index.duplicated().any():
                    raise FredError("FRED monthly benchmark dates are invalid")
                if any(not -0.10 <= value <= 1 for value in frame):
                    raise FredError("FRED rate benchmark is outside validated limits")
                rates[spec["role"]] = frame
                metadata[spec["role"]] = meta | {"first_observation": frame.index[0].strftime("%Y-%m-%d"),
                                                 "latest_observation": frame.index[-1].strftime("%Y-%m-%d"),
                                                 "observations": len(frame)}
        except FredError:
            if spec.get("role"):
                raise
            # An optional unavailable series must not prevent unrelated observations being used.
            unavailable[series_id] = {"label": spec["label"], "reason": "Retrieval or validation failed"}
    aligned = pd.DataFrame(rates).sort_index().dropna()
    if len(aligned) < 120:
        raise FredError("FRED requires at least 120 common monthly rate observations")
    records = [{"date": date.strftime("%Y-%m-%d"), **{k: float(row[k]) for k in rates}}
               for date, row in aligned.iterrows()]
    return {"mode": "live", "source": "FRED / OECD, BIS, IMF, World Bank and US statistical agencies",
            "provider": "FRED", "retrieved_at": retrieved, "requested_start": start, "requested_end": end,
            "history": records, "latest": {k: records[-1][k] for k in rates},
            "observation_date": records[-1]["date"], "series_metadata": metadata,
            "collection": {"requests": getattr(client, "requests", None), "retries": getattr(client, "retries", None),
                           "duration_seconds": perf_counter() - started,
                           "missing_months": len(pd.date_range(start, today.replace(day=1) - pd.Timedelta(days=1), freq="MS")) - len(records),
                           "configured_indicators": len(CATALOG), "collected_indicators": len(indicators)},
            "alignment": ALIGNMENT, "indicators": indicators, "unavailable": unavailable,
            "model_benchmarks": {"base": "Korean call/interbank rate (context only; not BOK policy rate)",
                                 "cd": "Korean 3-month interbank rate (borrowing-cost proxy; not verified CD 91-day)",
                                 "treasury": "Korean 10-year government yield (valuation proxy; not 3-year yield)"},
            "credit_spread": None,
            "credit_spread_note": "No verified Korean AA-minus corporate series is collected; no Korean corporate credit spread is estimated."}
