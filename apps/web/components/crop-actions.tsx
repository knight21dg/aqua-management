'use client';

/** Setting up farms and ponds, and running a crop from stocking to its end. */
import { Crop, Farm, Pond, residueRisk, SQ_M_PER_ACRE, withdrawalEnds } from '@aquaflow/farm';
import { newId, op, Op, fact } from '../lib/ops';
import { useBuyerOptions } from './actions';
import { useFarmData } from './data';
import { useResidueText } from './medicine';
import { useNames } from './domain';
import { ActionButton, FieldSpec, Run, Values } from './forms';
import { useView } from './view';

const MAX_PL = 100_000_000;
/** The API takes pond areas from 1 to 1,000,000 square metres. */
const MAX_ACRES = 247;

function useRun() {
  const { send } = useFarmData();
  return (change: Op): Run => () => send(change);
}

export function AddFarm() {
  const { t } = useView();
  const { can } = useFarmData();
  const run = useRun();
  if (!can('farm.manage')) return null;
  return (
    <ActionButton
      label={t('addFarm')}
      fields={[
        { name: 'name', label: t('farmName'), kind: 'text', max: 100 },
        { name: 'place', label: t('place'), kind: 'text', max: 100, optional: true },
      ]}
      build={({ name, place }) => run(op('farm.create', { id: newId(), name, ...(place ? { place } : {}) }))}
    />
  );
}

export function AddPond({ farm }: { farm: Farm }) {
  const { t } = useView();
  const { can } = useFarmData();
  const run = useRun();
  if (!can('farm.manage')) return null;
  return (
    <ActionButton
      label={t('addPond')}
      title={`${t('addPond')} · ${farm.name}`}
      fields={[
        { name: 'name', label: t('pondName'), kind: 'text', max: 60 },
        { name: 'acres', label: t('area'), kind: 'number', scale: 1000, min: 0.001, max: MAX_ACRES },
      ]}
      build={({ name, acres }) => {
        // Square metres to two places, as the phone sends them.
        const areaM2 = Math.round(((acres as number) / 1000) * SQ_M_PER_ACRE * 100) / 100;
        return run(op('pond.create', { id: newId(), farmId: farm.id, name, areaM2 }));
      }}
    />
  );
}

/** The fields of a stocking, whether given when the crop starts or later. */
function useStockingFields(): FieldSpec[] {
  const { t } = useView();
  return [
    { name: 'date', label: t('stockingDate'), kind: 'date' },
    { name: 'plCount', label: t('seedCount'), kind: 'number', scale: 1, min: 1, max: MAX_PL, optional: true },
    { name: 'hatchery', label: t('hatchery'), kind: 'text', max: 100, optional: true },
  ];
}

const stocking = (v: Values) => ({ date: v.date, plCount: v.plCount, ...(v.hatchery ? { hatchery: v.hatchery } : {}) });

export function StartCrop({ pond }: { pond: Pond }) {
  const { t } = useView();
  const { today, can } = useFarmData();
  const names = useNames();
  const run = useRun();
  const fields = useStockingFields();
  if (!can('crop.manage')) return null;
  return (
    <ActionButton
      label={t('startCrop')}
      title={`${t('startCrop')} · ${names.pond(pond)}`}
      primary
      fields={[
        {
          name: 'species',
          label: t('species'),
          kind: 'select',
          options: [
            ['vannamei', t('vannamei')],
            ['black_tiger', t('blackTiger')],
          ],
        },
        {
          name: 'stocked',
          label: t('stockedAlready'),
          kind: 'select',
          options: [
            ['yes', t('yesStocked')],
            ['no', t('notYetStocked')],
          ],
        },
        ...fields.map((f) => {
          if (f.name === 'date') return { ...f, hint: t('stockDateHint') };
          if (f.name === 'plCount') return { ...f, unmarked: true, hint: t('seedCountHint') };
          return f;
        }),
      ]}
      build={(v) => {
        const stocked = v.stocked === 'yes';
        if (stocked && v.plCount === undefined) return { field: 'plCount', error: t('needed', { field: t('seedCount') }) };
        return run(
          op('crop.start', {
            id: newId(),
            pondId: pond.id,
            species: v.species,
            startDate: stocked ? v.date : today,
            ...(stocked ? { stocking: stocking(v) } : {}),
          }),
        );
      }}
    />
  );
}

export function RecordStocking({ crop, pondName }: { crop: Crop; pondName: string }) {
  const { t } = useView();
  const { can } = useFarmData();
  const run = useRun();
  const fields = useStockingFields();
  if (!can('crop.manage') || crop.status !== 'preparation') return null;
  return (
    <ActionButton
      label={t('recordStocking')}
      title={`${t('recordStocking')} · ${pondName}`}
      primary
      fields={fields.map((f) => (f.name === 'plCount' ? { ...f, optional: false } : f))}
      build={(v) => run(op('crop.stock', { cropId: crop.id, ...stocking(v) }))}
    />
  );
}

