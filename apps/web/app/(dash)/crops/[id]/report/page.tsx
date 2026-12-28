'use client';

/** One crop on paper: with money for the farm itself, or without it for a buyer (HRV-04). */
import {
  costBreakdown,
  cropReport,
  Fact,
  feedSeries,
  FeedLine,
  growthSeries,
  HarvestLine,
  measureGroups,
  MedicineLine,
  metricByKey,
  pricesMissing,
  residueRisk,
  SQ_M_PER_ACRE,
  WaterLine,
} from '@aquaflow/farm';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Lines } from '../../../../../components/charts';
import { useFarmData } from '../../../../../components/data';
import { Figure, useMeasureName, useQuantity, useUnits } from '../../../../../components/domain';
import { ProductMark, useLabColumns } from '../../../../../components/medicine';
import { Card, Choice, Column, DataTable, PageHead, Section, Stat, Stats } from '../../../../../components/ui';
import { useView } from '../../../../../components/view';
import { decimals1, number, rupees, rupeesExact } from '../../../../../lib/format';

type Copy = 'own' | 'buyer';

export default function CropReportPage() {
  const { id } = useParams<{ id: string }>();
  const { t } = useView();
  const { company, demo, data, stock, today, allViews, can } = useFarmData();
  const measureName = useMeasureName();
  const quantity = useQuantity();
  const { show } = useUnits();
  const labColumns = useLabColumns();
  const [copy, setCopy] = useState<Copy>('own');

  const view = allViews.find((v) => v.crop.id === id);
  const file = view ? `crop-report-${view.pond.name}-${view.crop.stockingDate ?? view.crop.startDate}${copy === 'buyer' ? '-buyer' : ''}` : '';
  // The browser offers the page's title as the name of the PDF, so it is set for as long as printing takes.
  useEffect(() => {
    if (!file) return;
    let before = document.title;
    const start = () => {
      before = document.title;
      document.title = file;
    };
    const end = () => {
      document.title = before;
    };
    window.addEventListener('beforeprint', start);
    window.addEventListener('afterprint', end);
    return () => {
      window.removeEventListener('beforeprint', start);
      window.removeEventListener('afterprint', end);
    };
  }, [file]);

  if (!view) {
    return (
      <div className="center">
        <p>{t('notFound')}</p>
        <Link href="/">{t('navOverview')}</Link>
      </div>
    );
  }

  const { crop, pond, farm, summary } = view;
  const own = copy === 'own';
  const money = own && can('money.view');
  const report = cropReport(data, crop);
  const risk = residueRisk(data, crop.id);
  const known = (value: string | null | undefined) => value || '–';

  const facts: [string, string][] = [
    [t('farm'), [farm?.name, farm?.place].filter(Boolean).join(', ') || '–'],
    [t('area'), number(pond.areaM2 / SQ_M_PER_ACRE)],
    [t('species'), crop.species === 'black_tiger' ? t('blackTiger') : crop.species === 'vannamei' ? t('vannamei') : crop.species],
    [t('stockingDate'), known(crop.stockingDate)],
    [t('seedCount'), crop.plCount ? number(crop.plCount) : '–'],
    [t('hatchery'), known(crop.hatchery)],
  ];

  const harvestColumns: Column<HarvestLine>[] = [
    {
      key: 'date',
      label: t('date'),
      render: (h) => (
        <>
          {h.date}
          {h.final && <small>{t('d_final')}</small>}
        </>
      ),
      csv: (h) => h.date,
    },
    { key: 'kg', label: t('harvestKg'), align: 'right', render: (h) => decimals1(h.weightG / 1000), csv: (h) => h.weightG / 1000 },
    { key: 'count', label: t('countPerKg'), align: 'right', render: (h) => number(h.countPerKg), csv: (h) => h.countPerKg },
    ...(own ? [{ key: 'buyer', label: t('buyer'), render: (h: HarvestLine) => known(h.buyer), csv: (h: HarvestLine) => h.buyer }] : []),
    ...(money
      ? (
          [
            ['price', 'pricePerKg', 'pricePerKgPaise', rupeesExact],
            ['deductions', 'deductions', 'deductionsPaise', rupees],
            ['sale', 'saleAmount', 'salePaise', rupees],
          ] as const
        ).map(([key, label, field, format]): Column<HarvestLine> => ({
          key,
          label: t(label),
          align: 'right',
          render: (h) => (h[field] === null ? '–' : format(h[field])),
          csv: (h) => (h[field] === null ? null : h[field] / 100),
        }))
      : []),
  ];

  const amount = (m: MedicineLine) => {
    const q = quantity(m.productId, m.quantity);
    return `${q.quantity} ${q.unit}`;
  };
  const medicineColumns: Column<MedicineLine>[] = [
    { key: 'date', label: t('date'), render: (m) => m.date, csv: (m) => m.date },
    {
      key: 'product',
      label: t('product'),
      render: (m) => (
        <>
          {m.product?.name ?? '?'} {m.product && <ProductMark product={m.product} />}
        </>
      ),
      csv: (m) => [m.product?.name ?? '?', m.banned && t('bannedIs', { name: m.banned }), m.unknown && t('contentsMissing')].filter(Boolean).join(' · '),
    },
    { key: 'contents', label: t('contents'), render: (m) => known(m.product?.ingredients), csv: (m) => m.product?.ingredients ?? null },
    { key: 'quantity', label: t('quantity'), align: 'right', render: amount, csv: amount },
    {
      key: 'freeFrom',
      label: t('harvestFreeFrom'),
      render: (m) => (
        <>
          {known(m.freeFrom)}
          {m.early && <small className="short-cost">{t('harvestedEarly')}</small>}
        </>
      ),
      csv: (m) => (m.freeFrom && m.early ? `${m.freeFrom} · ${t('harvestedEarly')}` : m.freeFrom),
    },
    // Why it was given is the farm's own note.
    ...(own ? [{ key: 'reason', label: t('reason'), render: (m: MedicineLine) => known(m.reason), csv: (m: MedicineLine) => m.reason }] : []),
  ];

  const feedColumns: Column<FeedLine>[] = [
    { key: 'feed', label: t('e_feed'), render: (f) => f.name ?? t('feedUnnamed'), csv: (f) => f.name ?? t('feedUnnamed') },
    { key: 'kg', label: `${t('quantity')} (kg)`, align: 'right', render: (f) => decimals1(f.quantityG / 1000), csv: (f) => f.quantityG / 1000 },
  ];

  const range = (w: WaterLine) =>
    w.min !== null && w.max !== null ? `${number(w.min)} – ${number(w.max)}` : w.min !== null ? `≥ ${number(w.min)}` : w.max !== null ? `≤ ${number(w.max)}` : '–';
  const waterColumns: Column<WaterLine>[] = [
    { key: 'measure', label: t('measure'), render: (w) => t(`p_${w.parameter}`), csv: (w) => t(`p_${w.parameter}`) },
    { key: 'low', label: t('lowestAll'), align: 'right', render: (w) => number(w.low), csv: (w) => w.low },
    { key: 'high', label: t('highestAll'), align: 'right', render: (w) => number(w.high), csv: (w) => w.high },
    { key: 'range', label: t('farmLimits'), align: 'right', render: range, csv: range },
    {
      key: 'outside',
      label: t('readingsOutside'),
      align: 'right',
      render: (w) => (w.min === null && w.max === null ? '–' : t('ofReadings', { n: w.outside, total: w.readings })),
      csv: (w) => (w.min === null && w.max === null ? null : w.outside),
    },
  ];

  const labels = (key: string) => measureName(key, !summary.closed);
  const results = own
    ? measureGroups(view).filter((g) => money || g.group !== 'money')
    : [{ group: 'growth' as const, shown: (['days', 'harvested'] as const).map((key) => ({ metric: metricByKey(key), value: metricByKey(key).value(view) })).filter((x) => x.value !== null) }];

  return (
    <div className="report">
      <p className="back no-print">
        <Link href={`/crops/${crop.id}`}>← {t('backTo', { page: pond.name })}</Link>
      </p>
      <PageHead title={`${t('cropReport')} · ${pond.name}`} note={demo ? t('demoBadge') : company} />

      <div className="filters no-print">
        <Choice
          label={t('reportFor')}
          value={copy}
          onChange={setCopy}
          options={[
            ['own', t('copyOwn')],
            ['buyer', t('copyBuyer')],
          ]}
        />
        <button type="button" className="primary" onClick={() => window.print()}>
          {t('print')}
        </button>
      </div>

      {!own && <p className="note no-print">{t('copyBuyerNote')}</p>}
      {money && <p className="note">{t('copyOwnNote')}</p>}
      {!summary.closed && <p className="warning-note">{t('reportRunning', { date: today })}</p>}
      {report.held > 0 && <p className="warning-note">{t('reportHeld', { n: report.held })}</p>}
      {risk && (
        <p className="warning-note">
          {[
            risk.banned.length > 0 && t('saBannedGiven', { names: risk.banned.join(', ') }),
            risk.found !== null && t('saResidueFound', { found: risk.found }),
            own && t('saResidueDo'),
          ]
            .filter(Boolean)
            .join(' ')}
        </p>
      )}
      {own && (summary.finalSurvivalPercent ?? 0) > 100 && <p className="warning-note">{t('survivalOver')}</p>}
      {money && pricesMissing(report) && <p className="warning-note">{t('priceMissingNote')}</p>}
      {money && summary.costIncomplete && <p className="warning-note">{t('incompleteNote')}</p>}

      <Section title={t('aboutCrop')}>
        <Stats columns={3}>
          {facts.map(([label, value]) => (
            <Stat key={label} label={label} value={value} />
          ))}
        </Stats>
      </Section>

      {results
        .filter((g) => g.shown.length > 0)
        .map((g) => (
          <Section key={g.group} title={own ? t(`grp_${g.group}`) : t('harvestTotal')}>
            <Stats columns={3}>
              {g.shown.map(({ metric, value }) => (
                <Stat
                  key={metric.key}
                  label={`${labels(metric.key)}${!summary.closed && metric.estimatedWhileRunning ? ` (${t('estimate')})` : ''}`}
                  value={<Figure metric={metric} value={value} view={view} unit />}
                />
              ))}
              {g.group === 'feed' && <Stat label={t('deathsRecorded')} value={number(report.deaths)} />}
            </Stats>
          </Section>
        ))}

      <Card title={t('harvests')}>
        <DataTable columns={harvestColumns} rows={report.harvests} rowKey={(h) => h.id} file={`${file}-harvests`} empty={t('noHarvest')} />
      </Card>

      {money && (
        <Card title={t('costByCategory')}>
          <DataTable
            columns={[
              { key: 'category', label: t('type'), render: (c) => t(`c_${c.category}`), csv: (c) => t(`c_${c.category}`) },
              { key: 'amount', label: `${t('amount')} (₹)`, align: 'right', render: (c) => show('paise', c.paise), csv: (c) => c.paise / 100 },
            ]}
            rows={costBreakdown(data, stock, [crop.id])}
            rowKey={(c) => c.category}
            file={`${file}-costs`}
          />
        </Card>
      )}

      <Card title={t('labReports')}>
        <DataTable<Fact> columns={labColumns} rows={report.labs} rowKey={(r) => r.id} file={`${file}-lab`} empty={t('noLab')} />
      </Card>

      <Card title={t('medicinesGiven')} note={t('medicinesNote')}>
        <DataTable columns={medicineColumns} rows={report.medicines} rowKey={(m) => m.id} file={`${file}-medicines`} empty={t('noMedicine')} />
      </Card>

      <Card title={t('feedsUsed')}>
        <DataTable columns={feedColumns} rows={report.feeds} rowKey={(f) => f.name ?? ''} file={`${file}-feeds`} empty={t('noFeed')} />
      </Card>

      <Card title={t('water')} note={t('waterReportNote')}>
        <DataTable columns={waterColumns} rows={report.water} rowKey={(w) => w.parameter} file={`${file}-water`} empty={t('noWater')} />
      </Card>

      {own && (
        <div className="two">
          <Card title={t('growth')}>
            <Lines label={t('growth')} xLabel={t('day')} series={[{ name: t('m_abw'), slot: 1, points: growthSeries(data, view) }]} />
          </Card>
          <Card title={`${t('feedByDay')} (kg)`}>
            <Lines label={t('feedByDay')} xLabel={t('day')} series={[{ name: t('m_feed'), slot: 1, points: feedSeries(data, view) }]} />
          </Card>
        </div>
      )}

      <p className="note">{t('reportFrom', { date: today })}</p>
    </div>
  );
}
