import assert from 'node:assert/strict';
import test from 'node:test';
import {fredPlot, observationPeriod, oldObservation} from '../src/lib/fred-indicators.ts';

test('quarter and annual disclosure dates refer to the observation period, not its first day', () => {
  assert.equal(observationPeriod('2026-04-01', 'Q'), '2026 Q2');
  assert.equal(observationPeriod('2026-11-01', 'M'), '2026-11');
  assert.equal(oldObservation('2025-01-01', 'A', '2026-12-13'), false);
  assert.equal(oldObservation('2023-11-01', 'M', '2026-12-13'), true);
});

test('chart positions reflect real elapsed time and break across missing monthly periods', () => {
  const plot = fredPlot([{date:'2020-01-01',value:1},{date:'2020-02-01',value:2},{date:'2020-06-01',value:3}], 'M')!;
  assert.equal((plot.path.match(/M/g) ?? []).length, 2);
  assert.equal((plot.path.match(/L/g) ?? []).length, 1);
  assert.ok(plot.x(Date.parse('2020-02-01')) < 85 + 740 / 2);
  assert.equal(fredPlot([], 'M'), null);
  assert.ok(!fredPlot([{date:'2020-01-01',value:0}], 'M')!.path.includes('NaN'));
});
