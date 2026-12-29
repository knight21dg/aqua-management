'use client';

import Link from 'next/link';
import { CsvValue, toCsv } from '@aquaflow/farm';
import { ReactNode, useEffect, useRef, useState } from 'react';
import { useView } from './view';

export function PageHead({ title, note, children }: { title: string; note?: string; children?: ReactNode }) {
  return (
    <header className="page-head">
      <div>
        <h1>{title}</h1>
        {note && <p className="note">{note}</p>}
      </div>
      {children && <div className="filters">{children}</div>}
    </header>
  );
}

/** The browser offers the page's title as the name of a PDF, so it is set for as long as printing takes. */
export function usePrintName(file: string) {
  useEffect(() => {
    if (!file) return;
    let before = document.title;
    const start = () => {
      before = document.title;
      document.title = file;
    };
    const end = () => {
      document.title = before;
    };
    window.addEventListener('beforeprint', start);
    window.addEventListener('afterprint', end);
    return () => {
      window.removeEventListener('beforeprint', start);
      window.removeEventListener('afterprint', end);
    };
  }, [file]);
}

/** A part of a page that answers one question. */
export function Section({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section className="section">
      <h2>{title}</h2>
      {note && <p className="note">{note}</p>}
      {children}
    </section>
  );
}

export function Card({ id, title, note, children }: { id?: string; title?: string; note?: string; children: ReactNode }) {
  return (
    <section className="card" id={id}>
      {title && <h2>{title}</h2>}
      {note && <p className="note">{note}</p>}
      {children}
    </section>
  );
}

/** One headline figure: what it is, the value, how it is worked out and what it leaves out. */
export function Stat({
  label,
  value,
  help,
  basis,
  warning,
  href,
}: {
  label: string;
  value: ReactNode;
  help?: string;
  /** For example "From 3 of 5 ponds". */
  basis?: string;
  warning?: string;
  /** What the figure is worked out from; the whole box opens it. */
  href?: string;
}) {
  return (
    <div className={href ? 'stat linked' : 'stat'}>
      <dt>{href ? <Link href={href}>{label}</Link> : label}</dt>
      <dd className="stat-value">{value}</dd>
      {basis && <dd className="stat-basis">{basis}</dd>}
      {warning && <dd className="stat-warning">{warning}</dd>}
      {help && <dd className="stat-help">{help}</dd>}
    </div>
  );
}

/** Headline figures; a row fills its width. `columns` keeps a larger set in even rows. */
export const Stats = ({ columns, children }: { columns?: 3; children: ReactNode }) => (
  <dl className={columns ? 'stats three' : 'stats'}>{children}</dl>
);

/** One of a few choices, shown as buttons. */
export function Choice<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: [T, string][];
  onChange: (value: T) => void;
}) {
  return (
    <div className="choice" role="group" aria-label={label}>
      {options.map(([key, name]) => (
        <button key={key} type="button" aria-pressed={key === value} onClick={() => onChange(key)}>
          {name}
        </button>
      ))}
    </div>
  );
}

export function Select({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: [string, string][];
  onChange: (value: string) => void;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map(([key, name]) => (
          <option key={key} value={key}>
            {name}
          </option>
        ))}
      </select>
    </label>
  );
}

export type Tone = 'good' | 'warning' | 'critical' | 'none';

/** State is always a word; the colour only repeats it. */
export function Badge({ tone, children }: { tone: Tone; children: ReactNode }) {
  return (
    <span className={`badge ${tone}`}>
      <i aria-hidden="true" />
      {children}
    </span>
  );
}

/** Scrolls a wide table inside its own box, and says so when it does. */
export function TableWrap({ className = '', children }: { className?: string; children: ReactNode }) {
  const { t } = useView();
  const box = useRef<HTMLDivElement>(null);
  const [wide, setWide] = useState(false);

  useEffect(() => {
    const element = box.current;
    if (!element) return;
    const measure = () => setWide(element.scrollWidth > element.clientWidth + 1);
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    if (element.firstElementChild) observer.observe(element.firstElementChild);
    return () => observer.disconnect();
  }, []);

  return (
    <>
      {wide && <p className="scroll-hint no-print">{t('scrollHint')}</p>}
      <div ref={box} className={`table-wrap ${className}`} tabIndex={wide ? 0 : undefined}>
        {children}
      </div>
    </>
  );
}

