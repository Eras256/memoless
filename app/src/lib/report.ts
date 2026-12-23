// Every invoice of a Memoless contract with its status, plus the payments that
// match none. Same reconciler as `npm run reconcile` (the repo's src/).
import { rpc } from "@stellar/stellar-sdk";
import { reconcileContract } from "@memoless/report";
import { RPC_URL } from "@/lib/stellar";

export { units } from "@memoless/format";
export type { InvoiceRow, InvoiceStatus, Report, UnmatchedRow, WithdrawalRow } from "@memoless/reconcile";

const server = new rpc.Server(RPC_URL);

/** Pass a ledger from just before the contract was deployed: without it, the scan covers about 7 days and is slow. */
export function loadReport(contractId: string, startLedger?: number) {
  return reconcileContract(server, contractId.trim(), { startLedger });
}
