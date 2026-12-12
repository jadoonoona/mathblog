import type { Assumptions } from "./real-estate-finance.ts";
export type Field = {
  key: keyof Assumptions;
  label: string;
  unit: string;
  scale: number;
  step: number;
  min?: number;
  max?: number;
};
const f = (
  key: Field["key"],
  label: string,
  unit = "",
  scale = 1,
  step = 0.01,
  min?: number,
  max?: number,
): Field => ({ key, label, unit, scale, step, min, max });
export const financeMoneyScale = (lang: string) => lang === "ko" ? 1e8 : 1e9;

export function localiseFinanceField(field: Field, lang: string): Field {
  if (lang !== "ko") return field;
  const scale = field.unit === "KRW bn" ? financeMoneyScale(lang)
    : field.key === "monthly_rent" ? 1e4 : field.scale;
  if (scale === field.scale) return field;
  const ratio = field.scale / scale;
  return {
    ...field, scale, unit: field.key === "monthly_rent" ? "KRW ten thousand" : field.unit,
    step: field.step * ratio,
    min: field.min === undefined ? undefined : field.min * ratio,
    max: field.max === undefined ? undefined : field.max * ratio,
  };
}

const money = (k: Field["key"], l: string) => f(k, l, "KRW bn", 1e9, 0.1, 0);
const pct = (k: Field["key"], l: string, min = 0, max = 100) =>
  f(k, l, "%", 0.01, 0.1, min, max);
export const controlGroups: { title: string; fields: Field[] }[] = [
  {
    title: "Property & development",
    fields: [
      f("rentable_area", "Income-producing rentable area", "pyeong", 1, 10, 0),
      money("land_cost", "Land acquisition"),
      money("construction_cost", "Construction"),
      money("other_cost", "Other development costs"),
      f("monthly_rent", "Monthly rent per pyeong", "KRW", 1, 1000, 0),
      pct("vacancy", "Stabilised vacancy"),
      pct("opex_ratio", "Operating expense ratio"),
      pct("rental_growth", "Annual rental growth", -94, 100),
      f("construction_years", "Construction period", "years", 1, 1, 1, 40),
      f("delay_years", "Additional construction delay", "years", 1, 1, 0, 10),
      f(
        "holding_years",
        "Operating period after completion",
        "years",
        1,
        1,
        1,
        40,
      ),
      pct("contingency", "Contingency on construction & other costs"),
      f("site_area", "Site area (0 = unspecified)", "pyeong", 1, 1, 0),
    ],
  },
  {
    title: "Financing",
    fields: [
      pct("ltc", "Senior loan to eligible cost", 0, 95),
      pct("senior_spread", "Senior credit spread"),
      pct("mezz_ltc", "Mezzanine loan to eligible cost", 0, 95),
      pct("mezz_spread", "Mezzanine credit spread"),
      pct("fixed_rate", "Fixed senior interest rate"),
      f(
        "amortisation_years",
        "Straight-line amortisation term",
        "years",
        1,
        1,
        1,
        40,
      ),
      pct("financing_fee", "Upfront fee on base debt commitments"),
      money("liquidity_reserve", "Liquidity reserve"),
    ],
  },
  {
    title: "Valuation & operating adjustments",
    fields: [
      pct("property_premium", "Property risk premium"),
      pct("going_cap", "Going-in cap rate (0 = automatic)"),
      pct("exit_cap", "Exit cap rate (0 = automatic)"),
      pct("project_discount", "Unlevered discount rate", -94, 100),
      pct("equity_discount", "Equity discount rate", -94, 100),
      pct("selling_cost", "Selling cost"),
      money("parking_income", "Annual parking revenue"),
      money("other_income", "Annual other operating income"),
      money("annual_capex", "Annual capital expenditure"),
      money("annual_leasing", "Annual leasing costs"),
    ],
  },
  {
    title: "Investment constraints",
    fields: [
      f("min_dscr", "Minimum operating DSCR", "x", 1, 0.05, 0),
      pct("max_ltv", "Maximum stabilised LTV"),
      pct("target_irr", "Target equity IRR", -94, 100),
      pct("ltc_step", "Capital structure grid increment", 0.1, 85),
    ],
  },
  {
    title: "Simulation assumptions",
    fields: [
      f("iterations", "Simulation iterations", "draws", 1, 100, 1, 20000),
      f("seed", "Random seed", "", 1, 1, 0, 4294967295),
      pct("growth_sd", "Rental growth standard deviation"),
      pct("vacancy_sd", "Vacancy standard deviation"),
      pct("overrun_mean", "Cost overrun mean", -50, 100),
      pct("overrun_sd", "Cost overrun standard deviation"),
      pct("delay_probability", "Probability of one additional delay year"),
      pct("premium_sd", "Property premium standard deviation"),
      pct("exit_cap_sd", "Additional exit cap standard deviation"),
    ],
  },
];
