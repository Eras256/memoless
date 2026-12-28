import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Asset, Keypair, Networks, StrKey, nativeToScVal, type rpc } from '@stellar/stellar-sdk';
import { TESTNET_FACTORY, invoiceContract, type Invoice } from './address.ts';
import type { Payment, Return } from './chain.ts';
import { planSendBack, readSendBack, returnMemo, sendBackTransaction } from './send-back.ts';

const PASS = Networks.TESTNET;
const XLM = Asset.native();
const [payee, customer, other] = [1, 2, 3].map((n) => Keypair.fromRawEd25519Seed(Buffer.alloc(32, n)).publicKey()) as [string, string, string];
const invoice: Invoice = {
  number: '7', from: 'Studio', to: 'Acme', concept: 'Logo', token: XLM.contractId(PASS), payee,
  due: 1_798_675_200, parts: ['100000000'], secret: 'a1',
};
const contractId = invoiceContract(invoice, TESTNET_FACTORY, PASS);
const elsewhere = StrKey.encodeContract(Buffer.alloc(32, 9));

const paid = (from: string, amount: bigint, ledger = 500): Payment => ({ tx: `pay-${ledger}`, ledger, at: '', token: '', from, amount, muxedId: 1n });
const back = (amount: bigint, memo: string | null = returnMemo(contractId), ledger = 600): Return => ({ tx: `back-${ledger}`, ledger, at: '', amount, memo });
// 12 paid on an invoice of 10, and already collected.
const plan = (s: Partial<Parameters<typeof planSendBack>[0]> = {}) =>
  planSendBack({ contractId, payee, extra: 20_000_000n, toCollect: 0n, payments: [paid(customer, 120_000_000n)], returns: [], ...s });
const why = (p: ReturnType<typeof plan>) => (p.kind === 'by_hand' ? p.why : p.kind);

test('the extra goes to the account that paid, never more and never twice', () => {
  assert.deepEqual(plan(), { kind: 'ready', to: customer, amount: 20_000_000n });
  assert.deepEqual(plan({ payments: [paid(customer, 50_000_000n), paid(customer, 70_000_000n, 510)] }), { kind: 'ready', to: customer, amount: 20_000_000n });
  // Part of it went back before: only the rest is left.
  assert.deepEqual(plan({ returns: [back(5_000_000n)] }), { kind: 'ready', to: customer, amount: 15_000_000n });
  assert.deepEqual(plan({ returns: [back(20_000_000n)] }), { kind: 'done', to: customer, amount: 20_000_000n, tx: 'back-600' });
  assert.equal(plan({ returns: [back(5_000_000n), back(16_000_000n, undefined, 601)] }).kind, 'done');
  assert.equal(plan({ extra: 0n }).kind, 'nothing');
  assert.equal(plan({ toCollect: 1n }).kind, 'collect_first');
});

test('no button when it is not certain who paid', () => {
  assert.equal(why(plan({ payments: null })), 'history');
  assert.equal(why(plan({ payments: [] })), 'history');
  assert.equal(why(plan({ payments: [paid(customer, 119_999_999n), paid(other, 1n)] })), 'several');
  assert.equal(why(plan({ payments: [paid(elsewhere, 120_000_000n)] })), 'contract');
  assert.equal(why(plan({ payee: elsewhere })), 'payee');
  assert.equal(why(plan({ payments: [paid(payee, 120_000_000n)] })), 'payee');
});

test('a payment sent to that customer by hand turns the button off, and a return of another invoice does not', () => {
  for (const memo of [null, '', 'thanks!']) assert.deepEqual(plan({ returns: [back(1n, memo)] }), { kind: 'by_hand', why: 'maybe', extra: 20_000_000n, tx: 'back-600' });
  assert.equal(plan({ returns: [back(20_000_000n, returnMemo(elsewhere))] }).kind, 'ready');
  assert.notEqual(returnMemo(contractId), returnMemo(elsewhere));
});

