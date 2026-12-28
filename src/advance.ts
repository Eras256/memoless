// Getting paid early by someone the business already knows (contracts/advance). One contract per
// invoice: it is the invoice's payee, and when the customer pays it gives the funder their part
// first and the business the rest. Testnet only.
import { Address, Contract, Operation, StrKey, hash, nativeToScVal, scValToNative, xdr, type rpc } from '@stellar/stellar-sdk';
import { addressOfTerms, type Terms } from './address.ts';

/** SHA-256 of the contract's code. Same bytes as contracts/testnet.sha256, checked by a test. */
export const ADVANCE_WASM = '161cd02ddf11c4f9d3ac041f7402860cc6ec4b41765a7adc022fdc7e2d8b7ae1';

export interface Offer {
  business: string;
  /** The one account that can pay early. */
  funder: string;
  /** What the business gets now. */
  price: bigint;
  /** What the funder gets first when the customer pays. */
  funderGets: bigint;
  factory: string;
}

export interface Deal extends Offer {
  terms: Terms;
  /** The invoice's address, as the contract worked it out. */
  invoice: string;
  state: 'open' | 'funded' | 'cancelled';
  /** What the funder has received so far. */
  funderGot: bigint;
}

const STATES = ['open', 'funded', 'cancelled'] as const;

/** The address the contract will have. Known before it is made, so the invoice can name it as its payee. */
export function advanceAddress(business: string, salt: Uint8Array, networkPassphrase: string): string {
  const preimage = xdr.HashIdPreimage.envelopeTypeContractId(
    new xdr.HashIdPreimageContractId({
      networkId: hash(new TextEncoder().encode(networkPassphrase)),
      contractIdPreimage: xdr.ContractIdPreimage.contractIdPreimageFromAddress(
        new xdr.ContractIdPreimageFromAddress({ address: Address.fromString(business).toScAddress(), salt }),
      ),
    }),
  );
  return StrKey.encodeContract(hash(preimage.toXdr()));
}

/** Makes the contract. The business signs it: the contract refuses any other signature. */
export function makeAdvance(offer: Offer, terms: Terms, salt: Uint8Array) {
  const address = (a: string) => Address.fromString(a).toScVal();
  const i128 = (v: bigint) => nativeToScVal(v, { type: 'i128' });
  return Operation.createCustomContract({
    address: Address.fromString(offer.business),
    wasmHash: Buffer.from(ADVANCE_WASM, 'hex'),
    salt: Buffer.from(salt),
    constructorArgs: [
      address(offer.business), address(offer.funder), i128(offer.price), i128(offer.funderGets), address(offer.factory),
      i128(terms.amount), nativeToScVal(terms.details, { type: 'bytes' }), nativeToScVal(terms.due, { type: 'u64' }), address(terms.token),
    ],
  });
}

/** `fund` is for the funder, `cancel` for the business, and anyone can send `settle`. */
export const callAdvance = (contractId: string, what: 'fund' | 'cancel' | 'settle') => new Contract(contractId).call(what);

/**
 * What the network says of the contract an invoice pays to. 'missing' when there is none,
 * and 'other' when its code isn't ours: nothing it says can be trusted then.
 */
export async function readDeal(server: rpc.Server, contractId: string): Promise<Deal | 'missing' | 'other'> {
  const { entries } = await server.getLedgerEntries(new Contract(contractId).getFootprint());
  const entry = entries[0]?.val;
  if (entry?.type !== 'contractData') return 'missing';
  const instance = entry.value.val;
  if (instance.type !== 'scvContractInstance') return 'other';
  const { executable, storage } = instance.value;
  if (executable.type !== 'contractExecutableWasm' || String(executable.value) !== ADVANCE_WASM) return 'other';
  const kept = new Map((storage ?? []).map((e) => [String((scValToNative(e.key) as unknown[])[0]), scValToNative(e.val) as unknown]));
  const d = kept.get('Deal') as { business: string; funder: string; price: bigint; funder_gets: bigint; factory: string; terms: Terms; invoice: string };
  return {
    business: d.business, funder: d.funder, price: d.price, funderGets: d.funder_gets, factory: d.factory, terms: d.terms, invoice: d.invoice,
    state: STATES[Number(kept.get('State') ?? 0)]!,
    funderGot: (kept.get('FunderGot') as bigint | undefined) ?? 0n,
  };
}

/** Whether the contract is for this invoice and uses our factory. The address is the hash of the terms, so comparing it compares them all. */
export function dealMatches(deal: Deal, payee: string, address: string, factory: string, networkPassphrase: string): boolean {
  return (
    deal.factory === factory && deal.terms.payee === payee && deal.invoice === address &&
    addressOfTerms(deal.terms, factory, networkPassphrase) === address
  );
}
