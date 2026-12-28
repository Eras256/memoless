import assert from "node:assert/strict";
import { test } from "node:test";
import type { Invoice } from "../../../src/address.ts";
import type { Payment } from "../../../src/chain.ts";
import type { InvoiceStatus } from "../../../src/status.ts";
import { LIST_COLUMNS, businessWord, listRow, receiptOf, totals, type RefundCheck, type RefundSeen } from "./papers.ts";
import { payPlan, refundState, spendable } from "./pay-state.ts";
import { receiptText } from "./share.ts";

const X = 10_000_000n;
const invoice: Invoice = { number: "7", from: "Studio", to: "Acme", concept: "Logo", token: "C1", payee: "G1", due: 1_799_213_121, parts: [`${10n * X}`], secret: "a1" };
/** An invoice of 10 that received this much, all of it collected. */
const got = (n: bigint): InvoiceStatus => ({
  contractId: "CDIM", state: n < 10n ? "partial" : n === 10n ? "paid" : "overpaid", opened: true, amount: `${10n * X}`, received: `${n * X}`, toCollect: "0",
  missing: `${n < 10n ? (10n - n) * X : 0n}`, extra: `${n > 10n ? (n - 10n) * X : 0n}`,
});
const paid = (n: bigint): Payment[] => [{ tx: "p1", ledger: 1, at: "2026-12-28T16:00:00Z", token: "C1", from: "GPAYER", amount: n * X, muxedId: 1n }];
const back = (n: bigint, tx = "r1", to = "GPAYER"): RefundSeen => ({ tx, at: "2026-12-28T17:00:00Z", to, amount: n * X });
const NOW = new Date("2026-12-28T18:00:00Z");
const receipt = (n: bigint, refund?: RefundCheck, history: Payment[] | null = paid(n)) => receiptOf(invoice, got(n), "XLM", history, NOW, refund);

test("sending back only the extra leaves the invoice paid; anything else is a refund", () => {
  const cases = [[10n, 0n, "none"], [12n, 2n, "extra"], [12n, 1n, "extra"], [12n, 3n, "part"], [12n, 12n, "all"], [10n, 10n, "all"], [10n, 1n, "part"], [5n, 5n, "all"], [5n, 1n, "part"]] as const;
  for (const [received, refunded, state] of cases) assert.equal(refundState(10n, received, refunded), state, `${received} received, ${refunded} back`);
});

test("the receipt of a refunded invoice says Refunded, with the amount and the transaction, never paid in full", () => {
  const all = receipt(10n, [back(10n)]);
  assert.equal(all.headline, "Refunded: 10 XLM");
  assert.equal(all.summary, "The business sent back everything this invoice received.");
  assert.deepEqual(all.refunds, [{ text: "Dec 28, 2026, 17:00 UTC · 10 XLM · sent back", tx: "r1" }]);
  const two = receipt(12n, [back(2n), back(10n, "r2")]);
  assert.equal(two.headline, "Refunded: 12 XLM");
  assert.equal(two.refunds.length, 2);
  const part = receipt(12n, [back(5n)]);
  assert.equal(part.headline, "Partly refunded: 5 of 12 XLM");
  for (const r of [all, two, part]) assert.ok(!/paid in full/i.test(r.headline + r.summary));
  // Only the extra went back: still paid in full, and it says so.
  const extra = receipt(12n, [back(2n)]);
  assert.equal(extra.headline, "12 XLM");
  assert.match(extra.summary, /^Paid in full\. 2 XLM more .* sent back all of that\.$/);
  assert.match(receiptText(invoice, all.received, all.headline), /: 10 XLM received\. Refunded: 10 XLM\. /);
});

test("the receipt never says that nothing was refunded: it says what it can't see", () => {
  assert.match(receipt(10n, []).refundNote!, /^We can only see refunds from about the last 7 days\./);
  assert.match(receipt(10n, "failed").refundNote!, /couldn't check/);
  assert.equal(receipt(10n, "loading").summary, "Checking whether any of it was refunded...");
  // Money with the right memo, sent to an account that never paid, is not a refund.
  const other = receipt(10n, [back(10n, "r1", "GFRIEND")]);
  assert.equal(other.headline, "10 XLM");
  assert.equal(other.refunds.length, 0);
  // With the payments gone it can't be compared, and that is said.
  const old = receipt(10n, [back(10n)], null);
  assert.equal(old.headline, "Refunded: 10 XLM");
  assert.match(old.refundNote!, /can't tell whether this went to the same account/);
});

test("the dashboard and the Excel list say Refunded too, and leave a failed check visible", () => {
  assert.equal(businessWord(got(10n), [back(10n)]), "Refunded");
  assert.equal(businessWord(got(12n), [back(5n)]), "Partly refunded");
  assert.equal(businessWord({ ...got(20n), toCollect: `${10n * X}` }, [back(15n)]), "Partly refunded: more to collect");
  assert.equal(businessWord(got(10n), []), "Paid and collected");
  assert.equal(businessWord(got(10n), "failed"), "Paid. Couldn't check for refunds");
  const row = (refund?: RefundCheck) => {
    const cells = listRow(invoice, "CDIM", "XLM", got(10n), "https://x.test", refund);
    assert.equal(cells.length, LIST_COLUMNS.length);
    return [cells[3], ...cells.slice(-2)];
  };
  assert.deepEqual(row([back(4n), back(6n, "r2")]), ["Refunded", 10, "r1 r2"]);
  assert.deepEqual(row([]), ["Paid", null, null]);
  assert.deepEqual(row("failed"), ["Paid", "Couldn't check", null]);
  assert.deepEqual(totals([{ code: "XLM", status: got(10n), refund: [back(10n)] }, { code: "XLM", status: got(10n), refund: [] }]).currencies, [
    { code: "XLM", billed: 20n * X, received: 20n * X, missing: 0n, refunded: 10n * X },
  ]);
});

test("a refunded invoice can't be paid again, and nobody is told it is simply paid", () => {
  const plan = (received: bigint, refunded: bigint) => payPlan([10n * X], { kind: "read", amount: 10n * X, received: received * X, partsPaid: null, refunded: refunded * X }, "XLM");
  for (const [received, refunded] of [[10n, 10n], [5n, 5n], [12n, 4n]] as const) {
    const p = plan(received, refunded);
    assert.equal(p.allOff, true);
    assert.deepEqual(p.partDone, [false]);
    assert.match(p.note!.text, /went back to the customer\. If you still owe this business, ask for a new invoice\.$/);
  }
  assert.equal(plan(12n, 2n).note!.text, "This invoice is already paid: 10 of 10 XLM received.");
});

test("what an account can send leaves the network's reserve and open offers out", () => {
  const account = {
    subentry_count: 1,
    balances: [
      { asset_type: "credit_alphanum4", asset_code: "USDC", asset_issuer: "GI", balance: "7.5000000", selling_liabilities: "0.5000000" },
      { asset_type: "native", balance: "12.0000000", selling_liabilities: "0.0000000" },
    ],
  };
  assert.equal(spendable(account, { code: "USDC", issuer: "GI" }), 70_000_000n);
  assert.equal(spendable(account, { code: "USDC", issuer: "OTHER" }), 0n);
  assert.equal(spendable(account, null), 104_900_000n); // 12 less 1.5 of reserve and 0.01 for the fee
  assert.equal(spendable({ ...account, subentry_count: 30 }, null), 0n);
});
