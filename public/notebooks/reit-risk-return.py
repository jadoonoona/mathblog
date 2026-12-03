# Colab에서 실행하는 Python 코드입니다. 먼저 finance-datareader와 plotly를 설치하세요.
# 상장 리츠 위험·수익 분석 — 사용자 입력
import os, json
import numpy as np
import pandas as pd
import plotly.graph_objects as go
from plotly.subplots import make_subplots
from google.colab import userdata, files

STOCK_CODE = '395400'
CORP_CODE = ''
YEARS = 2

"""Listed REIT risk/return analysis adapted from the supplied Colab program."""
import argparse
import calendar
import io
import json
import math
import os
import re
import statistics
import time
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
import zipfile
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

BASE = 'https://opendart.fss.or.kr/api'


def local(tag):
    return tag.rsplit('}', 1)[-1]


def divide(a, b, factor=1):
    return a / b * factor if a is not None and b is not None and b > 0 else None


def first(values, *names):
    return next((values[n] for n in names if values.get(n) is not None), None)


def calc_metrics(period, values, months):
    """Original formulas; zero/negative denominators are explicitly unavailable."""
    if not isinstance(months, int) or not 1 <= months <= 12:
        raise ValueError('회계기간은 1~12개월이어야 합니다.')
    assets, liabilities, equity = (first(values, n) for n in ('Assets', 'Liabilities', 'Equity'))
    revenue = first(values, 'Revenue', 'RevenueFromContractsWithCustomers')
    op, ni = first(values, 'OperatingIncomeLoss'), first(values, 'ProfitLoss')
    fin = first(values, 'FinanceCosts', 'InterestExpense')
    dep = first(values, 'AdjustmentsForDepreciationExpense', 'DepreciationExpense',
                'AdjustmentsForDepreciationAndAmortisationExpense', 'DepreciationAndAmortisationExpense')
    div = first(values, 'DividendsPaidClassifiedAsFinancingActivities', 'DividendsPaid')
    div = abs(div) if div is not None else None
    keys = [k for k in values if re.search(r'(Borrowings|BondsIssued|Debentures)$', k)
            and not re.search(r'(Proceeds|Repayment|Interest|Cost)', k)]
    # A total and its components must not be added together.
    if 'Borrowings' in keys:
        keys = ['Borrowings'] + [k for k in keys if re.search(r'(BondsIssued|Debentures)$', k)]
    debt = sum(values[k] for k in keys) if keys else None
    ffo = ni + dep if ni is not None and dep is not None else None
    return {'기간': period, '회계기간(개월)': months, '총자산': assets, '부채총계': liabilities,
            '자본총계': equity, '차입금(근사)': debt, '매출액': revenue, '영업이익': op,
            '당기순이익': ni, '금융비용': fin, '감가상각비': dep, 'FFO(근사)': ffo,
            '배당금지급': div, 'ROE(연환산,%)': divide(ni, equity, 1200 / months),
            'ROA(연환산,%)': divide(ni, assets, 1200 / months), '영업이익률(%)': divide(op, revenue, 100),
            'FFO 배당성향(%)': divide(div, ffo, 100), '부채비율(%)': divide(liabilities, equity, 100),
            '차입금/총자산(%)': divide(debt, assets, 100), '이자보상배율(배)': divide(op, fin),
            '차입금 계정': ', '.join(keys)}


