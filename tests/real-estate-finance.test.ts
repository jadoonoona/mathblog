import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import {
  defaults,
  model,
  simulate,
  optimise,
  residualLand,
  sensitivities,
  scenarios,
  irr,
  bootstrapPairs,
  empiricalTail,
  summariseSimulation,
  type Assumptions,
} from "../src/lib/real-estate-finance.ts";
const fixture = JSON.parse(
  readFileSync(
    new URL(
      "../projects/real-estate-finance/tests/shared-fixtures.json",
      import.meta.url,
    ),
    "utf8",
  ),
);
function equal(actual: unknown, expected: unknown, path = "root") {
  if (typeof expected === "number") {
    assert.equal(typeof actual, "number", path);
    assert.ok(
      Math.abs(Number(actual) - expected) <=
        Math.max(
          Math.abs(expected) > 1e5 ? 0.001 : 1e-10,
          Math.abs(expected) * 1e-9,
        ),
      `${path}: ${actual} != ${expected}`,
    );
  } else if (Array.isArray(expected)) {
    assert.ok(Array.isArray(actual), path);
    assert.equal(actual.length, expected.length, path);
    expected.forEach((v, i) => equal(actual[i], v, `${path}[${i}]`));
  } else if (expected && typeof expected === "object")
    for (const [k, v] of Object.entries(expected))
      equal((actual as Record<string, unknown>)[k], v, `${path}.${k}`);
  else assert.equal(actual, expected, path);
}
test("browser and Python match every output and annual cash flow across 13 shared financial fixtures", () => {
  for (const c of fixture.cases)
    equal(model(c.inputs, fixture.macro), c.expected, JSON.stringify(c.inputs));
});
test("browser and Python simulation reproduce the same paired bootstrap, full cash flows and risk statistics", async () => {
  const s = await simulate(
    { ...defaults, iterations: 50 },
    fixture.demo_macro,
    fixture.history,
  );
  equal(s, fixture.simulation);
  const again = await simulate(
    { ...defaults, iterations: 50 },
    fixture.demo_macro,
    fixture.history,
  );
  assert.deepEqual(s, again);
  for (const v of Object.values(s.probabilities)) assert.ok(v >= 0 && v <= 1);
  assert.ok(s.es95 >= s.var95);
});
test("fractional tail weights and undefined IRR preserve downside risk", () => {
  equal(empiricalTail([...Array(19).fill(0), 10, 100], 95), {
    valueAtRisk: 10,
    expectedShortfall: 100.5 / 1.05,
  });
  const result = summariseSimulation(
    fixture.simulation.samples.slice(0, 2).map((sample: object) => ({
      ...sample,
      equity_irr: null,
      target_npv: -1,
    })) as Parameters<typeof summariseSimulation>[0],
    defaults,
  );
  assert.equal(result.valid_irr, 0);
  assert.equal(result.undefined_irr, 2);
  assert.equal(result.below_target_given_valid, null);
  assert.equal(result.probabilities.negative_target_npv, 1);
});
test("invalid financial inputs are rejected and valid extremes do not produce NaN or Infinity", () => {
  for (const inputs of [
    { going_cap: -0.01 },
    { vacancy: 1.1 },
    { ltc: 0.9, mezz_ltc: 0.1 },
    { iterations: 0 },
    { seed: -1 },
    { construction_draws: [1] },
    { land_cost: NaN },
  ])
    assert.throws(() => model(inputs, fixture.macro));
  for (const inputs of [
    { vacancy: 1 },
    { ltc: 0 },
    { delay_years: 10 },
    { fixed_rate: 0.9, rate_type: "fixed" },
    { rental_growth: -0.2 },
    { exit_cap: 0.8 },
  ]) {
    const r = model(inputs, fixture.macro);
    const scan = (v: unknown) => {
      if (typeof v === "number") assert.ok(Number.isFinite(v));
      else if (v && typeof v === "object") Object.values(v).forEach(scan);
    };
    scan(r);
  }
  assert.equal(irr([-100, 230, -132]), null);
  assert.equal(irr([-100, -1]), null);
  assert.ok(Math.abs(irr([-100, 110])! - 0.1) < 1e-10);
});
test("financing optimisation handles infeasibility and picks objectives from feasible candidates only", () => {
  const p = { ...defaults, target_irr: -0.2 },
    o = optimise(p, fixture.macro);
  assert.equal(o.points.length, 86);
  assert.ok(o.feasible_count > 0);
  const feasible = o.points.filter((p) => p.feasible);
  assert.equal(
    o.max_irr?.equity_irr,
    Math.max(...feasible.map((p) => p.equity_irr!)),
  );
  assert.equal(
    o.max_npv?.equity_npv,
    Math.max(...feasible.map((p) => p.equity_npv)),
  );
  assert.equal(
    o.min_equity?.funding_equity,
    Math.min(...feasible.map((p) => p.funding_equity)),
  );
  assert.equal(
    optimise({ ...defaults, target_irr: 1.5 }, fixture.macro).max_debt,
    null,
  );
});
test("land acquisition boundary satisfies all constraints and a higher price breaches at least one", () => {
  const p = { ...defaults, target_irr: 0.08, min_dscr: 1.5 },
    land = residualLand(p, fixture.macro);
  assert.ok(land.maximum !== null);
  assert.equal(
    model({ ...p, land_cost: land.maximum! }, fixture.macro).feasible,
    true,
  );
  assert.equal(
    model({ ...p, land_cost: land.maximum! + 1e6 }, fixture.macro).feasible,
    false,
  );
  assert.equal(
    residualLand({ ...defaults, monthly_rent: 1000 }, fixture.macro).maximum,
    null,
  );
});
test("all five sensitivity grids contain the exact base model and stress scenarios are recalculated", () => {
  const base = model(defaults, fixture.macro),
    grids = sensitivities(defaults, fixture.macro);
  assert.equal(grids.length, 5);
  for (const g of grids) {
    const i = g.xs.indexOf(g.base_x),
      j = g.ys.indexOf(g.base_y);
    assert.equal(g.values[j][i], base[g.output]);
  }
  const s = scenarios(defaults, fixture.macro);
  assert.equal(s[1].equity_irr, base.equity_irr);
  assert.ok(s[3].equity_npv < s[1].equity_npv);
});
test("bootstrap matches calendar years across missing months and cancellation stops stale simulation work", async () => {
  assert.throws(() => bootstrapPairs([]));
  const missing = fixture.history.filter((_: unknown, i: number) => i !== 50);
  assert.equal(bootstrapPairs(missing).length, fixture.history.length - 14);
  await assert.rejects(
    simulate(
      { ...defaults, iterations: 500 },
      fixture.demo_macro,
      fixture.history,
      undefined,
      () => true,
    ),
    /cancelled/,
  );
});
test("page integrates site styling, API provenance, downloadable outputs and all required dashboard sections", () => {
  const page = readFileSync(
    new URL("../src/components/RealEstateFinance.astro", import.meta.url),
    "utf8",
  );
  for (const id of [
    "overview",
    "macro",
    "assumptions",
    "valuation",
    "capital",
    "feasibility",
    "risk",
    "decision",
    "methodology",
  ])
    assert.ok(page.includes(`id="${id}"`));
  const script = readFileSync(
    new URL("../src/scripts/real-estate-finance.ts", import.meta.url),
    "utf8",
  );
  assert.ok(script.includes("markStale"));
  assert.match(script, /revision\s*!==\s*thisRevision/);
  for (const source of [
    page,
    script,
    readFileSync(
      new URL("../src/lib/real-estate-finance.ts", import.meta.url),
      "utf8",
    ),
  ])
    assert.ok(!source.includes("BOK_ECOS_API_KEY"));
  const workflow = readFileSync(
    new URL("../.github/workflows/deploy.yaml", import.meta.url),
    "utf8",
  );
  assert.ok(workflow.includes("'25 22 * * *'"));
  assert.equal((workflow.match(/actions\/deploy-pages/g) || []).length, 1);
});