export interface Column<Row> {
  key: string;
  label: string;
  render: (row: Row) => ReactNode;
  /** The value in the spreadsheet; also used to sort unless `sort` is given. Omit to leave the column out. */
  csv?: (row: Row) => CsvValue;
  sort?: (row: Row) => CsvValue;
  /** Not offered for sorting, because its rows must not be ranked together. */
  fixed?: boolean;
  /** In the spreadsheet only; the screen shows it another way. */
  csvOnly?: boolean;
  align?: 'right';
}

function save(name: string, content: string) {
  // The mark at the start makes spreadsheets read Telugu correctly.
  const url = URL.createObjectURL(new Blob(['\uFEFF', content], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}

/** A table that sorts by its columns and downloads what it shows. */
export function DataTable<Row>({
  columns,
  rows,
  rowKey,
  file,
  empty,
  limit,
  more,
}: {
  columns: Column<Row>[];
  rows: Row[];
  rowKey: (row: Row) => string;
  /** Name of the download, without extension. */
  file: string;
  /** Said when there is no row. */
  empty?: string;
  /** Rows shown until all are asked for. The download always holds every row. */
  limit?: number;
  /** A link or button beside the download. */
  more?: ReactNode;
}) {
  const { t } = useView();
  const [order, setOrder] = useState<{ key: string; down: boolean } | null>(null);
  const [all, setAll] = useState(false);
  if (!rows.length) {
    return (
      <>
        <p className="empty">{empty ?? t('noData')}</p>
        {more}
      </>
    );
  }

  const sorter = columns.find((c) => c.key === order?.key && !c.fixed);
  const read = sorter?.sort ?? sorter?.csv;
  const shown = read
    ? [...rows].sort((a, b) => {
        const [x, y] = [read(a), read(b)];
        // Missing values stay at the bottom in both directions.
        if (x === null || y === null) return Number(x === null) - Number(y === null);
        const by = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y));
        return order!.down ? -by : by;
      })
    : rows;
  const exported = columns.filter((c) => c.csv);
  const visible = columns.filter((c) => !c.csvOnly);

  return (
    <>
      <TableWrap>
        <table>
          <thead>
            <tr>
              {visible.map((c) => {
                const on = sorter?.key === c.key;
                return (
                  <th key={c.key} className={c.align} aria-sort={on ? (order!.down ? 'descending' : 'ascending') : undefined}>
                    {!c.fixed && (c.csv || c.sort) ? (
                      <button type="button" onClick={() => setOrder({ key: c.key, down: on && !order!.down })}>
                        {c.label}
                        {on && <span aria-hidden="true">{order!.down ? ' ↓' : ' ↑'}</span>}
                      </button>
                    ) : (
                      c.label
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {(limit && !all ? shown.slice(0, limit) : shown).map((row) => (
              <tr key={rowKey(row)}>
                {visible.map((c) => (
                  <td key={c.key} className={c.align}>
                    {c.render(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </TableWrap>
      <div className="table-actions no-print">
        {limit !== undefined && rows.length > limit && (
          <button type="button" className="link" aria-expanded={all} onClick={() => setAll(!all)}>
            {all ? t('showFewer') : t('showAll', { n: rows.length })}
          </button>
        )}
        <button
          type="button"
          className="link"
          onClick={() =>
            save(
              `${file}.csv`,
              toCsv(
                exported.map((c) => c.label),
                shown.map((row) => exported.map((c) => c.csv!(row))),
              ),
            )
          }
        >
          {t('download')}
        </button>
        {more}
      </div>
    </>
  );
}
