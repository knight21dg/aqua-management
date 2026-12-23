import { Dataset, num } from './dataset';
import { addDays, Severity } from './water';

export interface DeathAlert {
  pondId: string;
  cropId: string;
  date: string;
  count: number;
  /** Share of the animals believed alive before that day, in percent. */
  percent: number;
  severity: Severity;
}

/** Percent of the pond lost per day. Starting values, to be confirmed by an aqua technician. */
export const DEATH_LIMITS = { warning: 0.5, critical: 1 } as const;
/** A count covers the days since the last one, but a long gap must not hide a sudden loss. */
const MOST_DAYS = 3;

/** Heavy losses recorded today or yesterday, one for each pond: the worse of the two days. */
export function deathAlerts(data: Dataset, today: string): DeathAlert[] {
  const since = addDays(today, -1);
  return data.ponds.flatMap((pond) => {
    const crop = data.activeCrop(pond.id);
    if (!crop?.plCount || !crop.stockingDate) return [];
    let alive = crop.plCount;
    let last = crop.stockingDate;
    let worst: (DeathAlert & { rate: number }) | null = null;
    const days = new Map<string, number>();
    for (const r of data.records(crop.id, 'mortality')) days.set(r.localDate, (days.get(r.localDate) ?? 0) + num(r, 'count'));
    // Records come oldest first, and so do their days.
    for (const [date, count] of days) {
      const gap = Math.round((Date.parse(date) - Date.parse(last)) / 86_400_000);
      const share = alive > 0 ? Math.min((count / alive) * 100, 100) : 100;
      const rate = share / Math.min(Math.max(gap, 1), MOST_DAYS);
      if (date >= since && date <= today && count > 0 && rate >= DEATH_LIMITS.warning && (!worst || rate > worst.rate)) {
        const severity = rate >= DEATH_LIMITS.critical ? 'critical' : 'warning';
        worst = { pondId: pond.id, cropId: crop.id, date, count, percent: Math.round(share * 100) / 100, severity, rate };
      }
      alive = Math.max(alive - count, 0);
      last = date;
    }
    if (!worst) return [];
    const { rate: _, ...alert } = worst as DeathAlert & { rate: number };
    return [alert];
  });
}
