import assert from "node:assert/strict";
import test from "node:test";

import { DEMO_PREFIX, openArgs, postUrl, isDemoStreak, DEMO_GOAL } from "../../lib/demo-script.ts";
import { prefixProblem, urlProblem } from "../../lib/rules.ts";
import { readMask } from "../../lib/parse.ts";

test("the demo prefix and every demo post pass the contract's address rules", () => {
  assert.equal(prefixProblem(DEMO_PREFIX), "");
  for (const c of ["garden", "off", "again"]) for (const d of [0, 1, 2]) {
    const u = postUrl(c, d);
    if (c === "again" && d === 0) assert.equal(u, "");
    else assert.equal(urlProblem(u, DEMO_PREFIX), "", u);
  }
  assert.equal(postUrl("garden", 3), "");
});

test("the demo streak's cause is the visitor, lowercased", () => {
  const a = openArgs("0xABCDEF0000000000000000000000000000000001");
  assert.equal(a[6], "0xabcdef0000000000000000000000000000000001");
  assert.equal(a[0], DEMO_GOAL);
});

test("a demo streak is told apart by its writer, prefix and goal", () => {
  const s = { writer: "0xaa", prefix: DEMO_PREFIX, goal: DEMO_GOAL };
  assert.ok(isDemoStreak(s, "0xAA"));
  assert.ok(!isDemoStreak({ ...s, prefix: "https://x.example/" }, "0xaa"));
});

test("rules refuse what the contract refuses", () => {
  assert.match(prefixProblem("https://Blog.example/"), /lowercase/);
  assert.match(prefixProblem("https://blog.example/posts"), /ends with/);
  assert.match(urlProblem("https://other.example/a", "https://blog.example/"), /under/);
  assert.deepEqual(readMask("MS"), { goal: "M", substance: "S" });
  assert.equal(readMask("MX"), null);
});
