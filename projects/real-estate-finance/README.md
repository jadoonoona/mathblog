# API-Driven Real Estate Financial Modelling and Automated Investment Risk Analytics

Macroeconomic-driven property valuation, development feasibility and investment risk simulation. An educational, bilingual (English/Korean), fully interactive Seoul office underwriting model within the existing Astro portfolio.

The site runs entirely on GitHub Pages. Python refreshes public snapshots; TypeScript recalculates models locally in the browser. No API key or analytical backend is needed by a visitor. The committed snapshot contains authenticated FRED observations; property assumptions and risk distributions remain hypothetical.

## Local installation and use

From the repository root, with Python 3.11+ and Node 24+. Add `FRED_API_KEY` to the repository-root `.env` before the collection command (see below):

```sh
python3.11 -m venv .venv
.venv/bin/python -m pip install -r projects/real-estate-finance/requirements.txt
npm ci
cd projects/real-estate-finance
../../.venv/bin/python -m src.run
cd ../..
npm run dev
```

Open the printed local URL at `/mathblog/projects/real-estate-finance/`, or navigate through Finance → Financial Modelling for Real Estate. The English Finance listing opens `/mathblog/projects/real-estate-finance/`; the Korean listing opens `/mathblog/ko/projects/real-estate-finance/`. The header language selector switches between the corresponding dashboard pages. Both languages use the same financial engine and saved data, with translated controls, charts, status messages and methodology. Export field names stay consistent across languages for reproducibility. Change inputs to update valuation, financing, project/equity cash flows, scenarios, five sensitivity maps, financing optimisation and residual land value. Click **Run simulation** after changes; previous results are visibly outdated and their export is disabled until rerun. The simulation yields after each 100 draws to keep the UI responsive, and cancels if assumptions change.

Defaults are in [config.json](config.json): KRW inputs, decimal rates, rentable pyeong. The dashboard exposes every material numerical assumption plus floating/fixed borrowing, interest-only/amortising repayment, construction-interest funding and annual draw weights. Changing construction duration resets draw weights to equal annual weights; edit them for a custom profile. Inputs are not persisted between browser visits. Assumptions, current annual cash flows and current simulation draws can be downloaded.

## Architecture and file map

- `projects/real-estate-finance/config.json`: documented default property, financing and risk assumptions; legacy ECOS codes (inactive in the default collector).
- `src/fred_client.py`: credential-safe HTTP, pagination, retries and root .env loading.
- `fred-series.json`, `src/fred_data.py`: FRED catalog, native observations, same-calendar-period growth and aligned model benchmarks.
- `src/ecos_client.py`: retained legacy collector, unused by the default pipeline.
- `src/data_pipeline.py`: daily/monthly parsing, percentage conversion, duplicate/missing handling, calendar alignment, reproducible demo history.
- `src/cashflow.py`: central deterministic annual model, NPV and guarded IRR.
- `src/valuation.py`, `financing.py`, `feasibility.py`: focused views of the same model.
- `src/sensitivity.py`: scenario shocks and five two-variable sensitivities.
- `src/simulation.py`: portable seeded generator, paired bootstrap, full-model simulation and loss statistics.
- `src/optimisation.py`, `land_valuation.py`: constrained debt grid and residual land valuation.
- `src/run.py`: validates, serializes and atomically writes public artifacts; preserves successful data on failure.
- `tests/`: API, cash flow, valuation, financing, risk and feasibility tests plus shared fixtures.
- Repository `src/lib/real-estate-finance.ts`: equivalent deterministic engine and simulation.
- Repository `src/lib/real-estate-controls.ts`: typed controls and display-unit conversions.
- Repository `src/scripts/real-estate-finance.ts`: dashboard interaction, native SVG charts, downloads and stale-result management.
- Repository `src/pages/projects/real-estate-finance.astro`, `src/styles/real-estate-finance.css`: English and Korean routes with a shared `src/components/RealEstateFinance.astro` component, `src/lib/real-estate-i18n.ts` and `src/data/real-estate-finance-ko.json`, using existing Layout, theme tokens and responsive conventions.
- `public/data/real-estate-finance/`: committed demo and generated live research outputs.
- Existing `.github/workflows/deploy.yaml`: sole deployment path; extended with FRED refresh and validation.

