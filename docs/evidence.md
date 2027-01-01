# Evidence

Every run we did, with its transactions, and what was real in each one. [`JUDGES.md`](../JUDGES.md) has the short list of claims. `npm run verify` looks up all the transactions on this page, and the code each contract runs.

- [A run on testnet](#a-run-on-testnet), and [the same with USDC](#the-same-with-usdc)
- [Seven invoices on mainnet](#seven-invoices-on-mainnet)
- [An account that refuses fake invoices](#an-account-that-refuses-fake-invoices), [opened from the page with a real wallet](#opened-from-the-page-with-a-real-wallet) and [shared by two people](#two-people-one-account)
- [Contracts](#contracts)
- [Real or not](#real-or-not), and [the video, scene by scene](#the-video)

## A run on testnet

24 Dec 2026 (UTC), `npm run demo` from a clean clone. Invoice for 100 XLM in two payments, address `CA6FCGCXC54NVUZTDC6HLBZJV6OZG7CZK5JTQXCTQVHPCFCFYKA3ZUZE`.

| Step | Transaction | Result |
| --- | --- | --- |
| The customer pays the first half. The contract doesn't exist | [`e2879493…`](https://stellar.expert/explorer/testnet/tx/e287949352c18a807b4290864cae2581b86a4b39ab85742eef1b391b4c2ac08e) | 50 of 100 received |
| The thief collects with their own account in the terms | [`16ccf503…`](https://stellar.expert/explorer/testnet/tx/16ccf503cb5029b3c6c3d1ad0e71b47391e97fbd57ae57b116bd8b6f48ce7071) | Gets 0: other terms, other address |
| The thief sends the collect of the real invoice | [`97b5dd35…`](https://stellar.expert/explorer/testnet/tx/97b5dd35be16a63656c8b3654878cfa87d3d9c9eb0fa34b98da040746be24605) | 50 go to the studio; the thief paid the fee |
| The customer pays the second half | [`2b4fc2ac…`](https://stellar.expert/explorer/testnet/tx/2b4fc2acf7c44c6327a23964b188930a51fd39fc3e666c75543afcaf7c6adba5) | 100 of 100, `paid` |
| The studio collects | [`9b468055…`](https://stellar.expert/explorer/testnet/tx/9b468055e7eed88bc23cd84acaebdf40f22f9c75887157048e3b3ec7bd2f2965) | Everything is in the studio's account |

### The same with USDC

20 testnet USDC ([Circle's issuer](https://developers.circle.com/stablecoins/usdc-contract-addresses)) in two payments, invoice `CDM2KTRRTOHXZXPQ2243ZFE6BNIB2KCMWQ3N6QJM4XFEEXKUVVXTVIOF`. The studio's account didn't accept USDC yet when the customer paid. A one-off run, not part of `npm run demo`.

| Step | Transaction | Result |
| --- | --- | --- |
| The customer pays 10 USDC | [`14c7cc7f…`](https://stellar.expert/explorer/testnet/tx/14c7cc7f041fbac4fa64fe2bdf7bcc51940a75a196084b2f653bad088a708f21) | 10 of 20 received |
| The studio tries to collect | none: it fails before sending | The 10 USDC wait in the invoice |
| The studio accepts USDC (trustline) | [`b26ed6e8…`](https://stellar.expert/explorer/testnet/tx/b26ed6e87b3b14eab181405ee4464caad624e0d4ec79bf648791004052e927bd) | |
| The studio collects | [`e9935f3d…`](https://stellar.expert/explorer/testnet/tx/e9935f3d51780f5edc8bc91c92bc282464e106e10779569dae87e73ae160d70f) | 10 USDC in its account |
| The customer pays the other 10 | [`9fc69403…`](https://stellar.expert/explorer/testnet/tx/9fc694033725959776b65d3a58cd5b9e81614dda62dad717480492e8fd65b7d2) | 20 of 20, `paid` |
| The studio collects | [`769a9b3d…`](https://stellar.expert/explorer/testnet/tx/769a9b3de201629d88d070db70d385f7328109c817efed612271d59a18655463) | 20 USDC in its account |

## An account that refuses fake invoices

28 Dec 2026, `npm run demo:guard`, on testnet. The customer's account is [`CDHKKYROYRJCGSHQ3JT2PL7IP5OWB6IBNP5W2RTHJCIBLZS4BOJ6CB6W`](https://stellar.expert/explorer/testnet/contract/CDHKKYROYRJCGSHQ3JT2PL7IP5OWB6IBNP5W2RTHJCIBLZS4BOJ6CB6W). It had 10,000 test XLM and ended with 9,980. On 31 Dec another test of ours [gave it 10,000 more](https://stellar.expert/explorer/testnet/tx/1ba1bf6ab0ea4de07a410683962e8f35654afe53daf2563aa729f8a13a9b2a3f).

| Step | Transaction | Result |
| --- | --- | --- |
| The customer makes the account | [`e7459922…`](https://stellar.expert/explorer/testnet/tx/e745992259dbb29b326df0eb1d30639e41e03cf5e1bdf5ac8ad3901123228e13) | It can only pay invoices |
| The customer approves the studio, once | [`68f47cab…`](https://stellar.expert/explorer/testnet/tx/68f47cab4125872b197efe54b0df986db02b364f132d1755df3d0dd9eef3b4a4) | |
| It pays the studio's first invoice | [`b715cd87…`](https://stellar.expert/explorer/testnet/tx/b715cd87b3c10bbf18a02a9bd624ad06365978fa55c56392f931370152281151) | 10 XLM at the invoice's address |
| It pays the second one, at another address | [`3785348f…`](https://stellar.expert/explorer/testnet/tx/3785348f35cad1e9b937535b7fdde6d248733545777533c81e48a86ce50208d4) | Nothing new to approve |
| The customer signs that invoice with the thief's account on it | [`be207f15…`](https://stellar.expert/explorer/testnet/tx/be207f15db8a7bd3fcb9cdcb6ba3ecc16ed858c48c3ce6cd414db57d9ac06a7b) | **Failed.** The network's own notes say why: error 2, a business that wasn't approved |
| A thief with the stolen key sends the money to themselves | [`e30d6e38…`](https://stellar.expert/explorer/testnet/tx/e30d6e3876d8f29398207201b64aa2e112c89232624bef72f210ab47bc48b4a4) | **Failed.** Error 3, that isn't the invoice's address |

A wallet would stop before sending the last two, because the network already says no when asked. The demo sends them anyway, so anyone can open them.

### Opened from the page with a real wallet

31 Dec 2026, on testnet, from [the account page](https://eras256.github.io/memoless/account/) on a local build. The wallet is Varial 5.54.0, clicked by a script and not by hand. The account is [`CBPMC62R2FU6XCGXXRDXH6FLOE57CEH5V32ILQLN33IV5S7VX5HRFFSD`](https://stellar.expert/explorer/testnet/contract/CBPMC62R2FU6XCGXXRDXH6FLOE57CEH5V32ILQLN33IV5S7VX5HRFFSD). It had 10,000 test XLM and ended with 9,980.

| Step | Transaction | Result |
| --- | --- | --- |
| The wallet opens the account | [`bc580e5a…`](https://stellar.expert/explorer/testnet/tx/bc580e5ae65c2f9084b85dd0f37ddcb9bb497bb5f02aebf7d4f4e8f477ec207b) | The wallet owns it |
| It approves the studio, once | [`4469e7ce…`](https://stellar.expert/explorer/testnet/tx/4469e7cea005b2387c9372b7f7188e9e2145f1c9503e7c6bda197267b239bf3e) | |
| It lets the browser's key pay | [`5f36c2f7…`](https://stellar.expert/explorer/testnet/tx/5f36c2f724436de0180cf0ff779615597bb72620aef7c31b708d25dff5aeb8cc) | The wallet sends each payment, and that key answers for the account |
| The account pays two of the studio's invoices | [`589fbffc…`](https://stellar.expert/explorer/testnet/tx/589fbffc3c1e61549a09cd976267d1fa898b14c26b80cd3e7dba7f04d3a45139), [`7ce56653…`](https://stellar.expert/explorer/testnet/tx/7ce5665300962878e44dffaff4e3b85475e7e04bf8b94c298c4d788abb69dd21) | 10 XLM at each invoice's address |
| Two forged ones, with a thief's account on them, signed anyway | [`275ad4b5…`](https://stellar.expert/explorer/testnet/tx/275ad4b5ec48abd51f26c33635e67437c11ca31dc3933eaa5851d8daa9ea90d1), [`02369a9f…`](https://stellar.expert/explorer/testnet/tx/02369a9f19bec4eddbc3610a4ddc6df5b28ef886b8268c0da3a5e894a8d23169) | **Failed.** Error 2, a business that wasn't approved |

First we asked Varial to sign for the account itself, and it said no, because the account is a contract. So the browser makes the key that pays, and the wallet only signs ordinary transactions.

### Two people, one account

31 Dec 2026, on testnet, `npm run test:live` in `app/`, about a minute. Two separate browsers, each with its own test wallet: the owner's at laptop size and the other person's at phone size.

| Step | Transaction | Result |
| --- | --- | --- |
| The owner opens the account | [`5e65bdf9…`](https://stellar.expert/explorer/testnet/tx/5e65bdf969b0144a72341cb8f75eab9e565d50fdd99395249eb09b5579f85f14) | |
| The owner approves the studio | [`97f281dd…`](https://stellar.expert/explorer/testnet/tx/97f281dda94b5074e7ec281681a68a53d960e53b9d43e8e4f64f8c09e677696e) | |
| The owner signs a forged invoice | [`04c15feb…`](https://stellar.expert/explorer/testnet/tx/04c15feb16994b8990cfbbeac78a8fd41a437c25680db14393b6f2221928b37b) | **Failed.** Error 2 |
| The owner lets the other person's key pay | [`1450e98b…`](https://stellar.expert/explorer/testnet/tx/1450e98b43b972a045af1164e66b92fdc4dd8abaaf9a2c8ed63118b240c4bae8) | Now only that key pays |
| The other person pays the studio's invoice | [`36f37a89…`](https://stellar.expert/explorer/testnet/tx/36f37a890d8ab4d2f514f5496be88740aa2f54c5f99f84484b90ed75f7199d79) | 10 XLM. They can't approve anyone or take money out |
| They sign a forged invoice | [`edd423d3…`](https://stellar.expert/explorer/testnet/tx/edd423d37f54a4926280b0c8530e1e581f721e7ffdacc9466dc8edab49db87ca) | **Failed.** Error 2 |

## Seven invoices on mainnet

Our own test, with real money. We hold both accounts, so these are not customers, not volume and not a launch. Nothing here is audited, so nobody can pay on mainnet from our pages: [the mainnet page](https://eras256.github.io/memoless/mainnet/) only reads these invoices, live, through public nodes.

The contracts are the same bytes as on testnet. The first invoice, 24 Dec 2026 (UTC), was for 1 XLM: `CBIQCDUK3FPBLH67IAFFCXIQSBGOFPOU36J5DLEEEE4LNZEUUYMKNO3A`, from the factory [`CCFXY2JMUQXXYTIO7FBTODK5HHR5JAZ7WQTCZXFKJKJXEZB3PMZWGDA4`](https://stellar.expert/explorer/public/contract/CCFXY2JMUQXXYTIO7FBTODK5HHR5JAZ7WQTCZXFKJKJXEZB3PMZWGDA4).

| Step | Transaction | Result |
| --- | --- | --- |
| We upload the invoice contract | [`25f7b6f8…`](https://stellar.expert/explorer/public/tx/25f7b6f8dc9f9b2af508d7005dadca9aed7c8c6e5167e9c730b4777c3ad2d010) | Wasm `730cc086…` |
| We upload the factory | [`58acaec0…`](https://stellar.expert/explorer/public/tx/58acaec044152a4e6ac5f6485a9c016c78c63d4670bdffafeb0fe217c14bf82a) | Wasm `631c16dc…` |
| We create the factory | [`d1b1b886…`](https://stellar.expert/explorer/public/tx/d1b1b886906b72ee4a79ffb3568052ef7bd05e29b9c99d70b16082adec3db3a7) | No owner, like on testnet |
| The customer's account pays 1 XLM. The invoice's contract doesn't exist | [`01fa44dd…`](https://stellar.expert/explorer/public/tx/01fa44dd6153cb7c291d453ecc7b91624177f71cc2d2c2d9a2f7e0d413f02268) | The network writes `to_muxed_id: 1` |
| The customer's account sends the collect | [`4c1ba4db…`](https://stellar.expert/explorer/public/tx/4c1ba4dbde6186f95bd137216956107cf9d6006d3a29a2f1e1316a390da0f924) | It creates the contract, and the 1 XLM goes to the business's account |

Uploading the two contracts cost 14.05 XLM in fees, once. Creating the factory cost 0.03, paying 0.04 and collecting 0.07.

The other six ran on 28 Dec 2026, one for each case, for 0.2 XLM each. Same two accounts of ours, same factory, and no new contract code. The names on them are invented and each one says TEST: they aren't sales or tax invoices.

| Invoice | What it tries | Transactions |
| --- | --- | --- |
| [`MAIN-2`](https://stellar.expert/explorer/public/contract/CDO77HI2H2GJNV7NJYOMNBWKG7DJQXB6GGNUZJB4P6QGWNCZX7ZBIXFZ) | A deposit and the balance, to payment numbers 1 and 2 | [deposit](https://stellar.expert/explorer/public/tx/2ca07f8f0e984879196790e91eda2093d83c80b80e03a3f52bd9f5ccc73ccea1), [balance](https://stellar.expert/explorer/public/tx/14dbe42dd89730d8bdb17b0c558bc0ac6a1cf81811587b9722bec06162d4f260), [collected](https://stellar.expert/explorer/public/tx/a59b4cbad4be3c98dcbe4d5d73142ed2c60bb98331809754038851c1f7374b66) |
| [`MAIN-3`](https://stellar.expert/explorer/public/contract/CAUQ337NBJ4CJU5XTJYPHT43NPDGXRRGKOYRLSLE2JRFK25BMNCYY5IM) | 0.3 XLM paid for 0.2. The business sends the extra 0.1 back | [paid](https://stellar.expert/explorer/public/tx/ea1e750cafb3a2f0661bcbc42e80b84dbdc4292bbb772dcf622d86656122d382), [collected](https://stellar.expert/explorer/public/tx/e2f6a3b1d1337ef3ee3f367fd200820dd82ac01db14693e123529bdc9bef9329), [extra back](https://stellar.expert/explorer/public/tx/12e38cbc26f4f0c8433bbb0b22e730bc2e069c525aeca7f6abdb36102454d595) |
| [`MAIN-4`](https://stellar.expert/explorer/public/contract/CDATN7WNSIUEQOWNYYMD6WFVXV2AOFZO4O6TVNZNSXLAM3JONQ3XB6SZ) | Paid and collected, then the business refunds the whole 0.2 | [paid](https://stellar.expert/explorer/public/tx/a2f0a8d8ce4527eb54eea1c2d9f16813709b93ab853e9a6379b4093a5b4ec4bf), [collected](https://stellar.expert/explorer/public/tx/315a5daf03096beca2b1a54f6da47ddfb1d99bde082aaeb1dfc54d0987ee3c96), [refunded](https://stellar.expert/explorer/public/tx/fb105b7da99222744634be3fd75a6f973bb3593b907c9c35942527f03f1b6032) |
| [`MAIN-5`](https://stellar.expert/explorer/public/contract/CB5VEPYJM523VAL72TH3WHRDLPJEECLJM43QV2FSDV74OQ26GR4NLSU4) | The business's account sends the collect. In the others, the customer's does | [paid](https://stellar.expert/explorer/public/tx/121cd644dee2b640c6497e60d46fa0be8edb65f3974f642c7ceca032b2f995e3), [collected](https://stellar.expert/explorer/public/tx/fd5305b6a7daa80ae841135feddba8250e39bf01cd07812a25a32de60f0be955) |
| [`MAIN-6`](https://stellar.expert/explorer/public/contract/CARPPANIYF62V5NGXV75BFVHBN6OJ5G565WVLXONZZTWIJHJ64WOVR4J) | Its due date had already passed. It gets paid and collected the same | [paid](https://stellar.expert/explorer/public/tx/ade442559e640484026819b0ca47eb1c29d449554719bca3f6924b5abf897e1e), [collected](https://stellar.expert/explorer/public/tx/7b8363a3135540361ac4b6cdbeb1c1e65c2f8c85f6744e05a7ba8ecbfeb07515) |
| [`MAIN-7`](https://stellar.expert/explorer/public/contract/CCFT7K36RV2BBLS66F26UPDJ3TX3DY5DLSVGC7C2RBSNI7PJBHLOEMFF) | Accents and ñ in the names and the text. The address comes out the same | [paid](https://stellar.expert/explorer/public/tx/eb6a122217ebd7acb02cea4ef7927f53229d8d17e8d99ddf455fdc57f0a5b650), [collected](https://stellar.expert/explorer/public/tx/4d83231cf8b805bd7b7a0e9bc46a0c6044f6b66149859cecb5d21573a6899391) |

We also changed the account on a copy of `MAIN-2`. The factory gives that copy another address, `CDXAAQCIZFRVUWLJFBFVTRGR2EIBXPJKOWCXKZEBYEOY475WGLSZ7EPX`, and it held 0 XLM.

The 16 transactions of that day cost 0.67 XLM in fees, all together.

`python3 spec/check.py` and `npm test` work out the seven addresses too, from [`spec/vectors.json`](../spec/vectors.json).

## Contracts

| | Testnet | Mainnet, our own test |
| --- | --- | --- |
| `contracts/factory`: gives each invoice its address, creates it, collects | [`CC4LPNCU4H7CFBB7FIQQDAREGI5Y37JE2Z5HRUSAK4OYCRRKQBAS4QAK`](https://stellar.expert/explorer/testnet/contract/CC4LPNCU4H7CFBB7FIQQDAREGI5Y37JE2Z5HRUSAK4OYCRRKQBAS4QAK) | [`CCFXY2JMUQXXYTIO7FBTODK5HHR5JAZ7WQTCZXFKJKJXEZB3PMZWGDA4`](https://stellar.expert/explorer/public/contract/CCFXY2JMUQXXYTIO7FBTODK5HHR5JAZ7WQTCZXFKJKJXEZB3PMZWGDA4) |
| `contracts/invoice`: one per invoice | Created by the factory from wasm `730cc086…` | The same wasm, `730cc086…` |
| `contracts/advance`: only for an invoice that can be paid early. It is that invoice's payee and shares the money out | Made by the business from wasm `161cd02d…`, like [this one](https://stellar.expert/explorer/testnet/contract/CBKZK6UIRVILYCZLYJ2FMO2JGV6MFDCNWX4NPU7LO53XNQDFSKL54FAJ) | Not there |
| `contracts/guard`: a customer's account that refuses fake invoices | Made by the customer from wasm `ebb81ede…`, like [this one](https://stellar.expert/explorer/testnet/contract/CDHKKYROYRJCGSHQ3JT2PL7IP5OWB6IBNP5W2RTHJCIBLZS4BOJ6CB6W) | Not there |

- **No owner, no admin, no upgrade** in the first three. The fourth is the customer's own account, and they are its owner. Whoever could change the invoice code could take money already sent to an address.
- **No check can lock money.** Odd terms (a negative amount, a past date) still collect, and a payment in the wrong token does too.
- **The total lives on the ledger** (`received`), so it doesn't depend on RPC's event history. Only the split between deposit and balance does (about 7 days).
- **You can check what is running.** Rust is pinned, and CI fails if this code doesn't build to the same bytes as the contracts on testnet (`contracts/testnet.sha256`).
- **Someone else checked it too.** On 28 December 2026, [Soroban Verifier](https://sv.blocksmith.co), a service by 57Blocks, rebuilt the four contracts from commit [`056f9b7`](https://github.com/Eras256/memoless/tree/056f9b712b981bb24ca81aec495cf57a1844e6c1) and got the same bytes: [invoice](https://sv.blocksmith.co/verify/jobs/dcdbf15d-1eb4-4ae8-8f59-856158e608d0), [factory](https://sv.blocksmith.co/verify/jobs/ab114b1d-d1e6-4c3f-a44b-8c2329a28613), [early payment](https://sv.blocksmith.co/verify/jobs/10aebd09-f47f-470b-b530-ed1e4d3dc17b) and [customer's account](https://sv.blocksmith.co/verify/jobs/7d78ae4e-83ab-4059-9eae-e7d07199f77c). The invoice and the factory on mainnet are those bytes too. It only compares bytes, so it isn't an audit. Its pages say "Source not public" because we didn't ask it to keep a copy. What it built is this repo, and the first command below gives the SHA-256 it shows.

```bash
curl -sL https://github.com/Eras256/memoless/archive/056f9b712b981bb24ca81aec495cf57a1844e6c1.tar.gz | sha256sum   # e796073d…
stellar contract build                    # stellar-cli 30+
sha256sum -c contracts/testnet.sha256
cargo test                                # after the build: the factory tests load the invoice wasm
npm test
```

## Real or not

| | |
| --- | --- |
| Contracts, payments, collections | Real testnet transactions, linked above, and [seven invoices of our own on mainnet](#seven-invoices-on-mainnet) |
| Studio, customer and thief | Accounts the demo makes, not real people or customers |
| Money | Testnet XLM in the demo, so it needs no faucet, and testnet USDC in the run above. None of it is worth anything. The mainnet invoices were real XLM, 1 in the first and 0.2 in each of the others, from one account of ours to another |
| Paying from a browser wallet | Done by hand with Varial 5.55.0 on testnet from these pages, 23 Dec 2026 ([its screen](img/varial-confirm.png): no memo to type). 2 XLM: [paid](https://stellar.expert/explorer/testnet/tx/71642f7491039ded154c5764619cb13b0baef373dbddd91bf57c504c12cf7ce9) and [collected](https://stellar.expert/explorer/testnet/tx/63b9f30ba67da918cf4efd4329f14e8d9d09bb07a1669f546d9384bad27c5903). 1 USDC: [paid](https://stellar.expert/explorer/testnet/tx/7397fb7ccf7585992ce1d4ba40b120db003ebbfc009c3b27cb3a48098f6a2356) and [collected](https://stellar.expert/explorer/testnet/tx/d3db4df6070dda1f4503ef213a2beb16b317d9723640cddd74a42f0e803b65d4). Neither invoice had a contract when it was paid. Our own test: we made the business's account for it. On an earlier build, Varial's own Send also [paid an invoice address](https://stellar.expert/explorer/testnet/tx/1f9dcfb0fea990b7f2cac3a8b4179710ae23767d563edefda291a5e2a355e224). No other wallet tried |
| Asking the business's website | 24 Dec 2026, in Chrome: the website written on the invoice says yes, and with the page's test wallet the invoice is [paid](https://stellar.expert/explorer/testnet/tx/9a7e5e1af66d87cfe52647cbcb85bdaa26ceb8b586e6f4d20e72d899cb5aa204) and [collected](https://stellar.expert/explorer/testnet/tx/c4e4df50f8d035ed5bc5d725e8ed188da523b297e9fe4c9594a8303226474d41); on the forgery it says no and paying is off. The day before, typing the website, with a simulated wallet: the example studio's website lists the account, the customer [pays 20 XLM](https://stellar.expert/explorer/testnet/tx/d574cea239c25f31f738e836d92248406baf50bce47af5beb72ef10ebbe28e57) and the studio's account [gets them](https://stellar.expert/explorer/testnet/tx/666cf3b2f25a7bd24ffd7be21260ede61c3d74b872c773648c922da4bae8021f). We also asked a real company's website, `circle.com`: it lists its own account and not the forger's. That was only a read. Circle has nothing to do with this project |
| [The video](https://eras256.github.io/memoless/demo.mp4) | Recorded on the live site and the explorer, in Chrome, with the pages' own test wallets. 28 Dec 2026, three real testnet transactions on one invoice: [the customer pays 100 XLM](https://stellar.expert/explorer/testnet/tx/2032cc13bf39eea97378610ce24abc9d7eeb3dd1cf7ad849a8de0783c676ab92), [the thief gets 0](https://stellar.expert/explorer/testnet/tx/1d6f4e84435f04ef51f79a4c1252f3fc27edb2a5eb46cc6b0cb1df4179e799d2) and [the studio gets the money](https://stellar.expert/explorer/testnet/tx/62c4af971c25452087d7d961e8e13ae299a90417529575e724ad47989a7b15df). A script did the clicking, and sent the thief's two. 1 Jan 2027 (UTC), on [the account page](https://eras256.github.io/memoless/account/): [the payment a customer signed and their account refused](https://stellar.expert/explorer/testnet/tx/d0055a384a9848ccb95023793ca2332bacefef10c328550bfeb2524f386787fe). The two invoices in the first scene and the chat are drawn as examples; the chat shows the text our **Send by WhatsApp** button writes. The edited invoice is the link from step 1 in the README and the forged one is the link from step 3 there. [What happens in it](#the-video) |
| [The pages](https://eras256.github.io/memoless/) in `app/` | Make, pay and collect an invoice on testnet. An invoice in two payments was run in Chrome only. On 24 Dec 2026, with the page's own test wallet, on a local build: [deposit](https://stellar.expert/explorer/testnet/tx/3a3a66aef4063c15370705a1d9e8d43e1f39a29acee4d2b0caf33b7fd1c71c55) and [collect](https://stellar.expert/explorer/testnet/tx/407f15511e6fe19c24a1d29cf7b45d565744df3f0628c44a6d231f0e50aa55fc) of the whole 100 XLM. Before that, with a script that signs with a throwaway account: [deposit](https://stellar.expert/explorer/testnet/tx/fa257c823725e44c1bc40675f1c3a324327503ba3764357d694cd70bad36aae3), [balance](https://stellar.expert/explorer/testnet/tx/8a1c1c8fb578151edd9e3356b6d59498867f4b60789a2e9cdd3a921a9bd85585), [collect](https://stellar.expert/explorer/testnet/tx/e934dcfea2210388a6d661d1db462bffa9f0c1f94e20d340584bb98659b93d09). |
| [The mainnet page](https://eras256.github.io/memoless/mainnet/) | Reads our seven invoices from two public nodes, `mainnet.sorobanrpc.com` and `rpc.lightsail.network`, which aren't ours. It has no wallet and no pay button |
| The test wallet | Testnet keys made in your browser and kept there: one for the business, one for the customer, one for the person who pays early and one for someone who only pays from another person's account. Friendbot sends them XLM, and they buy testnet USDC with it. It is only for trying the pages: a business would use its own wallet |
| Sending back the extra | 28 Dec 2026, in Chrome with the page's test wallet, on a local build. An invoice of 10 XLM [gets 12](https://stellar.expert/explorer/testnet/tx/e9387aed239fc46ec07ee261f50db1aec0c401bc91e7b35a55080687d9a732c9), is [collected](https://stellar.expert/explorer/testnet/tx/a9340781772c26ac977a51a343e0d6328897501ad2167402209b4f4c4a57f9f7), and the business [sends 2 back](https://stellar.expert/explorer/testnet/tx/7b2bcc430b840c694f7fd00c9b92facd36fec73264a3738ba52b7f3a318b2de8) to the account that paid. The same in testnet USDC: [12](https://stellar.expert/explorer/testnet/tx/3c3874a955b37629f99b641d8cb87a5ef75523f607ff19e16702ea794d30c2c0), [collected](https://stellar.expert/explorer/testnet/tx/6e66bf8e87cc7c52246899cc837a0e059cf8272315741d7bd025bf2267af45dc), [2 back](https://stellar.expert/explorer/testnet/tx/46d2f2a88a50f865b79d107e72b216c33dc331d98b986db01bc600a73d56a039). Pressed in two tabs at once, one payment reached the ledger |
| Refunding the whole payment | 28 Dec 2026, in Chrome at desktop and phone size, with the page's test wallet, on a local build. 10 XLM: [paid](https://stellar.expert/explorer/testnet/tx/cf5e32fe8085b2ef67d973d50521aea2446cdf9618668d0b4e27f972e1ac3f56), [collected](https://stellar.expert/explorer/testnet/tx/139d6838a7c8a4c99e2482b53aebcdc43d12f34c4695043ef48291c952179ae8), [refunded](https://stellar.expert/explorer/testnet/tx/d72dc511c933334afaf58b17cb910f51d5881b4929a0a3873ac2ab07beea7392). 12 XLM on an invoice of 10: [paid](https://stellar.expert/explorer/testnet/tx/ffa33c0febfc2d23fd185d725dc06f00f5eddf4b23a1925f6409fe428dfcd9c9), [collected](https://stellar.expert/explorer/testnet/tx/6c9dd0132b995381547ff16913152069fd2036bbb0fe3236d774beb5dd040e85), [the extra 2 back](https://stellar.expert/explorer/testnet/tx/3821364bea663359428b8d15be2691101662c7f5be2a81990ceedad4d28f0790), [the other 10 back](https://stellar.expert/explorer/testnet/tx/65ac0d5171739a80708308db38b8c6c3a4858937e5436fab52cf78d9674cde3a). 10 testnet USDC: [paid](https://stellar.expert/explorer/testnet/tx/338860c4e9e6e997208a890dbbaba669154a478de3dba50fd4c3f2b7e351023a), [refunded](https://stellar.expert/explorer/testnet/tx/8bb8bf2b9f8a0d226a5e4c7a8f2bc05378fc8884a4de7267ca1a416b38d1e711). Pressed in two tabs at once, one refund reached the ledger. Not tried with a browser wallet |
| Being paid early | 28 Dec 2026, in Chrome with the pages' test wallets, on a local build. At desktop size, 10 XLM: [9 paid early](https://stellar.expert/explorer/testnet/tx/2859c98b82f1f890fd6c04b44a26b374e77963169225a0fb125aa02dd25a4a47), [the customer pays](https://stellar.expert/explorer/testnet/tx/4775c01a927355f05bde04b8391cf76b2194c3483653935cec8b283f6fe50000), [shared out](https://stellar.expert/explorer/testnet/tx/7a754afae0474843ba42598a87557595c4ee09e1eee8389914370510397fb1d0). At phone size, 10 testnet USDC in two payments: [9 early](https://stellar.expert/explorer/testnet/tx/d5c67388fdc9007d6ae00f16bc5d7440c3a6c501131a4cf8d9525a83f618a430), [deposit](https://stellar.expert/explorer/testnet/tx/d1b87cdb2ceefd9780b4f6e53e6c2757eb2e2ddd00b743f9c9d7904005ea4e2c), [balance](https://stellar.expert/explorer/testnet/tx/3b924dd00d1b4e1432bf3cc36185c028b22465d3c3425ab3cd91475cbc344f44), [shared out](https://stellar.expert/explorer/testnet/tx/f0a5647e526dd16d2b2a125b5a8665a09c33f5223db70cb648641bc56a7eda15). We made every account. Also tried: a contract that isn't there, one for another invoice, a website that lists another account, a cancelled offer and an invoice that already received money. All of them were refused. Not tried with a browser wallet |
| The account that refuses fake invoices | 28 Dec 2026, from a terminal ([above](#an-account-that-refuses-fake-invoices)) and in Chrome at desktop and phone size, on a local build, with keys the page makes. 31 Dec 2026, from [its own page](https://eras256.github.io/memoless/account/): [with Varial](#opened-from-the-page-with-a-real-wallet), clicked by a script, and [by two people](#two-people-one-account) with test wallets. No wallet has it built in |
| Opening the file of an invoicing system | 28 Dec 2026, in Chrome: two samples of ours and [Peppol's official example](https://github.com/OpenPEPPOL/peppol-bis-invoice-3/blob/master/rules/examples/base-example.xml). The same day Aldo Hernández, from KINEOS, [opened our sample and a made-up CFDI](testers.md#he-came-back-to-open-an-xml) for 11,600 MXN, and both filled in the form. Not yet with the CFDI of a real company |
| The receipt, its PDF and the Excel list | Read from testnet, 24 Dec 2026, in Chrome: [the example](https://eras256.github.io/memoless/receipt/#i=eyJpbnZvaWNlIjp7Im51bWJlciI6IjAwNDIiLCJmcm9tIjoiRXN0dWRpbyBOb3BhbCIsInRvIjoiQWNtZSIsImNvbmNlcHQiOiJCcmFuZCBkZXNpZ24iLCJ0b2tlbiI6IkNETFpGQzNTWUpZRFpUN0s2N1ZaNzVIUEpWSUVVVk5JWEY0N1pHMkZCMlJNUVFWVTJISEdDWVNDIiwicGF5ZWUiOiJHQk1DN1ZEVFVNWUJLN1pKQzJWNjI2S1dRT0dBQ1lBQ1I2UVRHU0dJMjRKSzdaQVQ2SVpOSDMyVSIsImR1ZSI6MTc5OTIxMzEyMSwicGFydHMiOlsiNTAwMDAwMDAwIiwiNTAwMDAwMDAwIl0sInNlY3JldCI6ImFkMzBmMzMzY2E2NjdkOWNjODNhYzZiMTg3OGJkNTBlIn0sImFkZHJlc3MiOiJDRElNSkNIUkFMSjc2M0xKNjVOQTRSWldOVkxSTzc3VkpFU1YzSlNQNldGTUpESExKNE5PMzRXWSJ9), a half-paid invoice, an overpaid one in Japanese and one with the longest texts the form takes. We scanned the codes in the PDFs and opened the list in Excel. The WhatsApp and email buttons only write the message: your app sends it |
| Users | None yet |
| Outside opinions | [Two](testers.md#what-testers-told-us), from people who know us: a developer who works with us on another project, and Aldo Hernández, from KINEOS, who works in the industrial sector |

## The video

[78 seconds](https://eras256.github.io/memoless/demo.mp4), with no voice. The four transactions are in the table above.

| From | What you see |
| --- | --- |
| 0:00 | Two invoices that look the same. A thief changed the account on one of them |
| 0:05 | The business writes an invoice for 100 XLM. Its address comes from what is written on it |
| 0:12 | The business sends the link by WhatsApp. The message doesn't write the account |
| 0:19 | The customer opens it. It's a first payment, so the page asks the website on the invoice, and asks the customer whether they knew that website. The explorer shows no contract at that address yet. The customer pays, and the payment's number is in the address |
| 0:35 | A thief collects with their own account on the invoice and gets 0. Then they send the collect of the real invoice, and the studio gets the 100 XLM |
| 0:45 | The business's dashboard says "Paid and collected", and the customer has a receipt |
| 0:51 | Two fakes: an edited invoice, and a perfect copy with the thief's account. The page says "Don't pay" to both |
| 1:00 | A customer signs a forged invoice anyway. Their own account refuses it, and the payment fails on the network |
| 1:08 | 100 XLM for the business, a receipt for the customer and 0 for the thief. Then the mainnet page, with our seven invoices |
