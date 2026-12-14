// Day-1 check: pay a W (muxed contract) address on testnet and read the id back
// from the SAC transfer event. Usage:
//   STELLAR_SECRET=S... RECEIVER=C... INVOICE_ID=1001 node scripts/check-w-transfer.mjs
// The secret only signs a testnet transaction; it is never printed.
import {
  rpc, Keypair, TransactionBuilder, Asset, Networks, Address,
  encodeMuxedContractAddress, nativeToScVal, scValToNative,
} from '@stellar/stellar-sdk';

const RPC_URL = process.env.RPC_URL ?? 'https://soroban-testnet.stellar.org';
const { STELLAR_SECRET, RECEIVER } = process.env;
const INVOICE_ID = process.env.INVOICE_ID ?? '1001';
if (!STELLAR_SECRET || !RECEIVER) {
  console.error('Set STELLAR_SECRET (testnet) and RECEIVER (a C... contract id).');
  process.exit(1);
}

const server = new rpc.Server(RPC_URL);
const payer = Keypair.fromSecret(STELLAR_SECRET);
const asset = Asset.native();
const sac = asset.contractId(Networks.TESTNET);
const w = encodeMuxedContractAddress(RECEIVER, INVOICE_ID);

async function pay(destination, stroops) {
  const account = await server.getAccount(payer.publicKey());
  const tx = new TransactionBuilder(account, { fee: '1000000', networkPassphrase: Networks.TESTNET })
    .addSacTransferOperation(destination, asset, stroops)
    .setTimeout(60)
    .build();
  tx.sign(payer);
  const sent = await server.sendTransaction(tx);
  if (sent.status === 'ERROR') throw new Error(`send failed for ${destination}`);
  for (let i = 0; i < 30; i++) {
    const r = await server.getTransaction(sent.hash);
    if (r.status === 'SUCCESS') return { hash: sent.hash, ledger: r.ledger };
    if (r.status === 'FAILED') throw new Error(`tx ${sent.hash} failed`);
    await new Promise((ok) => setTimeout(ok, 1500));
  }
  throw new Error(`tx ${sent.hash} not found after 45 s`);
}

console.log(`invoice ${INVOICE_ID} -> ${w}`);
const toW = await pay(w, '10000000'); // 1 XLM to the invoice address
const toC = await pay(RECEIVER, '5000000'); // 0.5 XLM straight to the contract, no id

// The receiving contract never runs: the SAC reports the id in its transfer event.
const events = await server.getEvents({
  startLedger: toW.ledger,
  endLedger: toC.ledger + 1,
  filters: [{
    type: 'contract',
    contractIds: [sac],
    topics: [[
      nativeToScVal('transfer', { type: 'symbol' }).toXDR('base64'),
      '*',
      Address.fromString(RECEIVER).toScVal().toXDR('base64'),
      '**',
    ]],
  }],
  limit: 20,
});

const ours = new Set([toW.hash, toC.hash]);
for (const e of events.events.filter((x) => ours.has(x.txHash))) {
  const data = scValToNative(e.value);
  const id = typeof data === 'object' && data !== null && 'to_muxed_id' in data ? String(data.to_muxed_id) : null;
  const amount = String(id ? data.amount : data);
  console.log(JSON.stringify({ tx: e.txHash, ledger: e.ledger, to: String(scValToNative(e.topic[2])), amount, to_muxed_id: id }));
}
