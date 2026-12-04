"""Financial identities and edge cases independent of UI presentation."""
import json
import math
from pathlib import Path
import numpy_financial as nf
import pytest
from src.cashflow import DEFAULTS, model, irr, npv
from src.financing import sources_uses
from src.optimisation import optimise
from src.land_valuation import residual_land
from src.sensitivity import scenarios, sensitivities
from conftest import assert_nested_close

M = {'base': .03, 'treasury': .035, 'cd': .04}

def test_rent_noi_and_valuation_definitions():
    r = model({}, M)
    assert r['gross_rent'] == pytest.approx(6.48e9)
    assert r['noi'] == pytest.approx(4.76928e9)
    assert r['eligible_cost'] == 73e9
    assert r['property_value'] == pytest.approx(r['noi'] / .053)
    assert r['terminal_value'] == pytest.approx(r['noi'] * 1.02**5 / .053)
    assert r['present_dcf'] == pytest.approx(r['completion_dcf'] / 1.08**2)
    assert r['project_npv'] != r['present_dcf']
    assert r['equity_irr'] == pytest.approx(nf.irr([x['equity_cf'] for x in r['rows']]), abs=1e-10)
    assert r['project_npv'] == pytest.approx(nf.npv(.08, [x['project_cf'] for x in r['rows']]))

@pytest.mark.parametrize('changes', [{}, {'capitalise_interest': True}, {'mezz_ltc': .1}, {'repayment': 'amortising'}, {'delay_years': 2}, {'ltc': 0}, {'liquidity_reserve': 1e9}, {'capitalise_interest': True, 'mezz_ltc': .15, 'repayment': 'amortising', 'amortisation_years': 3}])
def test_sources_uses_debt_and_equity_reconciliation(changes):
    p = DEFAULTS | changes
    r = model(p, M)
    s = sources_uses(p, M)
    assert s['sources'] == pytest.approx(s['uses'])
    previous = 0
    for row in r['rows']:
        assert row['balance'] >= 0
        assert row['balance'] == pytest.approx(previous + row['debt_draw'] + row['capitalised_interest'] - row['principal'] - row['balloon'], abs=.001)
        reserve = -p['liquidity_reserve'] if row['year'] == 0 else p['liquidity_reserve'] if row['year'] == len(r['rows'])-1 else 0
        expected = row['project_cf'] + row['debt_draw'] - row['interest'] + row['capitalised_interest'] - row['fees'] - row['principal'] - row['balloon'] + reserve
        assert row['equity_cf'] == pytest.approx(expected)
        previous = row['balance']
    assert r['rows'][-1]['balance'] == 0
    assert sum(row['debt_draw']+row['capitalised_interest'] for row in r['rows']) == pytest.approx(sum(row['principal']+row['balloon'] for row in r['rows']))

def test_construction_interest_timing_and_no_double_count():
    p = DEFAULTS | {'capitalise_interest': False}
    r = model(p, M)
    # Land drawn at t0; half of each year's development draw included in interest base.
    first = (28e9*.6 + 45e9*.5*.6/2)*.062
    second = (28e9*.6 + 45e9*.5*.6 + 45e9*.5*.6/2)*.062
    assert r['construction_interest'] == pytest.approx(first + second)
    assert r['completion_debt'] == 43.8e9
    assert -sum(row['equity_cf'] for row in r['rows'][:3]) == pytest.approx(r['funding_equity'])
    capitalised = model(p | {'capitalise_interest': True}, M)
    assert capitalised['completion_debt'] > r['completion_debt']
    assert capitalised['funding_equity'] == pytest.approx(capitalised['eligible_cost'] + capitalised['fees'] - 43.8e9)

def test_financing_never_enters_unlevered_cash_flows():
    a = model({}, M)
    b = model({'ltc': .8, 'senior_spread': .1, 'capitalise_interest': True, 'mezz_ltc': .1, 'liquidity_reserve': 1e9}, M)
    assert [r['project_cf'] for r in a['rows']] == [r['project_cf'] for r in b['rows']]
    assert a['project_npv'] == b['project_npv']
    assert a['equity_npv'] != b['equity_npv']

def test_monotonic_economic_relationships():
    a = model({}, M)
    assert model({'going_cap': .08}, M)['property_value'] < a['property_value']
    assert model({'vacancy': .2}, M)['noi'] < a['noi']
    assert model({}, M | {'cd': .06})['total_interest'] > a['total_interest']
    assert model({'construction_draws': [.9, .1]}, M)['construction_interest'] > a['construction_interest']
    assert model({'delay_years': 2}, M)['equity_npv'] < a['equity_npv']
    assert model({'rental_growth': -.05}, M)['terminal_value'] < a['terminal_value']

