'use client';

/** The changes each role can make. Each is offered only to those who may; the server checks again. */
import { Crop, DayTask, Fact, Money, Pond, PARAMETERS, SharedCost, sharedMark, unlikelySample, weightOf } from '@aquaflow/farm';
import { mayDecide } from '../lib/access';
import { decimals2 } from '../lib/format';
import type { Key } from '../lib/i18n';
import { fact, newId, op, Op, optional } from '../lib/ops';
import { useFarmData } from './data';
import { useContents, useProductChoices } from './medicine';
import { useNames, useQuantity } from './domain';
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

/** Records one daily entry, or corrects one. A task is done by saving the entry it asks for, dated today. */
export function AddEntry({
  type,
  task,
  cropId,
  existing,
  label,
  primary,
}: {
  type: EntryType;
  task?: DayTask;
  /** The crop, where the page already says which. */
  cropId?: string;
  /** The entry this one replaces. */
  existing?: Fact;
  label?: string;
  primary?: boolean;
}) {
  const { t } = useView();
  const { data, today, can } = useFarmData();
  const ponds = usePondChoices(true);
  const run = useRun();
  if (!can('entry.create')) return null;
  const fixed = task?.cropId ?? existing?.cropId ?? cropId;
  const old = existing?.data as Record<string, string | number | undefined> | undefined;
  /** What a box holds when the form opens on an entry to correct. */
  const was = (name: string, scale = 1) => {
    const value = old?.[name];
    return value === undefined || value === null ? undefined : String(typeof value === 'number' ? value / scale : value);
  };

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
    // The phone allows up to eight meals.
    options: [1, 2, 3, 4, 5, 6, 7, 8].map((n) => [String(n), String(n)]),
    value: was('mealNo') ?? (task?.plan.slot || '1'),
  };
  const feeds = data.products.filter((p) => p.type === 'feed');

  const fields: Record<EntryType, FieldSpec[]> = {
    feed: [
      meal,
      number('quantityG', t('feedKg'), 10_000, 1000, 0.001, { value: was('quantityG', 1000) }),
      ...(feeds.length
        ? [
            {
              name: 'productId',
              label: t('fromStock'),
              kind: 'select' as const,
              optional: true,
              value: was('productId'),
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
        value: was('result'),
        options: ['empty', 'some', 'much'].map((r) => [r, t(`tray_${r}` as Key)]),
      },
    ],
    water: [
      {
        name: 'session',
        label: t('session'),
        kind: 'select',
        options: ['morning', 'evening', 'other'].map((s) => [s, t(`ses_${s}` as Key)]),
        value: was('session') ?? task?.plan.slot ?? (new Date().getHours() < 12 ? 'morning' : 'evening'),
      },
      ...PARAMETERS.map((p) => number(p.key, t(`p_${p.key}`), WATER_RANGES[p.key]!, 1000, 0, { optional: true, value: was(p.key) })),
      { name: 'colour', label: t('colour'), kind: 'text', max: 40, optional: true, value: was('colour') },
    ],
    mortality: [
      number('count', t('deadCount'), 100_000_000, 1, 0, { hint: t('deadHint'), value: was('count') }),
      { name: 'symptoms', label: t('symptoms'), kind: 'text', max: 500, optional: true, value: was('symptoms') },
    ],
    sampling: [number('count', t('sampleCount'), 100_000, 1, 0, { value: was('count') }), number('totalWeightG', t('sampleWeight'), 10_000_000, 1, 1, { value: was('totalWeightG') })],
  };

  const pondField: FieldSpec[] = fixed ? [] : [{ name: 'crop', label: t('pond'), kind: 'select', options: ponds.map((p) => p.option) }];
  const dateField: FieldSpec[] = task ? [] : [{ name: 'localDate', label: t('date'), kind: 'date', value: existing?.localDate }];

  const build = (values: Values) => {
    const { crop: chosen, localDate, ...body } = values;
    const id = (fixed ?? chosen) as string;
    const date = (localDate as string | undefined) ?? today;
    const stocked = data.find('crop', id)?.stockingDate;
    if (stocked && date < stocked) return { field: 'localDate', error: t('beforeStocking', { date: stocked }) };
    if (type === 'water') {
      for (const p of PARAMETERS) if (typeof body[p.key] === 'number') body[p.key] = (body[p.key] as number) / 1000;
      if (Object.keys(body).length < 2) return { field: 'doMgL', error: t('needReading') };
    }
    if (type === 'sampling' && body.count === 0) return { field: 'count', error: t('badNumber', { field: t('sampleCount'), min: 1, max: 100_000 }) };
    if (type === 'feed' || type === 'check_tray') body.mealNo = Number(body.mealNo);
    // The form has no box for the brand the phone can note.
    if (type === 'feed' && old?.brand && !body.productId) body.brand = old.brand;
    const entry = fact(date, { cropId: id, type, data: body, ...(existing ? { supersedesId: existing.id } : {}) });
    // A correction keeps its place in the day, so that a later reading still counts as the later one.
    return run(op('record.create', existing ? { ...entry, occurredAt: existing.occurredAt } : entry));
  };

  /** Asks to look again at a sample whose average weight is hard to believe. */
  const warn = (values: Values) => {
    if (type !== 'sampling') return undefined;
    const id = (fixed ?? values.crop) as string;
    const date = (values.localDate as string | undefined) ?? today;
    const [n, g] = [values.count as number, values.totalWeightG as number];
    const before = data.records(id, 'sampling').filter((r) => r.localDate < date && r.id !== existing?.id).at(-1);
    const odd = unlikelySample(n, g, date, {
      stockingDate: data.find('crop', id)?.stockingDate,
      previous: before && { date: before.localDate, averageG: weightOf(before) ?? 0 },
    });
    if (!odd) return undefined;
    const said = { n, g, avg: decimals2(odd.averageG) };
    return odd.previousG === null ? t('oddSample', said) : t('oddSampleAfter', { ...said, last: decimals2(odd.previousG) });
  };

  const name = t(`add_${type}` as Key);
  return (
    <ActionButton
      key={type}
      label={label ?? name}
      title={task ? `${name} · ${task.pond.name}` : existing ? `${t('correct')} · ${t(`e_${type}` as Key)}` : name}
      note={task ? t('datedToday', { date: today }) : existing ? t('correctNote') : undefined}
      primary={primary}
      blocked={!fixed && !ponds.length ? t('noStockedPond') : undefined}
      fields={[...pondField, ...dateField, ...fields[type]]}
      warn={warn}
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

/** Takes a counted entry or money row out of the figures. It stays in the history. */
function Remove({ entry, id, about }: { entry: 'record' | 'money'; id: string; about: string }) {
  const { t } = useView();
  const run = useRun();
  return (
    <ActionButton
      label={t('remove')}
      title={t('removeEntry')}
      note={`${about}. ${t('removeNote')}`}
      submit={t('remove')}
      build={() => run(op(`${entry}.void`, { id }))}
    />
  );
}

/** Whether a counted entry may be corrected or removed here. A closed crop has to be reopened first. */
export function useMayChange() {
  const { data, can } = useFarmData();
  return (entry: 'record' | 'money', row: Fact | Money) =>
    mayDecide(entry, row, can) && !(row as Money).recordId && !sharedMark(row as Money) && (row.type === 'lab' || data.find('crop', row.cropId)?.status !== 'closed');
}

/** Corrects or removes a counted entry. Kinds with no correction form are removed and entered again. */
export function ChangeEntry({ record, about }: { record: Fact; about: string }) {
  const { t } = useView();
  const may = useMayChange();
  if (!may('record', record)) return null;
  const type = ENTRY_TYPES.find((x) => x === record.type);
  return (
    <span className="row-actions">
      {type && <AddEntry type={type} existing={record} label={t('correct')} />}
      <Remove entry="record" id={record.id} about={about} />
    </span>
  );
}

/** Corrects or removes an expense or a payment. */
export function ChangeMoney({ row, about }: { row: Money; about: string }) {
  const may = useMayChange();
  if (!may('money', row)) return null;
  return (
    <span className="row-actions">
      {row.type === 'expense' && <AddExpense existing={row} />}
      {row.type === 'dealer_payment' && <PayDealer existing={row} />}
      {row.type === 'buyer_payment' && <ReceivePayment existing={row} />}
      <Remove entry="money" id={row.id} about={about} />
    </span>
  );
}

/** The price the owner expects, from which a running crop's profit is estimated. The newest one counts. */
export function SetPrice({ crop, about }: { crop?: Crop; about?: string }) {
  const { t } = useView();
  const { data, today, can } = useFarmData();
  const ponds = usePondChoices(true);
  const run = useRun();
  if (!can('money.edit') || (crop && crop.status !== 'stocked')) return null;
  const last = crop && data.money(crop.id, 'expected_price').at(-1)?.data;
  return (
    <ActionButton
      label={t('setPrice')}
      title={about ? `${t('setPrice')} · ${about}` : t('setPrice')}
      note={t('setPriceNote')}
      blocked={crop || ponds.length ? undefined : t('noStockedPond')}
      fields={[
        ...(crop ? [] : [{ name: 'cropId', label: t('pond'), kind: 'select' as const, options: ponds.map((p) => p.option) }]),
        { name: 'price', label: t('pricePerKg'), kind: 'number', scale: 100, min: 0.01, max: 100_000, value: last && String((last.pricePerKgPaise as number) / 100) },
        { name: 'deduction', label: t('deductionPercent'), kind: 'number', scale: 100, min: 0, max: 100, value: last ? String((last.deductionBp as number) / 100) : '0' },
      ]}
      build={({ cropId, price: perKg, deduction }) =>
        run(op('money.create', fact(today, { cropId: crop?.id ?? cropId, type: 'expected_price', data: { pricePerKgPaise: perKg, deductionBp: deduction } })))
      }
    />
  );
}

/** A correction names what it replaces and keeps its place in the day. */
const replacing = (existing?: Money) => (existing ? { supersedesId: existing.id, occurredAt: existing.occurredAt } : {});

/** Keeps or removes an entry the server holds. */
export function Decide({ entry, row, about }: { entry: 'record' | 'money'; row: Fact | Money; about: string }) {
  const { t } = useView();
  const { can } = useFarmData();
  const run = useRun();
  if (!mayDecide(entry, row, can)) return <small>{t('othersDecide')}</small>;
  return (
    <>
      <ActionButton label={t('accept')} note={`${about}. ${t('acceptNote')}`} primary submit={t('accept')} build={() => run(op(`${entry}.accept`, { id: row.id }))} />
      <ActionButton label={t('removeEntry')} note={`${about}. ${t('removeNote')}`} submit={t('removeEntry')} build={() => run(op(`${entry}.void`, { id: row.id }))} />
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
  const choices = useProductChoices();
  if (!can('stock.manage')) return null;

  const farms = data.farms.filter((f) => !farmId || f.id === farmId);
  const fields: FieldSpec[] = [
    { name: 'farmId', label: t('farm'), kind: 'select', options: farms.map((f) => [f.id, f.name]) },
    {
      name: 'productId',
      label: t('product'),
      kind: 'select',
      options: choices.options(data.products),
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
      warn={choices.warn}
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
  const contents = useContents();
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
        contents.field(),
      ]}
      warn={contents.warn}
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
  const choices = useProductChoices();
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
          options: choices.options(data.products),
        },
        { name: 'quantity', label: t('quantity'), kind: 'number', scale: 1000, min: 0.001, max: 1_000_000 },
        { name: 'note', label: t('note'), kind: 'text', max: 200, optional: true },
      ]}
      warn={choices.warn}
      build={({ cropId, productId, quantity, note }) =>
        run(op('record.create', fact(today, { cropId, type: 'issue', data: { productId, quantity, ...(note ? { note } : {}) } })))
      }
    />
  );
}

