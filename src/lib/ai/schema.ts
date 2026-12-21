import { CARD_FORMAT_VERSION, CARD_TYPES, type CardType } from "../cards/types.ts";
import { LIMITS } from "../cards/validate.ts";

/**
 * The JSON shape the model must answer in, written for OpenAI's strict
 * structured outputs: every object lists all its keys as required and allows
 * no others, and an optional value is a required key that may be null.
 *
 * It is close to the card format but not identical: table rows are lists of
 * cells (strict mode cannot describe objects with free-form keys) and missing
 * values are null. `modelOutputToCard` converts the answer to the card format;
 * `validateCard` then checks it like any other untrusted input.
 */

type Schema = Record<string, unknown>;

/** Rows a generated table may have. Lower than the editor's limit to keep answers short. */
export const AI_TABLE_ROWS = 60;

const str = (maxLength?: number): Schema => (maxLength ? { type: "string", maxLength } : { type: "string" });
const nullable = (schema: Schema): Schema => ({ anyOf: [schema, { type: "null" }] });
const nullableStr = (maxLength: number): Schema => ({ type: ["string", "null"], maxLength });
const list = (items: Schema, minItems: number, maxItems: number): Schema => ({
  type: "array",
  items,
  minItems,
  maxItems,
});
const object = (properties: Record<string, Schema>): Schema => ({
  type: "object",
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
});

const numberFormat = nullable(
  object({
    prefix: { type: ["string", "null"], description: 'Put before the number, e.g. "$".' },
    suffix: { type: ["string", "null"], description: 'Put after the number, e.g. "%" or " days".' },
    decimals: { type: ["integer", "null"], description: "Fixed decimals from 0 to 6, or null." },
    compact: { type: ["boolean", "null"], description: "true shows 12,900 as 12.9K." },
  }),
);

const DATA: Record<CardType, Schema> = {
  table: object({
    columns: list(
      object({
        label: str(LIMITS.label),
        align: { type: ["string", "null"], enum: ["left", "right", null] },
        format: numberFormat,
      }),
      1,
      LIMITS.tableColumns,
    ),
    rows: list(
      {
        type: "array",
        description: "One cell per column, in column order. Numbers as plain numbers.",
        items: { type: ["string", "number", "null"] },
      },
      1,
      AI_TABLE_ROWS,
    ),
  }),
  chart: object({
    kind: { type: "string", enum: ["bar", "line"] },
    categories: list(str(LIMITS.label), 1, LIMITS.chartCategories),
    series: list(
      object({
        name: str(LIMITS.label),
        values: {
          type: "array",
          description: "One value per category, in category order; null where the text gives none.",
          items: { type: ["number", "null"] },
        },
      }),
      1,
      LIMITS.chartSeries,
    ),
    format: numberFormat,
  }),
  comparison: object({
    beforeLabel: str(LIMITS.label),
    afterLabel: str(LIMITS.label),
    groups: list(
      object({
        name: str(LIMITS.label),
        rows: list(
          object({ label: str(LIMITS.label), before: str(LIMITS.text), after: str(LIMITS.text) }),
          1,
          LIMITS.comparisonRows,
        ),
      }),
      1,
      LIMITS.comparisonGroups,
    ),
  }),
  stats: object({
    tiles: list(
      object({ label: str(LIMITS.label), value: str(40), caption: nullableStr(LIMITS.label) }),
      1,
      LIMITS.statTiles,
    ),
  }),
  calculator: object({
    inputs: list(
      object({
        id: { type: "string", description: "Lowercase letters, digits and _; starts with a letter." },
        label: str(LIMITS.label),
        min: { type: "number" },
        max: { type: "number" },
        step: { type: "number" },
        default: { type: "number" },
        format: numberFormat,
      }),
      1,
      LIMITS.calculatorInputs,
    ),
    outputs: list(
      object({
        label: str(LIMITS.label),
        formula: { type: "string", description: "Arithmetic over input ids, e.g. devs * rate * months." },
        format: numberFormat,
        primary: { type: "boolean", description: "true for the one headline result." },
      }),
      1,
      LIMITS.calculatorOutputs,
    ),
  }),
};

function cardSchema(type: CardType): Schema {
  return object({
    type: { type: "string", enum: [type] },
    title: str(LIMITS.title),
    subtitle: nullableStr(LIMITS.subtitle),
    source: nullableStr(LIMITS.text),
    note: nullableStr(LIMITS.text),
    data: DATA[type],
  });
}

/** The whole answer: one card of `type` (or of any type), or null with the reason in `problem`. */
export function answerSchema(type: CardType | null): Schema {
  const cards = (type ? [type] : CARD_TYPES).map(cardSchema);
  return object({
    card: { anyOf: [...cards, { type: "null" }] },
    problem: {
      type: ["string", "null"],
      description: "Why no card could be made from the text. null when card is set.",
    },
  });
}

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

/** Drops object keys whose value is null, at any depth. Nulls inside lists stay. */
function dropNulls(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(dropNulls);
  if (!isObject(v)) return v;
  const out: Record<string, unknown> = {};
  for (const [k, val] of Object.entries(v)) if (val !== null) out[k] = dropNulls(val);
  return out;
}

/**
 * Converts the model's card to the card format. The result is still
 * untrusted: pass it to `validateCard`.
 */
export function modelOutputToCard(raw: unknown): unknown {
  const card = dropNulls(raw);
  if (!isObject(card) || !isObject(card.data)) return card;
  const out = { ...card, version: CARD_FORMAT_VERSION };

  if (card.type === "table" && Array.isArray(card.data.columns) && Array.isArray(card.data.rows)) {
    const columns = card.data.columns.map((c, i) => (isObject(c) ? { ...c, key: `c${i}` } : c));
    const rows = card.data.rows.map((r) =>
      Array.isArray(r) ? Object.fromEntries(columns.map((_, i) => [`c${i}`, r[i] ?? null])) : r,
    );
    return { ...out, data: { columns, rows, searchable: rows.length > 10 } };
  }

  if (card.type === "calculator" && Array.isArray(card.data.outputs)) {
    // Keep only the first output marked primary; the format allows one.
    let seen = false;
    const outputs = card.data.outputs.map((o) => {
      if (!isObject(o)) return o;
      const primary = o.primary === true && !seen;
      if (primary) seen = true;
      const { primary: _drop, ...rest } = o;
      void _drop;
      return primary ? { ...rest, primary } : rest;
    });
    return { ...out, data: { ...card.data, outputs } };
  }

  return out;
}
