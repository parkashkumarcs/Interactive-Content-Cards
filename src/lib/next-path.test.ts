import assert from "node:assert/strict";
import { test } from "node:test";
import { safeNextPath } from "./next-path.ts";

test("safeNextPath keeps paths on this site", () => {
  assert.equal(safeNextPath("/edit/123"), "/edit/123");
  assert.equal(safeNextPath("/dashboard?x=1"), "/dashboard?x=1");
});

test("safeNextPath rejects other sites and junk", () => {
  for (const bad of ["//evil.com", "/\\evil.com", "https://evil.com", "evil.com", "", "/ space", null, 42]) {
    assert.equal(safeNextPath(bad), "/dashboard", String(bad));
  }
});
