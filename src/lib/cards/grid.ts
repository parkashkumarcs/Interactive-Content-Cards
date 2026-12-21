import type {
  CardType,
  CellValue,
  ChartData,
  ComparisonData,
  ComparisonGroup,
  NumberFormat,
  StatsData,
  TableColumn,
  TableData,
} from "./types.ts";

/**
 * Converts between pasted spreadsheet text (tab-separated from Excel or
 * Google Sheets, or CSV) and card data. The first row is always headings.
 * The output still goes through validateCard before it is saved.
 */

export type GridType = Exclude<CardType, "calculator">;
export type GridResult<T> = { ok: true; data: T } | { ok: false; error: string };

/** Split pasted text into rows of trimmed cells. Handles quoted cells, as Excel writes them. */
export function parseGrid(text: string): string[][] {
  const src = text.replace(/\r\n?/g, "\n");
  const delimiter = src.includes("\t") ? "\t" : ",";
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;

  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        quoted = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"' && cell.trim() === "") {
      quoted = true;
      cell = "";
    } else if (ch === delimiter) {
      row.push(cell.trim());
      cell = "";
    } else if (ch === "\n") {
      row.push(cell.trim());
      rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += ch;
    }
  }
  row.push(cell.trim());
  rows.push(row);

  // Drop blank rows.
  return rows.filter((r) => r.some((c) => c !== ""));
}

export interface ParsedNumber {
  value: number;
  prefix: string;
  suffix: string;
}

const NUMBER_CELL = /^(-?)\s*([$€£₹]?)\s*(-?)\s*((?:\d{1,3}(?:,\d{3})+|\d*)(?:\.\d+)?)\s*(%?)$/;

/** Read "1,250", "$25,000", "-3.5", "12%" as numbers. Anything else returns null. */
export function parseNumberCell(text: string): ParsedNumber | null {
  const m = NUMBER_CELL.exec(text.trim());
  if (!m || !/\d/.test(m[4]) || (m[1] && m[3])) return null;
  const value = Number(m[4].replace(/,/g, "")) * (m[1] || m[3] ? -1 : 1);
  if (!Number.isFinite(value)) return null;
  return { value, prefix: m[2], suffix: m[5] };
}

/** The shared prefix/suffix of a numeric column, or null if any filled cell is not a number. */
function numericColumn(cells: string[]): NumberFormat | null {
  const filled = cells.filter((c) => c !== "");
  if (!filled.length) return null;
  const parsed = filled.map(parseNumberCell);
  if (parsed.some((p) => p === null)) return null;
  const first = parsed[0] as ParsedNumber;
  const format: NumberFormat = {};
  if (parsed.every((p) => p?.prefix === first.prefix) && first.prefix) format.prefix = first.prefix;
  if (parsed.every((p) => p?.suffix === first.suffix) && first.suffix) format.suffix = first.suffix;
  return format;
}

function cell(row: string[], i: number): string {
  return row[i] ?? "";
}

function needsHeaderAndRows(grid: string[][]): string | null {
  if (grid.length < 2) return "Paste a heading row and at least one data row.";
  return null;
}

export function gridToTable(grid: string[][]): GridResult<TableData> {
  const problem = needsHeaderAndRows(grid);
  if (problem) return { ok: false, error: problem };
  const [header, ...body] = grid;
  const width = Math.max(header.length, ...body.map((r) => r.length));

  const columns: TableColumn[] = [];
  const formats: (NumberFormat | null)[] = [];
  for (let i = 0; i < width; i++) {
    const format = numericColumn(body.map((r) => cell(r, i)));
    formats.push(format);
    const col: TableColumn = { key: `c${i}`, label: cell(header, i) || `Column ${i + 1}` };
    if (format && (format.prefix || format.suffix)) col.format = format;
    columns.push(col);
  }

  const rows = body.map((r) => {
    const out: Record<string, CellValue> = {};
    columns.forEach((col, i) => {
      const text = cell(r, i);
      if (text === "") out[col.key] = null;
      else out[col.key] = formats[i] ? (parseNumberCell(text) as ParsedNumber).value : text;
    });
    return out;
  });

  const data: TableData = { columns, rows };
  if (rows.length > 10) data.searchable = true;
  return { ok: true, data };
}

