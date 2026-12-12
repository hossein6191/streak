import assert from "node:assert/strict";
import test from "node:test";

import { postUrl } from "../../lib/demo-script.ts";
import { checkReason, textProblem } from "../../lib/rules.ts";
import { examplePages, GOALS, REASONS } from "../../lib/samples.ts";

test("goals and reasons pass the contract's limits", () => {
  for (const g of GOALS) assert.equal(textProblem(g.goal, 10, 200, "goal"), "", g.label);
  for (const r of [...REASONS.cause, ...REASONS.writer]) assert.equal(checkReason(r), "");
});

test("yesterday's entry is offered only after yesterday's garden entry was read", () => {
  const again = (day, read) => examplePages(day, new Set(read)).find((p) => p.key === "again").ready;
  assert.equal(again(0, []), false);
  assert.equal(again(1, []), false);
  assert.equal(again(1, [postUrl("garden", 0)]), true);
  assert.equal(again(1, [postUrl("garden", 0), postUrl("again", 1)]), false);
});
