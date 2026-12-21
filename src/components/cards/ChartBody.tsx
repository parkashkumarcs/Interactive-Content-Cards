"use client";

import { useEffect, useRef, useState } from "react";
import { formatNumber } from "@/lib/cards/format";
import { niceTicks, wrapLabel } from "@/lib/cards/scale";
import type { ChartData, NumberFormat } from "@/lib/cards/types";

const HEIGHT = 280;
const MARGIN_TOP = 16;
const MARGIN_BOTTOM = 32;
const MAX_BAR = 24; // bar thickness cap
const BAR_GAP = 2; // surface gap between adjacent bars
const BAR_RADIUS = 4;
const CHAR_W = 6.8; // rough width of one 12px character, for layout estimates

function textWidth(s: string): number {
  return s.length * CHAR_W;
}

function seriesColor(i: number): string {
  return `var(--s${i + 1})`;
}

/** Width of an element, tracked with ResizeObserver. Starts at `initial` so the server render has a size. */
function useWidth<T extends HTMLElement>(initial: number) {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(initial);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, width] as const;
}

/** A bar from the baseline to `y`, rounded at the data end and square at the baseline. */
function barPath(x: number, w: number, y0: number, y: number): string {
  const h = Math.abs(y0 - y);
  if (h < 0.5) return "";
  const r = Math.min(BAR_RADIUS, w / 2, h);
  if (y < y0) {
    return `M${x},${y0}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y0}Z`;
  }
  return `M${x},${y0}V${y - r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y - r}V${y0}Z`;
}

