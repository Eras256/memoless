// Signs and sends a contract call, then says plainly how it ended: confirmed,
// failed on the network, or not confirmed yet. signAndSend alone doesn't throw
// for a transaction that fails in a ledger, and throws a very long message
// when RPC can't confirm in time.
import { contract, rpc } from "@stellar/stellar-sdk";

export async function signSendConfirm(tx: contract.AssembledTransaction<unknown>, failed: string): Promise<string> {
  let sent: contract.SentTransaction<unknown>;
  try {
    sent = await tx.signAndSend();
  } catch (e) {
    if (e instanceof contract.SentTransaction.Errors.TransactionStillPending) {
      throw new Error("The network hasn't confirmed the transaction yet. Look it up on the explorer before trying again.");
    }
    throw e;
  }
  const hash = sent.sendTransactionResponse?.hash;
  if (!hash) throw new Error("The network did not return a transaction hash.");
  const status = sent.getTransactionResponse?.status;
  if (status === rpc.Api.GetTransactionStatus.FAILED) {
    throw new Error(`${failed}: transaction ${hash} failed on the network.`);
  }
  if (status !== rpc.Api.GetTransactionStatus.SUCCESS) {
    // Not in a ledger yet as far as RPC knows: neither a success nor a failure.
    throw new Error(`Transaction ${hash} is not confirmed yet. Look it up on the explorer before trying again.`);
  }
  return hash;
}
