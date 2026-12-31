'use client';

/** One button that opens one short form, sends one change and says what happened to it. */
import { createContext, FormEvent, ReactNode, useCallback, useContext, useEffect, useId, useRef, useState } from 'react';
import type { Key } from '../lib/i18n';
import { parseScaled } from '../lib/ops';
import { Sent, useFarmData } from './data';
import { useView } from './view';

export type FieldSpec = {
  name: string;
  label: string;
  hint?: string;
  optional?: boolean;
  /** Leaves out the "(optional)" mark, for a field whose hint says when it is needed. */
  unmarked?: boolean;
  /** What the field holds when the form opens. */
  value?: string;
} & (
  | { kind: 'text'; max?: number; tel?: boolean; /** Several lines. */ long?: boolean }
  /** Sent as a whole number: the typed amount times `scale`. */
  | { kind: 'number'; scale: number; min: number; max: number }
  | { kind: 'select'; options: [string, string][] }
  /** `ahead` allows a day after today, as an expiry date is. */
  | { kind: 'date'; ahead?: boolean }
);

/** Checked values: numbers already scaled, empty optional fields absent. */
export type Values = Record<string, string | number | undefined>;
export interface Problem {
  field: string;
  error: string;
}
export type Run = () => Promise<Sent>;

const Notice = createContext<(text: string) => void>(() => {});

/** Says what happened, where it stays in view after the form and its button are gone. */
export function NoticeProvider({ children }: { children: ReactNode }) {
  const { t } = useView();
  const [text, setText] = useState('');
  return (
    <Notice.Provider value={useCallback(setText, [])}>
      <div role="status" className="notice-box no-print">
        {text && (
          <p className="notice">
            <span>{text}</span>
            <button type="button" className="link" onClick={() => setText('')}>
              {t('dismiss')}
            </button>
          </p>
        )}
      </div>
      {children}
    </Notice.Provider>
  );
}

/** The words for a code the server sent. */
export function useReason() {
  const { t } = useView();
  return (code: string) => {
    const word = (key: string) => t(key as Key) as string | undefined;
    return word(`why_${code}`) ?? word(`r_${code}`) ?? t('why_other', { code });
  };
}

interface Props {
  label: string;
  /** The form's heading; the button's words if left out. */
  title?: string;
  note?: string;
  fields?: FieldSpec[];
  /** The words on the button that sends. */
  submit?: string;
  /** Turns the checked values into the work to do, or says what is wrong. */
  build: (values: Values) => Run | Problem;
  /** A warning about these values. It is shown once, and sending the same again saves them. */
  warn?: (values: Values) => string | undefined;
  primary?: boolean;
  /** Why this cannot be done yet, shown instead of the form. */
  blocked?: string;
}

export function ActionButton(props: Props) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={props.primary ? 'primary no-print' : 'no-print'} onClick={() => setOpen(true)}>
        {props.label}
      </button>
      {open && <FormDialog {...props} close={() => setOpen(false)} />}
    </>
  );
}

