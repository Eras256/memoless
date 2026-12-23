// The landing's toy: one example invoice and three ways to tamper with it. The
// answers come from the real checkInvoice, run in the browser; nothing is sent.
import { TESTNET_FACTORY, invoiceContract, type Invoice } from "@memoless/address.ts";
import { checkInvoice, type Check } from "@memoless/check.ts";
import { NETWORK_PASSPHRASE } from "@/lib/stellar";
import { TOKENS } from "@/lib/tokens";

/** Example accounts, made for this page. Nobody holds money in them. */
const STUDIO = "GCTJNVEQHLRNUS4OIYH7MZGXU3B4F4GNYC6LMJCWXL7FOAB5TUWIENBE";
const FORGER = "GCPDTYSZOSURUBWXQY6PNGLWS6BVJRMA3OUDP5VFFG3MMK6UZTEKLFFA";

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
