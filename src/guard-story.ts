// What happens when everyone was fooled and the account itself says no. The whole story on
// testnet, with throwaway keys: a button on the home page, and `npm run demo:guard`.
import {
  Asset, Contract, Keypair, SorobanDataBuilder, TransactionBuilder, nativeToScVal, xdr, type rpc,
} from '@stellar/stellar-sdk';
import { contractAddress, invoiceContract, paymentAddress, type Invoice } from './address.ts';
import { approveBusiness, makeGuard, payInvoice, refusalIn, signCall, transfer, type Payer, type Refusal } from './guard.ts';
import { call, friendbot, sendAndWait } from './testnet.ts';

export interface StoryStep {
  key: 'fund' | 'account' | 'pay' | 'forged' | 'stolen' | 'left';
  text: string;
  /** Transactions to look at. */
  links?: { text: string; hash: string }[];
}

const XLM = 10_000_000n;
const hex = (b: Uint8Array) => Array.from(b, (n) => n.toString(16).padStart(2, '0')).join('');

/** One thing the account keeps, by name: a business it approved, or what it paid to an invoice. */
const kept = (guard: string, name: string, of: string) =>
  xdr.LedgerKey.contractData(new xdr.LedgerKeyContractData({
    contract: new Contract(guard).address().toScAddress(),
    key: xdr.ScVal.scvVec([nativeToScVal(name, { type: 'symbol' }), nativeToScVal(of, { type: 'address' })]),
    durability: xdr.ContractDataDurability.persistent,
  }));

export async function runGuardStory(
  server: rpc.Server, factory: string, networkPassphrase: string, onStep: (step: StoryStep) => void,
): Promise<{ guard: string }> {
  const [owner, key, studio, thief] = [Keypair.random(), Keypair.random(), Keypair.random(), Keypair.random()];
  const salt = crypto.getRandomValues(new Uint8Array(32));
  const guard = contractAddress(owner.publicKey(), salt, networkPassphrase);
  const token = Asset.native().contractId(networkPassphrase);

  // The account's address is known before it is made, so its money can come at the same time.
  await Promise.all([owner, key, studio, thief].map((k) => k.publicKey()).concat(guard).map(friendbot));
  onStep({ key: 'fund', text: 'A studio, its customer and a thief got test money from Friendbot.' });

  const made = await call(server, networkPassphrase, owner, makeGuard(owner.publicKey(), key.publicKey(), factory, salt));
  const approved = await call(server, networkPassphrase, owner, approveBusiness(guard, studio.publicKey()));
  onStep({
    key: 'account',
    text: 'The customer made an account that only pays invoices, and approved the studio, once.',
    links: [{ text: 'The account', hash: made.hash }, { text: 'The approval', hash: approved.hash }],
  });

  const invoice = (number: string, payee: Keypair): Invoice => ({
    number, from: 'Test studio', to: 'Test customer', concept: 'Design work', token, payee: payee.publicKey(),
    due: Math.floor(Date.now() / 1000) + 7 * 86_400, parts: [String(10n * XLM)], secret: hex(crypto.getRandomValues(new Uint8Array(16))),
  });
  // The key that pays signs every payment. The sender only pays the network's fee.
  const from = (sender: Keypair): Payer => ({ guard, sign: (payload) => key.sign(payload), sender: sender.publicKey() });
  const pay = async (sender: Keypair, i: Invoice) => {
    const done = await sendAndWait(server, await payInvoice(server, from(sender), i, factory, networkPassphrase), sender);
    if (!done.ok) throw new Error(`Transaction ${done.hash} failed.`);
    return done.hash;
  };
  const [first, second] = [invoice('TEST-1', studio), invoice('TEST-2', studio)];
  const [one, two] = await Promise.all([pay(key, first), pay(owner, second)]);
  onStep({
    key: 'pay',
    text: 'The studio sent two invoices, each with its own address. The account paid both, with nothing new to approve.',
    links: [{ text: 'The first', hash: one }, { text: 'The second', hash: two }],
  });

  // A wallet would stop here: `payInvoice` throws. This sends the payment anyway, with the
  // resources worked out by hand, so that anyone can see the network refuse it.
  const refused = async (sender: Keypair, i: Invoice, to: string, expected: Refusal) => {
    const payment = transfer(guard, token, to, 10n * XLM);
    const { transaction, simulated } = await signCall(server, from(sender), i, payment, networkPassphrase);
    const data = new SorobanDataBuilder(simulated.transactionData.build());
    const { instructions, diskReadBytes, writeBytes } = data.build().resources;
    data
      .appendFootprint([kept(guard, 'Business', i.payee)], [kept(guard, 'Paid', invoiceContract(i, factory, networkPassphrase))])
      .setResources(instructions + 5_000_000, diskReadBytes + 20_000, writeBytes + 2_000)
      .setResourceFee(2_000_000);
    // The fee has to cover the resources too. What isn't used comes back.
    const tx = TransactionBuilder.cloneFrom(transaction, { fee: '3000000', networkPassphrase, sorobanData: data.build() }).build();
    const done = await sendAndWait(server, tx, sender);
    const why = refusalIn(done.events, guard);
    if (done.ok || (why && why !== expected)) throw new Error(`Transaction ${done.hash} should have been refused as ${expected}.`);
    return done.hash;
  };
  const forged = { ...second, payee: thief.publicKey() };
  const [fooled, stolen] = await Promise.all([
    refused(key, forged, paymentAddress(invoiceContract(forged, factory, networkPassphrase), 1), 'unknown_business'),
    refused(thief, second, thief.publicKey(), 'not_this_invoice'),
  ]);
  onStep({
    key: 'forged',
    text: "The thief sent an invoice with their own account on it. The customer believed it and signed. The network refused the payment: the account doesn't know that business.",
    links: [{ text: 'See it fail', hash: fooled }],
  });
  onStep({
    key: 'stolen',
    text: "Then the thief stole the key that pays, and sent the money to themselves. Refused too: that isn't an invoice.",
    links: [{ text: 'See it fail', hash: stolen }],
  });

  const left = BigInt((await server.getSACBalance(guard, Asset.native(), networkPassphrase)).balanceEntry?.amount ?? 0);
  if (left !== 9_980n * XLM) throw new Error("The account doesn't have what it should.");
  onStep({ key: 'left', text: 'The account had 10,000 test XLM and has 9,980: it only paid the two real invoices.' });
  return { guard };
}
