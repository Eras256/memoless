// "Get paid early by someone you know" (contracts/advance), as the pages use it. Testnet only.
import { TESTNET_FACTORY, type Invoice } from "@memoless/address.ts";
import { callAdvance, dealMatches, readDeal, type Deal } from "@memoless/advance.ts";
import { checkInvoice, type Check } from "@memoless/check.ts";
import { whenBusy } from "@memoless/status.ts";
import { TransactionBuilder, rpc, type xdr } from "@stellar/stellar-sdk";
import { knownPayees } from "@/lib/saved";
import { NETWORK_PASSPHRASE, RPC_URL, submitSigned } from "@/lib/stellar";
import { tokenByContract } from "@/lib/tokens";
import { signWithWallet } from "@/lib/wallet";

const server = new rpc.Server(RPC_URL);

/** Who is behind the account on the invoice. */
export type Payee =
  | { kind: "plain" } // an ordinary account, or a contract that isn't ours: the page says what it always says
  | { kind: "early"; deal: Deal } // our contract, made by this business for this invoice
  | { kind: "wrong" }; // no contract there, or one made for another invoice or another factory

/** Asks the network only when the invoice pays to a contract. Throws when it can't be reached. */
export async function payeeOf(invoice: Invoice, address: string): Promise<Payee> {
  if (!invoice.payee.startsWith("C")) return { kind: "plain" };
  const deal = await readDeal(server, invoice.payee);
  if (deal === "other") return { kind: "plain" };
  if (deal === "missing" || !dealMatches(deal, invoice.payee, address, TESTNET_FACTORY, NETWORK_PASSPHRASE)) return { kind: "wrong" };
  return { kind: "early", deal };
}

export const WRONG_PAYEE = "Don't pay. The contract this invoice pays to isn't there, or it was made for another invoice.";

/** The check of an invoice, comparing the business's own account with the ones paid before, not the contract's. */
export function checkWith(invoice: Invoice, address: string, payee: Payee): Check {
  const known = knownPayees().map((k) => (payee.kind === "early" && k.payee === payee.deal.business ? { ...k, payee: invoice.payee } : k));
  return checkInvoice(invoice, address, known, TESTNET_FACTORY, NETWORK_PASSPHRASE);
}

/** The invoice with the business's own account in it, for what is asked and shown. Never for an address. */
export const withBusiness = (invoice: Invoice, payee: Payee): Invoice =>
  payee.kind === "early" ? { ...invoice, payee: payee.deal.business } : invoice;

/** The contract's own refusals (contracts/advance/src/lib.rs). */
const REFUSED: Record<string, string> = {
  1: "The amounts don't fit: what you get now can't be more than what they get later, and that can't be more than the invoice.",
  2: "The person who pays you early has to use another account, not yours.",
  3: "The due date already passed.",
  4: "Someone already paid this invoice early.",
  5: "The business took this offer back.",
  6: "The invoice already received money, so it can't be paid early any more.",
};

/** Builds, signs and sends one operation, and waits for the ledger. `refused` says what each error of the contract it calls means. */
export async function sendAs(signer: string, operation: xdr.Operation, refused: Record<string, string> = REFUSED): Promise<string> {
  const tx = new TransactionBuilder(await server.getAccount(signer), { fee: "1000000", networkPassphrase: NETWORK_PASSPHRASE })
    .addOperation(operation)
    .setTimeout(120)
    .build();
  let ready;
  try {
    ready = await whenBusy(() => server.prepareTransaction(tx));
  } catch (e) {
    const said = e instanceof Error ? e.message : "";
    const why = refused[/Error\(Contract, #(\d+)\)/.exec(said)?.[1] ?? ""];
    if (why) throw new Error(why);
    // The simulation's text is long and technical. The usual reason is money.
    if (/HostError/.test(said)) throw new Error("The network refused it. Check that the account has enough money, and that both accounts accept this currency.");
    throw e;
  }
  return submitSigned(await signWithWallet(ready.toXDR(), signer));
}

export const sendAdvance = (signer: string, contractId: string, what: "fund" | "cancel" | "settle") =>
  sendAs(signer, callAdvance(contractId, what));

/** What waits in the contract: anyone can collect the invoice into it before `settle` shares it out. */
export async function waitingIn(deal: Deal): Promise<bigint> {
  const { token, payee } = deal.terms;
  const asset = tokenByContract(token)?.asset;
  if (!asset) return 0n;
  const found = await server.getSACBalance(payee, asset, NETWORK_PASSPHRASE);
  return BigInt(found.balanceEntry?.amount ?? 0);
}
