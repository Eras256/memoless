import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { MAINNET_FACTORY, MAINNET_INVOICE, MAINNET_MORE, MAINNET_PASSPHRASE, MAINNET_RUN } from "./mainnet.ts";

const root = new URL("../../../", import.meta.url);

test("the mainnet page shows the invoices in spec/vectors.json", () => {
  const { mainnet, mainnet_more: more } = JSON.parse(readFileSync(new URL("spec/vectors.json", root), "utf8"));
  assert.deepEqual(MAINNET_INVOICE, mainnet.invoice);
  assert.deepEqual(MAINNET_MORE.map((m) => m.invoice), more.map((m: { invoice: unknown }) => m.invoice));
  assert.equal(MAINNET_FACTORY, mainnet.factory);
  assert.equal(MAINNET_PASSPHRASE, mainnet.network);
});

test("the mainnet page links to the transactions docs/evidence.md has", () => {
  const evidence = readFileSync(new URL("docs/evidence.md", root), "utf8");
  for (const hash of [...Object.values(MAINNET_RUN), ...MAINNET_MORE.flatMap((m) => m.run.map((r) => r.hash))]) assert.ok(evidence.includes(`/public/tx/${hash}`), hash);
});
