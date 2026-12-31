// What this browser remembers, in localStorage only: the invoices made here (for
// the dashboard) and the accounts this person has paid (for the check on /pay).
// Nothing here leaves the device.
import type { Invoice } from "@memoless/address.ts";
import type { KnownPayee } from "@memoless/check.ts";
import { encodeLink } from "@memoless/link.ts";

const INVOICES = "memoless.invoices.v1";
const PAID = "memoless.paid.v1";
const APPROVED = "memoless.approved.v1";

export interface SavedInvoice {
  invoice: Invoice;
  /** The invoice contract's C… address. */
  address: string;
  /** The payment link, as it was shared. */
  link: string;
  savedAt: string;
}

/** A page of this same site for one invoice. It goes after the #, which browsers don't send to the server. */
function invoicePage(page: "pay" | "receipt" | "early", invoice: Invoice, address: string): string {
  // GitHub Pages serves the app under a prefix (NEXT_PUBLIC_BASE_PATH); empty locally.
  const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
  return `${window.location.origin}${base}/${page}/#i=${encodeLink({ invoice, address })}`;
}

/** The link the customer opens to check the invoice and pay it. */
export const payLink = (invoice: Invoice, address: string) => invoicePage("pay", invoice, address);

/** What the invoice received, for anyone who has the link. */
export const receiptLink = (invoice: Invoice, address: string) => invoicePage("receipt", invoice, address);

/** For the one person who can pay the business early. Same code: what they pay is read from the contract. */
export const earlyLink = (invoice: Invoice, address: string) => invoicePage("early", invoice, address);

/** An account of /account, for the person who pays from it. With `key`, for its owner to let that key pay. */
export const accountLink = (account: string, key?: string) =>
  `${window.location.origin}${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/account/#a=${account}${key ? `&k=${key}` : ""}`;

/** The dashboard with this invoice open. */
export const dashboardLink = (address: string) => `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/dashboard/#a=${address}`;

function read<T>(key: string): T[] {
  try {
    const v: unknown = JSON.parse(window.localStorage.getItem(key) ?? "[]");
    return Array.isArray(v) ? (v as T[]) : [];
  } catch {
    return [];
  }
}

function write<T>(key: string, list: T[]) {
  window.localStorage.setItem(key, JSON.stringify(list));
}

export function savedInvoices(): SavedInvoice[] {
  return read<SavedInvoice>(INVOICES);
}

/** Keeps an invoice on this device. Returns false if the browser wouldn't store it. */
export function saveInvoice(entry: SavedInvoice): boolean {
  try {
    write(INVOICES, [entry, ...savedInvoices().filter((s) => s.address !== entry.address)]);
    return true;
  } catch {
    return false;
  }
}

export function knownPayees(): KnownPayee[] {
  return read<KnownPayee>(PAID);
}

/** After a confirmed payment: this business, at this account. */
export function rememberPayee(entry: KnownPayee) {
  try {
    const list = knownPayees().filter((k) => !(k.name === entry.name && k.payee === entry.payee));
    write(PAID, [...list, entry]);
  } catch {
    // Private mode or full storage: the next check just won't know this account.
  }
}

/** A business approved in an account of /account. The network keeps only its Stellar account: the name lives here. */
export interface ApprovedBusiness extends KnownPayee {
  account: string;
}

export const approvedBusinesses = (account: string): ApprovedBusiness[] => read<ApprovedBusiness>(APPROVED).filter((b) => b.account === account);

/** Keeps the name of a business the owner just approved, or forgets it when `name` is null. */
export function nameApproved(account: string, payee: string, name: string | null) {
  try {
    const list = read<ApprovedBusiness>(APPROVED).filter((b) => !(b.account === account && b.payee === payee));
    write(APPROVED, name === null ? list : [...list, { account, payee, name }]);
  } catch {
    // Nowhere to keep it: the account still knows the business, this page just won't list it.
  }
}
