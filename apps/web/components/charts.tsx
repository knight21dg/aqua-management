'use client';

/**
 * Two chart forms. Each has one axis; values are readable without a pointer (labels or a table); a series
 * keeps its colour slot wherever it appears.
 */
import Link from 'next/link';
import { PointerEvent, useEffect, useRef, useState } from 'react';
import { number } from '../lib/format';
import { useView } from './view';

export interface Bar {
  id: string;
  label: string;
  sub?: string;
  value: number | null;
  /** Shown beside the value, for example "Best". */
  tag?: string;
  href?: string;
}

/** Ranked horizontal bars from zero, with an optional reference line such as the median. */
export function Bars({
  bars,
  format,
  reference,
}: {
  bars: Bar[];
  format: (value: number) => string;
  reference?: { value: number; label: string } | null;
}) {
  const { t } = useView();
  const values = bars.flatMap((b) => (b.value === null ? [] : [b.value]));
  if (!values.length) return <p className="empty">{t('noData')}</p>;
  const low = Math.min(0, ...values);
  const high = Math.max(0, ...values, reference?.value ?? 0);
  const span = high - low || 1;
  const at = (v: number) => ((v - low) / span) * 100;

  return (
    <div className="bars">
      {reference && (
        <p className="legend">
          <i className="key-line reference" /> {reference.label}: {format(reference.value)}
        </p>
      )}
      <ul>
        {bars.map((bar) => (
          <li key={bar.id} title={`${bar.label}: ${bar.value === null ? t('noData') : format(bar.value)}`}>
            <span className="bar-label">
              {bar.href ? <Link href={bar.href}>{bar.label}</Link> : bar.label}
              {bar.sub && <small>{bar.sub}</small>}
            </span>
            <span className="track">
              {bar.value !== null && (
                <span
                  className={`fill ${bar.value < 0 ? 'negative' : ''}`}
                  style={{ left: `${at(Math.min(0, bar.value))}%`, width: `${(Math.abs(bar.value) / span) * 100}%` }}
                />
              )}
              {low < 0 && <span className="zero" style={{ left: `${at(0)}%` }} />}
              {reference && <span className="mark" style={{ left: `${at(reference.value)}%` }} />}
            </span>
            <span className="bar-value">
              {bar.value === null ? '–' : format(bar.value)}
              {bar.tag && <small>{bar.tag}</small>}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export interface Series {
  name: string;
  /** Colour slot 1 to 3; it follows the thing plotted, not its order. */
  slot: 1 | 2 | 3;
  points: { x: number; y: number }[];
}

/** Round steps (1, 2, 2.5, 5 × a power of ten) covering the range. */
function ticks(low: number, high: number, count = 5): number[] {
  const raw = (high - low || Math.abs(high) || 1) / (count - 1);
  const power = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].find((s) => s * power >= raw)! * power;
  const out: number[] = [];
  for (let v = Math.floor(low / step) * step; v < high + step - step / 1000; v += step) {
    out.push(Math.round(v * 1e6) / 1e6);
  }
  return out;
}

const HEIGHT = 260;
const PAD = { top: 12, right: 16, bottom: 34, left: 52 };

export function Lines({
  label,
  series,
  xLabel,
  format = number,
  limits = [],
  fromZero = true,
}: {
  label: string;
  series: Series[];
  xLabel: string;
  format?: (value: number) => string;
  /** Safe-range edges, drawn in the status colour and named. */
  limits?: { value: number; label: string }[];
  fromZero?: boolean;
}) {
  const { t } = useView();
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(640);
  const [at, setAt] = useState<number | null>(null);

  const shown = series.filter((s) => s.points.length);
  const xs = [...new Set(shown.flatMap((s) => s.points.map((p) => p.x)))].sort((a, b) => a - b);

  useEffect(() => {
    const element = box.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.max(260, entry!.contentRect.width)));
    observer.observe(element);
    return () => observer.disconnect();
  }, [xs.length > 0]);

  if (!xs.length) return <p className="empty">{t('noData')}</p>;

  const ys = [...shown.flatMap((s) => s.points.map((p) => p.y)), ...limits.map((l) => l.value)];
  const pad = fromZero ? 0 : (Math.max(...ys) - Math.min(...ys)) * 0.1;
  const yTicks = ticks(fromZero ? 0 : Math.min(...ys) - pad, Math.max(...ys) + pad);
  const [y0, y1] = [yTicks[0]!, yTicks.at(-1)!];
  const [x0, x1] = [xs[0]!, xs.at(-1)!];
  const plot = { w: width - PAD.left - PAD.right, h: HEIGHT - PAD.top - PAD.bottom };
  const px = (x: number) => PAD.left + (x1 === x0 ? plot.w / 2 : ((x - x0) / (x1 - x0)) * plot.w);
  const py = (y: number) => PAD.top + plot.h - ((y - y0) / (y1 - y0 || 1)) * plot.h;
  const xTicks = ticks(x0, x1, width < 480 ? 4 : 7).filter((v) => v >= x0 && v <= x1);
  const index = at === null ? null : Math.min(Math.max(at, 0), xs.length - 1);
  const x = index === null ? null : xs[index]!;
  // Crops are not sampled on the same days, so each shows its nearest reading within four days.
  const near = (s: Series, day: number) => {
    const best = [...s.points].sort((a, b) => Math.abs(a.x - day) - Math.abs(b.x - day))[0];
    return best && Math.abs(best.x - day) <= 4 ? best : null;
  };

  const point = (event: PointerEvent<SVGSVGElement>) => {
    const px0 = event.clientX - event.currentTarget.getBoundingClientRect().left;
    let nearest = 0;
    xs.forEach((v, i) => {
      if (Math.abs(px(v) - px0) < Math.abs(px(xs[nearest]!) - px0)) nearest = i;
    });
    setAt(nearest);
  };

  return (
    <figure className="chart">
      {shown.length > 1 && (
        <p className="legend">
          {shown.map((s) => (
            <span key={s.name}>
              <i className={`key-line s${s.slot}`} /> {s.name}
            </span>
          ))}
        </p>
      )}
      <div ref={box} className="plot">
        <svg
          width={width}
          height={HEIGHT}
          viewBox={`0 0 ${width} ${HEIGHT}`}
          role="img"
          aria-label={label}
          tabIndex={0}
          onPointerMove={point}
          onPointerDown={point}
          onPointerLeave={() => setAt(null)}
          onBlur={() => setAt(null)}
          onKeyDown={(e) => {
            if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
            e.preventDefault();
            setAt((index ?? -1) + (e.key === 'ArrowRight' ? 1 : index === null ? xs.length : -1));
          }}
        >
          {yTicks.map((v) => (
            <g key={v}>
              <line className="grid" x1={PAD.left} x2={width - PAD.right} y1={py(v)} y2={py(v)} />
              <text className="tick" x={PAD.left - 8} y={py(v) + 4} textAnchor="end">
                {format(v)}
              </text>
            </g>
          ))}
          {xTicks.map((v) => (
            <text key={v} className="tick" x={px(v)} y={HEIGHT - 18} textAnchor="middle">
              {v}
            </text>
          ))}
          <text className="tick" x={PAD.left + plot.w / 2} y={HEIGHT - 3} textAnchor="middle">
            {xLabel}
          </text>
          {limits.map((l) => (
            <g key={l.label}>
              <line className="limit" x1={PAD.left} x2={width - PAD.right} y1={py(l.value)} y2={py(l.value)} />
              <text className="tick" x={width - PAD.right} y={py(l.value) - 4} textAnchor="end">
                {l.label}
              </text>
            </g>
          ))}
          {x !== null && <line className="cross" x1={px(x)} x2={px(x)} y1={PAD.top} y2={PAD.top + plot.h} />}
          {shown.map((s) => (
            <g key={s.name} className={`s${s.slot}`}>
              <polyline className="line" points={s.points.map((p) => `${px(p.x)},${py(p.y)}`).join(' ')} />
              {(s.points.length === 1 ? s.points : [s.points.at(-1)!]).map((p) => (
                <circle key={p.x} className="end" cx={px(p.x)} cy={py(p.y)} r={4} />
              ))}
              {x !== null && near(s, x) && <circle className="end" cx={px(near(s, x)!.x)} cy={py(near(s, x)!.y)} r={5} />}
            </g>
          ))}
        </svg>
        {x !== null && (
          <div className="tip" style={px(x) > width / 2 ? { right: width - px(x) + 10 } : { left: px(x) + 10 }}>
            <strong>
              {xLabel} {x}
            </strong>
            {shown.map((s) => {
              const p = near(s, x);
              return (
                <span key={s.name}>
                  <i className={`key-line s${s.slot}`} /> {s.name}: {p ? format(p.y) : '–'}
                  {p && p.x !== x && <small> ({p.x})</small>}
                </span>
              );
            })}
          </div>
        )}
      </div>
      <details>
        <summary>{t('showTable')}</summary>
        <div className="table-wrap short">
          <table>
            <thead>
              <tr>
                <th>{xLabel}</th>
                {shown.map((s) => (
                  <th key={s.name} className="right">
                    {s.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {xs.map((v) => (
                <tr key={v}>
                  <td>{v}</td>
                  {shown.map((s) => {
                    const p = s.points.find((q) => q.x === v);
                    return (
                      <td key={s.name} className="right">
                        {p ? format(p.y) : '–'}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}
