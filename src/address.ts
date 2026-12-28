// The address is the invoice: works out an invoice's address from its terms,
// with no network. Same result as `address(terms)` on the factory contract
// (contracts/factory). No Node APIs, so the pages use it too.
import {
  Address, StrKey, encodeMuxedContractAddress, hash, nativeToScVal, xdr,
} from '@stellar/stellar-sdk';

/** Factory on testnet, deployed 23 Dec 2026 (UTC). It has no owner and can't be changed. */
export const TESTNET_FACTORY = 'CC4LPNCU4H7CFBB7FIQQDAREGI5Y37JE2Z5HRUSAK4OYCRRKQBAS4QAK';

export interface Invoice {
  number: string;
  /** Who bills. A name typed by a person: only `payee` decides where the money goes. */
  from: string;
  /** Who pays. */
  to: string;
  concept: string;
  /** Token contract the invoice is billed in. */
  token: string;
  /** The account that gets the money. */
  payee: string;
  /** Due date, unix seconds. */
  due: number;
  /** One amount per payment, in the token's smallest unit. ["1000"] or ["500", "500"]. */
  parts: string[];
  /** Random hex, so nobody can guess the invoice from its address. */
  secret: string;
  /** The business's website, if it has one. The customer's page asks it whether `payee` is theirs. */
  website?: string;
}

/** What the contract hashes. */
export interface Terms {
  amount: bigint;
  details: Uint8Array;
  due: bigint;
  payee: string;
  token: string;
}

const utf8 = (s: string) => new TextEncoder().encode(s);

export function total(invoice: Invoice): bigint {
  return invoice.parts.reduce((sum, p) => sum + BigInt(p), 0n);
}

/** The exact text whose SHA-256 goes in the terms. An array, so the order is fixed. */
export function detailsText(i: Invoice): string {
  const text: unknown[] = ['memoless-invoice-1', i.number, i.from, i.to, i.concept, i.parts, i.secret];
  // Only when there is one, so invoices without a website keep the address they always had.
  if (i.website !== undefined) text.push(i.website);
  return JSON.stringify(text);
}

export function termsOf(i: Invoice): Terms {
  return { amount: total(i), details: hash(utf8(detailsText(i))), due: BigInt(i.due), payee: i.payee, token: i.token };
}

/** The terms as the contract's `Terms` struct: a map with its keys in alphabetical order. */
export function termsToScVal(t: Terms): xdr.ScVal {
  const entry = (key: string, val: xdr.ScVal) => new xdr.ScMapEntry({ key: nativeToScVal(key, { type: 'symbol' }), val });
  return xdr.ScVal.scvMap([
    entry('amount', nativeToScVal(t.amount, { type: 'i128' })),
    entry('details', nativeToScVal(t.details, { type: 'bytes' })),
    entry('due', nativeToScVal(t.due, { type: 'u64' })),
    entry('payee', Address.fromString(t.payee).toScVal()),
    entry('token', Address.fromString(t.token).toScVal()),
  ]);
}

/** The `C…` address of the contract that `maker` makes with this salt. Known before it exists. */
export function contractAddress(maker: string, salt: Uint8Array, networkPassphrase: string): string {
  const preimage = xdr.HashIdPreimage.envelopeTypeContractId(
    new xdr.HashIdPreimageContractId({
      networkId: hash(utf8(networkPassphrase)),
      contractIdPreimage: xdr.ContractIdPreimage.contractIdPreimageFromAddress(
        new xdr.ContractIdPreimageFromAddress({ address: Address.fromString(maker).toScAddress(), salt }),
      ),
    }),
  );
  return StrKey.encodeContract(hash(preimage.toXdr()));
}

/** The `C…` address a factory gives to these terms. */
export function addressOfTerms(terms: Terms, factory: string, networkPassphrase: string): string {
  return contractAddress(factory, hash(termsToScVal(terms).toXdr()), networkPassphrase);
}

export function invoiceContract(invoice: Invoice, factory: string, networkPassphrase: string): string {
  return addressOfTerms(termsOf(invoice), factory, networkPassphrase);
}

/** The `W…` address of one payment of the invoice. Payments count from 1. */
export function paymentAddress(contractId: string, payment: number): string {
  return encodeMuxedContractAddress(contractId, String(payment));
}
