"""Credential-safe HTTP, verified benchmarks, calendar changes and partial availability."""
from unittest.mock import Mock

import pandas as pd
import pytest
import requests

from src.fred_client import FredClient, FredError, load_key
from src.fred_data import CATALOG, clean, collect, year_over_year
from src import fred_client, fred_data, run


def response(payload, status=200):
    return Mock(status_code=status, json=Mock(return_value=payload))


def test_fred_pagination_keeps_only_observations_and_checks_count():
    session = Mock()
    session.get.side_effect = [
        response({'count': 3, 'observations': [{'date': '2020-01-01', 'value': '1', 'secret_url': 'PRIVATE'}, {'date': '2020-02-01', 'value': '.'}]}),
        response({'count': 3, 'observations': [{'date': '2020-03-01', 'value': '2'}]}),
    ]
    rows = FredClient('PRIVATE', session, 2).observations('TEST', '2020-01-01', '2020-12-31')
    assert len(rows) == 3
    assert set(rows[0]) == {'date', 'value'}
    assert session.get.call_args.kwargs['params']['offset'] == 2
    assert session.get.call_args.kwargs['timeout'] == (10, 40)
    assert clean(rows, '2020-01-01', '2020-12-31') == [{'date': '2020-01-01', 'value': 1}, {'date': '2020-03-01', 'value': 2}]
    session.get.side_effect = [response({'count': 2, 'observations': [{'date': '2020-01-01', 'value': '1'}]}), response({'count': 3, 'observations': []})]
    with pytest.raises(FredError):
        FredClient('PRIVATE', session, 1).observations('TEST', '2020-01-01', '2020-12-31')


def test_fred_retry_and_errors_redact_authenticated_urls(monkeypatch, caplog):
    monkeypatch.setattr(fred_client.time, 'sleep', lambda _: None)
    session = Mock()
    session.get.side_effect = requests.ConnectionError('api_key=VERY_PRIVATE_KEY')
    with pytest.raises(FredError) as error:
        FredClient('VERY_PRIVATE_KEY', session).metadata('TEST')
    assert session.get.call_count == 4
    assert 'VERY_PRIVATE_KEY' not in str(error.value) + caplog.text
    session.get.side_effect = None
    session.get.return_value = response({'error_code': 400, 'error_message': 'VERY_PRIVATE_KEY'}, 400)
    with pytest.raises(FredError) as error:
        FredClient('VERY_PRIVATE_KEY', session).metadata('TEST')
    assert 'VERY_PRIVATE_KEY' not in str(error.value)


def test_metadata_rejects_wrong_identity_or_malformed_rows():
    for rows in ([], ['invalid'], [{'id': 'OTHER'}]):
        client = FredClient('PRIVATE', Mock(get=Mock(return_value=response({'seriess': rows}))))
        with pytest.raises(FredError):
            client.metadata('TEST')


def test_root_env_loading_does_not_execute_content_and_environment_wins(tmp_path, monkeypatch):
    monkeypatch.setattr(fred_client, 'ROOT', tmp_path)
    monkeypatch.delenv('FRED_API_KEY', raising=False)
    (tmp_path / '.env').write_text("IGNORED=$(touch malicious)\nexport FRED_API_KEY='LOCAL'\n")
    assert load_key() == 'LOCAL'
    assert not (tmp_path / 'malicious').exists()
    monkeypatch.setenv('FRED_API_KEY', 'ENVIRONMENT')
    assert load_key() == 'ENVIRONMENT'


@pytest.mark.parametrize('rows', [
    [{'date': '2020-02-31', 'value': '1'}],
    [{'date': '2020-01-01', 'value': 'nan'}],
    [{'date': '2020-01-01', 'value': '1'}, {'date': '2020-01-01', 'value': '2'}],
    [{'date': '2021-01-01', 'value': '1'}],
])
def test_bad_observations_fail_instead_of_filling_or_guessing(rows):
    with pytest.raises(FredError):
        clean(rows, '2020-01-01', '2020-12-31')


def test_yoy_matches_calendar_periods_across_gaps_and_omits_zero_denominator():
    rows = [{'date': '2019-01-01', 'value': 100}, {'date': '2019-07-01', 'value': 0},
            {'date': '2020-01-01', 'value': 110}, {'date': '2020-04-01', 'value': 130},
            {'date': '2020-07-01', 'value': 150}]
    result = year_over_year(rows)
    assert len(result) == 1
    assert result[0]['date'] == '2020-01-01'
    assert result[0]['value'] == pytest.approx(10)


