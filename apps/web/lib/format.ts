/** Display only. Weights arrive in kg or g and money in paise. */
import type { Unit } from '@aquaflow/farm';

const whole = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });
const two = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 });
const short = new Intl.NumberFormat('en-IN', { notation: 'compact', maximumFractionDigits: 1 });
const MINUS = '−';

const signed = (n: number, body: string) => (n < 0 && /[1-9]/.test(body) ? MINUS + body : body);

export const number = (n: number) => signed(n, two.format(Math.abs(n)));
export const rupees = (paise: number) => signed(paise, `₹${whole.format(Math.abs(paise) / 100)}`);
/** Prices and cost per kg keep paise, which matter at this size. */
export const rupeesExact = (paise: number) => signed(paise, `₹${two.format(Math.abs(paise) / 100)}`);
/** For axis ticks: ₹1.2L. */
export const rupeesShort = (paise: number) => signed(paise, `₹${short.format(Math.abs(paise) / 100)}`);

export function byUnit(unit: Unit, value: number): string {
  switch (unit) {
    case 'days':
      return whole.format(value);
    case 'g':
      return `${number(value)} g`;
    case 'gPerDay':
      return `${number(value)} g`;
    case 'percent':
      return `${number(value)}%`;
    case 'kg':
      return `${number(value)} kg`;
    case 'ratio':
      return number(value);
    case 'paisePerKg':
      return rupeesExact(value);
    case 'paise':
      return rupees(value);
  }
}

/** The raw number for a spreadsheet: money in rupees. */
export const forCsv = (unit: Unit, value: number | null) =>
  value === null ? null : unit === 'paise' || unit === 'paisePerKg' ? value / 100 : Math.round(value * 10000) / 10000;

/** Today in the viewer's own time zone, YYYY-MM-DD. */
export function localToday(now = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}
