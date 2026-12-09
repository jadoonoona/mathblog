# API-Driven Real Estate Financial Modelling and Automated Investment Risk Analytics

Macroeconomic-driven property valuation, development feasibility and investment risk simulation. An educational, bilingual (English/Korean), fully interactive Seoul office underwriting model within the existing Astro portfolio.

The site runs entirely on GitHub Pages. Python refreshes public snapshots; TypeScript recalculates models locally in the browser. No API key or analytical backend is needed by a visitor. The committed snapshot is **synthetic demo data, not Bank of Korea observations**.

## Local installation and use

From the repository root, with Python 3.11+ and Node 24+:

```sh
python3.11 -m venv .venv
.venv/bin/python -m pip install -r projects/real-estate-finance/requirements.txt
npm ci
cd projects/real-estate-finance
../../.venv/bin/python -m src.run --demo
cd ../..
npm run dev
```

Open the printed local URL at `/mathblog/projects/real-estate-finance/`, or navigate through Finance → Financial Modelling for Real Estate. The English Finance listing opens `/mathblog/projects/real-estate-finance/`; the Korean listing opens `/mathblog/ko/projects/real-estate-finance/`. The header language selector switches between the corresponding dashboard pages. Both languages use the same financial engine and saved data, with translated controls, charts, status messages and methodology. Export field names stay consistent across languages for reproducibility. Change inputs to update valuation, financing, project/equity cash flows, scenarios, five sensitivity maps, financing optimisation and residual land value. Click **Run simulation** after changes; previous results are visibly outdated and their export is disabled until rerun. The simulation yields after each 100 draws to keep the UI responsive, and cancels if assumptions change.

Defaults are in [config.json](config.json): KRW inputs, decimal rates, rentable pyeong. The dashboard exposes every material numerical assumption plus floating/fixed borrowing, interest-only/amortising repayment, construction-interest funding and annual draw weights. Changing construction duration resets draw weights to equal annual weights; edit them for a custom profile. Inputs are not persisted between browser visits. Assumptions, current annual cash flows and current simulation draws can be downloaded.

## Architecture and file map

- `projects/real-estate-finance/config.json`: documented default property, financing and risk assumptions; candidate ECOS codes.
- `src/ecos_client.py`: paginated, secret-safe HTTP, retry/backoff and metadata verification.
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
- Existing `.github/workflows/deploy.yaml`: sole deployment path; extended with ECOS refresh and validation.

The native SVG charts avoid an additional chart-library dependency, following the repository's existing interactive-finance approach. Line charts offer exact-value tooltips and expandable data tables; heatmap cells and simulation bars/dots support focus and tooltips. Layout collapses to one column on mobile, and large financial tables scroll inside their containers.

## ECOS setup and verified series

