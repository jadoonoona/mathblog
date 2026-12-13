export interface FredObservation {
  date: string;
  value: number;
}
export interface FredIndicator {
  id: string;
  label: string;
  country: string;
  group: string;
  metadata: {
    title: string;
    units: string;
    frequency: string;
    frequency_short: string;
    seasonal_adjustment: string;
    url: string;
    last_updated: string;
  };
  latest: FredObservation;
  observations: FredObservation[];
  yoy?: FredObservation[];
}

export function observationPeriod(date: string, frequency: string): string {
  if (frequency === "A") return date.slice(0, 4);
  if (frequency === "Q") return `${date.slice(0, 4)} Q${Math.floor((Number(date.slice(5, 7)) - 1) / 3) + 1}`;
  return frequency === "M" ? date.slice(0, 7) : date;
}

/** A disclosure threshold, not a claim about the publisher's release schedule. */
export function oldObservation(date: string, frequency: string, reference: string): boolean {
  const [year, month] = date.split('-').map(Number);
  const periodEnd = frequency === 'A' ? Date.UTC(year + 1, 0, 0) :
    frequency === 'Q' ? Date.UTC(year, Math.floor((month - 1) / 3) * 3 + 3, 0) :
    frequency === 'M' ? Date.UTC(year, month, 0) : Date.parse(date);
  return Date.parse(reference) - periodEnd > 365 * 86400000;
}

/** Plot timestamps at their actual positions and break across unpublished periods. */
export function fredPlot(rows: FredObservation[], frequency: string, width = 860) {
  if (!rows.length) return null;
  const dates = rows.map((r) => Date.parse(r.date));
  const xmin = dates[0], xmax = dates.at(-1)!;
  const values = rows.map((r) => r.value);
  const min = Math.min(...values), max = Math.max(...values);
  const pad = Math.max((max - min) * 0.08, Math.abs(max) * 0.005, 0.01);
  const ymin = min - pad, ymax = max + pad;
  const x = (date: number) => 85 + (date - xmin) / (xmax - xmin || 1) * (width - 120);
  const y = (value: number) => 260 - (value - ymin) / (ymax - ymin) * 220;
  const gapDays: Record<string, number> = { D: 10, W: 15, M: 45, Q: 110, A: 400 };
  const path = rows.map((r, i) => {
    const broken = !i || (dates[i] - dates[i - 1]) / 86400000 > (gapDays[frequency] ?? 400);
    return `${broken ? "M" : "L"}${x(dates[i]).toFixed(2)},${y(r.value).toFixed(2)}`;
  }).join(" ");
  return { path, xmin, xmax, ymin, ymax, x, y };
}