The native SVG charts avoid an additional chart-library dependency, following the repository's existing interactive-finance approach. Line charts offer exact-value tooltips and expandable data tables; heatmap cells and simulation bars/dots support focus and tooltips. Layout collapses to one column on mobile, and large financial tables scroll inside their containers.

## FRED setup and indicator definitions

Add this line to the repository-root `.env` (ignored by Git), or export the variable in the shell:

```dotenv
FRED_API_KEY=your_private_key
```

Run `../../.venv/bin/python -m src.run` from this project directory. The client reads only this variable from the root file, never evaluates shell content and gives an exported environment variable precedence. Never use an Astro `PUBLIC_` variable for credentials. GitHub Actions uses the repository secret `FRED_API_KEY`; local .env files are not uploaded. To regenerate financial outputs from the saved FRED observations without contacting the API, use `--cached`. This preserves the original collection time and records the new calculation separately. For reproducible synthetic model inputs, explicitly use `--demo`; retrieval failure never triggers demo mode.

The model benchmarks are deliberately different from the previous ECOS series:

| Model field | FRED series | Meaning |
| --- | --- | --- |
| `base` | `IRSTCI01KRM156N` | Korean call/interbank rate; context only, not BOK policy rate |
| `cd` | `IR3TIB01KRM156N` | Korean 3-month interbank rate; borrowing-cost proxy, not verified CD 91-day |
| `treasury` | `IRLTLT01KRM156N` | Korean government yield, 10-year; valuation proxy, not 3-year yield |

Internal financial field names remain compatible with the existing numerical engine and fixtures. `model_benchmarks` and `series_metadata` in public exports identify their actual meanings. Benchmark title, frequency, percentage units and date/value ranges are verified. Rate values are converted to decimals. At least 120 common monthly observations are required; missing months are not interpolated and incomplete calendar months are excluded from model calibration. History begins in January 2010. `--as-of YYYY-MM-DD` cuts off observation periods; it does not reproduce a historical data vintage.

The catalog also collects US rates, KRW/USD, the broad dollar index, GDP, inflation, unemployment, nominal/real house prices, private credit/GDP, US mortgages and US Baa spreads. Native daily, weekly, monthly, quarterly and annual frequencies, units, seasonal adjustment and final observation periods are retained. Same-period year-over-year changes are computed only for monthly/quarterly level series with a positive denominator. Korean monthly CPI ends in 2023 in the selected FRED series; it is flagged as older history and annual World Bank inflation is provided separately. IMF projections are not substituted for observations.

Korean AA-minus corporate yields and corporate credit spreads are unavailable in this catalog and are not estimated from other yields. US corporate spreads describe US conditions only. Optional indicator failure is reported in `unavailable` without blocking other indicators; failure of any mandatory benchmark preserves the last successful complete model bundle.

The single atomic `dashboard_data.json` remains authoritative for the browser and static indicator tables. It identifies live, last-successful and explicit demo modes, last successful execution, and failed refresh attempts. Research exports are serialized before writes. A failed request does not alter saved financial results. Separate export files are not a multi-file transaction; the browser bundle is replaced last.

`FredMacroOverview.astro` shares the same saved observations across the dashboard and two simplified articles. It includes per-series source links, an interactive native-frequency/YoY chart, history selection and downloadable observations. Supplementary indicators are context only and do not automatically calibrate rents, vacancy or project risk distributions.

## Financial methodology

### Annual timing and default assumptions

