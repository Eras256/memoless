// npm run demo:guard: an account that refuses a fake invoice even after its owner signed it.
import { Networks, rpc } from '@stellar/stellar-sdk';
import { TESTNET_FACTORY } from './address.ts';
import { TESTNET_RPC } from './chain.ts';
import { runGuardStory } from './guard-story.ts';

const server = new rpc.Server(process.env.RPC_URL ?? TESTNET_RPC);
let n = 0;
const { guard } = await runGuardStory(server, process.env.MEMOLESS_FACTORY ?? TESTNET_FACTORY, Networks.TESTNET, (step) => {
  console.log(`${++n}. ${step.text}`);
  for (const l of step.links ?? []) console.log(`   ${l.text.padEnd(13)} https://stellar.expert/explorer/testnet/tx/${l.hash}`);
});
console.log(`\nThe account: https://stellar.expert/explorer/testnet/contract/${guard}`);
