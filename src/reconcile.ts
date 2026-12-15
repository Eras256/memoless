// Pure matching: invoices + token transfers + refunds -> one status per invoice,
// plus the payments that can't be matched. No network here, so it is unit-tested.

export interface Invoice {
  id: bigint;
  amount: bigint;
  token: string;
  due: number;
  cancelled: boolean;
  createdTx: string;
  cancelledTx?: string;
}

export interface Payment {
  tx: string;
  ledger: number;
  token: string;
  from: string;
  amount: bigint;
  /** The invoice id from a payment to a W… address; null when paid to the plain C… address. */
  muxedId: bigint | null;
}

export interface Refund {
  /** null for a `withdraw` (how unknown-id and no-id payments are sent back). */
  invoiceId: bigint | null;
  tx: string;
  token: string;
  to: string;
  amount: bigint;
}

export type InvoiceStatus =
  | 'open' // nothing paid yet
  | 'partial' // paid less than the amount
  | 'paid' // paid exactly (after refunds)
  | 'overpaid' // paid more: refund the difference
  | 'cancelled' // cancelled and nothing left to refund
  | 'cancelled_paid'; // paid after it was cancelled: refund it

export interface InvoiceRow {
  id: string;
  status: InvoiceStatus;
  token: string;
  amount: string;
  paid: string;
  refunded: string;
  /** What the owner should still send back. */
  toRefund: string;
  /** What is still missing. */
  missing: string;
  payments: string[];
  refunds: string[];
}

export type UnmatchedReason =
  | 'unknown_id' // paid to a W… address whose id has no invoice
  | 'no_id' // paid to the plain C… address
  | 'wrong_token'; // the id exists but the invoice is billed in another token

export interface UnmatchedRow {
  reason: UnmatchedReason;
  tx: string;
  token: string;
  from: string;
  amount: string;
  muxedId: string | null;
}

export interface WithdrawalRow {
  tx: string;
  token: string;
  to: string;
  amount: string;
}

export interface Report {
  invoices: InvoiceRow[];
  unmatched: UnmatchedRow[];
  /** Funds the owner moved out with `withdraw`, including returned unknown-id and no-id payments. */
  withdrawals: WithdrawalRow[];
}

export function reconcile(invoices: Invoice[], payments: Payment[], refunds: Refund[] = []): Report {
  const byId = new Map(invoices.map((i) => [i.id, i]));
  const paidTo = new Map<bigint, Payment[]>();
  const unmatched: UnmatchedRow[] = [];

  for (const p of payments) {
    const invoice = p.muxedId === null ? undefined : byId.get(p.muxedId);
    let reason: UnmatchedReason | null = null;
    if (p.muxedId === null) reason = 'no_id';
    else if (!invoice) reason = 'unknown_id';
    else if (invoice.token !== p.token) reason = 'wrong_token';

    if (reason !== null || !invoice) {
      unmatched.push({
        reason: reason ?? 'unknown_id',
        tx: p.tx,
        token: p.token,
        from: p.from,
        amount: p.amount.toString(),
        muxedId: p.muxedId === null ? null : p.muxedId.toString(),
      });
      continue;
    }
    const list = paidTo.get(invoice.id) ?? [];
    list.push(p);
    paidTo.set(invoice.id, list);
  }

  const rows = invoices
    .slice()
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
    .map((inv): InvoiceRow => {
      const ps = paidTo.get(inv.id) ?? [];
      const rs = refunds.filter((r) => r.invoiceId === inv.id && r.token === inv.token);
      const paid = ps.reduce((s, p) => s + p.amount, 0n);
      const refunded = rs.reduce((s, r) => s + r.amount, 0n);
      const net = paid - refunded;

      let status: InvoiceStatus;
      let toRefund = 0n;
      let missing = 0n;
      if (inv.cancelled) {
        toRefund = net > 0n ? net : 0n;
        status = toRefund > 0n ? 'cancelled_paid' : 'cancelled';
      } else if (paid === 0n) {
        status = 'open';
        missing = inv.amount;
      } else if (net < inv.amount) {
        status = 'partial';
        missing = inv.amount - net;
      } else if (net === inv.amount) {
        status = 'paid';
      } else {
        status = 'overpaid';
        toRefund = net - inv.amount;
      }

      return {
        id: inv.id.toString(),
        status,
        token: inv.token,
        amount: inv.amount.toString(),
        paid: paid.toString(),
        refunded: refunded.toString(),
        toRefund: toRefund.toString(),
        missing: missing.toString(),
        payments: ps.map((p) => p.tx),
        refunds: rs.map((r) => r.tx),
      };
    });

  const withdrawals = refunds
    .filter((r) => r.invoiceId === null)
    .map((r) => ({ tx: r.tx, token: r.token, to: r.to, amount: r.amount.toString() }));

  return { invoices: rows, unmatched, withdrawals };
}
