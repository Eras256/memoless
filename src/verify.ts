// npm run verify: looks up every transaction this repo cites, and the code its contracts run,
// on Stellar's public servers. It signs nothing and needs no keys.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { rpc } from '@stellar/stellar-sdk';
import { TESTNET_FACTORY } from './address.ts';
import { TESTNET_RPC } from './chain.ts';

type Network = 'testnet' | 'public';
const HORIZON = { testnet: 'https://horizon-testnet.stellar.org', public: 'https://horizon.stellar.org' };
const RPC = { testnet: process.env.RPC_URL ?? TESTNET_RPC, public: 'https://mainnet.sorobanrpc.com' };

/** Sent so that the network would say no: the account that refuses fake invoices refused them. */
const REFUSED = [
  'be207f15db8a7bd3fcb9cdcb6ba3ecc16ed858c48c3ce6cd414db57d9ac06a7b',
  'e30d6e3876d8f29398207201b64aa2e112c89232624bef72f210ab47bc48b4a4',
  'd0055a384a9848ccb95023793ca2332bacefef10c328550bfeb2524f386787fe',
  '275ad4b5ec48abd51f26c33635e67437c11ca31dc3933eaa5851d8daa9ea90d1',
  '02369a9f19bec4eddbc3610a4ddc6df5b28ef886b8268c0da3a5e894a8d23169',
  '04c15feb16994b8990cfbbeac78a8fd41a437c25680db14393b6f2221928b37b',
  'edd423d37f54a4926280b0c8530e1e581f721e7ffdacc9466dc8edab49db87ca',
];

/** The contracts docs/evidence.md links, and the file each one was built to. */
const CONTRACTS: [Network, string, string][] = [
  ['testnet', TESTNET_FACTORY, 'memoless_factory'],
  ['testnet', 'CA6FCGCXC54NVUZTDC6HLBZJV6OZG7CZK5JTQXCTQVHPCFCFYKA3ZUZE', 'memoless_invoice'],
  ['testnet', 'CBKZK6UIRVILYCZLYJ2FMO2JGV6MFDCNWX4NPU7LO53XNQDFSKL54FAJ', 'memoless_advance'],
  ['testnet', 'CDHKKYROYRJCGSHQ3JT2PL7IP5OWB6IBNP5W2RTHJCIBLZS4BOJ6CB6W', 'memoless_guard'],
  ['testnet', 'CBPMC62R2FU6XCGXXRDXH6FLOE57CEH5V32ILQLN33IV5S7VX5HRFFSD', 'memoless_guard'],
  ['public', 'CCFXY2JMUQXXYTIO7FBTODK5HHR5JAZ7WQTCZXFKJKJXEZB3PMZWGDA4', 'memoless_factory'],
  ['public', 'CBIQCDUK3FPBLH67IAFFCXIQSBGOFPOU36J5DLEEEE4LNZEUUYMKNO3A', 'memoless_invoice'],
];

const root = new URL('../', import.meta.url);
const read = (file: string) => readFileSync(new URL(file, root), 'utf8');
const texts = ['README.md', 'JUDGES.md', ...readdirSync(new URL('docs/', root)).filter((f) => f.endsWith('.md')).map((f) => `docs/${f}`)];

const cited = new Map<string, { network: Network; file: string }>();
for (const file of texts) {
  for (const [, network, hash] of read(file).matchAll(/explorer\/(testnet|public)\/tx\/([0-9a-f]{64})/g)) {
    if (!cited.has(hash!)) cited.set(hash!, { network: network as Network, file });
  }
}

const problems: string[] = [];
const count = { testnet: { ok: 0, refused: 0 }, public: { ok: 0, refused: 0 } };

/** Public servers turn people away when they are busy, so a refusal is tried again. */
async function again<T>(look: () => Promise<T>): Promise<T> {
  for (let wait = 1; ; wait *= 2) {
    try {
      return await look();
    } catch (e) {
      if (wait > 4) throw e;
      await new Promise((r) => setTimeout(r, wait * 1000));
    }
  }
}

async function checkTransaction(hash: string, network: Network, file: string) {
  const answer = await again(async () => {
    const r = await fetch(`${HORIZON[network]}/transactions/${hash}`, { signal: AbortSignal.timeout(15_000) });
    if (!r.ok && r.status !== 404) throw new Error(`${HORIZON[network]} answered ${r.status}`);
    return r.ok ? ((await r.json()) as { successful: boolean }) : null;
  });
  const refused = REFUSED.includes(hash);
  if (!answer) problems.push(`${network} doesn't have ${hash}, cited in ${file}`);
  else if (answer.successful === refused) problems.push(`${hash}, cited in ${file}, ${refused ? 'should have failed' : 'failed'}`);
  else count[network][refused ? 'refused' : 'ok']++;
}

const built = new Map(read('contracts/testnet.sha256').trim().split('\n').map((l) => [l.replace(/^.*\/|\.wasm\s*$/g, ''), l.slice(0, 64)]));

async function checkContract(network: Network, id: string, name: string) {
  const wasm = await again(() => new rpc.Server(RPC[network]).getContractWasmByContractId(id));
  const hash = createHash('sha256').update(wasm).digest('hex');
  if (hash !== built.get(name)) problems.push(`${id} on ${network} runs ${hash}, not the ${name} in contracts/testnet.sha256`);
}

console.log(`Looking up ${cited.size} transactions and ${CONTRACTS.length} contracts on Stellar's public servers…\n`);
const jobs = [
  ...[...cited].map(([hash, { network, file }]) => () => checkTransaction(hash, network, file)),
  ...CONTRACTS.map((c) => () => checkContract(...c)),
];
const worker = async () => {
  for (let job = jobs.shift(); job; job = jobs.shift()) await job().catch((e: Error) => problems.push(e.message));
};
await Promise.all(Array.from({ length: 6 }, worker));

if (problems.length) {
  console.log(problems.map((p) => `  ${p}`).join('\n'));
  console.log(`\n${problems.length} did not check out. If testnet was reset, its transactions and contracts are gone; the ones on mainnet stay.`);
  process.exitCode = 1;
} else {
  console.log(`  ${count.testnet.ok} transactions on testnet went through, and ${count.testnet.refused} were refused, as the docs say.`);
  console.log(`  ${count.public.ok} on mainnet went through. It was our own money.`);
  console.log(`  ${CONTRACTS.length} contracts run the code listed in contracts/testnet.sha256, two of them on mainnet.`);
  console.log('\nAll of it checks out.');
}
