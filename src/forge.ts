// Random edits of an invoice, the way a thief would make them. The tests and the
// home page use the same ones. Seeded, so a failure can be repeated.
import { StrKey } from '@stellar/stellar-sdk';
import type { Invoice } from './address.ts';

export type Rand = () => number;

/** mulberry32: small and repeatable. Not for secrets. */
export function seeded(seed: number): Rand {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

const LETTERS = [...'abcXYZ019 .,-"\\ñéо日🙂'];
const upTo = (r: Rand, n: number) => Math.floor(r() * n);
const bytes = (r: Rand, n: number) => Uint8Array.from({ length: n }, () => upTo(r, 256));

export const randomText = (r: Rand, max = 12) => Array.from({ length: 1 + upTo(r, max) }, () => LETTERS[upTo(r, LETTERS.length)]!).join('');
export const randomAccount = (r: Rand) => (r() < 0.8 ? StrKey.encodeEd25519PublicKey(bytes(r, 32)) : StrKey.encodeContract(bytes(r, 32)));
const randomAmount = (r: Rand) => String(1 + upTo(r, 2 ** 40));

export function randomInvoice(r: Rand): Invoice {
  const invoice: Invoice = {
    number: randomText(r), from: randomText(r), to: randomText(r), concept: randomText(r, 40),
    token: StrKey.encodeContract(bytes(r, 32)), payee: randomAccount(r), due: upTo(r, 4e9),
    parts: Array.from({ length: 1 + upTo(r, 12) }, () => randomAmount(r)), secret: randomText(r, 32),
  };
  if (r() < 0.5) invoice.website = `${upTo(r, 1e6)}.com`;
  return invoice;
}

/** One text with one letter changed, added or taken out. */
function editText(r: Rand, text: string): string {
  const letters = [...text];
  const at = upTo(r, letters.length + 1);
  const kind = letters.length > 1 ? upTo(r, 3) : 1;
  if (kind === 0) letters[Math.min(at, letters.length - 1)] = LETTERS[upTo(r, LETTERS.length)]!;
  if (kind === 1) letters.splice(at, 0, LETTERS[upTo(r, LETTERS.length)]!);
  if (kind === 2) letters.splice(Math.min(at, letters.length - 1), 1);
  return letters.join('');
}

const EDITS: ((r: Rand, i: Invoice) => Partial<Invoice>)[] = [
  (r) => ({ payee: randomAccount(r) }),
  (r) => ({ token: StrKey.encodeContract(bytes(r, 32)) }),
  (r, i) => ({ due: i.due + 1 + upTo(r, 1e6) }),
  (r, i) => ({ parts: i.parts.map((p, at) => (at === 0 ? String(BigInt(p) + 1n + BigInt(upTo(r, 1e9))) : p)) }),
  // The same total in other payments.
  (_, i) => ({ parts: i.parts.length > 1 ? [i.parts.reduce((s, p) => s + BigInt(p), 0n).toString()] : ['1', (BigInt(i.parts[0]!) - 1n).toString()] }),
  (r, i) => ({ number: editText(r, i.number) }),
  (r, i) => ({ from: editText(r, i.from) }),
  (r, i) => ({ to: editText(r, i.to) }),
  (r, i) => ({ concept: editText(r, i.concept) }),
  (r, i) => ({ secret: editText(r, i.secret) }),
  (r, i) => ({ website: `x${upTo(r, 1e6)}.${i.website ?? 'com'}` }),
];

/** The same invoice with one thing changed. Never returns it untouched. */
export function randomEdit(r: Rand, invoice: Invoice): Invoice {
  for (;;) {
    const edited = { ...invoice, ...EDITS[upTo(r, EDITS.length)]!(r, invoice) };
    if (JSON.stringify(edited) !== JSON.stringify(invoice)) return edited;
  }
}
