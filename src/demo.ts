// npm run demo: the address is the invoice, on testnet, from zero.
// Three fresh accounts from Friendbot: a studio, its customer and a thief.
// Keys live only in memory for this run. Writes demo-output/run.json.
import { mkdirSync, writeFileSync } from 'node:fs';
import { Asset, Contract, Keypair, Networks, TransactionBuilder, nativeToScVal, rpc, scValToNative, type xdr } from '@stellar/stellar-sdk';
import { phoneCode } from './phone-code.ts';
import { TESTNET_FACTORY, invoiceContract, paymentAddress, termsOf, termsToScVal, type Invoice } from './address.ts';
import { TESTNET_RPC } from './chain.ts';
import { checkInvoice, type KnownPayee } from './check.ts';
import { units } from './format.ts';
import { collectOperation, readParts, readStatus } from './status.ts';

const PASS = Networks.TESTNET;
const FACTORY = process.env.MEMOLESS_FACTORY ?? TESTNET_FACTORY;
const server = new rpc.Server(process.env.RPC_URL ?? TESTNET_RPC);
const token = Asset.native().contractId(PASS);
const XLM = 10_000_000n;
const txs: Record<string, string> = {};
const log = (s = '') => console.log(s);

async function friendbot(kp: Keypair) {
  const r = await fetch(`https://friendbot.stellar.org/?addr=${kp.publicKey()}`);
  if (!r.ok) throw new Error(`Friendbot failed for ${kp.publicKey()}: ${r.status}`);
}

async function submit(label: string, signer: Keypair, tx: ReturnType<TransactionBuilder['build']>) {
  tx.sign(signer);
  const sent = await server.sendTransaction(tx);
  if (sent.status !== 'PENDING') throw new Error(`${label} was rejected: ${sent.status}`);
  const done = await server.pollTransaction(sent.hash, { attempts: 30 });
  if (done.status !== 'SUCCESS') throw new Error(`${label} ${sent.hash} ended ${done.status}`);
  txs[label] = sent.hash;
  return done.returnValue;
}

const builder = async (kp: Keypair) =>
  new TransactionBuilder(await server.getAccount(kp.publicKey()), { fee: '1000000', networkPassphrase: PASS }).setTimeout(60);

/** A plain token transfer. It works the same whether or not the contract exists. */
async function pay(label: string, from: Keypair, to: string, amount: bigint) {
  await submit(label, from, (await builder(from)).addSacTransferOperation(to, Asset.native(), amount).build());
}

async function collect(label: string, signer: Keypair, i: Invoice): Promise<bigint> {
  const tx = (await builder(signer)).addOperation(collectOperation(i, FACTORY)).build();
  const value = await submit(label, signer, await server.prepareTransaction(tx) as typeof tx);
  return scValToNative(value as xdr.ScVal) as bigint;
}

const show = async (i: Invoice) => {
  const s = await readStatus(server, i, FACTORY, PASS);
  log(`   status: ${s.state}, received ${units(s.received)} of ${units(s.amount)} XLM, contract ${s.opened ? 'exists' : 'does not exist yet'}, to collect ${units(s.toCollect)}`);
  return s;
};

const [studio, customer, thief] = [Keypair.random(), Keypair.random(), Keypair.random()];
log('Funding three new testnet accounts with Friendbot: a studio, its customer and a thief…');
await Promise.all([studio, customer, thief].map(friendbot));
const start = (await server.getLatestLedger()).sequence;

