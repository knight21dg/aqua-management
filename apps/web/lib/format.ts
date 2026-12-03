/** Display only. Weights arrive in kg or g and money in paise. */
import type { Unit } from '@aquaflow/farm';

const fixed = (places: number) =>
  new Intl.NumberFormat('en-IN', { minimumFractionDigits: places, maximumFractionDigits: places });
const whole = fixed(0);
const one = fixed(1);
const twoFixed = fixed(2);
const two = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 });
const MINUS = '−';

const signed = (n: number, body: string) => (n < 0 && /[1-9]/.test(body) ? MINUS + body : body);

/** A number met on its own: only the decimals it has. */
export const number = (n: number) => signed(n, two.format(Math.abs(n)));
/** Columns of one kind keep the same decimals, so that they line up. */
export const decimals1 = (n: number) => signed(n, one.format(Math.abs(n)));
export const decimals2 = (n: number) => signed(n, twoFixed.format(Math.abs(n)));
export const rupees = (paise: number) => signed(paise, `₹${whole.format(Math.abs(paise) / 100)}`);
/** Prices and cost per kg keep paise, which matter at this size. */
export const rupeesExact = (paise: number) => signed(paise, `₹${twoFixed.format(Math.abs(paise) / 100)}`);

/** A value without its unit, for a table whose header names the unit. */
export function bare(unit: Unit, value: number): string {
  switch (unit) {
    case 'days':
      return signed(value, whole.format(Math.abs(value)));
    case 'paise':
      return signed(value, whole.format(Math.abs(value) / 100));
    case 'paisePerKg':
      return signed(value, twoFixed.format(Math.abs(value) / 100));
    case 'percent':
    case 'kg':
      return decimals1(value);
    case 'g':
    case 'gPerDay':
    case 'ratio':
      return decimals2(value);
  }
}

export function byUnit(unit: Unit, value: number): string {
  switch (unit) {
    case 'paise':
      return rupees(value);
    case 'paisePerKg':
      return rupeesExact(value);
    case 'percent':
      return `${bare(unit, value)}%`;
    case 'g':
    case 'gPerDay':
      return `${bare(unit, value)} g`;
    case 'kg':
      return `${bare(unit, value)} kg`;
    default:
      return bare(unit, value);
  }
}

export const clock = (at: Date) => at.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });

/** The raw number for a spreadsheet: money in rupees. */
export const forCsv = (unit: Unit, value: number | null) =>
  value === null ? null : unit === 'paise' || unit === 'paisePerKg' ? value / 100 : Math.round(value * 10000) / 10000;

/** Today in the viewer's own time zone, YYYY-MM-DD. */
export function localToday(now = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}
