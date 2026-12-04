import {defaults,scenarios,portfolio,optimize,chartGeometry,portfolioCsv,type PortfolioInputs,type PortfolioPoint,type Objective} from '../lib/property-portfolio';

const root=document.querySelector<HTMLElement>('[data-property-portfolio]');
if(root) {
    const find=<T extends Element=HTMLElement>(selector:string)=>root.querySelector<T>(selector)!;
    const controls=[...root.querySelectorAll<HTMLInputElement>('[data-input]')];
    const weight=find<HTMLInputElement>('[data-weight]'), objective=find<HTMLSelectElement>('[data-objective]');
    const apply=find<HTMLButtonElement>('[data-apply]'), csv=find<HTMLButtonElement>('[data-csv]');
    const status=find('[data-status]');
    let last: {input:PortfolioInputs; weight:number; objective:Objective; best:PortfolioPoint|null}|null=null;
    const percent=(v:number,digits=2)=>v.toFixed(digits)+'%';
    const svgNS='http://www.w3.org/2000/svg';
    const attrs=(selector:string,values:Record<string,string|number>)=>{
        const element=find(selector);Object.entries(values).forEach(([key,value])=>element.setAttribute(key,String(value)));
    };
    function read():PortfolioInputs {
        const input={...defaults};
        for(const field of controls) {
            const key=field.dataset.input as keyof PortfolioInputs;
            if(field.value.trim()==='' || !field.validity.valid)throw Error(`${field.getAttribute('aria-label') || field.parentElement?.firstChild?.textContent || '입력값'}의 허용 범위와 입력 단위를 확인하세요.`);
            input[key]=field.valueAsNumber;
        }
        return input;
    }
    function row(target:HTMLElement,heading:string,point:PortfolioPoint|null,budget:number,includeWeight=true) {
        const tr=document.createElement('tr'), th=document.createElement('th');th.scope='row';th.textContent=heading;tr.append(th);
        const values=point ? [percent(point.expectedReturn),percent(point.volatility),point.sharpe===null?'정의 안 됨':point.sharpe.toFixed(3),point.volatility<=budget+1e-9?'충족':'초과'] : ['—','—','—','해 없음'];
        if(includeWeight)values.unshift(point?percent(point.weightA*100,1):'—');
        values.forEach(value=>{const td=document.createElement('td');td.textContent=value;tr.append(td);});target.append(tr);
    }
    function render() {
        try {
            const input=read(), w=Number(weight.value)/100, goal=objective.value as Objective;
            const selected=portfolio(input,w), solution=optimize(input,goal), best=solution.point;
            const maxSharpe=optimize(input,'sharpe').point;
            const minimum=optimize({...input,riskBudget:60},'variance').point!;
            last={input,weight:w,objective:goal,best};root!.dataset.invalid='false';
            find<HTMLElement>('.pp-figure').hidden=false;apply.disabled=!best;csv.disabled=false;
            find('[data-weight-output]').textContent=`${percent(w*100,1)} / ${percent((1-w)*100,1)}`;
            find('[data-correlation-output]').textContent=input.correlation.toFixed(2);
            find('[data-metric="return"]').textContent=percent(selected.expectedReturn);
            find('[data-metric="risk"]').textContent=percent(selected.volatility);
            find('[data-metric="sharpe"]').textContent=selected.sharpe?.toFixed(3)??'정의 안 됨';
            find('[data-metric="stress"]').textContent=percent(portfolio({...input,correlation:Math.max(0.85,input.correlation)},w).volatility);
            const goalName=goal==='sharpe'?'위험 한도 내 최대 샤프':'위험 한도 내 최소 변동성';
            find('[data-optimum-label]').textContent=goalName;
            find('[data-optimum-text]').textContent=best?`A ${percent(best.weightA*100,1)} / B ${percent((1-best.weightA)*100,1)}`:'선택 기준의 해 없음';
            find('[data-optimum-detail]').textContent=best
                ? `기대수익 ${percent(best.expectedReturn)} · 변동성 ${percent(best.volatility)} · 샤프 ${best.sharpe?.toFixed(3)??'정의 안 됨'}`
                : solution.reason==='budget'
                    ? `최소 가능한 변동성 ${percent(minimum.volatility)}가 위험 한도 ${percent(input.riskBudget)}를 넘습니다.`
                    : '변동성이 0인 조합이 포함되어 유한한 최대 샤프 비중을 제시할 수 없습니다. 최소 변동성 기준으로 확인하세요.';
            const messages=[selected.volatility>input.riskBudget+1e-9?'현재 비중은 위험 한도를 초과합니다.':'현재 비중은 위험 한도 안에 있습니다.'];
            if(Math.max(input.returnA,input.returnB)<=input.riskFree)messages.push('두 자산 모두 기대수익이 무위험수익률 이하입니다. 최적점이 있어도 양의 초과수익을 뜻하지 않습니다.');
            if(solution.reason==='budget')messages.push('이 가정에서는 위험 한도를 충족하는 조합이 없습니다.');
            if(solution.reason==='singular')messages.push('변동성 0 조합에서는 샤프 비율이 정의되지 않습니다.');
            const message=messages.join(' ');if(status.textContent!==message)status.textContent=message;
            const g=chartGeometry(input), grid=find<SVGGElement>('[data-grid]');grid.replaceChildren();
            const node=(tag:string,attributes:Record<string,string|number>,text?:string)=>{
                const el=document.createElementNS(svgNS,tag);Object.entries(attributes).forEach(([key,value])=>el.setAttribute(key,String(value)));
                if(text!==undefined)el.textContent=text;grid.append(el);
            };
            for(let i=0;i<=5;i++) {
                const xv=g.maxX*i/5, yv=g.minY+(g.maxY-g.minY)*i/5;
                node('line',{x1:g.x(xv),x2:g.x(xv),y1:48,y2:340});
                node('text',{x:g.x(xv),y:365,'text-anchor':'middle'},xv.toFixed(1));
                node('line',{x1:76,x2:714,y1:g.y(yv),y2:g.y(yv)});
                node('text',{x:64,y:g.y(yv)+5,'text-anchor':'end'},yv.toFixed(1));
            }
            attrs('[data-curve]',{d:g.path});attrs('[data-stress-curve]',{d:g.stressPath});
            attrs('[data-current]',{cx:g.x(selected.volatility),cy:g.y(selected.expectedReturn)});
            attrs('[data-minimum]',{cx:g.x(minimum.volatility),cy:g.y(minimum.expectedReturn)});
            attrs('[data-optimum]',{visibility:best?'visible':'hidden',...(best?{transform:`translate(${g.x(best.volatility)},${g.y(best.expectedReturn)})`}:{})});
            attrs('[data-budget-band]',{x:g.x(input.riskBudget),width:714-g.x(input.riskBudget)});
            attrs('[data-budget-line]',{x1:g.x(input.riskBudget),x2:g.x(input.riskBudget)});
            attrs('[data-budget-label]',{x:g.x(input.riskBudget)+6});
            const endpoints=[...root!.querySelectorAll<SVGTextElement>('[data-endpoints] text')];
            endpoints[0].setAttribute('x',String(g.x(input.volatilityA)+10));endpoints[0].setAttribute('y',String(g.y(input.returnA)-10));
            endpoints[1].setAttribute('x',String(g.x(input.volatilityB)+10));endpoints[1].setAttribute('y',String(g.y(input.returnB)-10));
            const table=find('[data-comparison]');table.replaceChildren();
            row(table,'현재',selected,input.riskBudget);row(table,'최대 샤프',maxSharpe,input.riskBudget);row(table,'최소 위험',minimum,input.riskBudget);
            const scenarioTable=find('[data-scenario-table]');scenarioTable.replaceChildren();
            scenarios.forEach(s=>row(scenarioTable,s.name,portfolio(s.inputs,w),input.riskBudget,false));
        } catch(error) {
            last=null;root!.dataset.invalid='true';apply.disabled=true;csv.disabled=true;
            status.textContent=error instanceof Error?error.message:'입력을 확인하세요.';
            root!.querySelectorAll('[data-metric]').forEach(el=>el.textContent='—');
            find('[data-optimum-text]').textContent='입력 확인 필요';find('[data-optimum-detail]').textContent='유효한 입력을 완료하면 다시 계산합니다.';
            find<HTMLElement>('.pp-figure').hidden=true;find('[data-comparison]').replaceChildren();find('[data-scenario-table]').replaceChildren();
        }
    }
    let frame=0;
    const schedule=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(render);};
    controls.forEach(field=>field.addEventListener('input',()=>{
        root!.querySelectorAll('[data-preset]').forEach(button=>button.setAttribute('aria-pressed','false'));
        find('[data-scenario-description]').textContent='사용자 가정 · 아래 입력으로 계산합니다.';schedule();
    }));
    weight.addEventListener('input',schedule);objective.addEventListener('change',schedule);
    function preset(id:string) {
        const scenario=scenarios.find(s=>s.id===id)!;
        controls.forEach(field=>{const key=field.dataset.input as keyof PortfolioInputs;field.value=String(scenario.inputs[key]);});
        root!.querySelectorAll<HTMLElement>('[data-preset]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.preset===id)));
        find('[data-scenario-description]').textContent=scenario.description;render();
    }
    root.querySelectorAll<HTMLElement>('[data-preset]').forEach(button=>button.addEventListener('click',()=>preset(button.dataset.preset!)));
    apply.addEventListener('click',()=>{if(last?.best){weight.value=String(Math.round(last.best.weightA*1000)/10);render();}});
    find('[data-reset]').addEventListener('click',()=>{weight.value='50';objective.value='sharpe';preset('base');});
    csv.addEventListener('click',()=>{
        if(!last)return;
        const url=URL.createObjectURL(new Blob([portfolioCsv(last.input,last.weight,last.objective)],{type:'text/csv;charset=utf-8'}));
        const link=document.createElement('a');link.href=url;link.download='property-portfolio-assumptions-and-curve.csv';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
        status.textContent='현재 입력과 결과를 CSV로 저장했습니다.';
    });
    // Keep all labels, chart coordinates and downloadable values on the same calculation path.
    render();
}
