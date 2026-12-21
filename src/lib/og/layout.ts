import { formatNumber } from "../cards/format.ts";
import { evaluateFormula, parseFormula } from "../cards/formula.ts";
import { niceTicks } from "../cards/scale.ts";
import type { CalculatorData, ChartData, ComparisonData, TableData } from "../cards/types.ts";

/**
 * Layout decisions for the link-preview image (1200 × 630), kept apart from
 * the JSX so they can be unit tested. The image is a static picture: it shows
 * a readable slice of the card and invites the viewer to open the real thing.
 */

export const OG_WIDTH = 1200;
export const OG_HEIGHT = 630;

/** Light-mode categorical slots, in fixed order (same as the web palette). */
export const SERIES_COLORS = ["#257de0", "#f47230", "#00b894", "#f2a600", "#ee7fac", "#008a17", "#6a4ce2", "#ec4647"];

/** Rough width of a character in the bundled font, as a share of the font size. */
const CHAR_EM = 0.56;

/** Shorten text to `max` characters, at a word break when one is close, ending with "…". */
export function clip(text: string, max: number): string {
  const t = text.trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max - 1);
  // If the cut already ends a word, keep that word; otherwise back up to the last space.
  const endsWord = t[max - 1] === " ";
  const space = cut.lastIndexOf(" ");
  const kept = endsWord || space <= max * 0.6 ? cut : cut.slice(0, space);
  return `${kept.replace(/[\s,.;:–-]+$/, "")}…`;
}

/**
 * Characters that fit in `width` pixels at `fontSize`, on `lines` lines.
 * Wrapped text loses space at line ends, so extra lines count for 85%.
 */
export function fits(width: number, fontSize: number, lines = 1): number {
  const perLine = Math.floor(width / (fontSize * CHAR_EM));
  return lines === 1 ? perLine : Math.floor(perLine * lines * 0.85);
}

/** Title size steps down as it gets longer; never more than two lines. */
export function titleLayout(title: string, width: number): { fontSize: number; text: string } {
  // Two wrapped lines hold a little less than twice one line.
  for (const fontSize of [60, 52, 44]) {
    if (textWidth(title, fontSize) <= width * 2 * 0.88) return { fontSize, text: title };
  }
  return { fontSize: 44, text: clip(title, fits(width, 44, 2)) };
}

/** Fixed vertical sizes of the image frame, shared with CardImage.tsx. */
export const FRAME = {
  accentBar: 10,
  padTop: 44,
  padBottom: 36,
  kicker: 26,
  titleGap: 10,
  titleLineHeight: 1.12,
  subtitleGap: 12,
  subtitleSize: 26,
  bodyGap: 28,
  footer: 66,
};

/** Approximate advance width of one character of the bundled sans font, in em. */
function charEm(ch: string): number {
  if (ch === " ") return 0.27;
  if ("iljI.,:;'!|()[]".includes(ch)) return 0.27;
  if ("tfr-".includes(ch)) return 0.36;
  if ("mwMW@%".includes(ch)) return 0.84;
  if (/[A-Z]/.test(ch)) return 0.66;
  if (/[0-9$€£₹]/.test(ch)) return 0.6;
  return 0.54;
}

/** Estimated rendered width of `text` in pixels at `fontSize`. */
export function textWidth(text: string, fontSize: number): number {
  let em = 0;
  for (const ch of text) em += charEm(ch);
  return em * fontSize;
}

/** Lines a title will take at its chosen size, with a 6% safety margin. */
export function titleLines(text: string, fontSize: number, width: number): number {
  return textWidth(text, fontSize) * 1.06 > width ? 2 : 1;
}

/** Height left for the card body once the title, subtitle and footer are placed. */
export function bodyHeight(title: string, hasSubtitle: boolean, width: number): number {
  const t = titleLayout(title, width);
  const titleH = titleLines(t.text, t.fontSize, width) * t.fontSize * FRAME.titleLineHeight;
  const subtitleH = hasSubtitle ? FRAME.subtitleGap + FRAME.subtitleSize * 1.2 : 0;
  return Math.floor(
    OG_HEIGHT -
      FRAME.accentBar -
      FRAME.padTop -
      FRAME.padBottom -
      FRAME.kicker -
      FRAME.titleGap -
      titleH -
      subtitleH -
      FRAME.bodyGap -
      FRAME.footer,
  );
}

