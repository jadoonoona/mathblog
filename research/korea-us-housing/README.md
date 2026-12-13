# 한국 미국 거시지표와 한국 주택시장

> Archive: the published article now uses the shared FRED API snapshot and interactive indicator table. This directory retains the 2 December assignment downloads and charts. Active collection and setup are documented in [the real estate finance project](../../projects/real-estate-finance/README.md).

2026년 12월 2일 조회한 공개 FRED 자료를 사용한 강의 과제이다.

## 원자료

다운로드 주소:

https://fred.stlouisfed.org/graph/fredgraph.csv?id=QKRPAM770A,QUSPAM770A,FEDFUNDS,IRSTCI01KRM156N,NGDPRSAXDCKRQ,GDPC1

응답은 주기별 CSV가 담긴 ZIP이며 `fred-download.zip`으로 보존한다.
각 CSV의 observation_date는 분기·월의 표기 날짜이며 실제 발표 날짜가 아니다.
신용은 분기말, 금리는 월간, GDP는 분기 자료다. 수정자료를 포함한 조회 당시의
스냅샷이며 실시간 예측이나 과거 투자전략의 검증에 사용하지 않는다.

## 재현

저장소 루트에서 Python 표준 라이브러리만으로 실행한다.

```sh
python3 research/korea-us-housing/build_charts.py
```

생성 파일은 `public/research/korea-us-housing/`의 SVG 세 개다.
GDP는 양국 모두 계절조정 실질 수준에서 전년 동기 대비 증가율을 계산한다.
결측값은 제외하고 연장하지 않는다. 그래프는 각 계열의 실제 마지막 관측에서 끝난다.
신용 비율을 신용갭으로, 시장금리를 정책 목표금리로 표시하지 않는다.

과제 본문은 `src/pages/projects/korea-us-macro-housing.md`에 있다.