const COUNT_REASONS = ['missed_entry', 'spoiled', 'lost', 'other'] as const;

/** What is really in a farm's store. A difference from the entries needs a reason before it is saved. */
export function CountStock() {
  const { t } = useView();
  const { data, stock, farmId, today, can } = useFarmData();
  const words = useQuantity();
  const run = useRun();
  const choices = useProductChoices();
  if (!can('stock.manage')) return null;
  const farms = data.farms.filter((f) => !farmId || f.id === farmId);
  return (
    <ActionButton
      label={t('countStock')}
      note={t('countNote')}
      blocked={data.products.length ? undefined : t('needProduct')}
      fields={[
        { name: 'farmId', label: t('farm'), kind: 'select', options: farms.map((f) => [f.id, f.name]) },
        {
          name: 'productId',
          label: t('product'),
          kind: 'select',
          options: choices.options(data.products),
        },
        { name: 'quantity', label: t('countedNow'), kind: 'number', scale: 1000, min: 0, max: 1_000_000 },
        {
          name: 'reason',
          label: t('whyDiffers'),
          kind: 'select',
          optional: true,
          options: [['', t('noDifference')], ...COUNT_REASONS.map((r): [string, string] => [r, t(`cr_${r}`)])],
        },
        { name: 'note', label: t('note'), kind: 'text', max: 200, optional: true },
      ]}
      build={({ farmId: farm, productId, quantity, reason, note }) => {
        const line = stock.lines.find((l) => l.farmId === farm && l.productId === productId);
        const difference = (quantity as number) - (line ? line.quantity - line.shortQuantity : 0);
        if (difference && !reason) {
          const by = words(productId as string, Math.abs(difference));
          return { field: 'reason', error: t(difference < 0 ? 'countLess' : 'countMore', by) };
        }
        return run(
          op('record.create', fact(today, { farmId: farm, type: 'count', data: { productId, quantity, ...(reason ? { reason } : {}), ...(note ? { note } : {}) } })),
        );
      }}
    />
  );
}

