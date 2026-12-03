"""Create the server-free Colab notebook from the tested analysis and supplied plots."""
import ast
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
core = (ROOT / 'scripts/reit_analysis.py').read_text().split("if __name__ == '__main__':")[0]
# The plotting section is retained from the user's supplied Colab program.
plots = (ROOT / 'scripts/reit_plotting.py').read_text()
setup = '''# 상장 리츠 위험·수익 분석 — 사용자 입력
import os, json
import numpy as np
import pandas as pd
import plotly.graph_objects as go
from plotly.subplots import make_subplots
from google.colab import userdata, files

STOCK_CODE = '395400'
CORP_CODE = ''
YEARS = 2
'''
run = '''# 3. 재무 수집과 4. 주가 분석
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
'''
source = setup + '\n' + core + '\n' + run + '\n' + plots
ast.parse(source)
cells = [
    {'cell_type':'markdown','metadata':{},'source':['# 상장 리츠 위험·수익 분석\n','종목코드를 입력하고 모든 셀을 순서대로 실행하세요. Colab 보안 비밀 `DART_API_KEY`에 개인 인증키를 등록합니다. 키를 코드나 출력에 붙여넣지 마세요. 최근 2년, 결산기별 재무·주가 8개 차트, CSV·HTML·JSON을 생성합니다. FFO·차입금은 근사값이며 주가 수익률은 배당 제외입니다.']},
    {'cell_type':'code','execution_count':None,'metadata':{},'outputs':[],'source':['%pip install -q finance-datareader plotly\n']},
    {'cell_type':'code','execution_count':None,'metadata':{},'outputs':[],'source':source.splitlines(keepends=True)},
]
notebook = {'cells':cells,'metadata':{'kernelspec':{'display_name':'Python 3','language':'python','name':'python3'},'language_info':{'name':'python'},'colab':{'name':'상장 리츠 위험 수익 분석.ipynb'}},'nbformat':4,'nbformat_minor':5}
path=ROOT/'public/notebooks'
path.mkdir(parents=True,exist_ok=True)
(path/'reit-risk-return.ipynb').write_text(json.dumps(notebook,ensure_ascii=False,indent=2)+'\n')
(path/'reit-risk-return.py').write_text('# Colab에서 실행하는 Python 코드입니다. 먼저 finance-datareader와 plotly를 설치하세요.\n'+source)
print('Colab notebook and Python download generated')
