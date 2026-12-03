# DART 재무자료 수집과 배포

저장소 Actions Secret `DART_API_KEY`를 배포 워크플로의 수집 단계에만 전달한다.
Python 표준 라이브러리로 2개 기업 × 3개 연도, 총 6회 요청한다.
코드의 COMPANIES와 YEARS로 대상 범위를 변경한다. 12월 결산 기업의 완료된
사업연도를 비교하며 신규 연도를 자동으로 추가하지 않는다.

수집은 push 및 Actions의 수동 실행 때 수행한다. 정기 실행은 설정하지 않았다.
인증·네트워크·데이터 오류 시 배포를 중단하고 기존 온라인 사이트를 유지한다.
누락 금액은 null이며 연결 계정이 없는 회사는 별도 자료로 자동 대체하지 않는다.

로컬 실행은 환경변수 DART_API_KEY가 설정된 환경에서
`python3 scripts/fetch_dart.py`를 사용한다. .env를 자동 로드하지 않는다.
Secret 값이나 전체 요청 URL, 원본 API 응답은 로그에 남기지 않는다.

공개 파일은 `public/data/dart-financials.json`이다. 배포 때 생성되는 결과는
Git 커밋에 자동 저장하지 않고 빌드 출력과 dart-public-data 아티팩트에 포함한다.
저장소의 빈 JSON은 로컬 미수집 상태를 나타낸다. 아티팩트를 다운로드하면
동일한 데이터를 이용해 로컬 화면을 확인할 수 있다.

검증:

```sh
python3 -m unittest discover -s scripts -p 'test_fetch_dart.py'
npm run build
```

공식 계정 정의: https://opendart.fss.or.kr/guide/detail.do?apiGrpCd=DS003&apiId=2019016
