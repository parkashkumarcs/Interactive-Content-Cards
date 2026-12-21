import assert from "node:assert/strict";
import { test } from "node:test";
import { buildRequest, readResponse } from "./generate.ts";
import { answerSchema, modelOutputToCard } from "./schema.ts";
import { validateCard } from "../cards/validate.ts";

/** A completed Responses API reply carrying `answer` as its JSON text. */
function reply(answer: unknown) {
  return {
    status: "completed",
    output: [
      { type: "reasoning", summary: [] },
      { type: "message", role: "assistant", content: [{ type: "output_text", text: JSON.stringify(answer) }] },
    ],
  };
}

/** Strict mode: every object lists all keys as required and allows no others. */
function checkStrict(schema: unknown, path = "root"): void {
  if (Array.isArray(schema)) return schema.forEach((s, i) => checkStrict(s, `${path}[${i}]`));
  if (typeof schema !== "object" || schema === null) return;
  const s = schema as Record<string, unknown>;
  if (s.type === "object") {
    assert.equal(s.additionalProperties, false, `${path} must forbid other keys`);
    assert.deepEqual(
      [...(s.required as string[])].sort(),
      Object.keys(s.properties as object).sort(),
      `${path} must require every key`,
    );
  }
  assert.ok(!("const" in s), `${path} uses const`);
  for (const [k, v] of Object.entries(s)) checkStrict(v, `${path}.${k}`);
}

test("answer schema follows strict structured-output rules", () => {
  const any = answerSchema(null);
  checkStrict(any);
  assert.equal((any as { type: string }).type, "object");
  const cardChoices = ((any as { properties: { card: { anyOf: unknown[] } } }).properties.card.anyOf);
  assert.equal(cardChoices.length, 6); // five card types and null
  const one = (answerSchema("chart") as { properties: { card: { anyOf: unknown[] } } }).properties.card.anyOf;
  assert.equal(one.length, 2);
});

test("request asks for strict JSON and does not store the material", () => {
  type Req = { model: string; store: boolean; input: string; text: { format: { type: string; strict: boolean } } };
  const req = buildRequest("Revenue grew 40% in 2026.", "stats", "some-model") as unknown as Req;
  assert.equal(req.model, "some-model");
  assert.equal(req.store, false);
  assert.equal(req.text.format.type, "json_schema");
  assert.equal(req.text.format.strict, true);
  assert.match(req.input, /Make a stats card\./);
  assert.match(req.input, /<material>\nRevenue grew 40% in 2026\.\n<\/material>/);
  assert.match((buildRequest("x", null, "m") as unknown as Req).input, /Choose the best card type/);
});

test("table rows become keyed cells", () => {
  const card = modelOutputToCard({
    type: "table",
    title: "Costs",
    subtitle: null,
    source: null,
    note: null,
    data: {
      columns: [
        { label: "Size", align: null, format: null },
        { label: "Cost", align: "right", format: { prefix: "$", suffix: null, decimals: null, compact: true } },
      ],
      rows: [["Small", 40000], ["Large", null]],
    },
  });
  const result = validateCard(card);
  assert.ok(result.ok, JSON.stringify(result));
  assert.deepEqual(result.card, {
    version: 1,
    type: "table",
    title: "Costs",
    data: {
      columns: [
        { key: "c0", label: "Size" },
        { key: "c1", label: "Cost", align: "right", format: { prefix: "$", compact: true } },
      ],
      rows: [
        { c0: "Small", c1: 40000 },
        { c0: "Large", c1: null },
      ],
      searchable: false,
    },
  });
});

test("calculator keeps only the first primary output", () => {
  const out = modelOutputToCard({
    type: "calculator",
    title: "Cost",
    subtitle: null,
    source: null,
    note: null,
    data: {
      inputs: [{ id: "devs", label: "Developers", min: 1, max: 10, step: 1, default: 2, format: null }],
      outputs: [
        { label: "A", formula: "devs * 2", format: null, primary: true },
        { label: "B", formula: "devs * 3", format: null, primary: true },
      ],
    },
  });
  const result = validateCard(out);
  assert.ok(result.ok, JSON.stringify(result));
  if (result.card.type !== "calculator") throw new Error("wrong type");
  assert.deepEqual(
    result.card.data.outputs.map((o) => o.primary ?? false),
    [true, false],
  );
});

test("a good reply becomes a card", () => {
  const result = readResponse(
    reply({
      card: {
        type: "stats",
        title: "Key numbers",
        subtitle: null,
        source: "Company report",
        note: null,
        data: { tiles: [{ label: "Growth", value: "40%", caption: null }] },
      },
      problem: null,
    }),
  );
  assert.ok(result.ok, JSON.stringify(result));
  assert.deepEqual(result.card, {
    version: 1,
    type: "stats",
    title: "Key numbers",
    source: "Company report",
    data: { tiles: [{ label: "Growth", value: "40%" }] },
  });
});

test("no card: the model's reason is shown", () => {
  const result = readResponse(reply({ card: null, problem: "The text has no numbers to chart." }));
  assert.deepEqual(result.ok, false);
  if (!result.ok) assert.equal(result.message, "The text has no numbers to chart.");
});

test("refusals, cut-off replies and broken cards are errors", () => {
  const refused = readResponse({
    status: "completed",
    output: [{ type: "message", content: [{ type: "refusal", refusal: "No." }] }],
  });
  assert.equal(refused.ok, false);

  const cut = readResponse({ status: "incomplete", incomplete_details: { reason: "max_output_tokens" }, output: [] });
  assert.equal(cut.ok, false);
  if (!cut.ok) assert.match(cut.message, /too much for one card/);

  const broken = readResponse(
    reply({
      card: {
        type: "chart",
        title: "Sales",
        subtitle: null,
        source: null,
        note: null,
        data: { kind: "bar", categories: ["A", "B"], series: [{ name: "S", values: [1] }], format: null },
      },
      problem: null,
    }),
  );
  assert.equal(broken.ok, false);
  if (!broken.ok) assert.match(broken.detail ?? "", /1 values but there are 2 categories/);

  assert.equal(readResponse({ status: "completed", output: [] }).ok, false);
  assert.equal(readResponse(null).ok, false);
  const notJson = readResponse({
    status: "completed",
    output: [{ type: "message", content: [{ type: "output_text", text: "{oops" }] }],
  });
  assert.equal(notJson.ok, false);
});
