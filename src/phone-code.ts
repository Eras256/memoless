// Twenty digits that stand for one invoice, to read over the phone. They come from
// its address, so another invoice, a perfect forgery included, has other digits.
import { hash } from '@stellar/stellar-sdk';

const DIGITS = 20;

/** The code of the invoice at this address: "48213 90341 17756 20339". Not a secret: knowing it doesn't help to forge one. */
export function phoneCode(address: string): string {
  const bytes = hash(new TextEncoder().encode(`memoless-phone-code-1${address}`)).slice(0, 16);
  const number = bytes.reduce((n, byte) => (n << 8n) | BigInt(byte), 0n) % 10n ** BigInt(DIGITS);
  return number.toString().padStart(DIGITS, '0').replace(/\d{5}(?=\d)/g, '$& ');
}

/** What the customer typed, against the invoice they have open. Spaces and dashes don't count. */
export function checkPhoneCode(typed: string, address: string): 'short' | 'match' | 'other' {
  const digits = typed.replace(/\D/g, '');
  if (digits.length < DIGITS) return 'short';
  return digits === phoneCode(address).replaceAll(' ', '') ? 'match' : 'other';
}
