// npm run demo: one run on testnet, from zero.
// 1. Two fresh accounts from Friendbot: the business (owner) and a customer.
// 2. The business deploys its own Memoless contract from the wasm already on testnet.
// 3. It creates invoices; the customer pays their W… addresses, a wrong id and the plain address.
// 4. The reconciler reads the events; the owner refunds what it says; it reconciles again.
// Keys live only in memory for this run. Writes demo-output/last-run.json.
import { mkdirSync, writeFileSync } from 'node:fs';
import {
  Asset, Keypair, Networks, TransactionBuilder, contract, encodeMuxedContractAddress, rpc,
} from '@stellar/stellar-sdk';
import { readContract, readPayments, TESTNET_RPC } from './chain.js';
import { reconcile, type Report } from './reconcile.js';
import { printReport, units } from './format.js';

const RPC_URL = process.env.RPC_URL ?? TESTNET_RPC;
const PASSPHRASE = Networks.TESTNET;
// Wasm of contracts/memoless uploaded to testnet on 14 Dec 2026. Override with MEMOLESS_WASM_HASH.
const WASM_HASH = process.env.MEMOLESS_WASM_HASH ?? 'a9f4203390c43446f31fc3f9cacf33f5f68b14057fcbeb70edc875d8637cf67f';
const XLM = 10_000_000n;

const server = new rpc.Server(RPC_URL);
const token = Asset.native().contractId(PASSPHRASE);
const log = (s: string) => console.log(s);
const txs: Record<string, string> = {};

async function friendbot(kp: Keypair) {
  const r = await fetch(`https://friendbot.stellar.org/?addr=${kp.publicKey()}`);
  if (!r.ok) throw new Error(`Friendbot failed for ${kp.publicKey()}: ${r.status}`);
}

async function payTo(payer: Keypair, destination: string, amount: bigint): Promise<string> {
  const account = await server.getAccount(payer.publicKey());
  const tx = new TransactionBuilder(account, { fee: '1000000', networkPassphrase: PASSPHRASE })
    .addSacTransferOperation(destination, Asset.native(), amount)
    .setTimeout(60)
    .build();
  tx.sign(payer);
  const sent = await server.sendTransaction(tx);
  if (sent.status === 'ERROR') throw new Error(`payment to ${destination} was rejected`);
  const done = await server.pollTransaction(sent.hash, { attempts: 30 });
  if (done.status !== 'SUCCESS') throw new Error(`payment ${sent.hash} ended ${done.status}`);
  return sent.hash;
}

type Call = { signAndSend: () => Promise<{ sendTransactionResponse?: { hash: string } }> };
type MemolessClient = contract.Client & Record<string, (args: Record<string, unknown>) => Promise<Call>>;

async function send(label: string, call: Promise<Call>): Promise<string> {
  const sent = await (await call).signAndSend();
  const hash = sent.sendTransactionResponse?.hash ?? '';
  txs[label] = hash;
  return hash;
}

async function report(contractId: string, start: number): Promise<Report> {
  const state = await readContract(server, contractId, start);
  const payments = await readPayments(server, contractId, [token], start);
  return reconcile(state.invoices, payments, state.refunds);
}

const owner = Keypair.random();
const customer = Keypair.random();
log('Funding a business account and a customer account with Friendbot…');
await Promise.all([friendbot(owner), friendbot(customer)]);
const start = (await server.getLatestLedger()).sequence;

log('Deploying the business\'s Memoless contract…');
const deployed = await contract.Client.deploy(
  { owner: owner.publicKey() },
  {
    wasmHash: WASM_HASH,
    networkPassphrase: PASSPHRASE,
    rpcUrl: RPC_URL,
    publicKey: owner.publicKey(),
    ...contract.basicNodeSigner(owner, PASSPHRASE),
  },
);
const deploySent = await deployed.signAndSend();
const client = deploySent.result as MemolessClient;
const contractId = client.options.contractId;
txs.deploy = deploySent.sendTransactionResponse?.hash ?? '';
log(`  contract ${contractId}`);

const due = BigInt(Math.floor(Date.now() / 1000) + 7 * 24 * 3600);
const invoices: [number, bigint][] = [[1001, 10n * XLM], [1002, 10n * XLM], [1003, 10n * XLM], [1004, 5n * XLM]];
log('Creating invoices 1001-1004 (billed in testnet XLM)…');
for (const [id, amount] of invoices) {
  await send(`create_${id}`, client.create_invoice!({ id: BigInt(id), amount, token, due }));
}
await send('cancel_1004', client.cancel_invoice!({ id: 1004n }));

const W = (id: number) => encodeMuxedContractAddress(contractId, String(id));
log('The customer pays…');
const payments: [string, string, bigint][] = [
  ['pay_1001_exact', W(1001), 10n * XLM],
  ['pay_1002_partial', W(1002), 4n * XLM],
  ['pay_1003_over', W(1003), 13n * XLM],
  ['pay_1004_cancelled', W(1004), 5n * XLM],
  ['pay_9999_unknown_id', W(9999), 2n * XLM],
  ['pay_no_id', contractId, 1n * XLM],
];
for (const [label, dest, amount] of payments) {
  txs[label] = await payTo(customer, dest, amount);
  log(`  ${label.padEnd(22)} ${units(amount.toString()).padStart(3)} XLM -> ${dest.slice(0, 10)}…  ${txs[label]}`);
}

log('\nReconciliation:\n');
const first = await report(contractId, start);
log(printReport(first));

log('\nThe owner sends back what the reconciler says…');
for (const row of first.invoices.filter((r) => BigInt(r.toRefund) > 0n)) {
  await send(`refund_${row.id}`, client.refund!({ id: BigInt(row.id), to: customer.publicKey(), amount: BigInt(row.toRefund) }));
}
const strays = first.unmatched.reduce((s, u) => s + BigInt(u.amount), 0n);
if (strays > 0n) {
  await send('withdraw_unmatched', client.withdraw!({ token, to: customer.publicKey(), amount: strays }));
}

log('\nReconciliation after refunds:\n');
const second = await report(contractId, start);
log(printReport(second));

mkdirSync('demo-output', { recursive: true });
const out = { network: 'testnet', ranAt: new Date().toISOString(), contractId, wasmHash: WASM_HASH, owner: owner.publicKey(), customer: customer.publicKey(), startLedger: start, transactions: txs, before: first, after: second };
writeFileSync('demo-output/last-run.json', JSON.stringify(out, null, 2));
log(`\nSaved demo-output/last-run.json. Explorer: https://stellar.expert/explorer/testnet/contract/${contractId}`);
