---
layout: '../../layouts/YieldCurvePost.astro'
lang: 'en'
title: 'Can Bond Yields Help Read the Equity Market?'
date: '2026-11-28'
description: 'A practical framework for 2s10s steepening, flattening and the growth conditions behind an equity-friendly bull steepener.'
tags: ['Yield Curve', 'Fixed Income', 'Equities', 'Macro']
---

Bond yields help frame the equity outlook by revealing changing expectations for policy, inflation and growth. They do not, by themselves, provide a reliable equity timing rule. This project develops a **scenario framework**, rather than a backtested return forecast. All numerical examples below are hypothetical.

## Question 1: Are yields rising or falling?

For an existing fixed-rate bond, rising required yields mean a lower price; falling yields mean a higher price. **“Bear” and “bull” in yield-curve terminology describe the bond market.** They do not automatically describe the direction of stocks. The [SEC explains the inverse price–yield relationship](https://www.investor.gov/introduction-investing/general-resources/news-alerts/alerts-bulletins/investor-bulletins-86).

Higher yields can pressure equity valuations through higher discount rates. But stronger expected profits can offset that pressure. Equally, lower yields may accompany either benign disinflation or a deteriorating economy. These are competing channels, so the reason for the rate move matters.

## Question 2: Are we steepening or flattening?

Use the same observation dates for both US Treasury maturities. Define the signed 2s10s spread as:

$$
S_t = y_{10,t} - y_{2,t}, \qquad
\Delta S = \Delta y_{10} - \Delta y_2
$$

- **Steepening:** the signed spread increases, so $\Delta S > 0$.
- **Flattening:** the signed spread decreases, so $\Delta S < 0$.
- **Unchanged slope:** both yields move by the same amount.

Do not use the absolute gap. Moving from −50bp to −20bp is **steepening**: the curve is less inverted, although the absolute distance between yields is smaller. One basis point (bp) is 0.01 percentage point.

## Four curve regimes

Each row starts at a 2-year yield of 4.00% and a 10-year yield of 4.50%, a +50bp spread. These examples classify movements, not equity outcomes.

| Regime | New 2-year | New 10-year | Yield changes: 2y / 10y | New spread | Interpretation |
| --- | --- | --- | --- | --- | --- |
| Bull steepener | 3.40% | 4.20% | −60 / −30bp | +80bp | Both yields fall; the short end falls faster. |
| Bull flattener | 3.70% | 3.90% | −30 / −60bp | +20bp | Both yields fall; the long end falls faster. |
| Bear steepener | 4.30% | 5.10% | +30 / +60bp | +80bp | Both yields rise; the long end rises faster. |
| Bear flattener | 4.60% | 4.80% | +60 / +30bp | +20bp | Both yields rise; the short end rises faster. |

Opposite-direction moves are twists: for example, a falling 2-year and rising 10-year steepen the curve, but do not fit the same-direction examples above.

## Why a bull steepener can support equities

The constructive scenario is **easing expectations with resilient growth**. A faster decline in the 2-year yield can reflect expectations for a more accommodative Fed. If inflation moderates while spending, employment and profits hold up, lower rates may ease financing conditions and support valuations.

This is an economic interpretation, not a claim that the curve forces the Fed to cut or that equities must rise. Market expectations may already be priced in.

The same bull steepener can also appear during a growth scare. If short yields collapse because investors expect emergency cuts, weaker earnings and a rising equity risk premium can outweigh lower discount rates. The [St. Louis Fed discusses falling short rates during recessions](https://www.stlouisfed.org/publications/regional-economist/october-1997/yielding-clues-about-recessions-the-yield-curve-as-a-forecasting-tool).

## Check growth before drawing the equity conclusion

| Check | Constructive interpretation | Growth-scare interpretation |
| --- | --- | --- |
| Labour market | Payroll growth holds up; claims and unemployment remain contained | Hiring weakens persistently; claims and unemployment rise |
| Activity | Real spending and business activity remain resilient | Spending and activity weaken together |
| Inflation | Disinflation allows easier policy | Price weakness accompanies falling demand |
| Credit and profits | Credit spreads remain contained; earnings expectations hold up | Credit spreads widen; earnings expectations fall |

Look for agreement across releases and revisions, rather than deciding from one number. This checklist has no calibrated thresholds or estimated predictive accuracy.

## Fetch recent 2-year and 10-year movements

Run this standalone Python example locally or in a notebook. It downloads [DGS2](https://fred.stlouisfed.org/series/DGS2) and [DGS10](https://fred.stlouisfed.org/series/DGS10) from FRED and plots the latest three months of available data.

```sh
python -m pip install pandas matplotlib
```

```python
import pandas as pd
import matplotlib.pyplot as plt

# FRED public CSV: no API key required.
url = "https://fred.stlouisfed.org/graph/fredgraph.csv?id=DGS2,DGS10"
yields = pd.read_csv(url, index_col=0, parse_dates=True, na_values=".")
yields = yields[["DGS2", "DGS10"]].dropna().sort_index()
if len(yields) < 21:
    raise ValueError("Need at least 21 shared observations")

# Last 3 calendar months, anchored to the latest shared observation.
recent = yields.loc[yields.index[-1] - pd.DateOffset(months=3):].copy()
recent["spread_bp"] = (recent["DGS10"] - recent["DGS2"]) * 100
print(recent.tail(10).round(2))

# Latest versus 20 shared observations earlier (roughly one month).
change_bp = (yields.iloc[-1] - yields.iloc[-21]) * 100
spread_change_bp = change_bp["DGS10"] - change_bp["DGS2"]
print(f"Window: {yields.index[-21].date()} to {yields.index[-1].date()}")
print("Yield changes (bp):", change_bp.round(1).to_dict())
print(f"2s10s spread change: {spread_change_bp:+.1f} bp")

fig, axes = plt.subplots(2, 1, sharex=True, figsize=(9, 6))
recent[["DGS2", "DGS10"]].plot(ax=axes[0])
axes[0].set_ylabel("Yield (%)")
recent["spread_bp"].plot(ax=axes[1], color="teal")
axes[1].axhline(0, color="gray", linewidth=0.8)
axes[1].set_ylabel("10y - 2y (bp)")
fig.tight_layout()
plt.show()
```

The yields are in percent, so multiplying their difference by 100 gives basis points. Missing observations (including holidays) are dropped jointly, without forward filling. A positive spread change means steepening; a negative change means flattening. Compare both yield changes with the regime table above. “20 observations” is not 20 calendar days. These are published daily observations, not live quotes; check the printed dates for freshness. The code fetches data when you run it; this page does not refresh automatically.

## What this project can and cannot establish

The framework separates **yield direction → curve slope → economic context → equity implications**. It does not identify today's regime or calculate a trading signal.

To test prediction, a follow-up study would align [FRED 2-year yields](https://fred.stlouisfed.org/series/DGS2) and [10-year yields](https://fred.stlouisfed.org/series/DGS10), define daily or monthly regimes in advance, and compare subsequent equity total returns using only information available at each date. Growth filters require release-date or vintage data to avoid look-ahead bias. Overlapping return windows and transaction costs also matter.

The [New York Fed's recession model](https://www.newyorkfed.org/research/capital_markets/ycfaq.html) uses the **10-year minus 3-month** spread. That model is distinct from this 2s10s framework and does not validate an equity-return prediction.