def parse_xbrl(content, period):
    """Keep one statement scope and matching current-period contexts throughout."""
    with zipfile.ZipFile(io.BytesIO(content)) as archive:
        names = [n for n in archive.namelist() if n.lower().endswith('.xbrl')]
        if len(names) != 1:
            raise ValueError('XBRL 인스턴스가 없거나 여러 개입니다.')
        if archive.getinfo(names[0]).file_size > 50_000_000:
            raise ValueError('XBRL 파일 크기 제한을 초과했습니다.')
        root = ET.fromstring(archive.read(names[0]))
    contexts, krw_units = {}, set()
    for element in root:
        if local(element.tag) == 'unit':
            measures = [e.text for e in element.iter() if local(e.tag) == 'measure']
            if len(measures) == 1 and measures[0] and measures[0].split(':')[-1] == 'KRW':
                krw_units.add(element.get('id'))
        if local(element.tag) != 'context':
            continue
        members = [e.text.split(':')[-1] for e in element.iter() if local(e.tag) == 'explicitMember']
        if any(local(e.tag) == 'typedMember' for e in element.iter()):
            continue
        if members not in ([], ['ConsolidatedMember'], ['SeparateMember']):
            continue  # Exclude segment/member-specific facts.
        find = lambda name: next((e.text for e in element.iter() if local(e.tag) == name), None)
        contexts[element.get('id')] = dict(scope='|'.join(members), instant=find('instant'), start=find('startDate'), end=find('endDate'))
    facts = []
    for element in root:
        context = contexts.get(element.get('contextRef'))
        if not context or element.get('unitRef') not in krw_units:
            continue
        try:
            value = float(element.text)
        except (TypeError, ValueError):
            continue
        if math.isfinite(value):
            facts.append(dict(name=local(element.tag), value=value, **context))
    for scope, basis in [('ConsolidatedMember', 'CFS'), ('', '기본 컨텍스트'), ('SeparateMember', 'OFS')]:
        scoped = [f for f in facts if f['scope'] == scope]
        ends = [f['end'] for f in scoped if f['name'] == 'ProfitLoss' and f['end'] and f['end'].startswith(period.replace('.', '-'))]
        if not ends:
            continue
        end = max(ends)
        starts = [f['start'] for f in scoped if f['name'] == 'ProfitLoss' and f['end'] == end and f['start']]
        if not starts:
            continue
        start = max(starts)  # Current reporting period, matching supplied Colab logic.
        days = (date.fromisoformat(end) - date.fromisoformat(start)).days + 1
        months = round(days / 30.44)
        if not 1 <= months <= 12:
            continue
        values = {}
        for fact in scoped:
            if fact['instant'] != end and not (fact['start'] == start and fact['end'] == end):
                continue
            name, value = fact['name'], fact['value']
            if name in values and values[name] != value:
                raise ValueError('동일 기간 계정에 서로 다른 값이 있습니다.')
            values[name] = value
        return values, months, basis
    raise ValueError('같은 회계기간의 원화 XBRL 컨텍스트를 찾지 못했습니다.')


