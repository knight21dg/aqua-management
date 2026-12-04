/** What the company page and the admin page show of a company. */
import type { Key } from './i18n';

export const BUSINESS_TYPES = [
  'shrimp_farm', 'fish_farm', 'hatchery', 'nursery', 'feed_dealer', 'medicine_shop',
  'distributor', 'technician', 'lab', 'buyer', 'harvest_services', 'processing',
] as const;

export const PLANS = ['free', 'standard', 'pro', 'dealer'] as const;

export interface PackState {
  pack: string;
  on: boolean;
  locked: boolean;
  built: boolean;
}

export const typeName = (type: string) => `bt_${type}` as Key;
export const packName = (pack: string) => `pk_${pack}` as Key;

/** The pack a kind of business asks for, where the names differ. */
const PACK_OF: Record<string, string> = {
  shrimp_farm: 'farm_shrimp',
  fish_farm: 'farm_fish',
  feed_dealer: 'dealer',
  medicine_shop: 'dealer',
};

/** Whether the company's work asks for this pack. */
export const asksFor = (types: readonly string[], pack: string) => types.some((t) => (PACK_OF[t] ?? t) === pack);

/** The API's error codes, as reasons the page can say. */
const REASONS: Record<string, string> = {
  PACK_LOCKED: 'pack_locked',
  PACK_UNAVAILABLE: 'pack_unavailable',
  FORBIDDEN: 'forbidden',
  VALIDATION_FAILED: 'invalid',
};

export type Changed = { ok: true } | { ok: false; reason: string };

/** One change sent to this web server; says why when it is not accepted. */
export async function change(path: string, body: object, method: 'POST' | 'PUT' = 'POST'): Promise<Changed> {
  try {
    const response = await fetch(path, {
      method,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (response.ok) return { ok: true };
    const code = ((await response.json().catch(() => null)) as { code?: string } | null)?.code ?? '';
    return { ok: false, reason: REASONS[code] ?? 'unreachable' };
  } catch {
    return { ok: false, reason: 'unreachable' };
  }
}
