// Reads the token transfers that reached an invoice's address, from Stellar RPC.
import { Address, nativeToScVal, rpc, scValToNative } from '@stellar/stellar-sdk';

export const TESTNET_RPC = 'https://soroban-testnet.stellar.org';
const PAGE = 1000;

export interface Payment {
  tx: string;
  ledger: number;
  /** When that ledger closed, in ISO format. */
  at: string;
  token: string;
  from: string;
  amount: bigint;
  /** The number in the W… address it was paid to; null when paid to the plain C… address. */
  muxedId: bigint | null;
}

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

const isTransfer = nativeToScVal('transfer', { type: 'symbol' }).toXDR('base64');
const topicOf = (address: string) => Address.fromString(address).toScVal().toXDR('base64');

/** What every token transfer says. `label` is the number in a W… address, or a classic payment's memo; null when there is none. */
function transferOf(e: rpc.Api.EventResponse) {
  const data: unknown = scValToNative(e.value);
  const labelled = typeof data === 'object' && data !== null && 'to_muxed_id' in data;
  const rec = data as Record<string, unknown>;
  return { tx: e.txHash, ledger: e.ledger, at: e.ledgerClosedAt, amount: BigInt((labelled ? rec.amount : data) as bigint), label: labelled ? rec.to_muxed_id : null };
}

/** Transfers of each token whose `to` topic is the contract, up to (not including) endLedger. A payment to a W… address carries `to_muxed_id`. */
export async function readPayments(server: rpc.Server, contractId: string, tokens: string[], startLedger: number, endLedger?: number): Promise<Payment[]> {
  if (tokens.length === 0) return [];
  const to = topicOf(contractId);
  const payments: Payment[] = [];
  // RPC accepts up to 5 filters per request.
  for (let i = 0; i < tokens.length; i += 5) {
    const filters = tokens.slice(i, i + 5).map((t): EventFilter => ({ type: 'contract', contractIds: [t], topics: [[isTransfer, '*', to, '**']] }));
    for (const e of await allEvents(server, filters, startLedger, endLedger)) {
      const { label, ...transfer } = transferOf(e);
      payments.push({
        ...transfer,
        token: e.contractId?.toString() ?? '',
        from: String(scValToNative(e.topic[1]!)),
        muxedId: label === null ? null : BigInt(label as bigint),
      });
    }
  }
  return payments;
}

/** A payment from the business to the customer. */
export interface Return {
  tx: string;
  ledger: number;
  at: string;
  amount: bigint;
  /** Its memo when it is a text, or null. */
  memo: string | null;
}

export interface Refund extends Return {
  to: string;
}

/** Transfers of the token straight from one account to the other, or to anyone when `to` is null, up to (not including) endLedger. */
export async function readReturns(server: rpc.Server, token: string, from: string, to: string | null, startLedger: number, endLedger: number): Promise<Refund[]> {
  const filters: EventFilter[] = [{ type: 'contract', contractIds: [token], topics: [[isTransfer, topicOf(from), to === null ? '*' : topicOf(to), '**']] }];
  return (await allEvents(server, filters, startLedger, endLedger)).map((e) => {
    const { label, ...transfer } = transferOf(e);
    return { ...transfer, to: to ?? String(scValToNative(e.topic[2]!)), memo: typeof label === 'string' ? label : null };
  });
}

/** The oldest ledger RPC still has events for; default start of a scan. */
export async function oldestLedger(server: rpc.Server): Promise<number> {
  const h = await server.getHealth();
  return h.oldestLedger + 1;
}
