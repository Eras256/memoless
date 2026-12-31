// Throwaway accounts on testnet, for the demos and for the buttons that run one.
import { Account, TransactionBuilder, rpc, type Keypair, type Transaction, type xdr } from '@stellar/stellar-sdk';
import { whenBusy } from './status.ts';

/** Friendbot sends 10,000 test XLM to any address, a contract's too. */
export async function friendbot(address: string): Promise<void> {
  const r = await fetch(`https://friendbot.stellar.org/?addr=${encodeURIComponent(address)}`);
  if (!r.ok) throw new Error("Friendbot didn't send the test money. Try again in a minute.");
}

/** The money is on the ledger, but the node can take a moment to show the account. */
export async function accountOf(server: rpc.Server, address: string): Promise<Account> {
  for (let left = 5; ; left--) {
    try {
      return await server.getAccount(address);
    } catch {
      if (left <= 0) throw new Error("The test network didn't answer. Try again in a minute.");
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
}

/** Signs, sends and waits for the ledger. `ok` is false when the network took the transaction and it failed. */
export function sendAndWait(server: rpc.Server, tx: Transaction, signer: Keypair) {
  tx.sign(signer);
  return sendSigned(server, tx);
}

/** The same, for a transaction someone else signed. */
export async function sendSigned(server: rpc.Server, tx: Transaction) {
  const sent = await server.sendTransaction(tx);
  if (sent.status !== 'PENDING') throw new Error(`The network didn't take the transaction (${sent.status}). Try again.`);
  const done = await server.pollTransaction(sent.hash, { attempts: 30 });
  if (done.status === rpc.Api.GetTransactionStatus.NOT_FOUND) throw new Error(`Transaction ${sent.hash} never arrived. Try again.`);
  const ok = done.status === rpc.Api.GetTransactionStatus.SUCCESS;
  return { hash: sent.hash, ok, value: ok ? done.returnValue : undefined, events: done.diagnosticEventsXdr ?? [] };
}

/** One contract call, from start to finish. Returns its transaction. */
export async function call(server: rpc.Server, networkPassphrase: string, signer: Keypair, operation: xdr.Operation) {
  const tx = new TransactionBuilder(await accountOf(server, signer.publicKey()), { fee: '1000000', networkPassphrase })
    .addOperation(operation)
    .setTimeout(60)
    .build();
  const done = await sendAndWait(server, await whenBusy(() => server.prepareTransaction(tx)), signer);
  if (!done.ok) throw new Error(`Transaction ${done.hash} failed.`);
  return done;
}
