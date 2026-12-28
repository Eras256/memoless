// The format in spec/, checked against this code. CI also runs spec/check.py, a
// second implementation that shares none of it.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { Networks, extractBaseAddress } from '@stellar/stellar-sdk';
import { accountCreated, daysSince } from './account.ts';
import { TESTNET_FACTORY, invoiceContract, paymentAddress, type Invoice } from './address.ts';
import { randomEdit, randomInvoice, seeded } from './forge.ts';
import { checkPhoneCode, phoneCode } from './phone-code.ts';

interface Vectors {
  network: string;
  factory: string;
  valid: { name: string; invoice: Invoice; address: string; phone_code: string; payments: string[] }[];
  edited: { name: string; invoice: Invoice; address: string }[];
  mainnet: { network: string; factory: string; invoice: Invoice; address: string; payments: string[] };
  mainnet_more: { name: string; invoice: Invoice; address: string; payments: string[] }[];
}
const vectors = JSON.parse(readFileSync(new URL('../spec/vectors.json', import.meta.url), 'utf8')) as Vectors;
const addressOf = (i: Invoice) => invoiceContract(i, vectors.factory, vectors.network);

test('every example in spec/vectors.json gives its address, and every edited one gives another', () => {
  assert.equal(vectors.factory, TESTNET_FACTORY);
  assert.equal(vectors.network, Networks.TESTNET);
  for (const v of vectors.valid) {
    assert.equal(addressOf(v.invoice), v.address, v.name);
    assert.deepEqual(v.invoice.parts.map((_, n) => paymentAddress(v.address, n + 1)), v.payments, v.name);
    // Read over the phone: with any spacing, and never from half of it.
    assert.equal(phoneCode(v.address), v.phone_code, v.name);
    assert.equal(checkPhoneCode(v.phone_code.replaceAll(' ', '-'), v.address), 'match');
    assert.equal(checkPhoneCode(v.phone_code.slice(0, -1), v.address), 'short');
  }
  for (const v of vectors.edited) {
    assert.notEqual(addressOf(v.invoice), v.address, v.name);
    // A forger who works out the new address still can't show the business's code.
    assert.equal(checkPhoneCode(phoneCode(v.address), addressOf(v.invoice)), 'other', v.name);
  }
});

test('the invoice we paid on mainnet gives the address it was paid at', () => {
  const { network, factory, invoice, address, payments } = vectors.mainnet;
  assert.equal(network, Networks.PUBLIC);
  assert.equal(invoiceContract(invoice, factory, network), address);
  assert.deepEqual([paymentAddress(address, 1)], payments);
});

test('the six invoices of the second mainnet run give the addresses they were paid at', () => {
  const { network, factory } = vectors.mainnet;
  assert.equal(vectors.mainnet_more.length, 6);
  for (const v of vectors.mainnet_more) {
    assert.equal(invoiceContract(v.invoice, factory, network), v.address, v.name);
    assert.deepEqual(v.invoice.parts.map((_, n) => paymentAddress(v.address, n + 1)), v.payments, v.name);
    // The same invoice with another account is another address.
    assert.notEqual(invoiceContract({ ...v.invoice, payee: v.address }, factory, network), v.address, v.name);
  }
});

test('3,000 random edits of random invoices: none keeps the address', () => {
  const r = seeded(20261224);
  for (let n = 0; n < 3000; n++) {
    const real = randomInvoice(r);
    const edited = randomEdit(r, real);
    assert.notEqual(addressOf(edited), addressOf(real), JSON.stringify([real, edited]));
    assert.notEqual(phoneCode(addressOf(edited)), phoneCode(addressOf(real)));
  }
});

test('whatever payment number someone writes in the W address, the money goes to the same invoice', () => {
  const r = seeded(84);
  for (let n = 0; n < 500; n++) {
    const contract = addressOf(randomInvoice(r));
    assert.equal(extractBaseAddress(paymentAddress(contract, Math.floor(r() * 2 ** 53))), contract);
  }
});

test("an account's age is only given when its first operation is its own creation", async () => {
  const says = (status: number, record?: object) => () =>
    Promise.resolve({ status, ok: status === 200, json: () => Promise.resolve({ _embedded: { records: record ? [record] : [] } }) });
  const created = { type: 'create_account', account: 'GA', created_at: '2026-12-23T05:25:18Z' };
  assert.deepEqual(await accountCreated('GA', 'h', says(200, created)), { kind: 'created', at: new Date('2026-12-23T05:25:18Z') });
  assert.deepEqual(await accountCreated('GA', 'h', says(404)), { kind: 'missing' });
  // Old history dropped, someone else's creation, an empty list, a broken date, a server that fails.
  for (const bad of [says(200, { ...created, type: 'payment' }), says(200, { ...created, account: 'GB' }), says(200), says(200, { ...created, created_at: 'x' }), says(500),
    () => Promise.reject(new Error('offline'))]) assert.deepEqual(await accountCreated('GA', 'h', bad), { kind: 'unknown' });
  assert.equal(daysSince(new Date('2026-12-23T05:00:00Z'), new Date('2026-12-24T04:00:00Z')), 0);
  assert.equal(daysSince(new Date('2026-12-23T05:00:00Z'), new Date('2026-12-25T06:00:00Z')), 2);
  assert.equal(daysSince(new Date('2026-12-25T00:00:00Z'), new Date('2026-12-24T00:00:00Z')), 0);
});