Register for a private API key at the [official Bank of Korea ECOS API service](https://ecos.bok.or.kr/api/). Export it in your terminal, or inject it through your environment manager:

```sh
export BOK_ECOS_API_KEY='YOUR_PRIVATE_KEY'
cd projects/real-estate-finance
../../.venv/bin/python -m src.run
```

`.env.example` contains only a placeholder. `.env` is ignored; the CLI deliberately reads the environment and does not automatically load `.env`. Never put the key in Astro `PUBLIC_` variables, source, URLs in logs, committed configuration or public outputs. Request exceptions and API messages are replaced with safe fixed messages; URLs, credentials and remote error text are not logged.

Official `StatisticItemList/sample/json/en/1/10/722Y001/` and pages 1–10 / 11–20 of `817Y002` were queried on 4 December 2026. The verified metadata is recorded in `ecos-metadata-verification.json`:

| Indicator | Table | Item | Available cycle used | Official units |
| --- | --- | --- | --- | --- |
| Bank of Korea Base Rate | 722Y001 | 0101000 | Monthly | Percent Per Annum |
| Treasury Bonds (3-year) | 817Y002 | 010200000 | Daily, aggregated to monthly | Percent Per Annum |
| CD (91-day) | 817Y002 | 010502000 | Daily, aggregated to monthly | Percent Per Annum |
| Corporate Bonds (3-year, AA-) | 817Y002 | 010300000 | Daily, aggregated to monthly | Percent Per Annum |

**817Y002 is a daily table.** The pipeline does not incorrectly query it as monthly. Every live run verifies the table identity, English indicator name, tenor, frequency and units from metadata before retrieving observations. It prefers a monthly cycle if verified; otherwise it takes the arithmetic calendar-month mean of available daily observations. It never fills weekends or interpolates missing months. ECOS policy monthly observations retain their published aggregation convention, which may differ from a monthly market-rate mean.

The request window covers approximately 12 years ending at the last complete calendar month. `--as-of YYYY-MM-DD` provides a reproducible cut-off. Pagination uses declared row counts, connect/read timeouts are 10/40 seconds, and transient errors are retried up to four attempts with 1/2/4-second exponential backoff. Exact duplicate observations are removed; conflicting duplicates, malformed dates, invalid units or non-finite observations fail validation. Explicit missing values are dropped. At least 120 valid months in each series and in their joint intersection are required. Bootstrap changes are matched by calendar month exactly 12 months apart, so gaps never turn into incorrect 12-row changes.

The frontend distinguishes:

1. **Live ECOS snapshot**: last successful pipeline retrieval, with observation month and execution timestamp shown separately. It is not a browser live feed.
2. **Last successful ECOS data**: a subsequent retrieval failed; previous observations and models are retained.
3. **Synthetic demo**: reproducible invented rates, clearly labelled everywhere. Demo is explicit `--demo`, never an API-failure fallback.

For economic data older than 65 days, a stale-data message appears. Pipeline-attempt status, successful execution time and individual-series latest dates remain in metadata. The single atomic `dashboard_data.json` is the browser's authoritative snapshot. Research JSON/CSV exports are also written only after every output has serialized successfully. On retrieval/validation failure, financial results and history are unchanged; only the bundle's attempt status is updated. Filesystem failures during separate research-file writes cannot provide a multi-file transaction; the browser bundle remains the last complete snapshot until replaced.

The dashboard includes verified AA− corporate yields and the same-tenor corporate-minus-Treasury spread as contextual indicators; they do not alter underwriting assumptions. Additional GDP, CPI, construction indices and lending series are intentionally outside the initial release pending independent metadata and relevance validation. No unverified codes or observations have been fabricated. **Full authenticated historical API validation still requires the user's key**; metadata endpoints were verified without it, and automated API tests use fixtures.

## Financial methodology

### Annual timing and default assumptions

The hypothetical office has 3,600 rentable pyeong, KRW 28bn land, 38bn construction and 7bn other costs; total non-financing development cost is KRW 73bn. Rent is KRW 150,000 per rentable pyeong per month, stabilised vacancy 8%, expense ratio 20%, operating rent growth 2%. Two construction years precede five operating years. Senior LTC is 60%, CD spread 2.2pp, property premium 1.8pp, unlevered/equity discount rates 8%/12%, and sale costs 2%. The simulation defaults to 5,000 draws and seed 42. Other defaults and optional adjustments are in the configuration.

Acquisition occurs at t0. Construction/development payments, operating cash flows and exit are at annual period ends. A separate half-year draw assumption approximates intra-year construction interest. Delay years follow the original expenditure schedule without extra spending and accrue interest. The first operating year's NOI has no construction-period rent growth. Rental growth applies from operating year two. Parking and other operating income grow alongside rent. Annual capex and leasing costs are constant nominal amounts and sit below NOI. The reserve is equity-funded at t0, earns no interest, is not spent, and returns at exit.

This is an annual model with an explicit intra-year interest approximation, not a monthly liquidity forecast.

### NOI and valuation

```text
Gross potential rent = rentable area × monthly rent × 12
Vacancy loss = gross potential rent × vacancy
EGI = gross potential rent − vacancy loss + parking + other operating income
Operating expense = EGI × operating expense ratio
NOI = EGI − operating expense
Automatic cap = monthly 3-year Treasury benchmark + property premium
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

Floating senior/mezzanine rates = current CD benchmark + relevant spread. Both stay flat in the deterministic case. Fixed senior rate is user-selected; fixed mezzanine rate adds the mezzanine-versus-senior spread difference. Interest-only debt pays operating interest and repays the remaining principal at exit. Amortising debt repays each completion tranche in equal annual principal amounts over the configured term, capped at outstanding debt. Remaining debt is repaid at exit.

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

Upside: Treasury/CD shocks −0.5pp/−0.5pp, vacancy 5%, growth 3%, no overrun. Stress: +1pp/+1.5pp, vacancy 18%, growth 0%, construction and other cost overrun 10%. Severe: +2pp/+3pp, vacancy 30%, growth −1%, cost overrun 25%, two extra delay years and exit cap expansion 1.5pp. Current base uses the edited case. Custom scenarios are session-local and editable through their creation controls.

Scenario Treasury shocks shift both automatic and explicitly overridden cap assumptions; additional exit expansion affects exit cap only. Scenario cap floors are 0.5% and the CD floor is zero. Fixed borrowing rates do not react to CD shocks.

All heatmap cells rerun the full engine. The five pairs are cap/vacancy → value; exit cap/growth → equity IRR; borrowing rate/vacancy → minimum DSCR; land/construction overrun → equity NPV; and senior LTC/borrowing rate → equity IRR. Borrowing-rate sensitivities switch the senior rate to the fixed level shown on the axis while preserving relative mezzanine spread. Construction-overrun sensitivity applies to construction only, whereas predefined scenario overruns apply to construction and other costs. Exact base cells are outlined. Constrained axes are bounded and duplicate coordinates removed.

### Monte Carlo and risk definitions

For every available month, compute joint changes `(Treasury[t]−Treasury[t−12], CD[t]−CD[t−12])`. Sample the **pair** jointly, with replacement, preserving their observed dependence. At least 24 valid annual-change pairs are required. The shock is applied once and held for the entire project's scenario. This is not a multi-year stochastic interest-rate term structure. Fixed-rate loans remain fixed.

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

Review any resulting fixture changes; a regenerated fixture alone is not independent evidence of correctness. API tests use mocked responses and never require credentials. The entire existing frontend test suite remains in place. Browser checks exercised desktop/mobile layouts, dark mode, assumption changes, invalid/full-vacancy/zero-debt cases, safe custom scenarios, stale-state cancellation, simulation reruns, JSON/CSV downloads and Finance navigation. A full browser 5,000-draw run reproduced the saved Python headline loss probability; no JavaScript page errors or horizontal mobile overflow were observed.

## GitHub Secrets, automation and publication

No remote changes, pushes, commits or production deployments are performed as part of local implementation.

When ready to publish:

1. In the GitHub repository, Settings → Secrets and variables → Actions → New repository secret: set **BOK_ECOS_API_KEY** to the private ECOS key.
2. Keep Pages configured for **GitHub Actions**, as in the existing deployment.
3. Review and commit the project and generated demo snapshots, then push to `main` when you approve publication. The existing deployment builds all 63 routes, including this page. Push builds use saved/committed data and do not request the key in the browser.
4. Use the existing **Deploy to GitHub Pages** workflow's manual dispatch to fetch live ECOS history and rebuild the site. Inspect workflow logs and the dashboard's source/freshness labels.
5. The existing workflow now also runs at **22:25 UTC = 07:25 Korea Standard Time** daily (`25 22 * * *`). The existing 21:00 UTC schedule is preserved; both scheduled runs can refresh analytics. GitHub schedule start times are best-effort and the workflow must exist on the default branch.

The workflow reuses the existing single Pages deployment, with `contents: read` for builds and `pages: write` / `id-token: write` scoped to the deployment job. No repository write permission or bot commits are added. It restores the last outputs through Actions cache, runs the Python pipeline and tests, validates shared browser fixtures with Node 24, caches validated outputs, then uses the existing Astro build/upload and Pages deploy jobs. Cache eviction can remove retained live snapshots; committed demo remains the explicitly labelled fallback artifact on a fresh runner. API failure preserves restored data and displays unsuccessful-refresh status. The pipeline step is allowed to fail so saved data can still be deployed; automated model tests must pass.

Public research exports include `macroeconomic_data.json`, `base_case.json`, `scenario_results.json`, `sensitivity_results.json`, `simulation_results.json`, `optimisation_results.json`, `land_valuation.json`, `metadata.json`, `assumptions.json`, `cashflows.csv` and the atomic `dashboard_data.json`. Public JSON contains no key.

## Limitations

Hypothetical property inputs are not verified Seoul market data. Cap rates and credit spreads are illustrative. Historical dependence may not persist; rate sampling does not model a yield curve, changing regimes or time-varying financing. The subjective risk distributions are not a calibrated development-loss model. Taxes, VAT, legal/regulatory issues, tenant-specific lease timing, refinancing, lender certification, monthly liquidity, changing operating expense ratios and detailed transaction considerations are not fully captured. Capitalised construction interest assumes incremental loan approval. Interest-only operating coverage does not establish balloon repayability.

Supplementary economic indicators need further validation. Authenticated retrieval of the full historical ECOS series and execution in the user's GitHub Actions environment must still be validated after configuring the secret. Static hosting and local financial analysis work without them through explicitly labelled demo mode.

## API automation assignment

The bilingual API sections document the ECOS request, a separately verified public sample, the indicator-to-model mapping, data provenance and workflow-stage results. The historical comparison reruns the same model for selected months under current project assumptions. Demo dates are synthetic. Saved observation dates refer to the current data vintage, so historical comparisons do not represent a backtest from contemporaneous releases.

Scheduled workflow triggers are daily at 21:00 and 22:25 UTC (06:00 and 07:25 KST the following day). Manual dispatch also attempts ECOS refresh. Pushes to main publish with saved data. Workflow delays and monthly observation release schedules can differ. The dashboard records the collection attempt separately from the build that published it, and links to the Actions run for build and deployment evidence.

For authenticated collection, create a private key at the official ECOS API portal. In GitHub, navigate to Settings, Secrets and variables, Actions, New repository secret, and save it under BOK_ECOS_API_KEY. From Actions, select Deploy to GitHub Pages and Run workflow on main. Check the Refresh ECOS step outcome, the displayed mode, timestamp and dataset hash. A green deploy job alone is insufficient evidence of a successful refresh. Processed monthly rates are available in economic_history.csv and in the dashboard bundle. The bundle records the exact history, assumptions and model source fingerprints, random seed and workflow run ID.
