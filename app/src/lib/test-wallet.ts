// A wallet for trying every page with nothing installed. Testnet only: it signs with
// the testnet passphrase, so its signatures are worth nothing anywhere else. Two keys
// are made in this browser, one to get paid and one to pay, and kept in localStorage
// so they survive from one page to the next. They hold practice money.
import { Account, Asset, Keypair, Operation, TransactionBuilder, type xdr } from "@stellar/stellar-sdk";
import { NETWORK_PASSPHRASE, submitSigned } from "@/lib/stellar";
import { HORIZON, TOKENS, type Token } from "@/lib/tokens";
import { units } from "@/lib/pay-state";

export type Role = "business" | "customer";

const STORE = "memoless.test-wallet.v1";
const USDC = TOKENS.find((t) => t.code === "USDC")!;
/** Left in the account for its reserve and fees. Friendbot gives 10,000. */
const KEEP_XLM = 50_000_000n;

// Also in memory, for browsers that won't store anything.
const keys: Partial<Record<Role, string>> = {};

function stored(role: Role): Keypair | null {
  try {
    const all = JSON.parse(window.localStorage.getItem(STORE) ?? "{}") as Partial<Record<Role, string>>;
    if (typeof all[role] === "string") keys[role] = all[role];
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
  // Reads the other role first, so writing one never drops the other.
  stored(role === "business" ? "customer" : "business");
  keys[role] = kp.secret();
  try {
    window.localStorage.setItem(STORE, JSON.stringify(keys));
  } catch {
    // Private mode: it lives until the page closes.
  }
  return kp;
}

/** The test key for this account, or null when the account belongs to a real wallet. */
export function testKeyFor(address: string): Keypair | null {
  for (const role of ["business", "customer"] as const) {
    const kp = stored(role);
    if (kp?.publicKey() === address) return kp;
  }
  return null;
}

/** fetch, with an answer a person can use when the network can't be reached. */
async function get(url: string): Promise<Response> {
  try {
    return await fetch(url);
  } catch {
    throw new Error("We couldn't reach the test network. Check your connection and try again.");
  }
}

interface Balance {
  asset_type: string;
  asset_code?: string;
  asset_issuer?: string;
  balance: string;
}

async function read(address: string): Promise<{ sequence: string; balances: Balance[] } | null> {
  const r = await get(`${HORIZON}/accounts/${address}`);
  if (r.status === 404) return null;
  if (!r.ok) throw new Error("The test network didn't answer. Try again in a minute.");
  return (await r.json()) as { sequence: string; balances: Balance[] };
}

const stroops = (v: string) => BigInt(v.replace(".", ""));
const isUsdc = (b: Balance) => b.asset_code === "USDC" && b.asset_issuer === USDC.asset.getIssuer();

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
    account = await read(address);
    if (!account) throw new Error("The test account isn't ready yet. Try again in a few seconds.");
  }
  if (!account.balances.some(isUsdc)) {
    await send(kp, account.sequence, [Operation.changeTrust({ asset: USDC.asset })]);
  }
  return address;
}

/** The customer's test account, holding at least this much of the token. USDC is bought with test XLM. */
export async function testCustomerWith(token: Token, amount: bigint): Promise<string> {
  const address = await testAccount("customer");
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
    await send(keyOf("customer"), account.sequence, [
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
