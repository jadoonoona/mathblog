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
