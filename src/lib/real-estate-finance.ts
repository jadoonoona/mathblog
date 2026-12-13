/** Annual KRW development engine. Python parity is verified with shared fixtures. */
import config from "../../projects/real-estate-finance/config.json" with { type: "json" };
export const defaults = config.assumptions;
export type Assumptions = typeof defaults;
export type Macro = {
  base: number;
  treasury: number;
  cd: number;
  corporate?: number;
};
export type Observation = Macro & { date: string };
export type Row = {
  year: number;
  phase: string;
  development: number;
  debt_draw: number;
  interest: number;
  capitalised_interest: number;
  fees: number;
  noi: number;
  capex: number;
  debt_service: number;
  principal: number;
  exit: number;
  balloon: number;
  balance: number;
  senior_balance: number;
  mezz_balance: number;
  project_cf: number;
  equity_cf: number;
  dscr: number | null;
  icr: number | null;
};
export const npv = (rate: number, flows: number[]) =>
  flows.reduce((s, v, t) => s + v / (1 + rate) ** t, 0);
export function irr(flows: number[]): number | null {
  const signs = flows
    .filter((v) => Math.abs(v) > 1e-5)
    .map((v) => (v > 0 ? 1 : -1));
  if (
    signs[0] !== -1 ||
    signs.at(-1) !== 1 ||
    signs.slice(1).filter((v, i) => v !== signs[i]).length !== 1
  )
    return null;
  let lo = -0.999,
    hi = 1;
  while (npv(hi, flows) > 0 && hi < 1024) hi *= 2;
  if (npv(lo, flows) * npv(hi, flows) > 0) return null;
  for (let i = 0; i < 90; i++) {
    const m = (lo + hi) / 2;
    if (npv(m, flows) > 0) lo = m;
    else hi = m;
  }
  return (lo + hi) / 2;
}
export function validate(p: Assumptions, m: Macro) {
  for (const [k, d] of Object.entries(defaults))
    if (typeof d === "number" && !Number.isFinite(p[k as keyof Assumptions]))
      throw Error(`${k}: enter a finite number`);
  for (const k of [
    "vacancy",
    "opex_ratio",
    "ltc",
    "mezz_ltc",
    "selling_cost",
    "contingency",
    "financing_fee",
    "delay_probability",
    "max_ltv",
  ] as const)
    if (p[k] < 0 || p[k] > 1) throw Error(`${k}: must be between 0 and 100%`);
  if (p.ltc + p.mezz_ltc > 0.95 + 1e-12)
    throw Error("Combined senior and mezzanine LTC must not exceed 95%");
  for (const k of [
    "rentable_area",
    "land_cost",
    "construction_cost",
    "other_cost",
    "monthly_rent",
    "liquidity_reserve",
    "parking_income",
    "other_income",
    "annual_capex",
    "annual_leasing",
    "site_area",
    "growth_sd",
    "vacancy_sd",
    "overrun_sd",
    "premium_sd",
    "exit_cap_sd",
    "min_dscr",
  ] as const)
    if (p[k] < 0) throw Error(`${k}: cannot be negative`);
  for (const k of [
    "construction_years",
    "holding_years",
    "amortisation_years",
  ] as const)
    if (!Number.isInteger(p[k]) || p[k] < 1 || p[k] > 40)
      throw Error(`${k}: use whole years between 1 and 40`);
  if (
    !Number.isInteger(p.delay_years) ||
    p.delay_years < 0 ||
    p.delay_years > 10
  )
    throw Error("delay_years: use whole years between 0 and 10");
  for (const k of [
    "rental_growth",
    "project_discount",
    "equity_discount",
    "target_irr",
  ] as const)
    if (p[k] <= -0.95 || p[k] > 2)
      throw Error(`${k}: outside supported range (-95%, 200%]`);
  if (
    !["base", "treasury", "cd"].every((k) =>
      Number.isFinite(m[k as keyof Macro]),
    )
  )
    throw Error("Missing or invalid macroeconomic benchmark");
  if (
    !["fixed", "floating"].includes(p.rate_type) ||
    !["interest-only", "amortising"].includes(p.repayment)
  )
    throw Error("Invalid debt convention");
  if (typeof p.capitalise_interest !== "boolean")
    throw Error("capitalise_interest must be boolean");
  if (
    !Array.isArray(p.construction_draws) ||
    p.construction_draws.length !== p.construction_years ||
    p.construction_draws.some((w) => !Number.isFinite(w) || w < 0) ||
    p.construction_draws.reduce((s, v) => s + v, 0) <= 0
  )
    throw Error(
      "Draw schedule needs one non-negative weight per construction year and a positive total",
    );
  if (
    !Number.isInteger(p.iterations) ||
    p.iterations < 1 ||
    p.iterations > 20000
  )
    throw Error("Simulation count must be an integer from 1 to 20,000");
  if (!Number.isInteger(p.seed) || p.seed < 0 || p.seed > 4294967295)
    throw Error("Seed must be an unsigned 32-bit integer");
  if (p.ltc_step < 0.001 || p.ltc_step > 0.85)
    throw Error("LTC step must be between 0.1% and 85%");
}
function calculateModel(inputs: Partial<Assumptions>, m: Macro) {
  const p = { ...defaults, ...inputs };
  validate(p, m);
  const cap = p.going_cap || m.treasury + p.property_premium,
    exitCap = p.exit_cap || m.treasury + p.property_premium;
  if (Math.min(cap, exitCap) <= 0)
    throw Error("Cap rates must be positive; 0 selects benchmark + premium");
  const sr = p.rate_type === "fixed" ? p.fixed_rate : m.cd + p.senior_spread;
  const mr =
    p.rate_type === "fixed"
      ? p.fixed_rate + p.mezz_spread - p.senior_spread
      : m.cd + p.mezz_spread;
  if (Math.min(sr, mr) < 0) throw Error("Debt rates must be non-negative");
  const c = p.construction_years + p.delay_years,
    h = p.holding_years;
  const costs = (p.construction_cost + p.other_cost) * (1 + p.contingency),
    eligible = p.land_cost + costs;
  const facility = eligible * p.ltc,
    mezz = eligible * p.mezz_ltc,
    fees = (facility + mezz) * p.financing_fee;
  const weights = p.construction_draws.map(
    (w) => w / p.construction_draws.reduce((s, v) => s + v, 0),
  );
  const gross = p.rentable_area * p.monthly_rent * 12,
    vacancyLoss = gross * p.vacancy;
  const egi = gross - vacancyLoss + p.parking_income + p.other_income,
    opex = egi * p.opex_ratio,
    noi = egi - opex,
    value = noi / cap;
  let senior = p.land_cost * p.ltc,
    junior = p.land_cost * p.mezz_ltc;
  const initialDraw = senior + junior;
  const rows: Row[] = [
    {
      year: 0,
      phase: "Acquisition",
      development: p.land_cost,
      debt_draw: initialDraw,
      interest: 0,
      capitalised_interest: 0,
      fees,
      noi: 0,
      capex: 0,
      debt_service: 0,
      principal: 0,
      exit: 0,
      balloon: 0,
      balance: initialDraw,
      senior_balance: senior,
      mezz_balance: junior,
      project_cf: -p.land_cost,
      equity_cf: -p.land_cost + initialDraw - fees - p.liquidity_reserve,
      dscr: null,
      icr: null,
    },
  ];
  let constructionInterest = 0;
  for (let t = 1; t <= c; t++) {
    const spend = t <= weights.length ? costs * weights[t - 1] : 0,
      sd = spend * p.ltc,
      md = spend * p.mezz_ltc;
    const si = (senior + sd / 2) * sr,
      mi = (junior + md / 2) * mr,
      interest = si + mi,
      capitalised = p.capitalise_interest ? interest : 0;
    constructionInterest += interest;
    senior += sd + (p.capitalise_interest ? si : 0);
    junior += md + (p.capitalise_interest ? mi : 0);
    rows.push({
      year: t,
      phase: spend ? "Construction" : "Delay",
      development: spend,
      debt_draw: sd + md,
      interest,
      capitalised_interest: capitalised,
      fees: 0,
      noi: 0,
      capex: 0,
      debt_service: interest - capitalised,
      principal: 0,
      exit: 0,
      balloon: 0,
      balance: senior + junior,
      senior_balance: senior,
      mezz_balance: junior,
      project_cf: -spend,
      equity_cf: -spend + sd + md - interest + capitalised,
      dscr: null,
      icr: null,
    });
  }
  const completionDebt = senior + junior,
    seniorAmort = senior / p.amortisation_years,
    juniorAmort = junior / p.amortisation_years;
  const terminal = (noi * (1 + p.rental_growth) ** h) / exitCap,
    netExit = terminal * (1 - p.selling_cost);
  const opFlows: number[] = [],
    dscrs: number[] = [],
    icrs: number[] = [];
  let exitDebt = 0;
  for (let j = 1; j <= h; j++) {
    const n = noi * (1 + p.rental_growth) ** (j - 1),
      interest = senior * sr + junior * mr;
    const sp = p.repayment === "amortising" ? Math.min(senior, seniorAmort) : 0,
      mp = p.repayment === "amortising" ? Math.min(junior, juniorAmort) : 0,
      principal = sp + mp;
    senior = Math.max(0, senior - sp);
    junior = Math.max(0, junior - mp);
    const service = interest + principal,
      dscr = service > 0 ? n / service : null,
      icr = interest > 0 ? n / interest : null;
    if (dscr !== null) dscrs.push(dscr);
    if (icr !== null) icrs.push(icr);
    const capex = p.annual_capex + p.annual_leasing,
      op = n - capex,
      sale = j === h ? netExit : 0,
      balloon = j === h ? senior + junior : 0;
    opFlows.push(op);
    if (j === h) {
      exitDebt = balloon;
      senior = 0;
      junior = 0;
    }
    rows.push({
      year: c + j,
      phase: j === h ? "Exit" : "Operation",
      development: 0,
      debt_draw: 0,
      interest,
      capitalised_interest: 0,
      fees: 0,
      noi: n,
      capex,
      debt_service: service,
      principal,
      exit: sale,
      balloon,
      balance: senior + junior,
      senior_balance: senior,
      mezz_balance: junior,
      project_cf: op + sale,
      equity_cf:
        op - service + sale - balloon + (j === h ? p.liquidity_reserve : 0),
      dscr,
      icr,
    });
  }
  const schedule = rows.map((row) => {
    const factor =
      row.year > c ? (1 + p.rental_growth) ** (row.year - c - 1) : 0;
    return {
      ...row,
      gross_rent: gross * factor,
      vacancy_loss: vacancyLoss * factor,
      egi: egi * factor,
      opex: opex * factor,
    };
  });
  const project = rows.map((r) => r.project_cf),
    equity = rows.map((r) => r.equity_cf);
  const invested = -equity.reduce((s, f) => s + Math.min(0, f), 0),
    distributions = equity.reduce((s, f) => s + Math.max(0, f), 0);
  const totalCost =
    eligible + fees + constructionInterest + p.liquidity_reserve;
  const completionDcf =
    opFlows.reduce(
      (s, f, i) => s + f / (1 + p.project_discount) ** (i + 1),
      0,
    ) +
    netExit / (1 + p.project_discount) ** h;
  const equityIrr = irr(equity),
    projectIrr = irr(project),
    warnings: string[] = [];
  if (equityIrr === null || projectIrr === null)
    warnings.push(
      "IRR undefined or ambiguous: cash flows lack a unique conventional sign change.",
    );
  if (p.capitalise_interest && completionDebt)
    warnings.push(
      "Capitalised construction interest increases debt above the base LTC commitment; additional lender approval is assumed.",
    );
  if (p.repayment === "interest-only" && completionDebt)
    warnings.push(
      "Operating DSCR covers interest only; balloon repayment is assessed separately at exit.",
    );
  const ltv = value > 0 ? completionDebt / value : completionDebt ? null : 0,
    minDscr = dscrs.length ? Math.min(...dscrs) : null,
    shortfall = Math.max(0, exitDebt - netExit);
  const constraints = {
    return: equityIrr !== null && equityIrr >= p.target_irr,
    dscr: completionDebt === 0 || (minDscr !== null && minDscr >= p.min_dscr),
    ltv: ltv !== null && ltv <= p.max_ltv,
    exit: shortfall < 1,
  };
  const initialService = rows[c + 1].debt_service,
    rentalCapacity = gross * (1 - p.opex_ratio),
    extraNoi = (p.parking_income + p.other_income) * (1 - p.opex_ratio),
    requiredNoi = initialService + p.annual_capex + p.annual_leasing;
  const rentDenominator =
    p.rentable_area * 12 * (1 - p.vacancy) * (1 - p.opex_ratio);
  const hurdlePv =
      npv(p.target_irr, equity) - netExit / (1 + p.target_irr) ** (c + h),
    requiredExit = -hurdlePv * (1 + p.target_irr) ** (c + h);
  return {
    gross_rent: gross,
    vacancy_loss: vacancyLoss,
    egi,
    opex,
    noi,
    going_cap: cap,
    exit_cap: exitCap,
    senior_rate: sr,
    mezz_rate: mr,
    property_value: value,
    completion_dcf: completionDcf,
    present_dcf: completionDcf / (1 + p.project_discount) ** c,
    terminal_value: terminal,
    net_exit: netExit,
    eligible_cost: eligible,
    total_cost: totalCost,
    fees,
    construction_interest: constructionInterest,
    total_interest: rows.reduce((s, r) => s + r.interest, 0),
    senior_commitment: facility,
    mezz_commitment: mezz,
    completion_debt: completionDebt,
    funding_equity: totalCost - completionDebt,
    invested_equity: invested,
    distributions,
    ltc: eligible ? completionDebt / eligible : 0,
    ltv,
    min_dscr: minDscr,
    min_icr: icrs.length ? Math.min(...icrs) : null,
    debt_yield: completionDebt ? noi / completionDebt : null,
    exit_debt: exitDebt,
    exit_coverage: exitDebt ? netExit / exitDebt : null,
    shortfall,
    project_irr: projectIrr,
    equity_irr: equityIrr,
    project_npv: npv(p.project_discount, project),
    equity_npv: npv(p.equity_discount, equity),
    equity_multiple: invested ? distributions / invested : null,
    return_on_cost: eligible ? noi / eligible : null,
    development_profit: value - eligible,
    development_margin: value ? (value - eligible) / value : null,
    cash_on_cash: invested ? (opFlows[0] - initialService) / invested : null,
    profit_on_equity: invested ? (distributions - invested) / invested : null,
    break_even_rent: rentDenominator
      ? Math.max(0, requiredNoi - extraNoi) / rentDenominator
      : null,
    break_even_occupancy: rentalCapacity
      ? Math.max(0, requiredNoi - extraNoi) / rentalCapacity
      : null,
    break_even_exit_cap:
      requiredExit > 0
        ? (noi * (1 + p.rental_growth) ** h * (1 - p.selling_cost)) /
          requiredExit
        : null,
    constraints,
    feasible: Object.values(constraints).every(Boolean),
    warnings,
    rows: schedule,
  };
}
/** Guard presentation and exported JSON against overflow from extreme finite inputs. */
export function model(inputs: Partial<Assumptions>, m: Macro) {
  const result = calculateModel(inputs, m);
  function finite(value: unknown): boolean {
    if (typeof value === "number") return Number.isFinite(value);
    if (value && typeof value === "object")
      return Object.values(value).every(finite);
    return true;
  }
  if (!finite(result))
    throw Error(
      "Assumptions produce non-finite financial outputs; reduce extreme input values",
    );
  return result;
}
export type Result = ReturnType<typeof model>;
export const summaryKeys = [
  "property_value",
  "completion_dcf",
  "total_cost",
  "funding_equity",
  "total_interest",
  "project_irr",
  "equity_irr",
  "project_npv",
  "equity_npv",
  "ltv",
  "min_dscr",
  "shortfall",
  "completion_debt",
  "exit_coverage",
] as const;
export const summary = (r: Result) =>
  Object.fromEntries(summaryKeys.map((k) => [k, r[k]])) as Pick<
    Result,
    (typeof summaryKeys)[number]
  >;
