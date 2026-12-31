/**
 * Which pages and actions are offered to a person. This only chooses what to show: the server checks every
 * request again and never sends what a person may not see.
 */
import type { Fact } from '@aquaflow/farm';
import type { Key } from './i18n';

export const PERMISSIONS = [
  'company.manage', 'farm.view', 'farm.manage', 'crop.manage', 'entry.create', 'entry.correct', 'lab.add', 'limits.manage', 'task.manage', 'visit.manage', 'stock.manage',
  'money.view', 'money.edit', 'staff.manage', 'audit.view',
] as const;
export type Permission = (typeof PERMISSIONS)[number];
export type Can = (permission: Permission) => boolean;

export interface Page {
  href: string;
  label: Key;
  group: Key;
  open: (can: Can) => boolean;
  /** Belongs to the shrimp farm pack: gone while the company has it off. */
  farm?: boolean;
}

export const FARM_PACK = 'farm_shrimp';

const money = (can: Can) => can('money.view');

export const PAGES: Page[] = [
  { href: '/', farm: true, label: 'navHome', group: 'grpMonitor', open: () => true },
  { href: '/today', farm: true, label: 'navToday', group: 'grpWork', open: (can) => can('entry.create') || can('entry.correct') },
  { href: '/review', farm: true, label: 'navReview', group: 'grpWork', open: (can) => can('entry.correct') || can('money.edit') },
  {
    href: '/alerts',
    farm: true,
    label: 'navAlerts',
    group: 'grpWork',
    open: (can) => can('entry.create') || can('entry.correct') || can('farm.manage') || can('task.manage'),
  },
  { href: '/visits', farm: true, label: 'navVisits', group: 'grpWork', open: (can) => can('visit.manage') || can('entry.create') },
  { href: '/records', farm: true, label: 'navRecords', group: 'grpWork', open: () => true },
  { href: '/monthly', farm: true, label: 'navMonthly', group: 'grpWork', open: () => true },
  { href: '/setup', farm: true, label: 'navSetup', group: 'grpWork', open: (can) => can('crop.manage') || can('farm.manage') },
  { href: '/ponds', farm: true, label: 'navPonds', group: 'grpCompare', open: money },
  { href: '/crops', farm: true, label: 'navCrops', group: 'grpCompare', open: money },
  { href: '/farms', farm: true, label: 'navFarms', group: 'grpCompare', open: money },
  { href: '/money', label: 'navMoney', group: 'grpBusiness', open: money },
  { href: '/parties', label: 'navParties', group: 'grpBusiness', open: money },
  { href: '/stock', label: 'navStock', group: 'grpBusiness', open: (can) => can('stock.manage') || can('money.view') },
  { href: '/team', label: 'navTeam', group: 'grpBusiness', open: (can) => can('staff.manage') },
  { href: '/history', label: 'navHistory', group: 'grpBusiness', open: (can) => can('audit.view') },
  { href: '/company', label: 'navCompany', group: 'grpBusiness', open: () => true },
  { href: '/settings', label: 'navSettings', group: 'grpBusiness', open: () => true },
];

const shown = (page: Page, packs: readonly string[]) => !page.farm || packs.includes(FARM_PACK);

/** The pages in this person's menu: what the role works with, of what the company has switched on. */
export const menuPages = (can: Can, packs: readonly string[]) => PAGES.filter((p) => shown(p, packs) && p.open(can));

/** A crop's own page is open to everyone who can see the crop. */
export function mayOpen(path: string, can: Can, packs: readonly string[]) {
  if (path.startsWith('/crops/')) return packs.includes(FARM_PACK);
  const page = PAGES.find((p) => (p.href === '/' ? path === '/' : path.startsWith(p.href)));
  return !page || (shown(page, packs) && page.open(can));
}

/** Whether this person may keep or remove a held entry. */
export function mayDecide(entry: 'record' | 'money', row: Pick<Fact, 'type'>, can: Can): boolean {
  if (entry === 'money') return can('money.edit');
  const needs: Permission[] = ['entry.correct'];
  if (row.type === 'receipt' || row.type === 'issue' || row.type === 'count') needs.push('stock.manage');
  if (row.type === 'harvest') needs.push('crop.manage');
  // A price goes with its harvest or delivery.
  if (row.type === 'harvest' || row.type === 'receipt') needs.push('money.edit');
  return needs.every(can);
}
