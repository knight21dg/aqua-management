'use client';

/** Changes to the set-up itself: names, water limits and the daily schedule. The server checks each again. */
import { LOW_FEED_DAYS, Crop, Farm, limitsOf, PARAMETERS, Plan, Pond, Product, SQ_M_PER_ACRE } from '@aquaflow/farm';
import type { Key } from '../lib/i18n';
import { fact, newId, op, Op } from '../lib/ops';
import { useFarmData } from './data';
import { useNames } from './domain';
import { useContents, useProductChoices } from './medicine';
import { ActionButton, FieldSpec, Run, Values } from './forms';
import { useView } from './view';

function useRun() {
  const { send } = useFarmData();
  return (change: Op): Run => () => send(change);
}

export function EditFarm({ farm }: { farm: Farm }) {
  const { t } = useView();
  const { can } = useFarmData();
  const run = useRun();
  if (!can('farm.manage')) return null;
  return (
    <ActionButton
      label={t('editFarm')}
      title={`${t('editFarm')} · ${farm.name}`}
      fields={[
        { name: 'name', label: t('farmName'), kind: 'text', max: 100, value: farm.name },
        { name: 'place', label: t('place'), kind: 'text', max: 100, optional: true, value: farm.place ?? '' },
      ]}
      build={(v) => run(op('farm.update', { id: farm.id, ...v }))}
    />
  );
}

export function EditPond({ pond }: { pond: Pond }) {
  const { t } = useView();
  const { can } = useFarmData();
  const run = useRun();
  if (!can('farm.manage')) return null;
  const acres = String(Math.round((pond.areaM2 / SQ_M_PER_ACRE) * 100) / 100);
  return (
    <ActionButton
      label={t('editPond')}
      title={`${t('editPond')} · ${pond.name}`}
      note={t('editPondNote')}
      fields={[
        { name: 'name', label: t('pondName'), kind: 'text', max: 60, value: pond.name },
        { name: 'acres', label: t('areaAcres'), kind: 'number', scale: 100, min: 0.01, max: 200, value: acres },
      ]}
      build={({ name, acres: size }) => {
        // An unchanged size is not sent, so that rounding to acres never moves it.
        const changed = (size as number) !== Math.round(Number(acres) * 100);
        const areaM2 = Math.round((size as number) * SQ_M_PER_ACRE) / 100;
        return run(op('pond.update', { id: pond.id, name, ...(changed ? { areaM2 } : {}) }));
      }}
    />
  );
}

/** A product's name, and the amount at which each farm's store counts as low. */
export function EditProduct({ product }: { product: Product }) {
  const { t } = useView();
  const contents = useContents();
  const { can } = useFarmData();
  const run = useRun();
  if (!can('stock.manage')) return null;
  return (
    <ActionButton
      label={t('editProduct')}
      title={`${t('editProduct')} · ${product.name}`}
      fields={[
        { name: 'name', label: t('productName'), kind: 'text', max: 80, value: product.name },
        ...(product.type === 'feed' || product.type === 'diesel' ? [] : [contents.field(product.ingredients)]),
        {
          name: 'minQuantity',
          label: `${t('warnBelow')} (${t(`unit_${product.unit}` as Key)})`,
          hint: t(product.type === 'feed' ? 'warnBelowFeed' : 'warnBelowHint', { n: LOW_FEED_DAYS }),
          kind: 'number',
          scale: 1000,
          min: 0.001,
          max: 1_000_000,
          optional: true,
          value: product.minQuantity ? String(product.minQuantity / 1000) : undefined,
        },
      ]}
      warn={contents.warn}
      build={({ name, minQuantity, ingredients }) =>
        run(op('product.update', { id: product.id, name, minQuantity: minQuantity ?? null, ingredients: ingredients ?? null }))
      }
    />
  );
}

const HIGHEST: Record<string, number> = {
  doMgL: 30,
  ph: 14,
  tempC: 50,
  salinityPpt: 60,
  ammoniaMgL: 100,
  nitriteMgL: 100,
  alkalinityMgL: 1000,
  transparencyCm: 500,
};

/** The limits of one farm, in the order the form and the summary show them. */
export function useLimitRows() {
  const { t } = useView();
  return PARAMETERS.flatMap((p) => {
    const name = t(`p_${p.key}`);
    const row = (key: string, what: Key) => ({ key, label: `${name} · ${t(what)}`, highest: HIGHEST[p.key]! });
    return [
      ...(p.critical ? [row(p.critical, 'criticalBelow')] : []),
      ...(p.min ? [row(p.min, 'lowestSafe')] : []),
      ...(p.max ? [row(p.max, 'highestSafe')] : []),
      ...(p.key === 'ph' ? [row('phSwing', 'phSwing')] : []),
    ];
  });
}

