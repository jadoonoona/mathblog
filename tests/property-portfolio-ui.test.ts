import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {stripTypeScriptTypes} from 'node:module';
import {runInNewContext} from 'node:vm';
import * as model from '../src/lib/property-portfolio.ts';

// Execute the real controller against a small DOM fixture; no duplicate controller logic.
class Element {
    value=''; dataset:Record<string,string>={}; attrs:Record<string,string>={}; children:Element[]=[];
    listeners:Record<string,()=>void>={}; textContent=''; disabled=false; hidden=false;
    validity={valid:true}; parentElement={firstChild:{textContent:'Input'}};
    get valueAsNumber(){return this.value===''?NaN:Number(this.value)}
    setAttribute(k:string,v:string){this.attrs[k]=v}
    getAttribute(k:string){return this.attrs[k]??null}
    addEventListener(k:string,listener:()=>void){this.listeners[k]=listener}
    append(child:Element){this.children.push(child)}
    replaceChildren(){this.children=[]}
    click(){this.listeners.click?.()}
}
function setup() {
    const elements=new Map<string,Element>();
    const find=(selector:string)=>{if(!elements.has(selector))elements.set(selector,new Element());return elements.get(selector)!};
    const controls=Object.entries(model.defaults).map(([key,value])=>{
        const element=new Element();element.dataset.input=key;element.value=String(value);return element;
    });
    const presets=model.scenarios.map(s=>{const el=new Element();el.dataset.preset=s.id;return el});
    const metrics=['return','risk','sharpe','stress'].map(key=>find(`[data-metric="${key}"]`));
    const endpoints=[new Element(),new Element()];
    const root=Object.assign(new Element(),{
        querySelector:find,
        querySelectorAll:(selector:string)=>selector==='[data-input]'?controls:selector==='[data-preset]'?presets:selector==='[data-metric]'?metrics:selector==='[data-endpoints] text'?endpoints:[],
    });
    find('[data-weight]').value='50';find('[data-objective]').value='sharpe';
    const exports:Blob[]=[];
    const source=readFileSync('src/scripts/property-portfolio.ts','utf8').replace(/^import .*;\n/,'');
    runInNewContext(stripTypeScriptTypes(source),{
        ...model,
        document:{querySelector:()=>root,createElement:()=>new Element(),createElementNS:()=>new Element()},
        requestAnimationFrame:(callback:()=>void)=>{callback();return 1},cancelAnimationFrame:()=>{},
        Blob,URL:{createObjectURL:(blob:Blob)=>{exports.push(blob);return 'blob:test'},revokeObjectURL:()=>{}},setTimeout:()=>{},
    });
    function input(key:keyof model.PortfolioInputs,value:string) {
        const element=controls.find(el=>el.dataset.input===key)!;element.value=value;element.listeners.input();
    }
    return {root,find,input,presets,exports};
}
test('weight changes move the marker on a fixed curve; applying optimal weight rounds only the slider',()=>{
    const {find}=setup();
    assert.equal(find('[data-metric="return"]').textContent,'8.00%');
    assert.equal(find('[data-metric="risk"]').textContent,'14.07%');
    assert.equal(find('[data-comparison]').children.length,3);
    const curve=find('[data-curve]').attrs.d, x=find('[data-current]').attrs.cx;
    find('[data-weight]').value='90';find('[data-weight]').listeners.input();
    assert.equal(find('[data-curve]').attrs.d,curve);assert.notEqual(find('[data-current]').attrs.cx,x);
    find('[data-apply]').click();assert.equal(find('[data-weight]').value,'65.9');
    assert.equal(find('[data-weight-output]').textContent,'65.9% / 34.1%');
});
test('invalid input clears stale results; impossible risk budgets and singular Sharpe cannot be applied',()=>{
    const {root,find,input}=setup();
    input('returnA','');assert.equal(root.dataset.invalid,'true');assert.equal(find('[data-apply]').disabled,true);
    assert.equal(find('.pp-figure').hidden,true);assert.equal(find('[data-metric="return"]').textContent,'—');
    input('returnA','7.5');assert.equal(root.dataset.invalid,'false');assert.equal(find('.pp-figure').hidden,false);
    input('riskBudget','1');assert.equal(find('[data-apply]').disabled,true);
    assert.match(find('[data-optimum-detail]').textContent,/최소/);
    assert.equal(find('[data-optimum]').attrs.visibility,'hidden');
    input('riskBudget','60');input('correlation','-1');assert.equal(find('[data-apply]').disabled,true);
    find('[data-objective]').value='variance';find('[data-objective]').listeners.change();
    assert.equal(find('[data-apply]').disabled,false);
});
test('presets, scenario comparisons, reset and CSV use live validated inputs',async()=>{
    const {find,input,presets,exports}=setup();
    presets[1].click();assert.equal(find('[data-apply]').disabled,true);
    assert.equal(find('[data-scenario-table]').children.length,3);
    find('[data-reset]').click();assert.equal(find('[data-weight]').value,'50');assert.equal(find('[data-apply]').disabled,false);
    input('returnA','10');find('[data-csv]').click();assert.equal(exports.length,1);
    const csv=await exports[0].text();
    assert.ok(csv.includes('current,50,50,9.25,'));
    assert.ok(csv.includes('optimum,'));assert.equal(csv.split('\r\n').length,404);
    input('returnA','');find('[data-csv]').click();assert.equal(exports.length,1);
});
