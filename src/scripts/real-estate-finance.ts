import { financeMoneyScale } from "../lib/real-estate-controls";
import {
  createTranslator,
  translateModelError,
  type FinanceLanguage,
} from "../lib/real-estate-i18n";
import {
  defaults,
  model,
  optimise,
  residualLand,
  scenarios,
  scenario,
  sensitivities,
  simulate,
  quantile,
  type Assumptions,
  type Result,
  type Macro,
  type Observation,
  type Simulation,
} from "../lib/real-estate-finance";
const root = document.querySelector<HTMLElement>("#real-estate-lab");
if (root) initialise(root);
async function initialise(root: HTMLElement) {
  const lang: FinanceLanguage = root.dataset.lang === "ko" ? "ko" : "en";
  const ko = lang === "ko";
  let refreshApiComparison = () => {};
  const t = createTranslator(lang);
  const locale = ko ? "ko-KR" : "en-GB";
  const moneyScale = financeMoneyScale(lang);
  const $ = <T extends HTMLElement = HTMLElement>(id: string) =>
    root.querySelector<T>(`#${id}`)!;
  const esc = (v: unknown) =>
    String(v ?? "").replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c]!,
    );
  const number = (v: number | null | undefined, d = 2) =>
    v == null || !Number.isFinite(v)
      ? t("N/A")
      : v.toLocaleString(locale, {
          minimumFractionDigits: d,
          maximumFractionDigits: d,
        });
  const bn = (v: number | null | undefined) =>
      v == null ? t("N/A") : number(v / moneyScale),
    pct = (v: number | null | undefined) =>
      v == null ? t("N/A") : `${number(v * 100)}%`,
    times = (v: number | null | undefined) =>
      v == null ? t("N/A") : `${number(v)}${ko ? "배" : "x"}`;
  const labels: Record<string, string> = {
    going_cap: t("Going-in cap rate"),
    exit_cap: t("Exit cap rate"),
    fixed_rate: t("Senior borrowing rate"),
    ltc: t("Senior LTC"),
    land_cost: t("Land acquisition cost"),
    overrun: t("Construction cost overrun"),
    cd_shock: t("CD rate shock"),
    treasury_shock: t("Treasury rate shock"),
    premium: t("Property premium"),
    growth: t("Rental growth"),
    rental_growth: t("Rental growth"),
  };
  const phaseLabel = (phase: string) =>
    ko && phase === "Construction" ? "공사" : t(phase);
  const label = (s: string) =>
    t(labels[s] ?? s.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase()));
  const kpis = (id: string, cards: [string, string, string?][]) => {
    $(id).classList.add("re-kpis");
    $(id).innerHTML = cards
      .map(
        ([title, value, note]) =>
          `<div class="re-kpi"><span>${esc(title)}</span><strong>${esc(value)}</strong>${note ? `<small>${esc(note)}</small>` : ""}</div>`,
      )
      .join("");
  };
  const table = (
    id: string,
    title: string,
    headers: string[],
    rows: unknown[][],
  ) => {
    $(id).innerHTML = tableHtml(title, headers, rows);
  };
  const tableHtml = (title: string, headers: string[], rows: unknown[][]) =>
    `<div class="re-table-wrap"><table><caption>${esc(title)}</caption><thead><tr>${headers.map((h) => `<th scope="col">${esc(h)}</th>`).join("")}</tr></thead><tbody>${rows.map((row) => `<tr>${row.map((v, i) => (i === 0 ? `<th scope="row">${esc(v)}</th>` : `<td>${esc(v)}</td>`)).join("")}</tr>`).join("")}</tbody></table></div>`;
  const palette = ["#0d9488", "#c08b36", "#7378cb", "#d16975"];
  type Series = { name: string; values: (number | null)[]; colour?: string };
  function chart(
    id: string,
    title: string,
    xs: number[],
    series: Series[],
    xf: (n: number) => string,
    yf: (n: number) => string,
  ) {
    const values = series.flatMap((s) =>
      s.values.filter((v): v is number => v !== null && Number.isFinite(v)),
    );
    if (!values.length) {
      $(id).innerHTML =
        `<h3>${esc(title)}</h3><p class="re-muted">${esc(t("No applicable values. Debt-free structures have no debt service coverage ratio."))}</p>`;
      return;
    }
    const min = Math.min(...values),
      max = Math.max(...values),
      pad = Math.max((max - min) * 0.12, Math.abs(max) * 0.03, 0.01),
      low = min - pad,
      high = max + pad;
    const xmin = Math.min(...xs),
      xmax = Math.max(...xs),
      x = (i: number) =>
        65 + (xmax === xmin ? 0.5 : (xs[i] - xmin) / (xmax - xmin)) * 610,
      y = (v: number) => 215 - ((v - low) / (high - low)) * 175;
    const lines = series
      .map((s, j) => {
        let path = "";
        s.values.forEach((v, i) => {
          if (v === null) {
            path += " ";
            return;
          }
          path += `${i === 0 || s.values[i - 1] === null ? "M" : "L"}${x(i)},${y(v)} `;
        });
        return (
          `<path d="${path}" fill="none" stroke="${s.colour || palette[j % 4]}" stroke-width="2.4"/>` +
          s.values
            .map((v, i) =>
              v === null
                ? ""
                : `<circle cx="${x(i)}" cy="${y(v)}" r="3" fill="${s.colour || palette[j % 4]}"><title>${esc(`${s.name} · ${xf(xs[i])}: ${yf(v)}`)}</title></circle>`,
            )
            .join("")
        );
      })
      .join("");
    const ticks = Array.from({ length: 5 }, (_, i) => {
      const v = low + ((high - low) * i) / 4;
      return `<line class="re-grid" x1="65" x2="675" y1="${y(v)}" y2="${y(v)}"/><text x="57" y="${y(v) + 4}" text-anchor="end">${esc(yf(v))}</text>`;
    }).join("");
    const indices = [
      ...new Set([0, Math.floor((xs.length - 1) / 2), xs.length - 1]),
    ];
    $(id).innerHTML =
      `<h3>${esc(title)}</h3><div class="re-legend">${series.map((s, j) => `<span><i style="background:${s.colour || palette[j % 4]}"></i>${esc(s.name)}</span>`).join("")}</div><svg viewBox="0 0 710 260" role="img" aria-label="${esc(title)}"><title>${esc(title)}</title>${ticks}${lines}${indices.map((i) => `<text x="${x(i)}" y="245" text-anchor="middle">${esc(xf(xs[i]))}</text>`).join("")}</svg><details><summary>${esc(t("View chart data"))}</summary>${tableHtml(
        title,
        [t("Period / input"), ...series.map((s) => s.name)],
        xs.map((v, i) => [
          xf(v),
          ...series.map((s) =>
            s.values[i] === null ? t("N/A") : yf(s.values[i]!),
          ),
        ]),
      )}</details>`;
  }
  function histogram(
    id: string,
    title: string,
    values: number[],
    format: (v: number) => string,
  ) {
    if (!values.length) {
      $(id).innerHTML =
        `<h3>${esc(title)}</h3><p>${esc(t("No defined IRRs."))}</p>`;
      return;
    }
    let low = Math.min(...values),
      high = Math.max(...values);
    if (high === low) {
      low -= 0.01;
      high += 0.01;
    }
    const bins = Array(30).fill(0) as number[];
    values.forEach(
      (v) => bins[Math.min(29, Math.floor(((v - low) / (high - low)) * 30))]++,
    );
    const largest = Math.max(...bins),
      x = (i: number) => 65 + i * 20;
    $(id).innerHTML =
      `<h3>${esc(title)}</h3><svg viewBox="0 0 710 270" role="img" aria-label="${esc(title)}"><title>${esc(title)}</title>${[0, 0.5, 1].map((a) => `<text x="55" y="${220 - a * 170}" text-anchor="end">${Math.round(a * largest)}</text><line class="re-grid" x1="65" x2="665" y1="${220 - a * 170}" y2="${220 - a * 170}"/>`).join("")}${bins.map((n, i) => `<rect tabindex="0" x="${x(i)}" y="${220 - (n / largest) * 170}" width="18" height="${(n / largest) * 170}" fill="${palette[0]}"><title>${esc(`${format(low + ((high - low) * i) / 30)} ${ko ? "~" : "to"} ${format(low + ((high - low) * (i + 1)) / 30)}: ${n}${ko ? "회" : " simulations"}`)}</title></rect>`).join("")}<text x="65" y="248">${esc(format(low))}</text><text x="665" y="248" text-anchor="end">${esc(format(high))}</text><text x="10" y="25">${esc(t("Count"))}</text></svg>`;
  }
  function download(name: string, value: string, type: string) {
    const a = document.createElement("a"),
      url = URL.createObjectURL(new Blob([value], { type }));
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  let p: Assumptions = structuredClone(defaults),
    m: Macro,
    history: Observation[] = [],
    r: Result,
    defaultResult: Result,
    simulation: Simulation | null = null,
    revision = 0,
    valid = false,
    simulationFresh = false;
  let mode = "",
    custom: {
      name: string;
      treasury: number;
      cd: number;
      vacancy: number;
      growth: number;
      overrun: number;
      delay: number;
      expansion: number;
    }[] = [];
  const simulationIds = [
    "simulation-results",
    "irr-histogram",
    "npv-histogram",
    "cdf-chart",
    "scatter-chart",
    "box-chart",
    "percentile-table",
    "risk-drivers",
  ];
  function markStale() {
    simulationFresh = false;
    revision++;
    $("simulation-status").textContent = t(
      "Outdated — rerun simulation for the edited assumptions. Previous charts, if shown, belong to an earlier case.",
    );
    $("export-simulation").setAttribute("disabled", "");
    simulationIds.forEach((id) => $(id).classList.add("re-stale"));
    const el = root.querySelector("[data-downside]");
    if (el) el.textContent = t("Rerun required");
  }
  function renderScenarios() {
    const results = [
      ...scenarios(p, m).map((s) => ({ ...s, name: t(s.name) })),
      ...custom.map((s) =>
        scenario(
          p,
          m,
          s.name,
          s.treasury,
          s.cd,
          s.vacancy,
          s.growth,
          s.overrun,
          s.delay,
          s.expansion,
        ),
      ),
    ];
    const fields: [
      string,
      keyof (typeof results)[number],
      (n: number | null) => string,
    ][] = [
      [t("Completion property value"), "property_value", bn],
      [t("Completion DCF"), "completion_dcf", bn],
      [t("Total development uses"), "total_cost", bn],
      [t("Required funding equity"), "funding_equity", bn],
      [t("Lifetime interest"), "total_interest", bn],
      [t("Project IRR"), "project_irr", pct],
      [t("Equity IRR"), "equity_irr", pct],
      [t("Project NPV"), "project_npv", bn],
      [t("Equity NPV"), "equity_npv", bn],
      [t("Stabilised LTV"), "ltv", pct],
      [t("Minimum DSCR"), "min_dscr", times],
      [t("Exit debt shortfall"), "shortfall", bn],
    ];
    table(
      "scenario-table",
      t("Scenario comparison · monetary values KRW bn"),
      [t("Metric"), ...results.map((s) => s.name)],
      fields.map(([title, key, format]) => [
        title,
        ...results.map((s) => format(s[key] as number | null)),
      ]),
    );
    chart(
      "scenario-chart",
      t("Scenario equity return"),
      results.map((_, i) => i),
      [{ name: t("Equity IRR"), values: results.map((s) => s.equity_irr) }],
      (i) => results[i].name,
      pct,
    );
  }
  function renderAssumptionSummary() {
    const delta = (value: number | null, baseline: number | null, scale: number, unit: string) => {
      if (value === null || baseline === null) return t("N/A");
      const difference = (value - baseline) * scale;
      const display = Math.abs(difference) < 0.005 ? 0 : difference;
      return (display > 0 ? "+" : "") + number(display) + " " + unit;
    };
    const rateUnit = ko ? "%p" : "pp";
    const note = (change: string) => t("Compared with defaults") + " " + change;
    kpis("assumption-live-kpis", [
      [t("Equity IRR"), pct(r.equity_irr), note(delta(r.equity_irr, defaultResult.equity_irr, 100, rateUnit))],
      [t("Equity NPV"), bn(r.equity_npv) + " " + t("KRW bn"), note(delta(r.equity_npv, defaultResult.equity_npv, 1 / moneyScale, t("KRW bn")))],
      [t("Minimum DSCR"), times(r.min_dscr), note(delta(r.min_dscr, defaultResult.min_dscr, 1, ko ? "배" : "x"))],
      [t("Stabilised LTV"), pct(r.ltv), note(delta(r.ltv, defaultResult.ltv, 100, rateUnit))],
    ]);
    $("assumption-state").textContent = t("Current assumptions applied.");
    for (const [group, label] of [["advanced-assumptions", "advanced-changed"], ["advanced-debt", "debt-changed"]]) {
      $(label).hidden = !Array.from($(group).querySelectorAll<HTMLInputElement | HTMLSelectElement>("[name]")).some(input => {
        const key = input.name as keyof Assumptions;
        return Array.isArray(defaults[key])
          ? JSON.stringify(p[key]) !== JSON.stringify(defaults[key])
          : p[key] !== defaults[key];
      });
    }
  }

  function render(result = model(p, m)) {
    r = result;
    valid = true;
    refreshApiComparison();
    renderAssumptionSummary();
    const buildYears = p.construction_years + p.delay_years;
    const years = (value: number) => number(value, 0) + (ko ? "년" : " yr");
    const area = (value: number) => value > 0
      ? number(value, 0) + (ko ? "평" : " pyeong") : t("N/A");
    const amount = (value: number) => bn(value) + " " + t("KRW bn");
    const pp = (value: number) => number(value * 100) + " pp";
    kpis("project-profile", [
      [t("Project profile"), t("Hypothetical Seoul office development"), t("Develop, operate and sell")],
      [t("Site area (0 = unspecified)"), area(p.site_area)],
      [t("Income-producing rentable area"), area(p.rentable_area)],
      [t("Construction including delay"), years(buildYears)],
      [t("Operating period after completion"), years(p.holding_years)],
      [t("Total investment period"), years(buildYears + p.holding_years)],
    ]);
    kpis("overview-kpis", [
      [t("Total development cost"), amount(r.total_cost), t("Includes financing & reserve")],
      [t("Property value"), amount(r.property_value), t("Stabilised, at completion")],
      [t("Project IRR"), pct(r.project_irr), t("Unlevered")],
      [t("Equity IRR"), pct(r.equity_irr), t("Target equity IRR") + " " + pct(p.target_irr)
        + (r.equity_irr === null ? "" : " · " + pp(r.equity_irr - p.target_irr))],
      [t("Equity NPV"), amount(r.equity_npv), (ko ? "할인율 " : "Discount rate ") + pct(p.equity_discount)],
      [t("Equity multiple"), times(r.equity_multiple), t("After financing")],
      [t("Minimum DSCR"), times(r.min_dscr), (ko ? "하한 " : "Minimum ") + times(p.min_dscr)],
      [t("Stabilised LTV"), pct(r.ltv), (ko ? "상한 " : "Maximum ") + pct(p.max_ltv)],
    ]);
    const overviewCards = $("overview-kpis").children;
    for (const [index, passes, value] of [
      [3, r.constraints.return, r.equity_irr],
      [6, r.constraints.dscr, r.min_dscr],
      [7, r.constraints.ltv, r.ltv],
    ] as const) {
      if (value !== null) {
        const near = index === 6 && value < p.min_dscr + 0.1
          || index === 7 && value > p.max_ltv - 0.05;
        const outcome = !passes ? "Fail" : near ? "Conditional" : "Pass";
        overviewCards[index].classList.add("re-kpi-" + outcome.toLowerCase());
        const note = overviewCards[index].querySelector("small");
        if (note) note.textContent += " · " + t(outcome);
      }
    }
    chart("overview-cashflow", t("Annual equity cash flow"), r.rows.map(row => row.year), [
      {name: t("Net equity cash flow"), values: r.rows.map(row => row.equity_cf / moneyScale)},
      {name: t("Net sale proceeds"), values: r.rows.map(row => row.exit / moneyScale)},
      {name: t("Exit debt repayment"), values: r.rows.map(row => -row.balloon / moneyScale)},
    ], value => number(value, 0), value => number(value) + " " + t("KRW bn"));
    $("model-warnings").innerHTML = r.warnings
      .map((w) => `<p>${esc(t(w))}</p>`)
      .join("");
    kpis("valuation-kpis", [
      [
        t("Direct capitalisation value"),
        bn(r.property_value),
        t("At completion"),
      ],
      [
        t("Property DCF at completion"),
        bn(r.completion_dcf),
        t("Operating flows + net exit"),
      ],
      [
        t("Present property DCF"),
        bn(r.present_dcf),
        t("At initial investment date"),
      ],
      [
        t("Development project NPV"),
        bn(r.project_npv),
        t("Includes land & development costs"),
      ],
    ]);
    table(
      "noi-table",
      t("First operating-year NOI bridge"),
      [t("Item"), t("KRW bn")],
      [
        [t("Gross potential rent"), bn(r.gross_rent)],
        [t("Vacancy loss"), bn(-r.vacancy_loss)],
        [t("Parking & other income"), bn(p.parking_income + p.other_income)],
        [t("Effective gross income"), bn(r.egi)],
        [t("Operating expenses"), bn(-r.opex)],
        [t("Net operating income"), bn(r.noi)],
        [
          t("Capex & leasing (below NOI)"),
          bn(p.annual_capex + p.annual_leasing),
        ],
      ],
    );
    const caps = Array.from({ length: 9 }, (_, i) =>
      Math.max(0.005, r.going_cap + (i - 4) * 0.005),
    );
    chart(
      "cap-chart",
      t("Going-in capitalisation sensitivity"),
      caps,
      [
        {
          name: t("Completion value (KRW bn)"),
          values: caps.map(
            (going_cap) => model({ ...p, going_cap }, m).property_value / moneyScale,
          ),
        },
      ],
      pct,
      (v) => number(v, 1),
    );
    const op = r.rows.filter(
      (row) => row.phase === "Operation" || row.phase === "Exit",
    );
    chart(
      "property-chart",
      t("Annual property cash flow forecast"),
      op.map((row) => row.year),
      [
        { name: t("NOI (KRW bn)"), values: op.map((row) => row.noi / moneyScale) },
        {
          name: t("Cash flow before exit (KRW bn)"),
          values: op.map((row) => (row.noi - row.capex) / moneyScale),
        },
      ],
      (v) => (ko ? `${v}년 차` : `Year ${v}`),
      (v) => number(v, 1),
    );
    kpis("debt-kpis", [
      [
        t("Actual completion LTC"),
        pct(r.ltc),
        t("Includes capitalised interest"),
      ],
      [
        t("Debt yield"),
        pct(r.debt_yield),
        t("First-year NOI / completion debt"),
      ],
      [t("Minimum ICR"), times(r.min_icr), t("NOI / interest")],
      [
        t("Exit repayment coverage"),
        times(r.exit_coverage),
        t("Net sale / exit balloon"),
      ],
      [
        t("Outstanding at completion"),
        bn(r.completion_debt),
        t("Senior + mezzanine"),
      ],
      [
        t("Lifetime interest"),
        bn(r.total_interest),
        t("Construction + operations"),
      ],
      [
        t("Exit debt repayment"),
        bn(r.exit_debt),
        t("After final scheduled amortisation"),
      ],
      [
        t("Exit repayment shortfall"),
        bn(r.shortfall),
        t("Before same-year operating cash"),
      ],
    ]);
    table(
      "sources-uses",
      t("Sources and uses at completion"),
      [t("Source / use"), t("KRW bn")],
      [
        [t("Senior base commitment"), bn(r.senior_commitment)],
        [t("Mezzanine base commitment"), bn(r.mezz_commitment)],
        [
          t("Capitalised construction interest"),
          bn(p.capitalise_interest ? r.construction_interest : 0),
        ],
        [t("Funding equity"), bn(r.funding_equity)],
        [t("Total sources"), bn(r.completion_debt + r.funding_equity)],
        [t("Land acquisition"), bn(p.land_cost)],
        [t("Construction"), bn(p.construction_cost)],
        [t("Other development costs"), bn(p.other_cost)],
        [
          t("Contingency"),
          bn((p.construction_cost + p.other_cost) * p.contingency),
        ],
        [t("Financing fees"), bn(r.fees)],
        [t("Construction interest"), bn(r.construction_interest)],
        [t("Liquidity reserve"), bn(p.liquidity_reserve)],
        [t("Total uses"), bn(r.total_cost)],
        [
          t("Reconciliation difference"),
          bn(r.completion_debt + r.funding_equity - r.total_cost),
        ],
      ],
    );
    const debtFraction = r.total_cost ? r.completion_debt / r.total_cost : 0;
    $("funding-chart").innerHTML =
      `<h3>${esc(t("Development funding mix"))}</h3><svg viewBox="0 0 710 180" role="img" aria-label="${esc(t("Debt"))} ${pct(debtFraction)}, ${esc(t("Equity"))} ${pct(1 - debtFraction)}"><title>${esc(t("Debt and equity as a share of total funding uses"))}</title><rect x="20" y="40" width="${670 * debtFraction}" height="55" fill="${palette[0]}"/><rect x="${20 + 670 * debtFraction}" y="40" width="${670 * (1 - debtFraction)}" height="55" fill="${palette[1]}"/><text x="20" y="125">${esc(t("Debt"))} ${pct(debtFraction)}</text><text x="690" y="125" text-anchor="end">${esc(t("Equity"))} ${pct(1 - debtFraction)}</text></svg><p class="re-muted">${esc(t("Funding equity covers development uses. Actual lifetime equity contributions may also include operating deficits."))}</p>`;
    chart(
      "debt-chart",
      t("Debt drawdown, balance and repayment"),
      r.rows.map((row) => row.year),
      [
        {
          name: t("Outstanding (KRW bn)"),
          values: r.rows.map((row) => row.balance / moneyScale),
        },
        {
          name: t("New base-facility draws (KRW bn)"),
          values: r.rows.map((row) => row.debt_draw / moneyScale),
        },
        {
          name: t("Principal repaid (KRW bn)"),
          values: r.rows.map((row) => (row.principal + row.balloon) / moneyScale),
        },
      ],
      (v) => (ko ? `${v}년 차` : `Year ${v}`),
      (v) => number(v, 1),
    );
    chart(
      "interest-chart",
      t("Annual interest expense"),
      r.rows.map((row) => row.year),
      [
        {
          name: t("Interest (KRW bn)"),
          values: r.rows.map((row) => row.interest / moneyScale),
        },
      ],
      (v) => (ko ? `${v}년 차` : `Year ${v}`),
      (v) => number(v, 1),
    );
    chart(
      "dscr-chart",
      t("Operating debt service coverage"),
      op.map((row) => row.year),
      [
        { name: "DSCR", values: op.map((row) => row.dscr) },
        { name: t("Minimum constraint"), values: op.map(() => p.min_dscr) },
      ],
      (v) => (ko ? `${v}년 차` : `Year ${v}`),
      times,
    );
    const opt = optimise(p, m);
    if (!opt.feasible_count)
      $("optimisation-results").innerHTML =
        `<p class="re-notice">${esc(t("No feasible capital structure satisfies all configured return and financing constraints."))}</p>`;
    else
      table(
        "optimisation-results",
        t("Independent financing objectives"),
        [
          t("Objective"),
          t("Senior LTC"),
          t("Debt (bn)"),
          t("Funding equity (bn)"),
          t("Equity IRR"),
          t("Equity NPV (bn)"),
        ],
        [
          [t("Maximum feasible debt"), opt.max_debt],
          [t("Maximum equity IRR"), opt.max_irr],
          [t("Maximum equity NPV"), opt.max_npv],
          [t("Minimum funding equity"), opt.min_equity],
        ].map(([name, q]) => {
          const v = q as NonNullable<typeof opt.max_debt>;
          return [
            name,
            pct(v.ltc),
            bn(v.completion_debt),
            bn(v.funding_equity),
            pct(v.equity_irr),
            bn(v.equity_npv),
          ];
        }),
      );
    chart(
      "ltc-irr-chart",
      t("Risk–return trade-off · equity IRR by senior LTC"),
      opt.points.map((q) => q.ltc),
      [
        {
          name: t("All structures"),
          values: opt.points.map((q) => q.equity_irr),
          colour: palette[3],
        },
        {
          name: t("Feasible structures"),
          values: opt.points.map((q) => (q.feasible ? q.equity_irr : null)),
          colour: palette[0],
        },
      ],
      pct,
      pct,
    );
    chart(
      "ltc-dscr-chart",
      t("Debt service coverage by senior LTC"),
      opt.points.map((q) => q.ltc),
      [
        {
          name: t("All structures"),
          values: opt.points.map((q) => q.min_dscr),
          colour: palette[3],
        },
        {
          name: t("Feasible structures"),
          values: opt.points.map((q) => (q.feasible ? q.min_dscr : null)),
          colour: palette[0],
        },
        {
          name: t("Minimum constraint"),
          values: opt.points.map(() => p.min_dscr),
        },
      ],
      pct,
      times,
    );
    $("timeline").innerHTML = r.rows
      .map(
        (row) =>
          `<span>${ko ? `${row.year}년 차` : `Year ${row.year}`}<br/>${esc(phaseLabel(row.phase))}</span>`,
      )
      .join("");
    kpis("feasibility-kpis", [
      [t("Unlevered project IRR"), pct(r.project_irr)],
      [t("Levered equity IRR"), pct(r.equity_irr)],
      [t("Equity multiple"), times(r.equity_multiple)],
      [t("Return on cost"), pct(r.return_on_cost)],
      [
        t("Development profit"),
        bn(r.development_profit),
        t("Before financing"),
      ],
      [t("Development margin"), pct(r.development_margin)],
      [t("First-year cash-on-cash"), pct(r.cash_on_cash)],
      [t("Profit on equity"), pct(r.profit_on_equity)],
    ]);
    table(
      "cashflow-table",
      t("Annual cash flow schedule · KRW bn"),
      [
        t("Year"),
        t("Phase"),
        t("Development expenditure"),
        t("Debt draws"),
        t("Interest"),
        t("Capitalised interest"),
        t("Fees"),
        t("Gross rent"),
        t("Vacancy loss"),
        t("Effective income"),
        t("Operating expenses"),
        "NOI",
        t("Capex & leasing"),
        t("Debt service"),
        t("Scheduled principal"),
        t("Net sale"),
        t("Exit balloon"),
        t("Debt balance"),
        t("Project CF"),
        t("Equity CF"),
      ],
      r.rows.map((row) => [
        row.year,
        phaseLabel(row.phase),
        ...[
          row.development,
          row.debt_draw,
          row.interest,
          row.capitalised_interest,
          row.fees,
          row.gross_rent,
          row.vacancy_loss,
          row.egi,
          row.opex,
          row.noi,
          row.capex,
          row.debt_service,
          row.principal,
          row.exit,
          row.balloon,
          row.balance,
          row.project_cf,
          row.equity_cf,
        ].map(bn),
      ]),
    );
    let cumulative = 0;
    chart(
      "cumulative-chart",
      t("Cumulative undiscounted equity cash flow"),
      r.rows.map((row) => row.year),
      [
        {
          name: t("KRW bn"),
          values: r.rows.map((row) => (cumulative += row.equity_cf) / moneyScale),
        },
      ],
      (v) => (ko ? `${v}년 차` : `Year ${v}`),
      (v) => number(v, 1),
    );
    kpis("break-even", [
      [
        t("Operating break-even monthly rent"),
        number(r.break_even_rent, 0),
        t("KRW per rentable pyeong"),
      ],
      [
        t("Operating break-even occupancy"),
        pct(r.break_even_occupancy),
        t("Above 100% means unattainable"),
      ],
      [
        t("Hurdle break-even exit cap"),
        pct(r.break_even_exit_cap),
        t("Zero equity NPV at target IRR"),
      ],
      [
        t("Actual invested equity"),
        bn(r.invested_equity),
        t("All negative equity cash flows"),
      ],
    ]);
    renderScenarios();
    renderHeatmaps();
    const land = residualLand(p, m),
      failed = Object.entries(r.constraints)
        .filter(([, v]) => !v)
        .map(
          ([k]) =>
            ({
              return: t("Equity IRR hurdle"),
              dscr: t("Minimum DSCR"),
              ltv: t("Maximum LTV"),
              exit: t("Exit repayment"),
            })[k],
        );
    const status = !r.feasible
      ? "Fail"
      : (r.min_dscr !== null && r.min_dscr < p.min_dscr + 0.1) ||
          (r.ltv !== null && r.ltv > p.max_ltv - 0.05)
        ? "Conditional"
        : "Pass";
    const overviewRisk = simulationFresh && simulation
      ? pct(simulation.probabilities.negative_npv) : t("Rerun required");
    const exitHeadroom = r.break_even_exit_cap === null ? t("N/A")
      : pp(r.break_even_exit_cap - r.exit_cap);
    const overviewMessage = failed.length
      ? (ko ? "미충족 제약 " : "Unmet constraints ") + failed.join(", ")
      : status === "Conditional" ? t("Small margins may constrain the investment.")
        : t("All configured return and financing constraints are satisfied.");
    $("overview-feasibility").innerHTML =
      '<div class="re-decision ' + status.toLowerCase() + '"><strong>'
      + esc(t(status) + " · " + t("Current underwriting case")) + '</strong><p>'
      + esc(overviewMessage) + '</p><p>' + esc(t("Exit cap-rate headroom") + " " + exitHeadroom)
      + ' · ' + esc(t("Negative equity NPV probability")) + ' <strong data-downside>'
      + esc(overviewRisk) + '</strong></p></div>';
    $("decision-summary").innerHTML =
      `<div class="re-decision ${status.toLowerCase()}"><strong>${esc(t(status))} · ${esc(t("Current underwriting case"))}</strong><p>${esc(failed.length ? (ko ? `미충족 제약: ${failed.join(", ")}.` : `Constraints not satisfied: ${failed.join(", ")}.`) : status === "Conditional" ? t("All hard constraints pass, with limited coverage or leverage headroom.") : t("All configured return and financing constraints are satisfied."))}</p><p>${esc(r.equity_npv < 0 ? t("Equity NPV is negative at the selected discount rate.") : t("Equity NPV is non-negative at the selected discount rate."))} ${esc(land.maximum === null ? t("No feasible land price was found.") : p.land_cost > land.maximum ? t("The acquisition assumption exceeds supportable land value.") : t("The acquisition assumption is within the estimated land limit."))}</p></div>`;
    kpis("land-kpis", [
      [t("Current assumed land price"), bn(p.land_cost)],
      [t("Maximum supportable land price"), bn(land.maximum)],
      [t("Required acquisition discount"), bn(land.discount)],
      [
        t("Maximum price per site pyeong"),
        land.per_pyeong === null
          ? t("Site area not provided")
          : ko ? number(land.per_pyeong / 1e4) + "만원" : number(land.per_pyeong, 0),
        t("KRW / site pyeong"),
      ],
      [
        t("Maximum feasible debt"),
        bn(opt.max_debt?.completion_debt),
        t("Configured LTC search grid"),
      ],
      [t("Binding land constraint"), t(land.binding)],
    ]);
    $("land-method").textContent =
      `${ko ? "잔여토지가치 산정 방법" : "Residual land method"}: ${t(land.method)}. ${ko ? "탐색 상한" : "Search upper bound"}: ${bn(land.search_upper)} ${t("KRW bn")}. ${land.search_capped ? t("Upper bound remains feasible; estimate is search-capped.") : ""}`;
    table(
      "constraint-table",
      t("Current investment and financing constraints"),
      [t("Constraint"), t("Model value"), t("Threshold"), t("Assessment")],
      [
        [
          t("Equity return"),
          pct(r.equity_irr),
          `≥ ${pct(p.target_irr)}`,
          t(r.constraints.return ? "Pass" : "Fail"),
        ],
        [
          t("Operating DSCR"),
          times(r.min_dscr),
          `≥ ${times(p.min_dscr)}`,
          t(r.constraints.dscr ? "Pass" : "Fail"),
        ],
        [
          t("Stabilised LTV"),
          pct(r.ltv),
          `≤ ${pct(p.max_ltv)}`,
          t(r.constraints.ltv ? "Pass" : "Fail"),
        ],
        [
          t("Exit shortfall"),
          bn(r.shortfall),
          t("0.00 bn"),
          t(r.constraints.exit ? "Pass" : "Fail"),
        ],
      ],
    );
    $("model-error").hidden = true;
  }
  function renderHeatmaps() {
    $("heatmaps").innerHTML = sensitivities(p, m)
      .map((map) => {
        const values = map.values.flat().filter((v): v is number => v !== null),
          lo = Math.min(...values),
          hi = Math.max(...values);
        const axis = (k: string, v: number) =>
            k === "land_cost" ? bn(v) : pct(v),
          format = (v: number | null) =>
            map.output === "equity_irr"
              ? pct(v)
              : map.output === "min_dscr"
                ? times(v)
                : bn(v);
        return `<div class="re-heatmap"><h3>${esc(t(map.title))}</h3><p>${esc(t("Columns"))}: ${esc(label(map.xkey))} (${map.xkey === "land_cost" ? t("KRW bn") : "%"}) · ${esc(t("Rows"))}: ${esc(label(map.ykey))} (%)</p><div class="re-table-wrap"><table><caption>${esc(t(map.title))} ${esc(t("sensitivity"))}</caption><thead><tr><th scope="col">${esc(label(map.ykey))}</th>${map.xs.map((x) => `<th scope="col">${esc(axis(map.xkey, x))}</th>`).join("")}</tr></thead><tbody>${map.ys
          .map(
            (y, j) =>
              `<tr><th scope="row">${esc(axis(map.ykey, y))}</th>${map.xs
                .map((x, i) => {
                  const v = map.values[j][i],
                    base =
                      Math.abs(x - map.base_x) < 1e-7 &&
                      Math.abs(y - map.base_y) < 1e-7;
                  const pos =
                      v === null ? 0.5 : hi === lo ? 0.5 : (v - lo) / (hi - lo),
                    colour = pos >= 0.5 ? "var(--re-good)" : "var(--re-bad)",
                    strength = Math.abs(pos - 0.5) * 65;
                  return `<td tabindex="0" class="${base ? "re-base-cell" : ""}" style="background:color-mix(in srgb,${colour} ${strength}%,var(--color-bg))" title="${esc(`${label(map.xkey)} ${axis(map.xkey, x)}, ${label(map.ykey)} ${axis(map.ykey, y)}: ${format(v)}${base ? t(" · current base") : ""}`)}">${esc(format(v))}${base ? " *" : ""}</td>`;
                })
                .join("")}</tr>`,
          )
          .join(
            "",
          )}</tbody></table></div><div class="re-heat-legend"></div><div class="re-heat-limits"><span>${esc(t("Lower"))}: ${esc(format(lo))}</span><span>${esc(t("Higher"))}: ${esc(format(hi))}</span></div></div>`;
      })
      .join("");
  }
  function renderSimulation(s: Simulation) {
    simulation = s;
    simulationFresh = true;
    simulationIds.forEach((id) => $(id).classList.remove("re-stale"));
    $("simulation-status").textContent = ko
      ? `현재 결과 · ${s.iterations.toLocaleString(locale)}회 · 시드 ${s.seed} · 미정의·모호한 IRR ${s.undefined_irr}건은 IRR 통계에서 제외 · ${mode === "demo" ? t("synthetic demo rate history") : t("saved ECOS rate history")}`
      : `Current run · ${s.iterations.toLocaleString()} simulations · seed ${s.seed} · ${s.undefined_irr} undefined/ambiguous IRRs excluded from IRR statistics · ${mode === "demo" ? t("synthetic demo rate history") : t("saved ECOS rate history")}`;
    $("export-simulation").removeAttribute("disabled");
    const prob = s.probabilities;
    kpis("simulation-results", [
      [t("Mean equity IRR"), pct(s.mean_irr)],
      [t("Median equity IRR"), pct(s.median_irr)],
      [t("IRR standard deviation"), pct(s.sd_irr)],
      [t("Nominal capital loss"), pct(prob.nominal_loss)],
      [t("Negative equity NPV"), pct(prob.negative_npv)],
      [
        t("IRR below target (all simulations)"),
        pct(prob.below_target),
        t("Undefined IRRs disclosed separately"),
      ],
      [t("Valid IRRs"), s.valid_irr.toLocaleString(locale)],
      [t("IRR below target (valid IRRs)"), pct(s.below_target_given_valid)],
      [t("Negative NPV at target IRR"), pct(prob.negative_target_npv)],
      [t("DSCR below 1.0x"), pct(prob.dscr_1)],
      [t("DSCR below 1.25x"), pct(prob.dscr_125)],
      [
        t("LTV above 70%"),
        pct(prob.ltv_70),
        t("Undefined positive-debt LTV counted"),
      ],
      [t("Exit debt shortfall"), pct(prob.shortfall)],
      [
        t("Nominal loss VaR95"),
        bn(s.var95),
        t("Positive nominal capital loss · KRW bn"),
      ],
      [
        t("Nominal loss ES95"),
        bn(s.es95),
      ],
      [t("Nominal loss VaR99"), bn(s.var99)],
      [t("Nominal loss ES99"), bn(s.es99)],
      [t("Signed economic loss VaR95"), bn(s.economic_var95)],
      [t("Signed economic loss ES95"), bn(s.economic_es95)],
      [t("Signed economic loss VaR99"), bn(s.economic_var99)],
      [t("Signed economic loss ES99"), bn(s.economic_es99)],
    ]);
    const irrs = s.samples
      .flatMap((v) => (v.equity_irr === null ? [] : [v.equity_irr]))
      .sort((a, b) => a - b);
    histogram("irr-histogram", t("Equity IRR distribution"), irrs, pct);
    histogram(
      "npv-histogram",
      t("Equity NPV distribution (KRW bn)"),
      s.samples.map((v) => v.equity_npv / moneyScale),
      (v) => number(v, 1),
    );
    const cdf = irrs.filter(
      (_, i) =>
        i % Math.max(1, Math.floor(irrs.length / 100)) === 0 ||
        i === irrs.length - 1,
    );
    chart(
      "cdf-chart",
      t("Cumulative equity IRR probability"),
      cdf,
      [
        {
          name: t("Cumulative probability"),
          values: cdf.map(
            (v) => irrs.filter((x) => x <= v).length / Math.max(1, irrs.length),
          ),
        },
      ],
      pct,
      pct,
    );
    const sampled = s.samples.filter(
      (v, i) =>
        v.equity_irr !== null &&
        i % Math.max(1, Math.ceil(s.samples.length / 350)) === 0,
    );
    if (sampled.length) {
      const xmin = Math.min(...sampled.map((v) => v.cd)),
        xmax = Math.max(...sampled.map((v) => v.cd)),
        ymin = Math.min(...irrs),
        ymax = Math.max(...irrs),
        x = (v: number) => 70 + ((v - xmin) / (xmax - xmin || 1)) * 600,
        y = (v: number) => 220 - ((v - ymin) / (ymax - ymin || 1)) * 170;
      $("scatter-chart").innerHTML =
        `<h3>${esc(t("CD benchmark vs equity IRR"))}</h3><svg viewBox="0 0 710 280" role="img" aria-label="${esc(t("Scatter plot of simulated CD rates against equity IRR"))}"><title>${esc(t("Each dot is a sampled simulation, up to 350 points displayed"))}</title>${sampled.map((v) => `<circle tabindex="0" cx="${x(v.cd)}" cy="${y(v.equity_irr!)}" r="3" fill="${palette[0]}" opacity=".65"><title>${esc(`CD ${pct(v.cd)} · ${t("Equity IRR")} ${pct(v.equity_irr)}`)}</title></circle>`).join("")}<text x="70" y="245">${esc(pct(xmin))}</text><text x="670" y="245" text-anchor="end">${esc(pct(xmax))}</text><text x="360" y="270" text-anchor="middle">${esc(t("CD benchmark (%)"))}</text><text x="8" y="40">${esc(t("Equity IRR"))}</text><text x="60" y="${y(ymin)}" text-anchor="end">${esc(pct(ymin))}</text><text x="60" y="${y(ymax)}" text-anchor="end">${esc(pct(ymax))}</text></svg><p class="re-muted">${esc(t("Up to 350 points displayed; all samples included in export."))}</p>`;
    } else
      $("scatter-chart").innerHTML =
        `<p>${esc(t("No defined IRRs available for scatter plot."))}</p>`;
    const npvs = s.samples.map((v) => v.equity_npv / moneyScale).sort((a, b) => a - b);
    $("box-chart").innerHTML =
      `<h3>${esc(t("Equity return and NPV percentile boxes"))}</h3>${[
        { name: t("Equity IRR"), v: irrs, format: pct },
        {
          name: t("Equity NPV (KRW bn)"),
          v: npvs,
          format: (v: number | null) => number(v),
        },
      ]
        .map(({ name, v, format }) => {
          if (!v.length)
            return `<p>${esc(name)}: ${esc(t("no defined values."))}</p>`;
          const q = [0.05, 0.25, 0.5, 0.75, 0.95].map((a) => quantile(v, a)!),
            x = (n: number) => 80 + ((n - q[0]) / (q[4] - q[0] || 1)) * 540;
          return `<p>${esc(name)} · ${esc(t("whiskers show 5th / 95th percentiles"))}</p><svg viewBox="0 0 710 100" role="img" aria-label="${esc(name)} ${esc(t("percentile box"))}"><title>${esc(q.map(format).join(", "))}</title><line x1="${x(q[0])}" x2="${x(q[4])}" y1="35" y2="35" stroke="${palette[0]}"/><rect x="${x(q[1])}" y="15" width="${Math.max(1, x(q[3]) - x(q[1]))}" height="40" fill="${palette[0]}" opacity=".3"/>${q.map((n, i) => `<line x1="${x(n)}" x2="${x(n)}" y1="${i === 2 ? 12 : 22}" y2="${i === 2 ? 58 : 48}" stroke="${palette[0]}"/><text x="${x(n)}" y="${i % 2 ? 95 : 76}" text-anchor="middle">${esc(format(n))}</text>`).join("")}</svg>`;
        })
        .join("")}`;
    table(
      "percentile-table",
      t("Equity IRR percentiles"),
      [t("Percentile"), t("Equity IRR")],
      [5, 25, 50, 75, 95].map((k) => [
        ko ? `${k}백분위수` : `${k}th`,
        pct(s.percentiles[String(k)]),
      ]),
    );
    $("risk-drivers").innerHTML =
      `<h3>${esc(t("Risk drivers · Spearman rank correlation with equity NPV"))}</h3>` +
      s.drivers
        .map(
          (d) =>
            `<div class="re-driver"><span>${esc(label(d.driver))}</span><div class="re-driver-bar"><span style="width:${Math.abs(d.rho) * 100}%;background:${d.rho < 0 ? palette[3] : palette[0]}"></span></div><span>${number(d.rho, 3)}</span></div>`,
        )
        .join("");
    const downside = root.querySelector("[data-downside]");
    if (downside) downside.textContent = pct(prob.negative_npv);
  }
  const form = $<HTMLFormElement>("assumption-form");
  function readInputs() {
    const q = structuredClone(defaults);
    for (const el of form.querySelectorAll<
      HTMLInputElement | HTMLSelectElement
    >("[name]")) {
      const k = el.name as keyof Assumptions;
      let value: unknown;
      if (k === "construction_draws")
        value = el.value
          .split(",")
          .map((s) => (s.trim() === "" ? NaN : Number(s.trim())));
      else if (k === "capitalise_interest") value = el.value === "true";
      else if (typeof defaults[k] === "number")
        value =
          el.value === ""
            ? NaN
            : Number(el.value) * Number(el.dataset.scale || 1);
      else value = el.value;
      (q as Record<string, unknown>)[k] = value;
    }
    return q;
  }
  let timer: ReturnType<typeof setTimeout>;
  function update(useDefaults = false) {
    try {
      const candidate = useDefaults ? structuredClone(defaults) : readInputs();
      const result = model(candidate, m);
      p = candidate;
      render(result);
      $("assumption-error").textContent = "";
      $("run-simulation").removeAttribute("disabled");
      $("export-cashflows").removeAttribute("disabled");
      $("download-assumptions").removeAttribute("disabled");
    } catch (e) {
      valid = false;
      $("model-error").hidden = false;
      $("model-error").textContent =
        `${e instanceof Error ? translateModelError(e.message, lang) : t("Invalid input")}. ${t("Outputs below reflect the last valid assumptions. Correct inputs to recalculate.")}`;
      $("assumption-state").textContent = t("Results reflect the last valid inputs.");
      $("assumption-error").textContent = $("model-error").textContent;
      ["run-simulation", "export-cashflows", "download-assumptions"].forEach(
        (id) => $(id).setAttribute("disabled", ""),
      );
    }
  }
  form.addEventListener("input", (event) => {
    $("assumption-state").textContent = t("Recalculating…");
    markStale();
    const target = event.target as HTMLInputElement;
    if (target.name === "construction_years") {
      const n = Number(target.value);
      if (Number.isInteger(n) && n >= 1 && n <= 40)
        (
          form.elements.namedItem("construction_draws") as HTMLInputElement
        ).value = Array(n).fill(1).join(", ");
    }
    clearTimeout(timer);
    timer = setTimeout(update, 180);
  });
  form.addEventListener("submit", (e) => e.preventDefault());
  $("reset-assumptions").addEventListener("click", () => {
    clearTimeout(timer);
    form.reset();
    (form.elements.namedItem("construction_draws") as HTMLInputElement).value =
      defaults.construction_draws.join(", ");
    markStale();
    update(true);
  });
  $("download-assumptions").addEventListener("click", () => {
    if (valid)
      download(
        "real-estate-assumptions.json",
        JSON.stringify(
          {
            description: t(
              "Illustrative Seoul office development; KRW and decimal rates",
            ),
            assumptions: p,
            benchmarks: m,
            data_mode: mode,
          },
          null,
          2,
        ),
        "application/json",
      );
  });
  $("export-cashflows").addEventListener("click", () => {
    if (!valid) return;
    const keys = Object.keys(r.rows[0]) as (keyof (typeof r.rows)[number])[];
    download(
      "real-estate-cashflows.csv",
      [
        keys.join(","),
        ...r.rows.map((row) => keys.map((k) => row[k] ?? "").join(",")),
      ].join("\r\n"),
      "text/csv",
    );
  });
  $("export-simulation").addEventListener("click", () => {
    if (simulationFresh && simulation)
      download(
        "real-estate-simulation.json",
        JSON.stringify(
          {
            assumptions: p,
            benchmarks: m,
            data_mode: mode,
            loss_definition: t(
              "max(actual invested equity - equity distributions, 0), KRW",
            ),
            simulation,
          },
          null,
          2,
        ),
        "application/json",
      );
  });
  $("run-simulation").addEventListener("click", async () => {
    clearTimeout(timer);
    update();
    if (!valid) return;
    const thisRevision = revision,
      button = $<HTMLButtonElement>("run-simulation"),
      progress = $<HTMLProgressElement>("simulation-progress");
    button.disabled = true;
    button.textContent = t("Simulating…");
    progress.hidden = false;
    progress.max = p.iterations;
    progress.value = 0;
    try {
      const result = await simulate(
        structuredClone(p),
        m,
        history,
        (n) => {
          progress.value = n;
          $("simulation-status").textContent = ko
            ? `시뮬레이션 실행 중: ${n.toLocaleString(locale)} / ${p.iterations.toLocaleString(locale)}회…`
            : `Running ${n.toLocaleString()} / ${p.iterations.toLocaleString()} simulations…`;
        },
        () => revision !== thisRevision,
      );
      if (revision === thisRevision) renderSimulation(result);
    } catch (e) {
      $("simulation-status").textContent =
        e instanceof Error
          ? translateModelError(e.message, lang)
          : t("Simulation failed");
    } finally {
      button.disabled = !valid;
      button.textContent = t("Run simulation");
      progress.hidden = true;
    }
  });
  $<HTMLFormElement>("scenario-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const f = $<HTMLFormElement>("scenario-form");
    if (!f.reportValidity()) return;
    try {
      const d = new FormData(f),
        get = (k: string) => Number(d.get(k)),
        s = {
          name: String(d.get("name") || t("Custom case")),
          treasury: get("treasury") / 100,
          cd: get("cd") / 100,
          vacancy: get("vacancy") / 100,
          growth: get("growth") / 100,
          overrun: get("overrun") / 100,
          delay: get("delay"),
          expansion: get("expansion") / 100,
        };
      if (!valid)
        throw Error(t("Correct project assumptions before adding scenarios"));
      scenario(
        p,
        m,
        s.name,
        s.treasury,
        s.cd,
        s.vacancy,
        s.growth,
        s.overrun,
        s.delay,
        s.expansion,
      );
      custom.push(s);
      renderScenarios();
      $("scenario-error").textContent = "";
    } catch (e) {
      $("scenario-error").textContent =
        e instanceof Error
          ? translateModelError(e.message, lang)
          : t("Invalid scenario");
    }
  });
  $("clear-scenarios").addEventListener("click", () => {
    custom = [];
    if (valid) renderScenarios();
  });

  const apiText = (en: string, kr: string) => ko ? kr : en;
  function showApiStatus(bundle: any, workflow: any) {
    const macro = bundle?.macroeconomic_data;
    const meta = bundle?.metadata;
    const attempt = meta?.api_attempt;
    const status = (value?: string) => {
      if (value === "successful" || value === "success") return apiText("Successful", "성공");
      if (value === "failed" || value === "failure") return apiText("Failed", "실패");
      if (value === "skipped") return apiText("Skipped", "건너뜀");
      return apiText("Not yet verified", "아직 검증되지 않음");
    };
    const modeLabel = macro?.mode === "demo" ? apiText("Synthetic demo", "합성 데모")
      : macro?.mode === "last-successful" ? apiText("Cached ECOS", "저장된 ECOS")
        : macro?.mode === "live" ? apiText("Live ECOS snapshot", "실제 ECOS 스냅샷")
          : apiText("Unavailable", "사용 불가");
    const count = (value?: number) => value?.toLocaleString(locale) ?? t("N/A");
    const stamp = (value?: string) => value ? value.replace("T", " ").slice(0, 16) + " UTC" : t("N/A");
    const digest = (value?: string) => value?.slice(0, 12) ?? t("N/A");
    const cells = [...root.querySelectorAll<HTMLElement>("[data-api-series]")];
    const stale = macro?.mode !== "demo" && macro?.observation_date && Date.now() - Date.parse(macro.observation_date) > 65 * 86400000;
    const observation = macro?.observation_date ?? t("N/A");
    const validation = status(meta?.model_validation === "sources_and_uses_reconciled" ? "successful" : undefined);
    const latestAttempt = status(attempt?.status ?? (meta?.last_attempt_ok === false ? "failed" : undefined));
    const overviewMode = $("overview-data-mode");
    overviewMode.textContent = [
      t("Bank of Korea ECOS Open API"), modeLabel,
      macro?.observation_date ? t("Observation month") + " " + observation : null,
      meta?.last_live_collection ? apiText("Last ECOS collection", "마지막 ECOS 수집") + " " + stamp(meta.last_live_collection) : null,
      stale ? apiText("Stale observation", "오래된 관측치") : null,
    ].filter(Boolean).join(" · ");
    $("model-validation-note").textContent = apiText("Sources & Uses check", "조달 및 사용 자금 검증") + " · " + validation
      + ". " + apiText("Python and browser tests", "Python 및 브라우저 테스트") + " · "
      + status(workflow?.python_test_outcome) + " / " + status(workflow?.browser_test_outcome);
    kpis("api-summary-kpis", [
      [t("Current data mode"), modeLabel],
      [t("Observation month"), observation],
      [apiText("Latest ECOS attempt", "최근 ECOS 수집 시도"), latestAttempt, stamp(attempt?.started_at ?? meta?.last_attempt)],
      [apiText("Last successful actual collection", "마지막 실제 데이터 수집 성공"), stamp(meta?.last_live_collection)],
      [apiText("Last saved calculation", "마지막 저장 모델 계산"), stamp(meta?.pipeline_updated)],
      [apiText("Sources & Uses check", "조달 및 사용 자금 검증"), validation],
    ]);
    kpis("api-status", [
      [apiText("Data mode", "데이터 모드"), modeLabel, stale ? apiText("Stale observation", "오래된 관측치") : undefined],
      [apiText("Configured / collected ECOS indicators", "설정 / 수집된 ECOS 지표"), count(cells.length) + " / " + count(Object.keys(macro?.series_metadata ?? {}).length)],
      [apiText("Aligned months / coverage", "공통 관측월 수 / 관측 범위"), count(macro?.history?.length), macro?.history?.length ? macro.history[0].date + " → " + macro.observation_date : undefined],
      [apiText("Latest ECOS attempt", "최근 ECOS 수집 시도"), status(attempt?.status ?? (meta?.last_attempt_ok === false ? "failed" : undefined)), stamp(attempt?.started_at ?? meta?.last_attempt)],
      [apiText("Last successful actual collection", "마지막 실제 데이터 수집 성공"), stamp(meta?.last_live_collection)],
      [apiText("Last saved calculation", "마지막 저장 모델 계산"), stamp(meta?.pipeline_updated)],
      [apiText("Requests / retries", "요청 / 재시도"), count(attempt?.requests) + " / " + count(attempt?.retries), attempt?.duration_seconds == null ? undefined : number(attempt.duration_seconds) + " s"],
      [apiText("Missing aligned months", "공통 관측월 결측"), count(macro?.collection?.missing_months)],
      [apiText("Scenarios / Monte Carlo runs", "시나리오 / 몬테카를로 실행 수"), count(meta?.scenarios_completed ?? bundle?.scenario_results?.length) + " / " + count(meta?.simulation_count ?? bundle?.simulation_results?.iterations)],
      [apiText("Dataset / assumptions hash", "데이터셋 / 가정 해시"), digest(meta?.dataset_id) + " / " + digest(meta?.assumptions_id)],
      [apiText("Model implementation hash", "금융모델 구현 해시"), digest(meta?.model_version)],
      [apiText("Sources & Uses check", "조달 및 사용 자금 검증"), status(meta?.model_validation === "sources_and_uses_reconciled" ? "successful" : undefined)],
    ]);
    table("api-stages", apiText("Saved analysis and build workflow stages", "저장 분석 및 빌드 워크플로 단계"), [apiText("Stage", "단계"), apiText("Result", "결과")], [
      [apiText("ECOS extraction, transformation and validation", "ECOS 추출·변환·검증"), status(attempt?.status)],
      [apiText("Saved model calculation and simulation", "저장된 금융 계산 및 시뮬레이션"), status(bundle?.base_case && bundle?.simulation_results ? "successful" : undefined)],
      [apiText("ECOS refresh in this build", "이 빌드의 ECOS 갱신"), status(workflow?.refresh_outcome)],
      [apiText("Python and browser tests", "Python 및 브라우저 테스트"), status(workflow?.python_test_outcome) + " / " + status(workflow?.browser_test_outcome)],
      [apiText("Website build and publication", "사이트 빌드 및 배포"), apiText("See GitHub Actions run", "GitHub Actions 실행 기록 참조")],
    ]);
    const run = $<HTMLAnchorElement>("api-workflow-run");
    if (/^[0-9]+$/.test(workflow?.github_run_id ?? "")) {
      run.href = "https://github.com/jadoonoona/mathblog/actions/runs/" + workflow.github_run_id;
      run.hidden = false;
    }
    cells.forEach(cell => {
      const series = macro?.series_metadata?.[cell.dataset.apiSeries!];
      cell.textContent = series?.latest_observation ? [series.first_observation, series.latest_observation].filter(Boolean).join(" → ")
        : macro?.mode === "demo" ? apiText("Synthetic series", "합성 지표") : t("N/A");
    });
  }

  function initialiseApiComparison(prior?: {dataset_id: string; observation_date: string; latest: Macro; history?: Observation[]}) {
    const month = $<HTMLSelectElement>("api-month");
    const form = $<HTMLFormElement>("api-compare-form");
    const riskButton = $<HTMLButtonElement>("api-compare-risk");
    const riskOutput = $("api-risk-comparison");
    let comparisonRevision = 0;
    let compareRisk: (() => Promise<void>) | undefined;
    if (!history.length) return;
    month.replaceChildren(...history.map((entry, i) => new Option(entry.date.slice(0, 7), String(i))).reverse());
    if (prior) {
      month.prepend(new Option(apiText("Previous ECOS snapshot", "이전 ECOS 스냅샷")
        + " · " + prior.observation_date.slice(0, 7) + " · " + prior.dataset_id.slice(0, 8), "snapshot"));
    }
    month.value = prior ? "snapshot" : String(Math.max(0, history.length - 2));
    month.disabled = false;
    const rate = (key: string, fallback: number) => {
      const input = $<HTMLInputElement>("api-" + key);
      if (input.validity.badInput) throw new Error(t("Invalid numerical input"));
      return input.value === "" ? fallback : input.valueAsNumber / 100;
    };
    const modeName = () => mode === "demo" ? apiText("Synthetic demo", "합성 데모") : apiText("ECOS observation", "ECOS 관측");
    const renderComparison = () => {
      const revision = ++comparisonRevision;
      compareRisk = undefined;
      riskOutput.replaceChildren();
      riskButton.disabled = true;
      const note = $("api-comparison-note");
      const display = $("api-comparison");
      try {
        const snapshot = month.value === "snapshot" ? prior : undefined;
        const previous = snapshot
          ? {...snapshot.latest, date: snapshot.observation_date}
          : history[Number(month.value)];
        const alternative = {...previous, treasury: rate("treasury", previous.treasury), cd: rate("cd", previous.cd)};
        const alternativeP = {...p, property_premium: rate("premium", p.property_premium), senior_spread: rate("margin", p.senior_spread)};
        const current = r;
        const compared = model(alternativeP, alternative);
        const overridden = [...form.querySelectorAll("input")].some(input => input.value !== "");
        const bp = (value: number) => number(value * 10000) + " bp";
        const amount = (value: number) => bn(value) + " " + t("KRW bn");
        const row = (name: string, a: number | null, b: number | null, format: (x: number) => string,
                     delta: (x: number) => string, relative = false) => [
          name, a === null ? t("N/A") : format(a), b === null ? t("N/A") : format(b),
          a === null || b === null ? t("N/A") : delta(b - a),
          relative && a && b !== null ? pct((b - a) / Math.abs(a)) : "—",
        ];
        table("api-comparison", apiText("Same project, different reference rates", "동일 사업의 기준 금리 비교"), [
          apiText("Metric", "지표"), apiText("Latest saved month", "최신 관측월") + " " + history.at(-1)!.date.slice(0, 7),
          overridden ? apiText("Hypothetical overrides", "가상 금리 가정") : (snapshot ? apiText("Previous ECOS snapshot", "이전 ECOS 스냅샷") : modeName()) + " " + previous.date.slice(0, 7),
          apiText("Difference", "차이"), apiText("Relative change", "상대 변화"),
        ], [
          row(t("Treasury yield · 3-year"), m.treasury, alternative.treasury, pct, bp),
          row(t("CD rate · 91-day"), m.cd, alternative.cd, pct, bp),
          row(t("Going-in cap rate"), current.going_cap, compared.going_cap, pct, bp),
          row(t("Senior borrowing rate"), current.senior_rate, compared.senior_rate, pct, bp),
          row(apiText("Direct-cap property value", "직접환원 부동산 가치"), current.property_value, compared.property_value, amount, amount, true),
          row(t("Construction interest"), current.construction_interest, compared.construction_interest, amount, amount, true),
          row(t("Project NPV"), current.project_npv, compared.project_npv, amount, amount, true),
          row(t("Equity NPV"), current.equity_npv, compared.equity_npv, amount, amount, true),
          row(t("Equity IRR"), current.equity_irr, compared.equity_irr, pct, bp),
          row(t("LTV"), current.ltv, compared.ltv, pct, bp),
          row(t("Minimum DSCR"), current.min_dscr, compared.min_dscr, times, times),
          row(apiText("Maximum feasible land price", "최대 매입 가능 토지가격"), residualLand(p, m).maximum, residualLand(alternativeP, alternative).maximum, amount, amount, true),
        ]);
        note.textContent = apiText("Changes versus latest month in cap rate, borrowing rate and equity NPV", "최신 관측월 대비 자본환원율·대출금리·자기자본 NPV 변화")
          + " · " + bp(compared.going_cap - current.going_cap) + " / " + bp(compared.senior_rate - current.senior_rate)
          + " / " + amount(compared.equity_npv - current.equity_npv);
        compareRisk = async () => {
          const selectedHistory = snapshot?.history ?? history.filter(entry => entry.date <= previous.date);
          const isStale = () => revision !== comparisonRevision;
          riskButton.disabled = true;
          riskOutput.textContent = apiText("Comparing Monte Carlo scenarios…", "몬테카를로 시나리오 비교 중…");
          try {
            const results = await Promise.all([
              simulate({...p}, m, history, undefined, isStale),
              simulate(alternativeP, alternative, selectedHistory, undefined, isStale),
            ]);
            if (isStale()) return;
            const [currentRisk, alternativeRisk] = results.map(result => result.probabilities.negative_npv);
            table("api-risk-comparison", apiText("Probability of negative equity NPV", "자기자본 NPV가 음수인 확률"),
              [apiText("Mode", "모드"), apiText("Latest", "최신"), apiText("Comparison", "비교"), apiText("Difference", "차이")],
              [[overridden ? apiText("Hypothetical", "가상") : modeName(), pct(currentRisk), pct(alternativeRisk), bp(alternativeRisk - currentRisk)]]);
          } catch (error) {
            if (!isStale()) riskOutput.textContent = translateModelError(error instanceof Error ? error.message : String(error), lang);
          } finally {
            if (!isStale()) riskButton.disabled = false;
          }
        };
        riskButton.disabled = false;
      } catch (error) {
        display.replaceChildren();
        note.textContent = translateModelError(error instanceof Error ? error.message : String(error), lang);
      }
    };
    const renderHistory = () => {
      const results = history.map(entry => {
        try { return model(p, entry); } catch { return null; }
      });
      const indexes = history.map((_, i) => i);
      const date = (i: number) => history[i].date.slice(0, 7);
      chart("api-history-npv", apiText("Counterfactual equity NPV · KRW bn", "가상 자기자본 NPV · 억원") + " · " + modeName(),
        indexes, [{name: t("Equity NPV"), values: results.map(entry => entry ? entry.equity_npv / moneyScale : null)}], date, number);
      chart("api-history-rates", apiText("Counterfactual underwriting rates", "가상 투자심사 금리") + " · " + modeName(),
        indexes, [{name: t("Going-in cap rate"), values: results.map(entry => entry?.going_cap ?? null)},
          {name: t("Senior borrowing rate"), values: results.map(entry => entry?.senior_rate ?? null)}], date, pct);
    };
    refreshApiComparison = () => {
      renderComparison();
      renderHistory();
    };
    riskButton.addEventListener("click", () => void compareRisk?.());
    form.addEventListener("submit", event => event.preventDefault());
    form.addEventListener("change", renderComparison);
    form.addEventListener("reset", () => requestAnimationFrame(() => {
      month.value = String(history.length - 1);
      renderComparison();
    }));
    refreshApiComparison();
  }

  const nav = root.querySelector<HTMLElement>(".re-nav")!;
  const navItems = Array.from(nav.querySelectorAll<HTMLAnchorElement>("a")).map(link => ({
    link, section: root.querySelector<HTMLElement>(link.hash)!,
  }));
  let navFrame = 0;
  function updateNavigation() {
    navFrame = 0;
    const edge = Math.max(nav.getBoundingClientRect().bottom + 24, 100);
    const active = navItems.findLast(item => item.section.getBoundingClientRect().top <= edge) ?? navItems[0];
    for (const {link} of navItems) {
      if (link === active.link) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    }
  }
  window.addEventListener("scroll", () => {
    if (!navFrame) navFrame = requestAnimationFrame(updateNavigation);
  }, {passive: true});
  window.addEventListener("resize", updateNavigation);
  updateNavigation();

  const workflowStatus = fetch(new URL("workflow_status.json", new URL(root.dataset.bundle!, window.location.href)))
    .then(response => response.ok ? response.json() : null)
    .catch(() => null);
  try {
    const response = await fetch(root.dataset.bundle!);
    if (!response.ok) throw Error(t("Validated data could not be loaded"));
    const bundle = await response.json();
    m = bundle.macroeconomic_data.latest;
    history = bundle.macroeconomic_data.history;
    mode = bundle.macroeconomic_data.mode;
    showApiStatus(bundle, null);
    void workflowStatus.then(workflow => showApiStatus(bundle, workflow));
    const observation = bundle.macroeconomic_data.observation_date;
    kpis("macro-kpis", [
      [
        t("Bank of Korea base rate"),
        pct(m.base),
        mode === "demo" ? t("Synthetic") : t("Monthly ECOS series"),
      ],
      [
        t("Treasury yield · 3-year"),
        pct(m.treasury),
        mode === "demo" ? t("Synthetic") : t("Monthly mean of daily yields"),
      ],
      [
        t("CD rate · 91-day"),
        pct(m.cd),
        mode === "demo" ? t("Synthetic") : t("Monthly mean of daily rates"),
      ],
      [
        t("Observation month"),
        observation.slice(0, 7),
        ko
          ? `정렬된 월별 관측값 ${history.length}개`
          : `${history.length} aligned monthly observations`,
      ],
      [
        t("Corporate yield · AA−, 3-year"),
        pct(m.corporate),
        mode === "demo" ? t("Synthetic") : t("Monthly mean of daily yields"),
      ],
      [
        t("AA− corporate credit spread"),
        m.corporate === undefined
          ? t("N/A")
          : `${number((m.corporate - m.treasury) * 100)} ${ko ? "%p" : "pp"}`,
        t("Corporate minus Treasury · same tenor"),
      ],
    ]);
    chart(
      "macro-chart",
      t("Interest rate history"),
      history.map((_, i) => i),
      [
        { name: t("Policy rate"), values: history.map((v) => v.base) },
        {
          name: t("Treasury · 3-year"),
          values: history.map((v) => v.treasury),
        },
        { name: t("CD · 91-day"), values: history.map((v) => v.cd) },
        ...(history.every((v) => v.corporate !== undefined)
          ? [
              {
                name: t("Corporate · AA−, 3-year"),
                values: history.map((v) => v.corporate!),
              },
            ]
          : []),
      ],
      (i) => history[i].date.slice(0, 7),
      pct,
    );
    chart(
      "spread-chart",
      t("Macro spreads · percentage points"),
      history.map((_, i) => i),
      [
        {
          name: t("Treasury minus policy"),
          values: history.map((v) => (v.treasury - v.base) * 100),
        },
        {
          name: t("CD minus Treasury"),
          values: history.map((v) => (v.cd - v.treasury) * 100),
        },
      ],
      (i) => history[i].date.slice(0, 7),
      (v) => `${number(v)} ${ko ? "%p" : "pp"}`,
    );
    $("macro-detail").textContent = t(bundle.macroeconomic_data.alignment);
    defaultResult = model(defaults, m);
    render(defaultResult);
    initialiseApiComparison(bundle.previous_ecos_snapshot);
    if (
      typeof bundle.simulation_results?.valid_irr === "number" &&
      JSON.stringify(bundle.assumptions) === JSON.stringify(p)
    )
      renderSimulation(bundle.simulation_results);
    else markStale();
    updateNavigation();
  } catch (e) {
    valid = false;
    if (!history.length) {
      showApiStatus(null, null);
      const attemptStatus = fetch(new URL("latest_attempt.json", new URL(root.dataset.bundle!, window.location.href)))
        .then(response => response.ok ? response.json() : null)
        .catch(() => null);
      void Promise.all([workflowStatus, attemptStatus]).then(([workflow, attempt]) => {
        showApiStatus({metadata: {api_attempt: attempt}}, workflow);
      });
    }
    $("model-error").hidden = false;
    $("model-error").textContent =
      e instanceof Error
        ? translateModelError(e.message, lang)
        : t("Unable to initialise the model");
    $("run-simulation").setAttribute("disabled", "");
  }
}
