'use client';

/** Banned medicines, and what laboratories reported. */
import { bannedIn, bannedProduct, contentsMissing, Crop, Fact, Product, ResidueRisk, residueRisk } from '@aquaflow/farm';
import type { Key } from '../lib/i18n';
import { fact, op } from '../lib/ops';
import { ChangeEntry, useMayChange } from './actions';
import { useFarmData } from './data';
import { useDescribe } from './entries';
import { ActionButton, FieldSpec, Values } from './forms';
import { Badge, Card, Column, DataTable } from './ui';
import { useView } from './view';

/** The question about what is inside a product, and the warning when the answer is banned. */
export function useContents() {
  const { t } = useView();
  return {
    field: (value?: string | null): FieldSpec => ({
      name: 'ingredients',
      label: t('contents'),
      kind: 'text',
      max: 300,
      optional: true,
      hint: t('contentsHint'),
      value: value ?? undefined,
    }),
    warn: (v: Values) => {
      const name = bannedIn(`${v.name} ${v.ingredients ?? ''}`);
      return name ? t('bannedWarning', { name }) : undefined;
    },
  };
}

/** Products to choose from, marked when banned or not possible to check, and the warning on choosing a banned one. */
export function useProductChoices() {
  const { t } = useView();
  const { data } = useFarmData();
  return {
    options: (products: readonly Product[]) =>
      products.map((p): [string, string] => {
        const mark = bannedProduct(p) ? ` · ${t('banned')}` : contentsMissing(p) ? ` · ${t('contentsMissing')}` : '';
        return [p.id, `${p.name} (${t(`unit_${p.unit}` as Key)})${mark}`];
      }),
    warn: (v: Values) => {
      const name = bannedProduct(data.find('product', v.productId as string));
      return name ? t('bannedWarning', { name }) : undefined;
    },
  };
}

export function ProductMark({ product }: { product: Product }) {
  const { t } = useView();
  const name = bannedProduct(product);
  if (name) return <Badge tone="critical">{t('bannedIs', { name })}</Badge>;
  return contentsMissing(product) ? <Badge tone="warning">{t('contentsMissing')}</Badge> : null;
}

export function useResidueText() {
  const { t } = useView();
  return (risk: ResidueRisk) =>
    [
      risk.banned.length > 0 && t('saBannedGiven', { names: risk.banned.join(', ') }),
      risk.found !== null && t('saResidueFound', { found: risk.found }),
      t('saResidueDo'),
    ]
      .filter(Boolean)
      .join(' ');
}

const TESTS = ['antibiotic', 'disease', 'water', 'other'] as const;

export function AddLabReport({ crop, pondName }: { crop: Crop; pondName: string }) {
  const { t } = useView();
  const { today, can, send } = useFarmData();
  if (!can('entry.correct')) return null;
  return (
    <ActionButton
      label={t('addLab')}
      title={`${t('addLab')} · ${pondName}`}
      fields={[
        { name: 'test', label: t('labTest'), kind: 'select', options: TESTS.map((k) => [k, t(`lt_${k}`)]) },
        {
          name: 'result',
          label: t('labResult'),
          kind: 'select',
          options: [
            ['', t('chooseOne')],
            ['clear', t('labClear')],
            ['found', t('labFound')],
          ],
        },
        { name: 'found', label: t('labWhat'), kind: 'text', max: 200, optional: true, unmarked: true, hint: t('labWhatHint') },
        { name: 'localDate', label: t('sampleDate'), kind: 'date' },
        { name: 'lab', label: t('labName'), kind: 'text', max: 100, optional: true },
        { name: 'reportNo', label: t('reportNo'), kind: 'text', max: 60, optional: true },
      ]}
      build={({ localDate, ...body }) => {
        if (body.result === 'found' && !body.found) return { field: 'found', error: t('needed', { field: t('labWhat') }) };
        if (body.result === 'clear' && body.found) return { field: 'result', error: t('labClearFound') };
        const change = op('record.create', fact((localDate as string) ?? today, { cropId: crop.id, type: 'lab', data: body }));
        return () => send(change);
      }}
    />
  );
}

/** What a laboratory report says, one column each. */
export function useLabColumns(): Column<Fact>[] {
  const { t } = useView();
  const text = (key: 'lab' | 'reportNo') => (r: Fact) => (r.data[key] as string | undefined) ?? '';
  return [
    { key: 'date', label: t('sampleDate'), render: (r) => r.localDate, csv: (r) => r.localDate },
    { key: 'test', label: t('labTest'), render: (r) => t(`lt_${r.data.test}` as Key), csv: (r) => t(`lt_${r.data.test}` as Key) },
    {
      key: 'result',
      label: t('labResult'),
      render: (r) =>
        r.data.result === 'clear' ? (
          <Badge tone="good">{t('labClear')}</Badge>
        ) : (
          <>
            <Badge tone="critical">{t('labFound')}</Badge> {r.data.found as string}
          </>
        ),
      csv: (r) => (r.data.result === 'clear' ? t('labClear') : `${t('labFound')}: ${r.data.found}`),
    },
    { key: 'lab', label: t('labName'), render: (r) => text('lab')(r) || '–', csv: text('lab') },
    { key: 'reportNo', label: t('reportNo'), render: (r) => text('reportNo')(r) || '–', csv: text('reportNo') },
  ];
}

/** A crop's reports, open or closed: a buyer may ask long after the harvest. */
export function LabReports({ crop, pondName }: { crop: Crop; pondName: string }) {
  const { t } = useView();
  const { data } = useFarmData();
  const describe = useDescribe();
  const mayChange = useMayChange();
  const residueText = useResidueText();
  const labColumns = useLabColumns();
  const reports = [...data.records(crop.id, 'lab')].reverse();
  const risk = residueRisk(data, crop.id);
  const columns: Column<Fact>[] = [
    ...labColumns,
    ...(reports.some((r) => mayChange('record', r))
      ? [{ key: 'change', label: t('action'), fixed: true, render: (r: Fact) => <ChangeEntry record={r} about={`${t('e_lab')} · ${r.localDate} · ${describe(r)}`} /> }]
      : []),
  ];
  return (
    <Card title={t('labReports')} note={t('labNote')}>
      {/* A running crop says this at the top of the page. */}
      {risk && crop.status === 'closed' && <p className="warning-note">{residueText(risk)}</p>}
      <DataTable columns={columns} rows={reports} rowKey={(r) => r.id} file={`lab-reports-${pondName}-${crop.stockingDate ?? crop.startDate}`} empty={t('noLab')} />
      <div className="buttons no-print">
        <AddLabReport crop={crop} pondName={pondName} />
      </div>
    </Card>
  );
}
