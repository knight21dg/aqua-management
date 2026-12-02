'use client';

/** The viewer's own choices: language, light or dark, colour theme. Kept in this browser. */
import { createContext, ReactNode, useContext, useEffect, useMemo, useState } from 'react';
import { Language, LANGUAGES, translator, Translate } from '../lib/i18n';
import { Accent, ACCENTS, Mode, MODES, STORAGE_KEY } from '../lib/theme';

interface Choices {
  language: Language;
  mode: Mode;
  accent: Accent;
}

const DEFAULTS: Choices = { language: 'te', mode: 'system', accent: 'lagoon' };

function saved(): Choices {
  try {
    const v = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as Partial<Choices>;
    return {
      language: v.language && v.language in LANGUAGES ? v.language : DEFAULTS.language,
      mode: v.mode && MODES.includes(v.mode) ? v.mode : DEFAULTS.mode,
      accent: v.accent && v.accent in ACCENTS ? v.accent : DEFAULTS.accent,
    };
  } catch {
    return DEFAULTS;
  }
}

const Context = createContext<(Choices & { t: Translate; choose: (c: Partial<Choices>) => void }) | null>(null);

export function ViewProvider({ children }: { children: ReactNode }) {
  const [choices, setChoices] = useState(DEFAULTS);
  const [ready, setReady] = useState(false);

  // Read after the first render, so that it matches what the server sent.
  useEffect(() => {
    setChoices(saved());
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    const root = document.documentElement;
    root.lang = choices.language;
    root.dataset.mode = choices.mode;
    root.dataset.accent = choices.accent;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(choices));
    } catch {
      // Private windows may refuse; the choice then lasts until reload.
    }
  }, [choices, ready]);

  const value = useMemo(
    () => ({
      ...choices,
      t: translator(choices.language),
      choose: (c: Partial<Choices>) => setChoices((old) => ({ ...old, ...c })),
    }),
    [choices],
  );
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useView() {
  const value = useContext(Context);
  if (!value) throw new Error('ViewProvider is missing');
  return value;
}

export function ViewControls() {
  const { t, language, mode, accent, choose } = useView();
  const accentName = {
    lagoon: t('accentLagoon'),
    ocean: t('accentOcean'),
    mangrove: t('accentMangrove'),
    sunset: t('accentSunset'),
  };
  const modeName = { system: t('modeSystem'), light: t('modeLight'), dark: t('modeDark') };
  return (
    <div className="controls">
      <label>
        <span>{t('language')}</span>
        <select value={language} onChange={(e) => choose({ language: e.target.value as Language })}>
          {Object.entries(LANGUAGES).map(([key, name]) => (
            <option key={key} value={key}>
              {name}
            </option>
          ))}
        </select>
      </label>
      <label>
        <span>{t('mode')}</span>
        <select value={mode} onChange={(e) => choose({ mode: e.target.value as Mode })}>
          {MODES.map((m) => (
            <option key={m} value={m}>
              {modeName[m]}
            </option>
          ))}
        </select>
      </label>
      <label>
        <span>{t('theme')}</span>
        <select value={accent} onChange={(e) => choose({ accent: e.target.value as Accent })}>
          {(Object.keys(ACCENTS) as Accent[]).map((a) => (
            <option key={a} value={a}>
              {accentName[a]}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
