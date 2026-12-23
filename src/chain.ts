// Reads what the reconciler needs from Stellar RPC: the contract's own events
// (invoices, cancellations, refunds, withdrawals) and the token transfers to it.
import { Address, nativeToScVal, rpc, scValToNative } from '@stellar/stellar-sdk';
import type { Invoice, Payment, Refund } from './reconcile.ts';

export const TESTNET_RPC = 'https://soroban-testnet.stellar.org';
const PAGE = 1000;

type EventFilter = { type: 'contract'; contractIds: string[]; topics?: string[][] };

/** Ledger a getEvents cursor points at (the high 32 bits of its TOID). */
export function cursorLedger(cursor: string): number {
  const toid = cursor.split('-')[0] ?? '0';
  return Number(BigInt(toid) >> 32n);
}

// RPC refuses ranges that cost too much ("request exceeded processing limit
// threshold"), and a cursor can't be combined with endLedger. So: walk the
// range in windows with startLedger/endLedger; if a window fills a page, keep
// going with the cursor and drop what falls past the window. Halve the window
// when RPC refuses it.
const isTooBig = (e: unknown) => /processing limit|exceeded/i.test(String((e as { message?: string })?.message ?? e));

async function allEvents(server: rpc.Server, filters: EventFilter[], startLedger: number, endLedger?: number) {
  const out: rpc.Api.EventResponse[] = [];
  const end = endLedger ?? (await server.getLatestLedger()).sequence + 1;
  let from = startLedger;
  let size = Math.min(10_000, end - startLedger);
  while (from < end) {
    const to = Math.min(from + size, end);
    try {
      const inWindow = (e: rpc.Api.EventResponse) => e.ledger < to;
      let res = await server.getEvents({ startLedger: from, endLedger: to, filters, limit: PAGE });
      const found = res.events.filter(inWindow);
      while (res.events.length === PAGE && res.cursor && cursorLedger(res.cursor) < to) {
        res = await server.getEvents({ cursor: res.cursor, filters, limit: PAGE });
        found.push(...res.events.filter(inWindow));
      }
      out.push(...found);
      from = to;
    } catch (e) {
      if (!isTooBig(e) || size <= 100) throw e;
      size = Math.floor(size / 2);
    }
  }
  return out;
}

const native = (v: Parameters<typeof scValToNative>[0]): unknown => scValToNative(v);
const str = (v: unknown): string => String(v);
const big = (v: unknown): bigint => BigInt(v as bigint | number | string);

export interface ContractState {
  invoices: Invoice[];
  refunds: Refund[];
}

/** Invoices and refunds, rebuilt from the contract's events. */
export async function readContract(server: rpc.Server, contractId: string, startLedger: number): Promise<ContractState> {
  const events = await allEvents(server, [{ type: 'contract', contractIds: [contractId] }], startLedger);
  const invoices = new Map<bigint, Invoice>();
  const refunds: Refund[] = [];

  for (const e of events) {
    const [name, key] = e.topic.map(native);
    const data = native(e.value) as Record<string, unknown>;
    switch (name) {
      case 'invoice_created': {
        const id = big(key);
        invoices.set(id, { id, amount: big(data.amount), token: str(data.token), due: Number(data.due), cancelled: false, createdTx: e.txHash });
        break;
      }
      case 'invoice_cancelled': {
        const inv = invoices.get(big(key));
        if (inv) { inv.cancelled = true; inv.cancelledTx = e.txHash; }
        break;
      }
      case 'refunded':
        refunds.push({ invoiceId: big(key), tx: e.txHash, token: str(data.token), to: str(data.to), amount: big(data.amount) });
        break;
      case 'withdrawn':
        refunds.push({ invoiceId: null, tx: e.txHash, token: str(key), to: str(data.to), amount: big(data.amount) });
        break;
      default:
        break;
    }
  }
  return { invoices: [...invoices.values()], refunds };
}

/** Transfers of each token whose `to` topic is the contract, up to (not including) endLedger. A payment to a W… address carries `to_muxed_id`. */
export async function readPayments(server: rpc.Server, contractId: string, tokens: string[], startLedger: number, endLedger?: number): Promise<Payment[]> {
  if (tokens.length === 0) return [];
  const transfer = nativeToScVal('transfer', { type: 'symbol' }).toXDR('base64');
  const to = Address.fromString(contractId).toScVal().toXDR('base64');
  const payments: Payment[] = [];
  // RPC accepts up to 5 filters per request.
  for (let i = 0; i < tokens.length; i += 5) {
    const filters = tokens.slice(i, i + 5).map((t): EventFilter => ({ type: 'contract', contractIds: [t], topics: [[transfer, '*', to, '**']] }));
    for (const e of await allEvents(server, filters, startLedger, endLedger)) {
      const data = native(e.value);
      const muxed = typeof data === 'object' && data !== null && 'to_muxed_id' in data;
      const rec = data as Record<string, unknown>;
      payments.push({
        tx: e.txHash,
        ledger: e.ledger,
        token: e.contractId?.toString() ?? '',
        from: str(native(e.topic[1]!)),
        amount: big(muxed ? rec.amount : data),
        muxedId: muxed ? big(rec.to_muxed_id) : null,
      });
    }
  }
  return payments;
}

/** The oldest ledger RPC still has events for; default start of a scan. */
export async function oldestLedger(server: rpc.Server): Promise<number> {
  const h = await server.getHealth();
  return h.oldestLedger + 1;
}
