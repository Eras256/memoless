import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  Account, Address, Keypair, Networks, SorobanDataBuilder, StrKey, buildAuthorizationEntryPreimage, hash, scValToNative, xdr, type Transaction, type rpc,
} from '@stellar/stellar-sdk';
import { TESTNET_FACTORY, addressOfTerms, invoiceContract, paymentAddress, type Invoice, type Terms } from './address.ts';
import { GUARD_WASM, Refused, approvedAmong, changeKey, payInvoice, readGuard, refusalIn, withoutAsking, type Payer } from './guard.ts';

// An account we made on testnet on 28 Dec 2026, and what the network wrote down when it refused a fake invoice (transaction be207f15…).
const GUARD = 'CDHKKYROYRJCGSHQ3JT2PL7IP5OWB6IBNP5W2RTHJCIBLZS4BOJ6CB6W';
const REFUSAL =
  'AAAAAAAAAAAAAAAB15KLcsJwPM/q9+uf9O9NUEpVqLl5/JtFDqLIQrTRzmEAAAACAAAAAAAAAAIAAAAPAAAABWVycm9yAAAAAAAAAgAAAAkAAAAGAAAAEAAAAAEAAAADAAAADgAAAChmYWlsZWQgYWNjb3VudCBhdXRoZW50aWNhdGlvbiB3aXRoIGVycm9yAAAAEgAAAAHOpWIuxFIjSPDaZ6ev6H9dYPkBa/ttRmdIkBXmXAuT4QAAAAIAAAAAAAAAAg==';
// The same account as testnet keeps it: its code, its owner, the key that pays and the factory.
const INSTANCE =
  'AAAABgAAAAAAAAABzqViLsRSI0jw2menr+h/XWD5AWv7bUZnSJAV5lwLk+EAAAAUAAAAAQAAABMAAAAA67ge3tGK4lU4bFDgBBrwfii814eyK2qgWtoqO99Oz2wAAAABAAAAAwAAABAAAAABAAAAAQAAAA8AAAAHRmFjdG9yeQAAAAASAAAAAbi3tFTh/iKEPyohAYIkMjuN/STWenjSQFcdgUYqgEEuAAAAEAAAAAEAAAABAAAADwAAAANLZXkAAAAADQAAACAZxZPUrAF65RkVPa+E72ZQI2cNfkz1zyVkentgOwE83AAAABAAAAABAAAAAQAAAA8AAAAFT3duZXIAAAAAAAASAAAAAAAAAAAxw0HTX9OdiN6N7XtLyNW4zywvRC9ZbqRkiILJ07VfqQ==';

const key = Keypair.random();
const sender = Keypair.random();
const payer: Payer = { guard: GUARD, sign: (payload) => key.sign(payload), sender: sender.publicKey() };
const invoice: Invoice = {
  number: '0042', from: 'Estudio Nopal', to: 'Acme', concept: 'Brand design', token: 'CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC',
  payee: Keypair.random().publicKey(), due: 1_800_000_000, parts: ['300', '700'], secret: 'ad30f333ca667d9cc83ac6b1878bd50e',
};

/** The recorded answer, with another error in it: type 0 is the contract's own, 5 is a wrong signature. */
function refusal(type: number, code: number): xdr.DiagnosticEvent {
  const bytes = Buffer.from(REFUSAL, 'base64');
  bytes.writeUInt32BE(type, bytes.length - 8);
  bytes.writeUInt32BE(code, bytes.length - 4);
  return xdr.DiagnosticEvent.fromXdr(bytes);
}

/** RPC that asks the account to sign whatever it is shown, and then says yes, or fails with these events. */
function network(refused?: xdr.DiagnosticEvent[]) {
  let asked = 0;
  return {
    getAccount: async () => new Account(sender.publicKey(), '7'),
    simulateTransaction: async (tx: Transaction) => {
      const op = tx.operations[0];
      if (op?.type !== 'invokeHostFunction' || op.func.type !== 'hostFunctionTypeInvokeContract') throw new Error('not a contract call');
      const common = { _parsed: true, id: '1', latestLedger: 1_000, events: refused ?? [] };
      if (++asked === 2 && refused) return { ...common, error: 'HostError: Error(Auth, InvalidAction)' };
      const auth = new xdr.SorobanAuthorizationEntry({
        credentials: xdr.SorobanCredentials.sorobanCredentialsAddress(new xdr.SorobanAddressCredentials({
          address: Address.fromString(GUARD).toScAddress(), nonce: 5n, signatureExpirationLedger: 0, signature: xdr.ScVal.scvVoid(),
        })),
        rootInvocation: new xdr.SorobanAuthorizedInvocation({
          function: xdr.SorobanAuthorizedFunction.sorobanAuthorizedFunctionTypeContractFn(op.func.value), subInvocations: [],
        }),
      });
      return { ...common, minResourceFee: '100', transactionData: new SorobanDataBuilder(), result: { auth: [auth], retval: xdr.ScVal.scvVoid() } };
    },
  } as unknown as rpc.Server;
}
const pay = (server: rpc.Server, part?: number) => payInvoice(server, payer, invoice, TESTNET_FACTORY, Networks.TESTNET, part);

test('the account we make is the one this repo builds and testnet runs', () => {
  assert.match(readFileSync(new URL('../contracts/testnet.sha256', import.meta.url), 'utf8'), new RegExp(`^${GUARD_WASM}  .*memoless_guard\\.wasm$`, 'm'));
});

