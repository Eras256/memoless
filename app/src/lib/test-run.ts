// The two stories the home page runs on testnet with no wallet. The keys are made in this
// tab's memory, funded by Friendbot, and dropped when the page closes. They are never
// saved, logged or sent anywhere but to sign here.
import { Asset, Keypair, TransactionBuilder, rpc, scValToNative } from "@stellar/stellar-sdk";
import { TESTNET_FACTORY, invoiceContract, paymentAddress, type Invoice } from "@memoless/address.ts";
import { runGuardStory } from "@memoless/guard-story.ts";
import { collectOperation, readStatus } from "@memoless/status.ts";
import { accountOf, call, friendbot, sendAndWait } from "@memoless/testnet.ts";
import type { Step } from "@/components/story-run";
import { NETWORK_PASSPHRASE, RPC_URL } from "@/lib/stellar";
import { TOKENS } from "@/lib/tokens";

const server = new rpc.Server(RPC_URL);
const XLM = TOKENS.find((t) => t.code === "XLM")!;
const AMOUNT = "100000000"; // 10 test XLM

/** An account that refuses fake invoices, when the customer signed one and when the key was stolen. */
export const runTestGuard = (onStep: (step: Step) => void) => runGuardStory(server, TESTNET_FACTORY, NETWORK_PASSPHRASE, onStep);

/** A plain token transfer. The SDK works out what the network needs, so there is nothing to simulate. */
async function pay(from: Keypair, to: string) {
  const tx = new TransactionBuilder(await accountOf(server, from.publicKey()), { fee: "1000000", networkPassphrase: NETWORK_PASSPHRASE })
    .addSacTransferOperation(to, Asset.native(), AMOUNT)
    .setTimeout(60)
    .build();
  const done = await sendAndWait(server, tx, from);
  if (!done.ok) throw new Error(`Transaction ${done.hash} failed.`);
  return done.hash;
}

/** Sends the collect for these terms and says how much it moved, as the contract reports it. */
async function collect(signer: Keypair, invoice: Invoice) {
  const { hash, value } = await call(server, NETWORK_PASSPHRASE, signer, collectOperation(invoice, TESTNET_FACTORY));
  if (!value) throw new Error(`Transaction ${hash} didn't say how much it moved.`);
  return { hash, moved: scValToNative(value) as bigint };
}

const balanceOf = async (kp: Keypair) => (await server.getAccountEntry(kp.publicKey())).balance;

const seeIt = (hash: string) => [{ text: "See it", hash }];

/** Pays an invoice, has a thief try to take it, and reports each step as it finishes. */
export async function runTestInvoice(onStep: (step: Step) => void): Promise<void> {
  const studio = Keypair.random();
  const customer = Keypair.random();
  const thief = Keypair.random();
  await Promise.all([studio, customer, thief].map((kp) => friendbot(kp.publicKey())));
  onStep({ key: "fund", text: "Three throwaway accounts got test money from Friendbot: a studio, its customer and a thief." });

  const invoice: Invoice = {
    number: "TEST-1",
    from: "Test studio",
    to: "Test customer",
    concept: "A test invoice",
    token: XLM.contract,
    payee: studio.publicKey(),
    due: Math.floor(Date.now() / 1000) + 7 * 86_400,
    parts: [AMOUNT],
    secret: Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join(""),
  };
  const address = invoiceContract(invoice, TESTNET_FACTORY, NETWORK_PASSPHRASE);
  onStep({ key: "invoice", text: "The studio made a 10 XLM invoice. No transaction: its address was worked out here." });

  const paid = await pay(customer, paymentAddress(address, 1));
  onStep({ key: "pay", text: "The customer paid the invoice's address. Its contract didn't exist yet.", links: seeIt(paid) });

  const status = await readStatus(server, invoice, TESTNET_FACTORY, NETWORK_PASSPHRASE);
  onStep({
    key: "check",
    text: `The invoice reads as ${status.state}: ${Number(status.received) / 1e7} of 10 XLM received, waiting to be collected.`,
  });

  // First try: the thief's own account in the terms. Other terms, other address, and it's empty.
  const stolen = await collect(thief, { ...invoice, payee: thief.publicKey() });
  if (stolen.moved !== 0n) throw new Error("The thief's collect moved money. That should never happen.");
  onStep({
    key: "steal",
    text: "The thief put their own account on the invoice and collected. They got 0: that's another address, and it's empty.",
    links: seeIt(stolen.hash),
  });

  // Second try: the real collect. Anyone can send it, and the money still goes to the studio.
  const before = await balanceOf(studio);
  const sent = await collect(thief, invoice);
  if ((await balanceOf(studio)) - before !== BigInt(AMOUNT)) throw new Error("The studio didn't get the whole amount.");
  onStep({
    key: "collect",
    text: "So the thief sent the real collect. All 10 XLM went to the studio, and the thief paid the fee.",
    links: seeIt(sent.hash),
  });
}
