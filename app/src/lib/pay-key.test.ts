import assert from "node:assert/strict";
import { test } from "node:test";
import { Keypair } from "@stellar/stellar-sdk";
import { accountFromHash, makePayKey, payKeyOf } from "./pay-key.ts";

const ACCOUNT = "CDHKKYROYRJCGSHQ3JT2PL7IP5OWB6IBNP5W2RTHJCIBLZS4BOJ6CB6W";
const OTHER = "CADQOBYHA4DQOBYHA4DQOBYHA4DQOBYHA4DQOBYHA4DQOBYHA4DQP5KR";
const wallet = Keypair.random().publicKey();

test("each wallet has its own key in each account, and the browser keeps it", () => {
  const kept = new Map<string, string>();
  globalThis.window = { localStorage: { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) } } as never;
  assert.equal(payKeyOf(ACCOUNT, wallet), null);
  const key = makePayKey(ACCOUNT, wallet).publicKey();
  assert.equal(makePayKey(ACCOUNT, wallet).publicKey(), key);
  assert.notEqual(makePayKey(ACCOUNT, Keypair.random().publicKey()).publicKey(), key);
  assert.notEqual(makePayKey(OTHER, wallet).publicKey(), key);
  assert.equal(payKeyOf(ACCOUNT, wallet)?.publicKey(), key);
  assert.equal(Object.keys(JSON.parse([...kept.values()][0]!)).length, 3);
});

test("a browser that stores nothing can still pay until the page closes", () => {
  const no = () => {
    throw new Error("no storage here");
  };
  globalThis.window = { localStorage: { getItem: () => null, setItem: no } } as never;
  const person = Keypair.random().publicKey();
  const key = makePayKey(ACCOUNT, person).publicKey();
  assert.equal(payKeyOf(ACCOUNT, person)?.publicKey(), key);
});

test("a link carries an account, and a key only when someone asks to pay with it", () => {
  assert.deepEqual(accountFromHash(`#a=${ACCOUNT}`), { address: ACCOUNT, key: null });
  assert.deepEqual(accountFromHash(`#a=${ACCOUNT}&k=${wallet}`), { address: ACCOUNT, key: wallet });
  // Cut, or something else in its place.
  assert.deepEqual(accountFromHash(`#a=${ACCOUNT}&k=${wallet.slice(0, -1)}`), { address: ACCOUNT, key: null });
  for (const hash of ["", "#", "#i=abc", `#a=${ACCOUNT.slice(0, -1)}`, `#a=${wallet}`]) assert.equal(accountFromHash(hash), null);
});
