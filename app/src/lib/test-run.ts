// "Pay a test invoice": the whole story on testnet with no wallet. Two keys are
// made in this tab's memory, funded by Friendbot, and dropped when the page
// closes. They are never saved, logged or sent anywhere but to sign here.
import { Asset, Keypair, TransactionBuilder, rpc, type Transaction } from "@stellar/stellar-sdk";
import { TESTNET_FACTORY, invoiceContract, paymentAddress, type Invoice } from "@memoless/address.ts";
import { collectOperation, readStatus } from "@memoless/status.ts";
import { NETWORK_PASSPHRASE, RPC_URL } from "@/lib/stellar";
import { TOKENS } from "@/lib/tokens";

const server = new rpc.Server(RPC_URL);
const XLM = TOKENS.find((t) => t.code === "XLM")!;
const AMOUNT = "100000000"; // 10 test XLM

export type StepKey = "fund" | "invoice" | "pay" | "check" | "collect";

export interface Step {
  key: StepKey;
  text: string;
  hash?: string;
}

async function friendbot(publicKey: string) {
  const r = await fetch(`https://friendbot.stellar.org/?addr=${encodeURIComponent(publicKey)}`);
  if (!r.ok) throw new Error("Friendbot didn't send the test money. Try again in a minute.");
}

async function submit(signer: Keypair, build: (b: TransactionBuilder) => TransactionBuilder, prepare = false) {
  const account = await server.getAccount(signer.publicKey());
  let tx: Transaction = build(new TransactionBuilder(account, { fee: "1000000", networkPassphrase: NETWORK_PASSPHRASE }))
    .setTimeout(60)
    .build();
  if (prepare) tx = (await server.prepareTransaction(tx)) as Transaction;
  tx.sign(signer);
  const sent = await server.sendTransaction(tx);
  if (sent.status !== "PENDING") throw new Error(`The network didn't take the transaction (${sent.status}). Try again.`);
  const done = await server.pollTransaction(sent.hash, { attempts: 30 });
  if (done.status !== rpc.Api.GetTransactionStatus.SUCCESS) {
    throw new Error(`Transaction ${sent.hash} ended as ${done.status}.`);
  }
  return sent.hash;
}

/** Runs the test and reports each step as it finishes. */
export async function runTestInvoice(onStep: (step: Step) => void): Promise<void> {
  const studio = Keypair.random();
  const customer = Keypair.random();
  await Promise.all([friendbot(studio.publicKey()), friendbot(customer.publicKey())]);
  onStep({ key: "fund", text: "Two throwaway accounts got test money from Friendbot: a studio and its customer." });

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
  onStep({ key: "invoice", text: `The studio made a 10 XLM invoice. No transaction: its address was worked out here.` });

  const paid = await submit(customer, (b) => b.addSacTransferOperation(paymentAddress(address, 1), Asset.native(), AMOUNT));
  onStep({ key: "pay", text: "The customer paid the invoice's address. Its contract didn't exist yet.", hash: paid });

  const status = await readStatus(server, invoice, TESTNET_FACTORY, NETWORK_PASSPHRASE);
  onStep({
    key: "check",
    text: `The invoice reads as ${status.state}: ${Number(status.received) / 1e7} of 10 XLM received, waiting to be collected.`,
  });

  // Anyone can send the collect; here the customer does, and the money still goes to the studio.
  const collected = await submit(customer, (b) => b.addOperation(collectOperation(invoice, TESTNET_FACTORY)), true);
  onStep({ key: "collect", text: "The customer sent the collect. The 10 XLM went to the studio's account.", hash: collected });
}
