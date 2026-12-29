/**
 * Every colour of the dashboard. Surfaces and ink follow the mode; the accent follows the theme. Chart
 * series and status colours are fixed in all themes so that a colour keeps its meaning. A reseller theme
 * is one more entry in ACCENTS.
 */
export const BRAND = { name: 'AquaFlow' };

export const MODES = ['system', 'light', 'dark'] as const;
export type Mode = (typeof MODES)[number];

export const ACCENTS = {
  // The blue of the phone app.
  aquaflow: { light: { accent: '#0063b8', onAccent: '#ffffff' }, dark: { accent: '#7cc4ff', onAccent: '#06182b' } },
  lagoon: { light: { accent: '#0f6e6e', onAccent: '#ffffff' }, dark: { accent: '#5fd0cd', onAccent: '#06201f' } },
  ocean: { light: { accent: '#1f5fb0', onAccent: '#ffffff' }, dark: { accent: '#8cbcff', onAccent: '#08182e' } },
  mangrove: { light: { accent: '#2e6b34', onAccent: '#ffffff' }, dark: { accent: '#8bd492', onAccent: '#0b200e' } },
  sunset: { light: { accent: '#a8481f', onAccent: '#ffffff' }, dark: { accent: '#ffab85', onAccent: '#2b1006' } },
} as const;
export type Accent = keyof typeof ACCENTS;

/** Surfaces, ink and chart colours (the validated reference palette of the charts). */
export const SURFACES = {
  light: {
    brandInk: '#00402f',
    brandLeaf: '#318a28',
    // The side menu, from top to bottom, and the ground of round icons.
    menuTop: '#005ba8',
    menuEnd: '#004377',
    tint: '#ddf0fe',
    page: '#f1f8fe',
    surface: '#ffffff',
    ink: '#0b1f3f',
    ink2: '#4c6078',
    grid: '#dce9f5',
    axis: '#b9d3e8',
    border: 'rgba(0,74,143,0.16)',
    series1: '#2a78d6',
    series2: '#eb6834',
    series3: '#1baf7a',
    negative: '#e34948',
    good: '#006300',
    bad: '#b02a2a',
    statusGood: '#0ca30c',
    statusWarning: '#fab219',
    statusCritical: '#d03b3b',
  },
  dark: {
    brandInk: '#e3f1ea',
    brandLeaf: '#97d46a',
    menuTop: '#0b2c4d',
    menuEnd: '#081c31',
    tint: '#14304b',
    page: '#0a121b',
    surface: '#121d29',
    ink: '#f0efec',
    ink2: '#c3c2b7',
    grid: '#2c2c2a',
    axis: '#4a4a46',
    border: 'rgba(255,255,255,0.14)',
    series1: '#3987e5',
    series2: '#d95926',
    series3: '#199e70',
    negative: '#e66767',
    good: '#0ca30c',
    bad: '#f08080',
    statusGood: '#0ca30c',
    statusWarning: '#fab219',
    statusCritical: '#d03b3b',
  },
} as const;

const kebab = (name: string) => name.replace(/[A-Z0-9]+/g, (part) => `-${part.toLowerCase()}`);
const variables = (values: Record<string, string>) =>
  Object.entries(values)
    .map(([name, value]) => `--${kebab(name)}:${value};`)
    .join('');

/** The CSS variables for every mode and accent, so this file is the only place colours are written. */
export function themeCss(): string {
  const block = (mode: 'light' | 'dark', root: string) => {
    const accents = Object.entries(ACCENTS)
      .map(([name, a]) => `${root}[data-accent="${name}"]{${variables(a[mode])}}`)
      .join('');
    return `${root}{color-scheme:${mode};${variables(SURFACES[mode])}${variables(ACCENTS.aquaflow[mode])}}${accents}`;
  };
  return [
    block('light', ':root'),
    `@media (prefers-color-scheme:dark){${block('dark', ':root:not([data-mode="light"])')}}`,
    block('dark', ':root[data-mode="dark"]'),
    // Paper is always light.
    `@media print{${block('light', ':root:root:root')}}`,
  ].join('\n');
}

/** Renewed when light became the default: the old one held "as the device" without the viewer asking for it. */
export const STORAGE_KEY = 'aquaflow-look';
/**
 * Written only when the viewer picks a language. Earlier versions saved the default of the day inside
 * STORAGE_KEY without being asked, so a language found there is not a choice and is ignored.
 */
export const LANGUAGE_KEY = 'aquaflow-language';

/** Light unless the viewer chose otherwise. Runs before the first paint, so that a saved dark theme does not flash light. */
export const BOOT_SCRIPT = `try{var v=JSON.parse(localStorage.getItem('${STORAGE_KEY}')||'{}'),e=document.documentElement;
e.dataset.mode=v.mode||'light';if(v.accent)e.dataset.accent=v.accent;if(localStorage.getItem('${LANGUAGE_KEY}')==='te')e.lang='te'}catch(_){}`;
