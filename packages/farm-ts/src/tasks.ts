/**
 * The day's tasks follow from each pond's schedule and the entries made, so a task is done by saving the
 * real entry. A late task only means no record has been received. The phone works out the same
 * (apps/mobile/lib/features/farm/domain/tasks.dart).
 */
import { Dataset, REFUSED } from './dataset';
import type { Fact, Plan, Pond } from './types';

export type TaskState = 'due' | 'late' | 'done' | 'doneLate';

export interface DayTask {
  plan: Plan;
  pond: Pond;
  cropId: string;
  state: TaskState;
  /** The entry that completes the task. */
  record: Fact | null;
  /** Why a supervisor refused an earlier entry. */
  refused: string | null;
  delayReason: string | null;
}

const matches = (plan: Plan, r: Fact) =>
  plan.type === 'feed' || plan.type === 'check_tray'
    ? String(r.data.mealNo) === plan.slot
    : plan.type === 'water'
      ? r.data.session === plan.slot
      : true;

/** Today's tasks of every stocked pond, earliest first. `now` is in the viewer's time. */
export function dayTasks(data: Dataset, today: string, now: Date): DayTask[] {
  const tasks: DayTask[] = [];
  for (const pond of data.ponds) {
    const crop = data.activeCrop(pond.id);
    if (crop?.status !== 'stocked') continue;
    for (const plan of data.plans) {
      if (plan.pondId !== pond.id) continue;
      const [hour, minute] = plan.time.split(':').map(Number) as [number, number];
      const deadline = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hour, minute + plan.graceMinutes);
      const fits = (r: Fact) => r.type === plan.type && r.localDate === today && matches(plan, r);
      const record = data.records(crop.id).find(fits) ?? null;
      const refused = record ? undefined : data.refusedRecords.filter((r) => r.cropId === crop.id && fits(r)).at(-1);
      const delay = data
        .records(crop.id, 'delay')
        .filter((r) => r.localDate === today && r.data.planId === plan.id)
        .at(-1);
      const state: TaskState = record
        ? new Date(record.occurredAt) > deadline ? 'doneLate' : 'done'
        : now > deadline ? 'late' : 'due';
      tasks.push({
        plan,
        pond,
        cropId: crop.id,
        state,
        record,
        refused: refused?.reviewReason?.slice(REFUSED.length) ?? null,
        delayReason: (delay?.data.reason as string | undefined) ?? null,
      });
    }
  }
  const name = (t: DayTask) => t.pond.name;
  return tasks.sort((a, b) => a.plan.time.localeCompare(b.plan.time) || name(a).localeCompare(name(b)));
}

/** Entries that wait for a check by this person. Nobody checks their own. */
export const toCheck = (tasks: readonly DayTask[], me: string | null) =>
  tasks.filter((t) => t.plan.needsCheck && t.record && !t.record.verifiedAt && t.record.createdBy !== me);