The hypothetical office has 3,600 rentable pyeong, KRW 28bn land, 38bn construction and 7bn other costs; total non-financing development cost is KRW 73bn. Rent is KRW 150,000 per rentable pyeong per month, stabilised vacancy 8%, expense ratio 20%, operating rent growth 2%. Two construction years precede five operating years. Senior LTC is 60%, borrowing margin 2.2pp, property premium 1.8pp, unlevered/equity discount rates 8%/12%, and sale costs 2%. The simulation defaults to 5,000 draws and seed 42. Other defaults and optional adjustments are in the configuration.

Acquisition occurs at t0. Construction/development payments, operating cash flows and exit are at annual period ends. A separate half-year draw assumption approximates intra-year construction interest. Delay years follow the original expenditure schedule without extra spending and accrue interest. The first operating year's NOI has no construction-period rent growth. Rental growth applies from operating year two. Parking and other operating income grow alongside rent. Annual capex and leasing costs are constant nominal amounts and sit below NOI. The reserve is equity-funded at t0, earns no interest, is not spent, and returns at exit.

This is an annual model with an explicit intra-year interest approximation, not a monthly liquidity forecast.

### NOI and valuation

```text
Gross potential rent = rentable area × monthly rent × 12
Vacancy loss = gross potential rent × vacancy
EGI = gross potential rent − vacancy loss + parking + other operating income
Operating expense = EGI × operating expense ratio
NOI = EGI − operating expense
Automatic cap = monthly 3-year 10-year government benchmark + property premium
Completion direct-cap value = first operating-year NOI / going-in cap
Gross terminal value = NOI in operating year H+1 / exit cap
Net terminal proceeds = gross terminal value × (1 − sale-cost rate)
Completion DCF = PV at completion of operating cash flows + net terminal proceeds
Present property DCF = completion DCF / (1 + unlevered rate)^construction duration
Project NPV = NPV of all unlevered development/operating/exit cash flows at t0
```

Default gross rent equals **KRW 6.48bn** and first-year NOI equals **KRW 4.76928bn**. Direct cap, DCF at completion, property DCF at t0 and development NPV are separate measures. The government-yield/cap-rate relationship is illustrative and is not market-calibrated. Going-in and exit caps can be independently overridden; zero selects the automatic assumption and negative caps are rejected.

### Sources, uses and debt

Eligible costs = land + (construction + other development costs) × (1 + contingency). Base senior and mezzanine commitments = eligible costs × their own LTC. Combined base LTC is capped at 95%.

Land draws occur at t0. Development draws follow normalised annual spend weights. Construction interest for each tranche = (opening balance + half current-year new draw) × tranche rate. If equity-funded, it is paid once in that year's equity cash flow. If capitalised, it increases that tranche's closing debt balance and becomes interest-bearing the following year. No interest-on-current-year-interest circularity is assumed. A visible warning explains that capitalisation adds debt beyond the base commitment and presumes extra lender approval. Financing fees apply once, at t0, to base commitments and are paid by equity.

Floating senior/mezzanine rates = current 3-month interbank benchmark + relevant spread. Both stay flat in the deterministic case. Fixed senior rate is user-selected; fixed mezzanine rate adds the mezzanine-versus-senior spread difference. Interest-only debt pays operating interest and repays the remaining principal at exit. Amortising debt repays each completion tranche in equal annual principal amounts over the configured term, capped at outstanding debt. Remaining debt is repaid at exit.

Total uses = eligible costs + upfront fees + construction interest + reserve. Debt sources include capitalised interest. Funding equity balances these uses. Actual invested equity also includes any negative equity cash flows during operations; it can exceed construction funding equity.

```text
DSCR = NOI / (operating interest + scheduled principal)
ICR = NOI / operating interest
Debt yield = first-year NOI / completion debt
Actual LTC = completion debt / eligible costs
Stabilised LTV = completion debt / completion direct-cap value
Exit coverage = net sale proceeds / exit balloon
Exit shortfall = max(exit balloon − net sale proceeds, 0)
```

