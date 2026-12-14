// Testnet-only helpers for the payment page. Nothing here holds a secret key:
// the wallet signs, this code only builds and submits.
import {
  Asset,
  Networks,
  StrKey,
  TransactionBuilder,
  rpc,
} from "@stellar/stellar-sdk";

export const RPC_URL = "https://soroban-testnet.stellar.org";
export const NETWORK_PASSPHRASE = Networks.TESTNET;
const EXPLORER_TX = "https://stellar.expert/explorer/testnet/tx/";

const server = new rpc.Server(RPC_URL);

export function explorerTxUrl(hash: string): string {
  return `${EXPLORER_TX}${hash}`;
}

export function isInvoiceAddress(address: string): boolean {
  return StrKey.isValidMuxedContract(address.trim());
}

// "1.5" XLM -> "15000000" stroops. Up to 7 decimals, no rounding.
export function xlmToStroops(input: string): string {
  const value = input.trim();
  const match = /^(\d+)(?:\.(\d{1,7}))?$/.exec(value);
  if (!match) {
    throw new Error("Escribe un monto en XLM, con hasta 7 decimales.");
  }
  const whole = match[1] ?? "0";
  const fraction = (match[2] ?? "").padEnd(7, "0");
  const stroops = BigInt(whole) * 10_000_000n + BigInt(fraction);
  if (stroops <= 0n) {
    throw new Error("El monto tiene que ser mayor que cero.");
  }
  return stroops.toString();
}

// Builds a native-asset (XLM) SAC transfer to a W… address. The SDK fills in
// the footprint and auth for a SAC transfer, so no simulation step is needed.
export async function buildPayment(
  source: string,
  destination: string,
  amountXlm: string,
): Promise<string> {
  const account = await server.getAccount(source);
  const tx = new TransactionBuilder(account, {
    fee: "1000000",
    networkPassphrase: NETWORK_PASSPHRASE,
  })
    .addSacTransferOperation(destination.trim(), Asset.native(), xlmToStroops(amountXlm))
    .setTimeout(120)
    .build();
  return tx.toXDR();
}

// Sends a signed transaction and waits for the ledger to include it.
export async function submitSigned(signedXdr: string): Promise<string> {
  const tx = TransactionBuilder.fromXDR(signedXdr, NETWORK_PASSPHRASE);
  const sent = await server.sendTransaction(tx);
  if (sent.status === "ERROR" || sent.status === "TRY_AGAIN_LATER") {
    throw new Error(`La red no aceptó la transacción (${sent.status}).`);
  }
  const result = await server.pollTransaction(sent.hash, { attempts: 30 });
  if (result.status !== rpc.Api.GetTransactionStatus.SUCCESS) {
    throw new Error(`La transacción ${sent.hash} terminó en ${result.status}.`);
  }
  return sent.hash;
}
