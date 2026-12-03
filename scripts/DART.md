# 서버 없는 상장 리츠 위험 수익 분석

## 사용자 흐름

1. 프로젝트 페이지에서 종목코드 6자리와 선택 DART 고유번호 8자리를 입력한다.
2. 맞춤 Colab 노트북(.ipynb) 또는 Colab용 Python 코드를 내려받는다.
3. Colab에 노트북을 업로드하고 보안 비밀 DART_API_KEY를 등록한 뒤 실행한다.
4. 결산기별 CSV, 8개 차트 HTML, 웹페이지용 JSON이 생성된다.
5. 페이지에서 결과 JSON을 불러와 차트·표를 표시한다. 파일은 브라우저에서만 읽는다.

웹페이지는 DART를 직접 호출하지 않는다. 별도 API 서버·호스팅·공개 API 키가 없다.
GitHub Actions Secret은 Colab에 전달되지 않으므로 사용자가 별도 등록해야 한다.

## 파일

- scripts/reit_analysis.py: 표준 라이브러리 기반 DART 수집·재무·주가 계산.
- scripts/reit_plotting.py: 제공된 Colab 코드의 Plotly 4행 2열 차트·파일 저장 부분.
- scripts/build_reit_notebook.py: 위 코드를 Colab 입력·실행 코드와 합쳐 다운로드 파일 생성.
- public/notebooks/reit-risk-return.ipynb 및 .py: 브라우저에서 종목코드만 바꿔 내려받는 원본.
- src/lib/reit-client.ts: 노트북 생성, 로컬 JSON 읽기, 차트와 다운로드.
- src/lib/reit-dashboard.ts: 결과 형식 검증, 8개 패널 정의, CSV 생성.

분석 코드를 변경한 경우 `python3 -B scripts/build_reit_notebook.py`로 노트북을 재생성한다.
생성 파일에는 사용자 키나 실행 결과가 포함되지 않는다.

## 계산과 첨부 코드 대비 변경

- 최근 2년의 사업보고서(A001)를 결산월별로 묶어 최종 접수번호만 남긴다.
- 종목코드는 전체 공시 반복 탐색 대신 공식 corpCode.xml 기업목록에서 매칭한다.
- XBRL은 단일 원화·회계기준·현재 기간을 유지한다. 세그먼트와 다른 기간은 섞지 않는다.
  연결 → 기본 컨텍스트 → 별도 순이며 기본 컨텍스트는 원문 확인이 필요하다.
- 원본 실패 시 전체 재무제표 API를 CFS → OFS로 시도하고 접수번호 일치를 확인한다.
- 회계기간은 XBRL에서 계산하며 대체 API는 보고서 간격으로 추정한다.
  보고서가 하나면 12개월 가정이며 추정 여부를 표시한다.
- 첨부 코드의 기말자본·자산 기준 ROE·ROA 연환산, FFO 근사, 금융비용 기준 이자보상 유지.
  0 이하 분모는 비율을 null로 표시한다. 공식 FFO는 아니다.
- 차입금 전체 계정과 세부항목의 명백한 중복을 제거한다. 여전히 계정명 기반 근사다.
- FDR 배당 제외 가격수익률, 표본 표준편차(252일), MDD, 60거래일 변동성을 계산한다.
  주가 실패 시 재무만 제공한다. 결측값은 0으로 바꾸지 않는다.
- HTML 차트는 Plotly CDN을 사용한다. 원본 요청 URL과 키는 출력하지 않는다.

## 검증

```sh
python3 -B -m unittest discover -s scripts -p 'test_reit_analysis.py'
npm test
npm run build
```

scripts/fetch_dart.py와 test_fetch_dart.py는 이전 기업 비교 구현이며
현재 사이트 빌드에서는 실행하지 않는다. public/data/dart-financials.json도
이전 구조의 레거시 스냅샷으로, 현재 리츠 포스팅은 사용하지 않는다.
