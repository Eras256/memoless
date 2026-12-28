// A customer's account that refuses fake invoices (contracts/guard). The key that pays
// can only pay invoices of the businesses the account's owner approved, and the network
// makes sure, not a page. Testnet only.
import {
  Account, Address, Contract, Operation, StrKey, TransactionBuilder, authorizeEntry, nativeToScVal, rpc, scValToNative, xdr, type Transaction,
} from '@stellar/stellar-sdk';
import { invoiceContract, paymentAddress, termsOf, termsToScVal, type Invoice } from './address.ts';
import { whenBusy } from './status.ts';

/** SHA-256 of the contract's code. Same bytes as contracts/testnet.sha256, checked by a test. */
export const GUARD_WASM = 'ebb81eded18ae255386c50e0041af07e28bcd787b22b6aa05ada2a3bdf4ecf6c';

/** Why the account said no. The first four are the contract's errors, 1 to 4. */
const REFUSALS = ['not_a_payment', 'unknown_business', 'not_this_invoice', 'more_than_billed'] as const;
export type Refusal = (typeof REFUSALS)[number] | 'wrong_key';

export class Refused extends Error {
  readonly reason: Refusal;
  constructor(reason: Refusal) {
    super(`The account refused this payment: ${reason}`);
    this.name = 'Refused';
    this.reason = reason;
  }
}

/** Who pays, and with what. */
export interface Payer {
  /** The account that pays, a C… address. */
  guard: string;
  /** Signs 32 bytes with the key that pays. The key itself never comes in here. */
  sign: (payload: Uint8Array) => Uint8Array | Promise<Uint8Array>;
  /** The ordinary account that sends the transaction and pays its fee. */
  sender: string;
}

const address = (a: string) => nativeToScVal(a, { type: 'address' });
const bytes = (b: Uint8Array) => nativeToScVal(b, { type: 'bytes' });
const i128 = (n: bigint) => nativeToScVal(n, { type: 'i128' });

/** Makes the account. Its owner signs this. `key` is the G… of the key that pays. Its address is `contractAddress(owner, salt, …)`. */
export const makeGuard = (owner: string, key: string, factory: string, salt: Uint8Array) =>
  Operation.createCustomContract({
    address: Address.fromString(owner),
    wasmHash: Buffer.from(GUARD_WASM, 'hex'),
    salt: Buffer.from(salt),
    constructorArgs: [address(owner), bytes(StrKey.decodeEd25519PublicKey(key)), address(factory)],
  });

/** The owner signs these three. A business is approved once, by the account on its invoices. */
export const approveBusiness = (guard: string, business: string) => new Contract(guard).call('approve', address(business));
export const removeBusiness = (guard: string, business: string) => new Contract(guard).call('remove', address(business));
export const withdraw = (guard: string, token: string, to: string, amount: bigint) =>
  new Contract(guard).call('withdraw', address(token), address(to), i128(amount));

/** Moves money out of the account. The network runs it only if the account says yes. */
export const transfer = (guard: string, token: string, to: string, amount: bigint) =>
  new Contract(token).call('transfer', address(guard), address(to), i128(amount));

/** What the account asks for: a signature, and the terms it works the invoice's address out from. */
function proof(signature: Uint8Array, invoice: Invoice): xdr.ScVal {
  const entry = (key: string, val: xdr.ScVal) => new xdr.ScMapEntry({ key: nativeToScVal(key, { type: 'symbol' }), val });
  return xdr.ScVal.scvMap([entry('signature', bytes(signature)), entry('terms', termsToScVal(termsOf(invoice)))]);
}

/**
 * A call from the account, with the key's signature and the invoice's terms in it. The account
 * wasn't asked yet: `payInvoice` does that. `simulated` is what the network needs to run the rest.
 */
export async function signCall(server: rpc.Server, payer: Payer, invoice: Invoice, call: xdr.Operation, networkPassphrase: string) {
  const sender = await server.getAccount(payer.sender);
  const build = (operation: xdr.Operation) =>
    new TransactionBuilder(new Account(sender.accountId(), sender.sequenceNumber()), { fee: '1000000', networkPassphrase })
      .addOperation(operation)
      .setTimeout(120)
      .build();

  const draft = build(call);
  const simulated = await whenBusy(() => server.simulateTransaction(draft));
  if (rpc.Api.isSimulationError(simulated)) throw new Error(`The network can't make this payment: ${simulated.error}`);
  const entry = simulated.result?.auth[0];
  const operation = draft.operations[0];
  if (!entry || operation?.type !== 'invokeHostFunction') throw new Error("The network didn't ask this account for a signature.");
  const signed = await authorizeEntry(
    entry,
    async (_what, payload) => ({ signatureScVal: proof(await payer.sign(payload), invoice) }),
    simulated.latestLedger + 60, // about five minutes
    networkPassphrase,
  );
  return { transaction: build(Operation.invokeHostFunction({ func: operation.func, auth: [signed] })), simulated };
}

/** The account's own answer, among everything the network noted while it ran the call. */
export function refusalIn(events: xdr.DiagnosticEvent[], guard: string): Refusal | undefined {
  for (const { event } of events) {
    // ["failed account authentication with error", the account, the error]
    const said: unknown = scValToNative(event.body.value.data);
    if (!Array.isArray(said) || said.length !== 3 || said[1] !== guard) continue;
    const { type, code, errorType } = (said[2] ?? {}) as { type?: string; code?: number; errorType?: string };
    if (type === 'contract') return REFUSALS[(code ?? 0) - 1];
    if (errorType === 'sceCrypto') return 'wrong_key';
  }
  return undefined;
}

/**
 * Pays one part of an invoice from the account. Returns the transaction for the sender to sign and
 * send, or throws `Refused` when the account says no. Going around this function changes nothing:
 * the network asks the account again when the transaction arrives.
 */
export async function payInvoice(
  server: rpc.Server, payer: Payer, invoice: Invoice, factory: string, networkPassphrase: string, part = 1,
): Promise<Transaction> {
  const amount = invoice.parts[part - 1];
  if (amount === undefined) throw new Error(`This invoice has no payment number ${part}.`);
  const to = paymentAddress(invoiceContract(invoice, factory, networkPassphrase), part);
  const { transaction } = await signCall(server, payer, invoice, transfer(payer.guard, invoice.token, to, BigInt(amount)), networkPassphrase);
  const checked = await whenBusy(() => server.simulateTransaction(transaction));
  if (rpc.Api.isSimulationError(checked)) {
    const reason = refusalIn(checked.events, payer.guard);
    if (reason) throw new Refused(reason);
    throw new Error(`The network can't make this payment: ${checked.error}`);
  }
  return rpc.assembleTransaction(transaction, checked).build();
}