test("the key signs one part, to the invoice's own address, with the invoice's terms", async () => {
  const address = invoiceContract(invoice, TESTNET_FACTORY, Networks.TESTNET);
  const op = (await pay(network(), 2)).operations[0];
  assert.ok(op?.type === 'invokeHostFunction' && op.func.type === 'hostFunctionTypeInvokeContract');
  assert.deepEqual(op.func.value.args.map((a) => scValToNative(a) as unknown), [GUARD, paymentAddress(address, 2), 700n]);

  const entry = op.auth?.[0];
  assert.ok(entry && entry.credentials.type === 'sorobanCredentialsAddress');
  const { signature, signatureExpirationLedger } = entry.credentials.value;
  const proof = scValToNative(signature) as { signature: Uint8Array; terms: Terms };
  assert.equal(addressOfTerms(proof.terms, TESTNET_FACTORY, Networks.TESTNET), address);
  const signed = hash(buildAuthorizationEntryPreimage(entry, signatureExpirationLedger, Networks.TESTNET).toXdr());
  assert.equal(key.verify(signed, proof.signature), true);
  assert.equal(signatureExpirationLedger, 1_060);
});

test('says why the account refused, and nothing is sent', async () => {
  const reasons = [1, 2, 3, 4].map((code) => refusalIn([refusal(0, code)], GUARD));
  assert.deepEqual(reasons, ['not_a_payment', 'unknown_business', 'not_this_invoice', 'more_than_billed']);
  assert.equal(refusalIn([refusal(5, 2)], GUARD), 'wrong_key');
  await assert.rejects(pay(network([refusal(0, 2)])), (e) => e instanceof Refused && e.reason === 'unknown_business');
});

test('an error that is not the account saying no is not called a refusal', async () => {
  // Another account's answer, and a network that ran out of resources.
  assert.equal(refusalIn([refusal(0, 2)], TESTNET_FACTORY), undefined);
  assert.equal(refusalIn([refusal(7, 0)], GUARD), undefined);
  await assert.rejects(pay(network([])), (e) => !(e instanceof Refused));
  await assert.rejects(pay(network(), 3), /no payment number 3/);
});

test("reads who owns an account and who pays from it, and doesn't trust another contract's word", async () => {
  const holding = (...found: xdr.LedgerEntryData[]) => ({ getLedgerEntries: async () => ({ entries: found.map((val) => ({ val })) }) }) as unknown as rpc.Server;
  const real = xdr.LedgerEntryData.fromXdr(INSTANCE, 'base64');
  assert.deepEqual(await readGuard(holding(real), GUARD), {
    owner: 'GAY4GQOTL7JZ3CG6RXWXWS6I2W4M6LBPIQXVS3VEMSEIFSOTWVP2SCSN',
    key: 'GAM4LE6UVQAXVZIZCU627BHPMZICGZYNPZGPLTZFMR5HWYB3AE6NZW3P',
    factory: TESTNET_FACTORY,
  });
  // One byte away: code that isn't ours can say anything about its owner.
  const bytes = Buffer.from(INSTANCE, 'base64');
  const at = bytes.indexOf(Buffer.from(GUARD_WASM, 'hex'));
  bytes.writeUInt8(bytes.readUInt8(at) ^ 1, at);
  assert.equal(await readGuard(holding(xdr.LedgerEntryData.fromXdr(bytes)), GUARD), 'other');
  assert.equal(await readGuard(holding(), GUARD), 'missing');
});

test('only the businesses the network still has as approved come back', async () => {
  const [one, two] = [Keypair.random().publicKey(), Keypair.random().publicKey()];
  const server = { getLedgerEntries: async (...keys: xdr.LedgerKey[]) => ({ entries: [{ key: keys[1]! }] }) } as unknown as rpc.Server;
  assert.deepEqual([...(await approvedAmong(server, GUARD, [one, two]))], [two]);
  // With nobody to ask about, it asks nothing.
  assert.equal((await approvedAmong({} as rpc.Server, GUARD, [])).size, 0);
});

test('the owner hands the paying over to a key, not to an account', () => {
  const op = changeKey(GUARD, key.publicKey()).body;
  assert.ok(op.type === 'invokeHostFunction' && op.value.hostFunction.type === 'hostFunctionTypeInvokeContract');
  const { functionName, args } = op.value.hostFunction.value;
  assert.deepEqual([String(functionName), args.map((a) => scValToNative(a) as unknown)], ['change_key', [Uint8Array.from(StrKey.decodeEd25519PublicKey(key.publicKey()))]]);
});

test('a payment sent without asking carries what the network needs to run the check, and refuse it', async () => {
  // The second question, which would stop it here, is never made.
  const server = network([refusal(0, 2)]);
  const to = paymentAddress(invoiceContract(invoice, TESTNET_FACTORY, Networks.TESTNET), 1);
  const envelope = (await withoutAsking(server, payer, invoice, to, 300n, TESTNET_FACTORY, Networks.TESTNET)).toEnvelope();
  assert.ok(envelope.type === 'envelopeTypeTx' && envelope.value.tx.ext.type === 'sorobanData');
  assert.equal(envelope.value.tx.fee, 3_000_000);
  const { readOnly, readWrite } = envelope.value.tx.ext.value.resources.footprint;
  const names = [readOnly, readWrite].map((keys) => keys.map((k) => (k.type === 'contractData' ? (scValToNative(k.value.key) as string[])[0] : k.type)));
  assert.deepEqual(names, [['Business'], ['Paid']]);
});
