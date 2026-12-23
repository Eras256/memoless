// The whole reconciliation in one call: read the contract's events, read the
// token transfers to it, match them. No Node APIs, so the CLI, the demo and the
// app's pages share it.
import type { rpc } from '@stellar/stellar-sdk';
import { oldestLedger, readContract, readPayments } from './chain.ts';
import { reconcile, type Report } from './reconcile.ts';

export interface ReportOptions {
  /** First ledger to read. Default: the oldest one RPC keeps (about 7 days), which takes a minute or two on testnet. */
  startLedger?: number | undefined;
  /** Extra token contracts to look at, to catch payments in a token no invoice is billed in. */
  tokens?: string[] | undefined;
}

export async function reconcileContract(server: rpc.Server, contractId: string, options: ReportOptions = {}): Promise<Report> {
  const start = options.startLedger ?? (await oldestLedger(server));
  const state = await readContract(server, contractId, start);
  const tokens = new Set([
    ...state.invoices.map((i) => i.token),
    ...state.refunds.map((r) => r.token),
    ...(options.tokens ?? []),
  ]);
  const payments = await readPayments(server, contractId, [...tokens], start);
  return reconcile(state.invoices, payments, state.refunds);
}