const ORDERED = [
  ['doCritical', 'doMin'],
  ['phMin', 'phMax'],
  ['tempMin', 'tempMax'],
  ['salinityMin', 'salinityMax'],
  ['alkalinityMin', 'alkalinityMax'],
  ['transparencyMin', 'transparencyMax'],
] as const;

/** What the phone reminds at until a farm's settings are saved; the server keeps the same value. */
const DEFAULT_REMINDER = '18:00';

/** A farm's safe ranges and reminder time. An empty box raises no alert. */
export function EditLimits({ farm }: { farm: Farm }) {
  const { t } = useView();
  const { data, can } = useFarmData();
  const rows = useLimitRows();
  const run = useRun();
  if (!can('limits.manage')) return null;
  // The reminder belongs to the farm's set-up, not to its water limits; whoever may not change it sends it back as it is.
  const setUp = can('farm.manage');
  const saved = data.settings(farm.id);
  const kept = saved ? saved.reminderTime : DEFAULT_REMINDER;
  const limits = limitsOf(data, farm.id);
  const fields: FieldSpec[] = [
    ...(setUp ? [{ name: 'reminderTime', label: t('reminderTime'), kind: 'text', max: 5, optional: true, hint: t('timeHint'), value: saved?.reminderTime ?? '' } satisfies FieldSpec] : []),
    ...rows.map((r): FieldSpec => ({
      name: r.key,
      label: r.label,
      kind: 'number',
      scale: 1000,
      min: 0,
      max: r.highest,
      optional: true,
      unmarked: true,
      value: limits[r.key] === undefined ? '' : String(limits[r.key]),
    })),
  ];
  return (
    <ActionButton
      label={t('editLimits')}
      title={`${t('editLimits')} · ${farm.name}`}
      note={t('limitsNote')}
      primary
      fields={fields}
      build={({ reminderTime, ...typed }) => {
        if (reminderTime && !/^([01]\d|2[0-3]):[0-5]\d$/.test(reminderTime as string)) return { field: 'reminderTime', error: t('badTime') };
        const next = Object.fromEntries(Object.entries(typed).filter(([, v]) => v !== undefined).map(([k, v]) => [k, (v as number) / 1000]));
        const wrong = ORDERED.find(([low, high]) => next[low] !== undefined && next[high] !== undefined && next[low]! > next[high]!);
        if (wrong) return { field: wrong[0], error: t('lowAboveHigh') };
        return run(op('settings.save', { farmId: farm.id, limits: next, ...((setUp ? reminderTime : kept) ? { reminderTime: setUp ? reminderTime : kept } : {}) }));
      }}
    />
  );
}

const TASK_SLOTS: Record<string, string[]> = {
  feed: ['1', '2', '3', '4', '5', '6'],
  water: ['morning', 'evening'],
  check_tray: ['1', '2', '3', '4', '5', '6'],
  mortality: [''],
  sampling: [''],
};

export function useTaskName() {
  const { t } = useView();
  return (plan: Pick<Plan, 'type' | 'slot'>) => {
    const name = t(`tk_${plan.type}` as Key);
    if (!plan.slot) return name;
    return `${name} · ${/^\d$/.test(plan.slot) ? `${t('meal')} ${plan.slot}` : t(`ses_${plan.slot}` as Key)}`;
  };
}

/** One task asked for on one pond every day. */
export function AddTask({ pond }: { pond: Pond }) {
  const { t } = useView();
  const { data, can } = useFarmData();
  const names = useNames();
  const taskName = useTaskName();
  const run = useRun();
  if (!can('task.manage')) return null;
  // One list of every task, so that a meal or a time of day cannot be chosen for the wrong kind.
  const choices = Object.entries(TASK_SLOTS)
    .flatMap(([type, slots]) => slots.map((slot) => ({ type, slot })))
    .filter((c) => !data.plans.some((p) => p.pondId === pond.id && p.type === c.type && p.slot === c.slot));
  return (
    <ActionButton
      label={t('addTask')}
      title={`${t('addTask')} · ${names.pond(pond)}`}
      fields={[
        { name: 'task', label: t('task'), kind: 'select', options: choices.map((c) => [`${c.type}:${c.slot}`, taskName(c)]) },
        { name: 'time', label: t('dueBy'), kind: 'text', max: 5, hint: t('timeHint') },
        { name: 'graceMinutes', label: t('graceMinutes'), kind: 'number', scale: 1, min: 0, max: 720, value: '30' },
        {
          name: 'needsCheck',
          label: t('needsCheck'),
          kind: 'select',
          options: [
            ['no', t('no')],
            ['yes', t('yes')],
          ],
        },
      ]}
      build={(v) => {
        const time = String(v.time).padStart(5, '0');
        if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return { field: 'time', error: t('badTime') };
        const [type, slot] = String(v.task).split(':') as [string, string];
        return run(
          op('plan.save', { id: newId(), pondId: pond.id, type, slot, time, graceMinutes: v.graceMinutes, needsCheck: v.needsCheck === 'yes' }),
        );
      }}
    />
  );
}

