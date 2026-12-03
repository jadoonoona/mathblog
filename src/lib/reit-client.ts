import { loadReitSnapshot } from './reit-snapshot';
import notebookSource from '../../public/notebooks/reit-risk-return.ipynb?raw';
import pythonSource from '../../public/notebooks/reit-risk-return.py?raw';
import { chartSpecs, customizeColab, metricColumns, metricsCsv, validateData, validStockCode, type ReitData } from './reit-dashboard';

type PlotlyApi = { newPlot: (el: HTMLElement | string, traces: unknown[], layout: object, config: object) => Promise<unknown>; purge: (el: HTMLElement) => void };
const status = document.querySelector<HTMLElement>('#reit-status')!;
const results = document.querySelector<HTMLElement>('#reit-results')!;
let current: ReitData | null = null;
let plotting: Promise<PlotlyApi> | null = null;
const text = (v: unknown) => v === null || v === undefined ? '자료 없음' : typeof v === 'number' ? v.toLocaleString('ko-KR', { maximumFractionDigits: 2 }) : String(v);
const money = new Set(['총자산','부채총계','자본총계','차입금(근사)','매출액','영업이익','당기순이익','금융비용','감가상각비','FFO(근사)','배당금지급']);
const layout = (extra: object) => ({ autosize:true, height:360, margin:{t:20,r:60,b:90,l:70}, barmode:'group', legend:{orientation:'h',y:-0.25}, ...extra });

function plotly(): Promise<PlotlyApi> {
    if (!plotting) plotting = new Promise((resolve,reject) => {
        const script = document.createElement('script'); script.src='https://cdn.plot.ly/plotly-4.1.1.min.js';
        script.onload=()=>resolve((window as unknown as {Plotly:PlotlyApi}).Plotly);
        script.onerror=()=>{script.remove(); plotting=null; reject(Error('차트를 불러오지 못했습니다. 표와 CSV는 이용할 수 있습니다.'));};
        document.head.append(script);
    });
    return plotting;
}

async function show(data: ReitData) {
    current=data;
    document.querySelector('#reit-result-title')!.textContent=`${data.company} (${data.stockCode}) 위험·수익`;
    document.querySelector('#reit-meta')!.textContent=`고유번호 ${data.corpCode} · ${data.since} 이후 · 수집 ${new Date(data.fetchedAt).toLocaleString('ko-KR')} · 금액 억 원`;
    const last=data.records.at(-1)!;
    const summary: [string,unknown][]=[['최근 결산기',last.기간],['ROE (연환산 %)',last['ROE(연환산,%)']],['부채비율 (%)',last['부채비율(%)']],['차입금/총자산 (%)',last['차입금/총자산(%)']],['이자보상 (배)',last['이자보상배율(배)']]];
    if(data.market) summary.push(...Object.entries(data.market.kpi).map(([k,v])=>[k+' (%)',v] as [string,unknown]));
    const kpis=document.querySelector('#reit-kpis')!; kpis.replaceChildren();
    summary.forEach(([label,value])=>{const div=document.createElement('div'),span=document.createElement('span'),strong=document.createElement('strong');span.textContent=label;strong.textContent=text(value);div.append(span,strong);kpis.append(div);});
    const warnings=document.querySelector('#reit-warnings')!; warnings.replaceChildren();
    data.warnings.forEach(w=>{const li=document.createElement('li');li.textContent=w;warnings.append(li);});
    const table=document.querySelector('#reit-table')!; table.replaceChildren();
    const columns=metricColumns.filter(k=>k!=='접수번호');
    const head=document.createElement('thead'),heading=document.createElement('tr');
    [...columns,'공시 원문'].forEach(k=>{const th=document.createElement('th');th.scope='col';th.textContent=k;heading.append(th);});head.append(heading);table.append(head);
    const body=document.createElement('tbody');
    data.records.forEach(row=>{const tr=document.createElement('tr');columns.forEach(k=>{const td=document.createElement('td'),v=row[k];td.textContent=k==='회계기간 추정'?(v?'추정':'XBRL 확인'):text(money.has(k)&&typeof v==='number'?v/1e8:v);tr.append(td);});
        const td=document.createElement('td'),a=document.createElement('a');a.href=`https://dart.fss.or.kr/dsaf001/main.do?rcpNo=${row.접수번호}`;a.textContent='사업보고서';a.target='_blank';a.rel='noopener noreferrer';td.append(a);tr.append(td);body.append(tr);});table.append(body);
    results.hidden=false;
    for(let i=0;i<8;i++)document.querySelector(`#reit-chart-${i}`)!.textContent='차트 준비 중…';
    try { const p=await plotly(); await Promise.all(chartSpecs(data).map((spec,i)=>{
        const el=document.querySelector<HTMLElement>(`#reit-chart-${i}`)!;p.purge(el);el.replaceChildren();
        if(spec.market&&!data.market){el.textContent='주가 자료 없음';return;}
        return p.newPlot(el,spec.traces,layout(!spec.market?{xaxis:{type:'category'},...spec.layout}:spec.layout),{responsive:true,displaylogo:false});
    }));}catch(error){status.textContent=error instanceof Error?error.message:'차트를 표시하지 못했습니다.';}
}

