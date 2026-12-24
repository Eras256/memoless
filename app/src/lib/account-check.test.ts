import assert from "node:assert/strict";
import { test } from "node:test";
import { Keypair } from "@stellar/stellar-sdk";
import { paidBefore, readAccount } from "./account-check.ts";

const key = Keypair.random();
const account = key.publicKey();

test("reads an account the way an email breaks it", () => {
  for (const t of [account, ` ${account}\n`, account.toLowerCase(), account.replace(/(.{14})/g, "$1\n"), `\u200b${account}`]) {
    assert.equal(readAccount(t), account);
  }
});

test("one wrong letter, a cut account or an invoice's address is not an account", () => {
  const wrong = account.slice(0, 20) + (account[20] === "A" ? "B" : "A") + account.slice(21);
  assert.throws(() => readAccount(wrong), /wrong letter/);
  assert.throws(() => readAccount(account.slice(0, 40)), /incomplete/);
  assert.throws(() => readAccount(`${account.slice(0, 6)}...${account.slice(-6)}`), /isn't a Stellar account/);
  assert.throws(() => readAccount("CC4LPNCU4H7CFBB7FIQQDAREGI5Y37JE2Z5HRUSAK4OYCRRKQBAS4QAK"), /invoice link/);
  for (const t of ["", "acme.com"]) assert.throws(() => readAccount(t), /isn't a Stellar account/);
});

test("a secret key is refused, and the message doesn't repeat it", () => {
  assert.throws(() => readAccount(key.secret()), (e: Error) => /secret key/.test(e.message) && !e.message.includes(key.secret()));
});

test("says who was paid at that account from this device, once each", () => {
  const known = [
    { name: "Acme", payee: account },
    { name: "Acme", payee: account },
    { name: "Other", payee: Keypair.random().publicKey() },
  ];
  assert.deepEqual(paidBefore(account, known), ["Acme"]);
  assert.deepEqual(paidBefore(account, []), []);
});
