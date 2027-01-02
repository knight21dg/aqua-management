'use client';

/** The viewer's own choices: language, light or dark, colour theme. Kept in this browser. */
import { createContext, ReactNode, useContext, useEffect, useMemo, useState } from 'react';
import { Language, LANGUAGES, translator, Translate } from '../lib/i18n';
import { Accent, ACCENTS, LANGUAGE_KEY, Mode, MODES, STORAGE_KEY } from '../lib/theme';

interface Choices {
  language: Language;
  mode: Mode;
  accent: Accent;
}

const DEFAULTS: Choices = { language: 'en', mode: 'light', accent: 'aquaflow' };

function saved(): Choices {
  try {
    const v = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as Partial<Choices>;
    const language = localStorage.getItem(LANGUAGE_KEY);
    return {
      language: language && language in LANGUAGES ? (language as Language) : DEFAULTS.language,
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
  }, [choices, ready]);

  const value = useMemo(
    () => ({
      ...choices,
      t: translator(choices.language),
      // Saved only here, when the viewer picks something; a default is never written down as a choice.
      choose: (c: Partial<Choices>) => {
        const { language, mode, accent } = { ...choices, ...c };
        setChoices({ language, mode, accent });
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify({ mode, accent }));
          if (c.language) localStorage.setItem(LANGUAGE_KEY, c.language);
        } catch {
          // Private windows may refuse; the choice then lasts until reload.
        }
      },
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

/** Both languages on show, each named in its own script, so that it can be found from either. */
export function LanguageSwitch() {
  const { t, language, choose } = useView();
  return (
    <div className="choice language" role="group" aria-label={t('language')}>
      {(Object.keys(LANGUAGES) as Language[]).map((key) => (
        <button key={key} type="button" lang={key} aria-pressed={key === language} onClick={() => choose({ language: key })}>
          {LANGUAGES[key]}
        </button>
      ))}
    </div>
  );
}

/** The names of the modes and colours. */
export function useNamesOfView() {
  const { t } = useView();
  const accentName = {
    aquaflow: t('accentAquaflow'),
    lagoon: t('accentLagoon'),
    ocean: t('accentOcean'),
    mangrove: t('accentMangrove'),
    sunset: t('accentSunset'),
  };
  const modeName = { system: t('modeSystem'), light: t('modeLight'), dark: t('modeDark') };
  return { accentName, modeName };
}

export function ViewControls() {
  const { t, mode, accent, choose } = useView();
  const { accentName, modeName } = useNamesOfView();
  return (
    <div className="controls">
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
