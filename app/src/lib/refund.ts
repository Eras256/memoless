// Sending money back from a Memoless contract (testnet): `refund` for an
// invoice that was overpaid or paid after it was cancelled, `withdraw` for a
// payment that matches no invoice. Only the owner can call either; the owner's
// wallet signs, nothing here holds a key.
import { StrKey, contract, rpc } from "@stellar/stellar-sdk";
import { NETWORK_PASSPHRASE, RPC_URL } from "@/lib/stellar";
import { signWithWallet } from "@/lib/wallet";

async function client(contractId: string, signer?: string) {
  return contract.Client.from({
    contractId: contractId.trim(),
    rpcUrl: RPC_URL,
    networkPassphrase: NETWORK_PASSPHRASE,
    ...(signer
      ? {
          publicKey: signer,
          signTransaction: async (xdr: string) => ({ signedTxXdr: await signWithWallet(xdr, signer) }),
        }
      : {}),
  });
}

/** The contract's owner, read with a simulation (nothing is signed or sent). */
export async function contractOwner(contractId: string): Promise<string> {
  const tx = await contract.Client.invoke(await client(contractId), "owner", {});
  return String(tx.result);
}

export function isAccountAddress(value: string): boolean {
  return StrKey.isValidEd25519PublicKey(value.trim());
}

async function send(contractId: string, owner: string, method: string, args: Record<string, unknown>): Promise<string> {
  const tx = await contract.Client.invoke(await client(contractId, owner), method, args);
  const sent = await tx.signAndSend();
  const hash = sent.sendTransactionResponse?.hash;
  if (!hash) throw new Error("The network did not return a transaction hash.");
  // signAndSend doesn't throw when the transaction reaches a ledger and fails there.
  const status = sent.getTransactionResponse?.status;
  if (status === rpc.Api.GetTransactionStatus.FAILED) {
    throw new Error(`Nothing was sent: transaction ${hash} failed on the network.`);
  }
  if (status !== rpc.Api.GetTransactionStatus.SUCCESS) {
    // Not in a ledger yet as far as RPC knows: neither a success nor a failure.
    throw new Error(`Transaction ${hash} is not confirmed yet. Look it up on the explorer before trying again.`);
  }
  return hash;
}

/** Sends `amount` (stroops) of invoice `id`'s token back to `to`. */
export function refundInvoice(opts: { contractId: string; owner: string; id: bigint; to: string; amount: bigint }) {
  return send(opts.contractId, opts.owner, "refund", { id: opts.id, to: opts.to.trim(), amount: opts.amount });
}

/** Sends `amount` (stroops) of `token` back to `to`: how an unmatched payment is returned. */
export function withdrawPayment(opts: { contractId: string; owner: string; token: string; to: string; amount: bigint }) {
  return send(opts.contractId, opts.owner, "withdraw", { token: opts.token, to: opts.to.trim(), amount: opts.amount });
}
