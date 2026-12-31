# Self-review, 23 December 2026

We went through our own contracts and the payment page looking for ways to lose money. This is not an audit: the people who wrote the code reviewed it, with Claude Code. You can only pay on testnet. On 24 December we also ran [one invoice of our own on mainnet](evidence.md#seven-invoices-on-mainnet), for 1 XLM, with the same contracts. A page reads that invoice, and the six that came after it; it has no wallet and no pay button.

## Found and fixed

| What could happen | Fix |
| --- | --- |
| A forger copies the name of a business the customer already paid, with a Cyrillic letter, an accent or an invisible character in it. The page said "first time you pay this business" instead of "Stop". | Names are compared by how they look (`src/check.ts`). |
| Once the deposit was paid, anyone could send a tiny amount to the invoice's address and the page would offer the deposit again. Nobody could take the money, but the customer could pay twice. We did it on testnet: [the deposit](https://stellar.expert/explorer/testnet/tx/b87d53f5f18d24d5624524190785229058a1a61bb4e2c4b24a1963cfde25bf28), then [0.0000001 XLM from a stranger](https://stellar.expert/explorer/testnet/tx/71af61a2588fea8284eadd5c5c9323e31088d0057026c03626f8ed8bc8bc4e95). | Money sent without a payment number no longer hides which payments arrived (`paidPerPart` in `src/status.ts`). |
| After 30 seconds without an answer from the network, the pay button came back, while the first payment was still valid for 120. | The page waits until the first payment can't arrive any more. |
| A thief could write the whole invoice again. The address matched, and the page only said "ask their website, or call": the check that catches it was up to the customer. | The website is one of the invoice's terms, and the page asks it alone (24 December, `src/website.ts`). If the website lists other accounts, paying is off. |
| A link could carry characters that reverse the text on screen, empty names or an impossible date. | Those links are refused (`src/link.ts`). |

## Checked, nothing to fix

- **The page and the contract give the same address.** 60 random invoices (odd text, huge amounts, contract accounts), each compared with the factory on testnet.
- **Two implementations, one format.** 5,000 random invoices, with quotes, control characters, accents and emoji: `src/address.ts` and `spec/check.py` gave the same address for every one (24 December, a one-off run). The 4 examples in `spec/vectors.json` also match the factory on testnet.
- **Random thefts.** 200 invoices with random terms, each attacked with a changed copy and with the real one: the thief got nothing (`contracts/factory/src/test.rs`).
- **Damaged links.** 200,000 links with random characters changed: none opened as a different, valid invoice.
- **A token that lies** about its balance can't lock other money in the invoice. A payee that can't receive a token yet leaves the money waiting. Both are now contract tests.
- **Money that nobody collects stays.** The network archives a balance that nobody touches, and the next collect brings it back. A test moves the clock a year ahead and collects a paid invoice (28 December, `contracts/factory/src/test.rs`); we didn't wait for a real one.
- **A collected invoice doesn't go back to unpaid** when the network archives its contract. We read this in the RPC's code; we didn't wait for a real one to be archived.
- **No secret keys** in the repo's history, searched by pattern.

## Known and left as it is

- The wallet kit brings libraries with known problems. On 24 December we moved those to fixed versions (`overrides` in `app/package.json`): `npm audit` went from 33 open advisories, 13 of them high, to 14, all low. The 14 come from one library, `elliptic`, which has no fixed version yet. We tested our pages with the new versions, not every wallet in the kit. On 30 and 31 December four new notices came out, all high, for `ws`, another library the kit brings. We moved it to fixed versions on the 31st, and `npm audit` is back to those 14. That didn't change the pages we publish: built before and after, every file is the same except for the build's own ID.
- Two Rust packages have open notices: `crypto-bigint` 0.5.5 ([RUSTSEC-2026-0387](https://rustsec.org/advisories/RUSTSEC-2026-0387)) and `curve25519-dalek` 4.1.3 ([RUSTSEC-2026-0620](https://rustsec.org/advisories/RUSTSEC-2026-0620)). Both are in the simulator our tests run on, and Stellar's newest SDK (30.1.0) still brings them. Neither is in the contracts, and [CI checks it](../.github/workflows/dependencies.yml).
- The age of an account is read from one public server, Horizon. If it lies or fails, the page shows a wrong hint or none; it never decides whether you can pay.
- The website on an invoice is written by whoever made it. A lookalike website that lists the thief's account gets a question, "did you already know it?", not a "Don't pay". A customer who says yes without looking can still be fooled.
- The page trusts the wallet: it sends what the wallet signed without comparing it with what it asked for.
- The test wallet (added 24 December) keeps its secret keys (two, a third since 28 December and a fourth since the 31st) in the browser's localStorage. They only sign with the testnet passphrase and only hold practice money, so losing them costs nothing. A real wallet's key never reaches the page.
- If a business you paid gets a new account, invoices with the old account still say "same account you paid before".
- If a deposit is older than about 7 days, the network no longer says which payment it was. The page warns and tells the customer to ask the business before paying again.

## The code for a call, 28 December 2026

| What could happen | What stops it |
| --- | --- |
| A thief tries many invoices until one gives the business's 20 digits. | There are 10^20 codes, and each try means working out another address. At a billion tries a second, it takes about 3,000 years on average. |
| The customer reads the code out and the business says "yes" without looking. | The customer's page doesn't show it. They have to type what they hear. |
| Half a code, or one digit wrong. | Fewer than 20 digits is no answer. One wrong digit turns paying off until they type it again. |
| The website lists other accounts, and someone types a code that matches. | The website's no comes first, and paying stays off. |

Known and left as it is: we can't tell who picks up the phone. A thief who gets the customer to call them can read the code of their own invoice.

## The account that refuses fake invoices, 28 December 2026

`contracts/guard` is the newest contract and only runs on testnet. The same people who wrote it reviewed it.

| What could happen | What stops it |
| --- | --- |
| A signature hides something else next to a good payment: an approval, a burn, a new contract. | Every call in the signature has to be a payment of that invoice, or the whole thing is refused. |
| The same invoice is sent twice, or one signature pays it in several pieces. | The account keeps what it paid to each invoice, and refuses to go over what it bills. |
| A thief brings a factory of their own, or another token with the same name. | The account uses the factory it was made with, and the token written on the invoice. |
| Someone who isn't the owner approves a business, changes the key or takes the money out. | Those four need the owner's signature. The key that pays can't do them. |
| The person was fooled, or a page lied to them. | The network asks the account, not the page. We sent two such payments anyway, and [both](https://stellar.expert/explorer/testnet/tx/be207f15db8a7bd3fcb9cdcb6ba3ecc16ed858c48c3ce6cd414db57d9ac06a7b) [failed](https://stellar.expert/explorer/testnet/tx/e30d6e3876d8f29398207201b64aa2e112c89232624bef72f210ab47bc48b4a4). |

Then we took its rules out one at a time, in 13 ways, to see if a test noticed. Two went unnoticed: paying with another token, and making an account without its owner's signature. The contract refused both, but no test said so. We added the two checks, and now the tests catch all 13.

Known and left as it is: the owner can approve a wrong account, and the key can pay an invoice that someone made up in the name of an approved business. That money goes to the business.

## The page that opens that account, 31 December 2026

The contract is the same. What is new is [the page](https://eras256.github.io/memoless/account/), and the same people who wrote it reviewed it.

| What could happen | What stops it |
| --- | --- |
| Someone takes the key that pays out of the browser. | It only pays invoices of businesses the owner approved. The owner lets another key pay with one transaction, and the old one stops working. |
| A thief sends the owner a link that asks to let the thief's key pay. | The page shows the key and says to check it with the person first. If the owner says yes anyway, that key can't approve anyone, take the money out or pay a business that wasn't approved. |
| Someone opens an account at the address of yours before you do. | The address comes from your wallet's, and opening it needs your wallet's signature. |
| The owner approves a business without checking it. | The questions of a first payment come first: its website, or the code of a call. If the website lists other accounts, there is no button to approve. |
| Two people pay the same invoice. | The page asks the network again right before paying. The account refuses to go over what the invoice bills, counting only what it paid itself. |

Trying a real wallet changed the design. The first version asked the wallet to sign for the account, and Varial said no, because the account is a contract. Now the browser makes the key that pays, and the wallet only signs ordinary transactions.

Known and left as it is: that key is in the browser's localStorage, with no password. And the owner trusts the page when they approve: a copy of it could get them to approve a thief.

## The early payment, 28 December 2026

`contracts/advance` is newer than the rest and only runs on testnet. The same people who wrote it reviewed it.

| What could happen | What stops it |
| --- | --- |
| Whoever pays early waits for the customer to pay first, then takes the difference with no risk. | `fund` is refused once the invoice received anything, or after the due date. |
| Someone calls the way out for a wrong token with the invoice's own token, and the person who paid early gets nothing. | That way out refuses the invoice's token. |
| Someone collects the invoice before it is shared out. | `settle` shares out the balance, not what `collect` says. |
| One of the two accounts can't receive. | The other one still gets its part, and the rest waits for the next call. We did it on testnet: [the business gets 0.5 USDC](https://stellar.expert/explorer/testnet/tx/57b546b9e5e567ed163f3a5145f03b80a6ed514155b2a1c8a188c6a3b44f8fba) while the other account has no trustline, and [the 9.5 later](https://stellar.expert/explorer/testnet/tx/44fa55e3ce856e1ed3a7dbcedd83ee4f7d3b25e8a8283f7abe26976bf2c0e3ea). |
| A thief makes the contract in the business's name, or with a factory of their own. | The business has to sign it, and both pages compare the code, the factory and the invoice before anyone can pay. |

Known and left as it is: a stranger can send a tiny amount to the invoice and block the early payment. They lose what they send, and the business has to make another invoice.
