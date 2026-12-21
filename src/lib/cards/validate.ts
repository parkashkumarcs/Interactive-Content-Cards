import { parseFormula } from "./formula.ts";
import { CARD_FORMAT_VERSION, CARD_TYPES } from "./types.ts";
import type {
  CalculatorData,
  CalculatorInput,
  CalculatorOutput,
  Card,
  CardType,
  CellValue,
  ChartData,
  ComparisonData,
  NumberFormat,
  StatsData,
  TableColumn,
  TableData,
} from "./types.ts";

/**
 * Checks untrusted input (editor saves, AI output, API calls) against the card
 * format and returns a clean copy. Unknown fields are dropped, so whatever is
 * stored or rendered has exactly the shape in types.ts.
 */

export const LIMITS = {
  title: 120,
  subtitle: 280,
  text: 500,
  label: 80,
  tableColumns: 12,
  tableRows: 500,
  chartCategories: 60,
  // The validated categorical palette has eight slots; a ninth series is never generated.
  chartSeries: 8,
  comparisonGroups: 6,
  comparisonRows: 40,
  statTiles: 8,
  calculatorInputs: 8,
  calculatorOutputs: 6,
} as const;

export type ValidationResult = { ok: true; card: Card } | { ok: false; errors: string[] };

const ID_PATTERN = /^[a-z][a-z0-9_]{0,31}$/i;

class Ctx {
  errors: string[] = [];
  error(path: string, message: string): undefined {
    this.errors.push(path ? `${path}: ${message}` : message);
    return undefined;
  }
}

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function text(ctx: Ctx, v: unknown, path: string, max: number): string | undefined {
  if (typeof v !== "string") return ctx.error(path, "must be text");
  const s = v.trim();
  if (!s) return ctx.error(path, "must not be empty");
  if (s.length > max) return ctx.error(path, `must be at most ${max} characters`);
  return s;
}

function optionalText(ctx: Ctx, v: unknown, path: string, max: number): string | undefined {
  if (v === undefined || v === null || v === "") return undefined;
  return text(ctx, v, path, max);
}

function finite(ctx: Ctx, v: unknown, path: string): number | undefined {
  if (typeof v !== "number" || !Number.isFinite(v)) return ctx.error(path, "must be a number");
  return v;
}

function list(ctx: Ctx, v: unknown, path: string, min: number, max: number): unknown[] {
  if (!Array.isArray(v)) {
    ctx.error(path, "must be a list");
    return [];
  }
  if (v.length < min) ctx.error(path, `needs at least ${min} item(s)`);
  if (v.length > max) {
    ctx.error(path, `has ${v.length} items; the limit is ${max}`);
    return [];
  }
  return v;
}

function numberFormat(ctx: Ctx, v: unknown, path: string): NumberFormat | undefined {
  if (v === undefined || v === null) return undefined;
  if (!isObject(v)) return ctx.error(path, "must be an object");
  const out: NumberFormat = {};
  const prefix = optionalText(ctx, v.prefix, `${path}.prefix`, 8);
  const suffix = optionalText(ctx, v.suffix, `${path}.suffix`, 12);
  if (prefix !== undefined) out.prefix = prefix;
  // Keep a leading space in a suffix such as " months".
  if (suffix !== undefined) out.suffix = typeof v.suffix === "string" && v.suffix.startsWith(" ") ? ` ${suffix}` : suffix;
  if (v.decimals !== undefined) {
    const d = finite(ctx, v.decimals, `${path}.decimals`);
    if (d !== undefined) {
      if (!Number.isInteger(d) || d < 0 || d > 6) ctx.error(`${path}.decimals`, "must be a whole number from 0 to 6");
      else out.decimals = d;
    }
  }
  if (v.compact !== undefined) {
    if (typeof v.compact !== "boolean") ctx.error(`${path}.compact`, "must be true or false");
    else out.compact = v.compact;
  }
  return out;
}

