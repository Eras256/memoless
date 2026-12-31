// Testnet-only helpers for the payment page. Nothing here holds a secret key:
// the wallet signs (or the test wallet, test-wallet.ts), this code only builds and submits.
import { Asset, Networks, StrKey, TransactionBuilder, rpc } from "@stellar/stellar-sdk";

export const RPC_URL = "https://soroban-testnet.stellar.org";
export const NETWORK_PASSPHRASE = Networks.TESTNET;
/** Seconds a payment stays valid once built. After that the network can't take it. */
const VALID_FOR = 120;
const EXPLORER = "https://stellar.expert/explorer/testnet/";

const server = new rpc.Server(RPC_URL);

export function explorerTxUrl(hash: string): string {
  return `${EXPLORER}tx/${hash}`;
}

/** A contract's page: what it holds, and everything it did. */
export function explorerAccountUrl(contract: string): string {
  return `${EXPLORER}contract/${contract}`;
}

// "1.5" XLM -> "15000000" stroops. Up to 7 decimals, no rounding.
export function xlmToStroops(input: string): string {
  const value = input.trim();
  const match = /^(\d+)(?:\.(\d{1,7}))?$/.exec(value);
  if (!match) {
    throw new Error("Enter an amount in XLM, with up to 7 decimals.");
  }
  const whole = match[1] ?? "0";
  const fraction = (match[2] ?? "").padEnd(7, "0");
  const stroops = BigInt(whole) * 10_000_000n + BigInt(fraction);
  if (stroops <= 0n) {
    throw new Error("The amount must be greater than zero.");
  }
  return stroops.toString();
}

// Builds a SAC transfer (XLM by default) to a W… or C… address. The SDK fills in
// the footprint and auth for a SAC transfer, so no simulation step is needed.
export async function buildPayment(
  source: string,
  destination: string,
  amountXlm: string,
  asset: Asset = Asset.native(),
): Promise<string> {
  const account = await server.getAccount(source);
  const tx = new TransactionBuilder(account, {
    fee: "1000000",
    networkPassphrase: NETWORK_PASSPHRASE,
  })
    .addSacTransferOperation(destination.trim(), asset, xlmToStroops(amountXlm))
    .setTimeout(VALID_FOR)
    .build();
  return tx.toXDR();
}

// Sends a signed transaction and waits for the ledger to include it. It asks once a
// second until the transaction can't enter any more: giving up earlier would turn the
// pay button back on while the first payment can still arrive.
export async function submitSigned(signedXdr: string): Promise<string> {
  const tx = TransactionBuilder.fromXDR(signedXdr, NETWORK_PASSPHRASE);
  let sent = await server.sendTransaction(tx);
  // A busy network asks for the same transaction again. It has one hash, so it can't be paid twice.
  for (let i = 0; i < 5 && sent.status === "TRY_AGAIN_LATER"; i++) {
    await new Promise((r) => setTimeout(r, 2000));
    sent = await server.sendTransaction(tx);
  }
  if (sent.status === "ERROR" || sent.status === "TRY_AGAIN_LATER") {
    throw new Error(`The network rejected the transaction (${sent.status}).`);
  }
  const result = await server.pollTransaction(sent.hash, { attempts: VALID_FOR + 15 });
  if (result.status !== rpc.Api.GetTransactionStatus.SUCCESS) {
    throw new Error(`Transaction ${sent.hash} ended as ${result.status}.`);
  }
  return sent.hash;
}
