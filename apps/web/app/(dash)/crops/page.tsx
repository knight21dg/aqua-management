'use client';

import { CropView, feedSeries, growthSeries, metricByKey, sideBySide } from '@aquaflow/farm';
import Link from 'next/link';
import { useState } from 'react';
import { Lines, Series } from '../../../components/charts';
import { useFarmData } from '../../../components/data';
import { FarmFilter, Figure, metricName, useNames } from '../../../components/domain';
import { Card, Choice, Column, DataTable, PageHead, Select } from '../../../components/ui';
import { useView } from '../../../components/view';
import { byUnit, forCsv } from '../../../lib/format';

const MAX = 3;
type Slot = 1 | 2 | 3;
type Stage = 'closed' | 'running' | 'all';
const SHOWN = ['days', 'abw', 'survival', 'fcr', 'costPerKg', 'profitPerAcre'] as const;

export default function CompareCrops() {
  const { t } = useView();
  const { data, views, today } = useFarmData();
  const names = useNames();
  const [stage, setStage] = useState<Stage>('closed');
  const [pondId, setPondId] = useState('');
  const [from, setFrom] = useState('');
  // A crop keeps its place, and so its colour, while others are added or removed.
  const [picked, setPicked] = useState<(string | null)[] | null>(null);
  const [baseId, setBaseId] = useState('');

  const matching = views.filter(
    (v) =>
      (stage === 'all' || v.summary.closed === (stage === 'closed')) &&
      (!pondId || v.pond.id === pondId) &&
      (!from || (v.crop.stockingDate ?? v.crop.startDate) >= from),
  );
  // Until the viewer chooses, the two newest matching crops are compared.
  const slots = picked ?? [matching[0]?.crop.id ?? null, matching[1]?.crop.id ?? null, null];
  const chosen = slots.flatMap((id, i) => {
    const view = views.find((v) => v.crop.id === id);
    return view ? [{ view, slot: (i + 1) as Slot }] : [];
  });
  const baseline = Math.max(0, chosen.findIndex((c) => c.view.crop.id === baseId));

  const toggle = (id: string) => {
    const next = [...slots];
    const at = next.indexOf(id);
    if (at >= 0) next[at] = null;
    else {
      const free = next.indexOf(null);
      if (free < 0) return;
      next[free] = id;
    }
    setPicked(next);
  };

  const series = (read: typeof growthSeries): Series[] =>
    chosen.map((c) => ({ name: names.crop(c.view), slot: c.slot, points: read(data, c.view) }));

  // A measure none of the chosen crops has (biomass once closed, for example) is left out.
  const rows = sideBySide(
    chosen.map((c) => c.view),
    baseline,
  ).filter((row) => row.cells.some((cell) => cell.value !== null));

  const columns: Column<CropView>[] = [
    {
      key: 'pick',
      label: t('compare'),
      render: (v) => {
        const on = slots.includes(v.crop.id);
        return (
          <input
            type="checkbox"
            aria-label={`${t('compare')} ${names.crop(v)}`}
            checked={on}
            disabled={!on && !slots.includes(null)}
            onChange={() => toggle(v.crop.id)}
          />
        );
      },
    },
    {
      key: 'crop',
      label: t('crop'),
      render: (v) => <Link href={`/crops/${v.crop.id}`}>{names.crop(v)}</Link>,
      csv: (v) => names.crop(v),
    },
    {
      key: 'stage',
      label: t('stage'),
      render: (v) => (v.summary.closed ? t('closed') : t('running')),
      csv: (v) => (v.summary.closed ? t('closed') : t('running')),
    },
    ...SHOWN.map((key): Column<CropView> => {
      const m = metricByKey(key);
      return {
        key,
        label: t(metricName(key)),
        align: 'right',
        render: (v) => <Figure metric={m} value={m.value(v)} view={v} />,
        csv: (v) => forCsv(m.unit, m.value(v)),
      };
    }),
  ];

  const ponds = [...new Map(views.map((v) => [v.pond.id, names.pond(v.pond)]))].sort((a, b) =>
    a[1].localeCompare(b[1]),
  );

  return (
    <>
      <PageHead title={t('navCrops')} note={t('compareNeed')}>
        <FarmFilter />
        <Choice<Stage>
          label={t('stage')}
          value={stage}
          onChange={setStage}
          options={[
            ['closed', t('closed')],
            ['running', t('running')],
            ['all', t('all')],
          ]}
        />
        <Select label={t('pond')} value={pondId} onChange={setPondId} options={[['', t('allPonds')], ...ponds]} />
        <label className="field">
          <span>{t('stockedFrom')}</span>
          <input type="date" value={from} max={today} onChange={(e) => setFrom(e.target.value)} />
        </label>
      </PageHead>

      <Card title={t('crops')}>
        <DataTable columns={columns} rows={matching} rowKey={(v) => v.crop.id} file={`crops-${today}`} />
      </Card>

      {chosen.length > 0 && (
        <>
          <Card title={t('compare')}>
            <div className="table-wrap">
              <table className="side">
                <thead>
                  <tr>
                    <th>{t('measure')}</th>
                    {chosen.map((c, i) => (
                      <th key={c.view.crop.id} className="right">
                        <i className={`key-line s${c.slot}`} /> {names.crop(c.view)}
                        <small>{c.view.summary.closed ? t('closed') : t('running')}</small>
                        <label className="baseline">
                          <input
                            type="radio"
                            name="baseline"
                            checked={i === baseline}
                            onChange={() => setBaseId(c.view.crop.id)}
                          />
                          {t('baseline')}
                        </label>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.metric.key}>
                      <th scope="row">{t(metricName(row.metric.key))}</th>
                      {row.cells.map((cell, i) => (
                        <td key={chosen[i]!.view.crop.id} className="right">
                          <Figure metric={row.metric} value={cell.value} view={chosen[i]!.view} />
                          {cell.change !== null && cell.change !== 0 && (
                            <small className={cell.verdict ?? ''}>
                              {cell.change > 0 ? '▲' : '▼'} {byUnit(row.metric.unit, Math.abs(cell.change))}
                              {cell.changePercent !== null && ` (${Math.abs(cell.changePercent).toFixed(1)}%)`}
                              {cell.verdict && ` ${t(cell.verdict)}`}
                            </small>
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="note">
              ≈ {t('estimateNote')} ! {t('incompleteNote')}
            </p>
          </Card>
          <Card title={t('growth')}>
            <Lines label={t('growth')} series={series(growthSeries)} xLabel={t('day')} />
          </Card>
          <Card title={`${t('feedByDay')} (kg)`}>
            <Lines label={t('feedByDay')} series={series(feedSeries)} xLabel={t('day')} />
          </Card>
        </>
      )}
    </>
  );
}
