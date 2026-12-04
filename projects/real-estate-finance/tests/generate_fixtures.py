"""Explicit fixture regeneration command; not part of normal tests."""
import json
from pathlib import Path
from src.cashflow import DEFAULTS, model
from src.data_pipeline import demo
from src.simulation import simulate
M = {'base': .03, 'treasury': .035, 'cd': .04}
cases = [{}, {'ltc': 0}, {'vacancy': 1}, {'repayment': 'amortising'}, {'capitalise_interest': True}, {'mezz_ltc': .15}, {'delay_years': 2}, {'rental_growth': -.05, 'annual_capex': 1e8, 'annual_leasing': 1e8}, {'rate_type': 'fixed', 'fixed_rate': .15}, {'liquidity_reserve': 1e9, 'financing_fee': .02}, {'exit_cap': .5}, {'rentable_area': 0}, {'construction_years': 3, 'construction_draws': [.2,.3,.5], 'capitalise_interest': True, 'mezz_ltc': .1, 'repayment': 'amortising'}]
d = demo()
fixture = {'tolerance': 'Relative 1e-9 or absolute KRW 0.001 for monetary calculations; rate tolerance 1e-10', 'macro': M, 'cases': [{'inputs': p, 'expected': model(p, M)} for p in cases], 'demo_macro': d['latest'], 'history': d['history'], 'simulation': simulate(DEFAULTS | {'iterations': 50}, d['latest'], d['history'])}
(Path(__file__).parent/'shared-fixtures.json').write_text(json.dumps(fixture, allow_nan=False, indent=2)+'\n')