const CATEGORIES = ['seed', 'feed', 'medicine', 'power', 'diesel', 'labour', 'lease', 'repairs', 'other'] as const;

const STOCK_TYPES: Record<string, string[]> = {
  feed: ['feed'],
  medicine: ['medicine', 'mineral', 'probiotic', 'chemical'],
  diesel: ['diesel'],
};

/** How much, when and why, for an expense or a payment. */
function useAmountFields(existing?: Money): FieldSpec[] {
  const { t } = useView();
  const amount = existing?.data.amountPaise as number | undefined;
  return [
    { name: 'amount', label: t('amountRupees'), kind: 'number', scale: 100, min: 0.01, max: 1_000_000_000, value: amount === undefined ? undefined : String(amount / 100) },
    { name: 'localDate', label: t('date'), kind: 'date', value: existing?.localDate },
    { name: 'note', label: t('note'), kind: 'text', max: 200, optional: true, value: existing?.data.note as string | undefined },
  ];
}

/** Whether the farm buys this kind of expense into stock, where it becomes pond cost when it is used. The server checks the same. */
function useBoughtIntoStock() {
  const { data } = useFarmData();
  return (farmId: string | undefined, category: string) =>
    data.activeRecords.some(
      (r) => r.type === 'receipt' && r.farmId === farmId && STOCK_TYPES[category]?.includes(data.find('product', r.data.productId as string)?.type ?? ''),
    );
}

