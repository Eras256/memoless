// An invoice inside a link. It travels after the #, which browsers don't send
// to the server. Whoever has the link can read the invoice.
import { StrKey } from '@stellar/stellar-sdk';
import { total, type Invoice } from './address.ts';

const U64_MAX = 18_446_744_073_709_551_615n;
const I128_MAX = 2n ** 127n - 1n;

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
  const ok =
    i !== undefined && i !== null &&
    typeof link?.address === 'string' && StrKey.isValidContract(link.address) &&
    text_(i.number, 40) && text_(i.from, 80) && text_(i.to, 80) && text_(i.concept, 400) && text_(i.secret, 128) &&
    typeof i.token === 'string' && StrKey.isValidContract(i.token) &&
    typeof i.payee === 'string' && (StrKey.isValidEd25519PublicKey(i.payee) || StrKey.isValidContract(i.payee)) &&
    typeof i.due === 'number' && Number.isSafeInteger(i.due) && i.due >= 0 && BigInt(i.due) <= U64_MAX &&
    Array.isArray(i.parts) && i.parts.length >= 1 && i.parts.length <= 12 &&
    i.parts.every((p) => typeof p === 'string' && /^[1-9]\d{0,38}$/.test(p));
  if (!ok) throw new Error('This link is not a complete invoice. Ask for it again.');
  const { number, from, to, concept, token, payee, due, parts, secret } = i as Invoice;
  const invoice = { number, from, to, concept, token, payee, due, parts, secret };
  if (total(invoice) > I128_MAX) throw new Error('This link is not a complete invoice. Ask for it again.');
  return { invoice, address: link!.address! };
}
