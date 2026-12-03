import assert from 'node:assert/strict';
import test from 'node:test';
import { chartSpecs, customizeColab, metricsCsv, validStockCode, validateData, type ReitData } from '../src/lib/reit-dashboard.ts';

const data: ReitData = {
    schemaVersion:2, stockCode:'395400', corpCode:'01234567', company:'테스트 리츠',
    fetchedAt:'2026-12-03T12:00:00Z', since:'2024-12-03', years:2, warnings:[], market:null,
    records:[{기간:'2025.06',출처:'XBRL',접수번호:'20260301000001','재무제표 기준':'CFS','회계기간 추정':false,'매출액':100000000,'영업이익':null,'차입금 계정':'=unsafe'}],
};

test('stock codes preserve zeroes and reject malformed input',()=>{
    assert.ok(validStockCode('005930'));assert.ok(validStockCode('395400'));
    for(const code of ['5930','395400?key=x','abcdef','1234567'])assert.equal(validStockCode(code),false);
});
test('Colab customization preserves leading zeroes and rejects code injection',()=>{
    const source="STOCK_CODE = '395400'\nCORP_CODE = ''";
    assert.equal(customizeColab(source,'005930','00126380'),"STOCK_CODE = '005930'\nCORP_CODE = '00126380'");
    assert.throws(()=>customizeColab(source,"';print(1)",''));
    assert.throws(()=>customizeColab(source,'005930','123'));
});
test('dashboard exposes eight panels and keeps missing values distinct from zero',()=>{
    const specs=chartSpecs(data);assert.equal(specs.length,8);
    assert.equal(specs[0].traces[0].y[0],1);assert.equal(specs[0].traces[1].y[0],null);
    assert.equal(specs[3].traces[0].x.length,0);
});
test('CSV preserves won amounts and neutralizes spreadsheet formulas',()=>{
    const csv=metricsCsv(data);assert.ok(csv.startsWith('\ufeff'));assert.ok(csv.includes('100000000'));assert.ok(csv.includes("'=unsafe"));
});
test('response validation rejects mismatched stock code and unsafe receipt',()=>{
    assert.doesNotThrow(()=>validateData(data,'395400'));
    assert.throws(()=>validateData(data,'005930'));
    assert.throws(()=>validateData({...data,records:[{...data.records[0],접수번호:'javascript:alert(1)'}]},'395400'));
});
