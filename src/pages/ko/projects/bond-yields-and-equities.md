---
layout: '../../../layouts/YieldCurvePost.astro'
lang: 'ko'
title: '채권금리로 주식시장을 읽을 수 있을까?'
date: '2026-11-28'
description: '2년·10년 금리로 구분하는 수익률곡선의 네 국면과 주식에 우호적인 불 스티프너의 조건.'
tags: ['수익률곡선', '채권', '주식', '거시경제']
---

채권금리는 정책·물가·성장에 대한 기대를 통해 주식시장의 환경을 해석하는 데 도움이 됩니다. 다만 금리만으로 주가의 방향을 확정할 수는 없습니다. 이 프로젝트는 **시나리오 해석을 위한 학습 프레임워크**이며, 수익률 예측력을 검증한 백테스트가 아닙니다. 아래 숫자는 모두 가상 예시입니다.

## 질문 1: 금리는 오르고 있는가, 내리고 있는가?

기존 고정금리 채권은 요구수익률이 오르면 가격이 내려가고, 요구수익률이 내려가면 가격이 올라갑니다. 수익률곡선의 **베어(bear)·불(bull)은 채권시장의 가격 방향**을 뜻하며 주식의 방향을 곧바로 뜻하지 않습니다. [SEC의 금리·채권가격 설명](https://www.investor.gov/introduction-investing/general-resources/news-alerts/alerts-bulletins/investor-bulletins-86)을 참고하세요.

금리 상승은 할인율을 높여 주식 가치평가에 부담을 줄 수 있습니다. 하지만 이익 성장 기대가 좋아지면 그 부담을 상쇄할 수도 있습니다. 반대로 금리 하락도 완만한 물가 안정과 경기 악화라는 서로 다른 원인에서 발생할 수 있습니다. 금리가 움직인 이유를 함께 살펴야 합니다.

## 질문 2: 스티프닝인가, 플래트닝인가?

같은 관측일의 미국 국채 2년·10년 금리를 비교합니다. 2s10s 스프레드는 **10년 금리 − 2년 금리**로 정의합니다.

$$
S_t = y_{10,t} - y_{2,t}, \qquad
\Delta S = \Delta y_{10} - \Delta y_2
$$

- **스티프닝(steepening):** 부호가 있는 스프레드가 커집니다. $\Delta S > 0$입니다.
- **플래트닝(flattening):** 부호가 있는 스프레드가 작아집니다. $\Delta S < 0$입니다.
- **기울기 불변:** 두 금리가 같은 폭으로 움직입니다.

절댓값으로 계산한 간격과 혼동하지 않아야 합니다. −50bp에서 −20bp가 되면 역전 폭은 줄지만, 스프레드는 커지므로 **스티프닝**입니다. 1bp는 0.01%포인트입니다.

## 수익률곡선의 네 국면

각 행의 출발점은 2년 4.00%, 10년 4.50%, 스프레드 +50bp입니다. 아래 표는 금리 움직임의 분류이며 주식 수익률 전망표가 아닙니다.

| 국면 | 변화 후 2년 | 변화 후 10년 | 금리 변화: 2년 / 10년 | 변화 후 스프레드 | 의미 |
| --- | --- | --- | --- | --- | --- |
| 불 스티프너 | 3.40% | 4.20% | −60 / −30bp | +80bp | 둘 다 하락하되 단기금리가 더 크게 하락 |
| 불 플래트너 | 3.70% | 3.90% | −30 / −60bp | +20bp | 둘 다 하락하되 장기금리가 더 크게 하락 |
| 베어 스티프너 | 4.30% | 5.10% | +30 / +60bp | +80bp | 둘 다 상승하되 장기금리가 더 크게 상승 |
| 베어 플래트너 | 4.60% | 4.80% | +60 / +30bp | +20bp | 둘 다 상승하되 단기금리가 더 크게 상승 |

2년 금리가 하락하고 10년 금리가 상승하는 것처럼 반대 방향으로 움직이는 경우는 트위스트입니다. 이 경우도 스티프닝이지만, 위의 동반 상승·하락 예시와는 구분합니다.

## 불 스티프너가 주식에 우호적일 수 있는 이유

긍정적인 시나리오는 **성장이 유지되는 가운데 통화완화 기대가 커지는 상황**입니다. 2년 금리가 더 빠르게 하락하면 시장이 연준의 완화적인 정책을 기대하고 있을 수 있습니다. 물가가 안정되고 소비·고용·기업이익이 견조하다면 금리 하락은 자금조달 여건과 주식 가치평가를 뒷받침할 수 있습니다.

이는 경제적 해석입니다. 수익률곡선이 연준의 인하를 강제하거나 주가 상승을 보장한다는 뜻은 아닙니다. 완화 기대가 이미 주가에 반영되어 있을 수도 있습니다.

경기침체 우려로 긴급 인하를 예상할 때도 불 스티프너가 나타날 수 있습니다. 이때는 기업이익 감소와 주식 위험 프리미엄 상승이 할인율 하락 효과를 압도할 수 있습니다. [세인트루이스 연준은 침체기에 단기금리가 하락하는 경로를 설명합니다](https://www.stlouisfed.org/publications/regional-economist/october-1997/yielding-clues-about-recessions-the-yield-curve-as-a-forecasting-tool).

## 주식 전망에 앞서 확인할 성장 조건

| 점검 항목 | 우호적인 해석 | 경기 악화 해석 |
| --- | --- | --- |
| 노동시장 | 고용 증가 유지, 실업수당 청구와 실업률 안정 | 채용의 지속적 둔화, 청구 건수와 실업률 상승 |
| 경제활동 | 실질 소비와 기업 활동 유지 | 소비와 활동 지표가 함께 악화 |
| 물가 | 물가 안정으로 완화 여력 확보 | 수요 위축과 함께 물가 압력 약화 |
| 신용·기업이익 | 신용 스프레드 안정, 이익 전망 유지 | 신용 스프레드 확대, 이익 전망 하향 |

하나의 수치보다 여러 발표와 수정치의 일관성을 확인합니다. 이 체크리스트에는 검증된 임계값이나 예측 정확도 수치가 없습니다.

## 최근 2년·10년 금리 추이 불러오기

로컬 Python 또는 노트북에서 실행하는 간단한 예제입니다. FRED의 [DGS2](https://fred.stlouisfed.org/series/DGS2)와 [DGS10](https://fred.stlouisfed.org/series/DGS10)을 내려받아 최신 관측일 기준 최근 3개월 추이를 그립니다.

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

금리 단위가 %이므로 차이에 100을 곱하면 bp가 됩니다. 휴일 등을 포함한 결측치는 두 금리가 모두 있는 날짜만 남기며, 이전 값으로 채우지 않습니다. 스프레드 변화가 양수면 스티프닝, 음수면 플래트닝입니다. 두 금리의 변화 방향도 위 국면 표와 함께 비교하세요. 20개 관측치는 달력상 20일과 다릅니다. 실시간 시세가 아닌 발표된 일별 자료이므로 출력된 날짜를 확인하세요. 코드를 실행할 때 자료를 가져오며 이 페이지 자체가 자동 갱신되지는 않습니다.

## 이 프로젝트의 범위와 다음 검증

**금리 방향 → 곡선 기울기 → 경제 상황 → 주식에 대한 함의**를 순서대로 구분하는 것이 목적입니다. 현재 시장의 국면을 판정하거나 매매 신호를 제공하지 않습니다.

예측력을 검증하려면 [FRED 2년 금리](https://fred.stlouisfed.org/series/DGS2)와 [10년 금리](https://fred.stlouisfed.org/series/DGS10)의 관측일을 맞추고, 일간·월간 국면 분류 규칙을 미리 정한 뒤 이후 주식 총수익률을 비교해야 합니다. 성장 조건에는 당시 공개된 발표일·빈티지 데이터를 사용해야 미래 정보를 미리 아는 편향을 피할 수 있습니다. 겹치는 수익률 구간과 거래비용도 고려해야 합니다.

[뉴욕 연준의 침체 확률 모형](https://www.newyorkfed.org/research/capital_markets/ycfaq.html)은 **10년 − 3개월** 스프레드를 사용합니다. 이 글의 2s10s 프레임워크와 다른 모형이며, 해당 모형이 이 글의 주식 수익률 예측력을 입증하는 것은 아닙니다.
