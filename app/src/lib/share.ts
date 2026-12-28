// The message that goes with an invoice or receipt link, and how to send it. Pure, so it is tested
// without a browser (papers.test.ts).
import type { Invoice } from "@memoless/address.ts";
import { dueDay, sumParts, units } from "./pay-state.ts";

export function shareTitle(invoice: Invoice): string {
  return `Invoice ${invoice.number} from ${invoice.from}`;
}

/** What the customer reads above the link. It never writes the account: that is the part a thief edits. */
export function shareText(invoice: Invoice, code: string): string {
  return (
    `${shareTitle(invoice)}: ${units(sumParts(invoice.parts))} ${code}, due ${dueDay(invoice.due)}. ` +
    "Open this link to check it and pay it. Don't pay an account that comes in a message. " +
    "Practice money (Stellar testnet)."
  );
}

/** `received` already has its currency: "100 XLM". `refund` is the receipt's headline when money went back. */
export function receiptText(invoice: Invoice, received: string, refund: string | null = null): string {
  return (
    `Receipt for invoice ${invoice.number} from ${invoice.from}: ${received} received. ` +
    (refund ? `${refund}. ` : "") +
    "The link reads it from the network again. Practice money (Stellar testnet)."
  );
}

/** For the one person who can pay early. The amounts aren't here: their page reads them from the contract. */
export function earlyText(invoice: Invoice): string {
  return (
    `${shareTitle(invoice)}, due ${dueDay(invoice.due)}: you can pay me early for it. ` +
    "This page shows what you pay now and what you get first when my customer pays. If they never pay, you lose it. " +
    "Practice money (Stellar testnet)."
  );
}

/** What the customer sends the business after paying. `what` is "the deposit of " or "". */
export function paidText(invoice: Invoice, what: string, amount: string): string {
  return (
    `I paid ${what}invoice ${invoice.number} from ${invoice.from}: ${amount}. ` +
    "This link reads it from the network. To collect it, open your Memoless dashboard. " +
    "Practice money (Stellar testnet)."
  );
}

export function whatsappUrl(text: string, link: string): string {
  return `https://wa.me/?text=${encodeURIComponent(`${text}\n\n${link}`)}`;
}

/** Mail apps cut long mailto links (Windows at about 2,000 characters), and a cut invoice link doesn't open. */
const MAILTO_MAX = 1_900;

/** A new email with the invoice in it, or null when the link is too long for one. */
export function mailUrl(subject: string, text: string, link: string): string | null {
  const url = `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(`${text}\r\n\r\n${link}`)}`;
  return url.length <= MAILTO_MAX ? url : null;
}

/** "invoice-0042-receipt.pdf", whatever the business typed as its number. */
export function fileName(number: string, end: string): string {
  const safe = number.normalize("NFKD").replace(/[^A-Za-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "");
  return `invoice-${safe || "file"}-${end}`;
}
