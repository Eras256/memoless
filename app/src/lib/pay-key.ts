// The key that pays from an account of /account. It is made in this browser and stays in it. The wallet
// owns the account and sends each payment, so it only signs ordinary transactions: when we asked Varial to
// sign for an account that is a contract, it said no.
// Whoever steals the key can pay invoices of the businesses the owner approved, and nothing else.
import { Keypair, StrKey } from "@stellar/stellar-sdk";

const STORE = "memoless.pay-keys.v1";

// Also in memory, for browsers that won't store anything.
let keys: Record<string, string> = {};

/** One for each wallet in each account: two people can share a browser. */
const nameOf = (account: string, wallet: string) => `${account}:${wallet}`;

/** null when this browser has none for that wallet in that account. */
export function payKeyOf(account: string, wallet: string): Keypair | null {
  try {
    keys = { ...keys, ...(JSON.parse(window.localStorage.getItem(STORE) ?? "{}") as Record<string, string>) };
    const secret = keys[nameOf(account, wallet)];
    return secret ? Keypair.fromSecret(secret) : null;
  } catch {
    return null;
  }
}

export function makePayKey(account: string, wallet: string): Keypair {
  const old = payKeyOf(account, wallet);
  if (old) return old;
  const kp = Keypair.random();
  keys[nameOf(account, wallet)] = kp.secret();
  try {
    window.localStorage.setItem(STORE, JSON.stringify(keys));
  } catch {
    // Private mode: it lives until the page closes, and then the owner lets another key pay.
  }
  return kp;
}

/** What a link someone sent carries: their account (#a=C…) and, when they ask its owner to let them pay, their key (&k=G…). */
export function accountFromHash(hash: string): { address: string; key: string | null } | null {
  const said = new URLSearchParams(hash.slice(1));
  const [address, key] = [said.get("a") ?? "", said.get("k") ?? ""];
  return StrKey.isValidContract(address) ? { address, key: StrKey.isValidEd25519PublicKey(key) ? key : null } : null;
}
