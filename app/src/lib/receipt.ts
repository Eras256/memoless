// What the receipt page reads from the network.
import { TESTNET_FACTORY, type Invoice } from "@memoless/address.ts";
import type { Payment } from "@memoless/chain.ts";
import { readHistory, readStatus, type InvoiceStatus } from "@memoless/status.ts";
import { rpc } from "@stellar/stellar-sdk";
import { NETWORK_PASSPHRASE, RPC_URL } from "@/lib/stellar";

const server = new rpc.Server(RPC_URL);
/** Looking through the whole week of history can take over a minute. A receipt doesn't need it that much. */
const HISTORY_WAIT = 20_000;

export function statusOf(invoice: Invoice): Promise<InvoiceStatus> {
  return readStatus(server, invoice, TESTNET_FACTORY, NETWORK_PASSPHRASE);
}

/** Each payment, or null when the network no longer lists them all, or takes too long. */
export function paymentsOf(invoice: Invoice, status: InvoiceStatus): Promise<Payment[] | null> {
  return Promise.race([
    readHistory(server, invoice, status.contractId, BigInt(status.received)).catch(() => null),
    new Promise<null>((done) => window.setTimeout(() => done(null), HISTORY_WAIT)),
  ]);
}
