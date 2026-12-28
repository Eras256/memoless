// What to tell the customer once everything is checked. The page of one invoice and
// the list of several both use this, so they can't give two answers for the same link.
import type { Invoice } from './address.ts';
import type { Check } from './check.ts';
import type { WebsiteCheck } from './website.ts';

export type Answer =
  | 'stop' // don't pay
  | 'ask' // nothing is wrong with the invoice, but it is a first payment: check who it is
  | 'ok'; // it matches, and the account is one paid before

/** The website to ask on a first payment: the one written on the invoice, if there is one. */
export const websiteToAsk = (invoice: Invoice, check: Check): string | undefined =>
  check.verdict === 'new_account' && invoice.payee.startsWith('G') ? invoice.website : undefined;

/** A yes from the website is never enough for `ok`: whoever forges an invoice can name a website of their own. */
export function answerOf(check: Check, website: WebsiteCheck | null): Answer {
  if (check.verdict === 'changed' || check.verdict === 'other_account' || website?.answer === 'not_listed') return 'stop';
  return check.verdict === 'ok' ? 'ok' : 'ask';
}
