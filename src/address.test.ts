import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Asset, Keypair, Networks, StrKey, extractBaseAddress } from '@stellar/stellar-sdk';
import { TESTNET_FACTORY, addressOfTerms, invoiceContract, paymentAddress, type Invoice } from './address.ts';
import { checkInvoice } from './check.ts';
import { cleanText, decodeLink, encodeLink } from './link.ts';
import { paidPerPart, stateOf } from './status.ts';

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
  assert.equal(addressOfTerms(terms, TESTNET_FACTORY, PASS), 'CBZVRR2MQZBXZOLAKBP3QUSEGDDBR66H7227ENHOJKFO5OV5UYYGME63');
});

test('any edit gives another address', () => {
  const edits: Partial<Invoice>[] = [
    { number: '0043' }, { from: 'Estudio Nopa1' }, { to: 'Acme Inc' }, { concept: 'x' }, { payee: thief }, { due: 1 },
    { parts: ['5000000000', '5000000001'] }, { parts: ['10000000000'] }, { parts: ['4000000000', '6000000000'] },
    { secret: 'a1b2c4' }, { token: TESTNET_FACTORY }, { website: 'nopal.studio' }, { website: 'nopa1.studio' },
  ];
  const all = [address, ...edits.map((e) => invoiceContract({ ...invoice, ...e }, TESTNET_FACTORY, PASS))];
  assert.equal(new Set(all).size, all.length);
  assert.notEqual(address, invoiceContract(invoice, TESTNET_FACTORY, Networks.PUBLIC));
});

test('an invoice without a website keeps its address, and nobody can take the website off one that has it', () => {
  // A real invoice from before websites, paid on testnet.
  const old: Invoice = {
    number: '0042', from: 'Estudio Nopal', to: 'Acme', concept: 'Brand design', token, due: 1_799_213_121,
    payee: 'GBMC7VDTUMYBK7ZJC2V626KWQOGACYACR6QTGSGI24JK7ZAT6IZNH32U', parts: ['500000000', '500000000'], secret: 'ad30f333ca667d9cc83ac6b1878bd50e',
  };
  assert.equal(invoiceContract(old, TESTNET_FACTORY, PASS), 'CDIMJCHRALJ763LJ65NA4RZWNVLRO77VJESV3JSP6WFMJDHLJ4NO34WY');
  const named = { ...invoice, website: 'nopal.studio' };
  const a = invoiceContract(named, TESTNET_FACTORY, PASS);
  assert.equal(check(named, a), 'ok');
  assert.equal(check(invoice, a), 'changed');
  assert.equal(check({ ...named, website: 'thief.com' }, a), 'changed');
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

test('a name made to look like one paid before is not taken for a new business', () => {
  const as = (from: string, name = 'Estudio Nopal') => {
    const i = { ...invoice, payee: thief, from };
    return check(i, invoiceContract(i, TESTNET_FACTORY, PASS), [{ name, payee }]);
  };
  for (const from of ['Estudi\u043e N\u043epal', 'Estudio No\u200bpal', 'Estudio\u00ad Nopal', 'Estudio N\u00f3pal', 'Estudio \u039dopal',
    'Estudio NopaI', 'Estudio Nopa1', 'EstudioNopal', 'Estudio Nopal.']) assert.equal(as(from), 'other_account', from);
  for (const from of ['Estudio Nogal', 'Nopal', '***']) assert.equal(as(from), 'new_account', from);
  assert.equal(as('日本', '東京'), 'new_account');
  assert.equal(as('★', '✿'), 'new_account');
  assert.equal(checkInvoice({ ...invoice, payee: thief, from: 'ESTUDIO N\u00d3PAL' }, invoiceContract({ ...invoice, payee: thief, from: 'ESTUDIO N\u00d3PAL' }, TESTNET_FACTORY, PASS),
    [{ name: 'Estudio Nopal', payee }], TESTNET_FACTORY, PASS).beforeName, 'Estudio Nopal');
});

test("a stranger's transfer doesn't hide a deposit that was paid", () => {
  const split = (other: string[]) => ({
    parts: [{ payment: 1, amount: '50', paid: '50', transactions: [] }, { payment: 2, amount: '50', paid: '0', transactions: [] }],
    other: other.map((amount) => ({ tx: '', amount })),
  });
  assert.deepEqual(paidPerPart(split([]), 50n), [50n, 0n]);
  assert.deepEqual(paidPerPart(split(['1']), 51n), [50n, 0n]);
  assert.equal(paidPerPart(split([]), 60n), null); // older payments the history no longer has
});

test('a link comes back the same, and a bad one is refused', () => {
  const text = encodeLink({ invoice, address });
  assert.match(text, /^[\w-]+$/);
  assert.deepEqual(decodeLink(text), { invoice, address });
  const named = { ...invoice, website: 'nopal.studio' };
  assert.deepEqual(decodeLink(encodeLink({ invoice: named, address })).invoice, named);
  const bad = (change: object) => encodeLink({ address, invoice: { ...invoice, ...change } });
  for (const t of ['', '%%%', text.slice(0, 50), encodeLink({ address: 'C1', invoice }), bad({ parts: [] }), bad({ parts: ['-1'] }),
    bad({ parts: ['1e9'] }), bad({ payee: 'GABC' }), bad({ due: 1.5 }), bad({ from: 7 }), bad({ concept: 'x'.repeat(401) }),
    bad({ from: 'abc\u202egpj' }), bad({ concept: 'a\u0000b' }), bad({ from: '' }), bad({ due: Number.MAX_SAFE_INTEGER }),
    bad({ website: '' }), bad({ website: 7 }), bad({ website: 'Nopal.studio' }), bad({ website: 'https://nopal.studio' }), bad({ website: 'n\u043epal.studio' }),
    bad({ website: 'localhost' }), bad({ website: null })]) {
    assert.throws(() => decodeLink(t), /Ask for it again/);
  }
  assert.equal(cleanText(' abc\u202e\u200bd '), 'abcd');
});

test('states', () => {
  assert.deepEqual([0n, 1n, 10n, 11n].map((r) => stateOf(10n, r)), ['open', 'partial', 'paid', 'overpaid']);
});