const invoice: Invoice = {
  number: '0042', from: 'Estudio Nopal', to: 'Acme', concept: 'Brand design', token, payee: studio.publicKey(),
  due: Math.floor(Date.now() / 1000) + 14 * 24 * 3600,
  parts: [String(50n * XLM), String(50n * XLM)],
  secret: Buffer.from(crypto.getRandomValues(new Uint8Array(16))).toString('hex'),
};
const address = invoiceContract(invoice, FACTORY, PASS);
log(`\n1. The studio makes invoice 0042: 100 XLM, half now and half on delivery. No transaction, no fee.\n   address ${address}`);
const onChain = await server.simulateTransaction((await builder(studio)).addOperation(
  new Contract(FACTORY).call('address', termsToScVal(termsOf(invoice))),
).build());
if (!rpc.Api.isSimulationSuccess(onChain) || scValToNative(onChain.result!.retval) !== address) throw new Error('the factory gives another address');
log('   the factory contract gives the same address');

log('\n2. A thief edits the invoice on its way to the customer.');
const known: KnownPayee[] = [{ name: 'Estudio Nopal', payee: studio.publicKey() }];
const edited = { ...invoice, payee: thief.publicKey() };
const forged = invoiceContract(edited, FACTORY, PASS);
const checks = {
  original: checkInvoice(invoice, address, known, FACTORY, PASS).verdict,
  accountEdited: checkInvoice(edited, address, known, FACTORY, PASS).verdict,
  accountEditedAndAddressRedone: checkInvoice(edited, forged, known, FACTORY, PASS).verdict,
  sameButCustomerNeverPaidTheStudio: checkInvoice(edited, forged, [], FACTORY, PASS).verdict,
};
log(`   original invoice                                   -> ${checks.original}`);
log(`   account edited, same address                       -> ${checks.accountEdited}`);
log(`   account edited, address worked out again           -> ${checks.accountEditedAndAddressRedone}`);
log(`   the same, but the customer never paid this studio  -> ${checks.sameButCustomerNeverPaidTheStudio} (it can only warn)`);

log(`   on a call, the studio reads ${phoneCode(address)}; the forgery would need ${phoneCode(forged)}`);

log('\n3. The customer pays the first half. The invoice contract does not exist yet.');
const before = await show(invoice);
if (before.opened) throw new Error('the contract should not exist yet');
await pay('pay_first_half', customer, paymentAddress(address, 1), 50n * XLM);
const half = await show(invoice);

log('\n4. The thief tries to collect with their own account in the terms.');
const stolen = await collect('thief_collects_own_terms', thief, edited);
log(`   got ${units(stolen.toString())} XLM: those terms are another, empty address`);

log('\n5. The thief sends the collect for the real invoice. Anyone can.');
const sent = await collect('thief_collects_real_terms', thief, invoice);
const toStudio = await server.getEvents({ startLedger: start, filters: [{ type: 'contract', contractIds: [address] }], limit: 10 });
const paidTo = (scValToNative(toStudio.events[0]!.topic[1]!)) as string;
if (paidTo !== studio.publicKey()) throw new Error('the money went to another account');
log(`   ${units(sent.toString())} XLM went to the studio. The thief paid the fee.`);
const collected = await show(invoice);

log('\n6. The customer pays the second half and the studio collects it.');
await pay('pay_second_half', customer, paymentAddress(address, 2), 50n * XLM);
await collect('studio_collects', studio, invoice);
const after = await show(invoice);
const parts = await readParts(server, invoice, address, start);
for (const p of parts.parts) log(`   payment ${p.payment}: ${units(p.paid)} of ${units(p.amount)} XLM  ${p.transactions.join(' ')}`);
if (after.state !== 'paid' || stolen !== 0n) throw new Error('the run did not end as expected');

log('\nTransactions:');
for (const [k, v] of Object.entries(txs)) log(`   ${k.padEnd(26)} https://stellar.expert/explorer/testnet/tx/${v}`);
mkdirSync('demo-output', { recursive: true });
writeFileSync('demo-output/run.json', JSON.stringify({
  network: 'testnet', ranAt: new Date().toISOString(), factory: FACTORY, startLedger: start, invoice, address, forgedAddress: forged,
  checks, status: { before, half, collected, after }, parts, transactions: txs,
}, null, 2));
log('\nSaved demo-output/run.json');
