import json
import math
from pathlib import Path
import numpy as np
import pytest
from src.cashflow import DEFAULTS
from src.data_pipeline import demo
from src.simulation import simulate, bootstrap_pairs
from conftest import assert_nested_close


def test_seed_probabilities_nominal_loss_and_tail_definition():
    d = demo()
    p = DEFAULTS | {'iterations': 200}
    a = simulate(p, d['latest'], d['history'])
    b = simulate(p, d['latest'], d['history'])
    assert a == b
    assert all(0 <= v <= 1 for v in a['probabilities'].values())
    for s in a['samples']:
        assert s['nominal_loss'] == pytest.approx(s['invested_equity']-s['distributions'])
    losses = sorted(max(0, s['nominal_loss']) for s in a['samples'])
    assert a['var95'] == np.percentile(losses, 95)
    assert a['es95'] == pytest.approx(np.mean(losses[-math.ceil(.05*len(losses)):]))
    assert a['es95'] >= a['var95']
    assert simulate(p | {'seed': 43}, d['latest'], d['history'])['samples'] != a['samples']
    assert a['probabilities']['negative_npv'] != a['probabilities']['nominal_loss']
    json.dumps(a, allow_nan=False)

def test_bootstrap_uses_calendar_months_and_requires_enough_pairs():
    history = demo()['history']
    expected = len(history)-12
    assert len(bootstrap_pairs(history)) == expected
    removed = history[50]['date']
    history = [r for r in history if r['date'] != removed]
    assert len(bootstrap_pairs(history)) == expected-2
    with pytest.raises(ValueError): bootstrap_pairs([])
    with pytest.raises(ValueError): bootstrap_pairs(history[:24])

def test_simulation_shared_fixture():
    fixture = json.loads((Path(__file__).parent/'shared-fixtures.json').read_text())
    actual = simulate(DEFAULTS | {'iterations': 50}, fixture['demo_macro'], fixture['history'])
    assert_nested_close(actual, fixture['simulation'])
