// What goes in the receipt and in the Excel list, from what the network says.
// Pure, so it is tested without a browser or the network (papers.test.ts).
import type { Invoice } from "@memoless/address.ts";
import type { Payment } from "@memoless/chain.ts";
import type { InvoiceStatus } from "@memoless/status.ts";
import { EARLY_REFUND_LIMIT, REFUND_LIMIT, dueDay, refundState, sumParts, units, type RefundState } from "./pay-state.ts";
import type { Cell, Column } from "./xlsx.ts";

export const STATE_WORD: Record<InvoiceStatus["state"], string> = {
  open: "Not paid yet",
  partial: "Partly paid",
  paid: "Paid",
  overpaid: "Paid, and more",
};

/** A payment the business sent back for this invoice. */
export interface RefundSeen {
  tx: string;
  at: string;
  to: string;
  amount: bigint;
}

/** Still being looked for, no answer from the network, or what it lists. */
export type RefundCheck = "loading" | "failed" | RefundSeen[];

export const sumRefunds = (list: RefundSeen[]) => list.reduce((sum, r) => sum + r.amount, 0n);

/** What the refunds did to the invoice. "none" also when we don't know: whoever shows it has to say so. */
export function refundOf(status: InvoiceStatus, refund?: RefundCheck): RefundState {
  return Array.isArray(refund) ? refundState(BigInt(status.amount), BigInt(status.received), sumRefunds(refund)) : "none";
}

const REFUND_WORD: Partial<Record<RefundState, string>> = { all: "Refunded", part: "Partly refunded" };

/** The invoice's state in words, with the refund first: the contract keeps saying "paid" after one. */
export function stateWord(status: InvoiceStatus, refund?: RefundCheck): string {
  return REFUND_WORD[refundOf(status, refund)] ?? STATE_WORD[status.state];
}

/** The same, for the business: paid money waits on the invoice until it is collected. */
export function businessWord(status: InvoiceStatus, refund?: RefundCheck): string {
  if (refund === "loading") return "Checking for refunds...";
  if (refund === "failed") return `${STATE_WORD[status.state]}. Couldn't check for refunds`;
  const word = stateWord(status, refund);
  if (word !== STATE_WORD[status.state]) return BigInt(status.toCollect) > 0n ? `${word}: more to collect` : word;
  if (BigInt(status.toCollect) > 0n) return `${word}: collect it`;
  return status.state === "paid" ? "Paid and collected" : word;
}

/** Payments listed on one page. Anyone can send tiny amounts, so the list has a limit. */
const MAX_LISTED = 12;

export interface Receipt {
  title: string;
  /** What the biggest letters say: the amount received or, after a refund, "Refunded" with its amount. */
  headline: string;
  received: string;
  summary: string;
  rows: { label: string; value: string; mono?: boolean }[];
  payments: { text: string; tx: string }[];
  /** Said instead of the payments, or after them when there are too many. */
  note: string | null;
  /** What the business sent back, and what we can't say about it. */
  refunds: { text: string; tx: string }[];
  refundNote: string | null;
  madeAt: string;
}

/** "Dec 24, 2026, 16:05 UTC": the same moment for everyone who reads it. */
export function utc(at: Date): string {
  const day = at.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric", timeZone: "UTC" });
  return `${day}, ${at.toISOString().slice(11, 16)} UTC`;
}

/**
 * Only for an invoice that received something. `history` is null when the network no longer lists its
 * payments. `refund` is left out when nothing was collected yet, so nothing could go back.
 * `business` is the account behind an invoice paid through its early-payment contract.
 */
