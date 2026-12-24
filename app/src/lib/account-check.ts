// Someone got a bare account by email, with no invoice link. What we can say about it
// before they pay: is it a whole Stellar account, and did this device pay it before?
import { StrKey } from "@stellar/stellar-sdk";
import type { KnownPayee } from "@memoless/check.ts";

/** The account inside what a person pasted, or a message they can act on. */
export function readAccount(text: string): string {
  // Emails and PDFs break a long account with spaces, line breaks and invisible characters.
  const t = text.replace(/[\s\u200b-\u200d\u2060\ufeff]/g, "").toUpperCase();
  if (StrKey.isValidEd25519PublicKey(t)) return t;
  if (/^S[A-Z2-7]{55}$/.test(t)) throw new Error("That looks like a secret key. Never paste it anywhere. An account starts with G.");
  if (/^[CW][A-Z2-7]{20,}$/.test(t)) throw new Error("That's a contract's address, maybe an invoice's, not an account. Ask the business for the invoice link and open it above.");
  if (/^G[A-Z2-7]+$/.test(t)) throw new Error("That account is incomplete or has a wrong letter. Copy it again, all 56 characters.");
  throw new Error("That isn't a Stellar account. It starts with G and has 56 characters.");
}

/** The businesses this device paid at that same account. */
export const paidBefore = (account: string, known: KnownPayee[]) => [...new Set(known.filter((k) => k.payee === account).map((k) => k.name))];
