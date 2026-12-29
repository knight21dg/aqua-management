/** The history behind a figure: which entries, of which ponds. */
import type { Dataset, Fact, ParameterKey, Pond, PondState } from '@aquaflow/farm';
import { PARAMETERS } from '@aquaflow/farm';
import type { Key } from './i18n';

export const REGISTERS = {
  water: { title: 'regWater', types: ['water'] },
  feed: { title: 'regFeed', types: ['feed', 'check_tray'] },
  growth: { title: 'regGrowth', types: ['sampling'] },
  deaths: { title: 'regDeaths', types: ['mortality', 'survival'] },
  medicine: { title: 'regMedicine', types: ['treatment', 'issue'] },
  lab: { title: 'regLab', types: ['lab'] },
  harvest: { title: 'regHarvest', types: ['harvest'] },
} as const satisfies Record<string, { title: Key; types: readonly string[] }>;
export type Register = keyof typeof REGISTERS;

export const isRegister = (name: string | null): name is Register => !!name && name in REGISTERS;
export const isParameter = (name: string | null): name is ParameterKey => PARAMETERS.some((p) => p.key === name);

/** The address of a register, for a link on a figure. */
export function recordsHref(show: Register, only: { read?: ParameterKey; pond?: string; month?: string } = {}): string {
  const query = new URLSearchParams({ show });
  if (only.read) query.set('read', only.read);
  if (only.pond) query.set('pond', only.pond);
  if (only.month) query.set('month', only.month);
  return `/records?${query}`;
}

/** The running ponds behind a count. */
export const POND_STATES = {
  good: { title: 'pondsGood', states: ['good'] },
  issue: { title: 'pondsIssue', states: ['danger', 'watch'] },
  unknown: { title: 'pondsUnread', states: ['noEntry', 'noReading'] },
} as const satisfies Record<string, { title: Key; states: readonly PondState[] }> as Record<
  'good' | 'issue' | 'unknown',
  { title: Key; states: readonly PondState[] }
>;
export type PondsIn = keyof typeof POND_STATES;
export const pondsHref = (show: PondsIn) => `/records?show=${show}`;

export const productHref = (productId: string, farmId: string) => `/records?${new URLSearchParams({ product: productId, farm: farmId })}`;

export const recordsByHref = (userId: string) => `/records?by=${encodeURIComponent(userId)}`;

export interface Entry {
  record: Fact;
  /** None for what happens in the store. */
  pond?: Pond;
}

const at = (e: Entry) => `${e.record.localDate}${e.record.occurredAt}`;
const newest = (a: Entry, b: Entry) => (at(a) < at(b) ? 1 : at(a) > at(b) ? -1 : 0);

/** The entries of a register over all crops of the ponds, newest first. */
export function registerRows(
  data: Dataset,
  show: Register,
  { farmId = '', pondId = '', month = '', read }: { farmId?: string; pondId?: string; month?: string; read?: ParameterKey } = {},
): Entry[] {
  const types: readonly string[] = REGISTERS[show].types;
  return data.ponds
    .filter((p) => (!farmId || p.farmId === farmId) && (!pondId || p.id === pondId))
    .flatMap((pond) =>
      data.cropsOf(pond.id).flatMap((crop) =>
        data
          .records(crop.id)
          .filter((r) => types.includes(r.type) && r.localDate.startsWith(month) && (!read || r.data[read] != null))
          .map((record) => ({ record, pond })),
      ),
    )
    .sort(newest);
}

/** Everything that happened to one product in the store of one farm, newest first. */
export function productRows(data: Dataset, productId: string, farmId: string): Entry[] {
  return data.activeRecords
    .filter((r) => r.data.productId === productId)
    .map((record) => ({ record, pond: data.find('pond', data.find('crop', record.cropId)?.pondId) }))
    .filter((e) => (e.record.farmId ?? e.pond?.farmId) === farmId)
    .sort(newest);
}

/** Everything one person entered, newest first. */
export function rowsBy(data: Dataset, userId: string): Entry[] {
  return data.activeRecords
    .filter((r) => r.createdBy === userId)
    .map((record) => ({ record, pond: data.find('pond', data.find('crop', record.cropId)?.pondId) }))
    .sort(newest);
}
