"""No external requests: pagination, retries, metadata, units and preservation behavior."""
import json
from pathlib import Path
from unittest.mock import Mock
import pytest
import requests
from src.ecos_client import EcosClient, EcosError
from src.data_pipeline import normalise, demo
from src.cashflow import DEFAULTS, model
from src import run


def response(payload, status=200):
    return Mock(status_code=status, json=Mock(return_value=payload))

def test_pagination_and_timeout():
    session = Mock()
    session.get.side_effect = [response({'StatisticSearch': {'list_total_count': 3, 'row': [{'x': 1}, {'x': 2}]}}), response({'StatisticSearch': {'list_total_count': 3, 'row': [{'x': 3}]}})]
    assert len(EcosClient('PRIVATE', session, 2).rows('StatisticSearch', ['x'])) == 3
    assert '/1/2/' in session.get.call_args_list[0].args[0]
    assert '/3/4/' in session.get.call_args_list[1].args[0]
    assert session.get.call_args.kwargs['timeout'] == (10, 40)

def test_retries_never_leak_secrets(monkeypatch, caplog):
    monkeypatch.setattr('src.ecos_client.time.sleep', lambda _: None)
    session = Mock()
    session.get.side_effect = requests.ConnectionError('https://example.test/VERY_PRIVATE_KEY')
    with pytest.raises(EcosError) as error:
        EcosClient('VERY_PRIVATE_KEY', session).rows('StatisticSearch', ['x'])
    assert session.get.call_count == 4
    assert 'VERY_PRIVATE_KEY' not in str(error.value) + caplog.text

def test_api_messages_and_invalid_payloads_do_not_escape():
    for payload in [{'RESULT': {'CODE': 'ERROR', 'MESSAGE': 'PRIVATE'}}, {}, [], {'StatisticSearch': {'list_total_count': 5, 'row': []}}]:
        with pytest.raises(EcosError) as error:
            EcosClient('PRIVATE', Mock(get=Mock(return_value=response(payload)))).rows('StatisticSearch', [])
        assert 'PRIVATE' not in str(error.value)

def test_metadata_daily_series_and_units_are_verified():
    row = {'STAT_CODE': '817Y002', 'STAT_NAME': 'Market rates (daily)', 'ITEM_CODE': '010200000', 'ITEM_NAME': 'Treasury Bonds (3-year)', 'CYCLE': 'D', 'UNIT_NAME': 'Percent Per Annum'}
    spec = {'id': 'treasury', 'table': '817Y002', 'item': '010200000', 'name_pattern': 'Treasury'}
    client = EcosClient('PRIVATE')
    client.rows = Mock(return_value=[row])
    assert client.metadata(spec)['CYCLE'] == 'D'
    for change in [{'UNIT_NAME': 'KRW'}, {'ITEM_NAME': 'Treasury Bonds (5-year)'}, {'CYCLE': 'A'}, {'STAT_CODE': 'wrong'}]:
        client.rows = Mock(return_value=[row | change])
        with pytest.raises(EcosError): client.metadata(spec)

def test_missing_dates_duplicates_and_daily_monthly_alignment():
    row = lambda time, value: {'TIME': time, 'DATA_VALUE': value, 'UNIT_NAME': 'Percent Per Annum'}
    s = normalise([row('20260101', '3'), row('20260102', '5'), row('20260102', '5'), row('20260201', '')], 'D')
    assert s.iloc[0] == pytest.approx(.04)
    with pytest.raises(EcosError): normalise([row('202601', '3'), row('202601', '4')], 'M')
    for rows in [[], [row('bad-date', '3')], [row('202601', 'nan')], [row('202601', '')], [row('202601', 'bad')]]:
        with pytest.raises(EcosError): normalise(rows, 'M')

