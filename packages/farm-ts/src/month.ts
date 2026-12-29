/** What the ponds did in one calendar month. No money: everyone who sees a pond may read it. */
import { byText, Dataset, num } from './dataset';
import { weightOf } from './summary';
import type { Pond } from './types';

export interface MonthRow {
  pond: Pond;
  feedG: number;
  deaths: number;
  waterReadings: number;
  harvestedG: number;
  /** From the last sample of the month; null without one. */
  weightG: number | null;
}

export type MonthTotals = Omit<MonthRow, 'pond' | 'weightG'>;

/** "2026-12", moved by whole months. */
export function addMonths(month: string, by: number): string {
  const [year, m] = month.split('-').map(Number) as [number, number];
  return new Date(Date.UTC(year, m - 1 + by, 1)).toISOString().slice(0, 7);
}

/** Every pond with an entry in the month. Mirrors apps/mobile/lib/features/farm/domain/month.dart. */
export function monthReport(data: Dataset, month: string, farmId = ''): { rows: MonthRow[]; total: MonthTotals } {
  const rows = data.ponds
    .filter((p) => !farmId || p.farmId === farmId)
    .flatMap((pond) => {
      const entries = data
        .cropsOf(pond.id)
        .flatMap((c) => data.records(c.id))
        .filter((r) => r.localDate.startsWith(`${month}-`));
      if (!entries.length) return [];
      const of = (type: string) => entries.filter((r) => r.type === type);
      const sum = (type: string, field: string) => of(type).reduce((s, r) => s + num(r, field), 0);
      const sample = of('sampling').sort((a, b) => byText(`${a.localDate}${a.occurredAt}`, `${b.localDate}${b.occurredAt}`)).at(-1);
      return [
        {
          pond,
          feedG: sum('feed', 'quantityG'),
          deaths: sum('mortality', 'count'),
          waterReadings: of('water').length,
          harvestedG: sum('harvest', 'weightG'),
          weightG: sample ? weightOf(sample) : null,
        },
      ];
    });
  const add = (key: keyof MonthTotals) => rows.reduce((s, r) => s + r[key], 0);
  return { rows, total: { feedG: add('feedG'), deaths: add('deaths'), waterReadings: add('waterReadings'), harvestedG: add('harvestedG') } };
}
