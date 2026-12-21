/** Linear-scale helpers for the SVG charts. */

/** A "nice" step (1, 2, 2.5 or 5 times a power of ten) covering `span` in about `count` steps. */
export function niceStep(span: number, count: number): number {
  if (!(span > 0) || count < 1) return 1;
  const raw = span / count;
  const power = 10 ** Math.floor(Math.log10(raw));
  const fraction = raw / power;
  const nice = fraction <= 1 ? 1 : fraction <= 2 ? 2 : fraction <= 2.5 ? 2.5 : fraction <= 5 ? 5 : 10;
  return nice * power;
}

/**
 * Axis ticks for values in [min, max]. The domain always includes 0, so bars
 * grow from a single baseline. Returns the ticks; the first and last are the
 * domain ends.
 */
export function niceTicks(min: number, max: number, count = 5): number[] {
  let lo = Math.min(0, Number.isFinite(min) ? min : 0);
  let hi = Math.max(0, Number.isFinite(max) ? max : 0);
  if (lo === hi) hi = lo + 1;
  const step = niceStep(hi - lo, count);
  lo = Math.floor(lo / step) * step;
  hi = Math.ceil(hi / step) * step;
  const ticks: number[] = [];
  // Round each tick to the step's precision to avoid 0.30000000000000004.
  const decimals = Math.max(0, -Math.floor(Math.log10(step)) + 1);
  for (let v = lo; v <= hi + step / 2; v += step) {
    ticks.push(Number(v.toFixed(decimals)));
  }
  return ticks;
}

/**
 * Fits an axis label into `maxChars` per line: one line if it fits, else two
 * lines split at the space nearest the middle, else one line cut with "…".
 */
export function wrapLabel(label: string, maxChars: number): string[] {
  const max = Math.max(2, Math.floor(maxChars));
  if (label.length <= max) return [label];
  let split = -1;
  // Only spaces where the first line fits; of those, the one nearest the middle.
  for (let i = 1; i <= max && i < label.length; i++) {
    if (label[i] === " " && (split < 0 || Math.abs(i - label.length / 2) < Math.abs(split - label.length / 2))) split = i;
  }
  const cut = (s: string) => (s.length <= max ? s : `${s.slice(0, max - 1).trimEnd()}…`);
  if (split > 0) return [label.slice(0, split), cut(label.slice(split + 1))];
  return [cut(label)];
}
