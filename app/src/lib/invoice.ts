// Creating an invoice on a Memoless contract (testnet) and the W… address
// customers pay. The owner's wallet signs; nothing here holds a key.
import {
  Asset,
  StrKey,
  contract,
  encodeMuxedContractAddress,
} from "@stellar/stellar-sdk";
import { signSendConfirm } from "@/lib/confirm";
import { NETWORK_PASSPHRASE, RPC_URL, xlmToStroops } from "@/lib/stellar";
import { signWithWallet } from "@/lib/wallet";

/** Native XLM's asset contract on testnet (CDLZFC3S…). */
export const XLM_TOKEN = Asset.native().contractId(NETWORK_PASSPHRASE);

const U64_MAX = 18_446_744_073_709_551_615n;

export function isContractId(value: string): boolean {
  return StrKey.isValidContract(value.trim());
}

export function parseInvoiceId(value: string): bigint {
  const v = value.trim();
  if (!/^\d+$/.test(v)) throw new Error("The invoice number must be a whole number.");
  const id = BigInt(v);
  if (id > U64_MAX) throw new Error("The invoice number is too large.");
  return id;
}

/** The contract and the invoice number inside a W… address, or null if it isn't one. */
export function splitInvoiceAddress(address: string): { contractId: string; id: bigint } | null {
  const w = address.trim();
  if (!StrKey.isValidMuxedContract(w)) return null;
  const raw = StrKey.decodeMuxedContract(w);
  const id = new DataView(raw.buffer, raw.byteOffset, raw.byteLength).getBigUint64(32);
  return { contractId: StrKey.encodeContract(raw.slice(0, 32)), id };
}

/** The address a customer pays for this invoice: contract id + invoice id. */
export function invoiceAddress(contractId: string, id: bigint): string {
  return encodeMuxedContractAddress(contractId.trim(), id.toString());
}

export interface CreatedInvoice {
  hash: string;
  address: string;
}

export async function createInvoice(opts: {
  contractId: string;
  owner: string;
  id: bigint;
  amountXlm: string;
  /** Due date, unix seconds. */
  due: number;
  /** Called once the wallet has signed, before the transaction is sent. */
  onSigned?: () => void;
}): Promise<CreatedInvoice> {
  const contractId = opts.contractId.trim();
  const client = await contract.Client.from({
    contractId,
    rpcUrl: RPC_URL,
    networkPassphrase: NETWORK_PASSPHRASE,
    publicKey: opts.owner,
    signTransaction: async (xdr) => {
      const signedTxXdr = await signWithWallet(xdr, opts.owner);
      opts.onSigned?.();
      return { signedTxXdr };
    },
  });
  const tx = await contract.Client.invoke(client, "create_invoice", {
    id: opts.id,
    amount: BigInt(xlmToStroops(opts.amountXlm)),
    token: XLM_TOKEN,
    due: BigInt(opts.due),
  });
  const hash = await signSendConfirm(tx, "The invoice was not created");
  return { hash, address: invoiceAddress(contractId, opts.id) };
}