function tableData(ctx: Ctx, d: Record<string, unknown>): TableData {
  const columns: TableColumn[] = [];
  const keys = new Set<string>();
  list(ctx, d.columns, "data.columns", 1, LIMITS.tableColumns).forEach((c, i) => {
    const p = `data.columns[${i}]`;
    if (!isObject(c)) return ctx.error(p, "must be an object");
    const key = text(ctx, c.key, `${p}.key`, 40);
    const label = text(ctx, c.label, `${p}.label`, LIMITS.label);
    if (key && keys.has(key)) ctx.error(`${p}.key`, `"${key}" is used twice`);
    if (key === undefined || label === undefined) return;
    keys.add(key);
    const col: TableColumn = { key, label };
    if (c.align !== undefined) {
      if (c.align === "left" || c.align === "right") col.align = c.align;
      else ctx.error(`${p}.align`, 'must be "left" or "right"');
    }
    const format = numberFormat(ctx, c.format, `${p}.format`);
    if (format) col.format = format;
    columns.push(col);
  });

  const rows = list(ctx, d.rows, "data.rows", 1, LIMITS.tableRows).map((r, i) => {
    const p = `data.rows[${i}]`;
    const row: Record<string, CellValue> = {};
    if (!isObject(r)) {
      ctx.error(p, "must be an object");
      return row;
    }
    for (const col of columns) {
      const v = r[col.key];
      if (v === undefined || v === null || v === "") row[col.key] = null;
      else if (typeof v === "number" && Number.isFinite(v)) row[col.key] = v;
      else if (typeof v === "string") {
        if (v.length > LIMITS.text) ctx.error(`${p}.${col.key}`, `must be at most ${LIMITS.text} characters`);
        else row[col.key] = v;
      } else ctx.error(`${p}.${col.key}`, "must be text or a number");
    }
    return row;
  });

  const out: TableData = { columns, rows };
  if (d.searchable !== undefined) {
    if (typeof d.searchable !== "boolean") ctx.error("data.searchable", "must be true or false");
    else out.searchable = d.searchable;
  }
  return out;
}

function chartData(ctx: Ctx, d: Record<string, unknown>): ChartData {
  if (d.kind !== "bar" && d.kind !== "line") ctx.error("data.kind", 'must be "bar" or "line"');
  const kind = d.kind === "line" ? "line" : "bar";
  const categories = list(ctx, d.categories, "data.categories", 1, LIMITS.chartCategories).map(
    (c, i) => text(ctx, typeof c === "number" ? String(c) : c, `data.categories[${i}]`, LIMITS.label) ?? "",
  );
  const series = list(ctx, d.series, "data.series", 1, LIMITS.chartSeries).map((s, i) => {
    const p = `data.series[${i}]`;
    if (!isObject(s)) {
      ctx.error(p, "must be an object");
      return { name: "", values: [] };
    }
    const name = text(ctx, s.name, `${p}.name`, LIMITS.label) ?? "";
    const values = list(ctx, s.values, `${p}.values`, 0, LIMITS.chartCategories).map((v, j) =>
      v === null ? null : (finite(ctx, v, `${p}.values[${j}]`) ?? null),
    );
    if (Array.isArray(s.values) && s.values.length !== categories.length) {
      ctx.error(`${p}.values`, `has ${s.values.length} values but there are ${categories.length} categories`);
    }
    return { name, values };
  });
  const out: ChartData = { kind, categories, series };
  const format = numberFormat(ctx, d.format, "data.format");
  if (format) out.format = format;
  return out;
}

function comparisonData(ctx: Ctx, d: Record<string, unknown>): ComparisonData {
  const beforeLabel = text(ctx, d.beforeLabel, "data.beforeLabel", LIMITS.label) ?? "";
  const afterLabel = text(ctx, d.afterLabel, "data.afterLabel", LIMITS.label) ?? "";
  const groups = list(ctx, d.groups, "data.groups", 1, LIMITS.comparisonGroups).map((g, i) => {
    const p = `data.groups[${i}]`;
    if (!isObject(g)) {
      ctx.error(p, "must be an object");
      return { name: "", rows: [] };
    }
    const name = text(ctx, g.name, `${p}.name`, LIMITS.label) ?? "";
    const rows = list(ctx, g.rows, `${p}.rows`, 1, LIMITS.comparisonRows).map((r, j) => {
      const rp = `${p}.rows[${j}]`;
      if (!isObject(r)) {
        ctx.error(rp, "must be an object");
        return { label: "", before: "", after: "" };
      }
      return {
        label: text(ctx, r.label, `${rp}.label`, LIMITS.label) ?? "",
        before: text(ctx, r.before, `${rp}.before`, LIMITS.text) ?? "",
        after: text(ctx, r.after, `${rp}.after`, LIMITS.text) ?? "",
      };
    });
    return { name, rows };
  });
  return { beforeLabel, afterLabel, groups };
}

function statsData(ctx: Ctx, d: Record<string, unknown>): StatsData {
  const tiles = list(ctx, d.tiles, "data.tiles", 1, LIMITS.statTiles).map((t, i) => {
    const p = `data.tiles[${i}]`;
    if (!isObject(t)) {
      ctx.error(p, "must be an object");
      return { label: "", value: "" };
    }
    const tile = {
      label: text(ctx, t.label, `${p}.label`, LIMITS.label) ?? "",
      value: text(ctx, typeof t.value === "number" ? String(t.value) : t.value, `${p}.value`, 40) ?? "",
    };
    const caption = optionalText(ctx, t.caption, `${p}.caption`, LIMITS.label);
    return caption ? { ...tile, caption } : tile;
  });
  return { tiles };
}