class FixtureClient:
    def __init__(self, bad_units=False):
        self.bad_units = bad_units

    def metadata(self, series_id):
        if series_id == 'OPTIONAL':
            raise FredError('Optional series unavailable')
        titles = {'base': 'Immediate Rates for Korea', 'cd': '3-Month Interbank Rates for Korea', 'treasury': '10-Year Government Yield for Korea'}
        spec = next(s for s in CATALOG if s['id'] == series_id)
        return {'id': series_id, 'title': titles[spec['role']], 'units': 'Dollars' if self.bad_units else 'Percent',
                'frequency_short': 'M', 'frequency': 'Monthly', 'seasonal_adjustment': 'Not Seasonally Adjusted'}

    def observations(self, series_id, start, end):
        return [{'date': date.strftime('%Y-%m-%d'), 'value': '3'} for date in pd.date_range('2010-01-01', '2021-01-01', freq='MS') if date != pd.Timestamp('2013-05-01')]


def test_collect_allows_optional_failure_preserves_gaps_and_excludes_partial_month(monkeypatch):
    monkeypatch.setattr(fred_data, 'CATALOG', CATALOG[:3] + [{'id': 'OPTIONAL', 'label': 'Optional'}])
    result = collect('2021-01-15', FixtureClient())
    assert result['provider'] == 'FRED'
    assert result['observation_date'] == '2020-12-01'
    assert result['latest'] == {'base': .03, 'cd': .03, 'treasury': .03}
    assert 'corporate' not in result['latest']
    assert result['credit_spread'] is None
    assert 'OPTIONAL' in result['unavailable']
    assert not any(row['date'] == '2013-05-01' for row in result['history'])
    with pytest.raises(FredError):
        collect('2021-01-15', FixtureClient(bad_units=True))


def test_fred_failure_preserves_financial_results_and_marks_saved_data(tmp_path, monkeypatch):
    import json
    original = {'metadata': {'last_attempt_ok': True, 'pipeline_updated': 'prior'},
                'macroeconomic_data': {'mode': 'live', 'provider': 'FRED', 'history': [{'date': '2020-01-01'}]},
                'base_case': {'equity_npv': 123}}
    path = tmp_path / 'dashboard_data.json'
    path.write_text(json.dumps(original))
    monkeypatch.setattr(run, 'fetch', Mock(side_effect=FredError('failed')))
    monkeypatch.setattr('sys.argv', ['run', '--output', str(tmp_path)])
    assert run.main() == 1
    saved = json.loads(path.read_text())
    assert saved['base_case'] == original['base_case']
    assert saved['macroeconomic_data']['history'] == original['macroeconomic_data']['history']
    assert saved['macroeconomic_data']['mode'] == 'last-successful'
    assert saved['metadata']['pipeline_updated'] == 'prior'
    assert saved['metadata']['last_attempt_ok'] is False


def test_merged_pipeline_exports_fred_provenance_and_rebuilds_offline(tmp_path, monkeypatch):
    import json
    monkeypatch.setattr(fred_data, 'CATALOG', CATALOG[:3])
    macro = collect('2021-01-15', FixtureClient())
    fetch = Mock(return_value=macro)
    monkeypatch.setattr(run, 'fetch', fetch)
    monkeypatch.setattr(run, 'DEFAULTS', run.DEFAULTS | {'iterations': 5})
    monkeypatch.setattr('sys.argv', ['run', '--output', str(tmp_path)])
    assert run.main() == 0
    first = json.loads((tmp_path / 'dashboard_data.json').read_text())
    assert first['metadata']['provider'] == 'FRED'
    assert first['metadata']['api_attempt']['status'] == 'successful'
    assert first['metadata']['dataset_id'] == run.fingerprint(macro['history'])
    assert (tmp_path / 'economic_history.csv').read_text().splitlines()[0] == 'date,base,cd,treasury'
    csv = (tmp_path / 'fred_observations.csv').read_text()
    assert 'IRSTCI01KRM156N' in csv and 'IRLTLT01KRM156N' in csv
    assert 'economic_var99' in first['simulation_results']
    fetch.reset_mock(side_effect=True)
    fetch.side_effect = AssertionError('Cached rebuild must not contact the API')
    monkeypatch.setattr('sys.argv', ['run', '--cached', '--output', str(tmp_path)])
    assert run.main() == 0
    fetch.assert_not_called()
    cached = json.loads((tmp_path / 'dashboard_data.json').read_text())
    assert cached['metadata']['api_attempt']['status'] == 'skipped'
    assert cached['metadata']['last_live_collection'] == macro['retrieved_at']
    assert cached['metadata']['dataset_id'] == first['metadata']['dataset_id']
    assert cached['base_case'] == first['base_case']
