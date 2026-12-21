/** The set-up form of a new company. The server checks every value again. */
import { BUSINESS_TYPES } from './company';

/** Square metres in one of each unit a farmer may type. The phone app uses the same. */
export const AREA_UNITS = { acre: 4046.86, cent: 40.4686, m2: 1 } as const;
export type AreaUnit = keyof typeof AREA_UNITS;
export const MAX_PONDS = 200;
const FARM_TYPES = ['shrimp_farm', 'fish_farm'];

export const isFarming = (types: readonly string[]) => types.some((t) => FARM_TYPES.includes(t));

/** Words people type after the number. Only those of the chosen unit: "50 cents" must never be read as 50 acres. */
const UNIT_WORDS: Record<AreaUnit, RegExp> = {
  acre: /\s*(acres?|ac|ఎకరం|ఎకరాలు)\.?$/i,
  cent: /\s*(cents?|సెంట్లు)\.?$/i,
  m2: /\s*(m2|m²|sq\.? ?m)\.?$/i,
};

/** Square metres to two places, or null if the text is not a usable pond size. */
export function parseArea(input: string, unit: AreaUnit): number | null {
  const text = input.trim().replace(UNIT_WORDS[unit], '').replace(',', '.');
  if (!/^\d+(\.\d*)?$|^\.\d+$/.test(text)) return null;
  const m2 = Math.round(Number(text) * AREA_UNITS[unit] * 100) / 100;
  return m2 >= 1 && m2 <= 1_000_000 ? m2 : null;
}

export interface SignupForm {
  company: string;
  types: string[];
  farm: string;
  species: string;
  count: string;
  unit: AreaUnit;
  /** The size of every pond that has none of its own. */
  size: string;
  /** Pond index to a size that differs. */
  sizes: Record<number, string>;
}

export const pondCount = (form: SignupForm) => (/^\d{1,3}$/.test(form.count) ? Math.min(Number(form.count), MAX_PONDS) : 0);

/** The first box that stops the form from being sent, so that the message can name it. */
export function signupProblem(form: SignupForm) {
  if (!form.company.trim()) return 'needCompany';
  if (!form.types.length) return 'needType';
  if (!isFarming(form.types)) return null;
  if (!form.farm.trim()) return 'needFarm';
  const count = Number(form.count);
  if (!Number.isInteger(count) || count < 1 || count > MAX_PONDS) return 'needCount';
  const bad = Array.from({ length: count }, (_, i) => form.sizes[i]?.trim() || form.size).some(
    (size) => parseArea(size, form.unit) === null,
  );
  return bad ? 'needSize' : null;
}

/** What to send, or null while something is missing. */
export function signupBody(form: SignupForm, language: string) {
  const types = BUSINESS_TYPES.filter((t) => form.types.includes(t));
  if (!form.company.trim() || !types.length) return null;
  const base = { companyName: form.company.trim(), businessTypes: types, language };
  if (!isFarming(types)) return base;
  const count = Number(form.count);
  if (!form.farm.trim() || !Number.isInteger(count) || count < 1 || count > MAX_PONDS) return null;
  const ponds = Array.from({ length: count }, (_, i) => parseArea(form.sizes[i]?.trim() || form.size, form.unit));
  if (ponds.includes(null)) return null;
  return {
    ...base,
    ...(types.includes('shrimp_farm') ? { species: form.species } : {}),
    farmName: form.farm.trim(),
    ponds: ponds.map((areaM2) => ({ areaM2 })),
  };
}
