import assert from "node:assert/strict";
import { test } from "node:test";
import { codeFromHash, dueDay, groupsOf4, isOverdue, payPlan } from "./pay-state.ts";

const parts = [500_000_000n, 500_000_000n];
const read = (received: bigint, partsPaid: bigint[] | null = null) => ({ kind: "read" as const, amount: 1_000_000_000n, received, partsPaid });

test("nothing paid: buttons on, no note", () => {
  const p = payPlan(parts, read(0n), "USDC");
  assert.equal(p.allOff, false);
  assert.deepEqual(p.partDone, [false, false]);
  assert.equal(p.note, null);
});

test("already paid or overpaid: every button off", () => {
  for (const r of [1_000_000_000n, 1_300_000_000n]) {
    const p = payPlan(parts, read(r), "USDC");
    assert.equal(p.allOff, true);
    assert.equal(p.note?.tone, "stop");
  }
  assert.match(payPlan(parts, read(1_000_000_000n), "USDC").note!.text, /already paid: 100 of 100 USDC/);
});

test("partly paid without history: says how much, marks no payment as done", () => {
  const p = payPlan(parts, read(500_000_000n), "USDC");
  assert.equal(p.allOff, false);
  assert.deepEqual(p.partDone, [false, false]);
  assert.match(p.note!.text, /50 of 100 USDC already received; 50 still missing/);
  assert.match(p.note!.text, /doesn't show which payment/);
});

test("partly paid with history: only the payment that arrived is done", () => {
  const p = payPlan(parts, read(500_000_000n, [500_000_000n, 0n]), "USDC");
  assert.deepEqual(p.partDone, [true, false]);
  const q = payPlan(parts, read(500_000_000n, [0n, 500_000_000n]), "USDC");
  assert.deepEqual(q.partDone, [false, true]);
  const short = payPlan(parts, read(300_000_000n, [300_000_000n, 0n]), "USDC");
  assert.deepEqual(short.partDone, [false, false]);
});

test("a failed or pending read never shows the invoice as unpaid", () => {
  for (const r of [{ kind: "failed" as const }, { kind: "loading" as const }]) {
    const p = payPlan(parts, r, "USDC");
    assert.equal(p.allOff, true);
    assert.ok(p.note);
  }
  assert.match(payPlan(parts, { kind: "failed" }, "USDC").note!.text, /couldn't check/);
});

test("a new link in the same tab gives a new code", () => {
  assert.equal(codeFromHash("#i=abc"), "abc");
  assert.notEqual(codeFromHash("#i=abc"), codeFromHash("#i=abd"));
  assert.equal(codeFromHash(""), null);
  assert.equal(codeFromHash("#i="), null);
  assert.equal(codeFromHash("#x=abc"), null);
});

test("accounts read in groups of 4", () => {
  const g = groupsOf4("GCTJNVEQHLRNUS4OIYH7MZGXU3B4F4GNYC6LMJCWXL7FOAB5TUWIENBE");
  assert.equal(g.length, 14);
  assert.equal(g.join(""), "GCTJNVEQHLRNUS4OIYH7MZGXU3B4F4GNYC6LMJCWXL7FOAB5TUWIENBE");
  assert.equal(g[0], "GCTJ");
});

test("the due day is the same in every time zone", () => {
  const end = Date.UTC(2027, 0, 15, 23, 59, 59) / 1000;
  assert.equal(dueDay(end), "Jan 15, 2027");
});

test("overdue only when the due day is over in every time zone", () => {
  const end = Date.UTC(2027, 0, 15, 23, 59, 59) / 1000;
  assert.equal(isOverdue(end, (end + 6 * 3600) * 1000), false);
  assert.equal(isOverdue(end, (end + 13 * 3600) * 1000), true);
});
