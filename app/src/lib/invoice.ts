// Creating an invoice on a Memoless contract (testnet) and the W… address
// customers pay. The owner's wallet signs; nothing here holds a key.
import {
  Asset,
  StrKey,
  contract,
  encodeMuxedContractAddress,
  rpc,
} from "@stellar/stellar-sdk";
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
}): Promise<CreatedInvoice> {
  const contractId = opts.contractId.trim();
  const client = await contract.Client.from({
    contractId,
    rpcUrl: RPC_URL,
    networkPassphrase: NETWORK_PASSPHRASE,
    publicKey: opts.owner,
    signTransaction: async (xdr) => ({ signedTxXdr: await signWithWallet(xdr, opts.owner) }),
  });
  const tx = await contract.Client.invoke(client, "create_invoice", {
    id: opts.id,
    amount: BigInt(xlmToStroops(opts.amountXlm)),
    token: XLM_TOKEN,
    due: BigInt(opts.due),
  });
  const sent = await tx.signAndSend();
  const hash = sent.sendTransactionResponse?.hash;
  if (!hash) throw new Error("The network did not return a transaction hash.");
  // signAndSend doesn't throw when the transaction reaches a ledger and fails there.
  const status = sent.getTransactionResponse?.status;
  if (status === rpc.Api.GetTransactionStatus.FAILED) {
    throw new Error(`The invoice was not created: transaction ${hash} failed on the network.`);
  }
  if (status !== rpc.Api.GetTransactionStatus.SUCCESS) {
    // Not in a ledger yet as far as RPC knows: neither a success nor a failure.
    throw new Error(`Transaction ${hash} is not confirmed yet. Look it up on the explorer before trying again.`);
  }
  return { hash, address: invoiceAddress(contractId, opts.id) };
}
