import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Invoice } from './address.ts';
import { answerOf, websiteToAsk } from './answer.ts';
import type { Verdict } from './check.ts';
import type { WebsiteAnswer } from './website.ts';

const check = (verdict: Verdict) => ({ verdict, expected: 'C1' });
const says = (answer: WebsiteAnswer) => ({ host: 'nopal.studio', answer });

test('a first payment is never "ok", whatever the website says, and a website that says no stops it', () => {
  assert.equal(answerOf(check('new_account'), null), 'ask');
  for (const a of ['listed', 'no_list', 'unreadable'] as const) assert.equal(answerOf(check('new_account'), says(a)), 'ask');
  assert.equal(answerOf(check('new_account'), says('not_listed')), 'stop');
  assert.equal(answerOf(check('ok'), null), 'ok');
  // An edited invoice, or another account under a known name, stops even if a website says yes.
  for (const v of ['changed', 'other_account'] as const) for (const w of [null, says('listed')]) assert.equal(answerOf(check(v), w), 'stop');
});

test('only a first payment to a G account asks the website on the invoice', () => {
  const invoice = { payee: 'GABC', website: 'nopal.studio' } as Invoice;
  assert.equal(websiteToAsk(invoice, check('new_account')), 'nopal.studio');
  assert.equal(websiteToAsk({ ...invoice, payee: 'CABC' }, check('new_account')), undefined);
  for (const v of ['ok', 'changed', 'other_account'] as const) assert.equal(websiteToAsk(invoice, check(v)), undefined);
});