class DartClient:
    def __init__(self, key):
        if not re.fullmatch(r'[A-Za-z0-9]{40}', key):
            raise ValueError('서버의 DART_API_KEY 설정을 확인하세요.')
        self.key = key

    def get(self, endpoint, binary=False, **params):
        params['crtfc_key'] = self.key
        url = BASE + '/' + endpoint + '?' + urllib.parse.urlencode(params)
        try:
            with urllib.request.urlopen(url, timeout=45) as response:
                content = response.read(50_000_001)
            if len(content) > 50_000_000:
                raise ValueError('too large')
        except Exception:
            raise ValueError('DART 요청에 실패했습니다. 잠시 후 다시 시도하세요.') from None
        finally:
            time.sleep(0.3)
        if binary:
            if not content.startswith(b'PK'):
                raise ValueError('DART 원본 파일이 제공되지 않습니다.')
            return content
        payload = json.loads(content)
        status = payload.get('status')
        if status == '013':
            return {'list': [], 'total_page': 0}
        if status != '000':
            safe = status if isinstance(status, str) and re.fullmatch(r'\d{3}', status) else 'unknown'
            raise ValueError(f'DART 오류 코드 {safe}. 인증 또는 이용 한도를 확인하세요.')
        return payload

    def find_corp_code(self, stock_code):
        content = self.get('corpCode.xml', binary=True)
        with zipfile.ZipFile(io.BytesIO(content)) as archive:
            name = next(n for n in archive.namelist() if n.lower().endswith('.xml'))
            if archive.getinfo(name).file_size > 50_000_000:
                raise ValueError('기업목록 크기 제한을 초과했습니다.')
            root = ET.fromstring(archive.read(name))
        for row in root.findall('list'):
            if (row.findtext('stock_code') or '').strip() == stock_code:
                return row.findtext('corp_code'), row.findtext('corp_name')
        raise ValueError('해당 종목코드를 DART 기업목록에서 찾지 못했습니다.')

    def reports(self, corp_code, since):
        reports = {}
        for page in range(1, 21):
            payload = self.get('list.json', corp_code=corp_code, bgn_de=since.strftime('%Y%m%d'),
                               end_de=date.today().strftime('%Y%m%d'), pblntf_detail_ty='A001',
                               last_reprt_at='Y', page_no=page, page_count=100)
            for row in payload['list']:
                match = re.search(r'\((\d{4}\.\d{2})\)', row['report_nm'])
                if not match:
                    continue
                period = match[1]
                if date(int(period[:4]), int(period[5:]), calendar.monthrange(int(period[:4]), int(period[5:]))[1]) < since:
                    continue
                if period not in reports or row['rcept_no'] > reports[period]['rcept_no']:
                    reports[period] = dict(row, period=period)
            if page >= int(payload.get('total_page', 0)):
                break
        return sorted(reports.values(), key=lambda row: row['period'])

    def fallback(self, corp_code, report):
        for basis in ('CFS', 'OFS'):
            payload = self.get('fnlttSinglAcntAll.json', corp_code=corp_code,
                               bsns_year=report['period'][:4], reprt_code='11011', fs_div=basis)
            values = {}
            for row in payload['list']:
                if row.get('rcept_no') != report['rcept_no'] or row.get('currency') != 'KRW':
                    continue
                name = row.get('account_id', '').split('_', 1)[-1]
                try:
                    value = float(row.get('thstrm_amount', '').replace(',', ''))
                except (ValueError, TypeError):
                    continue
                if name and math.isfinite(value):
                    if name in values and values[name] != value:
                        raise ValueError('대체 API의 계정값이 일치하지 않습니다.')
                    values[name] = value
            if values:
                return values, basis
        return {}, None


def market_metrics(prices):
    if len(prices) < 2:
        raise ValueError('주가 관측치가 부족합니다.')
    returns = [prices[i][1] / prices[i-1][1] - 1 for i in range(1, len(prices))]
    peak, points = prices[0][1], []
    for index, (day, close) in enumerate(prices):
        peak = max(peak, close)
        window = returns[index-60:index] if index >= 60 else []
        points.append({'date': day, 'close': close, 'cumulativeReturn': (close / prices[0][1] - 1) * 100,
                       'drawdown': (close / peak - 1) * 100,
                       'rollingVolatility': statistics.stdev(window) * math.sqrt(252) * 100 if len(window) == 60 else None})
    return {'points': points, 'kpi': {'기간 수익률(주가)': points[-1]['cumulativeReturn'],
            '연환산 변동성': statistics.stdev(returns) * math.sqrt(252) * 100 if len(returns) >= 2 else None,
            '최대낙폭(MDD)': min(p['drawdown'] for p in points)}}


