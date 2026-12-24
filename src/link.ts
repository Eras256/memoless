// An invoice inside a link. It travels after the #, which browsers don't send
// to the server. Whoever has the link can read the invoice.
import { StrKey } from '@stellar/stellar-sdk';
import { total, type Invoice } from './address.ts';
import { websiteHost } from './website.ts';

const I128_MAX = 2n ** 127n - 1n;
/** End of the year 9999, the last date a date field can hold. */
const DUE_MAX = 253_402_300_799;
// Control and invisible characters, and the ones that reverse the reading order:
// with them, the text on screen isn't the text in the invoice.
const HIDDEN = /[\u0000-\u001f\u007f-\u009f\u200b\u2028-\u202e\u2060-\u2069\ufeff]/g;

/** Text for an invoice, without the characters a link is refused for. */
export const cleanText = (s: string) => s.replace(HIDDEN, '').trim();

export interface InvoiceLink {
  invoice: Invoice;
  /** The address written in the link: what the customer was asked to pay. */
  address: string;
}

export function encodeLink(link: InvoiceLink): string {
  const bytes = new TextEncoder().encode(JSON.stringify(link));
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** A website already written the one way we write it, so what is shown is what is asked. */
function isHost(v: unknown): v is string {
  try {
    return typeof v === 'string' && v.length <= 253 && websiteHost(v) === v;
  } catch {
    return false;
  }
}

/** Reads a link made by anyone, so it checks every field. Throws with a message a person can read. */
export function decodeLink(text: string): InvoiceLink {
  let raw: unknown;
  try {
    const bin = atob(text.trim().replace(/-/g, '+').replace(/_/g, '/'));
    raw = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(bin, (c) => c.charCodeAt(0))));
  } catch {
    throw new Error('This link is cut or damaged. Ask for it again.');
  }
  const link = raw as Partial<InvoiceLink> | null;
  const i = link?.invoice as Partial<Invoice> | undefined;
  const text_ = (v: unknown, max: number): v is string => typeof v === 'string' && v.length <= max;
  const shown = (v: unknown, max: number): v is string => text_(v, max) && v !== '' && cleanText(v) === v.trim();
  const ok =
    i !== undefined && i !== null &&
    typeof link?.address === 'string' && StrKey.isValidContract(link.address) &&
    shown(i.number, 40) && shown(i.from, 80) && shown(i.to, 80) && shown(i.concept, 400) && text_(i.secret, 128) &&
    typeof i.token === 'string' && StrKey.isValidContract(i.token) &&
    typeof i.payee === 'string' && (StrKey.isValidEd25519PublicKey(i.payee) || StrKey.isValidContract(i.payee)) &&
    (i.website === undefined || isHost(i.website)) &&
    typeof i.due === 'number' && Number.isSafeInteger(i.due) && i.due >= 0 && i.due <= DUE_MAX &&
    Array.isArray(i.parts) && i.parts.length >= 1 && i.parts.length <= 12 &&
    i.parts.every((p) => typeof p === 'string' && /^[1-9]\d{0,38}$/.test(p));
  if (!ok) throw new Error('This link is not a complete invoice. Ask for it again.');
  const { number, from, to, concept, token, payee, due, parts, secret, website } = i as Invoice;
  const invoice: Invoice = { number, from, to, concept, token, payee, due, parts, secret };
  if (website !== undefined) invoice.website = website;
  if (total(invoice) > I128_MAX) throw new Error('This link is not a complete invoice. Ask for it again.');
  return { invoice, address: link!.address! };
}
