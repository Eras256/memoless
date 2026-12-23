// What the customer's side checks before paying. Pure, so it is unit-tested.
import { invoiceContract, type Invoice } from './address.ts';

/** A business the customer has paid before, kept on the customer's own device. */
export interface KnownPayee {
  name: string;
  payee: string;
}

export type Verdict =
  | 'changed' // the terms don't give this address: something was edited. Don't pay
  | 'other_account' // same business name, but the money would go to another account
  | 'new_account' // the address is right, but this account was never paid before
  | 'ok'; // the address is right and the account is one paid before

export interface Check {
  verdict: Verdict;
  /** The address these terms really give. */
  expected: string;
  /** For `other_account`: the account paid before. */
  before?: string;
}

const same = (a: string, b: string) => fold(a) === fold(b);
const fold = (s: string) => s.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase();

/**
 * An address that matches proves the terms weren't edited after it was made. It
 * does not prove who made the invoice: that is why the account is compared with
 * the ones this customer already paid.
 */
export function checkInvoice(
  invoice: Invoice, address: string, known: KnownPayee[], factory: string, networkPassphrase: string,
): Check {
  const expected = invoiceContract(invoice, factory, networkPassphrase);
  if (expected !== address) return { verdict: 'changed', expected };
  const paid = known.filter((k) => same(k.name, invoice.from));
  if (paid.some((k) => k.payee === invoice.payee)) return { verdict: 'ok', expected };
  const before = paid.at(-1);
  if (before) return { verdict: 'other_account', expected, before: before.payee };
  return { verdict: 'new_account', expected };
}