export function ChartBody({ data, title }: { data: ChartData; title: string }) {
  const [wrapRef, width] = useWidth<HTMLDivElement>(640);
  const [active, setActive] = useState<number | null>(null);
  const [showTable, setShowTable] = useState(false);

  const fmt: NumberFormat = data.format ?? {};
  const all = data.series.flatMap((s) => s.values).filter((v): v is number => v !== null);
  const dataMin = all.length ? Math.min(...all) : 0;
  const dataMax = all.length ? Math.max(...all) : 0;
  const ticks = niceTicks(dataMin, dataMax, 5);
  const lo = ticks[0];
  const hi = ticks[ticks.length - 1];
  const axisFmt: NumberFormat = {
    ...fmt,
    decimals: undefined,
    compact: fmt.compact || Math.max(Math.abs(lo), Math.abs(hi)) >= 10000,
  };
  const tickLabels = ticks.map((t) => formatNumber(t, axisFmt));

  const isLine = data.kind === "line";
  const n = data.categories.length;

  // Line charts label each series' last value at the right edge when the labels sit apart.
  const endLabels = isLine
    ? data.series.map((s) => {
        let idx = s.values.length - 1;
        while (idx >= 0 && s.values[idx] === null) idx--;
        return idx >= 0 ? { idx, value: s.values[idx] as number } : null;
      })
    : [];
  const endLabelWidth = Math.max(0, ...endLabels.map((e) => (e ? textWidth(formatNumber(e.value, fmt)) : 0)));

  const left = Math.max(...tickLabels.map(textWidth)) + 10;
  const right = isLine && endLabelWidth ? endLabelWidth + 14 : 12;
  const plotW = Math.max(60, width - left - right);
  const band = plotW / n;

  // Category labels. A bar chart labels every bar, wrapping a long name onto two
  // lines; dropping a label would leave a bar nobody can name. A line chart shows
  // every nth label, since its categories are usually a sequence such as weeks.
  const longestCat = Math.max(...data.categories.map(textWidth));
  const labelEvery = isLine ? Math.max(1, Math.ceil((longestCat + 12) / band)) : 1;
  const maxCatChars = Math.max(4, Math.floor((band * labelEvery - 8) / CHAR_W));
  const catLines = data.categories.map((c) => wrapLabel(c, maxCatChars));
  const marginBottom = catLines.some((l) => l.length > 1) ? MARGIN_BOTTOM + 14 : MARGIN_BOTTOM;
  const plotH = HEIGHT - MARGIN_TOP - marginBottom;

  const y = (v: number) => MARGIN_TOP + ((hi - v) / (hi - lo)) * plotH;
  const y0 = y(0);
  const cx = (i: number) => left + band * (i + 0.5);

  const k = data.series.length;
  const barW = Math.max(2, Math.min(MAX_BAR, (band * 0.7 - BAR_GAP * (k - 1)) / k));
  const groupW = barW * k + BAR_GAP * (k - 1);


  // End labels are drawn only if every pair sits at least 14px apart.
  const endYs = endLabels.map((e) => (e ? y(e.value) : null)).filter((v): v is number => v !== null);
  const endLabelsFit = endYs.every((a, i) => endYs.every((b, j) => i === j || Math.abs(a - b) >= 14));

  function indexAt(clientX: number, rect: DOMRect): number {
    const x = ((clientX - rect.left) / rect.width) * width;
    return Math.min(n - 1, Math.max(0, Math.floor((x - left) / band)));
  }

  function onKey(e: React.KeyboardEvent) {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft" && e.key !== "Home" && e.key !== "End") return;
    e.preventDefault();
    setActive((a) => {
      const cur = a ?? -1;
      if (e.key === "Home") return 0;
      if (e.key === "End") return n - 1;
      return e.key === "ArrowRight" ? Math.min(n - 1, cur + 1) : Math.max(0, cur - 1);
    });
  }

  const readout =
    active === null
      ? ""
      : `${data.categories[active]}: ${data.series.map((s) => `${s.name} ${formatNumber(s.values[active], fmt)}`).join(", ")}`;

  // Tooltip sits beside the active category, flipped to the left near the right edge.
  const tipLeft = active === null ? 0 : cx(active);
  const tipFlip = tipLeft > width * 0.6;

  return (
    <div className="icc-chart">
      {k > 1 && (
        <ul className="icc-legend" aria-label="Legend">
          {data.series.map((s, i) => (
            <li key={i}>
              <svg width="16" height="10" aria-hidden="true">
                {isLine ? (
                  <line x1="0" y1="5" x2="16" y2="5" stroke={seriesColor(i)} strokeWidth="2" strokeLinecap="round" />
                ) : (
                  <rect x="3" y="0" width="10" height="10" rx="2" fill={seriesColor(i)} />
                )}
              </svg>
              {s.name}
            </li>
          ))}
        </ul>
      )}

      <div ref={wrapRef} className="icc-plot">
        <svg
          width={width}
          height={HEIGHT}
          viewBox={`0 0 ${width} ${HEIGHT}`}
          role="img"
          aria-label={`${title}. Use the left and right arrow keys to read the values, or open the table view.`}
          tabIndex={0}
          onPointerMove={(e) => setActive(indexAt(e.clientX, e.currentTarget.getBoundingClientRect()))}
          onPointerLeave={() => setActive(null)}
          onFocus={() => setActive((a) => a ?? 0)}
          onBlur={() => setActive(null)}
          onKeyDown={onKey}
        >
          {/* Grid and y-axis ticks */}
          {ticks.map((t, i) => (
            <g key={i}>
              <line
                x1={left}
                x2={left + plotW}
                y1={y(t)}
                y2={y(t)}
                stroke={t === 0 ? "var(--axis)" : "var(--grid)"}
                strokeWidth="1"
                shapeRendering="crispEdges"
              />
              <text x={left - 8} y={y(t)} dy="0.32em" textAnchor="end" className="icc-tick">
                {tickLabels[i]}
              </text>
            </g>
          ))}

          {/* Hover wash on the active category */}
          {active !== null && !isLine && (
            <rect x={left + band * active} y={MARGIN_TOP} width={band} height={plotH} fill="var(--hover)" />
          )}

          {/* Category labels */}
          {catLines.map((lines, i) =>
            i % labelEvery === 0 ? (
              <text key={i} x={cx(i)} y={HEIGHT - marginBottom + 18} textAnchor="middle" className="icc-tick">
                {lines.map((line, j) => (
                  <tspan key={j} x={cx(i)} dy={j ? 14 : 0}>
                    {line}
                  </tspan>
                ))}
              </text>
            ) : null,
          )}

          {!isLine &&
            data.series.map((s, si) => (
              <g key={si} fill={seriesColor(si)}>
                {s.values.map((v, ci) =>
                  v === null ? null : (
                    <path key={ci} d={barPath(cx(ci) - groupW / 2 + si * (barW + BAR_GAP), barW, y0, y(v))} />
                  ),
                )}
              </g>
            ))}

          {isLine && (
            <>
              {active !== null && (
                <line
                  x1={cx(active)}
                  x2={cx(active)}
                  y1={MARGIN_TOP}
                  y2={MARGIN_TOP + plotH}
                  stroke="var(--axis)"
                  strokeWidth="1"
                  shapeRendering="crispEdges"
                />
              )}
              {data.series.map((s, si) => {
                let d = "";
                let pen = false;
                s.values.forEach((v, ci) => {
                  if (v === null) {
                    pen = false;
                    return;
                  }
                  d += `${pen ? "L" : "M"}${cx(ci)},${y(v)}`;
                  pen = true;
                });
                const end = endLabels[si];
                return (
                  <g key={si}>
                    <path d={d} fill="none" stroke={seriesColor(si)} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
                    {end && (
                      <circle cx={cx(end.idx)} cy={y(end.value)} r="4" fill={seriesColor(si)} stroke="var(--surface)" strokeWidth="2" />
                    )}
                    {end && endLabelsFit && (
                      <text x={cx(end.idx) + 10} y={y(end.value)} dy="0.32em" className="icc-tick icc-tick-strong">
                        {formatNumber(end.value, fmt)}
                      </text>
                    )}
                    {active !== null && s.values[active] !== null && (
                      <circle
                        cx={cx(active)}
                        cy={y(s.values[active] as number)}
                        r="4"
                        fill={seriesColor(si)}
                        stroke="var(--surface)"
                        strokeWidth="2"
                      />
                    )}
                  </g>
                );
              })}
            </>
          )}
        </svg>

        {active !== null && (
          <div
            className="icc-tooltip"
            aria-hidden="true"
            style={{
              left: tipLeft,
              top: MARGIN_TOP,
              transform: tipFlip ? "translateX(calc(-100% - 12px))" : "translateX(12px)",
            }}
          >
            <div className="icc-tooltip-title">{data.categories[active]}</div>
            {data.series.map((s, i) => (
              <div key={i} className="icc-tooltip-row">
                <span className="icc-tooltip-key" style={{ background: seriesColor(i) }} />
                <strong>{formatNumber(s.values[active], fmt)}</strong>
                <span className="icc-muted">{s.name}</span>
              </div>
            ))}
          </div>
        )}
        <div className="icc-sr-only" aria-live="polite">
          {readout}
        </div>
      </div>

      <button type="button" className="icc-link-button" aria-expanded={showTable} onClick={() => setShowTable((v) => !v)}>
        {showTable ? "Hide table" : "Show as table"}
      </button>
      {showTable && (
        <div className="icc-table-scroll">
          <table className="icc-table">
            <thead>
              <tr>
                <th scope="col">Category</th>
                {data.series.map((s, i) => (
                  <th key={i} scope="col" className="icc-num">
                    {s.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.categories.map((c, ci) => (
                <tr key={ci}>
                  <th scope="row">{c}</th>
                  {data.series.map((s, si) => (
                    <td key={si} className="icc-num">
                      {formatNumber(s.values[ci], fmt)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
