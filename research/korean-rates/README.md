# Korean Interest Rate & Credit Spread Analysis

> Archive: the published article was simplified on 2026-12-13 to use FRED market rates and macro indicators. This directory retains the previous CSV/bootstrap research for reproducibility; it is no longer the source of the published article. The active collector and setup are in [the real estate finance project](../../projects/real-estate-finance/README.md).

Quantifying Credit, Funding and Refinancing Risk through Non-Parametric Bootstrap Simulations.

Python 3.11+. Run from this directory after creating the repository-root `.venv`:

```sh
../../.venv/bin/python -m pip install -r requirements.txt
../../.venv/bin/python -m pytest -q
../../.venv/bin/python -m krates.run --csv data/raw/sample-2024-2025.csv
```

This archived CSV workflow needs no API key. The default run without `--csv` generates financing figures and an explicitly synthetic engineering benchmark only. It never creates synthetic market estimates. For current FRED API collection, root `.env` setup and GitHub Actions configuration, use [the active project README](../../projects/real-estate-finance/README.md#fred-setup-and-indicator-definitions).

The exact installed versions are recorded in `requirements-lock.txt`; use that file instead of `requirements.txt` to reproduce this environment. Matplotlib may use a temporary cache if your home cache directory is not writable; optionally set `MPLCONFIGDIR=/tmp/mathblog-mpl`.

## Archived evidence status (2026-11-02)

The archived analysis uses the user-supplied educational CSV `9주차_실습bc용_2024_2025.csv`, retained byte-for-byte as `data/raw/sample-2024-2025.csv`. Coverage: 2024-01-02 through 2025-12-31; 488 daily observations and 24 monthly averages. Original provider, corporate rating and maturities are unverified. Rate inputs are assumed annual percentages. No API credential is needed for this workflow:

```sh
../../.venv/bin/python -m krates.run --csv data/raw/sample-2024-2025.csv
```

The loader ignores all supplied derived columns (including duplicated/mislabeled headings), reconstructs A/B/C from the three rates, and records input hash and import timestamp in `data/raw/csv-manifest.json`. No missing rate values, duplicate dates or weekend observations were found. No independent holiday calendar completeness or policy effective-date validation has been performed. Supplied daily policy values are used as-is, with no filling or future-value alignment.

Government yield is absent: D is unavailable, never approximated from A. Three/five-year windows are omitted for this two-year sample. Both daily and monthly IID and all three block lengths run 10,000 replications, seed 42. Seven chart groups (PNG/SVG) are generated; the D distribution panel is explicitly unavailable. All market figure captions identify the user-provided CSV as their source.

Daily A/B/C sample means: 25.6943 / 9.9426 / 35.6369bp. MBB20 percentile CIs: [16.7192,32.9666] / [5.5123,12.9959] / [25.0878,43.3187]bp. Non-circular MBB underweights boundary observations; its bootstrap means need not equal the original mean, especially for long blocks and trends. Report bias and block sensitivity rather than treating MBB60 as automatically preferable. Monthly 12-observation blocks span half the sample and offer limited independent block diversity.

## Sources and verification

The archived empirical results use the supplied CSV and its saved provenance manifest. The original provider, rating and maturities remain unverified. These observations are not relabelled as FRED data. Current published articles use the separate FRED pipeline documented in [the active project](../../projects/real-estate-finance/README.md).

## Archived CSV methodology

Raw input and provenance: `data/raw/sample-2024-2025.csv` and `data/raw/csv-manifest.json`. Cleaned daily/monthly rates and spreads: `data/processed/`. Tables and full MBB20 mean draws: `results/`. PNG and SVG assets: `../../public/images/blog/korean-rates/`.

The CSV loader audits missing observations and duplicate dates, and uses the policy values supplied for each date. Exact duplicates are removed; conflicting duplicates fail. There is no market-rate interpolation or holiday-calendar validation. Data-quality JSON records missing values and retained counts. Monthly values are arithmetic means over supplied observation dates; they are not month-end fixings.

A=(corporate-CD)*100, B=(CD-policy)*100, C=(corporate-policy)*100, D=(corporate-government)*100; input is percent, output bp. D is the principal same-maturity credit indicator but includes liquidity, tax, and supply-demand effects. A–C contain maturity and policy-expectation components; no causal claims follow from correlation.

Joint-date IID and non-circular MBB resample A/B/C together. Each replication has exactly n observations; the last sampled block is truncated. Daily block lengths are 5/20/60 and monthly block lengths are 3/6/12, with 10,000 replications per method and seed 42. The CSV analysis uses the full two-year window. Prefix sums and chunked start indices bound memory without materializing the entire resampled cube. Percentile CIs describe the historical mean under the resampling assumptions, **not future spread or refinancing prediction intervals**. Structural breaks and nonstationarity remain limitations; block-length and subsample sensitivity are essential. Descriptive skew/kurtosis and bootstrap-mean skew/kurtosis have separate output tables.

Historical stress uses the maximum observed 60-common-observation widening of D when available, otherwise A (explicitly a mixed funding spread, not same-maturity credit) and reports both dates and endpoint values. It is a backward-looking, selected extreme, not an ex ante forecast. A public event is not assigned as its cause.

## Financing assumptions

KRW billion throughout: cost 100, debt 60, equity 40, initial loan rate 5%, constant debt, simple annual interest. LTC=60%. LTV requires the separate assumed valuation of 100 (not development cost by definition). Reference shocks add directly to the base contractual rate. Credit widening adds only `shock * pass-through`; 0/50/100% sensitivities are hypothetical. Heatmap Y-axis is the **effective** margin shock after pass-through. Combined=150bp reference +100bp credit x50%=200bp total; annual interest 4.2. No credit component is added twice. Base contractual reference level and margin are deliberately not separately calibrated without actual contract data.

Development PF has no assumed operating CFADS: use a KRW 6bn interest reserve and runway, ignoring fees/capitalization. A **separate stabilized operating asset** has annual CFADS 6 and principal repayment 2; DSCR=6/(interest+2), interest coverage=6/interest. The debt balance is the opening balance for a one-year sensitivity, not a multi-year amortization forecast. LTV uses a separate 100 valuation. Refinancing-rate sensitivity applies to the same opening debt; balloon repayment, takeout availability and valuation stress require separate modelling. DSCR omits the balloon and cannot establish refinancing feasibility.

## Performance and limitations

`results/benchmark.json` reports actual timed runs, traced allocation peak (not RSS), runtime versions, dimensions and maximum numerical difference. The benchmark uses 300 replications of a synthetic 500x4 array and identical RNG draws; do not generalize its speedup to other datasets or MBB without measurement. Unit tests use synthetic data only. Figures use white opaque backgrounds for legibility in light/dark blog themes, English labels to avoid unavailable Korean fonts, responsive existing blog image rules, and editable SVG text. Browser-level visual verification is separate from a successful build.

Future work: contract-calibrated repricing, bootstrap block selection, stationarity/regime diagnostics, valuation-linked refinancing capacity, balloon cash-flow and stochastic CFADS modelling.
