import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { extractBaseAddress } from '@stellar/stellar-sdk';
import { checkBeforePaying } from './before-paying.ts';
import type { WebsiteAnswer } from './website.ts';

const file = (path: string) => fileURLToPath(new URL(`../${path}`, import.meta.url));
const readme = readFileSync(file('README.md'), 'utf8');
/** The invoice links the README gives the judges, by their text. */
const link = (text: string) => readme.split(`[${text}](`)[1]!.split(')')[0]!;
const edited = link('Open an edited invoice');
const real = link('the same invoice untouched');
const says = (answer: WebsiteAnswer) => async (host: string) => ({ host, answer });

test('an edited invoice is "stop", with nothing to pay, even from a business paid before', async () => {
  const { invoice } = await checkBeforePaying(edited);
  for (const paidBefore of [[], [{ name: invoice.from, payee: invoice.payee }]]) {
    const { answer, verdict, payTo } = await checkBeforePaying(edited, { paidBefore });
    assert.deepEqual([answer, verdict, payTo], ['stop', 'changed', []]);
  }
});

test('the real one is "ask" the first time and "ok" after, with an address for each payment', async () => {
  const first = await checkBeforePaying(real);
  assert.deepEqual([first.answer, first.website, first.payTo.length], ['ask', null, 2]);
  for (const to of first.payTo) assert.equal(extractBaseAddress(to), first.address);
  const paidBefore = [{ name: first.invoice.from, payee: first.invoice.payee }];
  assert.equal((await checkBeforePaying(real, { paidBefore })).answer, 'ok');
  // Only the code, without the page.
  assert.deepEqual(await checkBeforePaying(real.split('#i=')[1]!), first);
});

test('a perfect forgery is "stop" when the website on it lists other accounts, and a yes is never "ok"', async () => {
  const forged = link('Open a perfect forgery');
  const stop = await checkBeforePaying(forged, { ask: says('not_listed') });
  assert.deepEqual([stop.answer, stop.verdict, stop.payTo], ['stop', 'new_account', []]);
  for (const a of ['listed', 'no_list', 'unreadable'] as const) assert.equal((await checkBeforePaying(forged, { ask: says(a) })).answer, 'ask');
  await assert.rejects(checkBeforePaying('https://example.com/pay'), /cut or damaged/);
});

test('the example in the README is the one in examples/, and it runs', () => {
  const path = 'examples/check-before-paying.mjs';
  const code = readFileSync(file(path), 'utf8');
  assert.ok(readme.includes(`\`\`\`js\n${code}\`\`\``));
  const run = (invoice: string) => execFileSync(process.execPath, [file(path), invoice], { encoding: 'utf8' });
  assert.equal(run(edited), "Don't pay it.\n");
  assert.match(run(real), /^First payment to Estudio Nopal\. Call them/);
});
