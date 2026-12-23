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
  /** For `other_account`: the account paid before, and the name it was paid under. */
  before?: string;
  beforeName?: string;
}

// Characters that look the same on screen: Cyrillic and Greek letters, and 0/o, 1/i/l.
const LOOKALIKES: Record<string, string> = {
  а: 'a', в: 'b', е: 'e', к: 'k', м: 'm', н: 'h', о: 'o', р: 'p', с: 'c', т: 't', у: 'y', х: 'x', ѕ: 's', і: 'l', ј: 'j', ԁ: 'd', һ: 'h', ӏ: 'l',
  α: 'a', β: 'b', ε: 'e', ζ: 'z', η: 'h', ι: 'l', κ: 'k', μ: 'm', ν: 'n', ο: 'o', ρ: 'p', τ: 't', υ: 'y', χ: 'x',
  '0': 'o', '1': 'l', i: 'l', ı: 'l',
};

// Two names a person could take for the same one. Accents, capitals, spaces,
// punctuation and invisible characters don't count. It catches the usual tricks,
// not every one: a name it misses still gets `new_account`, never `ok`.
const same = (a: string, b: string) => fold(a) === fold(b);
function fold(s: string): string {
  const plain = s.normalize('NFKD').toLowerCase().replace(/[\u0300-\u036f]/g, '');
  const letters = [...plain].filter((c) => /[\p{L}\p{M}\p{N}]/u.test(c) && !/\p{Default_Ignorable_Code_Point}/u.test(c));
  // A name with no letters at all (only symbols) is compared as it is.
  return letters.map((c) => LOOKALIKES[c] ?? c).join('') || s.trim();
}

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
  if (before) return { verdict: 'other_account', expected, before: before.payee, beforeName: before.name };
  return { verdict: 'new_account', expected };
}
