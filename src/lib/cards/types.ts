/**
 * Interactive Content Card (ICC) format, version 1.
 *
 * A card is plain JSON: it is what the editor saves, what the AI generator
 * returns and what the viewer renders. User content is never HTML; every card
 * type is drawn by our own components. Anything outside this shape is dropped
 * by `validateCard` before it is stored or rendered.
 */

export const CARD_FORMAT_VERSION = 1;

export const CARD_TYPES = ["table", "chart", "comparison", "stats", "calculator"] as const;
export type CardType = (typeof CARD_TYPES)[number];

/** How a number is shown. Applied with `formatNumber`. */
export interface NumberFormat {
  prefix?: string;
  suffix?: string;
  /** Fixed number of decimals. Omitted: up to 2, trailing zeros dropped. */
  decimals?: number;
  /** 12,900 -> 12.9K */
  compact?: boolean;
}

export type CellValue = string | number | null;

export interface TableColumn {
  key: string;
  label: string;
  align?: "left" | "right";
  format?: NumberFormat;
}

export interface TableData {
  columns: TableColumn[];
  rows: Record<string, CellValue>[];
  searchable?: boolean;
}

export interface ChartSeries {
  name: string;
  values: (number | null)[];
}

export interface ChartData {
  kind: "bar" | "line";
  categories: string[];
  series: ChartSeries[];
  format?: NumberFormat;
}

export interface ComparisonRow {
  label: string;
  before: string;
  after: string;
}

export interface ComparisonGroup {
  name: string;
  rows: ComparisonRow[];
}

export interface ComparisonData {
  beforeLabel: string;
  afterLabel: string;
  groups: ComparisonGroup[];
}

export interface StatTile {
  label: string;
  value: string;
  caption?: string;
}

export interface StatsData {
  tiles: StatTile[];
}

export interface CalculatorInput {
  id: string;
  label: string;
  min: number;
  max: number;
  step: number;
  default: number;
  format?: NumberFormat;
}

export interface CalculatorOutput {
  label: string;
  /** Arithmetic over input ids, e.g. `devs * (rate + tools) * months`. See formula.ts. */
  formula: string;
  format?: NumberFormat;
  /** Shown as the headline result. At most one output. */
  primary?: boolean;
}

export interface CalculatorData {
  inputs: CalculatorInput[];
  outputs: CalculatorOutput[];
}

interface CardBase {
  version: typeof CARD_FORMAT_VERSION;
  title: string;
  subtitle?: string;
  /** Where the figures come from. */
  source?: string;
  /** A caveat shown under the card, e.g. "Illustrative estimates". */
  note?: string;
}

export type TableCard = CardBase & { type: "table"; data: TableData };
export type ChartCard = CardBase & { type: "chart"; data: ChartData };
export type ComparisonCard = CardBase & { type: "comparison"; data: ComparisonData };
export type StatsCard = CardBase & { type: "stats"; data: StatsData };
export type CalculatorCard = CardBase & { type: "calculator"; data: CalculatorData };

export type Card = TableCard | ChartCard | ComparisonCard | StatsCard | CalculatorCard;
