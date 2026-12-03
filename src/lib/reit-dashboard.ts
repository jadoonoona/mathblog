export interface ReitRecord {
    기간: string;
    출처: string;
    접수번호: string;
    '재무제표 기준': string;
    '회계기간 추정': boolean;
    [key: string]: string | number | boolean | null;
}
export interface ReitData {
    schemaVersion: number;
    stockCode: string;
    corpCode: string;
    company: string;
    fetchedAt: string;
    since: string;
    years: number;
    records: ReitRecord[];
    warnings: string[];
    market: null | {
        points: { date: string; close: number; cumulativeReturn: number; drawdown: number; rollingVolatility: number | null }[];
        kpi: Record<string, number | null>;
    };
}

export const metricColumns = ['기간', '회계기간(개월)', '출처', '재무제표 기준', '회계기간 추정',
    '총자산', '부채총계', '자본총계', '차입금(근사)', '매출액', '영업이익', '당기순이익',
    '금융비용', '감가상각비', 'FFO(근사)', '배당금지급', 'ROE(연환산,%)', 'ROA(연환산,%)',
    '영업이익률(%)', 'FFO 배당성향(%)', '부채비율(%)', '차입금/총자산(%)', '이자보상배율(배)', '차입금 계정', '접수번호'];

export function validStockCode(value: string): boolean { return /^\d{6}$/.test(value); }

export function customizeColab(source: string, code: string, corp: string): string {
    if (!validStockCode(code) || corp && !/^\d{8}$/.test(corp)) throw Error('종목코드 6자리와 선택 고유번호 8자리를 확인하세요.');
    return source.replace("STOCK_CODE = '395400'", `STOCK_CODE = '${code}'`).replace("CORP_CODE = ''", `CORP_CODE = '${corp}'`);
}

export function validateData(value: unknown, code: string): asserts value is ReitData {
    const data = value as ReitData;
    if (!data || data.schemaVersion !== 2 || data.stockCode !== code || !/^\d{8}$/.test(data.corpCode)
        || typeof data.company !== 'string' || !Array.isArray(data.records) || !data.records.length
        || !Array.isArray(data.warnings) || !data.warnings.every(x => typeof x === 'string')
        || !Number.isFinite(Date.parse(data.fetchedAt))) throw Error('분석 자료의 형식 또는 종목코드가 일치하지 않습니다.');
    for (const row of data.records) {
        if (!/^\d{4}\.\d{2}$/.test(row.기간) || !/^\d{14}$/.test(row.접수번호)) throw Error('결산기간 또는 공시번호가 올바르지 않습니다.');
        if (Object.values(row).some(x => typeof x === 'number' && !Number.isFinite(x))) throw Error('유효하지 않은 수치가 있습니다.');
    }
    if (data.market) {
        if (!Array.isArray(data.market.points) || !data.market.kpi) throw Error('주가 자료의 형식이 올바르지 않습니다.');
        for (const point of data.market.points) {
            if (!/^\d{4}-\d{2}-\d{2}$/.test(point.date) || ![point.close, point.cumulativeReturn, point.drawdown].every(x => typeof x === 'number' && Number.isFinite(x))
                || point.rollingVolatility !== null && !Number.isFinite(point.rollingVolatility)) throw Error('주가 자료에 유효하지 않은 값이 있습니다.');
        }
    }
}

export function metricsCsv(data: ReitData): string {
    const quote = (value: unknown) => {
        let text = value === null || value === undefined ? '' : String(value);
        if (typeof value === 'string' && /^[=+\-@\t\r]/.test(text)) text = "'" + text;
        return `"${text.replaceAll('"', '""')}"`;
    };
    return '\ufeff' + [metricColumns, ...data.records.map(row => metricColumns.map(key => row[key]))]
        .map(row => row.map(quote).join(',')).join('\r\n');
}

export function chartSpecs(data: ReitData) {
    const x = data.records.map(row => row.기간);
    const financialTrace = (name: string, factor = 1, bar = false, axis = 'y') => ({
        x, y: data.records.map(row => typeof row[name] === 'number' ? Number(row[name]) / factor : null),
        name, type: bar ? 'bar' : 'scatter', mode: 'lines+markers', yaxis: axis, connectgaps: false,
    });
    const marketTrace = (name: string, key: 'cumulativeReturn' | 'drawdown' | 'rollingVolatility') => ({
        x: data.market?.points.map(p => p.date) ?? [], y: data.market?.points.map(p => p[key]) ?? [],
        name, type: 'scatter', mode: 'lines', connectgaps: false, ...(key === 'drawdown' ? { fill: 'tozeroy' } : {}),
    });
    const dual = { yaxis2: { overlaying: 'y', side: 'right', title: { text: '%' }, showgrid: false } };
    return [
        { title: '[수익] 결산기별 실적 (억 원)', traces: ['매출액', '영업이익', '당기순이익'].map(n => financialTrace(n, 1e8, true)), layout: {} },
        { title: '[수익] ROE·ROA·영업이익률 (%)', traces: ['ROE(연환산,%)', 'ROA(연환산,%)', '영업이익률(%)'].map(n => financialTrace(n)), layout: {} },
        { title: '[수익] FFO 근사와 배당금 지급', traces: [financialTrace('FFO(근사)', 1e8, true), financialTrace('배당금지급', 1e8, true), financialTrace('FFO 배당성향(%)', 1, false, 'y2')], layout: { ...dual, yaxis: { title: { text: '억 원' } } } },
        { title: '[수익] 주가 누적수익률 (%)', traces: [marketTrace('누적수익률 (배당 제외)', 'cumulativeReturn')], market: true, layout: {} },
        { title: '[위험] 부채비율과 차입금/총자산', traces: [financialTrace('부채비율(%)', 1, true), financialTrace('차입금/총자산(%)', 1, false, 'y2')], layout: { ...dual, yaxis: { title: { text: '%' } } } },
        { title: '[위험] 이자보상배율 (배)', traces: [financialTrace('이자보상배율(배)')], layout: { shapes: [{ type: 'line', xref: 'paper', x0: 0, x1: 1, y0: 1, y1: 1, line: { color: '#777', dash: 'dash' } }] } },
        { title: '[위험] 주가 고점 대비 낙폭 (%)', traces: [marketTrace('고점 대비 낙폭', 'drawdown')], market: true, layout: {} },
        { title: '[위험] 60일 롤링 변동성 (연환산 %)', traces: [marketTrace('60거래일 표본 변동성', 'rollingVolatility')], market: true, layout: {} },
    ];
}