The final operating year's scheduled debt service is covered separately by operating DSCR. Exit coverage conservatively uses sale proceeds alone. For zero debt, DSCR, ICR, debt yield and exit coverage are null/N/A, LTV is 0%, and the DSCR constraint passes. Positive debt against a zero-value property has undefined LTV and fails the LTV constraint.

### Returns and break-even thresholds

Project cash flows exclude all borrowing, interest, fees, debt repayments and financing reserve. Equity flows include all of them and the reserve release. Terminal proceeds and balloon repayments appear once at exit. Negative equity cash flows represent additional full-recourse contributions; investor distributions are not artificially capped at zero at maturity.

NPV includes t0. IRR uses bracketed numerical bisection only when the nonzero cash flows have one sign change. Otherwise it returns null with a warning. This prevents reporting an arbitrary root for non-conventional patterns. Very low/unbracketed IRRs also remain unavailable.

- Equity multiple = all positive equity flows / absolute sum of all negative equity flows.
- Profit on equity = (distributions − invested equity) / invested equity.
- Cash-on-cash = first-year NOI less capex, leasing and scheduled debt service / actual lifetime invested equity.
- Return on cost = first-year NOI / eligible costs.
- Development profit = completion direct-cap value − eligible costs, excluding financing.
- Development margin = development profit / completion direct-cap value.
- Operating break-even rent/occupancy cover first-year scheduled debt service, capex and leasing; occupancy >100% indicates infeasibility.
- Break-even exit cap solves zero equity NPV at the configured target IRR, holding other assumptions fixed. It is distinct from the minimum DSCR test.

### Scenarios and sensitivity

Upside: 10-year government/3-month interbank shocks −0.5pp/−0.5pp, vacancy 5%, growth 3%, no overrun. Stress: +1pp/+1.5pp, vacancy 18%, growth 0%, construction and other cost overrun 10%. Severe: +2pp/+3pp, vacancy 30%, growth −1%, cost overrun 25%, two extra delay years and exit cap expansion 1.5pp. Current base uses the edited case. Custom scenarios are session-local and editable through their creation controls.

Scenario 10-year government shocks shift both automatic and explicitly overridden cap assumptions; additional exit expansion affects exit cap only. Scenario cap floors are 0.5% and the 3-month interbank floor is zero. Fixed borrowing rates do not react to 3-month interbank shocks.

All heatmap cells rerun the full engine. The five pairs are cap/vacancy → value; exit cap/growth → equity IRR; borrowing rate/vacancy → minimum DSCR; land/construction overrun → equity NPV; and senior LTC/borrowing rate → equity IRR. Borrowing-rate sensitivities switch the senior rate to the fixed level shown on the axis while preserving relative mezzanine spread. Construction-overrun sensitivity applies to construction only, whereas predefined scenario overruns apply to construction and other costs. Exact base cells are outlined. Constrained axes are bounded and duplicate coordinates removed.

### Monte Carlo and risk definitions

For every available month, compute joint changes `(10-year government[t]−10-year government[t−12], 3-month interbank[t]−3-month interbank[t−12])`. Sample the **pair** jointly, with replacement, preserving their observed dependence. At least 24 valid annual-change pairs are required. The shock is applied once and held for the entire project's scenario. This is not a multi-year stochastic interest-rate term structure. Fixed-rate loans remain fixed.

A portable 32-bit LCG and Box–Muller normal generator provide the same seeded draws in Python and TypeScript. Floating-point arithmetic is compared with documented tolerances. Demo rate generation separately uses NumPy seed 42.

| Subjective variable | Distribution and bounds |
| --- | --- |
| Rental growth | Normal around selected growth, configured SD, clipped −15% to +15% |
| Vacancy | Normal around selected vacancy, configured SD, clipped 0–100% |
| Construction and other cost overrun | Normal with configured mean/SD, clipped 0–100% |
| Construction delay | Bernoulli with configured probability; one additional year |
| Property risk premium | Normal around selected premium, configured SD, clipped 0.1–15% |
| Exit cap noise | Normal zero mean, configured SD; final cap floored at 0.5% |

