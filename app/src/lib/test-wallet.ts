// A wallet for trying every page with nothing installed. Testnet only: it signs with
// the testnet passphrase, so its signatures are worth nothing anywhere else. Its keys
// are made in this browser, one to get paid and one to pay, and kept in localStorage
// so they survive from one page to the next. They hold practice money.
import { Account, Asset, Keypair, Operation, TransactionBuilder, type xdr } from "@stellar/stellar-sdk";
import { NETWORK_PASSPHRASE, submitSigned } from "@/lib/stellar";
import { TOKENS, readAccount, type NetAccount, type Token } from "@/lib/tokens";
import { units } from "@/lib/pay-state";

/** `customer` also owns the account on /account, and `payer` is someone who only pays from it. */
export type Role = "business" | "customer" | "funder" | "payer";
const ROLES: Role[] = ["business", "customer", "funder", "payer"];

const STORE = "memoless.test-wallet.v1";
const USDC = TOKENS.find((t) => t.code === "USDC")!;
/** Left in the account for its reserve and fees. Friendbot gives 10,000. */
const KEEP_XLM = 50_000_000n;

// Also in memory, for browsers that won't store anything.
const keys: Partial<Record<Role, string>> = {};

function stored(role: Role): Keypair | null {
  try {
    const all = JSON.parse(window.localStorage.getItem(STORE) ?? "{}") as Partial<Record<Role, string>>;
    // All of them, so writing one never drops the others.
    for (const r of ROLES) if (typeof all[r] === "string") keys[r] = all[r];
  } catch {
    // Unreadable storage: what is in memory still counts.
  }
  try {
    return keys[role] ? Keypair.fromSecret(keys[role]) : null;
  } catch {
    return null;
  }
}

function keyOf(role: Role): Keypair {
  const old = stored(role);
  if (old) return old;
  const kp = Keypair.random();
  keys[role] = kp.secret();
  try {
    window.localStorage.setItem(STORE, JSON.stringify(keys));
  } catch {
    // Private mode: it lives until the page closes.
  }
  return kp;
}

/** Which of the test wallets has this account, or null when it belongs to a real wallet. */
export const testRole = (address: string): Role | null => ROLES.find((role) => stored(role)?.publicKey() === address) ?? null;

/** The test key for this account, or null when the account belongs to a real wallet. */
export function testKeyFor(address: string): Keypair | null {
  const role = testRole(address);
  return role && stored(role);
}

/** The address of the test wallet for this role, only if this browser already made one. */
export const madeBefore = (role: Role): string | null => stored(role)?.publicKey() ?? null;

/** fetch, with an answer a person can use when the network can't be reached. */
async function get(url: string): Promise<Response> {
  try {
    return await fetch(url);
  } catch {
    throw new Error("We couldn't reach the test network. Check your connection and try again.");
  }
}

async function read(address: string): Promise<NetAccount | null> {
  try {
    return await readAccount(address);
  } catch {
    throw new Error("The test network didn't answer. Try again in a minute.");
  }
}

const stroops = (v: string) => BigInt(v.replace(".", ""));
const isUsdc = (b: NetAccount["balances"][number]) => b.asset_code === "USDC" && b.asset_issuer === USDC.asset.getIssuer();

async function send(kp: Keypair, sequence: string, operations: xdr.Operation[]) {
  const builder = new TransactionBuilder(new Account(kp.publicKey(), sequence), {
    fee: "100000",
    networkPassphrase: NETWORK_PASSPHRASE,
  });
  for (const op of operations) builder.addOperation(op);
  const tx = builder.setTimeout(60).build();
  tx.sign(kp);
  await submitSigned(tx.toXDR());
}

/** The test account for this role: made, funded by Friendbot and ready for USDC. */
export async function testAccount(role: Role): Promise<string> {
  const kp = keyOf(role);
  const address = kp.publicKey();
  let account = await read(address);
  if (!account) {
    const r = await get(`https://friendbot.stellar.org/?addr=${encodeURIComponent(address)}`);
    if (!r.ok) throw new Error("Friendbot didn't send the test money. Try again in a minute.");
    // The money is on the ledger, but the node can take a moment to show it.
    for (let i = 0; i < 6 && !account; i++) {
      if (i > 0) await new Promise((r) => setTimeout(r, 1000));
      account = await read(address);
    }
    if (!account) throw new Error("The test account isn't ready yet. Try again in a few seconds.");
  }
  if (!account.balances.some(isUsdc)) {
    await send(kp, account.sequence, [Operation.changeTrust({ asset: USDC.asset })]);
  }
  return address;
}

/** A test account holding at least this much of the token. USDC is bought with test XLM. */
export async function testWalletWith(role: Role, token: Token, amount: bigint): Promise<string> {
  const address = await testAccount(role);
  const account = await read(address);
  if (!account) throw new Error("The test account isn't ready yet. Try again in a few seconds.");
  const xlm = stroops(account.balances.find((b) => b.asset_type === "native")?.balance ?? "0.0000000") - KEEP_XLM;
  if (token.asset.isNative()) {
    if (xlm < amount) throw new Error(`The test wallet has ${units(xlm > 0n ? xlm : 0n)} XLM to spend. Try a smaller invoice.`);
    return address;
  }
  const missing = amount - stroops(account.balances.find(isUsdc)?.balance ?? "0.0000000");
  if (missing <= 0n) return address;
  try {
    await send(keyOf(role), account.sequence, [
      Operation.pathPaymentStrictReceive({
        sendAsset: Asset.native(),
        sendMax: units(xlm > 0n ? xlm : 1n),
        destination: address,
        destAsset: USDC.asset,
        destAmount: units(missing),
      }),
    ]);
  } catch {
    throw new Error("The test wallet couldn't buy that much test USDC. Try a smaller invoice, or one in XLM.");
  }
  return address;
}
