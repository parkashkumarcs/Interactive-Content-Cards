import assert from "node:assert/strict";
import { test } from "node:test";
import {
  chartToGrid,
  comparisonToGrid,
  gridToChart,
  gridToComparison,
  gridToStats,
  gridToTable,
  parseGrid,
  parseNumberCell,
  statsToGrid,
  tableToGrid,
} from "./grid.ts";
import { SAMPLE_CARDS } from "./samples.ts";
import { validateCard } from "./validate.ts";

function ok<T>(r: { ok: true; data: T } | { ok: false; error: string }): T {
  if (!r.ok) throw new Error(r.error);
  return r.data;
}

test("parseGrid reads tab-separated text from a spreadsheet", () => {
  assert.deepEqual(parseGrid("Name\tCost\r\nMVP\t$25,000\r\n\r\n"), [
    ["Name", "Cost"],
    ["MVP", "$25,000"],
  ]);
});

test("parseGrid reads CSV with quoted cells, commas and line breaks", () => {
  assert.deepEqual(parseGrid('a,b\n"x, y","line 1\nline 2"\n"say ""hi""",3'), [
    ["a", "b"],
    ["x, y", "line 1\nline 2"],
    ['say "hi"', "3"],
  ]);
});

test("parseNumberCell understands grouping, currency, percent and signs", () => {
  assert.deepEqual(parseNumberCell("$25,000"), { value: 25000, prefix: "$", suffix: "" });
  assert.deepEqual(parseNumberCell("-$1,500.5"), { value: -1500.5, prefix: "$", suffix: "" });
  assert.deepEqual(parseNumberCell("$-3"), { value: -3, prefix: "$", suffix: "" });
  assert.deepEqual(parseNumberCell("12.5%"), { value: 12.5, prefix: "", suffix: "%" });
  assert.deepEqual(parseNumberCell(".5"), { value: 0.5, prefix: "", suffix: "" });
  for (const bad of ["", "abc", "2–5", "1,23", "--1", "$", "1.2.3", "Week 1"]) {
    assert.equal(parseNumberCell(bad), null, bad);
  }
});

test("gridToTable detects numeric columns and their currency", () => {
  const data = ok(gridToTable(parseGrid("Project\tCost\tShare\nMVP\t$25,000\t12%\nSaaS\t$100,000\t\n")));
  assert.deepEqual(data.columns, [
    { key: "c0", label: "Project" },
    { key: "c1", label: "Cost", format: { prefix: "$" } },
    { key: "c2", label: "Share", format: { suffix: "%" } },
  ]);
  assert.deepEqual(data.rows, [
    { c0: "MVP", c1: 25000, c2: 12 },
    { c0: "SaaS", c1: 100000, c2: null },
  ]);
});

test("gridToTable keeps a column as text when any cell is not a number", () => {
  const data = ok(gridToTable(parseGrid("A\tB\n1\tx\n2\t3")));
  assert.deepEqual(data.rows, [
    { c0: 1, c1: "x" },
    { c0: 2, c1: "3" },
  ]);
});

test("gridToChart reads categories and series, and reports bad cells", () => {
  const data = ok(gridToChart(parseGrid("Size\tBefore\tNow\nMVP\t$52,500\t$7,500\nSaaS\t$200,000\t"), "bar"));
  assert.deepEqual(data, {
    kind: "bar",
    categories: ["MVP", "SaaS"],
    series: [
      { name: "Before", values: [52500, 200000] },
      { name: "Now", values: [7500, null] },
    ],
    format: { prefix: "$" },
  });
  const bad = gridToChart(parseGrid("Size\tBefore\nMVP\tlots"), "bar");
  assert.deepEqual(bad, { ok: false, error: 'Row 2, column 2: "lots" is not a number.' });
});

test("gridToComparison makes tabs from rows with only a first cell", () => {
  const data = ok(gridToComparison(parseGrid("Item\tBefore\tAfter\nCost\t\t\nMVP\t$25K\t$3K\nTime\t\t\nMVP\t3 months\t2 weeks")));
  assert.deepEqual(data, {
    beforeLabel: "Before",
    afterLabel: "After",
    groups: [
      { name: "Cost", rows: [{ label: "MVP", before: "$25K", after: "$3K" }] },
      { name: "Time", rows: [{ label: "MVP", before: "3 months", after: "2 weeks" }] },
    ],
  });
});

test("converters ask for a heading row plus data", () => {
  assert.equal(gridToTable(parseGrid("Only a heading")).ok, false);
  assert.equal(gridToStats([]).ok, false);
});

test("every sample card survives a round trip through pasted text", () => {
  for (const { id, card } of SAMPLE_CARDS) {
    let data: unknown;
    switch (card.type) {
      case "table":
        data = ok(gridToTable(parseGrid(tableToGrid(card.data))));
        break;
      case "chart":
        data = ok(gridToChart(parseGrid(chartToGrid(card.data)), card.data.kind));
        break;
      case "comparison":
        data = ok(gridToComparison(parseGrid(comparisonToGrid(card.data))));
        assert.deepEqual(data, card.data, id);
        break;
      case "stats":
        data = ok(gridToStats(parseGrid(statsToGrid(card.data))));
        assert.deepEqual(data, card.data, id);
        break;
      case "calculator":
        continue;
    }
    const result = validateCard({ ...card, data });
    assert.ok(result.ok, `${id}: ${result.ok ? "" : result.errors.join("; ")}`);
  }
});