export function optimise(p: Assumptions, m: Macro) {
  const ceiling = Math.min(0.85, 0.95 - p.mezz_ltc),
    step = p.ltc_step;
  if (step < 0.001 || step > 0.85) throw Error("Invalid LTC step");
  const levels = [
    ...new Set([
      ...Array.from({ length: Math.floor(ceiling / step) + 1 }, (_, i) =>
        Number((i * step).toFixed(10)),
      ),
      ceiling,
    ]),
  ].sort((a, b) => a - b);
  const points = levels.map((ltc) => {
      const r = model({ ...p, ltc }, m);
      return { ...summary(r), ltc, feasible: r.feasible };
    }),
    feasible = points.filter((p) => p.feasible);
  const best = (
    k: "completion_debt" | "equity_irr" | "equity_npv" | "funding_equity",
    direction = 1,
  ) =>
    feasible.reduce<(typeof points)[number] | null>(
      (b, r) =>
        !b || direction * (r[k] ?? -Infinity) > direction * (b[k] ?? -Infinity)
          ? r
          : b,
      null,
    );
  return {
    points,
    feasible_count: feasible.length,
    max_debt: best("completion_debt"),
    max_irr: best("equity_irr"),
    max_npv: best("equity_npv"),
    min_equity: best("funding_equity", -1),
  };
}
export function residualLand(p: Assumptions, m: Macro) {
  const evaluate = (price: number) => {
    const r = model({ ...p, land_cost: price }, m);
    return {
      r,
      margins: [
        r.equity_irr !== null ? r.equity_irr - p.target_irr : -100,
        r.min_dscr !== null
          ? r.min_dscr - p.min_dscr
          : r.completion_debt === 0
            ? 1
            : -100,
        r.ltv !== null ? p.max_ltv - r.ltv : -100,
        (r.net_exit - r.exit_debt) / Math.max(1, r.eligible_cost),
      ],
    };
  };
  let upper = Math.max(
    p.land_cost * 2,
    p.construction_cost + p.other_cost,
    1e9,
  );
  for (let i = 0; i < 15 && evaluate(upper).r.feasible; i++) upper *= 2;
  const grid = Array.from({ length: 101 }, (_, i) => ({
    price: (upper * i) / 100,
    ...evaluate((upper * i) / 100),
  }));
  const monotone = grid
    .slice(1)
    .every((v, i) => v.margins.every((b, j) => b <= grid[i].margins[j] + 1e-8));
  const feasible = grid.filter((v) => v.r.feasible);
  if (!feasible.length)
    return {
      maximum: null,
      discount: null,
      per_pyeong: null,
      binding: "No feasible land price on the search grid",
      method: "grid",
      search_upper: upper,
    };
  let lo = feasible.at(-1)!.price,
    hi = Math.min(upper, lo + upper / 100);
  if (monotone)
    for (let i = 0; i < 60; i++) {
      const mid = (lo + hi) / 2;
      if (evaluate(mid).r.feasible) lo = mid;
      else hi = mid;
    }
  const { margins, r } = evaluate(lo),
    index = margins.reduce(
      (best, v, i) => (Math.abs(v) < Math.abs(margins[best]) ? i : best),
      0,
    );
  return {
    maximum: lo,
    discount: Math.max(0, p.land_cost - lo),
    per_pyeong: p.site_area ? lo / p.site_area : null,
    binding: [
      "Target equity IRR",
      "Minimum DSCR",
      "Maximum LTV",
      "Exit repayment",
    ][index],
    method: monotone
      ? "bisection after monotonic grid check"
      : "grid only; monotonicity not established; resolution = upper bound / 100",
    search_upper: upper,
    search_capped: r.feasible && lo >= upper,
  };
}
export function scenario(
  p: Assumptions,
  m: Macro,
  name: string,
  treasury: number,
  cd: number,
  vacancy: number,
  growth: number,
  overrun: number,
  delay: number,
  expansion: number,
) {
  const q = {
    ...p,
    vacancy,
    rental_growth: growth,
    construction_cost: p.construction_cost * (1 + overrun),
    other_cost: p.other_cost * (1 + overrun),
    delay_years: Math.min(10, p.delay_years + delay),
    going_cap: Math.max(
      0.005,
      (p.going_cap || m.treasury + p.property_premium) + treasury,
    ),
    exit_cap: Math.max(
      0.005,
      (p.exit_cap || m.treasury + p.property_premium) + treasury + expansion,
    ),
  };
  return { name, ...summary(model(q, { ...m, cd: Math.max(0, m.cd + cd) })) };
}
export const scenarios = (p: Assumptions, m: Macro) => [
  scenario(p, m, "Upside", -0.005, -0.005, 0.05, 0.03, 0, 0, 0),
  scenario(p, m, "Current base", 0, 0, p.vacancy, p.rental_growth, 0, 0, 0),
  scenario(p, m, "Stress", 0.01, 0.015, 0.18, 0, 0.1, 0, 0),
  scenario(p, m, "Severe combined", 0.02, 0.03, 0.3, -0.01, 0.25, 2, 0.015),
];
export function sensitivities(p: Assumptions, m: Macro) {
  const base = model(p, m),
    centres = {
      ...p,
      going_cap: base.going_cap,
      exit_cap: base.exit_cap,
      fixed_rate: base.senior_rate,
      overrun: 0,
    };
  const defs = [
    ["Property value", "going_cap", "vacancy", "property_value", 0.005, 0.03],
    ["Equity return", "exit_cap", "rental_growth", "equity_irr", 0.005, 0.01],
    ["Debt coverage", "fixed_rate", "vacancy", "min_dscr", 0.01, 0.03],
    ["Development feasibility", "land_cost", "overrun", "equity_npv", 5e9, 0.1],
    ["Capital structure", "ltc", "fixed_rate", "equity_irr", 0.1, 0.01],
  ] as const;
  return defs.map(([title, xkey, ykey, output, dx, dy]) => {
    const axis = (k: typeof xkey | typeof ykey, d: number) =>
      [
        ...new Set(
          [-2, -1, 0, 1, 2].map((i) => {
            let v = centres[k] + i * d;
            if (k === "vacancy" || k === "ltc")
              v = Math.min(k === "ltc" ? 0.95 - p.mezz_ltc : 1, Math.max(0, v));
            if (
              ["going_cap", "exit_cap", "fixed_rate", "land_cost"].includes(k)
            )
              v = Math.max(k.includes("cap") ? 0.005 : 0, v);
            return v;
          }),
        ),
      ].sort((a, b) => a - b);
    const xs = axis(xkey, dx),
      ys = axis(ykey, dy);
    return {
      title,
      xkey,
      ykey,
      output,
      xs,
      ys,
      base_x: centres[xkey],
      base_y: centres[ykey],
      values: ys.map((y) =>
        xs.map((x) => {
          const q = { ...p, [xkey]: x, [ykey]: y };
          if (xkey === "fixed_rate" || ykey === "fixed_rate")
            q.rate_type = "fixed";
          if (ykey === "overrun") q.construction_cost *= 1 + y;
          return model(q, m)[output];
        }),
      ),
    };
  });
}
export function bootstrapPairs(history: Observation[]) {
  const months = new Map(history.map((r) => [r.date.slice(0, 7), r]));
  const pairs = [...months.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .flatMap(([date, r]) => {
      const prior = months.get(
        `${Number(date.slice(0, 4)) - 1}${date.slice(4)}`,
      );
      if (!prior) return [];
      const pair = [r.treasury - prior.treasury, r.cd - prior.cd];
      return pair.every(Number.isFinite) ? [pair] : [];
    });
  if (pairs.length < 24)
    throw Error("At least 24 valid paired 12-month changes are required");
  return pairs;
}
export class Random {
  state: number;
  constructor(seed: number) {
    this.state = seed >>> 0;
  }
  uniform() {
    this.state = (Math.imul(1664525, this.state) + 1013904223) >>> 0;
    return (this.state + 0.5) / 4294967296;
  }
  normal() {
    return (
      Math.sqrt(-2 * Math.log(this.uniform())) *
      Math.cos(2 * Math.PI * this.uniform())
    );
  }
}
export const quantile = (sorted: number[], q: number) => {
  if (!sorted.length) return null;
  const x = (sorted.length - 1) * q,
    i = Math.floor(x);
  return (
    sorted[i] +
    (sorted[Math.min(i + 1, sorted.length - 1)] - sorted[i]) * (x - i)
  );
};
export function sampleModel(
  p: Assumptions,
  m: Macro,
  base: Result,
  pairs: number[][],
  rng: Random,
) {
  const bounded = (v: number, lo: number, hi: number) =>
      Math.max(lo, Math.min(hi, v)),
    shock = pairs[Math.floor(rng.uniform() * pairs.length)];
  const growth = bounded(
      p.rental_growth + p.growth_sd * rng.normal(),
      -0.15,
      0.15,
    ),
    vacancy = bounded(p.vacancy + p.vacancy_sd * rng.normal(), 0, 1),
    overrun = bounded(p.overrun_mean + p.overrun_sd * rng.normal(), 0, 1),
    delay = rng.uniform() < p.delay_probability ? 1 : 0,
    premium = bounded(
      p.property_premium + p.premium_sd * rng.normal(),
      0.001,
      0.15,
    ),
    exitNoise = p.exit_cap_sd * rng.normal();
  const q = {
    ...p,
    rental_growth: growth,
    vacancy,
    construction_cost: p.construction_cost * (1 + overrun),
    other_cost: p.other_cost * (1 + overrun),
    delay_years: Math.min(10, p.delay_years + delay),
    going_cap: Math.max(
      0.005,
      base.going_cap + shock[0] + premium - p.property_premium,
    ),
    exit_cap: Math.max(
      0.005,
      base.exit_cap + shock[0] + premium - p.property_premium + exitNoise,
    ),
  };
  const rate = Math.max(0, m.cd + shock[1]),
    r = model(q, { ...m, cd: rate });
  return {
    equity_irr: r.equity_irr,
    equity_npv: r.equity_npv,
    target_npv: npv(p.target_irr, r.rows.map((row) => row.equity_cf)),
    nominal_loss: r.invested_equity - r.distributions,
    invested_equity: r.invested_equity,
    distributions: r.distributions,
    min_dscr: r.min_dscr,
    ltv: r.ltv,
    shortfall: r.shortfall,
    cd: rate,
    treasury_shock: shock[0],
    cd_shock: shock[1],
    growth,
    vacancy,
    overrun,
    delay,
    premium,
    exit_cap: q.exit_cap,
  };
}
export type Sample = ReturnType<typeof sampleModel>;
function ranks(values: number[]) {
  const ordered = values.map((v, i) => ({ v, i })).sort((a, b) => a.v - b.v),
    out: number[] = [];
  for (let i = 0; i < ordered.length;) {
    let j = i + 1;
    while (j < ordered.length && ordered[j].v === ordered[i].v) j++;
    for (let k = i; k < j; k++) out[ordered[k].i] = (i + j - 1) / 2;
    i = j;
  }
  return out;
}
export function rankCorrelation(x: number[], y: number[]) {
  const a = ranks(x),
    b = ranks(y),
    mean = (x.length - 1) / 2;
  let ab = 0,
    aa = 0,
    bb = 0;
  for (let i = 0; i < a.length; i++) {
    ab += (a[i] - mean) * (b[i] - mean);
    aa += (a[i] - mean) ** 2;
    bb += (b[i] - mean) ** 2;
  }
  return aa && bb ? ab / Math.sqrt(aa * bb) : 0;
}
export function empiricalTail(sortedLosses: number[], percentile: number) {
  const count = sortedLosses.length;
  const rank = count * percentile;
  const boundary = Math.floor(rank / 100);
  const fraction = rank % 100;
  const valueAtRisk = sortedLosses[fraction === 0 ? boundary - 1 : boundary];
  const tail = sortedLosses.slice(boundary + 1).reduce((total, loss) => total + loss, 0)
    + sortedLosses[boundary] * (100 - fraction) / 100;
  return { valueAtRisk, expectedShortfall: tail / (count * (100 - percentile) / 100) };
}

export function summariseSimulation(samples: Sample[], p: Assumptions) {
  const valid = samples
      .flatMap((s) => (s.equity_irr === null ? [] : [s.equity_irr]))
      .sort((a, b) => a - b),
    mean = valid.length
      ? valid.reduce((a, b) => a + b, 0) / valid.length
      : null;
  const probability = (fn: (s: Sample) => boolean) =>
    samples.filter(fn).length / samples.length;
  const losses = samples
      .map((s) => Math.max(0, s.nominal_loss))
      .sort((a, b) => a - b);
  const economicLosses = samples.map((s) => -s.equity_npv).sort((a, b) => a - b);
  const nominal95 = empiricalTail(losses, 95);
  const nominal99 = empiricalTail(losses, 99);
  const economic95 = empiricalTail(economicLosses, 95);
  const economic99 = empiricalTail(economicLosses, 99);
  const belowTarget = valid.filter((value) => value < p.target_irr).length;
  const keys = [
    "cd_shock",
    "treasury_shock",
    "growth",
    "vacancy",
    "overrun",
    "delay",
    "premium",
    "exit_cap",
  ] as const;
  return {
    iterations: samples.length,
    seed: p.seed,
    undefined_irr: samples.length - valid.length,
    valid_irr: valid.length,
    below_target_given_valid: valid.length ? belowTarget / valid.length : null,
    mean_irr: mean,
    median_irr: quantile(valid, 0.5),
    sd_irr:
      mean === null
        ? null
        : Math.sqrt(
            valid.reduce((s, v) => s + (v - mean) ** 2, 0) / valid.length,
          ),
    percentiles: Object.fromEntries(
      [5, 25, 50, 75, 95].map((k) => [String(k), quantile(valid, k / 100)]),
    ),
    probabilities: {
      nominal_loss: probability((s) => s.nominal_loss > 0),
      negative_npv: probability((s) => s.equity_npv < 0),
      below_target: belowTarget / samples.length,
      negative_target_npv: probability((s) => s.target_npv < 0),
      dscr_1: probability((s) => s.min_dscr !== null && s.min_dscr < 1),
      dscr_125: probability((s) => s.min_dscr !== null && s.min_dscr < 1.25),
      ltv_70: probability((s) => s.ltv === null || s.ltv > 0.7),
      shortfall: probability((s) => s.shortfall > 1),
    },
    var95: nominal95.valueAtRisk,
    es95: nominal95.expectedShortfall,
    var99: nominal99.valueAtRisk,
    es99: nominal99.expectedShortfall,
    economic_var95: economic95.valueAtRisk,
    economic_es95: economic95.expectedShortfall,
    economic_var99: economic99.valueAtRisk,
    economic_es99: economic99.expectedShortfall,
    samples,
    drivers: keys
      .map((driver) => ({
        driver,
        rho: rankCorrelation(
          samples.map((s) => s[driver]),
          samples.map((s) => s.equity_npv),
        ),
      }))
      .sort((a, b) => Math.abs(b.rho) - Math.abs(a.rho)),
  };
}
export type Simulation = ReturnType<typeof summariseSimulation>;
/** Yield between batches so simulation progress paints and edited assumptions can cancel it. */
export async function simulate(
  p: Assumptions,
  m: Macro,
  history: Observation[],
  progress?: (n: number) => void,
  cancelled?: () => boolean,
): Promise<Simulation> {
  const base = model(p, m),
    pairs = bootstrapPairs(history),
    rng = new Random(p.seed),
    samples: Sample[] = [];
  for (let i = 0; i < p.iterations; i++) {
    if (cancelled?.())
      throw Error("Simulation cancelled because assumptions changed");
    samples.push(sampleModel(p, m, base, pairs, rng));
    if (i % 100 === 99) {
      progress?.(i + 1);
      await new Promise((r) => setTimeout(r, 0));
    }
  }
  return summariseSimulation(samples, p);
}