function calculatorData(ctx: Ctx, d: Record<string, unknown>): CalculatorData {
  const ids = new Set<string>();
  const inputs: CalculatorInput[] = [];
  list(ctx, d.inputs, "data.inputs", 1, LIMITS.calculatorInputs).forEach((inp, i) => {
    const p = `data.inputs[${i}]`;
    if (!isObject(inp)) return ctx.error(p, "must be an object");
    const id = text(ctx, inp.id, `${p}.id`, 32);
    if (id !== undefined && !ID_PATTERN.test(id)) {
      ctx.error(`${p}.id`, "must start with a letter and use only letters, digits and _");
    } else if (id !== undefined && ids.has(id)) {
      ctx.error(`${p}.id`, `"${id}" is used twice`);
    }
    const label = text(ctx, inp.label, `${p}.label`, LIMITS.label);
    const min = finite(ctx, inp.min, `${p}.min`);
    const max = finite(ctx, inp.max, `${p}.max`);
    const step = finite(ctx, inp.step, `${p}.step`);
    const def = finite(ctx, inp.default, `${p}.default`);
    const format = numberFormat(ctx, inp.format, `${p}.format`);
    if (id === undefined || label === undefined || min === undefined || max === undefined) return;
    if (step === undefined || def === undefined) return;
    if (min >= max) return ctx.error(p, "min must be less than max");
    if (step <= 0 || step > max - min) return ctx.error(`${p}.step`, "must be above 0 and no more than max - min");
    if (def < min || def > max) return ctx.error(`${p}.default`, "must be between min and max");
    ids.add(id);
    inputs.push(format ? { id, label, min, max, step, default: def, format } : { id, label, min, max, step, default: def });
  });

  let primaryCount = 0;
  const outputs: CalculatorOutput[] = [];
  list(ctx, d.outputs, "data.outputs", 1, LIMITS.calculatorOutputs).forEach((o, i) => {
    const p = `data.outputs[${i}]`;
    if (!isObject(o)) return ctx.error(p, "must be an object");
    const label = text(ctx, o.label, `${p}.label`, LIMITS.label);
    const formula = text(ctx, o.formula, `${p}.formula`, 300);
    const format = numberFormat(ctx, o.format, `${p}.format`);
    if (label === undefined || formula === undefined) return;
    const parsed = parseFormula(formula);
    if (!parsed.ok) return ctx.error(`${p}.formula`, parsed.error);
    const unknown = parsed.variables.filter((v) => !ids.has(v));
    if (unknown.length) return ctx.error(`${p}.formula`, `uses unknown input(s): ${unknown.join(", ")}`);
    const out: CalculatorOutput = { label, formula };
    if (format) out.format = format;
    if (o.primary === true) {
      primaryCount++;
      out.primary = true;
    }
    outputs.push(out);
  });
  if (primaryCount > 1) ctx.error("data.outputs", "only one output can be primary");
  return { inputs, outputs };
}

/** Validate and normalize an untrusted card. Never throws. */
export function validateCard(input: unknown): ValidationResult {
  const ctx = new Ctx();
  if (!isObject(input)) return { ok: false, errors: ["Card must be an object"] };

  if (input.version !== CARD_FORMAT_VERSION) ctx.error("version", `must be ${CARD_FORMAT_VERSION}`);
  const type = input.type as CardType;
  if (!CARD_TYPES.includes(type)) {
    ctx.error("type", `must be one of: ${CARD_TYPES.join(", ")}`);
    return { ok: false, errors: ctx.errors };
  }

  const base = {
    version: CARD_FORMAT_VERSION as typeof CARD_FORMAT_VERSION,
    title: text(ctx, input.title, "title", LIMITS.title) ?? "",
    ...withOptional("subtitle", optionalText(ctx, input.subtitle, "subtitle", LIMITS.subtitle)),
    ...withOptional("source", optionalText(ctx, input.source, "source", LIMITS.text)),
    ...withOptional("note", optionalText(ctx, input.note, "note", LIMITS.text)),
  };

  if (!isObject(input.data)) {
    ctx.error("data", "must be an object");
    return { ok: false, errors: ctx.errors };
  }
  const d = input.data;

  let card: Card;
  switch (type) {
    case "table":
      card = { ...base, type, data: tableData(ctx, d) };
      break;
    case "chart":
      card = { ...base, type, data: chartData(ctx, d) };
      break;
    case "comparison":
      card = { ...base, type, data: comparisonData(ctx, d) };
      break;
    case "stats":
      card = { ...base, type, data: statsData(ctx, d) };
      break;
    case "calculator":
      card = { ...base, type, data: calculatorData(ctx, d) };
      break;
  }

  return ctx.errors.length ? { ok: false, errors: ctx.errors } : { ok: true, card };
}

function withOptional<K extends string>(key: K, value: string | undefined): Partial<Record<K, string>> {
  return value === undefined ? {} : ({ [key]: value } as Record<K, string>);
}