/** A harvest and its price together, as on the phone: whoever records it must be able to edit money. */
export function RecordHarvest({ crop, pondName }: { crop: Crop; pondName: string }) {
  const { t } = useView();
  const { data, today, can } = useFarmData();
  const run = useRun();
  const buyers = useBuyerOptions();
  const residueText = useResidueText();
  if (!can('crop.manage') || !can('money.edit') || crop.status === 'preparation' || crop.status === 'closed') return null;
  const freeFrom = withdrawalEnds(data, crop.id);
  const risk = residueRisk(data, crop.id);
  const warning = freeFrom ? t('withdrawalWarning', { date: freeFrom }) : undefined;

  const fields: FieldSpec[] = [
    { name: 'localDate', label: t('date'), kind: 'date' },
    ...(freeFrom
      ? [
          {
            name: 'anyway',
            label: t('harvestAnyway'),
            kind: 'select' as const,
            hint: warning,
            options: [
              ['no', t('no')],
              ['yes', t('yes')],
            ] as [string, string][],
          },
        ]
      : []),
    { name: 'weight', label: t('harvestKg'), kind: 'number', scale: 1000, min: 0.001, max: 1_000_000 },
    { name: 'countPerKg', label: t('countPerKg'), kind: 'number', scale: 100, min: 1, max: 10_000 },
    { name: 'price', label: t('pricePerKg'), kind: 'number', scale: 100, min: 0, max: 100_000 },
    { name: 'deductions', label: t('deductions'), kind: 'number', scale: 100, min: 0, max: 1_000_000_000, value: '0' },
    buyers.length
      ? { name: 'buyerId', label: t('buyer'), kind: 'select', optional: true, hint: t('buyerOwes'), options: [['', t('buyerLater')], ...buyers] }
      : { name: 'buyer', label: t('buyer'), kind: 'text', max: 100, optional: true, hint: t('buyerHint') },
    // Nothing is chosen beforehand: a final harvest closes the crop.
    {
      name: 'final',
      label: t('whichHarvest'),
      kind: 'select',
      options: [
        ['', t('chooseOne')],
        ['no', t('harvestPartial')],
        ['yes', t('harvestFinal')],
      ],
    },
  ];

  return (
    <ActionButton
      label={t('recordHarvest')}
      title={`${t('recordHarvest')} · ${pondName}`}
      note={[t('harvestNote'), warning].filter(Boolean).join(' ')}
      fields={fields}
      warn={() => (risk ? residueText(risk) : undefined)}
      build={(v) => {
        const date = (v.localDate as string) ?? today;
        if (crop.stockingDate && date < crop.stockingDate) return { field: 'localDate', error: t('beforeStocking', { date: crop.stockingDate }) };
        if (freeFrom && date < freeFrom && v.anyway !== 'yes') return { field: 'anyway', error: warning! };
        // The name stays on the harvest too, for those who may not see money.
        const buyer = v.buyerId ? data.find('party', v.buyerId as string)?.name : v.buyer;
        return run(
          op('record.create', {
            ...fact(date, {
              cropId: crop.id,
              type: 'harvest',
              data: {
                weightG: v.weight,
                countPerKg: (v.countPerKg as number) / 100,
                final: v.final === 'yes',
                ...(buyer ? { buyer } : {}),
              },
            }),
            money: { id: newId(), pricePerKgPaise: v.price, deductionsPaise: v.deductions, ...(v.buyerId ? { buyerId: v.buyerId } : {}) },
          }),
        );
      }}
    />
  );
}

/** Ends a crop that has no final harvest, for example after a disease loss. */
export function CloseCrop({ crop, pondName }: { crop: Crop; pondName: string }) {
  const { t } = useView();
  const { can } = useFarmData();
  const run = useRun();
  if (!can('crop.manage') || crop.status === 'closed') return null;
  return (
    <ActionButton
      label={t('closeCrop')}
      title={`${t('closeCrop')} · ${pondName}`}
      note={t('closeCropNote')}
      submit={t('closeCrop')}
      build={() => run(op('crop.close', { cropId: crop.id }))}
    />
  );
}

/** The owner opens a closed crop to correct a mistake. */
export function ReopenCrop({ crop, pondName }: { crop: Crop; pondName: string }) {
  const { t } = useView();
  const { data, can } = useFarmData();
  const run = useRun();
  if (!can('crop.manage') || !can('company.manage') || !data.canReopen(crop)) return null;
  return (
    <ActionButton
      label={t('reopenCrop')}
      title={`${t('reopenCrop')} · ${pondName}`}
      note={t('reopenCropNote')}
      submit={t('reopenCrop')}
      build={() => run(op('crop.reopen', { cropId: crop.id }))}
    />
  );
}