/** How many rows of `rowHeight` fit in `height` after `reserved` pixels, at least 1. */
export function rowsThatFit(height: number, reserved: number, rowHeight: number, max: number): number {
  return Math.max(1, Math.min(max, Math.floor((height - reserved) / rowHeight)));
}

/**
 * Font size for stat values in tiles of `width` pixels: the largest size at
 * which every value fits on two lines and no single word has to break.
 */
export function statValueSize(values: string[], width: number, sizes = [64, 56, 48, 40, 34]): number {
  for (const size of sizes) {
    const ok = values.every(
      (v) => v.length <= fits(width, size, 2) && v.split(/\s+/).every((w) => w.length <= fits(width, size, 1)),
    );
    if (ok) return size;
  }
  return sizes[sizes.length - 1];
}

// ---------- Table ----------

export interface TablePreview {
  headers: { label: string; right: boolean }[];
  rows: string[][];
  hiddenRows: number;
  hiddenColumns: number;
}

export function tablePreview(data: TableData, maxRows = 5, maxCols = 5, cellChars = 22): TablePreview {
  const columns = data.columns.slice(0, maxCols);
  const numeric = columns.map((c) => data.rows.some((r) => typeof r[c.key] === "number"));
  return {
    headers: columns.map((c, i) => ({ label: clip(c.label, cellChars), right: (c.align ?? (numeric[i] ? "right" : "left")) === "right" })),
    rows: data.rows.slice(0, maxRows).map((r) =>
      columns.map((c) => {
        const v = r[c.key];
        if (v === null || v === undefined) return "";
        return typeof v === "number" ? formatNumber(v, c.format) : clip(v, cellChars);
      }),
    ),
    hiddenRows: Math.max(0, data.rows.length - maxRows),
    hiddenColumns: Math.max(0, data.columns.length - maxCols),
  };
}

// ---------- Comparison ----------

export interface ComparisonPreview {
  beforeLabel: string;
  afterLabel: string;
  groupName: string | null;
  rows: { label: string; before: string; after: string }[];
  hiddenRows: number;
}

/** Cells are clipped to one line each (`labelChars`, `valueChars`) so rows keep a fixed height. */
export function comparisonPreview(data: ComparisonData, maxRows = 4, labelChars = 28, valueChars = 34): ComparisonPreview {
  const group = data.groups[0];
  return {
    beforeLabel: clip(data.beforeLabel, valueChars),
    afterLabel: clip(data.afterLabel, valueChars),
    groupName: data.groups.length > 1 ? clip(group.name, labelChars) : null,
    rows: group.rows.slice(0, maxRows).map((r) => ({
      label: clip(r.label, labelChars),
      before: clip(r.before, valueChars),
      after: clip(r.after, valueChars),
    })),
    hiddenRows: data.groups.reduce((n, g) => n + g.rows.length, 0) - Math.min(maxRows, group.rows.length),
  };
}

// ---------- Calculator ----------

export interface CalculatorPreview {
  inputs: { label: string; value: string }[];
  primary: { label: string; value: string } | null;
  others: { label: string; value: string }[];
}

/** The calculator at its default slider positions. */
export function calculatorPreview(data: CalculatorData, maxInputs = 4, maxOthers = 2): CalculatorPreview {
  const values = Object.fromEntries(data.inputs.map((i) => [i.id, i.default]));
  const results = data.outputs.map((o) => {
    const parsed = parseFormula(o.formula);
    const value = parsed.ok ? evaluateFormula(parsed.ast, values) : NaN;
    return { label: clip(o.label, 40), value: formatNumber(value, o.format), primary: o.primary === true };
  });
  const primaryIndex = Math.max(0, results.findIndex((r) => r.primary));
  return {
    inputs: data.inputs.slice(0, maxInputs).map((i) => ({ label: clip(i.label, 34), value: formatNumber(i.default, i.format) })),
    primary: results[primaryIndex] ? { label: results[primaryIndex].label, value: results[primaryIndex].value } : null,
    others: results
      .filter((_, i) => i !== primaryIndex)
      .slice(0, maxOthers)
      .map(({ label, value }) => ({ label, value })),
  };
}

// ---------- Chart ----------

