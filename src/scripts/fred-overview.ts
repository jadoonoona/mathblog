import {fredPlot, observationPeriod, type FredIndicator} from '../lib/fred-indicators';

for (const root of document.querySelectorAll<HTMLElement>('.fred-overview')) {
  void initialise(root);
}

async function initialise(root: HTMLElement) {
  const ko = root.dataset.lang === 'ko';
  const target = root.querySelector<HTMLElement>('.fred-plot')!;
  const series = root.querySelector<HTMLSelectElement>('[name="fred-series"]');
  if (!series) return;
  const windowSelect = root.querySelector<HTMLSelectElement>('[name="fred-window"]')!;
  const transform = root.querySelector<HTMLSelectElement>('[name="fred-transform"]')!;
  const fmt = (v: number) => v.toLocaleString(ko ? 'ko-KR' : 'en-GB', {maximumFractionDigits:3});
  const escape = (s: string) => s.replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
  try {
    const response = await fetch(root.dataset.url!);
    if (!response.ok) throw new Error('unavailable');
    const bundle = await response.json();
    const indicators: Record<string, FredIndicator> = bundle.macroeconomic_data.indicators;
    function render() {
      const indicator = indicators[series!.value];
      const yoyOption = transform.querySelector<HTMLOptionElement>('[value="yoy"]')!;
      yoyOption.disabled = !indicator.yoy?.length;
      if (yoyOption.disabled) transform.value = 'level';
      const rows = transform.value === 'yoy' ? indicator.yoy! : indicator.observations;
      const last = rows.at(-1)!;
      const cutoff = Number(last.date.slice(0, 4)) - Number(windowSelect.value);
      const selected = windowSelect.value === 'all' ? rows : rows.filter(r => r.date >= `${cutoff}${last.date.slice(4)}`);
      const width = Math.max(360, Math.min(860, target.clientWidth));
      const right = width - 35;
      const plot = fredPlot(selected, indicator.metadata.frequency_short, width);
      if (!plot) {target.textContent = ko ? '표시할 관측값이 없습니다.' : 'No observations.'; return;}
      const title = ko ? indicator.label : indicator.metadata.title;
      const units = transform.value === 'yoy' ? (ko ? '전년 동기 대비 (%)' : 'Year-over-year (%)') : indicator.metadata.units;
      const tick = (value: number, y: number) => `<line x1="85" x2="${right}" y1="${y}" y2="${y}" stroke="currentColor" opacity=".12"/><text x="78" y="${y + 4}" text-anchor="end">${fmt(value)}</text>`;
      const ticks = [0,1,2,3,4].map(i => {const v = plot.ymin + (plot.ymax-plot.ymin)*i/4;return tick(v,plot.y(v));}).join('');
      target.innerHTML = `<p class="fred-plot-summary">${escape(units)} · ${escape(observationPeriod(last.date, indicator.metadata.frequency_short))}: <strong>${fmt(last.value)}</strong> · ${escape(indicator.metadata.seasonal_adjustment)}</p><svg viewBox="0 0 ${width} 310" role="img" aria-label="${escape(`${title}, ${units}`)}"><title>${escape(title)}</title><desc>${escape(`${selected[0].date} – ${last.date}. ${units}. FRED ${indicator.id}.`)}</desc>${ticks}<path d="${plot.path}" stroke="#568ed0" stroke-width="2.5" fill="none"/>${selected.map(row => `<circle cx="${plot.x(Date.parse(row.date))}" cy="${plot.y(row.value)}" r="3" fill="#568ed0" opacity=".4"><title>${escape(observationPeriod(row.date, indicator.metadata.frequency_short))}: ${fmt(row.value)}</title></circle>`).join('')}<text x="85" y="292">${escape(observationPeriod(selected[0].date, indicator.metadata.frequency_short))}</text><text x="${right}" y="292" text-anchor="end">${escape(observationPeriod(last.date, indicator.metadata.frequency_short))}</text></svg>`;
    }
    for (const control of [series,windowSelect,transform]) control.addEventListener('change',render);
    let lastWidth = 0;
    new ResizeObserver(() => {
      const width = Math.round(target.clientWidth);
      if (width !== lastWidth) {lastWidth = width; render();}
    }).observe(target);
    render();
  } catch {
    target.textContent = ko ? '차트를 불러오지 못했습니다. 아래 표 또는 원자료 다운로드를 이용해 주세요.' : 'Chart unavailable. The table and downloads remain available.';
  }
}
