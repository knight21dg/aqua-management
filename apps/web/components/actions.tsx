'use client';

/** The changes each role can make. Each is offered only to those who may; the server checks again. */
import { DayTask, Fact, Money, Pond, PARAMETERS } from '@aquaflow/farm';
import { mayDecide } from '../lib/access';
import type { Key } from '../lib/i18n';
import { fact, newId, op, Op, optional } from '../lib/ops';
import { useFarmData } from './data';
import { useNames } from './domain';
import { ActionButton, FieldSpec, Run, Values } from './forms';
import { useView } from './view';

function useRun() {
  const { send } = useFarmData();
  return (change: Op): Run => () => send(change);
}

/** Ponds of the chosen farm that a change can go to. */
function usePondChoices(stockedOnly: boolean) {
  const { data, farmId } = useFarmData();
  const names = useNames();
  return data.ponds.flatMap((pond: Pond) => {
    const crop = data.activeCrop(pond.id);
    if (!crop || (stockedOnly && crop.status !== 'stocked') || (farmId && pond.farmId !== farmId)) return [];
    return [{ pond, crop, option: [crop.id, names.pond(pond)] as [string, string] }];
  });
}

export const ENTRY_TYPES = ['feed', 'water', 'check_tray', 'mortality', 'sampling'] as const;
export type EntryType = (typeof ENTRY_TYPES)[number];

const WATER_RANGES: Record<string, number> = {
  doMgL: 30,
  ph: 14,
  tempC: 50,
  salinityPpt: 60,
  ammoniaMgL: 100,
  nitriteMgL: 100,
  alkalinityMgL: 1000,
  transparencyCm: 500,
};

/** Records one daily entry, dated today. A task is done by saving the entry it asks for. */
export function AddEntry({
  type,
  task,
  cropId,
  label,
  primary,
}: {
  type: EntryType;
  task?: DayTask;
  /** The crop, where the page already says which. */
  cropId?: string;
  label?: string;
  primary?: boolean;
}) {
  const { t } = useView();
  const { data, today, can } = useFarmData();
  const ponds = usePondChoices(true);
  const run = useRun();
  if (!can('entry.create')) return null;
  const fixed = task?.cropId ?? cropId;

  const number = (name: string, text: string, max: number, scale = 1, min = 0, extra: object = {}): FieldSpec => ({
    name,
    label: text,
    kind: 'number',
    scale,
    min,
    max,
    ...extra,
  });
  const meal: FieldSpec = {
    name: 'mealNo',
    label: t('meal'),
    kind: 'select',
    options: [1, 2, 3, 4, 5, 6].map((n) => [String(n), String(n)]),
    value: task?.plan.slot || '1',
  };
  const feeds = data.products.filter((p) => p.type === 'feed');

  const fields: Record<EntryType, FieldSpec[]> = {
    feed: [
      meal,
      number('quantityG', t('feedKg'), 10_000, 1000, 0.001),
      ...(feeds.length
        ? [
            {
              name: 'productId',
              label: t('fromStock'),
              kind: 'select' as const,
              optional: true,
              options: [['', t('notFromStock')], ...feeds.map((p): [string, string] => [p.id, p.name])] as [string, string][],
            },
          ]
        : []),
    ],
    check_tray: [
      meal,
      {
        name: 'result',
        label: t('trayResult'),
        kind: 'select',
        options: ['empty', 'some', 'much'].map((r) => [r, t(`tray_${r}` as Key)]),
      },
    ],
    water: [
      {
        name: 'session',
        label: t('session'),
        kind: 'select',
        options: ['morning', 'evening', 'other'].map((s) => [s, t(`ses_${s}` as Key)]),
        value: task?.plan.slot || (new Date().getHours() < 12 ? 'morning' : 'evening'),
      },
      ...PARAMETERS.map((p) => number(p.key, t(`p_${p.key}`), WATER_RANGES[p.key]!, 1000, 0, { optional: true })),
      { name: 'colour', label: t('colour'), kind: 'text', max: 40, optional: true },
    ],
    mortality: [
      number('count', t('deadCount'), 100_000_000, 1, 0, { hint: t('deadHint') }),
      { name: 'symptoms', label: t('symptoms'), kind: 'text', max: 500, optional: true },
    ],
    sampling: [number('count', t('sampleCount'), 100_000), number('totalWeightG', t('sampleWeight'), 10_000_000, 1, 1)],
  };

  const pondField: FieldSpec[] = fixed ? [] : [{ name: 'crop', label: t('pond'), kind: 'select', options: ponds.map((p) => p.option) }];

  const build = (values: Values) => {
    const { crop, ...body } = values;
    if (type === 'water') {
      for (const p of PARAMETERS) if (typeof body[p.key] === 'number') body[p.key] = (body[p.key] as number) / 1000;
      if (Object.keys(body).length < 2) return { field: 'doMgL', error: t('needReading') };
    }
    if (type === 'sampling' && body.count === 0) return { field: 'count', error: t('badNumber', { field: t('sampleCount'), min: 1, max: 100_000 }) };
    if (type === 'feed' || type === 'check_tray') body.mealNo = Number(body.mealNo);
    return run(op('record.create', fact(today, { cropId: fixed ?? crop, type, data: body })));
  };

  const name = t(`add_${type}` as Key);
  return (
    <ActionButton
      key={type}
      label={label ?? name}
      title={task ? `${name} · ${task.pond.name}` : name}
      note={t('datedToday', { date: today })}
      primary={primary}
      blocked={!fixed && !ponds.length ? t('noStockedPond') : undefined}
      fields={[...pondField, ...fields[type]]}
      build={build}
    />
  );
}

