/**
 * Which pages and actions are offered to a person. This only chooses what to show: the server checks every
 * request again and never sends what a person may not see.
 */
import type { Fact } from '@aquaflow/farm';
import type { Key } from './i18n';

export const PERMISSIONS = [
  'farm.view', 'farm.manage', 'crop.manage', 'entry.create', 'entry.correct', 'task.manage', 'stock.manage',
  'money.view', 'money.edit', 'staff.manage', 'audit.view',
] as const;
export type Permission = (typeof PERMISSIONS)[number];
export type Can = (permission: Permission) => boolean;

export interface Page {
  href: string;
  label: Key;
  group: Key;
  open: (can: Can) => boolean;
}

const money = (can: Can) => can('money.view');

export const PAGES: Page[] = [
  { href: '/', label: 'navHome', group: 'grpMonitor', open: () => true },
  { href: '/today', label: 'navToday', group: 'grpWork', open: (can) => can('entry.create') || can('entry.correct') },
  { href: '/review', label: 'navReview', group: 'grpWork', open: (can) => can('entry.correct') || can('money.edit') },
  { href: '/ponds', label: 'navPonds', group: 'grpCompare', open: money },
  { href: '/crops', label: 'navCrops', group: 'grpCompare', open: money },
  { href: '/farms', label: 'navFarms', group: 'grpCompare', open: money },
  { href: '/money', label: 'navMoney', group: 'grpBusiness', open: money },
  { href: '/stock', label: 'navStock', group: 'grpBusiness', open: (can) => can('stock.manage') || can('money.view') },
  { href: '/team', label: 'navTeam', group: 'grpBusiness', open: (can) => can('staff.manage') },
];

/** A crop's own page is open to everyone who can see the crop. */
export const mayOpen = (path: string, can: Can) =>
  path.startsWith('/crops/') || (PAGES.find((p) => p.href !== '/' && path.startsWith(p.href))?.open(can) ?? true);

/** Whether this person may keep or remove a held entry. */
export function mayDecide(entry: 'record' | 'money', row: Pick<Fact, 'type'>, can: Can): boolean {
  if (entry === 'money') return can('money.edit');
  const needs: Permission[] = ['entry.correct'];
  if (row.type === 'receipt' || row.type === 'issue') needs.push('stock.manage');
  if (row.type === 'harvest') needs.push('crop.manage');
  // A price goes with its harvest or delivery.
  if (row.type === 'harvest' || row.type === 'receipt') needs.push('money.edit');
  return needs.every(can);
}
