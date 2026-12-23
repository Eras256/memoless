import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Asset, Keypair, Networks, StrKey, extractBaseAddress } from '@stellar/stellar-sdk';
import { TESTNET_FACTORY, addressOfTerms, invoiceContract, paymentAddress, type Invoice } from './address.ts';
import { checkInvoice } from './check.ts';
import { decodeLink, encodeLink } from './link.ts';
import { stateOf } from './status.ts';

const PASS = Networks.TESTNET;
const token = Asset.native().contractId(PASS);
const payee = 'GDW63O6232VJBXRM26IPRZVAXXGU55XYKGZWM2UQ6YITPW6KNEBQ7V37';
const thief = Keypair.random().publicKey();
const invoice: Invoice = {
  number: '0042', from: 'Estudio Nopal', to: 'Acme', concept: 'Diseño de marca ✏️', token, payee,
  due: 1_798_675_200, parts: ['5000000000', '5000000000'], secret: 'a1b2c3',
};
const address = invoiceContract(invoice, TESTNET_FACTORY, PASS);
const check = (i: Invoice, a = address, known = [{ name: 'Estudio Nopal', payee }]) => checkInvoice(i, a, known, TESTNET_FACTORY, PASS).verdict;

test('gives the address the factory gave on testnet for the same terms', () => {
  const terms = { amount: 10_000_000_000n, details: new Uint8Array(32).fill(7), due: 1_798_675_200n, payee, token };
  assert.equal(addressOfTerms(terms, TESTNET_FACTORY, PASS), 'CDJY3DJ5QYGIPRGRUKW7FEUFXVQVSJPKVTOHYE5A5VCTCF3NJ3KA7BDT');
});

test('any edit gives another address', () => {
  const edits: Partial<Invoice>[] = [
    { number: '0043' }, { from: 'Estudio Nopa1' }, { to: 'Acme Inc' }, { concept: 'x' }, { payee: thief }, { due: 1 },
    { parts: ['5000000000', '5000000001'] }, { parts: ['10000000000'] }, { parts: ['4000000000', '6000000000'] },
    { secret: 'a1b2c4' }, { token: TESTNET_FACTORY },
  ];
  const all = [address, ...edits.map((e) => invoiceContract({ ...invoice, ...e }, TESTNET_FACTORY, PASS))];
  assert.equal(new Set(all).size, all.length);
  assert.notEqual(address, invoiceContract(invoice, TESTNET_FACTORY, Networks.PUBLIC));
});

test('each payment has its own W address on the same contract', () => {
  const w = paymentAddress(address, 2);
  assert.ok(StrKey.isValidMuxedContract(w));
  assert.notEqual(w, paymentAddress(address, 1));
  assert.equal(extractBaseAddress(w), address);
});

test('the check says no, and which no', () => {
  assert.equal(check(invoice), 'ok');
  assert.equal(check({ ...invoice, payee: thief }), 'changed');
  assert.equal(check({ ...invoice, parts: ['9000000000', '5000000000'] }), 'changed');
  // The forger also recomputed the address: the terms match, the account doesn't.
  const forged = { ...invoice, payee: thief };
  const forgedAddress = invoiceContract(forged, TESTNET_FACTORY, PASS);
  assert.equal(check(forged, forgedAddress), 'other_account');
  assert.equal(check({ ...forged, from: ' estudio  NOPAL ' }, invoiceContract({ ...forged, from: ' estudio  NOPAL ' }, TESTNET_FACTORY, PASS)), 'other_account');
  // Never paid before: we can't tell, and we say so.
  assert.equal(check(forged, forgedAddress, []), 'new_account');
});

test('a link comes back the same, and a bad one is refused', () => {
  const text = encodeLink({ invoice, address });
  assert.match(text, /^[\w-]+$/);
  assert.deepEqual(decodeLink(text), { invoice, address });
  const bad = (change: object) => encodeLink({ address, invoice: { ...invoice, ...change } });
  for (const t of ['', '%%%', text.slice(0, 50), encodeLink({ address: 'C1', invoice }), bad({ parts: [] }), bad({ parts: ['-1'] }),
    bad({ parts: ['1e9'] }), bad({ payee: 'GABC' }), bad({ due: 1.5 }), bad({ from: 7 }), bad({ concept: 'x'.repeat(401) })]) {
    assert.throws(() => decodeLink(t), /Ask for it again/);
  }
});

test('states', () => {
  assert.deepEqual([0n, 1n, 10n, 11n].map((r) => stateOf(10n, r)), ['open', 'partial', 'paid', 'overpaid']);
});
