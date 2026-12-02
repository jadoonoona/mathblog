"""Rebuild the assignment SVGs from the retained FRED CSV download (stdlib only)."""
import csv
import io
import math
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'public/research/korea-us-housing'
OUT.mkdir(parents=True, exist_ok=True)
archive = zipfile.ZipFile(Path(__file__).parent / 'fred-download.zip')

def chart(filename, keys, title, unit, output, growth=False):
    rows = list(csv.DictReader(io.StringIO(archive.read(filename).decode())))
    series = []
    for key in keys:
        points = []
        for i, row in enumerate(rows):
            date = row['observation_date']
            if date < '2015-01-01' or not row[key] or row[key] == '.':
                continue
            val = float(row[key])
            if growth:
                if i < 4 or rows[i-4][key] in ('', '.'):
                    continue
                val = (val / float(rows[i-4][key]) - 1) * 100
            points.append((int(date[:4]) + (int(date[5:7])-1)/12, val))
        series.append(points)
    values = [v for points in series for _, v in points]
    low, high = math.floor(min(values)), math.ceil(max(values))
    if low >= 0: low = 0
    if high == low: high += 1
    xmin, xmax = 2015, 2027
    x = lambda t: 85 + (t-xmin)/(xmax-xmin)*850
    y = lambda v: 380 - (v-low)/(high-low)*260
    svg = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 490" role="img" aria-labelledby="title desc"><title id="title">{title}</title><desc id="desc">Korea and United States, 2015 onwards. Source FRED. {unit}.</desc><rect width="1000" height="490" fill="white"/><g font-family="Arial,sans-serif" fill="#17273c"><text x="85" y="40" font-size="23">{title}</text><text x="85" y="76" font-size="16">{unit} · Retrieved 2026-12-02</text>']
    for i in range(6):
        val = low + (high-low)*i/5
        svg.append(f'<path d="M85 {y(val):.2f} H935" stroke="#e1e6ed"/><text x="72" y="{y(val)+5:.2f}" text-anchor="end" font-size="15">{val:.1f}</text>')
    for year in range(2015,2028,2):
        svg.append(f'<text x="{x(year):.2f}" y="410" text-anchor="middle" font-size="15">{year}</text>')
    for j,(points,color,label) in enumerate(zip(series,['#1769aa','#b5482c'],['Korea','United States'])):
        coords=' '.join(f'{x(t):.2f},{y(v):.2f}' for t,v in points)
        svg.append(f'<polyline points="{coords}" fill="none" stroke="{color}" stroke-width="3"/><text x="{85+j*430}" y="445" fill="{color}" font-size="17">{label} · latest plotted value {points[-1][1]:.2f}</text>')
    svg.append('<text x="85" y="475" font-size="13">Source: FRED; BIS / OECD / IMF / BEA. Series and observation dates in accompanying article.</text></g></svg>')
    (OUT/output).write_text(''.join(svg))

chart('quarterly,_end_of_quarter.csv',['QKRPAM770A','QUSPAM770A'],'Private non-financial credit to GDP','Percent of GDP · quarterly · not seasonally adjusted','credit.svg')
chart('monthly.csv',['IRSTCI01KRM156N','FEDFUNDS'],'Overnight market interest rates','Percent · monthly · NOT policy target rates','rates.svg')
chart('quarterly.csv',['NGDPRSAXDCKRQ','GDPC1'],'Real GDP growth, same year-on-year basis','Percent change from same quarter a year earlier · seasonally adjusted levels','growth.svg',True)
