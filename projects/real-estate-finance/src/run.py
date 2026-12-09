"""Build validated static artifacts; failed live retrieval never falls back to demo."""
from __future__ import annotations
import argparse
import csv
from datetime import datetime, timezone
from hashlib import sha256
import io
import json
import logging
import os
from pathlib import Path
import tempfile
from .cashflow import DEFAULTS, model
from .data_pipeline import demo, fetch
from .ecos_client import EcosError
from .optimisation import optimise
from .land_valuation import residual_land
from .sensitivity import scenarios, sensitivities
from .simulation import simulate

ROOT = Path(__file__).resolve().parents[3]
PUBLIC = ROOT / "public/data/real-estate-finance"


def atomic_write(path: Path, content: str) -> None:
    """Replace complete files only, never expose partial JSON to the build."""
    path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(mode="w", encoding="utf-8", newline="", dir=path.parent, delete=False) as f:
        f.write(content)
        temporary = Path(f.name)
    temporary.replace(path)


def fingerprint(value: object) -> str:
    payload = json.dumps(value, sort_keys=True, allow_nan=False, separators=(",", ":"))
    return sha256(payload.encode("utf-8")).hexdigest()


def utc_now() -> str:
    return datetime.now(timezone.utc).isoformat()


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--demo", action="store_true")
    parser.add_argument("--output", type=Path, default=PUBLIC)
    parser.add_argument("--as-of", help="Retrieval cut-off YYYY-MM-DD; defaults to current UTC date")
    args = parser.parse_args()
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")
    attempt = {"started_at": utc_now(), "stage": "collection", "status": "skipped" if args.demo else "failed"}
    bundle_path = args.output / "dashboard_data.json"
    prior = {}
    try:
        prior = json.loads(bundle_path.read_text(encoding="utf-8")) if bundle_path.exists() else {}
        prior_macro = prior.get("macroeconomic_data", {})
        if args.demo and prior_macro.get("mode") in ("live", "last-successful"):
            logging.error("Choose a separate output directory to generate demo data alongside a valid ECOS snapshot")
            return 1
        macro = demo() if args.demo else fetch(args.as_of)
        if not args.demo:
            attempt.update(status="successful", collected_at=utc_now(), **macro["collection"])
        attempt["stage"] = "model"
        benchmarks = macro["latest"]
        result = model(DEFAULTS, benchmarks)
        if abs(result["completion_debt"] + result["funding_equity"] - result["total_cost"]) > 0.01:
            raise ValueError("Sources and uses do not reconcile")
        outputs = {"macroeconomic_data": macro, "base_case": result,
                   "scenario_results": scenarios(DEFAULTS, benchmarks), "sensitivity_results": sensitivities(DEFAULTS, benchmarks),
                   "simulation_results": simulate(DEFAULTS, benchmarks, macro["history"]),
                   "optimisation_results": optimise(DEFAULTS, benchmarks), "land_valuation": residual_land(DEFAULTS, benchmarks),
                   "assumptions": DEFAULTS}
        model_version = fingerprint([
            path.read_text(encoding="utf-8")
            for path in sorted(Path(__file__).parent.glob("*.py"))
        ])
        outputs["metadata"] = {
            "schema_version": 2, "pipeline_updated": utc_now(), "last_attempt_ok": True,
            "mode": macro["mode"], "observation_date": macro["observation_date"],
            "api_attempt": attempt | {"stage": "complete"},
            "last_live_collection": attempt.get("collected_at"),
            "dataset_id": fingerprint(macro["history"]),
            "assumptions_id": fingerprint(DEFAULTS),
            "model_version": model_version, "seed": DEFAULTS["seed"],
            "workflow_run_id": os.environ.get("GITHUB_RUN_ID"),
            "scenarios_completed": len(outputs["scenario_results"]),
            "simulation_count": outputs["simulation_results"]["iterations"],
            "model_validation": "sources_and_uses_reconciled",
        }
        if not args.demo and prior_macro.get("mode") in ("live", "last-successful"):
            prior_id = fingerprint(prior_macro["history"])
            if prior_id != outputs["metadata"]["dataset_id"]:
                outputs["previous_ecos_snapshot"] = {
                    "dataset_id": prior_id,
                    "observation_date": prior_macro["observation_date"],
                    "latest": prior_macro["latest"],
                    "history": prior_macro["history"],
                }
            elif "previous_ecos_snapshot" in prior:
                outputs["previous_ecos_snapshot"] = prior["previous_ecos_snapshot"]
        attempt["stage"] = "export"
        # Serialize every output before changing any existing public artifacts.
        encoded = {name: json.dumps(value, allow_nan=False, indent=2) + "\n" for name, value in outputs.items()}
        bundle = json.dumps(outputs, allow_nan=False) + "\n"
        stream = io.StringIO()
        writer = csv.DictWriter(stream, fieldnames=list(result["rows"][0]), lineterminator="\n")
        writer.writeheader()
        writer.writerows(result["rows"])
        for name, content in encoded.items():
            atomic_write(args.output / f"{name}.json", content)
        atomic_write(args.output / "cashflows.csv", stream.getvalue())
        stream = io.StringIO()
        writer = csv.DictWriter(stream, fieldnames=list(macro["history"][0]), lineterminator="\n")
        writer.writeheader()
        writer.writerows(macro["history"])
        atomic_write(args.output / "economic_history.csv", stream.getvalue())
        # Browser consumes this single atomic bundle; standalone files are research exports.
        atomic_write(args.output / "latest_attempt.json", json.dumps(outputs["metadata"]["api_attempt"], indent=2) + "\n")
        atomic_write(args.output / "dashboard_data.json", bundle)
        logging.info("Validated %s outputs written successfully", macro["mode"])
        return 0
    except (EcosError, ValueError, KeyError, TypeError, OSError):
        logging.error("Pipeline failed validation or retrieval; last successful financial and economic outputs preserved")
        # The authoritative bundle retains the previous successful analysis.
        if prior:
            cached = prior
            cached["metadata"]["last_attempt_ok"] = False
            cached["metadata"]["last_attempt"] = utc_now()
            cached["metadata"]["api_attempt"] = attempt
            if cached["macroeconomic_data"]["mode"] == "live":
                cached["macroeconomic_data"]["mode"] = "last-successful"
            cached["metadata"]["mode"] = cached["macroeconomic_data"]["mode"]
            atomic_write(bundle_path, json.dumps(cached, allow_nan=False) + "\n")
        atomic_write(args.output / "latest_attempt.json", json.dumps(attempt, indent=2) + "\n")
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