Clipping creates probability mass at the boundaries; these are **winsorised** distributions, not rejection-sampled truncated normals. Subjective draws are independent, apart from using the same premium shock for both cap rates. No additional economic correlations are estimated. Only rate-change pairs are historically estimated in live mode; in demo mode those pairs are synthetic too. Each draw recalculates the complete capital structure, construction/operating schedule, sale, debt repayment and investor cash flows.

IRR mean, median, population SD and 5/25/50/75/95 percentiles exclude undefined IRRs; the excluded count is shown. The observed share of below-target IRRs uses every iteration as its denominator. The conditional share uses valid IRRs only and is unavailable when all IRRs are undefined. The target-rate NPV failure rate includes every path. Positive-debt undefined LTV counts as an LTV breach. Debt-free DSCR is not a breach.

Nominal equity loss = actual total invested equity − total distributions. Its positive part is the common KRW risk-loss variable: `L=max(invested−distributed,0)`. The signed economic loss is minus equity NPV at the equity discount rate. Both loss series report VaR and expected shortfall at 95% and 99%. VaR is the smallest loss at which the empirical CDF reaches the confidence level. Expected shortfall integrates that same empirical quantile over the upper tail, with fractional weight at the cutoff. Values are in KRW for the project horizon. Target-rate NPV uses the target IRR as its discount rate and includes all paths. The two IRR shortfall statistics use valid IRRs and all paths, respectively, as denominators. All probabilities are **conditional model-implied estimates**, not observed default probabilities.

Risk drivers use Spearman rank correlation against equity NPV, including average ranks for ties; they are associations rather than additive causal risk contributions. Histograms, empirical IRR CDF, IRR/NPV percentile boxes, rate/IRR scatter and exact percentiles update after a rerun. Scatter display samples up to 350 points; exported data include every draw.

### Capital structure optimisation and land valuation

Senior LTC is evaluated from 0–85%, at the configurable step (default 1pp), subject to combined senior/mezzanine LTC ≤95%. Mezzanine LTC stays fixed. Each structure must satisfy minimum operating DSCR, maximum stabilised LTV, target equity IRR and no exit shortfall. Defaults are 1.25x / 70% / 12%. Four objectives are selected independently: maximum debt, maximum equity IRR, maximum equity NPV, minimum development funding equity. Ties prefer lower senior LTC. None is selected if the grid has no feasible point.

Residual land valuation reruns the entire model for each candidate price, holding the chosen capital structure fixed. The upper bound starts at max(2×current land, construction+other costs, KRW 1bn) and can double 15 times. All constraint margins are checked on a 101-price grid. If their sampled margins are non-increasing, bisection refines the last feasible interval; otherwise a grid-only estimate is returned with its limitation and resolution. This sampled monotonicity check is not a proof and may miss narrow feasible islands. A still-feasible upper bound is marked search-capped. No feasible price produces N/A with an explanation. Per-pyeong land price uses **site** area, never rentable area.

Rule-based decision: Fail if any hard constraint fails; Conditional if hard constraints pass but DSCR headroom is <0.10x or LTV is within 5pp of its limit; Pass otherwise. Equity NPV is also disclosed separately because its discount rate can differ from target IRR. These are analytical labels, not actual investment recommendations or credit decisions.

## Testing and validation

```sh
# From repository root
.venv/bin/python -m pytest projects/real-estate-finance/tests -q
npm test
npm run build
```

Shared fixtures cover 13 combinations: defaults, zero debt, full vacancy, amortisation, capitalised interest, mezzanine debt, delay, falling rents, fixed high rates, reserve/fees, inadequate exit proceeds, zero rentable area and a combined three-year construction case. Both engines check every summary result and annual cash flow. A 50-draw shared simulation also verifies paired shocks, seeded randomness, return distributions, VaR/ES and rank drivers.