def test_api_failure_preserves_last_successful_results(tmp_path, monkeypatch):
    original = {'metadata': {'last_attempt_ok': True, 'pipeline_updated': 'prior'}, 'macroeconomic_data': {'mode': 'live', 'history': [{'date': '2026-01-01'}]}, 'base_case': {'equity_npv': 123}}
    path = tmp_path/'dashboard_data.json'
    path.write_text(json.dumps(original))
    macro_path = tmp_path/'macroeconomic_data.json'
    macro_path.write_text('unchanged')
    monkeypatch.setattr(run, 'fetch', Mock(side_effect=EcosError('failed')))
    monkeypatch.setattr('sys.argv', ['run', '--output', str(tmp_path)])
    assert run.main() == 1
    cached = json.loads(path.read_text())
    assert cached['base_case'] == original['base_case']
    assert cached['macroeconomic_data']['history'] == original['macroeconomic_data']['history']
    assert cached['metadata']['pipeline_updated'] == 'prior'
    assert not cached['metadata']['last_attempt_ok']
    assert cached['macroeconomic_data']['mode'] == 'last-successful'
    assert macro_path.read_text() == 'unchanged'

def test_http_authentication_failure_is_not_retried():
    session = Mock(get=Mock(return_value=response({}, status=401)))
    with pytest.raises(EcosError, match="unsuccessful HTTP"):
        EcosClient("PRIVATE", session).rows("StatisticSearch", [])
    assert session.get.call_count == 1


def test_mocked_refresh_reprices_and_records_provenance(tmp_path, monkeypatch):
    macro = demo()
    macro["latest"]["treasury"] += 0.01
    macro["latest"]["cd"] += 0.01
    macro["history"][-1].update(macro["latest"])
    macro.update(mode="live", source="Mock ECOS fixture", collection={
        "requests": 8, "retries": 0, "missing_months": 0, "duration_seconds": 0.1,
    })
    monkeypatch.setattr(run, "fetch", Mock(return_value=macro))
    monkeypatch.setattr(run, "DEFAULTS", DEFAULTS | {"iterations": 50})
    monkeypatch.setattr("sys.argv", ["run", "--output", str(tmp_path)])
    assert run.main() == 0
    bundle = json.loads((tmp_path / "dashboard_data.json").read_text(encoding="utf-8"))
    before = model(DEFAULTS, demo()["latest"])
    fixed = DEFAULTS | {"rate_type": "fixed"}
    assert model(fixed, macro["latest"])["senior_rate"] == model(fixed, demo()["latest"])["senior_rate"]
    assert bundle["base_case"]["property_value"] < before["property_value"]
    assert bundle["base_case"]["construction_interest"] > before["construction_interest"]
    assert bundle["metadata"]["dataset_id"] == run.fingerprint(macro["history"])
    assert bundle["metadata"]["assumptions_id"] == run.fingerprint(bundle["assumptions"])
    assert bundle["metadata"]["api_attempt"]["status"] == "successful"
    assert bundle["metadata"]["last_live_collection"]
    assert bundle["metadata"]["simulation_count"] == 50
    assert (tmp_path / "economic_history.csv").read_text(encoding="utf-8").splitlines()[0] == "date,base,treasury,cd,corporate"

    macro["latest"]["treasury"] += 0.01
    macro["history"][-1].update(macro["latest"])
    assert run.main() == 0
    updated = json.loads((tmp_path / "dashboard_data.json").read_text(encoding="utf-8"))
    assert updated["previous_ecos_snapshot"]["dataset_id"] == bundle["metadata"]["dataset_id"]
    assert updated["metadata"]["dataset_id"] != bundle["metadata"]["dataset_id"]
    assert updated["base_case"]["property_value"] < bundle["base_case"]["property_value"]


def test_failed_attempt_without_bundle_has_separate_status(tmp_path, monkeypatch):
    monkeypatch.setattr(run, "fetch", Mock(side_effect=EcosError("PRIVATE")))
    monkeypatch.setattr("sys.argv", ["run", "--output", str(tmp_path)])
    assert run.main() == 1
    assert not (tmp_path / "dashboard_data.json").exists()
    status = (tmp_path / "latest_attempt.json").read_text(encoding="utf-8")
    assert "PRIVATE" not in status
    assert json.loads(status)["status"] == "failed"
