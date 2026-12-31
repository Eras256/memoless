import assert from "node:assert/strict";
import { test } from "node:test";
import { MAX_LINKS, codeFrom, codeFromHash, dueDay, groupsOf4, isOverdue, linksIn, nextPart, nextStep, payPlan } from "./pay-state.ts";

const parts = [500_000_000n, 500_000_000n];
const read = (received: bigint, partsPaid: bigint[] | null = null) => ({ kind: "read" as const, amount: 1_000_000_000n, received, partsPaid });

test("nothing paid: buttons on, no note", () => {
  const p = payPlan(parts, read(0n), "USDC");
  assert.equal(p.allOff, false);
  assert.deepEqual(p.partDone, [false, false]);
  assert.equal(p.note, null);
});

test("the account pays the parts in order, and asks a person when what arrived doesn't fit them", () => {
  const parts = ["300", "700"];
  assert.deepEqual([0n, 300n, 1000n, 1001n].map((v) => nextPart(parts, v)), [1, 2, "paid", "paid"]);
  // The balance first, or a wrong amount: paying the next one could pay twice.
  assert.deepEqual([1n, 299n, 700n].map((v) => nextPart(parts, v)), ["unclear", "unclear", "unclear"]);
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

test("the Pay box always names what comes next, with no step missing", () => {
  const start = {
    blocked: false,
    read: "read" as const,
    allOff: false,
    doing: null,
    asking: false,
    box: true,
    wallet: "none" as const,
    code: "XLM",
    pay: '"Pay 100 XLM"',
  };
  // A first payment with no wallet: the box, then the wallet, then pay.
  const box = nextStep(start);
  assert.equal(box.press, "box");
  assert.match(box.text, /tick the box.* After that you need a wallet/);
  // With no website to ask, the step is the call.
  assert.match(nextStep({ ...start, call: true }).text, /call the business and type the code.* After that you need a wallet/);
  const wallet = nextStep({ ...start, box: false });
  assert.equal(wallet.press, "wallet");
  assert.match(wallet.text, /get a wallet.*"Use a test wallet"/);
  assert.deepEqual(nextStep({ ...start, box: false, wallet: "test" }), { press: "pay", text: 'Ready. Press "Pay 100 XLM".' });
  // The wallet first and the box after also works.
  assert.match(nextStep({ ...start, wallet: "own" }).text, /tick the box.* Then press "Pay 100 XLM"/);
});

test("the Pay box says what the page is doing, and asks for nothing meanwhile", () => {
  const ready = {
    blocked: false,
    read: "read" as const,
    allOff: false,
    doing: null,
    asking: false,
    box: false,
    wallet: "test" as const,
    code: "XLM",
    pay: '"Pay 100 XLM"',
  };
  for (const [change, text] of [
    [{ doing: "wallet" as const, wallet: "none" as const }, /Making a test wallet/],
    [{ doing: "sign" as const }, /Signing with the test wallet/],
    [{ doing: "sign" as const, wallet: "own" as const }, /Approve the payment in your wallet/],
    [{ doing: "send" as const }, /Sending the payment/],
    [{ read: "loading" as const, allOff: true }, /checking whether this invoice was already paid/],
    [{ read: "failed" as const, allOff: true }, /Paying is off/],
    [{ asking: true, box: true }, /asking the business's website/],
    [{ blocked: true }, /turned off for this invoice/],
  ] as const) {
    const step = nextStep({ ...ready, ...change });
    assert.equal(step.press, null);
    assert.match(step.text, text);
  }
});

test("a pasted list is one link per line, up to the limit, and says so when there are more", () => {
  assert.deepEqual(linksIn("  https://x.test/pay/#i=aa \r\n\n#i=bb\n").map(codeFrom), ["aa", "bb"]);
  assert.equal(linksIn("#i=a\n".repeat(MAX_LINKS)).length, MAX_LINKS);
  assert.throws(() => linksIn("#i=a\n".repeat(MAX_LINKS + 1)), /That's 21 links. Paste up to 20/);
  assert.throws(() => linksIn(" \n "), /one invoice link per line/);
});
