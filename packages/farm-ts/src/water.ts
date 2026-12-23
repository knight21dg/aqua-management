/** Mirrors apps/mobile/lib/features/farm/domain/alerts.dart (OPS-04, NTF-03). */
import { Dataset, str } from './dataset';
import type { Crop, Pond } from './types';

export type Limits = Record<string, number>;

/** The water readings that can have a safe range, with the names of the limits. */
export const PARAMETERS = [
  { key: 'doMgL', min: 'doMin', max: null, critical: 'doCritical' },
  { key: 'ph', min: 'phMin', max: 'phMax', critical: null },
  { key: 'tempC', min: 'tempMin', max: 'tempMax', critical: null },
  { key: 'salinityPpt', min: 'salinityMin', max: 'salinityMax', critical: null },
  { key: 'ammoniaMgL', min: null, max: 'ammoniaMax', critical: null },
  { key: 'nitriteMgL', min: null, max: 'nitriteMax', critical: null },
  { key: 'alkalinityMgL', min: 'alkalinityMin', max: 'alkalinityMax', critical: null },
  { key: 'transparencyCm', min: 'transparencyMin', max: 'transparencyMax', critical: null },
] as const;

export type ParameterKey = (typeof PARAMETERS)[number]['key'];

/**
 * Starting limits, to be confirmed by an aqua technician. Ammonia (total) and nitrite follow Tamil Nadu
 * Agricultural University's shrimp pond table; the rest are from the developer document. Salinity and
 * alkalinity have none: what is safe differs from site to site, so the farm sets them.
 */
export const DEFAULT_LIMITS: Limits = {
  doMin: 4,
  doCritical: 3,
  phMin: 7.5,
  phMax: 8.5,
  phSwing: 0.5,
  tempMin: 26,
  tempMax: 32,
  ammoniaMax: 1,
  nitriteMax: 1,
  transparencyMin: 30,
  transparencyMax: 45,
};

export type Severity = 'warning' | 'critical';
export type Breach = 'low' | 'high' | 'swing';

export interface WaterAlert {
  pondId: string;
  parameter: ParameterKey;
  breach: Breach;
  severity: Severity;
  value: number;
  limit: number;
  date: string;
}

export const limitsOf = (data: Dataset, farmId: string): Limits => data.settings(farmId)?.limits ?? DEFAULT_LIMITS;

/** How one value stands against the limits. Null means within range, or no limit. */
export function checkValue(key: ParameterKey, value: number, limits: Limits) {
  const p = PARAMETERS.find((x) => x.key === key)!;
  const at = (name: string | null) => (name ? limits[name] : undefined);
  const critical = at(p.critical);
  const min = at(p.min);
  const max = at(p.max);
  const result = (breach: Breach, severity: Severity, limit: number) => ({ breach, severity, limit });
  if (critical !== undefined && value < critical) return result('low', 'critical', critical);
  if (min !== undefined && value < min) return result('low', 'warning', min);
  if (max !== undefined && value > max) return result('high', 'warning', max);
  return null;
}

export function addDays(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
}

/** Alerts follow from today's and yesterday's latest readings; a newer reading within range clears them. */
export function waterAlerts(data: Dataset, today: string): WaterAlert[] {
  const since = addDays(today, -1);
  const alerts: WaterAlert[] = [];
  for (const pond of data.ponds) {
    const crop = data.activeCrop(pond.id);
    if (!crop) continue;
    const limits = limitsOf(data, pond.farmId);
    // Newest first.
    const readings = data
      .records(crop.id, 'water')
      .filter((r) => r.localDate >= since)
      .reverse();

    for (const p of PARAMETERS) {
      const latest = readings.find((r) => r.data[p.key] != null);
      if (!latest) continue;
      const value = latest.data[p.key] as number;
      const found = checkValue(p.key, value, limits);
      if (found) alerts.push({ pondId: pond.id, parameter: p.key, value, date: latest.localDate, ...found });
    }

    // pH moving too far between the morning and evening of one day.
    const swing = limits.phSwing;
    if (swing === undefined) continue;
    const days = new Map<string, Record<string, number>>();
    for (const r of readings) {
      if (r.data.ph == null || r.data.session === 'other') continue;
      const day = days.get(r.localDate) ?? {};
      day[str(r, 'session')] = r.data.ph as number;
      days.set(r.localDate, day);
    }
    for (const [date, { morning, evening }] of days) {
      if (morning === undefined || evening === undefined) continue;
      const change = Math.round(Math.abs(evening - morning) * 100) / 100;
      if (change > swing) {
        alerts.push({
          pondId: pond.id,
          parameter: 'ph',
          breach: 'swing',
          severity: 'warning',
          value: change,
          limit: swing,
          date,
        });
        break; // The newest such day is enough.
      }
    }
  }
  // Critical first; otherwise pond order is kept.
  return alerts.sort((a, b) => Number(b.severity === 'critical') - Number(a.severity === 'critical'));
}

/** Ponds with a stocked crop and nothing recorded today. */
export function pondsMissingEntry(data: Dataset, today: string): { pond: Pond; crop: Crop }[] {
  const daily = ['feed', 'check_tray', 'water', 'mortality'];
  return data.ponds.flatMap((pond) => {
    const crop = data.activeCrop(pond.id);
    if (crop?.status !== 'stocked') return [];
    const entered = data.records(crop.id).some((r) => r.localDate === today && daily.includes(r.type));
    return entered ? [] : [{ pond, crop }];
  });
}