export function SayWhy({ task }: { task: DayTask }) {
  const { t } = useView();
  const { today, can } = useFarmData();
  const run = useRun();
  if (!can('entry.create')) return null;
  return (
    <ActionButton
      label={t('sayWhy')}
      title={`${t('sayWhy')} · ${task.pond.name}`}
      fields={[{ name: 'reason', label: t('whyLate'), kind: 'text', max: 200 }]}
      build={({ reason }) => run(op('record.create', fact(today, { cropId: task.cropId, type: 'delay', data: { planId: task.plan.id, reason } })))}
    />
  );
}

/** A supervisor accepts an entry as checked, or refuses it so that it is entered again. */
export function CheckEntry({ record, about }: { record: Fact; about: string }) {
  const { t } = useView();
  const { can } = useFarmData();
  const run = useRun();
  if (!can('entry.correct')) return null;
  return (
    <>
      <ActionButton label={t('markChecked')} note={about} primary submit={t('markChecked')} build={() => run(op('record.verify', { id: record.id }))} />
      <ActionButton
        label={t('refuse')}
        note={`${about}. ${t('refuseNote')}`}
        submit={t('refuse')}
        fields={[{ name: 'reason', label: t('refuseReason'), kind: 'text', max: 200 }]}
        build={({ reason }) => run(op('record.reject', { id: record.id, reason }))}
      />
    </>
  );
}

/** Keeps or removes an entry the server holds. */
export function Decide({ entry, row, about }: { entry: 'record' | 'money'; row: Fact | Money; about: string }) {
  const { t } = useView();
  const { can } = useFarmData();
  const run = useRun();
  if (!mayDecide(entry, row, can)) return <small>{t('othersDecide')}</small>;
  return (
    <>
      <ActionButton label={t('accept')} note={`${about}. ${t('acceptNote')}`} primary submit={t('accept')} build={() => run(op(`${entry}.accept`, { id: row.id }))} />
      <ActionButton label={t('remove')} note={`${about}. ${t('removeNote')}`} submit={t('remove')} build={() => run(op(`${entry}.void`, { id: row.id }))} />
    </>
  );
}

/** How a purchase was paid for, and to whom. */
function usePriceFields(): FieldSpec[] {
  const { t } = useView();
  const { data } = useFarmData();
  return [
    { name: 'total', label: t('totalRupees'), kind: 'number', scale: 100, min: 0, max: 1_000_000_000 },
    {
      name: 'payment',
      label: t('paidHow'),
      kind: 'select',
      options: [
        ['cash', t('pay_cash')],
        ['credit', t('pay_credit')],
      ],
    },
    {
      name: 'dealerId',
      label: t('dealer'),
      kind: 'select',
      optional: true,
      hint: t('dealerHint'),
      options: [['', t('noDealerChosen')], ...data.dealers.filter((d) => !d.hidden).map((d): [string, string] => [d.id, d.name])],
    },
  ];
}

