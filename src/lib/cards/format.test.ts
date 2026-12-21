import assert from "node:assert/strict";
import { test } from "node:test";
import { formatNumber } from "./format.ts";
import { niceStep, niceTicks, wrapLabel } from "./scale.ts";

test("formatNumber uses grouping, prefixes and suffixes", () => {
  assert.equal(formatNumber(16400, { prefix: "$" }), "$16,400");
  assert.equal(formatNumber(2.5, { suffix: " months" }), "2.5 months");
  assert.equal(formatNumber(1.234567), "1.23");
  assert.equal(formatNumber(3, { decimals: 2 }), "3.00");
});

test("formatNumber compacts large values", () => {
  assert.equal(formatNumber(12900, { compact: true }), "12.9K");
  assert.equal(formatNumber(700000, { prefix: "$", compact: true }), "$700K");
  assert.equal(formatNumber(1000000, { prefix: "$", compact: true }), "$1M");
});

test("formatNumber puts the sign before the prefix", () => {
  assert.equal(formatNumber(-1500, { prefix: "$" }), "-$1,500");
  assert.equal(formatNumber(-0.001, { decimals: 0 }), "0");
});

test("formatNumber prints a dash for missing or non-finite values", () => {
  assert.equal(formatNumber(null), "—");
  assert.equal(formatNumber(NaN), "—");
  assert.equal(formatNumber(Infinity), "—");
});

test("niceStep picks 1, 2, 2.5 or 5 times a power of ten", () => {
  assert.equal(niceStep(100, 5), 20);
  assert.equal(niceStep(700000, 5), 200000);
  assert.equal(niceStep(10, 4), 2.5);
  assert.equal(niceStep(0, 5), 1);
});

test("niceTicks always includes zero and covers the data", () => {
  assert.deepEqual(niceTicks(7500, 700000), [0, 200000, 400000, 600000, 800000]);
  assert.deepEqual(niceTicks(-30, 70), [-40, -20, 0, 20, 40, 60, 80]);
  assert.deepEqual(niceTicks(0, 0), [0, 0.2, 0.4, 0.6, 0.8, 1]);
  assert.deepEqual(niceTicks(0.1, 0.3), [0, 0.1, 0.2, 0.3]);
});

test("wrapLabel keeps, wraps or cuts axis labels", () => {
  assert.deepEqual(wrapLabel("MVP", 12), ["MVP"]);
  assert.deepEqual(wrapLabel("Mid-size SaaS", 12), ["Mid-size", "SaaS"]);
  assert.deepEqual(wrapLabel("Large enterprise platform", 12), ["Large", "enterprise…"]);
  assert.deepEqual(wrapLabel("Supercalifragilistic", 8), ["Superca…"]);
});
