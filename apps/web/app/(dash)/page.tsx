'use client';

import { CropView, dealerBalance, metricByKey, pondsMissingEntry, waterAlerts } from '@aquaflow/farm';
import Link from 'next/link';
import { useFarmData } from '../../components/data';
import { FarmFilter, Figure, metricName, PondStatus, useAlertText, useNames } from '../../components/domain';
import { Badge, Card, Column, DataTable, PageHead, Stat } from '../../components/ui';
import { useView } from '../../components/view';
import { number, rupees } from '../../lib/format';

const SHOWN = ['days', 'abw', 'survival', 'fcr', 'costPerKg', 'profit'] as const;

export default function Overview() {
  const { t } = useView();
  const { data, views, farmId, today } = useFarmData();
  const names = useNames();
  const alertText = useAlertText();

  const running = views.filter((v) => !v.summary.closed);
  const closed = views.filter((v) => v.summary.closed);
  const inFarm = new Set(data.ponds.filter((p) => !farmId || p.farmId === farmId).map((p) => p.id));
  const alerts = waterAlerts(data, today).filter((a) => inFarm.has(a.pondId));
  const missing = pondsMissingEntry(data, today).filter((m) => inFarm.has(m.pond.id));

  /** A total over the crops that have the figure, saying how many that is. */
  const total = (list: CropView[], pick: (v: CropView) => number | null, format: (n: number) => string) => {
    const values = list.flatMap((v) => pick(v) ?? []);
    return {
      value: values.length ? format(values.reduce((a, b) => a + b, 0)) : '–',
      note: values.length < list.length ? t('basedOn', { n: values.length, total: list.length }) : undefined,
    };
  };
  const short = running.concat(closed).some((v) => v.summary.costIncomplete);

  const columns: Column<CropView>[] = [
    {
      key: 'pond',
      label: t('pond'),
      render: (v) => <Link href={`/crops/${v.crop.id}`}>{names.pond(v.pond)}</Link>,
      csv: (v) => names.pond(v.pond),
    },
    { key: 'status', label: t('status'), render: (v) => <PondStatus pondId={v.pond.id} alerts={alerts} /> },
    ...SHOWN.map((key): Column<CropView> => {
      const m = metricByKey(key);
      return {
        key,
        label: t(key === 'profit' ? 'expectedProfit' : metricName(key)),
        align: 'right',
        render: (v) => <Figure metric={m} value={m.value(v)} view={v} />,
        csv: (v) => {
          const value = m.value(v);
          return value === null ? null : m.unit === 'paise' || m.unit === 'paisePerKg' ? value / 100 : value;
        },
      };
    }),
  ];

  return (
    <>
      <PageHead title={t('navOverview')} note={today}>
        <FarmFilter />
      </PageHead>

      <div className="stats">
        <Stat label={t('runningPonds')} value={number(running.length)} />
        <Stat label={t('biomass')} {...total(running, (v) => v.summary.biomassG, (g) => `≈ ${number(g / 1000)} kg`)} />
        <Stat label={t('costRunning')} {...total(running, (v) => v.summary.costPaise, rupees)} />
        <Stat label={t('expectedProfit')} {...total(running, (v) => v.summary.expectedProfitPaise, rupees)} />
        <Stat label={t('realisedProfit')} {...total(closed, (v) => v.summary.profitPaise, rupees)} />
        {/* Dealer accounts belong to the company, not to one farm. */}
        <Stat
          label={t('dealerDues')}
          value={rupees(data.dealers.reduce((sum, d) => sum + dealerBalance(data, d.id), 0))}
          note={farmId ? t('allFarms') : undefined}
        />
      </div>
      {short && <p className="warning-note">{t('incompleteNote')}</p>}

      <div className="two">
        <Card title={`${t('waterAlerts')} (${alerts.length})`}>
          {alerts.length === 0 ? (
            <p className="empty">{t('noAlerts')}</p>
          ) : (
            <ul className="alerts">
              {alerts.map((a) => {
                const pond = data.find('pond', a.pondId)!;
                const crop = data.activeCrop(a.pondId)!;
                return (
                  <li key={`${a.pondId}-${a.parameter}-${a.breach}`}>
                    <Badge tone={a.severity}>
                      {a.severity === 'critical' ? t('danger') : t('watch')}
                    </Badge>
                    <span>
                      <Link href={`/crops/${crop.id}`}>{names.pond(pond)}</Link>
                      <br />
                      {alertText(a)} <small>({a.date})</small>
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
        <Card title={`${t('missingEntry')} (${missing.length})`}>
          {missing.length === 0 ? (
            <p className="empty">{t('allEntered')}</p>
          ) : (
            <ul className="plain">
              {missing.map((m) => (
                <li key={m.pond.id}>
                  <Link href={`/crops/${m.crop.id}`}>{names.pond(m.pond)}</Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card title={t('runningPonds')} note={`≈ ${t('estimateNote')}`}>
        <DataTable columns={columns} rows={running} rowKey={(v) => v.crop.id} file={`ponds-${today}`} />
      </Card>
    </>
  );
}
