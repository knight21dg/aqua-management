'use client';

import { CsvValue, toCsv } from '@aquaflow/farm';
import { ReactNode, useState } from 'react';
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

export function Card({ title, note, children }: { title?: string; note?: string; children: ReactNode }) {
  return (
    <section className="card">
      {title && <h2>{title}</h2>}
      {note && <p className="note">{note}</p>}
      {children}
    </section>
  );
}

export function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="stat">
      <span className="stat-label">{label}</span>
      <strong>{value}</strong>
      {note && <span className="note">{note}</span>}
    </div>
  );
}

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

/** State is always an icon and a word, never colour alone. */
export function Badge({ tone, children }: { tone: Tone; children: ReactNode }) {
  const icon = { good: '✓', warning: '▲', critical: '!', none: '–' }[tone];
  return (
    <span className="badge">
      <i className={`dot ${tone}`} aria-hidden="true">
        {icon}
      </i>
      {children}
    </span>
  );
}

export interface Column<Row> {
  key: string;
  label: string;
  render: (row: Row) => ReactNode;
  /** The value in the spreadsheet; also used to sort unless `sort` is given. Omit to leave the column out. */
  csv?: (row: Row) => CsvValue;
  sort?: (row: Row) => CsvValue;
  align?: 'right';
}

function save(name: string, content: string) {
  // The mark at the start makes spreadsheets read Telugu correctly.
  const url = URL.createObjectURL(new Blob(['﻿', content], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}

/** A table that sorts by any column and downloads what it shows. */
export function DataTable<Row>({
  columns,
  rows,
  rowKey,
  file,
}: {
  columns: Column<Row>[];
  rows: Row[];
  rowKey: (row: Row) => string;
  /** Name of the download, without extension. */
  file: string;
}) {
  const { t } = useView();
  const [order, setOrder] = useState<{ key: string; down: boolean } | null>(null);
  if (!rows.length) return <p className="empty">{t('noData')}</p>;

  const sorter = columns.find((c) => c.key === order?.key);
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

  return (
    <>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              {columns.map((c) => (
                <th
                  key={c.key}
                  className={c.align}
                  aria-sort={order?.key === c.key ? (order.down ? 'descending' : 'ascending') : undefined}
                >
                  {c.csv || c.sort ? (
                    <button
                      type="button"
                      onClick={() => setOrder({ key: c.key, down: order?.key === c.key && !order.down })}
                    >
                      {c.label}
                      {order?.key === c.key && <span aria-hidden="true">{order.down ? ' ↓' : ' ↑'}</span>}
                    </button>
                  ) : (
                    c.label
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.map((row) => (
              <tr key={rowKey(row)}>
                {columns.map((c) => (
                  <td key={c.key} className={c.align}>
                    {c.render(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <button
        type="button"
        className="link no-print"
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
    </>
  );
}
