import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { MAINNET_FACTORY, MAINNET_INVOICE, MAINNET_PASSPHRASE, MAINNET_RUN, mainnetAddress, mainnetPaymentAddress } from "./mainnet.ts";

const root = new URL("../../../", import.meta.url);

test("the mainnet page shows the invoice in spec/vectors.json, at the same address", () => {
  const { mainnet } = JSON.parse(readFileSync(new URL("spec/vectors.json", root), "utf8"));
  assert.deepEqual(MAINNET_INVOICE, mainnet.invoice);
  assert.equal(MAINNET_FACTORY, mainnet.factory);
  assert.equal(MAINNET_PASSPHRASE, mainnet.network);
  assert.equal(mainnetAddress(), mainnet.address);
  assert.equal(mainnetPaymentAddress(), mainnet.payments[0]);
});

test("the mainnet page links to the transactions the README has", () => {
  const readme = readFileSync(new URL("README.md", root), "utf8");
  for (const hash of Object.values(MAINNET_RUN)) assert.ok(readme.includes(`/public/tx/${hash}`), hash);
});
