// npm run reconcile -- --contract C... [--start-ledger N] [--tokens C1,C2] [--json]
// Tokens default to the ones the invoices are billed in; --tokens adds more (to catch no-id payments in another token).
import { rpc } from '@stellar/stellar-sdk';
import { oldestLedger, readContract, readPayments, TESTNET_RPC } from './chain.js';
import { reconcile } from './reconcile.js';
import { printReport } from './format.js';

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

const contractId = arg('contract') ?? process.env.MEMOLESS_CONTRACT;
if (!contractId) {
  console.error('Usage: npm run reconcile -- --contract C... [--start-ledger N] [--tokens C1,C2] [--json]');
  process.exit(1);
}
const server = new rpc.Server(process.env.RPC_URL ?? TESTNET_RPC);
const start = Number(arg('start-ledger') ?? process.env.START_LEDGER ?? (await oldestLedger(server)));

const state = await readContract(server, contractId, start);
const extra = (arg('tokens') ?? '').split(',').map((t) => t.trim()).filter(Boolean);
const tokens = [...new Set(state.invoices.map((i) => i.token).concat(state.refunds.map((r) => r.token), extra))];
const payments = await readPayments(server, contractId, tokens, start);
const report = reconcile(state.invoices, payments, state.refunds);

if (process.argv.includes('--json')) console.log(JSON.stringify(report, null, 2));
else console.log(printReport(report));
