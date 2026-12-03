'use client';

import { CropView, feedSeries, growthSeries, metricByKey, sideBySide, verdicts } from '@aquaflow/farm';
import { useState } from 'react';
import { Lines, Series } from '../../../components/charts';
import { useFarmData } from '../../../components/data';
import { Figure, Meanings, metricHelp, metricName, PondName, useNames, useUnits } from '../../../components/domain';
import { Card, Choice, Column, DataTable, PageHead, Select, TableWrap } from '../../../components/ui';
import { useView } from '../../../components/view';
import { bare, forCsv } from '../../../lib/format';

type Slot = 1 | 2 | 3;
type Stage = 'closed' | 'running' | 'all';
/** What the answer leads with. */
const LEADING = ['profitPerAcre', 'costPerKg', 'fcr'];
const SHOWN = ['days', 'abw', 'survival', 'fcr', 'costPerKg', 'profitPerAcre'] as const;

export default function CompareCrops() {
  const { t } = useView();
  const { data, views, today } = useFarmData();
  const names = useNames();
  const { metricHead, show } = useUnits();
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
  const base = chosen[baseline]?.view;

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

  const compared = sideBySide(
    chosen.map((c) => c.view),
    baseline,
  );
  // A measure none of the chosen crops has (biomass once closed, for example) is left out.
  const rows = compared.filter((row) => row.cells.some((cell) => cell.value !== null));
  const stageName = (v: CropView) => (v.summary.closed ? t('closed') : t('running'));

  /** How one compared crop differs from the baseline: the measures that matter most, then the count. */
  const difference = (view: CropView, index: number) => {
    if (view.summary.closed !== base!.summary.closed) return <p>{t('ansNoJudge')}</p>;
    const { better, worse } = verdicts(compared, index);
    const judged = better.length + worse.length;
    if (!judged) return <p>{t('ansNoDiff')}</p>;
    const leading = LEADING.flatMap((key) => {
      const row = compared.find((r) => r.metric.key === key);
      const cell = row?.cells[index];
      const other = row?.cells[baseline];
      return row && cell?.verdict && other?.value != null && cell.value != null ? [{ row, cell, other: other.value }] : [];
    });
    return (
      <>
        <ul>
          {leading.map(({ row, cell, other }) => (
            <li key={row.metric.key}>
              {t(metricName(row.metric.key))}: {t('against', { value: show(row.metric.unit, cell.value!), base: show(row.metric.unit, other) })}
              {' · '}
              <strong className={cell.verdict!}>{t(cell.verdict!)}</strong>
            </li>
          ))}
        </ul>
        <p>
          {!better.length
            ? t('worseAll', { n: judged })
            : !worse.length
              ? t('betterAll', { n: judged })
              : t('mixed', { n: judged, better: better.length, worse: worse.length })}
        </p>
      </>
    );
  };

  const columns: Column<CropView>[] = [
    {
      key: 'crop',
      label: t('crop'),
      render: (v) => {
        const on = slots.includes(v.crop.id);
        return (
          <span className="pick">
            <input
              type="checkbox"
              aria-label={`${t('compare')} ${names.crop(v)}`}
              checked={on}
              disabled={!on && !slots.includes(null)}
              onChange={() => toggle(v.crop.id)}
            />
            <PondName pond={v.pond} href={`/crops/${v.crop.id}`} under={v.crop.stockingDate ?? v.crop.startDate} />
          </span>
        );
      },
      csv: (v) => names.crop(v),
    },
    { key: 'stage', label: t('stage'), render: stageName, csv: stageName },
    ...SHOWN.map((key): Column<CropView> => {
      const m = metricByKey(key);
      return {
        key,
        label: metricHead(m),
        align: 'right',
        // Estimates and final results are not sorted into one order.
        fixed: stage === 'all' && m.estimatedWhileRunning,
        render: (v) => <Figure metric={m} value={m.value(v)} view={v} mark={stage === 'all'} />,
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

      <section className="card answer" aria-live="polite">
        <h2>{t('answer')}</h2>
        {chosen.length < 2 ? (
          <p className="empty">{t('ansPick')}</p>
        ) : (
          chosen.map((c, i) =>
            i === baseline ? null : (
              <div key={c.view.crop.id}>
                <h3>{t('ansAgainst', { crop: names.crop(c.view), base: names.crop(base!) })}</h3>
                {difference(c.view, i)}
              </div>
            ),
          )
        )}
      </section>

      <Card title={t('pickCrops')} note={stage === 'running' ? t('runningNote') : undefined}>
        <DataTable columns={columns} rows={matching} rowKey={(v) => v.crop.id} file={`crops-${today}`} />
      </Card>

      {chosen.length > 0 && (
        <>
          <Card title={t('sideTitle')} note={t('sideNote')}>
            <TableWrap>
              <table className="side">
                <thead>
                  <tr>
                    <th>{t('measure')}</th>
                    {chosen.map((c, i) => (
                      <th key={c.view.crop.id} className="right">
                        <i className={`key-line s${c.slot}`} /> {names.crop(c.view)}
                        <small>{stageName(c.view)}</small>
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
                      <th scope="row">{metricHead(row.metric)}</th>
                      {row.cells.map((cell, i) => (
                        <td key={chosen[i]!.view.crop.id} className="right">
                          <Figure metric={row.metric} value={cell.value} view={chosen[i]!.view} mark />
                          {cell.change !== null && cell.change !== 0 && (
                            <small className={cell.verdict ?? ''}>
                              {t(cell.change > 0 ? 'higherBy' : 'lowerBy', {
                                value:
                                  row.metric.unit === 'days'
                                    ? show('days', Math.abs(cell.change))
                                    : bare(row.metric.unit, Math.abs(cell.change)),
                              })}
                              {cell.changePercent !== null && ` (${Math.abs(cell.changePercent).toFixed(1)}%)`}
                              {cell.verdict && <strong> · {t(cell.verdict)}</strong>}
                            </small>
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableWrap>
            <Meanings metrics={rows.map((r) => [t(metricName(r.metric.key)), metricHelp(r.metric.key)] as const)} />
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
