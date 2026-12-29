/** What the owner has to act on, and the state of each pond and store. See web-dashboard.md §6. */
import type { CropView } from './compare';
import { byText, byTime, Dataset } from './dataset';
import { DeathAlert, deathAlerts } from './deaths';
import { dealerBalance, expiringPurchases } from './ledger';
import { ResidueRisk, residueRisk } from './medicine';
import { LowStock, lowStock, stockBook, StockBook } from './stock';
import type { Dealer, Fact, Farm, Money, Pond } from './types';
import { addDays, pondsMissingEntry, WaterAlert, waterAlerts } from './water';

/** In the order the owner should act. */
export const PRIORITIES = ['urgent', 'important', 'check'] as const;
export type Priority = (typeof PRIORITIES)[number];

interface Where {
  priority: Priority;
  /** Null when the matter belongs to the whole company. */
  farmId: string | null;
  pondId: string | null;
  cropId: string | null;
}

export type AttentionItem = Where &
  (
    | { kind: 'water'; alert: WaterAlert }
    | { kind: 'deaths'; alert: DeathAlert }
    | { kind: 'residue'; risk: ResidueRisk }
    | { kind: 'review'; id: string; entry: 'record' | 'money'; type: string; date: string; reason: string | null }
    | { kind: 'noEntry' }
    | { kind: 'lowStock'; low: LowStock }
    | { kind: 'expiry'; id: string; productId: string; expiryDate: string; batchNo: string | null; expired: boolean }
    | { kind: 'stockCost'; closedPaise: number; nowPaise: number }
    | { kind: 'unbought' }
  );

const KINDS: AttentionItem['kind'][] = ['water', 'deaths', 'residue', 'review', 'noEntry', 'lowStock', 'expiry', 'stockCost', 'unbought'];

/**
 * Everything waiting for the owner, most pressing first. `views` holds every crop; a `farmId` of '' means
 * all farms. Matters of the whole company are listed whichever farm is chosen.
 */
export function attentionList(
  data: Dataset,
  views: readonly CropView[],
  today: string,
  farmId = '',
  stock: StockBook = stockBook(data),
): AttentionItem[] {
  const atPond = (pondId: string | null, cropId: string | null, farm?: string | null): Omit<Where, 'priority'> => ({
    pondId,
    cropId,
    farmId: data.find('pond', pondId)?.farmId ?? farm ?? null,
  });
  const items: AttentionItem[] = [];

  for (const alert of waterAlerts(data, today)) {
    items.push({
      kind: 'water',
      priority: alert.severity === 'critical' ? 'urgent' : 'important',
      ...atPond(alert.pondId, data.activeCrop(alert.pondId)?.id ?? null),
      alert,
    });
  }

  for (const alert of deathAlerts(data, today)) {
    items.push({
      kind: 'deaths',
      priority: alert.severity === 'critical' ? 'urgent' : 'important',
      ...atPond(alert.pondId, alert.cropId),
      alert,
    });
  }

  for (const crop of data.crops) {
    const risk = crop.status === 'closed' ? null : residueRisk(data, crop.id);
    if (risk) items.push({ kind: 'residue', priority: 'urgent', ...atPond(crop.pondId, crop.id), risk });
  }

  const held = new Set(data.heldRecords.map((r) => r.id));
  const review = (entry: 'record' | 'money', row: Fact | Money) => {
    // A price points at its harvest or receipt, which knows the crop or farm.
    const record = entry === 'money' ? data.find('record', (row as Money).recordId) : undefined;
    const cropId = row.cropId ?? record?.cropId ?? null;
    items.push({
      kind: 'review',
      priority: 'important',
      ...atPond(data.find('crop', cropId)?.pondId ?? null, cropId, row.farmId ?? record?.farmId),
      id: row.id,
      entry,
      type: row.type,
      date: row.localDate,
      reason: row.reviewReason ?? null,
    });
  };
  for (const r of data.heldRecords) review('record', r);
  // A price held with its harvest or purchase is the same entry.
  for (const m of data.heldMoney) if (!m.recordId || !held.has(m.recordId)) review('money', m);

  for (const { pond, crop } of pondsMissingEntry(data, today)) {
    items.push({ kind: 'noEntry', priority: 'important', ...atPond(pond.id, crop.id) });
  }

  for (const low of lowStock(data, stock, today)) {
    items.push({ kind: 'lowStock', priority: 'important', ...atPond(null, null, low.farmId), low });
  }

  for (const e of expiringPurchases(data, today)) {
    items.push({
      kind: 'expiry',
      priority: e.expired ? 'important' : 'check',
      ...atPond(null, null, e.farmId),
      id: e.id,
      productId: e.productId,
      expiryDate: e.expiryDate,
      batchNo: e.batchNo,
      expired: e.expired,
    });
  }

  for (const v of views) {
    const s = v.summary;
    const where = atPond(v.pond.id, v.crop.id);
    if (s.stockCostNowPaise !== null) {
      items.push({
        kind: 'stockCost',
        priority: 'check',
        ...where,
        closedPaise: s.stockCostPaise,
        nowPaise: s.stockCostNowPaise,
      });
    }
    if (s.costIncomplete) items.push({ kind: 'unbought', priority: 'check', ...where });
  }

  return items
    .filter((i) => !farmId || i.farmId === null || i.farmId === farmId)
    .sort(
      (a, b) =>
        PRIORITIES.indexOf(a.priority) - PRIORITIES.indexOf(b.priority) || KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind),
    );
}

