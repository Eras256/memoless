import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Address, StrKey, nativeToScVal, type rpc } from '@stellar/stellar-sdk';
import type { Invoice } from './address.ts';
import { cursorLedger } from './chain.ts';
import { readHistory, readPaidPerPart, whenBusy } from './status.ts';

const TOKEN = StrKey.encodeContract(Buffer.alloc(32, 2));
const INVOICE = StrKey.encodeContract(Buffer.alloc(32, 1));
const LATEST = 121_000;
const invoice = { token: TOKEN, parts: ['50', '70'] } as Invoice;

/** RPC with a week of ledgers. Like the real one, it refuses a window that costs too much. */
function fakeServer(payments: { ledger: number; amount: bigint; number: bigint | null }[], biggest = Infinity) {
  const read: [number, number][] = [];
  const server = {
    getHealth: async () => ({ oldestLedger: 100 }),
    getLatestLedger: async () => ({ sequence: LATEST }),
    getEvents: async (q: { startLedger: number; endLedger: number }) => {
      if (q.endLedger - q.startLedger > biggest) throw new Error('request exceeded processing limit threshold');
      read.push([q.startLedger, q.endLedger]);
      return {
        events: payments.filter((p) => p.ledger >= q.startLedger && p.ledger < q.endLedger).map((p) => {
          const amount = nativeToScVal(p.amount, { type: 'i128' });
          return {
            ledger: p.ledger, ledgerClosedAt: `closed-${p.ledger}`, txHash: `tx-${p.ledger}`, contractId: TOKEN,
            topic: [nativeToScVal('transfer', { type: 'symbol' }), Address.fromString(INVOICE).toScVal()],
            value: p.number === null ? amount : nativeToScVal({ amount, to_muxed_id: nativeToScVal(p.number, { type: 'u64' }) }, { type: { amount: ['symbol'], to_muxed_id: ['symbol'] } }),
          };
        }),
      };
    },
  };
  return { server: server as unknown as rpc.Server, read };
}

test('a payment made just now is found without reading the week before it', async () => {
  const { server, read } = fakeServer([{ ledger: LATEST, amount: 50n, number: 1n }]);
  assert.deepEqual(await readPaidPerPart(server, invoice, INVOICE, 50n), [50n, 0n]);
  assert.equal(Math.min(...read.map(([from]) => from)), LATEST + 1 - 20_000);
});

test('keeps going back until the payments cover what was received, and reads no ledger twice', async () => {
  const { server, read } = fakeServer([
    { ledger: 300, amount: 50n, number: 1n },
    { ledger: 90_000, amount: 3n, number: null },
    { ledger: LATEST - 5, amount: 20n, number: 2n },
  ], 2_500);
  assert.deepEqual(await readPaidPerPart(server, invoice, INVOICE, 73n), [50n, 20n]);
  const sorted = read.sort((a, b) => a[0] - b[0]);
  assert.ok(sorted.every(([from], i) => i === 0 || from === sorted[i - 1]![1]));
  assert.ok(sorted[0]![0] > 101);
});

test('says it does not know when the history no longer covers everything received', async () => {
  const { server } = fakeServer([{ ledger: LATEST, amount: 20n, number: 2n }]);
  assert.equal(await readPaidPerPart(server, invoice, INVOICE, 70n), null);
});

test('lists every payment for the receipt, oldest first, or none of them', async () => {
  const { server } = fakeServer([
    { ledger: LATEST - 5, amount: 20n, number: 2n },
    { ledger: 90_000, amount: 50n, number: 1n },
  ]);
  const history = await readHistory(server, invoice, INVOICE, 70n);
  assert.deepEqual(history?.map((p) => [p.tx, p.at, p.amount]), [['tx-90000', 'closed-90000', 50n], [`tx-${LATEST - 5}`, `closed-${LATEST - 5}`, 20n]]);
  assert.equal(await readHistory(server, invoice, INVOICE, 71n), null);
});

test('cursorLedger reads the ledger from a getEvents cursor', () => {
  // Real cursor from testnet: ledger 6253909 ends the scanned range.
  assert.equal(cursorLedger('0026860338922127359-4294967295'), 6253909);
  assert.equal(cursorLedger('0026829067265245183-4294967295'), 6246628);
});

test('a busy node is asked again, and any other error is not', async () => {
  let asked = 0;
  const busy = { message: 'preflight queue full; retry later' };
  assert.equal(await whenBusy(async () => { if (++asked < 3) throw busy; return 'ok'; }, 0), 'ok');
  assert.equal(asked, 3);
  await assert.rejects(whenBusy(async () => { throw busy; }, 0), /network is busy right now/);
  asked = 0;
  await assert.rejects(whenBusy(async () => { asked++; throw new Error('no such account'); }, 0), /no such account/);
  assert.equal(asked, 1);
});
