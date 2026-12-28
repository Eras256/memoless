import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Networks, StrKey, xdr, type rpc } from '@stellar/stellar-sdk';
import { TESTNET_FACTORY, contractAddress } from './address.ts';
import { ADVANCE_WASM, dealMatches, readDeal, type Deal } from './advance.ts';

// A contract we made on testnet on 28 Dec 2026 (transaction 66c02864…), after its invoice was paid and shared out.
const CONTRACT = 'CCYUGQSP7NKMQ4LNFMGI6HPGCG63WIX7ORGIO2VT3MMYZ7EMF37QQPUE';
const INVOICE = 'CCWQUDM5NWMMUWM4LOJ25P5XYQQDBJRQU2H7STTD7AWEK6QDPPPLRDVF';
const BUSINESS = 'GASHKE2CEX2PSEMODZ5PC6XXUDJTURE6RPPXJOP34NCFKIZGYAXZICRV';
const SALT = 'ce90b550882eb24654e1277a49961524044408d3991de1c5252496817dc8f853';
const ENTRY =
  'AAAABgAAAAAAAAABsUNCT/tUyHFtKwyPHeYRvbsi/3RMh2qz2xmM/Iwu/wgAAAAUAAAAAQAAABMAAAAAFhzQLd8RxPnTrAQfdAKGDMbsS0F2WnrcAi/cfi2LeuEAAAABAAAAAwAAABAAAAABAAAAAQAAAA8AAAAERGVhbAAAABEAAAABAAAABwAAAA8AAAAIYnVzaW5lc3MAAAASAAAAAAAAAAAkdRNCJfT5EY4eevF696DTOkSei990ufvjRFUjJsAvlAAAAA8AAAAHZmFjdG9yeQAAAAASAAAAAbi3tFTh/iKEPyohAYIkMjuN/STWenjSQFcdgUYqgEEuAAAADwAAAAZmdW5kZXIAAAAAABIAAAAAAAAAADvdcod/kQalnSlSpAbDN1hlQFOYLIW+rLQqogBLIHRnAAAADwAAAAtmdW5kZXJfZ2V0cwAAAAAKAAAAAAAAAAAAAAAABamVwAAAAA8AAAAHaW52b2ljZQAAAAASAAAAAa0KDZ1tmMpZnFuTrr+3xCAwpjCmj/lOY/gsRXoDe964AAAADwAAAAVwcmljZQAAAAAAAAoAAAAAAAAAAAAAAAAFXUqAAAAADwAAAAV0ZXJtcwAAAAAAABEAAAABAAAABQAAAA8AAAAGYW1vdW50AAAAAAAKAAAAAAAAAAAAAAAABfXhAAAAAA8AAAAHZGV0YWlscwAAAAANAAAAICFojrXJSIywBCm33wm4at5Mxmlw8l5CUhmFB4WHdh/1AAAADwAAAANkdWUAAAAABQAAAABrWij0AAAADwAAAAVwYXllZQAAAAAAABIAAAABsUNCT/tUyHFtKwyPHeYRvbsi/3RMh2qz2xmM/Iwu/wgAAAAPAAAABXRva2VuAAAAAAAAEgAAAAHXkotywnA8z+r365/0701QSlWouXn8m0UOoshCtNHOYQAAABAAAAABAAAAAQAAAA8AAAAJRnVuZGVyR290AAAAAAAACgAAAAAAAAAAAAAAAAWplcAAAAAQAAAAAQAAAAEAAAAPAAAABVN0YXRlAAAAAAAAAwAAAAE=';

/** RPC with one answer: this ledger entry, or none. */
const answers = (entry: string | null) =>
  ({ getLedgerEntries: async () => ({ entries: entry ? [{ val: xdr.LedgerEntryData.fromXdr(entry, 'base64') }] : [] }) }) as unknown as rpc.Server;
const read = async () => (await readDeal(answers(ENTRY), CONTRACT)) as Deal;
const other = StrKey.encodeContract(Buffer.alloc(32, 7));

test('the code we look for is the one this repo builds and testnet runs', () => {
  assert.match(readFileSync(new URL('../contracts/testnet.sha256', import.meta.url), 'utf8'), new RegExp(`^${ADVANCE_WASM}  .*memoless_advance\\.wasm$`, 'm'));
});

test('the contract gets the address we worked out before making it', () => {
  assert.equal(contractAddress(BUSINESS, Buffer.from(SALT, 'hex'), Networks.TESTNET), CONTRACT);
  assert.notEqual(contractAddress(BUSINESS, Buffer.from(SALT, 'hex'), Networks.PUBLIC), CONTRACT);
});

test('reads who pays early, how much and what they got from the ledger', async () => {
  const deal = await read();
  assert.equal(deal.business, BUSINESS);
  assert.deepEqual([deal.price, deal.funderGets, deal.funderGot, deal.state], [90_000_000n, 95_000_000n, 95_000_000n, 'funded']);
  assert.equal(deal.invoice, INVOICE);
});

test('a contract that is not there, or whose code is not ours, says nothing', async () => {
  assert.equal(await readDeal(answers(null), CONTRACT), 'missing');
  // The same entry with one byte of the code hash changed.
  const hash = Buffer.from(ADVANCE_WASM, 'hex');
  const bytes = Buffer.from(ENTRY, 'base64');
  bytes[bytes.indexOf(hash)]! ^= 1;
  assert.equal(await readDeal(answers(bytes.toString('base64')), CONTRACT), 'other');
});

test('it only matches its own invoice, with our factory', async () => {
  const deal = await read();
  const matches = (d: Deal, payee = CONTRACT, address = INVOICE) => dealMatches(d, payee, address, TESTNET_FACTORY, Networks.TESTNET);
  assert.equal(matches(deal), true);
  assert.equal(matches(deal, CONTRACT, other), false);
  assert.equal(matches(deal, other), false);
  // A factory of a thief's own, and terms that don't give the address the contract says.
  assert.equal(matches({ ...deal, factory: other }), false);
  assert.equal(matches({ ...deal, terms: { ...deal.terms, amount: deal.terms.amount + 1n } }), false);
  assert.equal(matches({ ...deal, terms: { ...deal.terms, payee: other } }), false);
});
