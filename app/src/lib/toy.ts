// The landing's toy: one example invoice and three ways to tamper with it. The
// answers come from the real checkInvoice, run in the browser; nothing is sent.
import { StrKey, encodeMuxedContractAddress } from "@stellar/stellar-sdk";
import { TESTNET_FACTORY, invoiceContract, total, type Invoice } from "@memoless/address.ts";
import { checkInvoice, type Check } from "@memoless/check.ts";
import { randomEdit, seeded } from "@memoless/forge.ts";
import { NETWORK_PASSPHRASE, xlmToStroops } from "@/lib/stellar";
import { TOKENS } from "@/lib/tokens";

/** Example accounts, made for this page. Nobody holds money in them. */
const STUDIO = "GCTJNVEQHLRNUS4OIYH7MZGXU3B4F4GNYC6LMJCWXL7FOAB5TUWIENBE";
export const FORGER = "GCPDTYSZOSURUBWXQY6PNGLWS6BVJRMA3OUDP5VFFG3MMK6UZTEKLFFA";

export const TOY_INVOICE: Invoice = {
  number: "0042",
  from: "Estudio Nopal",
  to: "Your customer",
  concept: "Brand design",
  token: TOKENS[0]!.contract,
  payee: STUDIO,
  due: 1_798_675_200,
  parts: ["500000000", "500000000"],
  secret: "6d656d6f6c6573732d6578616d706c65",
};

export const TOY_ADDRESS = invoiceContract(TOY_INVOICE, TESTNET_FACTORY, NETWORK_PASSPHRASE);

/** The customer has paid Estudio Nopal before, at the real account. */
const KNOWN = [{ name: TOY_INVOICE.from, payee: STUDIO }];

export type Tamper = "none" | "amount" | "account" | "forgery";

export interface ToyResult {
  tamper: Tamper;
  invoice: Invoice;
  /** The address written in the link the customer got. */
  address: string;
  check: Check;
}

export function tamper(kind: Tamper): ToyResult {
  let invoice = TOY_INVOICE;
  let address = TOY_ADDRESS;
  if (kind === "amount") invoice = { ...TOY_INVOICE, parts: ["500000000", "900000000"] };
  if (kind === "account") invoice = { ...TOY_INVOICE, payee: FORGER };
  if (kind === "forgery") {
    // The forger changes the account and works the address out again, so it matches.
    invoice = { ...TOY_INVOICE, payee: FORGER };
    address = invoiceContract(invoice, TESTNET_FACTORY, NETWORK_PASSPHRASE);
  }
  return { tamper: kind, invoice, address, check: checkInvoice(invoice, address, KNOWN, TESTNET_FACTORY, NETWORK_PASSPHRASE) };
}

export interface Attempt {
  check: Check;
  /** Where payment number `payment` of the real invoice goes. */
  to: string;
  payment: bigint;
}

/** The example with the account, amount and payment number someone typed. Throws with a message a person can read. */
export function attempt(payee: string, amount: string, number: string): Attempt {
  const account = payee.trim();
  if (!StrKey.isValidEd25519PublicKey(account) && !StrKey.isValidContract(account)) {
    throw new Error("That isn't a Stellar account. It starts with G and has 56 letters and numbers.");
  }
  let units: bigint;
  try {
    units = BigInt(xlmToStroops(amount));
  } catch {
    throw new Error("Type an amount, like 90.");
  }
  if (!/^\d{1,20}$/.test(number.trim()) || BigInt(number) > 2n ** 64n - 1n) {
    throw new Error("The payment number is a whole number, like 1 or 2.");
  }
  const payment = BigInt(number);
  const parts = units === total(TOY_INVOICE) ? TOY_INVOICE.parts : [units.toString()];
  const invoice = { ...TOY_INVOICE, payee: account, parts };
  return {
    check: checkInvoice(invoice, TOY_ADDRESS, KNOWN, TESTNET_FACTORY, NETWORK_PASSPHRASE),
    to: encodeMuxedContractAddress(TOY_ADDRESS, payment.toString()),
    payment,
  };
}

/** Edits the example at random, many times, and counts the edits that kept its address. */
export function randomEdits(times: number, seed: number): number {
  const rand = seeded(seed);
  let kept = 0;
  for (let n = 0; n < times; n++) {
    if (invoiceContract(randomEdit(rand, TOY_INVOICE), TESTNET_FACTORY, NETWORK_PASSPHRASE) === TOY_ADDRESS) kept++;
  }
  return kept;
}
