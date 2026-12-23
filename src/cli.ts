// npm run reconcile -- --contract C... [--start-ledger N] [--tokens C1,C2] [--json]
// Tokens default to the ones the invoices are billed in; --tokens adds more (to catch no-id payments in another token).
import { rpc } from '@stellar/stellar-sdk';
import { TESTNET_RPC } from './chain.ts';
import { printReport } from './format.ts';
import { reconcileContract } from './report.ts';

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
const start = arg('start-ledger') ?? process.env.START_LEDGER;
const report = await reconcileContract(server, contractId, {
  startLedger: start === undefined ? undefined : Number(start),
  tokens: (arg('tokens') ?? '').split(',').map((t) => t.trim()).filter(Boolean),
});

if (process.argv.includes('--json')) console.log(JSON.stringify(report, null, 2));
else console.log(printReport(report));
