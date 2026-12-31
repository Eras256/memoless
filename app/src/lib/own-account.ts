// The customer's own account (contracts/guard), as /account uses it. The wallet that opens it is its owner:
// it approves each business once. The key that pays stays in the browser (pay-key.ts). Testnet only.
import { TransactionBuilder, hash, rpc, type Transaction, type xdr } from "@stellar/stellar-sdk";
import { TESTNET_FACTORY, contractAddress, invoiceContract, paymentAddress, type Invoice } from "@memoless/address.ts";
import {
  Refused, approvedAmong, makeGuard, payInvoice, readGuard, refusalIn, withoutAsking, type GuardState, type Payer, type Refusal,
} from "@memoless/guard.ts";
import { readStatus } from "@memoless/status.ts";
import { friendbot, sendSigned } from "@memoless/testnet.ts";
import { sendAs } from "@/lib/early";
import { EXAMPLE_STUDIO } from "@/lib/example";
import { makePayKey, payKeyOf } from "@/lib/pay-key";
import { units } from "@/lib/pay-state";
import { approvedBusinesses, type ApprovedBusiness } from "@/lib/saved";
import { NETWORK_PASSPHRASE, RPC_URL, buildPayment, submitSigned } from "@/lib/stellar";
import { testRole, testWalletWith } from "@/lib/test-wallet";
import { TOKENS, readAccount, type Token } from "@/lib/tokens";
import { FORGER } from "@/lib/toy";
import { signWithWallet } from "@/lib/wallet";

const server = new rpc.Server(RPC_URL);

/** The same for everyone. With the owner's address it gives the account's, so the same wallet finds its account in any browser. */
const SALT = hash(new TextEncoder().encode("memoless-account-1"));

/** The account this wallet opens, or already opened. Nobody else can open one at that address. */
export const accountFor = (owner: string) => contractAddress(owner, SALT, NETWORK_PASSPHRASE);

export interface OwnAccount extends GuardState {
  address: string;
  /** What it holds of each token, in the smallest unit. */
  money: Record<Token["code"], bigint>;
  /** The businesses approved from this browser that the network still has as approved. */
  approved: ApprovedBusiness[];
}

/** null when nobody opened an account there. Throws when the network can't be reached, or when what is there isn't one of ours. */
export async function readOwnAccount(address: string): Promise<OwnAccount | null> {
  const state = await readGuard(server, address);
  if (state === "missing") return null;
  if (state === "other" || state.factory !== TESTNET_FACTORY) throw new Error("That address isn't one of these accounts.");
  const named = approvedBusinesses(address);
  const [xlm, usdc, approved] = await Promise.all([
    balance(address, "XLM"),
    balance(address, "USDC"),
    approvedAmong(server, address, named.map((b) => b.payee)),
  ]);
  return { ...state, address, money: { XLM: xlm, USDC: usdc }, approved: named.filter((b) => approved.has(b.payee)) };
}

async function balance(address: string, code: Token["code"]): Promise<bigint> {
  const { asset } = TOKENS.find((t) => t.code === code)!;
  return BigInt((await server.getSACBalance(address, asset, NETWORK_PASSPHRASE)).balanceEntry?.amount ?? 0);
}

/** A wallet that nobody used on testnet has no account there to sign with. Friendbot opens one. */
export async function readyToSign(wallet: string): Promise<void> {
  if (!(await readAccount(wallet))) await friendbot(wallet);
}

/** Opens the account with this wallet as its owner, and this browser paying. Its address is known before it exists, so its test money comes at the same time. */
export async function openAccount(owner: string): Promise<string> {
  const account = accountFor(owner);
  const [hash] = await Promise.all([
    sendAs(owner, makeGuard(owner, makePayKey(account, owner).publicKey(), TESTNET_FACTORY, SALT), {}),
    // Without the money the account is open all the same, and the page can ask for it again.
    friendbot(account).catch(() => undefined),
  ]);
  return hash;
}