def analyze(stock_code, corp_code='', years=2):
    if not re.fullmatch(r'\d{6}', stock_code):
        raise ValueError('종목코드는 숫자 6자리로 입력하세요.')
    if corp_code and not re.fullmatch(r'\d{8}', corp_code):
        raise ValueError('DART 고유번호는 숫자 8자리로 입력하세요.')
    if years != 2:
        raise ValueError('조회 기간은 최근 2년입니다.')
    client = DartClient(os.environ.get('DART_API_KEY', '').strip())
    actual_code, company = client.find_corp_code(stock_code)
    if corp_code and corp_code != actual_code:
        raise ValueError('종목코드와 DART 고유번호가 일치하지 않습니다.')
    corp_code = actual_code
    since = date.today() - timedelta(days=365 * years)
    reports = client.reports(corp_code, since)
    if not reports:
        raise ValueError('최근 2년 기간에 사업보고서가 없습니다.')
    periods = [date(int(r['period'][:4]), int(r['period'][5:]), 1) for r in reports]
    gaps = [(b-a).days for a, b in zip(periods, periods[1:])]
    default_months = min(12, max(1, round(statistics.median(gaps) / 30.44))) if gaps else 12
    records, warnings = [], []
    for report in reports:
        try:
            content = client.get('fnlttXbrl.xml', binary=True, rcept_no=report['rcept_no'], reprt_code='11011')
            values, months, basis = parse_xbrl(content, report['period'])
            source, estimated = 'XBRL', False
        except (ValueError, ET.ParseError, zipfile.BadZipFile):
            values, basis = client.fallback(corp_code, report)
            months, source, estimated = default_months, 'API', True
        if not values:
            warnings.append(f'{report["period"]}: 재무자료 없음')
            continue
        record = calc_metrics(report['period'], values, months)
        record.update({'출처': source, '재무제표 기준': basis, '회계기간 추정': estimated, '접수번호': report['rcept_no']})
        records.append(record)
    if not records:
        raise ValueError('분석 가능한 재무자료가 없습니다.')
    market = None
    try:
        import FinanceDataReader as fdr
        series = fdr.DataReader(stock_code, since.strftime('%Y-%m-%d'))['Close'].dropna().sort_index()
        prices = [(day.strftime('%Y-%m-%d'), float(close)) for day, close in series.items() if math.isfinite(float(close)) and close > 0]
        market = market_metrics(prices)
    except Exception:
        warnings.append('주가 자료를 가져오지 못했습니다. 재무자료만 표시합니다.')
    return {'schemaVersion': 2, 'stockCode': stock_code, 'corpCode': corp_code, 'company': company,
            'fetchedAt': datetime.now(timezone.utc).isoformat(), 'since': since.isoformat(),
            'years': years, 'records': records, 'market': market, 'warnings': warnings}



# 3. 재무 수집과 4. 주가 분석
# Colab 왼쪽 열쇠 아이콘에서 DART_API_KEY를 등록하고 노트북 접근을 허용하세요.
key = userdata.get('DART_API_KEY')
if not key:
    raise ValueError('Colab 보안 비밀 DART_API_KEY를 등록하세요.')
os.environ['DART_API_KEY'] = key
try:
    data = analyze(STOCK_CODE.strip(), CORP_CODE.strip(), YEARS)
finally:
    os.environ.pop('DART_API_KEY', None)
    key = None

fin = pd.DataFrame(data['records'])
# Plotly는 누락값을 0으로 바꾸지 않고 차트의 빈 값으로 표시합니다.
corp_name = data['company']
print(f"{corp_name}({data['stockCode']}) · DART 고유번호 {data['corpCode']}")
print(fin[['기간', '회계기간(개월)', '출처', '재무제표 기준', '회계기간 추정', '차입금 계정']].to_string(index=False))
for warning in data['warnings']:
    print(warning)
px = None
if data['market']:
    frame = pd.DataFrame(data['market']['points'])
    idx = pd.to_datetime(frame['date'])
    px = pd.Series(frame['close'].values, index=idx)
    cum_ret = pd.Series(frame['cumulativeReturn'].values / 100, index=idx)
    drawdown = pd.Series(frame['drawdown'].values / 100, index=idx)
    roll_vol = pd.Series(frame['rollingVolatility'].values, index=idx)
    kpi_px = data['market']['kpi']

# 5. 대시보드와 6. 저장 — 제공된 Colab 코드 기반
EOK = 1e8  # 억원
x = fin['기간']


fig = make_subplots(
    rows=4, cols=2, vertical_spacing=0.08, horizontal_spacing=0.08,
    specs=[[{}, {}], [{'secondary_y': True}, {}],
           [{'secondary_y': True}, {}], [{}, {}]],
    subplot_titles=[
        '[수익] 결산기별 실적 (억원)', '[수익] ROE·ROA·영업이익률 (%)',
        '[수익] FFO(근사) vs 배당금 지급', '[수익] 주가 누적수익률 (%)',
        '[위험] 부채비율 & 차입금/총자산', '[위험] 이자보상배율 (배)',
        '[위험] 주가 고점 대비 낙폭 (%)', '[위험] 60일 롤링 변동성 (연환산 %)',
    ])


# 수익
for col, color in [('매출액', '#9ecae1'), ('영업이익', '#3182bd'), ('당기순이익', '#08519c')]:
    fig.add_bar(x=x, y=fin[col] / EOK, name=col, marker_color=color, row=1, col=1)
