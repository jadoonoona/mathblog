import assert from 'node:assert/strict';
import test from 'node:test';
import {defaults,portfolio,optimize,curve,portfolioCsv,chartGeometry,type PortfolioInputs} from '../src/lib/property-portfolio.ts';
const near=(a:number,b:number,t=1e-8)=>assert.ok(Math.abs(a-b)<=t,`${a} != ${b}`);
test('endpoints, covariance, zero correlation and a perfect hedge follow two-asset mathematics',()=>{
    near(portfolio(defaults,1).volatility,14); near(portfolio(defaults,0).expectedReturn,8.5);
    const p=portfolio({...defaults,correlation:0},0.5);
    near(p.volatility,Math.sqrt(14**2+20**2)/2); near(p.sharpe!,(8-3.25)/p.volatility);
    near(portfolio({...defaults,correlation:1},0.5).volatility,17);
    const hedge=portfolio({...defaults,volatilityA:20,volatilityB:20,correlation:-1},0.5);
    near(hedge.volatility,0);assert.equal(hedge.sharpe,null);
    assert.equal(optimize({...defaults,correlation:-1},'sharpe').reason,'singular');
});
test('analytic optima dominate dense feasible allocations including negative excess returns',()=>{
    let state=73;
    const random=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/2**32};
    for(let j=0;j<100;j++) {
        const input:PortfolioInputs={returnA:random()*30-15,returnB:random()*30-15,
            volatilityA:2+random()*30,volatilityB:2+random()*30,correlation:random()*1.98-0.99,riskFree:random()*10,riskBudget:5+random()*30};
        for(const objective of ['sharpe','variance'] as const) {
            const result=optimize(input,objective);
            const feasible=Array.from({length:1001},(_,i)=>portfolio(input,i/1000)).filter(p=>p.volatility<=input.riskBudget);
            if(!result.point){assert.equal(feasible.length,0);continue;}
            const best=result.point;
            assert.ok(best.volatility<=input.riskBudget+1e-8);
            for(const p of feasible) {
                if(objective==='sharpe')assert.ok(best.sharpe!>=p.sharpe!-1e-8);
                else assert.ok(best.volatility<=p.volatility+1e-8);
            }
        }
    }
});
test('risk constraint is active, infeasible budgets stay unavailable, degenerate identical assets are stable',()=>{
    assert.equal(optimize({...defaults,riskBudget:1},'sharpe').reason,'budget');
    const risky={...defaults,returnA:25,returnB:5,riskBudget:13.5};
    near(optimize(risky,'sharpe').point!.volatility,13.5);
    const identical={...defaults,returnA:8,returnB:8,volatilityA:10,volatilityB:10,correlation:1,riskBudget:10};
    near(optimize(identical,'sharpe').point!.volatility,10);
    near(optimize(identical,'variance').point!.volatility,10);
    const min=optimize(defaults,'variance').point!;
    near(optimize({...defaults,riskBudget:min.volatility},'sharpe').point!.volatility,min.volatility,1e-6);
});
test('a zero-risk hedge below the benchmark does not hide a valid finite maximum Sharpe',()=>{
    const input={...defaults,returnA:1,returnB:1,riskFree:3,correlation:-1,riskBudget:20};
    const best=optimize(input,'sharpe').point!;
    assert.ok(best);near(best.weightA,0);near(best.sharpe!,-0.1);
    const unequal={...defaults,volatilityA:5.7,volatilityB:31.1,correlation:-1,riskBudget:0};
    near(optimize(unequal,'variance').point!.volatility,0);
    const zeroExcess={...input,returnA:3,returnB:3};
    near(optimize(zeroExcess,'sharpe').point!.sharpe!,0);
    assert.equal(optimize({...zeroExcess,riskBudget:0},'sharpe').reason,'singular');
});
test('invalid assumptions never propagate NaN; exports and plot geometry use the same inputs',()=>{
    for(const input of [{...defaults,returnA:NaN},{...defaults,correlation:1.01},{...defaults,volatilityA:0},{...defaults,riskBudget:-1}])assert.throws(()=>portfolio(input,0.5));
    assert.throws(()=>portfolio(defaults,1.1));
    const csv=portfolioCsv(defaults,0.5,'sharpe');
    assert.equal(csv.split('\r\n').length,404);assert.ok(csv.includes('optimum,'));
    assert.equal(curve(defaults).length,401);
    const g=chartGeometry({...defaults,returnA:-5,returnB:-5});
    assert.ok(!g.path.includes('NaN'));near(g.y(-5),194);
    assert.equal(chartGeometry(defaults).path,chartGeometry(defaults).path);
});
