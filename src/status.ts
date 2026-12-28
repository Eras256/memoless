// What happened to one invoice, read from the ledger itself. The total doesn't
// depend on event history; only the split per payment does (RPC keeps ~7 days).
import { Account, Contract, Keypair, TransactionBuilder, nativeToScVal, rpc, scValToNative, type xdr } from '@stellar/stellar-sdk';
import { invoiceContract, termsOf, termsToScVal, total, type Invoice } from './address.ts';
import { oldestLedger, readPayments, type Payment } from './chain.ts';

export type InvoiceState = 'open' | 'partial' | 'paid' | 'overpaid';

export interface PartRow {
  payment: number;
  amount: string;
  paid: string;
  transactions: string[];
}

export interface InvoiceStatus {
  contractId: string;
  state: InvoiceState;
  /** Whether the invoice contract exists yet. It can be paid either way. */
  opened: boolean;
  amount: string;
  received: string;
  /** Still at the invoice's address, ready to collect. */
  toCollect: string;
  missing: string;
  /** Received above the amount. The business can send it back with a normal payment (send-back.ts). */
  extra: string;
}

export function stateOf(amount: bigint, received: bigint): InvoiceState {
  if (received <= 0n) return 'open';
  if (received < amount) return 'partial';
  return received === amount ? 'paid' : 'overpaid';
}

/**
 * Runs a request again when the RPC node says it is busy ("preflight queue full; retry later").
 * Only for requests that change nothing, like a read or a simulation.
 */
export async function whenBusy<T>(ask: () => Promise<T>, waitMs = 1500, tries = 4): Promise<T> {
  for (let left = tries - 1; ; left--) {
    try {
      return await ask();
    } catch (e) {
      const message = typeof e === 'object' && e !== null && 'message' in e ? String(e.message) : String(e);
      if (!/queue full|retry later/i.test(message)) throw e;
      if (left <= 0) throw new Error('The network is busy right now. Wait a few seconds and try again.');
    }
    await new Promise((r) => setTimeout(r, waitMs));
  }
}

// A read is a simulation: it needs no funded account and no signature.
async function read(server: rpc.Server, passphrase: string, contractId: string, fn: string, ...args: xdr.ScVal[]): Promise<unknown> {
  const tx = new TransactionBuilder(new Account(Keypair.random().publicKey(), '0'), { fee: '100', networkPassphrase: passphrase })
    .addOperation(new Contract(contractId).call(fn, ...args))
    .setTimeout(30)
    .build();
  return whenBusy(async () => {
    const sim = await server.simulateTransaction(tx);
    if (rpc.Api.isSimulationError(sim)) throw new Error(`Could not read ${fn}: ${sim.error}`);
    return sim.result ? scValToNative(sim.result.retval) : undefined;
  });
}

export async function readStatus(server: rpc.Server, invoice: Invoice, factory: string, passphrase: string): Promise<InvoiceStatus> {
  const contractId = invoiceContract(invoice, factory, passphrase);
  const found = await server.getLedgerEntries(new Contract(contractId).getFootprint());
  const opened = found.entries.length > 0;
  const balance = BigInt((await read(server, passphrase, invoice.token, 'balance', nativeToScVal(contractId, { type: 'address' }))) as bigint);
  const received = opened ? BigInt((await read(server, passphrase, contractId, 'received')) as bigint) : balance;
  const amount = total(invoice);
  return {
    contractId,
    state: stateOf(amount, received),
    opened,
    amount: amount.toString(),
    received: received.toString(),
    toCollect: balance.toString(),
    missing: (received < amount ? amount - received : 0n).toString(),
    extra: (received > amount ? received - amount : 0n).toString(),
  };
}

/** Splits the payments by the number in the `W…` address each one was sent to. */
export async function readParts(server: rpc.Server, invoice: Invoice, contractId: string, startLedger: number) {
  return splitParts(invoice, await readPayments(server, contractId, [invoice.token], startLedger));
}

function splitParts(invoice: Invoice, payments: Payment[]) {
  const parts = invoice.parts.map((amount, i): PartRow => {
    const mine = payments.filter((p) => p.muxedId === BigInt(i + 1));
    return { payment: i + 1, amount, paid: mine.reduce((s, p) => s + p.amount, 0n).toString(), transactions: mine.map((p) => p.tx) };
  });
  const other = payments.filter((p) => p.muxedId === null || p.muxedId < 1n || p.muxedId > BigInt(invoice.parts.length));
  return { parts, other: other.map((p) => ({ tx: p.tx, amount: p.amount.toString() })) };
}

/**
 * How much arrived for each payment, or null when the history no longer covers
 * everything received. Money sent without a payment number counts as covered: a
 * stranger's tiny transfer must not hide that the deposit was paid.
 */
export function paidPerPart(split: Awaited<ReturnType<typeof readParts>>, received: bigint): bigint[] | null {
  const paid = split.parts.map((p) => BigInt(p.paid));
  const seen = [...paid, ...split.other.map((o) => BigInt(o.amount))].reduce((a, b) => a + b, 0n);
  return seen === received ? paid : null;
}

export const WINDOW = 5_000;
export const AT_ONCE = 4;
// The oldest ledger RPC keeps moves forward while we read towards it (one every ~5 s).
export const MARGIN = 60;

/**
 * The payments that add up to what the invoice received, oldest first, or null
 * when the history no longer covers it. Reading the whole history takes over a
 * minute, so this goes from the newest ledger back and stops as soon as it can.
 */
export async function readHistory(server: rpc.Server, invoice: Invoice, contractId: string, received: bigint): Promise<Payment[] | null> {
  const oldest = (await oldestLedger(server)) + MARGIN;
  let end = (await server.getLatestLedger()).sequence + 1;
  const payments: Payment[] = [];
  while (end > oldest && payments.reduce((s, p) => s + p.amount, 0n) < received) {
    const windows: Promise<Payment[]>[] = [];
    for (let i = 0; i < AT_ONCE && end > oldest; i++) {
      const start = Math.max(oldest, end - WINDOW);
      windows.push(readPayments(server, contractId, [invoice.token], start, end));
      end = start;
    }
    payments.push(...(await Promise.all(windows)).flat());
  }
  if (payments.reduce((s, p) => s + p.amount, 0n) !== received) return null;
  return payments.sort((a, b) => a.ledger - b.ledger);
}

/** paidPerPart for a page someone is waiting on. */
export async function readPaidPerPart(server: rpc.Server, invoice: Invoice, contractId: string, received: bigint): Promise<bigint[] | null> {
  const payments = await readHistory(server, invoice, contractId, received);
  return payments && paidPerPart(splitParts(invoice, payments), received);
}

/** The factory call that opens the invoice if needed and sends its balance to the payee. Anyone can sign it. */
export function collectOperation(invoice: Invoice, factory: string) {
  return new Contract(factory).call('collect', termsToScVal(termsOf(invoice)));
}
