/** The rows the API sends on /sync/pull (see apps/api/src/modules/sync/wire.ts). */

export interface Farm {
  id: string;
  name: string;
  place?: string | null;
  deleted?: boolean;
}

export interface Pond {
  id: string;
  farmId: string;
  name: string;
  areaM2: number;
  createdAt?: string;
  deleted?: boolean;
}

export interface Crop {
  id: string;
  pondId: string;
  species: string;
  status: 'preparation' | 'stocked' | 'harvested' | 'closed';
  startDate: string;
  stockingDate?: string | null;
  plCount?: number | null;
  hatchery?: string | null;
  /** Stock cost fixed when the crop closed: record id to [paise, quantity without a purchase]. */
  frozenStock?: Record<string, [number, number]> | null;
}

/** A daily or stock fact. `data` depends on `type`. */
export interface Fact {
  id: string;
  cropId?: string | null;
  farmId?: string | null;
  type: string;
  localDate: string;
  occurredAt: string;
  data: Record<string, unknown>;
  status: string;
  /** Why the server holds a row whose status is "review", or why an entry was refused. */
  reviewReason?: string | null;
  createdBy?: string | null;
  /** Who made it, as colleagues see them. Absent on an entry not yet sent. */
  author?: { name: string | null; role: string | null; ref: string } | null;
  /** When a supervisor checked it. */
  verifiedAt?: string | null;
}

/** One line of a pond's daily schedule. */
export interface Plan {
  id: string;
  pondId: string;
  type: string;
  slot: string;
  /** HH:MM in the farm's time. */
  time: string;
  graceMinutes: number;
  needsCheck: boolean;
  deleted?: boolean;
}

/** A money fact. A harvest's or purchase's price points at its record. */
export interface Money extends Fact {
  recordId?: string | null;
}

export interface Product {
  id: string;
  name: string;
  type: string;
  unit: string;
  /** At or below this many thousandths of the unit, a farm's store is low. */
  minQuantity?: number | null;
  /** What is inside, as the label says. Checked against the banned list. */
  ingredients?: string | null;
}

export interface Dealer {
  id: string;
  name: string;
  mobile?: string | null;
  /** Hidden from pickers; keeps its history and what is owed. */
  hidden?: boolean;
}

export const PARTY_KINDS = ['farmer', 'dealer', 'supplier', 'buyer', 'lab', 'technician', 'other'] as const;
export type PartyKind = (typeof PARTY_KINDS)[number];

/** Anyone the company trades with (blueprint 5.2). Dealers and suppliers are also sent as `Dealer`. */
export interface Party {
  id: string;
  kind: PartyKind;
  name: string;
  mobile?: string | null;
  village?: string | null;
  gstin?: string | null;
  /** Positive: the company owes the party. Negative: the party owes the company. Set when the party is added. */
  openingBalancePaise: number;
  creditLimitPaise?: number | null;
  hidden: boolean;
}

export interface Settings {
  id: string;
  farmId: string;
  reminderTime?: string | null;
  limits?: Record<string, number>;
}

/** A water alert the server keeps: who has seen it, and when it cleared. */
export interface StoredAlert {
  id: string;
  pondId: string;
  cropId: string;
  parameter: string;
  breach: string;
  severity: string;
  value: number;
  limit: number;
  date: string;
  raisedAt: string;
  clearedAt: string | null;
  ackedAt: string | null;
  ackedBy: string | null;
}

/** One day of a plan that was done. */
export interface VisitDone {
  date: string;
  found: string;
  advice?: string | null;
  doneAt: string;
  doneBy: string;
  author?: Fact['author'];
}

/** Someone goes to a pond on a few days, usually because of an alert. */
export interface VisitPlan {
  id: string;
  pondId: string;
  alertId?: string | null;
  reason: string;
  personId: string;
  person?: Fact['author'];
  startDate: string;
  /** How long it goes on, from the first day. */
  days: number;
  /** 1 is daily, 2 every other day. */
  every: number;
  status: 'open' | 'solved' | 'cancelled';
  closedOn?: string | null;
  /** Who planned it. */
  author?: Fact['author'];
  done: VisitDone[];
}

/** Someone who can be sent to these ponds. */
export interface Visitor {
  id: string;
  name: string | null;
  role: string;
  ref: string;
  ponds: string[];
}

export interface Rows {
  alert: StoredAlert;
  farm: Farm;
  pond: Pond;
  crop: Crop;
  record: Fact;
  money: Money;
  product: Product;
  dealer: Dealer;
  party: Party;
  settings: Settings;
  plan: Plan;
  visit: VisitPlan;
}

export type Change = { [E in keyof Rows]: { entity: E; data: Rows[E] } }[keyof Rows];