Tolerances: relative 1e−9 or absolute KRW 0.001 for parity, with financial-rate expectations generally checked at 1e−10. Python financial identities are independently compared with `numpy-financial`; sources/uses, draw/repayment identities, zero-debt behavior, correct forward terminal NOI, no double counting, infeasible searches and API error preservation are tested. Fixture regeneration is deliberate:

```sh
PYTHONPATH=projects/real-estate-finance .venv/bin/python projects/real-estate-finance/tests/generate_fixtures.py
```

Review any resulting fixture changes; a regenerated fixture alone is not independent evidence of correctness. API tests use mocked responses and never require credentials. The entire existing frontend test suite remains in place. FRED-specific tests cover credential redaction, environment loading, pagination integrity, metadata validation, calendar YoY across gaps, incomplete-month exclusion, optional-series failures and last-successful-data preservation. Chart tests check period labels, older-history disclosure and gaps.

## GitHub Secrets, automation and publication

1. Add repository Actions secret **FRED_API_KEY** with the private FRED key. The repository-root .env is local only.
2. Keep the existing single GitHub Pages deployment workflow. No new deployment path is added.
3. Commit/review the code and generated FRED snapshots, then publish through the existing workflow when authorized.
4. Manual dispatch and the existing daily schedules refresh FRED; push builds use saved data without external collection.

The workflow restores the last validated bundle from Actions cache, refreshes it, validates Python and shared browser model fixtures, saves outputs, and runs the existing Astro build and deployment. It retains both daily schedules, including `25 22 * * *` (22:25 UTC / 07:25 KST). Scheduled execution is best-effort. A refresh failure deploys the saved observations with an unsuccessful-refresh status; tests must still pass. A fresh runner without cache uses the committed FRED snapshot. Legacy caches without `provider: FRED` must be rejected.

Public exports include `macroeconomic_data.json` (native observations and metadata), `fred_observations.csv` (long format: series/date/value/units/frequency/seasonal adjustment), financial JSONs, `cashflows.csv` and atomic `dashboard_data.json`. None contains credentials.

## Limitations

Hypothetical property inputs are not verified Seoul market data. Cap rates and credit spreads are illustrative. Historical dependence may not persist; rate sampling does not model a yield curve, changing regimes or time-varying financing. The subjective risk distributions are not a calibrated development-loss model. Taxes, VAT, legal/regulatory issues, tenant-specific lease timing, refinancing, lender certification, monthly liquidity, changing operating expense ratios and detailed transaction considerations are not fully captured. Capitalised construction interest assumes incremental loan approval. Interest-only operating coverage does not establish balloon repayability.

FRED availability, publication lags and source revisions vary by indicator. Older Korean monthly CPI must not be described as current inflation. The migrated indicators differ from the legacy ECOS benchmarks, so previous results are not directly comparable. GitHub Actions collection still requires the repository FRED secret; local authentication alone does not configure remote secrets.

## Automation and provenance after merge

The bilingual API sections retain the upstream collection status, model dependency registry, historical comparison and build-stage reporting. They now describe FRED indicators and credentials. The pipeline exports both `economic_history.csv` (aligned model rates) and `fred_observations.csv` (all native observations), plus a separate `latest_attempt.json`. Dataset, assumptions and model source fingerprints, workflow run ID and seed identify each saved calculation. Previous FRED snapshots are retained only when the provider is unchanged, so ECOS and FRED benchmark histories are never compared as one series.

The upstream risk update is preserved: nominal and signed economic VaR/ES at 95% and 99%, fractional empirical tail weights, IRR coverage and target-rate NPV. Korean monetary inputs keep the upstream 억 원 display conversion while model and export amounts remain canonical KRW.
