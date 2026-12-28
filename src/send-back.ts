// Sending money back to the customer: only what they paid above the invoice, or the whole
// payment. It is a normal payment that the business signs from its own account: no contract
// takes part and nothing is automatic.
import {
  Account, Keypair, Memo, Operation, StrKey, TransactionBuilder, xdr, type Asset, type Transaction, type rpc,
} from '@stellar/stellar-sdk';
import type { Invoice } from './address.ts';
import { oldestLedger, readReturns, type Payment, type Refund, type Return } from './chain.ts';
import { AT_ONCE, MARGIN, WINDOW, readHistory, readStatus } from './status.ts';

export type ByHand =
  | 'history' // the network no longer lists the payments, so nobody here knows who paid
  | 'several' // more than one account paid
  | 'contract' // a contract paid: money sent back to it can get stuck
  | 'payee' // the business gets paid on a contract, or paid its own invoice
  | 'maybe'; // the business already paid this customer, and we can't tell what for

export type SendBack =
  | { kind: 'nothing' }
  | { kind: 'collect_first'; extra: bigint }
  | { kind: 'ready'; to: string; amount: bigint; sequence: string }
  | { kind: 'done'; to: string; amount: bigint; tx: string }
  | { kind: 'by_hand'; why: ByHand; extra: bigint; tx?: string };

const TAG = 'memoless:';
/** The memo that says which invoice a return belongs to. A memo holds 28 characters, so it is the start of the address. */
export const returnMemo = (contractId: string) => TAG + contractId.slice(0, 28 - TAG.length);

/**
 * What the business can do, from what the network says. `extra` is the most that can go back: what was
 * overpaid, or everything received. Every earlier return counts against it, so it never goes back twice.
 */
export function planSendBack(s: { contractId: string; payee: string; extra: bigint; toCollect: bigint; payments: Payment[] | null; returns: Return[] }): Exclude<SendBack, { kind: 'ready' }> | { kind: 'ready'; to: string; amount: bigint } {
  const { extra } = s;
  if (extra <= 0n) return { kind: 'nothing' };
  if (s.toCollect > 0n) return { kind: 'collect_first', extra };
  const byHand = (why: ByHand, tx?: string) => ({ kind: 'by_hand', why, extra, ...(tx && { tx }) }) as const;
  if (!s.payments?.length) return byHand('history');
  const to = s.payments[0]!.from;
  if (s.payments.some((p) => p.from !== to)) return byHand('several');
  if (!StrKey.isValidEd25519PublicKey(to)) return byHand('contract');
  if (!StrKey.isValidEd25519PublicKey(s.payee) || to === s.payee) return byHand('payee');
  const ours = s.returns.filter((r) => r.memo === returnMemo(s.contractId));
  const left = extra - ours.reduce((sum, r) => sum + r.amount, 0n);
  if (left <= 0n) return { kind: 'done', to, amount: extra - left, tx: ours.at(-1)!.tx };
  // A return of another invoice says so in its memo. Anything else could be this one, sent by hand.
  const unknown = s.returns.find((r) => !r.memo?.startsWith(TAG));
  if (unknown) return byHand('maybe', unknown.tx);
  return { kind: 'ready', to, amount: left };
}

/**
 * Reads the whole plan from the network. The account's sequence number is read before
 * looking for earlier returns, and the payment is built with it: if another one lands
 * after we looked, from another tab or device, the network refuses this one.
 */
export async function readSendBack(server: rpc.Server, invoice: Invoice, factory: string, passphrase: string, waitMs = 1000, what: 'extra' | 'all' = 'extra'): Promise<SendBack> {
  const { payee, token } = invoice;
  let sequence = '';
  let seenAt = 0;
  if (StrKey.isValidEd25519PublicKey(payee)) {
    const accountId = Keypair.fromPublicKey(payee).xdrPublicKey();
    const found = await server.getLedgerEntries(xdr.LedgerKey.account(new xdr.LedgerKeyAccount({ accountId })));
    const entry = found.entries[0]?.val;
    if (entry?.type === 'account') sequence = entry.value.seqNum.toString();
    seenAt = found.latestLedger;
  }
  const status = await readStatus(server, invoice, factory, passphrase);
  const { contractId } = status;
  const known = { contractId, payee, extra: BigInt(what === 'all' ? status.received : status.extra), toCollect: BigInt(status.toCollect) };
  if (known.extra <= 0n || known.toCollect > 0n) return planSendBack({ ...known, payments: null, returns: [] }) as SendBack;

  const payments = await readHistory(server, invoice, contractId, BigInt(status.received));
  const without = planSendBack({ ...known, payments, returns: [] });
  if (without.kind !== 'ready') return without;

  // The events must reach at least the ledger where we read the sequence number.
  let latest = 0;
  for (let i = 0; i < 10; i++) {
    latest = (await server.getLatestLedger()).sequence;
    if (latest >= seenAt) break;
    await new Promise((r) => setTimeout(r, waitMs));
  }
  if (!sequence || latest < seenAt) throw new Error("We couldn't check for an earlier return. Try again in a minute.");
  const returns = await scan(server, token, payee, without.to, payments![0]!.ledger, latest);
  const plan = planSendBack({ ...known, payments, returns });
  return plan.kind === 'ready' ? { ...plan, sequence } : plan;
}

async function scan(server: rpc.Server, token: string, from: string, to: string | null, start: number, latest: number): Promise<Refund[]> {
  const windows: [number, number][] = [];
  for (let a = start; a <= latest; a += WINDOW) windows.push([a, Math.min(a + WINDOW, latest + 1)]);
  const found: Refund[] = [];
  for (let i = 0; i < windows.length; i += AT_ONCE) {
    found.push(...(await Promise.all(windows.slice(i, i + AT_ONCE).map(([a, b]) => readReturns(server, token, from, to, a, b)))).flat());
  }
  return found;
}

/**
 * The returns of this invoice that the network still lists (about 7 days), oldest first. An empty
 * list is not proof that nothing went back: it can be older, or sent some other way, with no memo.
 */
export async function readRefunds(server: rpc.Server, invoice: Invoice, contractId: string): Promise<Refund[]> {
  if (!StrKey.isValidEd25519PublicKey(invoice.payee)) return [];
  const start = (await oldestLedger(server)) + MARGIN;
  const { sequence } = await server.getLatestLedger();
  const memo = returnMemo(contractId);
  return (await scan(server, invoice.token, invoice.payee, null, start, sequence)).filter((r) => r.memo === memo);
}

/** The payment for the business to sign: the amount, to the account that paid, with the invoice in the memo. */
export function sendBackTransaction(plan: Extract<SendBack, { kind: 'ready' }>, payee: string, contractId: string, asset: Asset, passphrase: string): Transaction {
  const amount = `${plan.amount / 10_000_000n}.${(plan.amount % 10_000_000n).toString().padStart(7, '0')}`;
  return new TransactionBuilder(new Account(payee, plan.sequence), { fee: '100000', networkPassphrase: passphrase })
    .addOperation(Operation.payment({ destination: plan.to, asset, amount }))
    .addMemo(Memo.text(returnMemo(contractId)))
    .setTimeout(120)
    .build();
}