export function gridToChart(grid: string[][], kind: ChartData["kind"]): GridResult<ChartData> {
  const problem = needsHeaderAndRows(grid);
  if (problem) return { ok: false, error: problem };
  const [header, ...body] = grid;
  if (header.length < 2) {
    return { ok: false, error: "Put the categories in the first column and at least one column of numbers after it." };
  }

  const categories = body.map((r, i) => cell(r, 0) || `Row ${i + 1}`);
  let format: NumberFormat | undefined;
  const series = [];
  for (let s = 1; s < header.length; s++) {
    const values: (number | null)[] = [];
    for (let r = 0; r < body.length; r++) {
      const text = cell(body[r], s);
      if (text === "") {
        values.push(null);
        continue;
      }
      const n = parseNumberCell(text);
      if (!n) return { ok: false, error: `Row ${r + 2}, column ${s + 1}: "${text}" is not a number.` };
      if (!format) format = { ...(n.prefix && { prefix: n.prefix }), ...(n.suffix && { suffix: n.suffix }) };
      values.push(n.value);
    }
    series.push({ name: cell(header, s) || `Series ${s}`, values });
  }

  const data: ChartData = { kind, categories, series };
  if (format && (format.prefix || format.suffix)) data.format = format;
  return { ok: true, data };
}

/**
 * Headings: [anything, before label, after label]. A row with only its first
 * cell filled starts a new group (shown as a tab).
 */
export function gridToComparison(grid: string[][]): GridResult<ComparisonData> {
  const problem = needsHeaderAndRows(grid);
  if (problem) return { ok: false, error: problem };
  const [header, ...body] = grid;
  const beforeLabel = cell(header, 1);
  const afterLabel = cell(header, 2);
  if (!beforeLabel || !afterLabel) {
    return { ok: false, error: 'The heading row needs three cells, for example: "Item, Before, After".' };
  }

  const groups: ComparisonGroup[] = [];
  for (const r of body) {
    const isGroupRow = cell(r, 0) !== "" && cell(r, 1) === "" && cell(r, 2) === "";
    if (isGroupRow) {
      groups.push({ name: cell(r, 0), rows: [] });
      continue;
    }
    if (!groups.length) groups.push({ name: "Overview", rows: [] });
    groups[groups.length - 1].rows.push({ label: cell(r, 0), before: cell(r, 1), after: cell(r, 2) });
  }
  return { ok: true, data: { beforeLabel, afterLabel, groups } };
}

/** Headings: [label, value, caption]. */
export function gridToStats(grid: string[][]): GridResult<StatsData> {
  const problem = needsHeaderAndRows(grid);
  if (problem) return { ok: false, error: problem };
  const tiles = grid.slice(1).map((r) => {
    const tile = { label: cell(r, 0), value: cell(r, 1) };
    return cell(r, 2) ? { ...tile, caption: cell(r, 2) } : tile;
  });
  return { ok: true, data: { tiles } };
}

// ---------- Card data -> pasteable text ----------

function tsvCell(value: string): string {
  return /[\t\n"]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

function toTsv(rows: string[][]): string {
  return rows.map((r) => r.map(tsvCell).join("\t")).join("\n");
}

function numberText(value: number | null, format?: NumberFormat): string {
  if (value === null) return "";
  // Only symbols that parseNumberCell reads back; other prefixes and suffixes stay in the column format.
  const prefix = format?.prefix && /^[$€£₹]$/.test(format.prefix) ? format.prefix : "";
  const suffix = format?.suffix?.trim() === "%" ? "%" : "";
  return `${value < 0 ? "-" : ""}${prefix}${Math.abs(value)}${suffix}`;
}

export function tableToGrid(data: TableData): string {
  return toTsv([
    data.columns.map((c) => c.label),
    ...data.rows.map((r) =>
      data.columns.map((c) => {
        const v = r[c.key];
        return typeof v === "number" ? numberText(v, c.format) : (v ?? "");
      }),
    ),
  ]);
}

export function chartToGrid(data: ChartData): string {
  return toTsv([
    ["Category", ...data.series.map((s) => s.name)],
    ...data.categories.map((c, i) => [c, ...data.series.map((s) => numberText(s.values[i] ?? null, data.format))]),
  ]);
}

export function comparisonToGrid(data: ComparisonData): string {
  const rows: string[][] = [["Item", data.beforeLabel, data.afterLabel]];
  const named = data.groups.length > 1;
  for (const g of data.groups) {
    if (named) rows.push([g.name, "", ""]);
    for (const r of g.rows) rows.push([r.label, r.before, r.after]);
  }
  return toTsv(rows);
}

export function statsToGrid(data: StatsData): string {
  return toTsv([["Label", "Value", "Caption"], ...data.tiles.map((t) => [t.label, t.value, t.caption ?? ""])]);
}