export function AddExpense({ existing }: { existing?: Money }) {
  const { t } = useView();
  const { can } = useFarmData();
  const ponds = usePondChoices(false);
  const { data } = useFarmData();
  const bought = useBoughtIntoStock();
  const run = useRun();
  const amountFields = useAmountFields(existing);
  if (!can('money.edit')) return null;
  return (
    <ActionButton
      label={t(existing ? 'correct' : 'addExpense')}
      title={t(existing ? 'correctExpense' : 'addExpense')}
      note={existing && t('correctNote')}
      primary={!existing}
      blocked={existing || ponds.length ? undefined : t('noCropPond')}
      fields={[
        // An expense for the wrong pond is removed and entered again.
        ...(existing ? [] : [{ name: 'cropId', label: t('pond'), kind: 'select' as const, options: ponds.map((p) => p.option) }]),
        { name: 'category', label: t('category'), kind: 'select', options: CATEGORIES.map((c) => [c, t(`c_${c}`)]), value: existing?.data.category as string | undefined },
        ...amountFields,
      ]}
      build={({ cropId: chosen, category, amount, localDate, note }) => {
        const cropId = existing?.cropId ?? chosen;
        const farm = data.find('pond', data.find('crop', cropId as string)?.pondId)?.farmId;
        if (bought(farm, category as string)) return { field: 'category', error: t('why_use_stock') };
        return run(op('money.create', fact(localDate as string, { cropId, type: 'expense', data: { category, amountPaise: amount, ...(note ? { note } : {}) }, ...replacing(existing) })));
      }}
    />
  );
}

/** One bill for a whole farm. The server splits it over the ponds with a running crop. */
export function AddSharedCost() {
  const { t } = useView();
  const { data, farmId, can } = useFarmData();
  const run = useRun();
  const amountFields = useAmountFields();
  const bought = useBoughtIntoStock();
  if (!can('money.edit')) return null;
  const farms = data.farms.filter(
    (f) => (!farmId || f.id === farmId) && data.ponds.some((p) => p.farmId === f.id && data.activeCrop(p.id)),
  );
  return (
    <ActionButton
      label={t('addShared')}
      note={t('sharedNote')}
      blocked={farms.length ? undefined : t('noCropPond')}
      fields={[
        { name: 'farmId', label: t('farm'), kind: 'select', options: farms.map((f) => [f.id, f.name]) },
        { name: 'category', label: t('category'), kind: 'select', options: CATEGORIES.map((c) => [c, t(`c_${c}`)]), value: 'power' },
        {
          name: 'by',
          label: t('splitBy'),
          kind: 'select',
          options: [
            ['area', t('split_area')],
            ['equal', t('split_equal')],
          ],
        },
        ...amountFields,
      ]}
      build={({ farmId: farm, category, by, amount, localDate, note }) =>
        bought(farm as string, category as string)
          ? { field: 'category', error: t('why_use_stock') }
          : run(op('money.split', fact(localDate as string, { farmId: farm, category, by, amountPaise: amount, ...(note ? { note } : {}) })))
      }
    />
  );
}