function FormDialog({ label, title, note, fields = [], submit, build, warn, blocked, close }: Props & { close: () => void }) {
  const { t } = useView();
  const { today } = useFarmData();
  const say = useContext(Notice);
  const reason = useReason();
  const box = useRef<HTMLDialogElement>(null);
  const heading = useId();
  const [raw, setRaw] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      fields.map((f) => [f.name, f.value ?? (f.kind === 'select' ? (f.options[0]?.[0] ?? '') : f.kind === 'date' && !f.ahead ? today : '')]),
    ),
  );
  const [problem, setProblem] = useState<Problem | null>(null);
  const [failure, setFailure] = useState('');
  const [warned, setWarned] = useState<{ key: string; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  // Sending the same values again after a lost answer must not save them twice.
  const last = useRef<{ key: string; run: Run } | null>(null);

  useEffect(() => {
    const dialog = box.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  function check(): Values | Problem {
    const values: Values = {};
    for (const f of fields) {
      const typed = (raw[f.name] ?? '').trim();
      const wrong = (error: string): Problem => ({ field: f.name, error });
      if (!typed) {
        if (f.optional) continue;
        return wrong(t('needed', { field: f.label }));
      }
      if (f.kind === 'number') {
        const value = parseScaled(typed, f.scale);
        if (value === null || value < f.min * f.scale || value > f.max * f.scale) {
          return wrong(t('badNumber', { field: f.label, min: f.min, max: f.max }));
        }
        values[f.name] = value;
      } else if (f.kind === 'date' && !f.ahead && typed > today) {
        return wrong(t('badDate', { field: f.label }));
      } else values[f.name] = typed;
    }
    return values;
  }

  async function send(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setProblem(null);
    setFailure('');
    const values = check();
    if (isProblem(values)) return setProblem(values);
    const key = JSON.stringify(values);
    if (last.current?.key !== key) {
      const run = build(values);
      if (typeof run !== 'function') return setProblem(run);
      last.current = { key, run };
    }
    const warning = warn?.(values);
    if (warning && warned?.key !== key) return setWarned({ key, text: warning });
    setBusy(true);
    const result = await last.current.run();
    setBusy(false);
    // Only an unanswered change may be sent again as it was.
    if (result.ok || result.reason !== 'unreachable') last.current = null;
    if (!result.ok) return setFailure(reason(result.reason));
    say(result.held ? t('savedHeld', { why: reason(result.held) }) : t('saved'));
    close();
  }

  return (
    <dialog ref={box} aria-labelledby={heading} onClose={close} onCancel={(e) => busy && e.preventDefault()}>
      <form onSubmit={send} noValidate>
        <h2 id={heading}>{title ?? label}</h2>
        {note && <p className="note">{note}</p>}
        {blocked ? (
          <p>{blocked}</p>
        ) : (
          fields.map((f) => {
            const change = (value: string) => {
              setRaw((r) => ({ ...r, [f.name]: value }));
              setWarned(null);
            };
            const invalid = problem?.field === f.name;
            const common = { value: raw[f.name] ?? '', 'aria-invalid': invalid || undefined };
            return (
              <label key={f.name} className="field">
                <span>
                  {f.label}
                  {f.optional && !f.unmarked && ` (${t('optional')})`}
                </span>
                {f.kind === 'select' ? (
                  <select {...common} onChange={(e) => change(e.target.value)}>
                    {f.options.map(([key, name]) => (
                      <option key={key} value={key}>
                        {name}
                      </option>
                    ))}
                  </select>
                ) : f.kind === 'text' && f.long ? (
                  <textarea {...common} rows={3} maxLength={f.max} onChange={(e) => change(e.target.value)} />
                ) : (
                  <input
                    {...common}
                    type={f.kind === 'date' ? 'date' : f.kind === 'text' && f.tel ? 'tel' : 'text'}
                    inputMode={f.kind === 'number' ? 'decimal' : undefined}
                    max={f.kind === 'date' && !f.ahead ? today : undefined}
                    maxLength={f.kind === 'text' ? f.max : undefined}
                    autoComplete="off"
                    onChange={(e) => change(e.target.value)}
                  />
                )}
                {f.hint && <small>{f.hint}</small>}
              </label>
            );
          })
        )}
        {warned && (
          <p role="alert" className="warning-note">
            {warned.text}
          </p>
        )}
        <p role="alert" className="error">
          {problem?.error ?? failure}
        </p>
        <div className="buttons">
          {!blocked && (
            <button type="submit" className="primary" disabled={busy}>
              {busy ? t('saving') : warned ? t('saveAnyway') : (submit ?? t('save'))}
            </button>
          )}
          <button type="button" onClick={close} disabled={busy}>
            {t(blocked ? 'close' : 'cancel')}
          </button>
        </div>
      </form>
    </dialog>
  );
}

const isProblem = (v: Values | Problem): v is Problem => typeof (v as Problem).error === 'string' && 'field' in v;