/** One word for a pond today, most pressing first. */
export const POND_STATES = ['danger', 'watch', 'noEntry', 'noReading', 'good', 'preparing', 'idle'] as const;
export type PondState = (typeof POND_STATES)[number];

export interface PondRow {
  pond: Pond;
  farm: Farm | undefined;
  /** The crop in the pond now, if any. */
  current: CropView | null;
  /** The current crop, or else the last one. */
  latest: CropView | null;
  state: PondState;
}

/** Every pond with its state. "Good" needs a water reading today or yesterday. */
export function pondRows(data: Dataset, views: readonly CropView[], today: string, farmId = ''): PondRow[] {
  const alerts = waterAlerts(data, today);
  const missing = new Set(pondsMissingEntry(data, today).map((m) => m.pond.id));
  const since = addDays(today, -1);
  return data.ponds
    .filter((p) => !farmId || p.farmId === farmId)
    .map((pond) => {
      const mine = views.filter((v) => v.pond.id === pond.id);
      const current = mine.find((v) => !v.summary.closed) ?? null;
      const state = ((): PondState => {
        if (!current) return 'idle';
        const water = alerts.filter((a) => a.pondId === pond.id);
        if (water.some((a) => a.severity === 'critical')) return 'danger';
        if (water.length) return 'watch';
        if (current.crop.status === 'preparation') return 'preparing';
        if (missing.has(pond.id)) return 'noEntry';
        return data.records(current.crop.id, 'water').some((r) => r.localDate >= since) ? 'good' : 'noReading';
      })();
      return { pond, farm: data.find('farm', pond.farmId), current, latest: current ?? mine[0] ?? null, state };
    });
}

/** What the company owes its dealers. Money paid in advance is shown apart and taken off the total. */
export function dealerDues(data: Dataset) {
  const dealers: { dealer: Dealer; paise: number }[] = data.dealers
    .map((dealer) => ({ dealer, paise: dealerBalance(data, dealer.id) }))
    .sort((a, b) => b.paise - a.paise || byText(a.dealer.name, b.dealer.name));
  const add = (list: number[]) => list.reduce((a, b) => a + b, 0);
  return {
    netPaise: add(dealers.map((d) => d.paise)),
    advancePaise: add(dealers.map((d) => Math.max(-d.paise, 0))),
    owedTo: dealers.filter((d) => d.paise > 0).length,
    dealers,
  };
}

/** The store of one farm, or of all farms, in a few figures. */
export function stockTotals(data: Dataset, stock: StockBook, today: string, farmId = '') {
  const lines = stock.lines.filter((l) => !farmId || l.farmId === farmId);
  const expiring = expiringPurchases(data, today).filter((e) => !farmId || e.farmId === farmId);
  const inStore = lines.filter((l) => l.quantity > 0);
  return {
    valuePaise: lines.reduce((sum, l) => sum + l.valuePaise, 0),
    /** A line is one product in one farm's store. */
    linesInStore: inStore.length,
    productsInStore: new Set(inStore.map((l) => l.productId)).size,
    linesShort: lines.filter((l) => l.shortQuantity > 0).length,
    low: lowStock(data, stock, today, farmId).length,
    expired: expiring.filter((e) => e.expired).length,
    expiringSoon: expiring.filter((e) => !e.expired).length,
  };
}

export interface PersonAtWork {
  id: string;
  newest: Fact;
  /** Entries dated today. */
  today: number;
}

/** Who made entries in the last seven days, whoever did the latest first. */
export function peopleAtWork(data: Dataset, today: string, farmId = ''): PersonAtWork[] {
  const since = addDays(today, -6);
  const people = new Map<string, PersonAtWork>();
  // Oldest first, so the last one seen is the newest.
  for (const r of data.activeRecords) {
    if (!r.createdBy || r.localDate < since) continue;
    const at = r.farmId ?? data.find('pond', data.find('crop', r.cropId)?.pondId)?.farmId;
    if (farmId && at !== farmId) continue;
    const before = people.get(r.createdBy)?.today ?? 0;
    people.set(r.createdBy, { id: r.createdBy, newest: r, today: before + (r.localDate === today ? 1 : 0) });
  }
  return [...people.values()].sort((a, b) => byTime(b.newest, a.newest));
}
