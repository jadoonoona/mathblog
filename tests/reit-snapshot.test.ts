import assert from 'node:assert/strict';
import test from 'node:test';
import { loadReitSnapshot } from '../src/lib/reit-snapshot.ts';

const data = {
    schemaVersion: 2, stockCode: '395400', corpCode: '01234567', company: 'Test fixture',
    fetchedAt: '2026-12-03T00:00:00Z', since: '2024-12-03', years: 2, warnings: [], market: null,
    records: [{기간: '2025.12', 접수번호: '20260301000001'}],
};
function mockFetch(responses: Response[], calls: string[] = []): typeof fetch {
    return (async (url: string | URL | Request, init?: RequestInit) => {
        calls.push(String(url));
        assert.equal(init?.method, undefined);
        assert.equal(init?.cache, 'no-cache');
        return responses.shift()!;
    }) as typeof fetch;
}
const index = (available: boolean, updateFailed = false) => Response.json({schemaVersion: 1, stocks: [{stockCode: '395400', available, updateFailed}]});

test('loads saved results from the GitHub Pages base path and exposes failed refresh', async () => {
    const calls: string[] = [];
    const result = await loadReitSnapshot('/mathblog/data/reits/', '395400', mockFetch([index(true, true), Response.json(data)], calls));
    assert.deepEqual(calls, ['/mathblog/data/reits/index.json', '/mathblog/data/reits/395400.json']);
    assert.deepEqual(result.data, data);
    assert.equal(result.updateFailed, true);
});

test('unavailable or unsupported stocks do not request a fabricated result', async () => {
    for (const available of [false, true]) {
        const calls: string[] = [];
        await assert.rejects(loadReitSnapshot('/data/reits/', available ? '005930' : '395400', mockFetch([index(available)], calls)), /아직 준비/);
        assert.equal(calls.length, 1);
    }
});

test('missing files and mismatched stock payloads fail explicitly', async () => {
    await assert.rejects(loadReitSnapshot('/data/reits/', '395400', mockFetch([new Response('', {status: 404})])), /목록/);
    await assert.rejects(loadReitSnapshot('/data/reits/', '395400', mockFetch([index(true), new Response('', {status: 404})])), /결과/);
    await assert.rejects(loadReitSnapshot('/data/reits/', '395400', mockFetch([index(true), Response.json({...data, stockCode: '005930'})])), /일치/);
    await assert.rejects(loadReitSnapshot('/data/reits/', '../bad', mockFetch([])), /6자리/);
});