function inputs() {
    const code=(document.querySelector('#stock-code') as HTMLSelectElement).value;
    if(!validStockCode(code))throw Error('종목코드 6자리를 확인하세요.');
    return {code,corp:''};
}
function save(content: string,name: string,mime: string) {
    const url=URL.createObjectURL(new Blob([content],{type:mime})),a=document.createElement('a');
    a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
const dataBase = document.querySelector<HTMLElement>('#reit-app')!.dataset.base!;
const form = document.querySelector<HTMLFormElement>('#reit-form')!;
let busy = false;
async function loadSnapshot() {
    if (busy) return;
    busy = true;
    const controls = [...form.querySelectorAll<HTMLSelectElement | HTMLButtonElement>('select, button')];
    try {
        const {code} = inputs();
        controls.forEach(control => control.disabled = true);
        document.querySelector<HTMLInputElement>('#reit-upload')!.disabled = true;
        form.setAttribute('aria-busy', 'true');
        results.hidden = true; current = null;
        status.textContent = '저장된 분석 결과를 불러오는 중입니다…';
        const {data, updateFailed} = await loadReitSnapshot(dataBase, code);
        status.textContent = updateFailed
            ? '최근 자동 갱신에 실패해 이전 분석 결과를 표시합니다. 자료 수집 시각을 확인하세요.'
            : '저장된 분석 결과입니다. 자료 수집 시각을 확인하세요.';
        await show(data);
    } catch (error) {
        status.textContent = error instanceof Error && error.name !== 'TimeoutError' && error.name !== 'TypeError'
            ? error.message : '분석 자료를 불러오지 못했습니다. 인터넷 연결을 확인하고 다시 시도하세요.';
    } finally {
        busy = false; controls.forEach(control => control.disabled = false);
        document.querySelector<HTMLInputElement>('#reit-upload')!.disabled = false;
        form.removeAttribute('aria-busy');
    }
}
form.addEventListener('submit', event => { event.preventDefault(); void loadSnapshot(); });
document.querySelector('#download-notebook')!.addEventListener('click',()=>{
    try {
        const {code,corp}=inputs();const notebook=JSON.parse(notebookSource);
        notebook.cells=notebook.cells.map((cell: {cell_type:string;source:string[]})=>cell.cell_type==='code'?{...cell,source:customizeColab(cell.source.join(''),code,corp).split(/(?<=\n)/)}:cell);
        save(JSON.stringify(notebook,null,2),`reit_${code}.ipynb`,'application/x-ipynb+json');
        status.textContent='노트북을 내려받았습니다. Colab에 업로드하고 DART_API_KEY를 보안 비밀에 등록한 뒤 모든 셀을 실행하세요.';
    }catch(error){status.textContent=error instanceof Error?error.message:'노트북을 만들지 못했습니다.';}
});
document.querySelector('#download-python')!.addEventListener('click',()=>{
    try{const {code,corp}=inputs();save(customizeColab(pythonSource,code,corp),`reit_${code}.py`,'text/x-python;charset=utf-8');status.textContent='Colab에서 실행할 Python 코드를 내려받았습니다.';}
    catch(error){status.textContent=error instanceof Error?error.message:'코드를 만들지 못했습니다.';}
});
function preview(){
    document.querySelector('#reit-input-preview')!.textContent=`STOCK_CODE = '${inputs().code}'`;
}
document.querySelector('#stock-code')!.addEventListener('change',()=>{preview(); void loadSnapshot();});
preview();
void loadSnapshot();
document.querySelector<HTMLInputElement>('#reit-upload')!.addEventListener('change',async event=>{
    const file=(event.currentTarget as HTMLInputElement).files?.[0];if(!file)return;
    results.hidden=true;current=null;
    try{
        if(file.size>10*1024*1024)throw Error('10MB 이하의 결과 JSON을 선택하세요.');
        const {code}=inputs(),data=JSON.parse(await file.text());validateData(data,code);
        status.textContent='결과를 불러왔습니다. 파일은 서버에 전송되지 않았습니다.';await show(data);
    }catch(error){status.textContent=error instanceof Error?error.message:'결과 파일을 읽지 못했습니다.';}
});

function download(content: string,suffix: string,mime: string){if(!current)return;const url=URL.createObjectURL(new Blob([content],{type:mime})),a=document.createElement('a');a.href=url;a.download=`reit_${current.stockCode}_${suffix}`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
document.querySelector('#reit-csv')!.addEventListener('click',()=>{if(current)download(metricsCsv(current),'metrics.csv','text/csv;charset=utf-8');});
document.querySelector('#reit-json')!.addEventListener('click',()=>{if(current)download(JSON.stringify(current,null,2),'data.json','application/json');});
document.querySelector('#reit-html')!.addEventListener('click',()=>{
    if(!current)return;
    const specs=chartSpecs(current).map(s=>({traces:s.traces,layout:{...layout(!s.market?{xaxis:{type:'category'},...s.layout}:s.layout),title:{text:s.title}}}));
    const safe=JSON.stringify(specs).replaceAll('<','\\u003c'),title=current.stockCode+' 리츠 위험·수익 대시보드';
    const html=`<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${title}</title><style>body{font:16px sans-serif;margin:2rem}main{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1rem}@media(max-width:800px){main{grid-template-columns:1fr}}</style><h1>${title}</h1><p>금액 억 원 · 주가 수익률 배당 제외 · FFO·차입금 근사값 · 차트에는 인터넷 연결이 필요합니다.</p><main>${specs.map((_,i)=>`<div id="chart-${i}"></div>`).join('')}</main><script src="https://cdn.plot.ly/plotly-4.1.1.min.js"></script><script>const charts=${safe};charts.forEach((c,i)=>Plotly.newPlot('chart-'+i,c.traces,c.layout,{responsive:true,displaylogo:false}));</script></html>`;
    download(html,'dashboard.html','text/html;charset=utf-8');
});
