"""Build validated static artifacts; failed live retrieval never falls back to demo."""
from __future__ import annotations
import argparse
import csv
from datetime import datetime, timezone
import io
import json
import logging
from pathlib import Path
import tempfile
from .cashflow import DEFAULTS, model
from .data_pipeline import demo, fetch
from .ecos_client import EcosError
from .fred_client import FredError
from .optimisation import optimise
from .land_valuation import residual_land
from .sensitivity import scenarios, sensitivities
from .simulation import simulate

ROOT = Path(__file__).resolve().parents[3]
PUBLIC = ROOT / "public/data/real-estate-finance"


def atomic_write(path: Path, content: str) -> None:
    """Replace complete files only, never expose partial JSON to the build."""
    path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(mode="w", dir=path.parent, delete=False) as f:
        f.write(content)
        temporary = Path(f.name)
    temporary.replace(path)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--demo", action="store_true")
    parser.add_argument("--output", type=Path, default=PUBLIC)
    parser.add_argument("--as-of", help="Retrieval cut-off YYYY-MM-DD; defaults to current UTC date")
    args = parser.parse_args()
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")
    try:
        macro = demo() if args.demo else fetch(args.as_of)
        benchmarks = macro["latest"]
        result = model(DEFAULTS, benchmarks)
        if abs(result["completion_debt"] + result["funding_equity"] - result["total_cost"]) > 0.01:
            raise ValueError("Sources and uses do not reconcile")
        outputs = {"macroeconomic_data": macro, "base_case": result,
                   "scenario_results": scenarios(DEFAULTS, benchmarks), "sensitivity_results": sensitivities(DEFAULTS, benchmarks),
                   "simulation_results": simulate(DEFAULTS, benchmarks, macro["history"]),
                   "optimisation_results": optimise(DEFAULTS, benchmarks), "land_valuation": residual_land(DEFAULTS, benchmarks),
                   "metadata": {"schema_version": 2, "provider": macro.get("provider", "Synthetic"), "pipeline_updated": datetime.now(timezone.utc).isoformat(), "last_attempt_ok": True,
                                "mode": macro["mode"], "observation_date": macro["observation_date"]}, "assumptions": DEFAULTS}
        # Serialize every output before changing any existing public artifacts.
        encoded = {name: json.dumps(value, allow_nan=False, indent=2) + "\n" for name, value in outputs.items()}
        bundle = json.dumps(outputs, allow_nan=False) + "\n"
        stream = io.StringIO()
        writer = csv.DictWriter(stream, fieldnames=list(result["rows"][0]), lineterminator="\n")
        writer.writeheader()
        writer.writerows(result["rows"])
        indicator_stream = io.StringIO()
        indicator_writer = csv.writer(indicator_stream, lineterminator="\n")
        indicator_writer.writerow(["series_id", "date", "value", "units", "frequency", "seasonal_adjustment"])
        for series_id, indicator in macro.get("indicators", {}).items():
            meta = indicator["metadata"]
            for row in indicator["observations"]:
                indicator_writer.writerow([series_id, row["date"], row["value"], meta["units"], meta["frequency"], meta["seasonal_adjustment"]])
        for name, content in encoded.items():
            atomic_write(args.output / f"{name}.json", content)
        atomic_write(args.output / "cashflows.csv", stream.getvalue())
        atomic_write(args.output / "fred_observations.csv", indicator_stream.getvalue())
        # Browser consumes this single atomic bundle; standalone files are research exports.
        atomic_write(args.output / "dashboard_data.json", bundle)
        logging.info("Validated %s outputs written successfully", macro["mode"])
        return 0
    except (EcosError, FredError, ValueError, KeyError, TypeError, OSError):
        logging.error("Pipeline failed validation or retrieval; last successful financial and economic outputs preserved")
        # Only update attempt status, preserving all last-successful observations and analytics.
        bundle_path = args.output / "dashboard_data.json"
        if bundle_path.exists():
            cached = json.loads(bundle_path.read_text())
            cached["metadata"]["last_attempt_ok"] = False
            cached["metadata"]["last_attempt"] = datetime.now(timezone.utc).isoformat()
            if cached["macroeconomic_data"]["mode"] == "live":
                cached["macroeconomic_data"]["mode"] = "last-successful"
            atomic_write(bundle_path, json.dumps(cached, allow_nan=False) + "\n")
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
