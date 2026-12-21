import type { NumberFormat } from "./types.ts";

// A fixed locale, so the server and the browser print the same text and
// hydration never sees a mismatch.
const LOCALE = "en-US";

const formatters = new Map<string, Intl.NumberFormat>();

function formatter(decimals: number | undefined, compact: boolean): Intl.NumberFormat {
  const key = `${decimals ?? "auto"}|${compact}`;
  let f = formatters.get(key);
  if (!f) {
    f = new Intl.NumberFormat(LOCALE, {
      notation: compact ? "compact" : "standard",
      minimumFractionDigits: decimals ?? 0,
      maximumFractionDigits: decimals ?? (compact ? 1 : 2),
    });
    formatters.set(key, f);
  }
  return f;
}

/** Format a number for display. Non-finite values print as an em dash. */
export function formatNumber(value: number | null | undefined, fmt: NumberFormat = {}): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  const body = formatter(fmt.decimals, fmt.compact ?? false).format(Math.abs(value));
  const sign = value < 0 && body !== "0" ? "-" : "";
  return `${sign}${fmt.prefix ?? ""}${body}${fmt.suffix ?? ""}`;
}
