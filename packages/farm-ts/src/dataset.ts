import type { Change, Crop, Dealer, Fact, Farm, Money, Party, Plan, Pond, Product, Rows, Settings, VisitPlan } from './types';

/** Plain code-point order, which is how the phone's database sorts. */
export const byText = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/** Oldest first: farm date, then the moment, then the id. */
export const byTime = (a: Fact, b: Fact) =>
  byText(a.localDate, b.localDate) || byText(a.occurredAt, b.occurredAt) || byText(a.id, b.id);

function grouped<T>(rows: T[], key: (row: T) => string | null | undefined): Map<string, T[]> {
  const map = new Map<string, T[]>();
  for (const row of rows) {
    const k = key(row);
    if (!k) continue;
    const list = map.get(k);
    if (list) list.push(row);
    else map.set(k, [row]);
  }
  return map;
}

/** How the server marks the reason on an entry a supervisor refused. */
export const REFUSED = 'rejected: ';

/** One company's data, indexed for reading. Only counted ("active") facts are returned by queries. */
export class Dataset {
  readonly farms: Farm[];
  readonly ponds: Pond[];
  readonly products: Product[];
  readonly dealers: Dealer[];
  /** Everyone the company trades with, hidden ones too. */
  readonly parties: Party[];
  readonly crops: Crop[];
  /** Counted facts, oldest first. */
  readonly activeRecords: Fact[];
  readonly activeMoney: Money[];
  /** Held for the owner to decide. Not counted anywhere. Oldest first. */
  readonly heldRecords: Fact[];
  readonly heldMoney: Money[];
  /** The daily schedule, by time. */
  readonly plans: Plan[];
  /** Pond visits, by start. Only what this person may see. */
  readonly visits: VisitPlan[];
  /** Entries a supervisor refused. Their tasks are open again. */
  readonly refusedRecords: Fact[];

  private readonly index: { [E in keyof Rows]: Map<string, Rows[E]> };
  private readonly recordsByCrop: Map<string, Fact[]>;
  private readonly moneyByCrop: Map<string, Money[]>;
  private readonly cropsByPond: Map<string, Crop[]>;

  /** Later changes to the same row replace earlier ones. */
  constructor(changes: readonly Change[]) {
    const index = {
      farm: new Map(),
      pond: new Map(),
      crop: new Map(),
      record: new Map(),
      money: new Map(),
      product: new Map(),
      dealer: new Map(),
      party: new Map(),
      settings: new Map(),
      plan: new Map(),
      alert: new Map(),
      visit: new Map(),
    } as Dataset['index'];
    for (const c of changes) (index[c.entity] as Map<string, unknown> | undefined)?.set(c.data.id, c.data);
    this.index = index;

    const byName = (a: { name: string; id: string }, b: { name: string; id: string }) =>
      byText(a.name, b.name) || byText(a.id, b.id);
    this.farms = [...index.farm.values()].filter((f) => !f.deleted).sort(byName);
    this.ponds = [...index.pond.values()]
      .filter((p) => !p.deleted)
      .sort((a, b) => byText(a.createdAt ?? a.name, b.createdAt ?? b.name) || byText(a.id, b.id));
    this.products = [...index.product.values()].sort(byName);
    this.dealers = [...index.dealer.values()].sort(byName);
    this.parties = [...index.party.values()].sort(byName);
    // Newest first.
    this.crops = [...index.crop.values()].sort((a, b) => byText(b.startDate, a.startDate) || byText(b.id, a.id));
    this.activeRecords = [...index.record.values()].filter((r) => r.status === 'active').sort(byTime);
    this.activeMoney = [...index.money.values()].filter((m) => m.status === 'active').sort(byTime);
    this.heldRecords = [...index.record.values()].filter((r) => r.status === 'review').sort(byTime);
    this.heldMoney = [...index.money.values()].filter((m) => m.status === 'review').sort(byTime);
    this.plans = [...index.plan.values()].filter((p) => !p.deleted).sort((a, b) => byText(a.time, b.time) || byText(a.id, b.id));
    this.visits = [...index.visit.values()].sort((a, b) => byText(a.startDate, b.startDate) || byText(a.id, b.id));
    this.refusedRecords = [...index.record.values()]
      .filter((r) => r.status === 'void' && r.reviewReason?.startsWith(REFUSED))
      .sort(byTime);
    this.recordsByCrop = grouped(this.activeRecords, (r) => r.cropId);
    this.moneyByCrop = grouped(this.activeMoney, (m) => m.cropId);
    this.cropsByPond = grouped(this.crops, (c) => c.pondId);
  }

  /** The server's open alert for what a reading shows, if it has raised one yet. */
  openAlert(of: { pondId: string; parameter: string; breach: string }): Rows['alert'] | undefined {
    return [...this.index.alert.values()].find(
      (a) => !a.clearedAt && a.pondId === of.pondId && a.parameter === of.parameter && a.breach === of.breach,
    );
  }

  find<E extends keyof Rows>(entity: E, id: string | null | undefined): Rows[E] | undefined {
    return id ? (this.index[entity] as Map<string, Rows[E]>).get(id) : undefined;
  }

  records(cropId: string, type?: string): Fact[] {
    const all = this.recordsByCrop.get(cropId) ?? [];
    return type ? all.filter((r) => r.type === type) : all;
  }

  latest(cropId: string, type: string): Fact | undefined {
    return this.records(cropId, type).at(-1);
  }

  money(cropId: string, type?: string): Money[] {
    const all = this.moneyByCrop.get(cropId) ?? [];
    return type ? all.filter((m) => m.type === type) : all;
  }

  cropsOf(pondId: string): Crop[] {
    return this.cropsByPond.get(pondId) ?? [];
  }

  activeCrop(pondId: string): Crop | undefined {
    return this.cropsOf(pondId).find((c) => c.status !== 'closed');
  }

  /** A closed crop can be opened again only while its pond has no newer crop. The server checks too. */
  canReopen(crop: Crop): boolean {
    return (
      crop.status === 'closed' &&
      !this.activeCrop(crop.pondId) &&
      !this.cropsOf(crop.pondId).some((c) => c.startDate > crop.startDate)
    );
  }

  settings(farmId: string): Settings | undefined {
    return this.index.settings.get(farmId);
  }

  nameOf(entity: 'farm' | 'pond' | 'product' | 'dealer', id: string | null | undefined): string {
    return this.find(entity, id)?.name ?? '?';
  }
}

/** Reads a number the server has already validated. */
export const num = (fact: Fact, key: string): number => fact.data[key] as number;
export const str = (fact: Fact, key: string): string => fact.data[key] as string;
