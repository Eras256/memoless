# For judges

Start with [the steps in the README](README.md#for-judges-60-seconds): the first five need no wallet and nothing to install. This page is for checking what we say. To check it all at once, `npm install && npm run verify` looks up the 95 transactions and 7 contracts cited here and in the docs, on Stellar's public servers. No keys, about 10 seconds.

- **Site:** https://eras256.github.io/memoless/
- **Video, 78 seconds:** https://eras256.github.io/memoless/demo.mp4 ([scene by scene](docs/evidence.md#the-video))
- **Factory on testnet:** [`CC4LPNCU4H7CFBB7FIQQDAREGI5Y37JE2Z5HRUSAK4OYCRRKQBAS4QAK`](https://stellar.expert/explorer/testnet/contract/CC4LPNCU4H7CFBB7FIQQDAREGI5Y37JE2Z5HRUSAK4OYCRRKQBAS4QAK)
- **Factory on mainnet, our own test:** [`CCFXY2JMUQXXYTIO7FBTODK5HHR5JAZ7WQTCZXFKJKJXEZB3PMZWGDA4`](https://stellar.expert/explorer/public/contract/CCFXY2JMUQXXYTIO7FBTODK5HHR5JAZ7WQTCZXFKJKJXEZB3PMZWGDA4)
- **The version we submitted:** [`full-orbit`](https://github.com/Eras256/memoless/releases/tag/full-orbit)

## By what you score

| | Look here |
| --- | --- |
| Working product | [Seven steps](README.md#for-judges-60-seconds) in the README, with no wallet. Or [one command](README.md#how-to-run) that pays, attacks and collects on testnet. Or [open your own account](https://eras256.github.io/memoless/account/), with your wallet or a test one, and try to make it pay a forged invoice |
| Innovation | [The address comes from the invoice, and the page asks the business's website whose account it is](README.md#how-it-differs-from-other-ways-to-be-paid). With no website, [20 digits read on a call](docs/how-it-works.md#the-code-for-a-call) say whether it's the same invoice. If the customer is fooled anyway, [their own account refuses the payment](docs/how-it-works.md#if-everyone-was-fooled) (testnet): it approves businesses, not addresses, because every invoice has a new one. Protocol 30 numbers each payment. [The format is written down](spec/README.md) so any wallet can check an invoice. [What isn't new, and what close projects do better](docs/comparison.md) |
| Market fit | [Who it is for and why now](README.md#who-it-is-for). The form [opens the XML of the invoicing system](docs/how-it-works.md#from-your-invoicing-system) a business already uses, in Mexico and in Europe. We have no users yet: [two people who know us](docs/testers.md#what-testers-told-us) tried it and said what stands in the way. One of them [came back to open two invoice files](docs/testers.md#he-came-back-to-open-an-xml) |
| Code quality | 154 tests: 42 for the contracts, 55 for the checks, 44 for the pages' code and [13 that open the built pages in Chrome](app/browser/pages.test.mjs). Two of them attack it at random: [3,000 edits](src/spec.test.ts) and [200 thefts](contracts/factory/src/test.rs). [A second implementation](spec/check.py), in Python with no libraries, has to give the same addresses. [One more](app/browser/account.live.mjs) needs the network, so it isn't in CI: two people in two browsers share an account on testnet, and it refuses the forgery each of them signs. CI also compares the code with what runs on testnet. Another developer [installs it and checks an invoice in one call](README.md#use-it-in-your-own-app). [Our own review](docs/self-review.md) lists what we found |

## What we say, and where to check it

| We say | Check it |
| --- | --- |
| You can pay an invoice before its contract exists | [50 XLM paid to an address with no contract yet](https://stellar.expert/explorer/testnet/tx/e287949352c18a807b4290864cae2581b86a4b39ab85742eef1b391b4c2ac08e) |
| An edited invoice collects nothing | [A thief puts their own account in the invoice, collects and gets 0](https://stellar.expert/explorer/testnet/tx/16ccf503cb5029b3c6c3d1ad0e71b47391e97fbd57ae57b116bd8b6f48ce7071) |
| The money can only go to the account in the invoice | [The thief sends the collect of the real invoice, and the 50 XLM go to the studio](https://stellar.expert/explorer/testnet/tx/97b5dd35be16a63656c8b3654878cfa87d3d9c9eb0fa34b98da040746be24605) |
| A thief who writes the whole invoice again gets caught by the business's website | Step 3 in the README: the forgery names the website, and the website doesn't list the thief's account |
| With no website, a call catches the forgery too | [Step 4 in the README](README.md#for-judges-60-seconds): the studio's code doesn't match the thief's invoice. The [examples](spec/vectors.json) and both implementations have to give the same digits |
| A fake invoice is refused even after the customer signed it (testnet) | [The payment, failed on the network](https://stellar.expert/explorer/testnet/tx/be207f15db8a7bd3fcb9cdcb6ba3ecc16ed858c48c3ce6cd414db57d9ac06a7b). Before that, the same account [paid an invoice](https://stellar.expert/explorer/testnet/tx/b715cd87b3c10bbf18a02a9bd624ad06365978fa55c56392f931370152281151) and [another one](https://stellar.expert/explorer/testnet/tx/3785348f35cad1e9b937535b7fdde6d248733545777533c81e48a86ce50208d4) from the same business, at another address and with nothing new to approve |
| Stealing the key that pays isn't enough to take the money (testnet) | [The thief sends it to themselves, and it fails](https://stellar.expert/explorer/testnet/tx/e30d6e3876d8f29398207201b64aa2e112c89232624bef72f210ab47bc48b4a4). [Seven tests](contracts/guard/src/test.rs) try other ways |
| Anyone can open an account like that with their own wallet (testnet) | [Open one](https://eras256.github.io/memoless/account/). Ours, with Varial: [opened](https://stellar.expert/explorer/testnet/tx/bc580e5ae65c2f9084b85dd0f37ddcb9bb497bb5f02aebf7d4f4e8f477ec207b), [a business approved](https://stellar.expert/explorer/testnet/tx/4469e7cea005b2387c9372b7f7188e9e2145f1c9503e7c6bda197267b239bf3e), [its invoice paid](https://stellar.expert/explorer/testnet/tx/7ce5665300962878e44dffaff4e3b85475e7e04bf8b94c298c4d788abb69dd21) and [the forged one refused](https://stellar.expert/explorer/testnet/tx/02369a9f19bec4eddbc3610a4ddc6df5b28ef886b8268c0da3a5e894a8d23169) |
| Whoever pays doesn't have to be the one who approves (testnet) | Two people in two browsers: [the owner lets the other one pay](https://stellar.expert/explorer/testnet/tx/1450e98b43b972a045af1164e66b92fdc4dd8abaaf9a2c8ed63118b240c4bae8), [they pay](https://stellar.expert/explorer/testnet/tx/36f37a890d8ab4d2f514f5496be88740aa2f54c5f99f84484b90ed75f7199d79), and [the forged invoice they sign is refused](https://stellar.expert/explorer/testnet/tx/edd423d37f54a4926280b0c8530e1e581f721e7ffdacc9466dc8edab49db87ca). `npm run test:live` in `app/` does it again |
| Any wallet can check an invoice without our code | [The format](spec/README.md), with examples. [`spec/check.py`](spec/check.py) does it in Python with no libraries: `python3 spec/check.py "<link>"`. No wallet has it yet |
| Changing the payment number can't send the money elsewhere | The number is only the payment; the invoice is the contract ([test](src/spec.test.ts)) |
| Nobody can take the website off an invoice, or change it | It is one of the terms, so the address would be another one ([test](src/address.test.ts)) |
| Anyone can make, pay and collect an invoice with nothing installed | Step 6 in the README. Ours, after the website said yes: 100 testnet XLM [paid](https://stellar.expert/explorer/testnet/tx/9a7e5e1af66d87cfe52647cbcb85bdaa26ceb8b586e6f4d20e72d899cb5aa204) and [collected](https://stellar.expert/explorer/testnet/tx/c4e4df50f8d035ed5bc5d725e8ed188da523b297e9fe4c9594a8303226474d41) |
| The same contracts work on mainnet | Seven invoices of ours. The first one, 1 XLM: [paid](https://stellar.expert/explorer/public/tx/01fa44dd6153cb7c291d453ecc7b91624177f71cc2d2c2d9a2f7e0d413f02268) and [collected](https://stellar.expert/explorer/public/tx/4c1ba4dbde6186f95bd137216956107cf9d6006d3a29a2f1e1316a390da0f924). [The whole run](docs/evidence.md#seven-invoices-on-mainnet), or [read live](https://eras256.github.io/memoless/mainnet/) |
| It works with testnet USDC | [10 USDC collected](https://stellar.expert/explorer/testnet/tx/e9935f3d51780f5edc8bc91c92bc282464e106e10779569dae87e73ae160d70f) |
| Money that nobody collects isn't lost | [A test](contracts/factory/src/test.rs) moves the clock a year ahead, so the payment gets archived, and then collects it |
| Paying and collecting cost a little over one US cent | The network fees of our first invoice on mainnet: [0.04 XLM](https://stellar.expert/explorer/public/tx/01fa44dd6153cb7c291d453ecc7b91624177f71cc2d2c2d9a2f7e0d413f02268) and [0.07 XLM](https://stellar.expert/explorer/public/tx/4c1ba4dbde6186f95bd137216956107cf9d6006d3a29a2f1e1316a390da0f924), at the price of 28 December 2026 |
| Nobody can change where an invoice pays, us included | No owner, no admin and no upgrade in [`contracts/factory`](contracts/factory/src/lib.rs) or [`contracts/invoice`](contracts/invoice/src/lib.rs) |
| The code here is the code on testnet | Soroban Verifier, a service by 57Blocks, rebuilt the four contracts from this repo and got the same bytes: [invoice](https://sv.blocksmith.co/verify/jobs/dcdbf15d-1eb4-4ae8-8f59-856158e608d0), [factory](https://sv.blocksmith.co/verify/jobs/ab114b1d-d1e6-4c3f-a44b-8c2329a28613), [early payment](https://sv.blocksmith.co/verify/jobs/10aebd09-f47f-470b-b530-ed1e4d3dc17b) and [customer's account](https://sv.blocksmith.co/verify/jobs/7d78ae4e-83ab-4059-9eae-e7d07199f77c). Every [CI run](https://github.com/Eras256/memoless/actions/workflows/ci.yml) compares them too, with [`contracts/testnet.sha256`](contracts/testnet.sha256) |
| This repo started during the event | [First commit](https://github.com/Eras256/memoless/commit/e75cc07), 14 Dec 2026 |

To see the attack again with new accounts, [run the demo](README.md#how-to-run). Every other run is in [the evidence](docs/evidence.md).

## Questions you may have

**Why not a new account for each invoice, a memo or a claimable balance?** Whoever edits the invoice also edits those, and nothing shows it. Here the address comes from the invoice, so an edited one stops matching.

**How do you know an invoice is real?** We don't. On a first payment the page asks the website written on it, and asks the customer whether they knew that website. With no website, the customer calls the business and types the 20 digits they read. Another invoice has other digits.

**Can you take the money, or change the contracts?** No. The contracts have no owner, admin or upgrade. The money can only go to the account on the invoice.

**Isn't the account that refuses just a list of approved addresses?** Smart accounts and lists like that aren't new. A list of addresses doesn't work here, because every invoice has a new one. This account gets the invoice's terms, works out its address the way the factory does, and checks that the business in them is approved. So one approval covers the invoices that don't exist yet.

**Can I use that account with my own wallet?** On testnet, yes: [open one](https://eras256.github.io/memoless/account/). Your wallet owns it, approves the businesses and can take the money out. The key that pays is made in your browser, because Varial, the wallet we tried, said no when we asked it to sign for the account itself. No wallet has this account built in yet.

**What if the customer never opens the link?** Then the page doesn't help. Someone who pays an account copied from an email, without checking it, isn't covered. Only the account above would refuse, and it's only on testnet.

**What if a thief makes a copy of your page?** Then that copy says whatever the thief wants, and our check can't help. Open this site from your own bookmark and paste the link there. On testnet, the money in the account above is still covered if whoever pays is fooled, because the network asks the account and not the page. Its owner can still be fooled into approving a thief, so approve only from your own bookmark.

**What if nobody collects for months?** The money stays at the invoice's address. The network archives what nobody touches, it doesn't delete it, and [the next transaction that needs it brings it back](https://developers.stellar.org/docs/learn/fundamentals/contract-development/storage/state-archival#contract-data-automatic-restoration). [A test](contracts/factory/src/test.rs) does it with the clock a year ahead. We haven't waited for a real one.

**What does it cost?** We charge nothing. The network's fees for paying and collecting our first invoice on mainnet were 0.11 XLM, a little over one US cent.

**What if your site goes down?** The invoice travels in its link, the format is [written down](spec/README.md) with a second checker in Python, and anyone can call `collect` on the factory with the invoice's terms.

**What if testnet is reset while you judge?** A reset erases every contract and payment on testnet, so our testnet links and the demo would stop working. Our seven invoices on [mainnet](https://eras256.github.io/memoless/mainnet/) would still be there. Stellar [announces resets at least two weeks before](https://developers.stellar.org/docs/networks#testnet-and-futurenet-data-reset), and on 31 December 2026 none was announced.

**Who is your first customer?** None yet. We'd look for the first ones [in Mexico](README.md#who-it-is-for), where we live and invoices are digital files already. [Two people we know](docs/testers.md) tried it and said what stands in the way.

**Is it audited?** No. [We reviewed it ourselves](docs/self-review.md), with Claude Code.

**Did you use AI?** Yes, Claude Code. [How we used it](README.md#how-we-used-ai).

[What it doesn't do](docs/limits.md) has the full list of limits.

## What we built during the event

All of it. The repo started on 14 December 2026.

| When (UTC) | What | Where |
| --- | --- | --- |
| 14 Dec | First commit: pay a `W…` address and read the invoice number | [`e75cc07`](https://github.com/Eras256/memoless/commit/e75cc07) |
| 23 Dec | We changed the idea. The first version numbered invoices and other projects did it too. Now the address comes from the invoice | [#16](https://github.com/Eras256/memoless/pull/16) |
| 23 Dec | The page asks the business's website whose account it is | [#25](https://github.com/Eras256/memoless/pull/25) |
| 24 Dec | A test wallet in the pages, the written format, and our first invoice on mainnet | [#39](https://github.com/Eras256/memoless/pull/39), [#43](https://github.com/Eras256/memoless/pull/43) |
| 25 Dec | Fixes after a tester got lost | [#48](https://github.com/Eras256/memoless/pull/48) |
| 28 Dec | Several invoices at once, refunds, six more on mainnet, being paid early (testnet), a code to check an invoice on a call, an account that refuses fake invoices (testnet), and invoices filled in from the XML of an invoicing system | [#52](https://github.com/Eras256/memoless/pull/52), [#53](https://github.com/Eras256/memoless/pull/53), [#54](https://github.com/Eras256/memoless/pull/54), [#55](https://github.com/Eras256/memoless/pull/55), [#61](https://github.com/Eras256/memoless/pull/61), [#62](https://github.com/Eras256/memoless/pull/62) |
| 31 Dec | A page to open that account with your own wallet or a test one, approve businesses and let someone else pay (testnet) | [#68](https://github.com/Eras256/memoless/pull/68) |

One of us opened each pull request and the other approved it.

## More pictures

The studio's real invoice from step 3, steps 6 and 7 after paying, and the account that refuses:

| The real invoice, on a first payment | The customer paid, and can tell the business | The business: the money waits to be collected | Our first invoice on mainnet | An account on its own page: its owner signed a forged invoice |
| --- | --- | --- | --- | --- |
| ![The page says "eras256.github.io lists this account as its own" and asks whether you already knew that website](docs/img/website-lists-it.png) | ![The page says "Paid in full: 100 XLM to Example studio" and offers WhatsApp, email or a copy of the link to tell the business](docs/img/paid-in-full.png) | ![The dashboard says "Paid: collect it", with 100 XLM ready to collect](docs/img/dashboard-collect.png) | ![The mainnet page says "1 of 1 XLM paid, and collected", with the invoice's address](docs/img/mainnet-invoice.png) | ![The page says "Stop. You approved this business at another account." and, after signing anyway, "Your account said no. The money didn't move."](docs/img/account-page.png) |

And the thief from step 2:

![The six steps of the test invoice: the thief gets 0 with their own account, and then sends the real collect and the studio gets the 10 XLM](docs/img/thief-run.png)