/** Whether this wallet pays from the account in this browser. */
export const paysHere = (account: OwnAccount, wallet: string) => payKeyOf(account.address, wallet)?.publicKey() === account.key;

/** One of the owner's changes: approve, remove, change who pays, or take money out. */
export const sendAsOwner = (owner: string, operation: xdr.Operation) => sendAs(owner, operation, {});

export const isApproved = async (account: string, business: string) => (await approvedAmong(server, account, [business])).has(business);

/** What the invoice's address received so far, from anyone. */
export const receivedBy = async (invoice: Invoice) => BigInt((await readStatus(server, invoice, TESTNET_FACTORY, NETWORK_PASSPHRASE)).received);

const payerOf = (account: string, wallet: string): Payer => ({
  guard: account,
  sign: (payload) => makePayKey(account, wallet).sign(payload),
  sender: wallet,
});

/** Pays one part of an invoice from the account, or throws `Refused` when the account says no. */
export async function payFrom(account: string, wallet: string, invoice: Invoice, part: number): Promise<string> {
  const tx = await payInvoice(server, payerOf(account, wallet), invoice, TESTNET_FACTORY, NETWORK_PASSPHRASE, part);
  return submitSigned(await signWithWallet(tx.toXDR(), wallet));
}

/** What a fooled person does: they sign, and the payment goes out without this page stopping it. The account answers on the network. */
export async function signAnyway(account: string, wallet: string, invoice: Invoice): Promise<{ hash: string; reason: Refusal }> {
  const to = paymentAddress(invoiceContract(invoice, TESTNET_FACTORY, NETWORK_PASSPHRASE), 1);
  const tx = await withoutAsking(server, payerOf(account, wallet), invoice, to, BigInt(invoice.parts[0]!), TESTNET_FACTORY, NETWORK_PASSPHRASE);
  const signed = TransactionBuilder.fromXDR(await signWithWallet(tx.toXDR(), wallet), NETWORK_PASSPHRASE) as Transaction;
  const { hash, ok, events } = await sendSigned(server, signed);
  const reason = ok ? undefined : refusalIn(events, account);
  if (!reason) throw new Error(`The network took it as ${ok ? "paid" : "failed"}, and not as a refusal of the account. Look at transaction ${hash}.`);
  return { hash, reason };
}

/** Moves money from the wallet to the account. A test wallet buys the test USDC it doesn't have. */
export async function putIn(account: string, wallet: string, token: Token, amount: bigint): Promise<string> {
  const role = testRole(wallet);
  if (role) await testWalletWith(role, token, amount);
  return submitSigned(await signWithWallet(await buildPayment(wallet, account, units(amount), token.asset), wallet));
}

export const REFUSED_BECAUSE: Record<Refusal, string> = {
  unknown_business: "It doesn't know the account on this invoice: its owner never approved it.",
  not_this_invoice: "The money wasn't going to this invoice's own address.",
  more_than_billed: "With this payment it would pay more than the invoice bills.",
  not_a_payment: "That wasn't the payment of an invoice.",
  wrong_key: "This browser isn't the one that pays from it.",
};

/** Why the account said no, or null when it was something else that failed. */
export const refusalOf = (e: unknown): Refusal | null => (e instanceof Refused ? e.reason : null);

/**
 * Two invoices to try with, new each time so nobody paid them yet: the example studio's, and the same
 * one written again by a thief. `before` is how many the studio already sent.
 */
export function examplePair(before: number, now = Date.now()): { real: Invoice; forged: Invoice } {
  const real: Invoice = {
    number: String(51 + before).padStart(4, "0"),
    from: "Estudio Nopal",
    to: "Your company",
    concept: "Brand design",
    token: TOKENS.find((t) => t.code === "XLM")!.contract,
    payee: EXAMPLE_STUDIO.account,
    // The end of that day, like the dates the form makes.
    due: (Math.floor(now / 86_400_000) + 8) * 86_400 - 1,
    parts: ["100000000"],
    secret: Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join(""),
    website: EXAMPLE_STUDIO.website,
  };
  return { real, forged: { ...real, payee: FORGER } };
}
