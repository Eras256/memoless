import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";

const root = new URL("../../../", import.meta.url);
const llms = readFileSync(new URL("app/public/llms.txt", root), "utf8");
const readme = readFileSync(new URL("README.md", root), "utf8");
const docs = readme + ["JUDGES.md", "docs/how-it-works.md", "docs/evidence.md"].map((f) => readFileSync(new URL(f, root), "utf8")).join("\n");

test("the README, JUDGES.md and llms.txt name both factories, and llms.txt only cites what the README and its pages have", () => {
  const { factory, mainnet } = JSON.parse(readFileSync(new URL("spec/vectors.json", root), "utf8"));
  for (const text of [readme, readFileSync(new URL("JUDGES.md", root), "utf8"), llms]) for (const id of [factory, mainnet.factory]) assert.ok(text.includes(id), id);
  const cited = [...llms.matchAll(/explorer\/(?:testnet|public)\/(?:tx|contract)\/(\w+)|#i=([\w-]+)/g)].map((m) => m[1] ?? m[2]!);
  assert.ok(cited.length >= 8);
  for (const c of cited) assert.ok(docs.includes(c), `${c.slice(0, 12)}… isn't in the README or its pages`);
});

test("llms.txt only links to files the repo has, and llms-full.txt has every page the README links to", () => {
  for (const [, path] of llms.matchAll(/blob\/main\/([^)\s]+)/g)) assert.ok(existsSync(new URL(path!, root)), path);
  const full = readFileSync(new URL("app/src/app/llms-full.txt/route.ts", root), "utf8");
  for (const [, page] of readme.matchAll(/\]\(([\w/-]+\.md)[)#]/g)) assert.ok(full.includes(`"${page}"`), page);
});

test("the README has the example invoices the pages open", () => {
  const example = readFileSync(new URL("app/src/lib/example.ts", root), "utf8");
  const codes = [...example.matchAll(/"(eyJ[\w-]+)"/g)].map((m) => m[1]!);
  assert.equal(codes.length, 4);
  for (const c of codes) assert.ok(readme.includes(`#i=${c})`), `${c.slice(-12)} isn't in the README`);
});
