import { validateData, validStockCode, type ReitData } from './reit-dashboard.ts';

/** Read only static, precomputed public files, including under a Pages base path. */
export async function loadReitSnapshot(base: string, code: string, fetcher: typeof fetch = fetch): Promise<{data: ReitData; updateFailed: boolean}> {
    if (!validStockCode(code)) throw Error('종목코드는 숫자 6자리로 입력하세요.');
    const indexResponse = await fetcher(base + 'index.json', {cache: 'no-cache', signal: AbortSignal.timeout(15000)});
    if (!indexResponse.ok) throw Error('분석 자료 목록을 불러오지 못했습니다. 잠시 후 다시 시도하세요.');
    const index = await indexResponse.json();
    const entry = index?.schemaVersion === 1 && Array.isArray(index.stocks)
        ? index.stocks.find((stock: {stockCode: string}) => stock?.stockCode === code) : null;
    if (entry?.available !== true) throw Error('이 종목의 분석 결과가 아직 준비되지 않았습니다. 자료가 갱신된 뒤 다시 확인하세요.');
    const response = await fetcher(base + code + '.json', {cache: 'no-cache', signal: AbortSignal.timeout(15000)});
    if (!response.ok) throw Error('분석 결과를 불러오지 못했습니다. 다시 시도하세요.');
    const data: unknown = await response.json();
    validateData(data, code);
    return {data, updateFailed: entry.updateFailed === true};
}
