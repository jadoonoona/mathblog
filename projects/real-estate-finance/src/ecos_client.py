"""Secret-safe ECOS client: pagination, bounded retries and runtime metadata verification."""
from __future__ import annotations
import logging
import os
import re
import time
from typing import Any
from urllib.parse import quote
import requests

LOGGER = logging.getLogger(__name__)
BASE_URL = "https://ecos.bok.or.kr/api"


class EcosError(ValueError):
    """Public error messages never include request URLs or the API credential."""


class EcosClient:
    def __init__(self, key: str | None = None, session: Any = None, page_size: int = 1000):
        self.key = key or os.environ.get("BOK_ECOS_API_KEY")
        if not self.key:
            raise EcosError("BOK_ECOS_API_KEY is missing; use --demo explicitly for synthetic data")
        self.session = session or requests.Session()
        self.page_size = page_size
        self.requests = 0
        self.retries = 0

    def page(self, service: str, start: int, end: int, parts: list[str]) -> dict[str, Any]:
        """Retry transient HTTP/network failures with exponential backoff; redact all errors."""
        segments = [service, self.key, "json", "en", str(start), str(end), *parts]
        url = BASE_URL + "/" + "/".join(quote(str(s), safe="") for s in segments)
        for attempt in range(4):
            try:
                self.requests += 1
                response = self.session.get(url, timeout=(10, 40))
                if response.status_code == 429 or response.status_code >= 500:
                    raise requests.RequestException()
                if response.status_code != 200:
                    raise EcosError("ECOS returned an unsuccessful HTTP status")
                payload = response.json()
                if not isinstance(payload, dict):
                    raise EcosError("ECOS response is not an object")
                if "RESULT" in payload:
                    # Server-provided messages can echo request parameters. Never emit them.
                    raise EcosError("ECOS rejected the query or returned no observations")
                body = payload.get(service)
                if not isinstance(body, dict) or not isinstance(body.get("row"), list):
                    raise EcosError("ECOS response has no valid data rows")
                total = body.get("list_total_count")
                if not isinstance(total, int) or total < 1 or any(not isinstance(r, dict) for r in body["row"]):
                    raise EcosError("ECOS response has invalid row metadata")
                return body
            except (requests.RequestException, requests.exceptions.JSONDecodeError):
                if attempt == 3:
                    raise EcosError("ECOS request failed after four attempts") from None
                self.retries += 1
                LOGGER.warning("ECOS request retry %d of 3", attempt + 1)
                time.sleep(2 ** attempt)
        raise EcosError("ECOS request failed")

    def rows(self, service: str, parts: list[str]) -> list[dict[str, Any]]:
        result, start = [], 1
        while True:
            page = self.page(service, start, start + self.page_size - 1, parts)
            batch = page["row"]
            if not batch:
                raise EcosError("ECOS pagination ended before the declared row count")
            result.extend(batch)
            if len(result) >= page["list_total_count"]:
                return result
            start += len(batch)
            if start > 100000:
                raise EcosError("ECOS query exceeded the pagination safety limit")

    def metadata(self, series: dict[str, str]) -> dict[str, Any]:
        """Prefer a verified monthly cycle; otherwise aggregate verified daily observations."""
        rows = self.rows("StatisticItemList", [series["table"]])
        matches = [r for r in rows if r.get("ITEM_CODE") == series["item"] and r.get("CYCLE") in ("M", "D")]
        matches.sort(key=lambda r: r["CYCLE"] != "M")
        if not matches:
            raise EcosError("Configured ECOS series lacks verified monthly or daily metadata")
        meta = matches[0]
        name = str(meta.get("ITEM_NAME", ""))
        if not re.search(series["name_pattern"], name, re.IGNORECASE):
            raise EcosError("ECOS series name differs from the configured indicator")
        if series["id"] in ("treasury", "corporate") and not re.search(r"3.?year|3.?년", name, re.I):
            raise EcosError("ECOS bond series is not a verified three-year tenor")
        if series["id"] == "corporate" and "AA-" not in name:
            raise EcosError("ECOS corporate bond rating is not verified AA-")
        if series["id"] == "cd" and not re.search(r"91|3.?month", name, re.I):
            raise EcosError("ECOS CD series is not a verified 91-day tenor")
        if str(meta.get("UNIT_NAME", "")).lower() not in ("%", "percent per annum", "percent", "연%"):
            raise EcosError("ECOS rate series has unexpected units")
        if str(meta.get("STAT_CODE")) != series["table"] or not meta.get("STAT_NAME"):
            raise EcosError("ECOS statistical table metadata is invalid")
        return {k: meta.get(k) for k in ("STAT_CODE", "STAT_NAME", "ITEM_CODE", "ITEM_NAME", "CYCLE", "UNIT_NAME", "START_TIME", "END_TIME")}