/** Takes a farm's bill off all its ponds together. Hidden once one of the crops is closed. */
export function RemoveShared({ bill, about }: { bill: SharedCost; about: string }) {
  const { t } = useView();
  const { data, can } = useFarmData();
  const run = useRun();
  if (!can('money.edit')) return null;
  if (bill.shares.some((m) => data.find('crop', m.cropId)?.status === 'closed')) return <small>{t('sharedClosed')}</small>;
  return (
    <ActionButton
      label={t('remove')}
      title={t('removeShared')}
      note={`${about}. ${t('removeSharedNote')}`}
      submit={t('remove')}
      build={() => run(op('money.unsplit', { id: bill.id }))}
    />
  );
}

/** Buyers a sale or payment may name. */
export function useBuyerOptions(keep?: unknown) {
  const { data } = useFarmData();
  return data.parties.filter((p) => p.kind === 'buyer' && (!p.hidden || p.id === keep)).map((p): [string, string] => [p.id, p.name]);
}

export function ReceivePayment({ existing }: { existing?: Money }) {
  const { t } = useView();
  const { can } = useFarmData();
  const run = useRun();
  const amountFields = useAmountFields(existing);
  const buyers = useBuyerOptions(existing?.data.buyerId);
  if (!can('money.edit')) return null;
  return (
    <ActionButton
      label={t(existing ? 'correct' : 'receivePayment')}
      title={t(existing ? 'correctPayment' : 'receivePayment')}
      note={t(existing ? 'correctNote' : 'receiveNote')}
      blocked={buyers.length ? undefined : t('needBuyer')}
      fields={[
        { name: 'buyerId', label: t('buyer'), kind: 'select', options: buyers, value: existing?.data.buyerId as string | undefined },
        ...amountFields,
      ]}
      build={({ buyerId, amount, localDate, note }) =>
        run(op('money.create', fact(localDate as string, { type: 'buyer_payment', data: { buyerId, amountPaise: amount, ...(note ? { note } : {}) }, ...replacing(existing) })))
      }
    />
  );
}

/** Says who bought a harvest, or changes it. */
export function NameBuyer({ sale, about }: { sale: Money; about: string }) {
  const { t } = useView();
  const { can } = useFarmData();
  const run = useRun();
  const buyers = useBuyerOptions();
  if (!can('money.edit')) return null;
  const now = sale.data.buyerId as string | undefined;
  return (
    <ActionButton
      label={t(now ? 'changeBuyer' : 'chooseBuyer')}
      note={`${about}. ${t('chooseBuyerNote')}`}
      blocked={buyers.length ? undefined : t('needBuyer')}
      fields={[{ name: 'buyerId', label: t('buyer'), kind: 'select', options: buyers, value: now }]}
      build={({ buyerId }) => run(op('money.buyer', { id: sale.id, buyerId }))}
    />
  );
}

export function PayDealer({ existing }: { existing?: Money }) {
  const { t } = useView();
  const { data, can } = useFarmData();
  const run = useRun();
  const amountFields = useAmountFields(existing);
  if (!can('money.edit')) return null;
  return (
    <ActionButton
      label={t(existing ? 'correct' : 'payDealer')}
      title={t(existing ? 'correctPayment' : 'payDealer')}
      note={t(existing ? 'correctNote' : 'payNote')}
      blocked={data.dealers.some((d) => !d.hidden) ? undefined : t('needDealer')}
      fields={[
        { name: 'dealerId', label: t('dealer'), kind: 'select', options: data.dealers.filter((d) => !d.hidden || d.id === existing?.data.dealerId).map((d) => [d.id, d.name]), value: existing?.data.dealerId as string | undefined },
        ...amountFields,
      ]}
      build={({ dealerId, amount, localDate, note }) =>
        run(op('money.create', fact(localDate as string, { type: 'dealer_payment', data: { dealerId, amountPaise: amount, ...(note ? { note } : {}) }, ...replacing(existing) })))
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
