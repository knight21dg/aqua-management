'use client';

/** Pieces that show farm facts, shared by several pages. */
import { CropView, Metric, Pond, WaterAlert } from '@aquaflow/farm';
import { byUnit, number } from '../lib/format';
import type { Key } from '../lib/i18n';
import { useFarmData } from './data';
import { Badge, Select } from './ui';
import { useView } from './view';

export const metricName = (key: string) => `m_${key}` as Key;

export function FarmFilter() {
  const { t } = useView();
  const { data, farmId, setFarmId } = useFarmData();
  if (data.farms.length < 2) return null;
  return (
    <Select
      label={t('farm')}
      value={farmId}
      onChange={setFarmId}
      options={[['', t('allFarms')], ...data.farms.map((f): [string, string] => [f.id, f.name])]}
    />
  );
}

/** "Pond 3" and, with several farms, which farm. */
export function useNames() {
  const { data } = useFarmData();
  return {
    pond: (pond: Pond) => (data.farms.length > 1 ? `${pond.name} · ${data.nameOf('farm', pond.farmId)}` : pond.name),
    crop: (v: CropView) => `${v.pond.name} · ${v.crop.stockingDate ?? v.crop.startDate}`,
  };
}

/** A figure with its marks: an estimate, or cost that is incomplete. */
export function Figure({
  metric,
  value,
  view,
}: {
  metric: Metric;
  value: number | null;
  view: CropView;
}) {
  const { t } = useView();
  if (value === null) return <span className="missing">–</span>;
  return (
    <>
      {byUnit(metric.unit, value)}
      {!view.summary.closed && metric.estimatedWhileRunning && (
        <abbr className="flag" title={t('estimate')}>
          ≈
        </abbr>
      )}
      {metric.fromCost && view.summary.costIncomplete && (
        <abbr className="flag" title={t('incompleteNote')}>
          !
        </abbr>
      )}
    </>
  );
}

export function PondStatus({ pondId, alerts }: { pondId: string; alerts: WaterAlert[] }) {
  const { t } = useView();
  const { data } = useFarmData();
  const mine = alerts.filter((a) => a.pondId === pondId);
  if (mine.some((a) => a.severity === 'critical')) return <Badge tone="critical">{t('danger')}</Badge>;
  if (mine.length) return <Badge tone="warning">{t('watch')}</Badge>;
  const crop = data.activeCrop(pondId);
  if (!crop || !data.records(crop.id, 'water').length) return <Badge tone="none">{t('noReading')}</Badge>;
  return <Badge tone="good">{t('good')}</Badge>;
}

export function useAlertText() {
  const { t } = useView();
  return (a: WaterAlert) => {
    const values = { value: number(a.value), limit: number(a.limit) };
    const what = a.breach === 'low' ? t('below', values) : a.breach === 'high' ? t('above', values) : t('swing', values);
    return `${t(`p_${a.parameter}`)}: ${what}`;
  };
}
