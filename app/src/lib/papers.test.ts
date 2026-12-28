import assert from "node:assert/strict";
import { test } from "node:test";
import { strFromU8, unzipSync } from "fflate";
import type { Invoice } from "../../../src/address.ts";
import type { Payment } from "../../../src/chain.ts";
import type { InvoiceStatus } from "../../../src/status.ts";
import { LIST_COLUMNS, businessWord, amountCell, listRow, paidPercent, receiptOf, totals } from "./papers.ts";
import { earlyText, fileName, mailUrl, paidText, receiptText, shareText, whatsappUrl } from "./share.ts";
import { makeXlsx } from "./xlsx.ts";

const PAYEE = "GBMC7VDTUMYBK7ZJC2V626KWQOGACYACR6QTGSGI24JK7ZAT6IZNH32U";
const invoice: Invoice = {
  number: "0042", from: "Estudio Nopal", to: "Acme & Sons", concept: "Brand design", token: "C1", payee: PAYEE,
  due: 1_799_213_121, parts: ["500000000", "500000000"], secret: "ad30",
};
const status = (received: bigint, state: InvoiceStatus["state"]): InvoiceStatus => ({
  contractId: "CDIM", state, opened: true, amount: "1000000000", received: received.toString(), toCollect: "0",
  missing: (received < 1_000_000_000n ? 1_000_000_000n - received : 0n).toString(),
  extra: (received > 1_000_000_000n ? received - 1_000_000_000n : 0n).toString(),
});
const payment = (tx: string, amount: bigint, muxedId: bigint | null): Payment => ({
  tx, ledger: 1, at: "2026-12-23T18:04:09Z", token: "C1", from: "G1", amount, muxedId,
});
const NOW = new Date("2026-12-24T16:05:30Z");

test("the message has the amount and the date, and never the account", () => {
  const text = shareText(invoice, "XLM");
  assert.match(text, /^Invoice 0042 from Estudio Nopal: 100 XLM, due Jan 6, 2027\./);
  assert.ok(!text.includes(PAYEE));
  assert.match(receiptText(invoice, "100 XLM"), /^Receipt for invoice 0042 from Estudio Nopal: 100 XLM received\./);
});

test("the customer's message says what was paid and never writes the account", () => {
  const text = paidText(invoice, "the deposit of ", "50 XLM");
  assert.match(text, /^I paid the deposit of invoice 0042 from Estudio Nopal: 50 XLM\./);
  assert.ok(!text.includes(PAYEE));
});

test("the business sees whether paid money still waits on the invoice", () => {
  const paid = status(1_000_000_000n, "paid");
  assert.equal(businessWord({ ...paid, toCollect: "1000000000" }), "Paid: collect it");
  assert.equal(businessWord(paid), "Paid and collected");
  assert.equal(businessWord({ ...status(500_000_000n, "partial"), toCollect: "500000000" }), "Partly paid: collect it");
  assert.equal(businessWord(status(0n, "open")), "Not paid yet");
});

test("WhatsApp and email get the whole link, and an email too long to open whole isn't offered", () => {
  const link = "https://x.test/pay/#i=abc_-1";
  assert.equal(new URL(whatsappUrl("Hi & bye", link)).searchParams.get("text"), `Hi & bye\n\n${link}`);
  const mail = mailUrl("Invoice #1", "Hi", link)!;
  assert.equal(decodeURIComponent(mail.split("body=")[1]!), `Hi\r\n\r\n${link}`);
  assert.equal(mailUrl("Invoice", "Hi", link + "a".repeat(2_000)), null);
});

test("file names are safe whatever the invoice number is", () => {
  assert.equal(fileName("../A 1/2", "receipt.pdf"), "invoice-A-1-2-receipt.pdf");
  assert.equal(fileName("請求", "receipt.pdf"), "invoice-file-receipt.pdf");
});

test("the receipt says paid only when it is, and names each payment", () => {
  const r = receiptOf(invoice, status(1_000_000_000n, "paid"), "XLM", [payment("t1", 500_000_000n, 1n), payment("t2", 500_000_000n, 2n)], NOW);
  assert.equal(r.summary, "Paid in full.");
  assert.equal(r.received, "100 XLM");
  assert.deepEqual(r.payments.map((p) => p.text), ["Dec 23, 2026, 18:04 UTC · 50 XLM · deposit", "Dec 23, 2026, 18:04 UTC · 50 XLM · balance"]);
  assert.equal(r.note, null);
  assert.equal(r.madeAt, "Dec 24, 2026, 16:05 UTC");
  assert.equal(receiptOf(invoice, status(500_000_000n, "partial"), "XLM", [], NOW).summary, "Partly paid. 50 XLM of 100 XLM still missing.");
  assert.match(receiptOf(invoice, status(1_100_000_000n, "overpaid"), "XLM", [], NOW).summary, /10 XLM more than the invoice/);
});