export interface ChartGeometry {
  width: number;
  height: number;
  plot: { left: number; top: number; right: number; bottom: number };
  ticks: { y: number; label: string; zero: boolean }[];
  categories: { x: number; label: string }[];
  /** SVG path data for each bar, with its colour. */
  bars: { d: string; color: string }[];
  lines: { d: string; color: string; end: { x: number; y: number } | null }[];
}

const TICK_FONT = 20;

/** Bar from the baseline to y: rounded at the data end, square at the baseline. */
function barPath(x: number, w: number, y0: number, y: number, radius: number): string {
  const h = Math.abs(y0 - y);
  if (h < 1) return "";
  const r = Math.min(radius, w / 2, h);
  const dir = y < y0 ? 1 : -1;
  const f = (n: number) => Math.round(n * 10) / 10;
  return `M${f(x)},${f(y0)}V${f(y + dir * r)}Q${f(x)},${f(y)} ${f(x + r)},${f(y)}H${f(x + w - r)}Q${f(x + w)},${f(y)} ${f(x + w)},${f(y + dir * r)}V${f(y0)}Z`;
}

/**
 * Positions for a chart drawn at `width` × `height`. The image is shown at
 * roughly half size in a feed, so marks are twice the web sizes (bars up to
 * 48px, 4px lines, 8px corner radius).
 */
export function chartGeometry(data: ChartData, width: number, height: number): ChartGeometry {
  const all = data.series.flatMap((s) => s.values).filter((v): v is number => v !== null);
  const ticks = niceTicks(all.length ? Math.min(...all) : 0, all.length ? Math.max(...all) : 0, 4);
  const lo = ticks[0];
  const hi = ticks[ticks.length - 1];
  const fmt = data.format ?? {};
  const axisFmt = { ...fmt, decimals: undefined, compact: fmt.compact || Math.max(Math.abs(lo), Math.abs(hi)) >= 10000 };
  const tickLabels = ticks.map((t) => formatNumber(t, axisFmt));

  // Digits and currency signs are wider than average letters.
  const left = Math.ceil(Math.max(...tickLabels.map((l) => l.length)) * TICK_FONT * 0.66) + 20;
  const plot = { left, top: 12, right: width - 8, bottom: height - 40 };
  const plotW = plot.right - plot.left;
  const plotH = plot.bottom - plot.top;
  const y = (v: number) => plot.top + ((hi - v) / (hi - lo)) * plotH;
  const y0 = y(0);

  const n = data.categories.length;
  const band = plotW / n;
  const cx = (i: number) => plot.left + band * (i + 0.5);

  const longest = Math.max(...data.categories.map((c) => c.length));
  const every = Math.max(1, Math.ceil(((Math.min(longest, 14) + 1) * TICK_FONT * CHAR_EM) / band));
  const labelChars = Math.max(3, Math.floor((band * every) / (TICK_FONT * CHAR_EM)) - 1);

  const geometry: ChartGeometry = {
    width,
    height,
    plot,
    ticks: ticks.map((t, i) => ({ y: y(t), label: tickLabels[i], zero: t === 0 })),
    categories: data.categories
      .map((c, i) => ({ x: cx(i), label: clip(c, labelChars), i }))
      .filter((c) => c.i % every === 0)
      .map(({ x, label }) => ({ x, label })),
    bars: [],
    lines: [],
  };

  if (data.kind === "bar") {
    const k = data.series.length;
    const gap = 4;
    const barW = Math.max(4, Math.min(48, (band * 0.7 - gap * (k - 1)) / k));
    const groupW = barW * k + gap * (k - 1);
    data.series.forEach((s, si) => {
      s.values.forEach((v, ci) => {
        if (v === null) return;
        const d = barPath(cx(ci) - groupW / 2 + si * (barW + gap), barW, y0, y(v), 8);
        if (d) geometry.bars.push({ d, color: SERIES_COLORS[si] });
      });
    });
  } else {
    data.series.forEach((s, si) => {
      let d = "";
      let pen = false;
      let end: { x: number; y: number } | null = null;
      s.values.forEach((v, ci) => {
        if (v === null) {
          pen = false;
          return;
        }
        const p = { x: Math.round(cx(ci) * 10) / 10, y: Math.round(y(v) * 10) / 10 };
        d += `${pen ? "L" : "M"}${p.x},${p.y}`;
        pen = true;
        end = p;
      });
      geometry.lines.push({ d, color: SERIES_COLORS[si], end });
    });
  }
  return geometry;
}
