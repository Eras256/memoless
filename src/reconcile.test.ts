import { test } from 'node:test';
import assert from 'node:assert/strict';
import { reconcile, type Invoice, type Payment, type Refund } from './reconcile.js';

const USDC = 'CUSDC';
const XLM = 'CXLM';
const inv = (id: number, amount: number, extra: Partial<Invoice> = {}): Invoice => ({
  id: BigInt(id), amount: BigInt(amount), token: USDC, due: 0, cancelled: false, createdTx: `create-${id}`, ...extra,
});
let n = 0;
const pay = (id: number | null, amount: number, token = USDC): Payment => ({
  tx: `pay-${++n}`, ledger: n, token, from: 'GCUSTOMER', amount: BigInt(amount), muxedId: id === null ? null : BigInt(id),
});
const refund = (id: number | null, amount: number, token = USDC): Refund => ({
  invoiceId: id === null ? null : BigInt(id), tx: `refund-${++n}`, token, to: 'GCUSTOMER', amount: BigInt(amount),
});
const row = (r: ReturnType<typeof reconcile>, id: number) => {
  const found = r.invoices.find((x) => x.id === String(id));
  assert.ok(found, `invoice ${id} in report`);
  return found;
};

test('exact payment is paid', () => {
  const r = reconcile([inv(1, 100)], [pay(1, 100)]);
  assert.equal(row(r, 1).status, 'paid');
  assert.equal(row(r, 1).missing, '0');
  assert.equal(r.unmatched.length, 0);
});

test('two payments that add up are paid', () => {
  const r = reconcile([inv(1, 100)], [pay(1, 60), pay(1, 40)]);
  assert.equal(row(r, 1).status, 'paid');
  assert.equal(row(r, 1).payments.length, 2);
});

test('less than the amount is partial, with what is missing', () => {
  const r = reconcile([inv(1, 100)], [pay(1, 40)]);
  assert.equal(row(r, 1).status, 'partial');
  assert.equal(row(r, 1).missing, '60');
});

test('more than the amount is overpaid, with what to refund', () => {
  const r = reconcile([inv(1, 100)], [pay(1, 130)]);
  assert.equal(row(r, 1).status, 'overpaid');
  assert.equal(row(r, 1).toRefund, '30');
});

test('an overpayment refunded by the owner becomes paid', () => {
  const r = reconcile([inv(1, 100)], [pay(1, 130)], [refund(1, 30)]);
  assert.equal(row(r, 1).status, 'paid');
  assert.equal(row(r, 1).refunded, '30');
  assert.equal(row(r, 1).toRefund, '0');
});

test('no payment is open', () => {
  const r = reconcile([inv(1, 100)], []);
  assert.equal(row(r, 1).status, 'open');
  assert.equal(row(r, 1).missing, '100');
});

test('a payment to a cancelled invoice must be refunded, and is settled after the refund', () => {
  const before = reconcile([inv(1, 100, { cancelled: true })], [pay(1, 100)]);
  assert.equal(row(before, 1).status, 'cancelled_paid');
  assert.equal(row(before, 1).toRefund, '100');
  const after = reconcile([inv(1, 100, { cancelled: true })], [pay(1, 100)], [refund(1, 100)]);
  assert.equal(row(after, 1).status, 'cancelled');
});

test('an id with no invoice is unknown_id', () => {
  const r = reconcile([inv(1, 100)], [pay(999, 5)]);
  assert.deepEqual(r.unmatched.map((u) => [u.reason, u.muxedId, u.amount]), [['unknown_id', '999', '5']]);
  assert.equal(row(r, 1).status, 'open');
});

test('a payment to the plain contract address is no_id', () => {
  const r = reconcile([inv(1, 100)], [pay(null, 7)]);
  assert.deepEqual(r.unmatched.map((u) => [u.reason, u.muxedId]), [['no_id', null]]);
});

test('the right id in another token is wrong_token and does not settle the invoice', () => {
  const r = reconcile([inv(1, 100)], [pay(1, 100, XLM)]);
  assert.equal(r.unmatched[0]?.reason, 'wrong_token');
  assert.equal(row(r, 1).status, 'open');
});

test('withdrawals are listed apart and never count as invoice refunds', () => {
  const r = reconcile([inv(1, 100)], [pay(1, 100), pay(null, 7)], [refund(null, 7)]);
  assert.equal(row(r, 1).refunded, '0');
  assert.deepEqual(r.withdrawals.map((w) => w.amount), ['7']);
});

test('invoices come back sorted by id', () => {
  const r = reconcile([inv(30, 1), inv(2, 1), inv(10, 1)], []);
  assert.deepEqual(r.invoices.map((x) => x.id), ['2', '10', '30']);
});

import { cursorLedger } from './chain.js';

test('cursorLedger reads the ledger from a getEvents cursor', () => {
  // Real cursor from testnet: ledger 6253909 ends the scanned range.
  assert.equal(cursorLedger('0026860338922127359-4294967295'), 6253909);
  assert.equal(cursorLedger('0026829067265245183-4294967295'), 6246628);
});
