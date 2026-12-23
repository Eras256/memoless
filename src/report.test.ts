import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Address, StrKey, nativeToScVal, type rpc, type xdr } from '@stellar/stellar-sdk';
import { reconcileContract } from './report.ts';

const id = (n: number) => StrKey.encodeContract(Buffer.alloc(32, n));
const CONTRACT = id(1);
const XLM = id(2);
const OTHER = id(3);
const CUSTOMER = id(4);

const sym = (s: string) => nativeToScVal(s, { type: 'symbol' });
const addr = (a: string) => Address.fromString(a).toScVal();
const u64 = (n: bigint) => nativeToScVal(n, { type: 'u64' });
const i128 = (n: bigint) => nativeToScVal(n, { type: 'i128' });
const map = (o: Record<string, xdr.ScVal>) => nativeToScVal(o, { type: Object.fromEntries(Object.keys(o).map((k) => [k, ['symbol']])) });

type Ev = { contract: string; topic: xdr.ScVal[]; value: xdr.ScVal };
const created = (n: bigint, amount: bigint): Ev => ({ contract: CONTRACT, topic: [sym('invoice_created'), u64(n)], value: map({ amount: i128(amount), due: u64(0n), token: addr(XLM) }) });
const paid = (token: string, amount: bigint, muxedId: bigint | null): Ev => ({
  contract: token,
  topic: [sym('transfer'), addr(CUSTOMER), addr(CONTRACT), nativeToScVal('native')],
  value: muxedId === null ? i128(amount) : map({ amount: i128(amount), to_muxed_id: u64(muxedId) }),
});

/** Answers getEvents by contract id, like RPC, and records where the scan started. */
function fakeServer(events: Ev[]) {
  const starts: number[] = [];
  const server = {
    getHealth: async () => ({ oldestLedger: 100 }),
    getLatestLedger: async () => ({ sequence: 200 }),
    getEvents: async (q: { startLedger: number; filters: { contractIds: string[] }[] }) => {
      starts.push(q.startLedger);
      const wanted = q.filters.flatMap((f) => f.contractIds);
      return {
        events: events.filter((e) => wanted.includes(e.contract)).map((e, i) => ({ ledger: 150, txHash: `${e.contract.slice(0, 4)}-${i}`, contractId: e.contract, topic: e.topic, value: e.value })),
      };
    },
  };
  return { server: server as unknown as rpc.Server, starts };
}

test('reads the tokens from the invoices and matches the payments', async () => {
  const { server, starts } = fakeServer([created(1n, 100n), created(2n, 50n), paid(XLM, 100n, 1n), paid(XLM, 7n, null)]);
  const r = await reconcileContract(server, CONTRACT, { startLedger: 140 });
  assert.deepEqual(r.invoices.map((i) => [i.id, i.status]), [['1', 'paid'], ['2', 'open']]);
  assert.deepEqual(r.unmatched.map((u) => [u.reason, u.amount]), [['no_id', '7']]);
  assert.ok(starts.every((s) => s === 140));
});

test('starts at the oldest ledger RPC keeps, and only sees other tokens when asked', async () => {
  const { server, starts } = fakeServer([created(1n, 100n), paid(OTHER, 100n, 1n)]);
  assert.equal((await reconcileContract(server, CONTRACT)).unmatched.length, 0);
  assert.ok(starts.every((s) => s === 101));
  const r = await reconcileContract(server, CONTRACT, { tokens: [OTHER] });
  assert.deepEqual(r.unmatched.map((u) => u.reason), ['wrong_token']);
});
