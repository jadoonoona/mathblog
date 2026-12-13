"""Validated monthly histories, with an explicit, reproducible synthetic demo path."""
from __future__ import annotations
from datetime import datetime, timezone
import math
from time import perf_counter
from typing import Any
import numpy as np
import pandas as pd
from .cashflow import CONFIG
from .ecos_client import EcosClient, EcosError
from .fred_data import collect as fetch


def normalise(rows: list[dict[str, Any]], cycle: str) -> pd.Series:
    """Drop missing values and exact duplicates, reject conflicts, and align calendar months."""
    valid = []
    for row in rows:
        if row.get("DATA_VALUE") in (None, "", "-", ".."):
            continue
        try:
            date = datetime.strptime(str(row["TIME"]), "%Y%m" if cycle == "M" else "%Y%m%d")
            value = float(str(row["DATA_VALUE"]).replace(",", "")) / 100
        except (KeyError, ValueError, TypeError):
            raise EcosError("Invalid ECOS observation date or rate value") from None
        if not math.isfinite(value) or not -0.10 <= value <= 1:
            raise EcosError("ECOS rate observation is outside the validated range")
        if str(row.get("UNIT_NAME", "")).lower() not in ("%", "percent per annum", "percent", "연%"):
            raise EcosError("ECOS observation has unexpected units")
        valid.append((date, value))
    if not valid:
        raise EcosError("No valid ECOS observations remain")
    frame = pd.DataFrame(valid, columns=["date", "value"]).drop_duplicates()
    if frame["date"].duplicated().any():
        raise EcosError("Conflicting duplicate ECOS observations")
    values = frame.set_index("date")["value"].sort_index()
    # Daily market yields: arithmetic monthly mean of published observations, no weekend filling.
    return values.resample("MS").mean() if cycle == "D" else values


def fetch_ecos(as_of: str | None = None) -> dict[str, Any]:
    started = perf_counter()
    client = EcosClient()
    today = pd.Timestamp(as_of or datetime.now(timezone.utc).date())
    end = today.replace(day=1) - pd.Timedelta(days=1)
    start = (end - pd.DateOffset(years=12)).replace(day=1)
    series, metadata = {}, {}
    for spec in CONFIG["series"]:
        meta = client.metadata(spec)
        cycle = meta["CYCLE"]
        fmt = "%Y%m" if cycle == "M" else "%Y%m%d"
        rows = client.rows("StatisticSearch", [spec["table"], cycle, start.strftime(fmt), end.strftime(fmt), spec["item"]])
        if any(r.get("ITEM_CODE1") != spec["item"] or r.get("STAT_CODE") != spec["table"] for r in rows):
            raise EcosError("ECOS returned observations from an unexpected series")
        s = normalise(rows, cycle)
        s = s.dropna()
        if s.empty or s.index[0] < start or s.index[-1] > end:
            raise EcosError("ECOS observations fall outside the requested period")
        if len(s) < 120:
            raise EcosError("Less than ten years of valid monthly ECOS data")
        series[spec["id"]] = s
        metadata[spec["id"]] = meta | {
            "first_observation": s.index[0].strftime("%Y-%m-%d"),
            "latest_observation": s.index[-1].strftime("%Y-%m-%d"),
            "observations": len(s),
        }
    aligned = pd.DataFrame(series).dropna()
    if len(aligned) < 120:
        raise EcosError("Less than ten years of jointly aligned monthly data")
    if (end.to_period("M") - aligned.index[-1].to_period("M")).n > 1:
        raise EcosError("Latest jointly aligned observation is stale")
    expected_months = len(pd.date_range(start, end, freq="MS"))
    records = [{"date": t.strftime("%Y-%m-%d"), **{k: float(row[k]) for k in series}} for t, row in aligned.iterrows()]
    return {"mode": "live", "source": "Bank of Korea ECOS", "history": records, "latest": {k: records[-1][k] for k in series},
            "observation_date": records[-1]["date"], "series_metadata": metadata,
            "collection": {"requests": client.requests, "retries": client.retries,
                           "duration_seconds": perf_counter() - started,
                           "missing_months": expected_months - len(records)},
            "alignment": "Monthly policy series where available; daily market rates aggregated by arithmetic calendar-month mean. Missing months are not interpolated."}


def demo() -> dict[str, Any]:
    """Invented rates only. This function never runs as fallback for an API failure."""
    rng = np.random.default_rng(42)
    records = []
    for i, date in enumerate(pd.date_range("2014-12-01", "2026-11-01", freq="MS")):
        base = max(0.005, 0.022 + 0.012 * math.sin(i / 16))
        treasury = max(0.007, base + 0.006 + rng.normal(0, 0.002))
        cd = max(0.008, base + 0.009 + rng.normal(0, 0.0015))
        records.append({"date": date.strftime("%Y-%m-%d"), "base": base, "treasury": treasury, "cd": cd,
                        "corporate": treasury + 0.009 + 0.003 * math.sin(i / 9)})
    return {"mode": "demo", "source": "Synthetic demo — not Bank of Korea observations", "history": records,
            "latest": {k: records[-1][k] for k in ("base", "treasury", "cd", "corporate")}, "observation_date": records[-1]["date"],
            "series_metadata": {}, "alignment": "Synthetic monthly rates, reproducible seed 42; not historical economic data."}
