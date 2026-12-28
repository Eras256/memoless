// "Pay a test invoice": the whole story on testnet with no wallet. Three keys are
// made in this tab's memory, funded by Friendbot, and dropped when the page
// closes. They are never saved, logged or sent anywhere but to sign here.
import { Asset, Keypair, TransactionBuilder, rpc, scValToNative, type Transaction } from "@stellar/stellar-sdk";
import { TESTNET_FACTORY, invoiceContract, paymentAddress, type Invoice } from "@memoless/address.ts";
import { collectOperation, readStatus, whenBusy } from "@memoless/status.ts";
import { NETWORK_PASSPHRASE, RPC_URL } from "@/lib/stellar";
import { TOKENS } from "@/lib/tokens";

const server = new rpc.Server(RPC_URL);
const XLM = TOKENS.find((t) => t.code === "XLM")!;
const AMOUNT = "100000000"; // 10 test XLM

export type StepKey = "fund" | "invoice" | "pay" | "check" | "steal" | "collect";

export interface Step {
  key: StepKey;
  text: string;
  hash?: string;
}

async function friendbot(publicKey: string) {
  const r = await fetch(`https://friendbot.stellar.org/?addr=${encodeURIComponent(publicKey)}`);
  if (!r.ok) throw new Error("Friendbot didn't send the test money. Try again in a minute.");
}

/** The money is on the ledger, but the node can take a moment to show the account. */
async function accountOf(kp: Keypair) {
  for (let left = 5; ; left--) {
    try {
      return await server.getAccount(kp.publicKey());
    } catch {
      if (left <= 0) throw new Error("The test network didn't answer. Try again in a minute.");
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
}

async function submit(signer: Keypair, build: (b: TransactionBuilder) => TransactionBuilder, prepare = false) {
  const account = await accountOf(signer);
  let tx: Transaction = build(new TransactionBuilder(account, { fee: "1000000", networkPassphrase: NETWORK_PASSPHRASE }))
    .setTimeout(60)
    .build();
  if (prepare) tx = (await whenBusy(() => server.prepareTransaction(tx as Transaction))) as Transaction;
  tx.sign(signer);
  const sent = await server.sendTransaction(tx);
  if (sent.status !== "PENDING") throw new Error(`The network didn't take the transaction (${sent.status}). Try again.`);
  const done = await server.pollTransaction(sent.hash, { attempts: 30 });
  if (done.status !== rpc.Api.GetTransactionStatus.SUCCESS) {
    throw new Error(`Transaction ${sent.hash} ended as ${done.status}.`);
  }
  return { hash: sent.hash, value: done.returnValue };
}

/** Sends the collect for these terms and says how much it moved, as the contract reports it. */
async function collect(signer: Keypair, invoice: Invoice) {
  const { hash, value } = await submit(signer, (b) => b.addOperation(collectOperation(invoice, TESTNET_FACTORY)), true);
  if (!value) throw new Error(`Transaction ${hash} didn't say how much it moved.`);
  return { hash, moved: scValToNative(value) as bigint };
}

const balanceOf = async (kp: Keypair) => (await server.getAccountEntry(kp.publicKey())).balance;

/** Runs the test and reports each step as it finishes. */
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

  const paid = await submit(customer, (b) => b.addSacTransferOperation(paymentAddress(address, 1), Asset.native(), AMOUNT));
  onStep({ key: "pay", text: "The customer paid the invoice's address. Its contract didn't exist yet.", hash: paid.hash });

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
    hash: stolen.hash,
  });

  // Second try: the real collect. Anyone can send it, and the money still goes to the studio.
  const before = await balanceOf(studio);
  const sent = await collect(thief, invoice);
  if ((await balanceOf(studio)) - before !== BigInt(AMOUNT)) throw new Error("The studio didn't get the whole amount.");
  onStep({
    key: "collect",
    text: "So the thief sent the real collect. All 10 XLM went to the studio, and the thief paid the fee.",
    hash: sent.hash,
  });
}
