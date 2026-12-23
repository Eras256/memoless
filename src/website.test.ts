import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Keypair } from '@stellar/stellar-sdk';
import { askWebsite, websiteHost } from './website.ts';

const studio = Keypair.random().publicKey();
const thief = Keypair.random().publicKey();
const site = (file: unknown) => async () => file as { ACCOUNTS?: unknown };

test('reads the host out of what a person types', () => {
  for (const t of ['acme.com', ' ACME.com ', 'https://acme.com/about?x=1', 'http://acme.com']) assert.equal(websiteHost(t), 'acme.com');
  assert.equal(websiteHost('www.acme.com'), 'www.acme.com');
});

test('a lookalike in another alphabet does not read as the real one', () => {
  assert.match(websiteHost('аcme.com'), /^xn--/); // Cyrillic а
});

test('refuses what is not a public website', () => {
  for (const t of ['', 'acme', 'localhost', '127.0.0.1', '[::1]', 'acme.com:8080', 'user:pw@acme.com', 'javascript:alert(1)', 'a b.com']) {
    assert.throws(() => websiteHost(t), /isn't a website/, t);
  }
});

test('says whether the website lists the account', async () => {
  assert.deepEqual(await askWebsite('acme.com', studio, site({ ACCOUNTS: [studio] })), { host: 'acme.com', answer: 'listed' });
  assert.equal((await askWebsite('acme.com', thief, site({ ACCOUNTS: [studio] }))).answer, 'not_listed');
});

test('tries acme.com and www.acme.com, and nothing else', async () => {
  const asked: string[] = [];
  const onWww = async (host: string) => {
    asked.push(host);
    if (host !== 'www.acme.com') throw new Error('redirect');
    return { ACCOUNTS: [studio] };
  };
  assert.deepEqual(await askWebsite('acme.com', studio, onWww), { host: 'www.acme.com', answer: 'listed' });
  assert.deepEqual(asked, ['acme.com', 'www.acme.com']);
});

test('never says yes to a file it cannot use', async () => {
  for (const f of [{}, { ACCOUNTS: [] }, { ACCOUNTS: studio }, { ACCOUNTS: null }]) {
    assert.equal((await askWebsite('acme.com', studio, site(f))).answer, 'no_list');
  }
  // The whole account has to be there, not a piece of it.
  assert.equal((await askWebsite('acme.com', studio, site({ ACCOUNTS: [studio.slice(0, 20), `${studio} `, [studio]] }))).answer, 'not_listed');
  assert.equal((await askWebsite('acme.com', studio, async () => { throw new TypeError('Failed to fetch'); })).answer, 'unreadable');
});
