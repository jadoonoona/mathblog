"""FRED HTTP client. Credentials stay in the server process and never enter artifacts."""
from __future__ import annotations

import json
import os
from pathlib import Path
import time
from typing import Any

import requests

ROOT = Path(__file__).resolve().parents[3]
BASE_URL = "https://api.stlouisfed.org/fred/"


class FredError(ValueError):
    """Only fixed, credential-free messages may leave the client."""


def load_key() -> str:
    """Environment wins; read only FRED_API_KEY from the repository .env, without eval."""
    if os.environ.get("FRED_API_KEY"):
        return os.environ["FRED_API_KEY"].strip()
    path = ROOT / ".env"
    if path.exists():
        for line in path.read_text().splitlines():
            name, separator, value = line.strip().removeprefix("export ").partition("=")
            if separator and name.strip() == "FRED_API_KEY":
                return value.strip().strip("\"'")
    raise FredError("FRED_API_KEY is missing from the environment or repository .env")


class FredClient:
    def __init__(self, key: str | None = None, session: Any = None, page_size: int = 10000):
        self.key = key if key is not None else load_key()
        if not self.key or not self.key.strip():
            raise FredError("FRED_API_KEY is empty")
        self.session = session or requests.Session()
        self.page_size = page_size
        self.requests = 0
        self.retries = 0

    def get(self, endpoint: str, **params: Any) -> dict[str, Any]:
        for attempt in range(4):
            try:
                self.requests += 1
                response = self.session.get(
                    BASE_URL + endpoint,
                    params={**params, "api_key": self.key, "file_type": "json"},
                    timeout=(10, 40),
                )
                if response.status_code == 429 or response.status_code >= 500:
                    raise requests.RequestException()
                if response.status_code != 200:
                    raise FredError("FRED rejected the request (check credentials and series availability)")
                payload = response.json()
                if not isinstance(payload, dict) or "error_code" in payload:
                    raise FredError("FRED returned an invalid response")
                return payload
            except (requests.RequestException, json.JSONDecodeError):
                if attempt == 3:
                    raise FredError("FRED request failed after four attempts") from None
                self.retries += 1
                time.sleep(2 ** attempt)
        raise FredError("FRED request failed")

    def metadata(self, series_id: str) -> dict[str, Any]:
        rows = self.get("series", series_id=series_id).get("seriess")
        if not isinstance(rows, list) or len(rows) != 1 or not isinstance(rows[0], dict) or rows[0].get("id") != series_id:
            raise FredError("FRED series identity does not match the requested indicator")
        fields = ("id", "title", "units", "units_short", "frequency", "frequency_short",
                  "seasonal_adjustment", "observation_start", "observation_end", "last_updated", "notes")
        meta = {k: rows[0].get(k) for k in fields}
        meta["url"] = "https://fred.stlouisfed.org/series/" + series_id
        return meta

    def observations(self, series_id: str, start: str, end: str) -> list[dict[str, Any]]:
        rows: list[dict[str, Any]] = []
        offset = 0
        total = None
        while offset < 100000:
            payload = self.get("series/observations", series_id=series_id,
                               observation_start=start, observation_end=end,
                               limit=self.page_size, offset=offset, sort_order="asc")
            batch, count = payload.get("observations"), payload.get("count")
            if not isinstance(batch, list) or not isinstance(count, int) or count < 0:
                raise FredError("FRED observation pagination is invalid")
            if total is not None and count != total:
                raise FredError("FRED observation count changed during pagination")
            total = count
            if any(not isinstance(row, dict) for row in batch) or len(rows) + len(batch) > count:
                raise FredError("FRED observation rows are invalid")
            # Do not retain the authenticated URL, parameters, headers or response envelope.
            rows.extend({k: row.get(k) for k in ("date", "value")} for row in batch)
            if len(rows) == count:
                return rows
            if not batch:
                raise FredError("FRED pagination ended before the declared row count")
            offset += len(batch)
        raise FredError("FRED pagination exceeded the safety limit")
