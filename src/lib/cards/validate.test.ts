import assert from "node:assert/strict";
import { test } from "node:test";
import { SAMPLE_CARDS } from "./samples.ts";
import { LIMITS, validateCard } from "./validate.ts";

function errorsOf(input: unknown): string[] {
  const result = validateCard(input);
  return result.ok ? [] : result.errors;
}

test("every sample card is valid and survives validation unchanged", () => {
  for (const { id, card } of SAMPLE_CARDS) {
    const result = validateCard(card);
    assert.ok(result.ok, `${id}: ${result.ok ? "" : result.errors.join("; ")}`);
    assert.deepEqual(result.card, card, id);
  }
});

test("rejects non-objects, unknown types and wrong versions", () => {
  assert.deepEqual(errorsOf(null), ["Card must be an object"]);
  assert.match(errorsOf({ version: 1, type: "video", title: "x", data: {} }).join(), /type: must be one of/);
  assert.match(errorsOf({ version: 2, type: "stats", title: "x", data: { tiles: [{ label: "a", value: "1" }] } }).join(), /version: must be 1/);
});

test("drops unknown fields, including markup-carrying ones", () => {
  const result = validateCard({
    version: 1,
    type: "stats",
    title: "  Hello  ",
    html: "<script>alert(1)</script>",
    style: "body{display:none}",
    data: { tiles: [{ label: "a", value: 3, onclick: "x" }], extra: true },
  });
  assert.ok(result.ok);
  assert.deepEqual(result.card, {
    version: 1,
    type: "stats",
    title: "Hello",
    data: { tiles: [{ label: "a", value: "3" }] },
  });
});

test("table rows keep only declared columns and reject objects in cells", () => {
  const ok = validateCard({
    version: 1,
    type: "table",
    title: "T",
    data: { columns: [{ key: "a", label: "A" }], rows: [{ a: 1, b: "ignored" }, { a: "" }] },
  });
  assert.ok(ok.ok);
  assert.deepEqual(ok.card.data, { columns: [{ key: "a", label: "A" }], rows: [{ a: 1 }, { a: null }] });

  const bad = errorsOf({
    version: 1,
    type: "table",
    title: "T",
    data: { columns: [{ key: "a", label: "A" }, { key: "a", label: "B" }], rows: [{ a: { x: 1 } }] },
  });
  assert.ok(bad.some((e) => e.includes('"a" is used twice')));
  assert.ok(bad.some((e) => e.includes("data.rows[0].a: must be text or a number")));
});

test("chart series must match the categories and stay within the palette", () => {
  const mismatch = errorsOf({
    version: 1,
    type: "chart",
    title: "C",
    data: { kind: "bar", categories: ["a", "b"], series: [{ name: "s", values: [1] }] },
  });
  assert.ok(mismatch.some((e) => e.includes("has 1 values but there are 2 categories")));

  const tooMany = errorsOf({
    version: 1,
    type: "chart",
    title: "C",
    data: {
      kind: "line",
      categories: ["a"],
      series: Array.from({ length: LIMITS.chartSeries + 1 }, (_, i) => ({ name: `s${i}`, values: [i] })),
    },
  });
  assert.ok(tooMany.some((e) => e.includes(`the limit is ${LIMITS.chartSeries}`)));
});

test("calculator formulas must parse and use only declared inputs", () => {
  const base = {
    version: 1,
    type: "calculator",
    title: "Calc",
    data: {
      inputs: [{ id: "a", label: "A", min: 0, max: 10, step: 1, default: 5 }],
      outputs: [{ label: "Out", formula: "a * 2" }],
    },
  };
  assert.ok(validateCard(base).ok);

  const withOutput = (formula: string) => ({ ...base, data: { ...base.data, outputs: [{ label: "Out", formula }] } });
  assert.ok(errorsOf(withOutput("a * b")).some((e) => e.includes("unknown input(s): b")));
  assert.ok(errorsOf(withOutput("alert(a)")).some((e) => e.includes('Unknown function "alert"')));

  const badInput = errorsOf({
    ...base,
    data: { ...base.data, inputs: [{ id: "1x", label: "A", min: 5, max: 1, step: 1, default: 3 }] },
  });
  assert.ok(badInput.some((e) => e.includes("must start with a letter")));
});

test("only one calculator output may be primary", () => {
  const errors = errorsOf({
    version: 1,
    type: "calculator",
    title: "Calc",
    data: {
      inputs: [{ id: "a", label: "A", min: 0, max: 10, step: 1, default: 5 }],
      outputs: [
        { label: "One", formula: "a", primary: true },
        { label: "Two", formula: "a", primary: true },
      ],
    },
  });
  assert.ok(errors.includes("data.outputs: only one output can be primary"));
});

test("enforces text length limits", () => {
  const errors = errorsOf({
    version: 1,
    type: "stats",
    title: "x".repeat(LIMITS.title + 1),
    data: { tiles: [{ label: "a", value: "1" }] },
  });
  assert.ok(errors.includes(`title: must be at most ${LIMITS.title} characters`));
});

test("starter cards for every type are valid", async () => {
  const { starterCard } = await import("./templates.ts");
  const { CARD_TYPES } = await import("./types.ts");
  for (const type of CARD_TYPES) {
    const result = validateCard(starterCard(type));
    assert.ok(result.ok, `${type}: ${result.ok ? "" : result.errors.join("; ")}`);
  }
});

test("newSlug makes codes that match the database pattern", async () => {
  const { newSlug, SLUG_PATTERN } = await import("./slug.ts");
  const seen = new Set<string>();
  for (let i = 0; i < 200; i++) {
    const slug = newSlug();
    assert.match(slug, SLUG_PATTERN);
    seen.add(slug);
  }
  assert.equal(seen.size, 200);
});