def test_zero_debt_and_balloon_risk_are_distinct():
    r = model({'ltc': 0}, M)
    assert r['min_dscr'] is None and r['debt_yield'] is None
    assert r['ltv'] == 0 and r['exit_coverage'] is None and r['total_interest'] == 0
    assert r['constraints']['dscr']
    stressed = model({'exit_cap': .5, 'vacancy': .1}, M)
    assert stressed['min_dscr'] > 1
    assert stressed['shortfall'] > 0
    assert stressed['rows'][-1]['balloon'] == stressed['exit_debt']
    assert not stressed['constraints']['exit']

@pytest.mark.parametrize('changes', [{'vacancy': 1}, {'ltc': 0}, {'fixed_rate': .8, 'rate_type': 'fixed'}, {'rental_growth': -.2}, {'delay_years': 5}, {'annual_capex': 20e9}, {'rentable_area': 0}])
def test_extreme_valid_inputs_serialize_without_nan(changes):
    json.dumps(model(changes, M), allow_nan=False)

@pytest.mark.parametrize('changes', [{'going_cap': -.01}, {'exit_cap': -.01}, {'vacancy': 1.01}, {'construction_draws': [0, 0]}, {'construction_draws': [1]}, {'land_cost': -1}, {'delay_years': .5}, {'rental_growth': -1}, {'ltc': .9, 'mezz_ltc': .1}, {'iterations': 0}, {'seed': -1}, {'ltc_step': 0}, {'monthly_rent': math.nan}, {'land_cost': 1e308, 'construction_cost': 1e308}, {'fixed_rate': 1e300, 'rate_type': 'fixed'}])
def test_invalid_assumptions_are_rejected(changes):
    with pytest.raises(ValueError): model(changes, M)

def test_irr_warning_and_operating_breakevens():
    assert irr([-100, 230, -132]) is None
    assert irr([-100, -10]) is None
    assert irr([100, -110]) is None
    assert irr([-100, 110]) == pytest.approx(.1)
    r = model({}, M)
    rent = model({'monthly_rent': r['break_even_rent']}, M)
    assert rent['noi'] == pytest.approx(rent['rows'][3]['debt_service'])
    occupancy = model({'vacancy': 1-r['break_even_occupancy']}, M)
    assert occupancy['noi'] == pytest.approx(occupancy['rows'][3]['debt_service'])
    exit_case = model({'exit_cap': r['break_even_exit_cap'], 'equity_discount': .12}, M)
    assert exit_case['equity_npv'] == pytest.approx(0, abs=.001)

def test_optimisation_checks_all_constraints_and_independent_objectives():
    p = DEFAULTS | {'target_irr': -.2}
    opt = optimise(p, M)
    feasible = [q for q in opt['points'] if q['feasible']]
    assert len(opt['points']) == 86
    assert feasible
    assert opt['max_irr']['equity_irr'] == max(q['equity_irr'] for q in feasible)
    assert opt['max_npv']['equity_npv'] == max(q['equity_npv'] for q in feasible)
    assert opt['min_equity']['funding_equity'] == min(q['funding_equity'] for q in feasible)
    assert optimise(DEFAULTS | {'target_irr': 1.5}, M)['max_debt'] is None
    assert optimise(p | {'mezz_ltc': .15}, M)['points']

def test_residual_land_checks_all_constraints_and_reports_no_solution():
    p = DEFAULTS | {'target_irr': .08, 'min_dscr': 1.5}
    land = residual_land(p, M)
    assert land['maximum'] is not None
    assert model(p | {'land_cost': land['maximum']}, M)['feasible']
    assert not model(p | {'land_cost': land['maximum']+1e6}, M)['feasible']
    assert residual_land(DEFAULTS | {'monthly_rent': 1000}, M)['maximum'] is None

def test_sensitivity_base_cells_and_scenarios_reuse_the_model():
    base = model(DEFAULTS, M)
    for grid in sensitivities(DEFAULTS, M):
        i, j = grid['xs'].index(grid['base_x']), grid['ys'].index(grid['base_y'])
        assert grid['values'][j][i] == pytest.approx(base[grid['output']])
    cases = scenarios(DEFAULTS, M)
    assert cases[1]['equity_irr'] == base['equity_irr']
    assert cases[-1]['equity_npv'] < cases[1]['equity_npv']

def test_shared_python_fixtures():
    fixture = json.loads((Path(__file__).parent/'shared-fixtures.json').read_text())
    for case in fixture['cases']:
        actual = model(case['inputs'], fixture['macro'])
        assert_nested_close(actual, case['expected'])

def test_committed_public_bundle_is_valid():
    root = Path(__file__).resolve().parents[3]
    bundle = json.loads((root/'public/data/real-estate-finance/dashboard_data.json').read_text())
    assert bundle['macroeconomic_data']['mode'] in ('demo', 'live', 'last-successful')
    assert len(bundle['macroeconomic_data']['history']) >= 120
    r = model(bundle['assumptions'], bundle['macroeconomic_data']['latest'])
    assert r['equity_npv'] == pytest.approx(bundle['base_case']['equity_npv'])
    assert bundle['simulation_results']['iterations'] == bundle['assumptions']['iterations']
