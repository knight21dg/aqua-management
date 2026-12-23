/**
 * The one list of business types and packs (blueprint §3). A new kind of business adds a type and a pack
 * here; nothing else that exists has to change.
 */
export const PACKS = [
  'core',
  'network',
  'farm_shrimp',
  'farm_fish',
  'nursery',
  'hatchery',
  'dealer',
  'distributor',
  'technician',
  'lab',
  'buyer',
  'harvest_services',
  'processing',
  'iot',
  'ai',
] as const;
export type Pack = (typeof PACKS)[number];

/** What can be switched on today. The others are chosen at sign-up and show "coming soon". */
export const BUILT: readonly Pack[] = ['core', 'network', 'farm_shrimp'];

/** What a company may say its work is, and the pack each choice brings. */
const TYPE_PACK = {
  shrimp_farm: 'farm_shrimp',
  fish_farm: 'farm_fish',
  nursery: 'nursery',
  hatchery: 'hatchery',
  feed_dealer: 'dealer',
  medicine_shop: 'dealer',
  distributor: 'distributor',
  technician: 'technician',
  lab: 'lab',
  buyer: 'buyer',
  harvest_services: 'harvest_services',
  processing: 'processing',
} as const satisfies Record<string, Pack>;
export type BusinessType = keyof typeof TYPE_PACK;
export const BUSINESS_TYPES = Object.keys(TYPE_PACK) as BusinessType[];

/** A company of one of these types starts with a farm and its ponds. */
export const FARM_TYPES: readonly BusinessType[] = ['shrimp_farm', 'fish_farm'];

/** The packs a company gets from its work, besides what every company has. */
export function packsOf(types: readonly string[]): Pack[] {
  const wanted = new Set<Pack>(['core', 'network']);
  for (const type of types) {
    if (Object.hasOwn(TYPE_PACK, type)) wanted.add(TYPE_PACK[type as BusinessType]);
  }
  return PACKS.filter((p) => wanted.has(p));
}

export interface PackRow {
  pack: string;
  enabled: boolean;
  locked: boolean;
}

export interface PackState {
  pack: Pack;
  on: boolean;
  /** Decided by Knight21 for the plan: the company cannot change it. */
  locked: boolean;
  /** False while the pack is only "coming soon". */
  built: boolean;
}

/**
 * The state of every pack of a company. A stored row is a decision; without one, a pack is on when the
 * company's work brings it. A pack that is not built is never on.
 */
export function packStates(types: readonly string[], rows: readonly PackRow[]): PackState[] {
  const fromWork = packsOf(types);
  return PACKS.map((pack) => {
    const row = rows.find((r) => r.pack === pack);
    const built = BUILT.includes(pack);
    const on = pack === 'core' || (built && (row ? row.enabled : fromWork.includes(pack)));
    return { pack, on, locked: pack === 'core' || (row?.locked ?? false), built };
  });
}

/** The pack an operation belongs to. Purchases, dealers and corrections serve every kind of business. */
export function packOfOperation(type: string, data: unknown): Pack {
  const kind = (data as { type?: unknown } | null)?.type;
  switch (type) {
    case 'record.create':
      return kind === 'receipt' || kind === 'count' ? 'core' : 'farm_shrimp';
    case 'money.create':
      return kind === 'dealer_payment' || kind === 'buyer_payment' ? 'core' : 'farm_shrimp';
    case 'record.void':
    case 'record.accept':
    case 'money.price':
    case 'money.void':
    case 'money.accept':
    case 'product.create':
    case 'product.update':
    case 'dealer.create':
      return 'core';
    default:
      return 'farm_shrimp';
  }
}