const price = (v: Values) => ({ id: newId(), totalPaise: v.total, payment: v.payment, ...(v.dealerId ? { dealerId: v.dealerId } : {}) });

function useCreditCheck() {
  const { t } = useView();
  return (v: Values) => (v.payment === 'credit' && !v.dealerId ? { field: 'dealerId', error: t('creditNeedsDealer') } : null);
}

/** Stock coming in. Those who may edit money give its price now; others leave it to them. */
export function AddDelivery() {
  const { t } = useView();
  const { data, farmId, today, can } = useFarmData();
  const run = useRun();
  const priced = can('money.edit');
  const prices = usePriceFields();
  const credit = useCreditCheck();
  if (!can('stock.manage')) return null;

  const farms = data.farms.filter((f) => !farmId || f.id === farmId);
  const fields: FieldSpec[] = [
    { name: 'farmId', label: t('farm'), kind: 'select', options: farms.map((f) => [f.id, f.name]) },
    {
      name: 'productId',
      label: t('product'),
      kind: 'select',
      options: data.products.map((p) => [p.id, `${p.name} (${t(`unit_${p.unit}` as Key)})`]),
    },
    { name: 'quantity', label: t('quantity'), kind: 'number', scale: 1000, min: 0.001, max: 1_000_000 },
    { name: 'batchNo', label: t('batch'), kind: 'text', max: 40, optional: true },
    { name: 'expiryDate', label: t('expiryDate'), kind: 'date', ahead: true, optional: true },
    { name: 'localDate', label: t('date'), kind: 'date' },
    ...(priced ? prices : []),
  ];
  const label = t(priced ? 'recordPurchase' : 'recordDelivery');
  return (
    <ActionButton
      label={label}
      note={priced ? undefined : t('priceLater')}
      primary
      blocked={data.products.length ? undefined : t('needProduct')}
      fields={fields}
      build={(v) => {
        const wrong = priced && credit(v);
        if (wrong) return wrong;
        const { farmId: farm, localDate, productId, quantity, batchNo, expiryDate } = v;
        return run(
          op('record.create', {
            ...fact((localDate as string) ?? today, {
              farmId: farm,
              type: 'receipt',
              data: { productId, quantity, ...(batchNo ? { batchNo } : {}), ...(expiryDate ? { expiryDate } : {}) },
            }),
            ...(priced ? { money: price(v) } : {}),
          }),
        );
      }}
    />
  );
}

export function AddPrice({ record, about }: { record: Fact; about: string }) {
  const { t } = useView();
  const { can } = useFarmData();
  const run = useRun();
  const fields = usePriceFields();
  const credit = useCreditCheck();
  if (!can('money.edit')) return null;
  return (
    <ActionButton
      label={t('addPrice')}
      note={about}
      fields={fields}
      build={(v) => credit(v) ?? run(op('money.price', { recordId: record.id, ...price(v) }))}
    />
  );
}

export const PRODUCT_TYPES = ['feed', 'medicine', 'mineral', 'probiotic', 'chemical', 'diesel', 'other'] as const;

export function AddProduct() {
  const { t } = useView();
  const { can } = useFarmData();
  const run = useRun();
  if (!can('stock.manage')) return null;
  return (
    <ActionButton
      label={t('addProduct')}
      fields={[
        { name: 'name', label: t('productName'), kind: 'text', max: 80 },
        { name: 'type', label: t('type'), kind: 'select', options: PRODUCT_TYPES.map((k) => [k, t(`pt_${k}`)]) },
        {
          name: 'unit',
          label: t('countedIn'),
          kind: 'select',
          hint: t('feedInKg'),
          options: ['kg', 'litre', 'piece'].map((u) => [u, t(`unit_${u}` as Key)]),
        },
      ]}
      build={(v) =>
        v.type === 'feed' && v.unit !== 'kg' ? { field: 'unit', error: t('feedInKg') } : run(op('product.create', { id: newId(), ...v }))
      }
    />
  );
}