export function RemoveTask({ plan }: { plan: Plan }) {
  const { t } = useView();
  const { can } = useFarmData();
  const taskName = useTaskName();
  const run = useRun();
  if (!can('task.manage')) return null;
  return (
    <ActionButton
      label={t('remove')}
      title={t('removeTask')}
      note={`${taskName(plan)} · ${plan.time}`}
      submit={t('remove')}
      build={() => run(op('plan.remove', { id: plan.id }))}
    />
  );
}

/** A medicine, mineral or probiotic put into a pond. It comes out of stock. */
export function AddDose({ crop, pondName }: { crop: Crop; pondName: string }) {
  const { t } = useView();
  const { data, today, can } = useFarmData();
  const run = useRun();
  const choices = useProductChoices();
  if (!can('stock.manage') || crop.status === 'closed') return null;
  const products = data.products.filter((p) => p.type !== 'feed' && p.type !== 'diesel');
  return (
    <ActionButton
      label={t('addDose')}
      title={`${t('addDose')} · ${pondName}`}
      blocked={products.length ? undefined : t('needProduct')}
      fields={[
        { name: 'productId', label: t('product'), kind: 'select', options: choices.options(products) },
        { name: 'quantity', label: t('quantity'), kind: 'number', scale: 1000, min: 0.001, max: 1_000_000 },
        { name: 'withdrawalDays', label: t('withdrawalDays'), kind: 'number', scale: 1, min: 0, max: 365, value: '0', hint: t('withdrawalHint') },
        { name: 'localDate', label: t('date'), kind: 'date' },
        { name: 'reason', label: t('doseReason'), kind: 'text', max: 200, optional: true },
      ]}
      warn={choices.warn}
      build={({ localDate, productId, quantity, withdrawalDays, reason }: Values) => {
        if (!reason && choices.warn({ productId })) return { field: 'reason', error: t('bannedReason') };
        return run(
          op(
            'record.create',
            fact((localDate as string) ?? today, {
              cropId: crop.id,
              type: 'treatment',
              data: { productId, quantity, withdrawalDays, ...(reason ? { reason } : {}) },
            }),
          ),
        );
      }}
    />
  );
}

/** The share believed alive, when the recorded deaths do not tell it. Today's figure replaces itself. */
export function SetSurvival({ crop, pondName }: { crop: Crop; pondName: string }) {
  const { t } = useView();
  const { data, today, can } = useFarmData();
  const run = useRun();
  if (!can('entry.correct') || crop.status !== 'stocked') return null;
  const existing = data.records(crop.id, 'survival').filter((r) => r.localDate === today).at(-1);
  return (
    <ActionButton
      label={t('setSurvival')}
      title={`${t('setSurvival')} · ${pondName}`}
      note={t('setSurvivalNote')}
      fields={[{ name: 'percent', label: t('survivalPercent'), kind: 'number', scale: 100, min: 0, max: 100 }]}
      build={({ percent }) =>
        run(
          op(
            'record.create',
            fact(today, { cropId: crop.id, type: 'survival', data: { survivalBp: percent }, ...(existing ? { supersedesId: existing.id } : {}) }),
          ),
        )
      }
    />
  );
}

/** A closed crop's stock cost is frozen; a late bill is taken in only when asked. */
export function RecostCrop({ crop }: { crop: Crop }) {
  const { t } = useView();
  const { can } = useFarmData();
  const run = useRun();
  if (!can('crop.manage') || !can('money.view') || crop.status !== 'closed') return null;
  return <ActionButton label={t('recost')} title={t('recost')} note={t('recostNote')} submit={t('recost')} build={() => run(op('crop.recost', { cropId: crop.id }))} />;
}