test("no receipt for an unpaid invoice, and a missing or long history is said", () => {
  assert.throws(() => receiptOf(invoice, status(0n, "open"), "XLM", [], NOW), /no receipt/);
  assert.match(receiptOf(invoice, status(1_000_000_000n, "paid"), "XLM", null, NOW).note!, /about 7 days/);
  const many = Array.from({ length: 15 }, (_, i) => payment(`t${i}`, 1n, null));
  const r = receiptOf(invoice, status(1_000_000_000n, "paid"), "XLM", many, NOW);
  assert.equal(r.payments.length, 12);
  assert.match(r.note!, /^And 3 more/);
});

test("amounts are numbers Excel can add, unless that would lose digits", () => {
  assert.equal(amountCell(1_000_000_000n), 100);
  assert.equal(amountCell("12345678"), 1.2345678);
  assert.equal(amountCell(1n), "0.0000001");
  assert.equal(amountCell(12_345_678_901_234_567_891n), "1234567890123.4567891");
});

test("the Excel list has one row per invoice, and text never becomes a formula", () => {
  const trap = { ...invoice, to: '=HYPERLINK("http://x.test")', concept: "a\u0001<b>" };
  const rows = [listRow(trap, "CDIM", "XLM", status(500_000_000n, "partial"), "https://x.test"), listRow(invoice, "CDIM", "XLM", null, "https://x.test")];
  for (const r of rows) assert.equal(r.length, LIST_COLUMNS.length);
  const files = unzipSync(makeXlsx("Invoices", LIST_COLUMNS, rows));
  const sheet = strFromU8(files["xl/worksheets/sheet1.xml"]!);
  assert.equal(sheet.match(/<row /g)!.length, 3);
  assert.ok(!sheet.includes("<f>"));
  assert.ok(sheet.includes('t="inlineStr"><is><t xml:space="preserve">=HYPERLINK(&quot;http://x.test&quot;)'));
  assert.ok(sheet.includes("a&lt;b&gt;"));
  assert.ok(sheet.includes('<c r="F2"><v>100</v></c><c r="G2"><v>50</v></c>'));
  // Jan 6, 2027 is day 46393 in Excel.
  assert.ok(sheet.includes('<c r="J2" s="2"><v>46393</v></c>'));
  assert.ok(sheet.includes("Couldn&apos;t check") || sheet.includes("Couldn't check"));
  assert.ok(!/<c r="G3"/.test(sheet));
});

test("totals never mix currencies, and leave out what the network didn't answer for", () => {
  const { currencies, unread } = totals([
    { code: "XLM", status: status(500_000_000n, "partial") },
    { code: "XLM", status: status(1_000_000_000n, "paid") },
    { code: "USDC", status: status(0n, "open") },
    { code: "USDC", status: null },
  ]);
  assert.deepEqual(currencies, [
    { code: "USDC", billed: 1_000_000_000n, received: 0n, missing: 1_000_000_000n },
    { code: "XLM", billed: 2_000_000_000n, received: 1_500_000_000n, missing: 500_000_000n },
  ]);
  assert.equal(unread, 1);
});

test("the bar is full only when nothing is missing", () => {
  assert.deepEqual([0n, 1n, 500n, 9_999n, 10_000n, 20_000n].map((r) => paidPercent(r, 10_000n)), [0, 1, 5, 99, 100, 100]);
  assert.equal(paidPercent(0n, 0n), 0);
});

test("the receipt of an invoice paid early shows the business's own account, and what it can't see", () => {
  const paid = status(1_000_000_000n, "paid");
  const receipt = receiptOf({ ...invoice, payee: "CSHARES" }, paid, "XLM", [], NOW, undefined, PAYEE);
  const value = (label: string) => receipt.rows.find((r) => r.label === label)?.value;
  assert.equal(value("Business's account"), PAYEE);
  assert.equal(value("Contract that shares it out"), "CSHARES");
  assert.equal(value("Account on the invoice"), undefined);
  assert.match(receipt.refundNote!, /can't see refunds/);
});

test("the message for the person who pays early says what they can lose, and no amounts or accounts", () => {
  const text = earlyText(invoice);
  assert.match(text, /If they never pay, you lose it\./);
  assert.ok(!text.includes(PAYEE) && !/XLM|USDC/.test(text));
});