export function IssueStock() {
  const { t } = useView();
  const { data, today, can } = useFarmData();
  const ponds = usePondChoices(false);
  const run = useRun();
  if (!can('stock.manage')) return null;
  return (
    <ActionButton
      label={t('issueStock')}
      note={t('issueNote')}
      blocked={!data.products.length ? t('needProduct') : !ponds.length ? t('noCropPond') : undefined}
      fields={[
        { name: 'cropId', label: t('pond'), kind: 'select', options: ponds.map((p) => p.option) },
        {
          name: 'productId',
          label: t('product'),
          kind: 'select',
          options: data.products.map((p) => [p.id, `${p.name} (${t(`unit_${p.unit}` as Key)})`]),
        },
        { name: 'quantity', label: t('quantity'), kind: 'number', scale: 1000, min: 0.001, max: 1_000_000 },
        { name: 'note', label: t('note'), kind: 'text', max: 200, optional: true },
      ]}
      build={({ cropId, productId, quantity, note }) =>
        run(op('record.create', fact(today, { cropId, type: 'issue', data: { productId, quantity, ...(note ? { note } : {}) } })))
      }
    />
  );
}

const CATEGORIES = ['seed', 'feed', 'medicine', 'power', 'diesel', 'labour', 'lease', 'repairs', 'other'] as const;

export function AddExpense() {
  const { t } = useView();
  const { can } = useFarmData();
  const ponds = usePondChoices(false);
  const run = useRun();
  if (!can('money.edit')) return null;
  return (
    <ActionButton
      label={t('addExpense')}
      primary
      blocked={ponds.length ? undefined : t('noCropPond')}
      fields={[
        { name: 'cropId', label: t('pond'), kind: 'select', options: ponds.map((p) => p.option) },
        { name: 'category', label: t('category'), kind: 'select', options: CATEGORIES.map((c) => [c, t(`c_${c}`)]) },
        { name: 'amount', label: t('amountRupees'), kind: 'number', scale: 100, min: 0.01, max: 1_000_000_000 },
        { name: 'localDate', label: t('date'), kind: 'date' },
        { name: 'note', label: t('note'), kind: 'text', max: 200, optional: true },
      ]}
      build={({ cropId, category, amount, localDate, note }) =>
        run(op('money.create', fact(localDate as string, { cropId, type: 'expense', data: { category, amountPaise: amount, ...(note ? { note } : {}) } })))
      }
    />
  );
}

export function PayDealer() {
  const { t } = useView();
  const { data, can } = useFarmData();
  const run = useRun();
  if (!can('money.edit')) return null;
  return (
    <ActionButton
      label={t('payDealer')}
      note={t('payNote')}
      blocked={data.dealers.some((d) => !d.hidden) ? undefined : t('needDealer')}
      fields={[
        { name: 'dealerId', label: t('dealer'), kind: 'select', options: data.dealers.filter((d) => !d.hidden).map((d) => [d.id, d.name]) },
        { name: 'amount', label: t('amountRupees'), kind: 'number', scale: 100, min: 0.01, max: 1_000_000_000 },
        { name: 'localDate', label: t('date'), kind: 'date' },
        { name: 'note', label: t('note'), kind: 'text', max: 200, optional: true },
      ]}
      build={({ dealerId, amount, localDate, note }) =>
        run(op('money.create', fact(localDate as string, { type: 'dealer_payment', data: { dealerId, amountPaise: amount, ...(note ? { note } : {}) } })))
      }
    />
  );
}

export function AddDealer() {
  const { t } = useView();
  const { can } = useFarmData();
  const run = useRun();
  if (!can('money.edit')) return null;
  return (
    <ActionButton
      label={t('addDealer')}
      fields={[
        { name: 'name', label: t('dealerName'), kind: 'text', max: 80 },
        { name: 'mobile', label: t('mobile'), kind: 'text', tel: true, max: 14, optional: true },
      ]}
      build={({ name, mobile }) => {
        const digits = optional(mobile as string | undefined)?.replace(/\D/g, '').replace(/^(91|0)(?=\d{10}$)/, '');
        if (digits !== undefined && !/^[6-9]\d{9}$/.test(digits)) return { field: 'mobile', error: t('errMobile') };
        return run(op('dealer.create', { id: newId(), name, ...(digits ? { mobile: `+91${digits}` } : {}) }));
      }}
    />
  );
}