for col in ['ROE(연환산,%)', 'ROA(연환산,%)', '영업이익률(%)']:
    fig.add_scatter(x=x, y=fin[col], name=col, mode='lines+markers', row=1, col=2)


fig.add_bar(x=x, y=fin['FFO(근사)'] / EOK, name='FFO(억원)', marker_color='#31a354', row=2, col=1)
fig.add_bar(x=x, y=fin['배당금지급'] / EOK, name='배당금(억원)', marker_color='#a1d99b', row=2, col=1)
fig.add_scatter(x=x, y=fin['FFO 배당성향(%)'], name='FFO 배당성향(%)', mode='lines+markers',
                line=dict(color='#006d2c', dash='dot'), row=2, col=1, secondary_y=True)


# 위험
fig.add_bar(x=x, y=fin['부채비율(%)'], name='부채비율(%)', marker_color='#fc9272', row=3, col=1)
fig.add_scatter(x=x, y=fin['차입금/총자산(%)'], name='차입금/총자산(%)', mode='lines+markers',
                line=dict(color='#cb181d'), row=3, col=1, secondary_y=True)
fig.add_scatter(x=x, y=fin['이자보상배율(배)'], name='이자보상배율', mode='lines+markers',
                line=dict(color='#de2d26'), row=3, col=2)
fig.add_hline(y=1, line_dash='dash', line_color='gray', row=3, col=2)  # 1배 미만이면 이자 부담 > 영업이익


# 주가
if px is not None:
    fig.add_scatter(x=cum_ret.index, y=cum_ret * 100, name='누적수익률', line=dict(color='#08519c'), row=2, col=2)
    fig.add_scatter(x=drawdown.index, y=drawdown * 100, name='낙폭', fill='tozeroy',
                    line=dict(color='#cb181d'), row=4, col=1)
    fig.add_scatter(x=roll_vol.index, y=roll_vol, name='60일 변동성', line=dict(color='#fb6a4a'), row=4, col=2)


# 상단 요약 KPI
last = fin.iloc[-1]
def fmt(value, digits=1):
    return f'{value:.{digits}f}' if pd.notna(value) else '자료 없음'
kpi = (f"최근({last['기간']}) ROE {fmt(last['ROE(연환산,%)'])}% · 부채비율 {fmt(last['부채비율(%)'], 0)}% · "
       f"차입금/총자산 {fmt(last['차입금/총자산(%)'])}% · 이자보상 {fmt(last['이자보상배율(배)'], 2)}배")
if px is not None:
    kpi += (f"<br>주가 {YEARS}년 수익률 {fmt(kpi_px['기간 수익률(주가)'])}% · "
            f"변동성 {fmt(kpi_px['연환산 변동성'])}% · MDD {fmt(kpi_px['최대낙폭(MDD)'])}% (배당 제외)")

fig.update_layout(
    title=dict(text=f'<b>{corp_name} 위험·수익 대시보드</b><br><sup>{kpi}</sup>', x=0.5),
    height=1400, barmode='group', template='plotly_white',
    legend=dict(orientation='h', y=-0.04),
)
fig.update_xaxes(type='category', row=1)
fig.update_xaxes(type='category', row=2, col=1)
fig.update_xaxes(type='category', row=3)
fig.show()




# ---------------------------------------------------------------
# 6. 저장 & 다운로드
# ---------------------------------------------------------------
fname = f'reit_{STOCK_CODE}'
fin.to_csv(f'{fname}_metrics.csv', index=False, encoding='utf-8-sig')
fig.write_html(f'{fname}_dashboard.html', include_plotlyjs='cdn')
files.download(f'{fname}_metrics.csv')
files.download(f'{fname}_dashboard.html')


# 웹 포스팅에 불러올 공개 분석 결과. 인증키는 포함하지 않습니다.
with open(f'{fname}_data.json', 'w', encoding='utf-8') as handle:
    json.dump(data, handle, ensure_ascii=False, allow_nan=False, indent=2)
files.download(f'{fname}_data.json')
