export interface YieldRow { date: string; two: number; ten: number }

// FRED's combined DGS2/DGS10 CSV; retain only shared, finite observations.
export function parseYieldCsv(csv: string): YieldRow[] {
    const lines = csv.trim().replace(/^\uFEFF/, '').split(/\r?\n/);
    const header = lines.shift()!.split(',').map(cell => cell.trim().replace(/^"|"$/g, ''));
    const two = header.indexOf('DGS2'), ten = header.indexOf('DGS10');
    if (two < 0 || ten < 0) throw Error('CSV requires DGS2 and DGS10 columns.');
    const rows = new Map<string, YieldRow>();
    for (const line of lines) {
        const cells = line.split(',').map(cell => cell.trim().replace(/^"|"$/g, ''));
        const date = cells[0];
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date))) continue;
        if (!cells[two] || !cells[ten]) continue;
        const a = Number(cells[two]), b = Number(cells[ten]);
        if (Number.isFinite(a) && Number.isFinite(b)) rows.set(date, { date, two: a, ten: b });
    }
    return [...rows.values()].sort((a, b) => a.date.localeCompare(b.date));
}

export function analyzeYields(rows: YieldRow[], observations: number) {
    if (!Number.isInteger(observations) || observations < 1 || rows.length <= observations)
        throw Error(`Need at least ${observations + 1} shared observations.`);
    const last = rows.at(-1)!, first = rows.at(-1 - observations)!;
    const twoBp = (last.two - first.two) * 100;
    const tenBp = (last.ten - first.ten) * 100;
    const spreadBp = (last.ten - last.two) * 100;
    const slopeBp = tenBp - twoBp;
    const zero = (value: number) => Math.abs(value) < 1e-8;
    const slope = zero(slopeBp) ? 'unchanged' : slopeBp > 0 ? 'steepening' : 'flattening';
    let regime = 'twist';
    if (slope === 'unchanged') regime = 'parallel';
    else if (twoBp < 0 && tenBp < 0) regime = slope === 'steepening' ? 'bull-steepener' : 'bull-flattener';
    else if (twoBp > 0 && tenBp > 0) regime = slope === 'steepening' ? 'bear-steepener' : 'bear-flattener';
    else if (zero(twoBp) || zero(tenBp)) regime = 'one-end';
    return { first, last, twoBp, tenBp, spreadBp, slopeBp, slope, regime };
}
