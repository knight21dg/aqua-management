/** Pond visits: which days a plan asks for, and what became of each. The phone has the same rules in visits.dart. */
import { byText, Dataset } from './dataset';
import type { VisitDone, VisitPlan } from './types';

const DAY_MS = 86_400_000;

/** Every day a plan asks for, first to last. */
export function visitDates(plan: Pick<VisitPlan, 'startDate' | 'days' | 'every'>): string[] {
  const start = Date.parse(`${plan.startDate}T00:00:00Z`);
  const dates: string[] = [];
  for (let day = 0; day < plan.days; day += plan.every) {
    dates.push(new Date(start + day * DAY_MS).toISOString().slice(0, 10));
  }
  return dates;
}

export interface VisitDay {
  date: string;
  state: 'done' | 'today' | 'missed' | 'planned';
  done?: VisitDone;
}

/** The days of a plan. Once it is closed, the days that were still ahead are left out. */
export function visitDays(plan: VisitPlan, today: string): VisitDay[] {
  return visitDates(plan).flatMap((date): VisitDay[] => {
    const done = plan.done.find((d) => d.date === date);
    if (done) return [{ date, state: 'done', done }];
    if (plan.closedOn && date >= plan.closedOn) return [];
    return [{ date, state: date < today ? 'missed' : date === today && plan.status === 'open' ? 'today' : 'planned' }];
  });
}

/** All its days are over, so someone must say whether the problem is solved. */
export const visitsOver = (plan: VisitPlan, today: string) =>
  plan.status === 'open' && visitDays(plan, today).every((d) => d.state === 'done' || d.state === 'missed');

/** Plans to visit on this day that nobody has done yet: one person's, or everyone's. */
export const visitsToday = (data: Dataset, today: string, personId?: string) =>
  data.visits.filter(
    (p) => p.status === 'open' && (!personId || p.personId === personId) && visitDays(p, today).some((d) => d.state === 'today'),
  );

/** Open plans first, then the latest start. */
export const byOpenThenNewest = (a: VisitPlan, b: VisitPlan) =>
  Number(b.status === 'open') - Number(a.status === 'open') || byText(b.startDate, a.startDate) || byText(b.id, a.id);
