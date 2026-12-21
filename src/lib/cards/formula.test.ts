import assert from "node:assert/strict";
import { test } from "node:test";
import { evaluateFormula, parseFormula } from "./formula.ts";

function run(src: string, vars: Record<string, number> = {}): number {
  const parsed = parseFormula(src);
  if (!parsed.ok) throw new Error(parsed.error);
  return evaluateFormula(parsed.ast, vars);
}

test("follows operator precedence and parentheses", () => {
  assert.equal(run("2 + 3 * 4"), 14);
  assert.equal(run("(2 + 3) * 4"), 20);
  assert.equal(run("10 - 4 - 3"), 3);
  assert.equal(run("2 ^ 3 ^ 2"), 512);
  assert.equal(run("-2 ^ 2"), -4);
  assert.equal(run("7 % 4"), 3);
  assert.equal(run("1.5e3 / .5"), 3000);
});

test("reads variables and lists them", () => {
  const parsed = parseFormula("devs * (rate + tools) * months");
  assert.ok(parsed.ok);
  assert.deepEqual(parsed.variables.sort(), ["devs", "months", "rate", "tools"]);
  assert.equal(evaluateFormula(parsed.ast, { devs: 2, rate: 4000, tools: 100, months: 2 }), 16400);
});

test("supports the allowed functions", () => {
  assert.equal(run("max(1, 5, 3)"), 5);
  assert.equal(run("min(a, 2)", { a: -1 }), -1);
  assert.equal(run("round(2.5) + floor(1.9) + ceil(0.1) + abs(-3)"), 3 + 1 + 1 + 3);
});

test("unknown variables give NaN and division by zero gives Infinity", () => {
  assert.ok(Number.isNaN(run("x + 1")));
  assert.equal(run("1 / 0"), Infinity);
});

test("does not resolve inherited object properties as variables", () => {
  assert.ok(Number.isNaN(run("constructor")));
  assert.ok(Number.isNaN(run("toString")));
});

test("rejects anything that is not arithmetic", () => {
  for (const bad of [
    "",
    "alert(1)",
    "process.exit()",
    "a; b",
    "`x`",
    "a = 1",
    "1 +",
    "(1 + 2",
    "1 + 2)",
    "max()",
    "round(1, 2)",
    "[1]",
    "x => x",
  ]) {
    assert.equal(parseFormula(bad).ok, false, `should reject: ${bad}`);
  }
});

test("rejects formulas that are too long or too deeply nested", () => {
  assert.equal(parseFormula("1+".repeat(200) + "1").ok, false);
  assert.equal(parseFormula("(".repeat(40) + "1" + ")".repeat(40)).ok, false);
  assert.equal(parseFormula("-".repeat(40) + "1").ok, false);
});