export function receiptOf(invoice: Invoice, status: InvoiceStatus, code: string, history: Payment[] | null, now: Date, refund?: RefundCheck, business?: string): Receipt {
  const received = BigInt(status.received);
  if (received <= 0n) throw new Error("Nothing was paid on this invoice yet, so there is no receipt.");
  const amount = (v: string | bigint) => `${units(BigInt(v))} ${code}`;
  const part = (p: Payment) =>
    invoice.parts.length === 2 && p.muxedId === 1n ? " · deposit" : invoice.parts.length === 2 && p.muxedId === 2n ? " · balance" : "";
  const listed = history?.slice(0, MAX_LISTED) ?? [];
  // Money sent to an account that never paid is not a refund, whatever its memo says.
  const back = Array.isArray(refund) ? refund.filter((r) => !history || history.some((p) => p.from === r.to)) : [];
  const refunded = sumRefunds(back);
  const state = refundOf(status, back);
  const extra = BigInt(status.extra);
  const summary = () => {
    if (refund === "loading") return "Checking whether any of it was refunded...";
    if (state === "all") return "The business sent back everything this invoice received.";
    if (state === "part") return `This invoice received ${amount(received)}, and the business sent back ${amount(refunded)}.`;
    if (state === "extra") return `Paid in full. ${amount(extra)} more than the invoice arrived, and the business sent back ${refunded === extra ? "all of that" : amount(refunded)}.`;
    if (status.state === "partial") return `Partly paid. ${amount(status.missing)} of ${amount(sumParts(invoice.parts))} still missing.`;
    if (status.state === "overpaid") return `Paid in full, and ${amount(extra)} more than the invoice.`;
    return "Paid in full.";
  };
  return {
    title: "Payment receipt",
    headline:
      state === "all"
        ? `Refunded: ${amount(refunded)}`
        : state === "part"
          ? `Partly refunded: ${units(refunded)} of ${amount(received)}`
          : amount(received),
    received: amount(received),
    summary: summary(),
    rows: [
      { label: "Invoice", value: invoice.number },
      { label: "From", value: invoice.from },
      ...(invoice.website ? [{ label: "Website on the invoice", value: invoice.website }] : []),
      { label: "To", value: invoice.to },
      { label: "For", value: invoice.concept },
      { label: "Invoice total", value: amount(sumParts(invoice.parts)) },
      { label: "Due", value: dueDay(invoice.due) },
      ...(business
        ? [
            { label: "Business's account", value: business, mono: true },
            { label: "Contract that shares it out", value: invoice.payee, mono: true },
          ]
        : [{ label: "Account on the invoice", value: invoice.payee, mono: true }]),
      { label: "Invoice address", value: status.contractId, mono: true },
    ],
    payments: listed.map((p) => ({ text: `${utc(new Date(p.at))} · ${amount(p.amount)}${part(p)}`, tx: p.tx })),
    note:
      history === null
        ? "The payments aren't listed one by one: the network we read keeps about 7 days of them, or it took too long to answer. The total comes from the invoice's own balance."
        : history.length > listed.length
          ? `And ${history.length - listed.length} more. The total above includes them.`
          : null,
    refunds: back.slice(0, MAX_LISTED).map((r) => ({ text: `${utc(new Date(r.at))} · ${amount(r.amount)} · sent back`, tx: r.tx })),
    refundNote: business
      ? EARLY_REFUND_LIMIT
      : refund === undefined || refund === "loading"
        ? null
        : refund === "failed"
          ? "We couldn't check whether any of it was refunded. Try again before you rely on this receipt."
          : state === "none"
            ? `${REFUND_LIMIT} One sent without the business's dashboard doesn't show here.`
            : history === null
              ? "The network no longer lists who paid, so we can't tell whether this went to the same account."
              : null,
    madeAt: utc(now),
  };
}

export const LIST_COLUMNS: Column[] = [
  { title: "Invoice", width: 14 },
  { title: "Customer", width: 24 },
  { title: "For", width: 30 },
  { title: "Status", width: 16 },
  { title: "Currency", width: 10 },
  { title: "Amount", width: 12 },
  { title: "Received", width: 12 },
  { title: "Still missing", width: 14 },
  { title: "Ready to collect", width: 16 },
  { title: "Due", width: 12 },
  { title: "Account on the invoice", width: 60 },
  { title: "Invoice address", width: 60 },
  { title: "Link", width: 40 },
  { title: "Refunded (last 7 days)", width: 22 },
  { title: "Refund transactions", width: 66 },
];

/** A number Excel can add up, or the text itself when a number would lose digits. */
export function amountCell(v: string | bigint): Cell {
  const text = units(BigInt(v));
  return String(Number(text)) === text ? Number(text) : text;
}

/** One row per invoice. When the network couldn't be read, it says so and leaves the amounts empty. */
export function listRow(invoice: Invoice, address: string, code: string, status: InvoiceStatus | null, link: string, refund?: RefundCheck): Cell[] {
  const read = (v: string | undefined) => (v === undefined ? null : amountCell(v));
  return [
    invoice.number,
    invoice.to,
    invoice.concept,
    status ? stateWord(status, refund) : "Couldn't check",
    code,
    amountCell(sumParts(invoice.parts)),
    read(status?.received),
    read(status?.missing),
    read(status?.toCollect),
    new Date(invoice.due * 1000),
    invoice.payee,
    address,
    link,
    Array.isArray(refund) ? (refund.length > 0 ? amountCell(sumRefunds(refund)) : null) : refund ? "Couldn't check" : null,
    Array.isArray(refund) && refund.length > 0 ? refund.map((r) => r.tx).join(" ") : null,
  ];
}

/** How much arrived, 0 to 100. It only reaches 100 when nothing is missing, and never shows 0 when something arrived. */
export function paidPercent(received: bigint, amount: bigint): number {
  if (received <= 0n) return 0;
  if (received >= amount) return 100;
  return Math.min(99, Math.max(1, Number((received * 100n) / amount)));
}

export interface CurrencyTotal {
  code: string;
  billed: bigint;
  received: bigint;
  missing: bigint;
  /** Only when something went back. */
  refunded?: bigint;
}

/**
 * The totals above the list, one per currency: XLM and USDC are never added up.
 * An invoice the network couldn't answer for is left out of all three, and counted in `unread`.
 */
export function totals(list: { code: string; status: InvoiceStatus | null; refund?: RefundCheck }[]): { currencies: CurrencyTotal[]; unread: number } {
  const byCode = new Map<string, CurrencyTotal>();
  let unread = 0;
  for (const { code, status, refund } of list) {
    if (!status) {
      unread += 1;
      continue;
    }
    const t = byCode.get(code) ?? { code, billed: 0n, received: 0n, missing: 0n };
    t.billed += BigInt(status.amount);
    t.received += BigInt(status.received);
    t.missing += BigInt(status.missing);
    const back = Array.isArray(refund) ? sumRefunds(refund) : 0n;
    if (back > 0n) t.refunded = (t.refunded ?? 0n) + back;
    byCode.set(code, t);
  }
  return { currencies: [...byCode.values()].sort((a, b) => a.code.localeCompare(b.code)), unread };
}
