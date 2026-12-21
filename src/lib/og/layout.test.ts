import assert from "node:assert/strict";
import { test } from "node:test";
import { SAMPLE_CARDS } from "../cards/samples.ts";
import type { CalculatorCard, ChartCard, ComparisonCard, TableCard } from "../cards/types.ts";
import {
  bodyHeight,
  calculatorPreview,
  chartGeometry,
  clip,
  comparisonPreview,
  rowsThatFit,
  statValueSize,
  tablePreview,
  titleLayout,
} from "./layout.ts";

const sample = <T>(id: string) => SAMPLE_CARDS.find((s) => s.id === id)!.card as T;

test("clip keeps short text and cuts long text at a word", () => {
  assert.equal(clip("Short", 10), "Short");
  assert.equal(clip("Smaller teams with AI assistance", 22), "Smaller teams with AI…");
  assert.equal(clip("Supercalifragilistic", 8), "Superca…");
  assert.ok(clip("x".repeat(100), 30).length <= 30);
});

test("titles step down in size and never pass two lines", () => {
  assert.equal(titleLayout("MVP cost calculator", 1072).fontSize, 60);
  const long = titleLayout("A".repeat(300), 1072);
  assert.equal(long.fontSize, 44);
  assert.ok(long.text.endsWith("…"));
});

test("the body gets less room under a long title and a subtitle", () => {
  const short = bodyHeight("Short title", false, 1072);
  const long = bodyHeight("Full-stack software development: before 2022 vs. now, and what changed", true, 1072);
  assert.ok(short > long);
  assert.ok(long >= 200, `body too small: ${long}`);
});

test("rowsThatFit is at least one and at most the maximum", () => {
  assert.equal(rowsThatFit(100, 90, 50, 5), 1);
  assert.equal(rowsThatFit(1000, 0, 50, 5), 5);
  assert.equal(rowsThatFit(250, 70, 55, 5), 3);
});

test("stat values shrink until every value fits on two lines", () => {
  assert.equal(statValueSize(["12"], 500), 64);
  const size = statValueSize(["Days to weeks", "AI + human"], 200);
  assert.ok(size < 64);
});

test("table preview formats numbers and counts what is hidden", () => {
  const p = tablePreview(sample<TableCard>("cost-ranges-table").data, 3, 4);
  assert.deepEqual(
    p.headers.map((h) => h.right),
    [false, false, true, true],
  );
  assert.deepEqual(p.rows[0], ["MVP", "Global", "$25K", "$80K"]);
  assert.equal(p.hiddenRows, 3);
  assert.equal(p.hiddenColumns, 2);
});

test("comparison preview shows the first group and counts the rest", () => {
  const data = sample<ComparisonCard>("software-dev-before-and-now").data;
  const p = comparisonPreview(data, 3, 20, 22);
  assert.equal(p.groupName, "Team & time");
  assert.equal(p.rows.length, 3);
  assert.equal(p.rows[1].after, "Smaller teams with AI…");
  const total = data.groups.reduce((n, g) => n + g.rows.length, 0);
  assert.equal(p.hiddenRows, total - 3);
});

test("calculator preview evaluates outputs at the default slider values", () => {
  const p = calculatorPreview(sample<CalculatorCard>("mvp-cost-calculator").data);
  assert.deepEqual(p.primary, { label: "Estimated total cost", value: "$16,400" });
  assert.deepEqual(p.others, [
    { label: "Monthly spend", value: "$8,200" },
    { label: "Spent on AI tools", value: "$400" },
  ]);
  assert.equal(p.inputs[3].value, "2 months");
});

test("chart geometry keeps marks inside the plot", () => {
  for (const id of ["development-cost-by-size", "weekly-views-example"]) {
    const g = chartGeometry(sample<ChartCard>(id).data, 1072, 220);
    const numbers = [...g.bars.map((b) => b.d), ...g.lines.map((l) => l.d)]
      .join(" ")
      .match(/-?\d+(\.\d+)?/g)!
      .map(Number);
    assert.ok(numbers.every((n) => n >= 0 && n <= 1072), id);
    assert.ok(g.ticks.length >= 2);
    assert.equal(g.ticks.find((t) => t.zero)?.y, g.plot.bottom);
  }
});

test("bar chart has one bar per value and a 48px cap on thickness", () => {
  const g = chartGeometry(sample<ChartCard>("development-cost-by-size").data, 1072, 220);
  assert.equal(g.bars.length, 6);
  const widths = g.bars.map((b) => {
    const xs = b.d.match(/[MH](-?\d+(\.\d+)?)/g)!.map((s) => Number(s.slice(1)));
    return Math.max(...xs) - Math.min(...xs);
  });
  assert.ok(widths.every((w) => w <= 48.01), JSON.stringify(widths));
});
