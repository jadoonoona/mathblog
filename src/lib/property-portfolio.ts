/** Annual inputs in percent; long-only, fully invested, same-currency two-asset model. */
export interface PortfolioInputs {
    returnA: number; volatilityA: number; returnB: number; volatilityB: number;
    correlation: number; riskFree: number; riskBudget: number;
}
export interface PortfolioPoint { weightA: number; expectedReturn: number; volatility: number; sharpe: number | null }
export type Objective = 'sharpe' | 'variance';
export const inputLimits: Record<keyof PortfolioInputs, [number, number]> = {
    returnA: [-50, 50], volatilityA: [1, 60], returnB: [-50, 50], volatilityB: [1, 60],
    correlation: [-1, 1], riskFree: [-5, 20], riskBudget: [0, 60],
};
export const scenarios: {id: string; name: string; description: string; inputs: PortfolioInputs}[] = [
    {id:'base', name:'임대 수요 견조', description:'임대 수요는 지지되지만 자금 조달 비용은 부담인 상황을 가정합니다.',
        inputs:{returnA:7.5, volatilityA:14, returnB:8.5, volatilityB:20, correlation:0.35, riskFree:3.25, riskBudget:15}},
    {id:'rates', name:'금리·차환 충격', description:'기대수익 하락, 변동성 확대, 상관 상승이 동시에 일어나는 가상 스트레스입니다.',
        inputs:{returnA:2, volatilityA:20, returnB:0, volatilityB:28, correlation:0.8, riskFree:4.25, riskBudget:15}},
    {id:'recovery', name:'조달 여건 회복', description:'자금 조달 부담이 완화되고 물류 수익 기대가 회복되는 가상 상황입니다.',
        inputs:{returnA:9, volatilityA:14, returnB:12, volatilityB:19, correlation:0.25, riskFree:2.75, riskBudget:15}},
];
export const defaults: PortfolioInputs = {...scenarios[0].inputs};
export function validateInputs(input: PortfolioInputs) {
    for (const key of Object.keys(inputLimits) as (keyof PortfolioInputs)[]) {
        const value = input[key], [min,max] = inputLimits[key];
        if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max)
            throw Error(`${key}: ${min}~${max} 범위의 숫자를 입력하세요.`);
    }
}
function coefficients(input: PortfolioInputs) {
    const va=input.volatilityA**2, vb=input.volatilityB**2, cov=input.correlation*input.volatilityA*input.volatilityB;
    return {a:va+vb-2*cov, b:2*(cov-vb), c:vb};
}
function point(input: PortfolioInputs, weightA: number): PortfolioPoint {
    const w=weightA, v=1-w;
    // Nonnegative factorisation avoids cancellation for nearly perfect negative correlation.
    const variance=(w*input.volatilityA-v*input.volatilityB)**2
        +2*w*v*(1+input.correlation)*input.volatilityA*input.volatilityB;
    const volatility=Math.sqrt(Math.max(0,variance));
    const expectedReturn=w*input.returnA+v*input.returnB;
    return {weightA, expectedReturn, volatility, sharpe:volatility>1e-8 ? (expectedReturn-input.riskFree)/volatility : null};
}
export function portfolio(input: PortfolioInputs, weightA: number) {
    validateInputs(input);
    if (!Number.isFinite(weightA) || weightA<0 || weightA>1) throw Error('A 비중은 0~100%여야 합니다.');
    return point(input,weightA);
}
export function curve(input: PortfolioInputs): PortfolioPoint[] {
    validateInputs(input);
    return Array.from({length:401},(_,i)=>point(input,i/400));
}
export function optimize(input: PortfolioInputs, objective: Objective): {point: PortfolioPoint | null; reason: 'budget' | 'singular' | null} {
    validateInputs(input);
    if (!['sharpe','variance'].includes(objective)) throw Error('Unknown objective');
    const {a,b,c}=coefficients(input);
    const minW=a>1e-12 ? Math.min(1,Math.max(0,-b/(2*a))) : 0;
    const minimum=point(input,minW);
    if (minimum.volatility>input.riskBudget+1e-9) return {point:null,reason:'budget'};
    if (objective==='variance') return {point:minimum,reason:null};
    // Positive excess return at zero risk makes Sharpe unbounded nearby.
    // If excess return is nonpositive, defined boundary portfolios can still have a finite optimum.
    if (minimum.volatility<=1e-8 && (minimum.expectedReturn-input.riskFree>1e-8 || input.riskBudget<=1e-8))
        return {point:null,reason:'singular'};
    let low=0, high=1;
    if(a>1e-12) {
        const disc=Math.max(0,b*b-4*a*(c-input.riskBudget**2));
        low=Math.max(0,(-b-Math.sqrt(disc))/(2*a));
        high=Math.min(1,(-b+Math.sqrt(disc))/(2*a));
    }
    low=Math.min(1,Math.max(0,low)); high=Math.max(low,Math.min(1,high));
    const d=input.returnA-input.returnB, e=input.returnB-input.riskFree;
    const denominator=d*b-2*a*e;
    const candidates=[low,high,minW];
    if(Math.abs(denominator)>1e-12) {
        const stationary=(b*e-2*d*c)/denominator;
        if(stationary>=low && stationary<=high)candidates.push(stationary);
    }
    const feasible=candidates.filter(w=>w>=low-1e-10 && w<=high+1e-10).map(w=>point(input,w)).filter(p=>p.sharpe!==null);
    feasible.sort((x,y)=>(y.sharpe!-x.sharpe!) || x.volatility-y.volatility || x.weightA-y.weightA);
    return {point:feasible[0]??null,reason:feasible.length?null:'singular'};
}
export function portfolioCsv(input: PortfolioInputs, weight: number, objective: Objective): string {
    const best=optimize(input,objective).point;
    const lines=[['type','weightA_pct','weightB_pct','expectedReturn_pct','volatility_pct','sharpe',
        ...Object.keys(inputLimits).map(key=>key==='correlation'?key:key+'_pct'), 'objective','withinRiskBudget']];
    const row=(kind:string,p:PortfolioPoint)=>[kind,p.weightA*100,(1-p.weightA)*100,p.expectedReturn,p.volatility,p.sharpe??'',
        ...Object.keys(inputLimits).map(key=>input[key as keyof PortfolioInputs]),objective,p.volatility<=input.riskBudget+1e-9];
    const rows=[row('current',portfolio(input,weight)),...(best?[row('optimum',best)]:[]),...curve(input).map(p=>row('curve',p))];
    return '\ufeff'+[...lines,...rows].map(r=>r.join(',')).join('\r\n');
}
/** Stable chart axes depend on assumptions, never on the moving allocation marker. */
export function chartGeometry(input: PortfolioInputs) {
    const points=curve(input), stress=curve({...input,correlation:Math.max(0.85,input.correlation)});
    const maxX=Math.max(5,input.volatilityA,input.volatilityB,input.riskBudget)*1.13;
    const minY=Math.min(input.returnA,input.returnB)-2, maxY=Math.max(input.returnA,input.returnB)+2;
    const x=(v:number)=>76+v/maxX*638, y=(v:number)=>340-(v-minY)/(maxY-minY)*292;
    const path=(rows:PortfolioPoint[])=>rows.map((p,i)=>`${i?'L':'M'}${x(p.volatility).toFixed(3)},${y(p.expectedReturn).toFixed(3)}`).join(' ');
    return {points,stress,maxX,minY,maxY,x,y,path:path(points),stressPath:path(stress)};
}