/** RPC where the invoice of 10 got 12 and was collected. `sequence` is the business's account. */
function fakeServer(s: { sequence: bigint; latest: number; accountAt: number; returns: Return[] }) {
  const asked: string[] = [];
  const number = (v: bigint) => nativeToScVal(v, { type: 'i128' });
  const event = (from: string, ledger: number, txHash: string, value: unknown) =>
    ({ ledger, ledgerClosedAt: '', txHash, contractId: invoice.token, topic: ['transfer', from].map((t, i) => nativeToScVal(t, { type: i ? 'address' : 'symbol' })), value });
  let reads = 0;
  const server = {
    getHealth: async () => ({ oldestLedger: 100 }),
    getLatestLedger: async () => ({ sequence: s.latest }),
    getLedgerEntries: async (key: { type?: string }) => {
      if (key.type !== 'account') return { latestLedger: s.latest, entries: [{}] };
      asked.push('sequence');
      return { latestLedger: s.accountAt, entries: [{ val: { type: 'account', value: { seqNum: s.sequence } } }] };
    },
    // readStatus asks the token for the balance first, and then the invoice for what it received.
    simulateTransaction: async () => ({ result: { retval: number(reads++ % 2 === 0 ? 0n : 120_000_000n) } }),
    getEvents: async (q: { startLedger: number; endLedger: number; filters: { topics: string[][] }[] }) => {
      const fromAnyone = q.filters[0]!.topics[0]![1] === '*';
      asked.push(fromAnyone ? 'payments' : 'returns');
      const all = fromAnyone
        ? [event(customer, 500, 'pay-500', number(120_000_000n))]
        : s.returns.map((r) => event(payee, r.ledger, r.tx, nativeToScVal({ amount: number(r.amount), to_muxed_id: r.memo }, { type: { amount: ['symbol'], to_muxed_id: ['symbol', 'string'] } })));
      return { events: all.filter((e) => e.ledger >= q.startLedger && e.ledger < q.endLedger) };
    },
  };
  return { server: server as unknown as rpc.Server, asked };
}

test('the sequence number is read before looking for earlier returns, so a second return cannot land', async () => {
  const { server, asked } = fakeServer({ sequence: 41n, latest: 12_000, accountAt: 12_000, returns: [] });
  const p = await readSendBack(server, invoice, TESTNET_FACTORY, PASS);
  assert.deepEqual(p, { kind: 'ready', to: customer, amount: 20_000_000n, sequence: '41' });
  assert.equal(asked[0], 'sequence');
  assert.ok(asked.includes('returns'));

  const [a, b] = [1, 2].map(() => sendBackTransaction(p as Extract<typeof p, { kind: 'ready' }>, payee, contractId, XLM, PASS));
  assert.equal(a!.sequence, '42');
  assert.equal(b!.sequence, a!.sequence); // the network takes one of them at most
});

test('an earlier return is found on the network, and an RPC node that lags gives no answer', async () => {
  const done = await readSendBack(fakeServer({ sequence: 41n, latest: 12_000, accountAt: 12_000, returns: [back(20_000_000n, undefined, 11_999)] }).server, invoice, TESTNET_FACTORY, PASS);
  assert.deepEqual(done, { kind: 'done', to: customer, amount: 20_000_000n, tx: 'back-11999' });
  const lags = fakeServer({ sequence: 41n, latest: 12_000, accountAt: 12_005, returns: [] }).server;
  await assert.rejects(readSendBack(lags, invoice, TESTNET_FACTORY, PASS, 0), /couldn't check for an earlier return/);
});

test('what the business signs is one normal payment of the extra, with the invoice in the memo', () => {
  const tx = sendBackTransaction({ kind: 'ready', to: customer, amount: 20_000_001n, sequence: '41' }, payee, contractId, XLM, PASS);
  assert.equal(tx.source, payee);
  assert.equal(tx.operations.length, 1);
  const op = tx.operations[0]!;
  assert.ok(op.type === 'payment');
  assert.deepEqual([op.destination, op.amount, op.asset.isNative()], [customer, '2.0000001', true]);
  assert.ok(tx.memo.type === 'text');
  assert.equal(Buffer.from(tx.memo.value as Uint8Array | string).toString(), returnMemo(contractId));
});
