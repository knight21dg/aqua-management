/** What can be set, where, and by whom. The settings page shows the places; its search also finds what is inside them. */
import { Can, mayOpen } from './access';
import { DICTIONARIES, Key } from './i18n';

export interface Place {
  href: string;
  title: Key;
  note: Key;
  /** Drawn on a 24 by 24 grid. */
  icon: string;
  /** What can be found or changed there. */
  inside: Key[];
}

const ACCOUNT: Place[] = [
  {
    href: '/settings/profile',
    title: 'setProfile',
    note: 'setProfileNote',
    icon: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-5 3-7 8-7s8 2 8 7',
    inside: ['yourName', 'changeName', 'mobile', 'roleWord'],
  },
  {
    href: '/settings/security',
    title: 'setSecurity',
    note: 'setSecurityNote',
    icon: 'M12 3l8 3v6c0 5-3 8-8 9-5-1-8-4-8-9V6zM9 12l2 2 4-4',
    inside: ['loginWay', 'loginOtp', 'devices', 'signOutAll'],
  },
  {
    href: '/settings/display',
    title: 'setDisplay',
    note: 'setDisplayNote',
    icon: 'M3 5h18v12H3zM9 21h6M12 17v4',
    inside: ['language', 'mode', 'theme'],
  },
];

const FARM: Place[] = [
  {
    href: '/alerts',
    title: 'navAlerts',
    note: 'setAlertsNote',
    icon: 'M6 17V11a6 6 0 0 1 12 0v6l2 2H4zM10 22h4',
    inside: ['safeWater', 'reminderTime', 'dailySchedule'],
  },
  {
    href: '/setup',
    title: 'navSetup',
    note: 'setPondsNote',
    icon: 'M2 7c3-3 5 3 8 0s5 3 8 0 3 0 4 0M2 12c3-3 5 3 8 0s5 3 8 0 3 0 4 0M2 17c3-3 5 3 8 0s5 3 8 0 3 0 4 0',
    inside: ['farmName', 'pondName'],
  },
  { href: '/stock', title: 'navStock', note: 'setStockNote', icon: 'M3 7l9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4M12 11v10', inside: [] },
];

const COMPANY: Place[] = [
  {
    href: '/company',
    title: 'navCompany',
    note: 'setCompanyNote',
    icon: 'M3 21h18M5 21V4h9v17M14 9h5v12M8 8h3M8 12h3M8 16h3',
    inside: ['companyName', 'renameCompany', 'businessTypes', 'packs', 'branches'],
  },
  {
    href: '/team',
    title: 'navTeam',
    note: 'setTeamNote',
    icon: 'M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM16 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM2 20c0-4 2-6 6-6s6 2 6 6M16 14c4 0 6 2 6 6',
    inside: ['roleWord'],
  },
  { href: '/history', title: 'navHistory', note: 'setHistoryNote', icon: 'M4 12a8 8 0 1 1 3 6M4 20v-5h5M12 8v5l3 2', inside: [] },
];

const HELP: Place[] = [
  {
    href: '/help',
    title: 'resources',
    note: 'setHelpNote',
    icon: 'M12 6c-2-2-5-2-9-2v14c4 0 7 0 9 2 2-2 5-2 9-2V4c-4 0-7 0-9 2zM12 6v14',
    inside: ['howTo'],
  },
  {
    href: '/help#issue',
    title: 'raiseIssue',
    note: 'setIssueNote',
    icon: 'M4 15v-3a8 8 0 0 1 16 0v3M4 14h3v5H4zM17 14h3v5h-3zM19 19c0 2-2 3-5 3',
    inside: [],
  },
];

const GROUPS: [Key, Place[]][] = [
  ['yourAccount', ACCOUNT],
  ['grpFarmSet', FARM],
  ['navCompany', COMPANY],
  ['grpHelp', HELP],
];

/** The groups with the places this person may open. */
export const settingGroups = (can: Can, packs: readonly string[]): [Key, Place[]][] =>
  GROUPS.map(([name, places]): [Key, Place[]] => [name, places.filter((p) => mayOpen(p.href, can, packs))]).filter(([, places]) => places.length);

export interface Found {
  place: Place;
  /** The setting itself, where it is one inside the place. */
  setting?: Key;
}

/** Settings holding every word typed, in either language. */
export function findSettings(groups: [Key, Place[]][], typed: string): Found[] {
  const words = typed.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const has = (...keys: Key[]) => {
    const text = keys.flatMap((k) => [DICTIONARIES.en[k], DICTIONARIES.te[k]]).join(' ').toLowerCase();
    return words.every((w) => text.includes(w));
  };
  return groups.flatMap(([, places]) =>
    places.flatMap((place): Found[] => {
      const inside = place.inside.filter((k) => has(k)).map((setting) => ({ place, setting }));
      return has(place.title, place.note) ? [{ place }, ...inside] : inside;
    }),
  );
}
