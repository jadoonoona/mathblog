# Research upgrade checklist

The [archived baseline](pre-upgrade-baseline.json) records the committed synthetic-data case and risk summary before the upgrade.

| Status | Scope |
| --- | --- |
| Completed | Empirical nominal and signed economic VaR and ES at 95% and 99%, IRR coverage and target-rate NPV, bilingual dashboard risk labels |
| Partial | Annual deterministic cash flows, going-in and exit yields, capital structure search, scenario analysis, residual land and paired rate bootstrap already exist. These still need the wider research brief audit. |
| Completed | Authenticated FRED observations and 23 Korea/US indicators supply the current pipeline. The current committed data is observed; the archived baseline below remains synthetic. |
| Pending | Wider research validation, academic questions and findings, cap rate comparisons, monthly development and lease-up, construction and operating facilities, refinancing, dynamic decision memorandum, joint optimisation, risk comparison and convergence, full research documentation and website verification |

Work in order through financial validation and provenance, monthly development financing, quantitative risk analysis, and bilingual research presentation.

## Archived demo regression

The saved case uses synthetic rate history, 5,000 draws and seed 42. The annual base case has equity IRR of 13.27%, equity NPV of KRW 1.948bn and project NPV of KRW 6.559bn before and after the risk reporting changes. Nominal VaR95 remains KRW 0 and nominal ES95 remains KRW 2.934bn to the precision shown. At 5,000 draws, the worst 5% contains exactly 250 observations. The new tail method makes a material methodological difference when the cutoff falls inside an observation's probability mass.

Nominal capital loss occurs in 3.16% of paths. Negative NPV at the 12% target hurdle occurs in 51.32% of paths, even though the deterministic equity IRR exceeds that hurdle. Signed economic VaR and ES are KRW 13.543bn and KRW 16.147bn at 95%, and KRW 17.553bn and KRW 19.633bn at 99%. All baseline paths have a defined IRR. These statistics describe the hypothetical case and its specified distributions.

From the repository root, run the Python suite with python -X utf8 -B -m pytest -p no:cacheprovider projects/real-estate-finance/tests -q. The execution on 9 December 2026 passed 51 tests with Python 3.12. Local installation, browser tests and the snapshot regeneration workflow are documented in the project README.
Node 24.13.0 passed all 13 real-estate finance and localisation tests. The full Node suite passed 93 of 98 tests with BRINSON_PYTHON pointing to the local interpreter. Five failures occurred in the separate property-portfolio and restaurant-map UI harnesses, where import statements reached script evaluation. The Astro production build generated 63 static pages, including both real-estate finance routes.
