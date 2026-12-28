# Memoless

[![ci](https://github.com/Eras256/memoless/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/Eras256/memoless/actions/workflows/ci.yml)

If someone edits your invoice, your customer's page says "Don't pay". **The address is the invoice:** the money can only go to the account on it.

[Try it](https://eras256.github.io/memoless/) · [Our mainnet invoices, read live](https://eras256.github.io/memoless/mainnet/) · [Video, 70 seconds](https://eras256.github.io/memoless/demo.mp4) · [How it works](#how-it-works) · [Every transaction](#a-run-on-testnet)

![The home page: an invoice with its account changed, and the answer "Don't pay. This invoice was edited after it was made."](docs/img/home.png)

Someone gets into an email thread, changes the account on an invoice and sends it on. It looks the same, the customer pays, and the money is gone. The FBI received reports of $3,046,598,558 lost to business email compromise in 2025, the fraud this belongs to ([IC3 2025 report](https://www.ic3.gov/AnnualReport/Reports/2025_IC3Report.pdf), PDF page 26; the figure covers every form of it, not only invoices).

Memoless works out an invoice's Stellar address from the invoice itself: who gets paid, the token, the amount, the date and the text. Edit one of them and the address is another one, so the customer's side can say so before any money moves. If a thief writes the whole invoice again, the page asks the business's own website whose account it is.

**Why now:** banks already had to answer this question. Since 9 October 2025, banks in the euro area must offer to check, for free and before you pay, that the name matches the account ([European Central Bank](https://www.ecb.europa.eu/paym/retail/instant_payments/html/instant_payments_regulation.en.html), "Verification of payee"). A Stellar transfer has no such step of its own. Memoless adds a check before paying an invoice. It isn't the banks' check: it compares the invoice with its own address, with the accounts you paid before and with the business's website, and no bank stands behind the answer.

**Who it is for:** freelancers and small studios that send invoices by email or chat and get paid in digital dollars by customers in other countries.

**Who would pay:** the business, for keeping its invoices and customers in one place across devices. Checking and paying an invoice would stay free. This is a plan: it isn't built, and we haven't tested it with any business.

Built for Stellar Hacks: Full Orbit (DoraHacks, 14-29 Dec 2026). You make, pay and collect invoices on testnet. We also paid and collected [seven small invoices of our own on mainnet](#seven-invoices-on-mainnet), and [a page](https://eras256.github.io/memoless/mainnet/) reads them live.

## For judges, 60 seconds

Nothing to install, and no wallet. Or watch it first: [the whole story in 70 seconds](https://eras256.github.io/memoless/demo.mp4), with no voice.

1. **[Open an edited invoice](https://eras256.github.io/memoless/pay/#i=eyJpbnZvaWNlIjp7Im51bWJlciI6IjAwNDIiLCJmcm9tIjoiRXN0dWRpbyBOb3BhbCIsInRvIjoiQWNtZSIsImNvbmNlcHQiOiJCcmFuZCBkZXNpZ24iLCJ0b2tlbiI6IkNETFpGQzNTWUpZRFpUN0s2N1ZaNzVIUEpWSUVVVk5JWEY0N1pHMkZCMlJNUVFWVTJISEdDWVNDIiwicGF5ZWUiOiJHRFdVV1ZFS05RU01PQkhQTkRXWFVNWlhISUNEWlEzSUNRTURYVldWSjQ0TUJCWVczTDZGQjU2RyIsImR1ZSI6MTc5OTIxMzEyMSwicGFydHMiOlsiNTAwMDAwMDAwIiwiNTAwMDAwMDAwIl0sInNlY3JldCI6ImFkMzBmMzMzY2E2NjdkOWNjODNhYzZiMTg3OGJkNTBlIn0sImFkZHJlc3MiOiJDRElNSkNIUkFMSjc2M0xKNjVOQTRSWldOVkxSTzc3VkpFU1YzSlNQNldGTUpESExKNE5PMzRXWSJ9).** It's our example, with only the account changed. The page says "Don't pay" and the pay buttons stay off. Here is [the same invoice untouched](https://eras256.github.io/memoless/pay/#i=eyJpbnZvaWNlIjp7Im51bWJlciI6IjAwNDIiLCJmcm9tIjoiRXN0dWRpbyBOb3BhbCIsInRvIjoiQWNtZSIsImNvbmNlcHQiOiJCcmFuZCBkZXNpZ24iLCJ0b2tlbiI6IkNETFpGQzNTWUpZRFpUN0s2N1ZaNzVIUEpWSUVVVk5JWEY0N1pHMkZCMlJNUVFWVTJISEdDWVNDIiwicGF5ZWUiOiJHQk1DN1ZEVFVNWUJLN1pKQzJWNjI2S1dRT0dBQ1lBQ1I2UVRHU0dJMjRKSzdaQVQ2SVpOSDMyVSIsImR1ZSI6MTc5OTIxMzEyMSwicGFydHMiOlsiNTAwMDAwMDAwIiwiNTAwMDAwMDAwIl0sInNlY3JldCI6ImFkMzBmMzMzY2E2NjdkOWNjODNhYzZiMTg3OGJkNTBlIn0sImFkZHJlc3MiOiJDRElNSkNIUkFMSjc2M0xKNjVOQTRSWldOVkxSTzc3VkpFU1YzSlNQNldGTUpESExKNE5PMzRXWSJ9): the page says "Paid in full: 100 XLM to Estudio Nopal", with [its receipt](https://eras256.github.io/memoless/receipt/#i=eyJpbnZvaWNlIjp7Im51bWJlciI6IjAwNDIiLCJmcm9tIjoiRXN0dWRpbyBOb3BhbCIsInRvIjoiQWNtZSIsImNvbmNlcHQiOiJCcmFuZCBkZXNpZ24iLCJ0b2tlbiI6IkNETFpGQzNTWUpZRFpUN0s2N1ZaNzVIUEpWSUVVVk5JWEY0N1pHMkZCMlJNUVFWVTJISEdDWVNDIiwicGF5ZWUiOiJHQk1DN1ZEVFVNWUJLN1pKQzJWNjI2S1dRT0dBQ1lBQ1I2UVRHU0dJMjRKSzdaQVQ2SVpOSDMyVSIsImR1ZSI6MTc5OTIxMzEyMSwicGFydHMiOlsiNTAwMDAwMDAwIiwiNTAwMDAwMDAwIl0sInNlY3JldCI6ImFkMzBmMzMzY2E2NjdkOWNjODNhYzZiMTg3OGJkNTBlIn0sImFkZHJlc3MiOiJDRElNSkNIUkFMSjc2M0xKNjVOQTRSWldOVkxSTzc3VkpFU1YzSlNQNldGTUpESExKNE5PMzRXWSJ9).
2. **[Pay a test invoice](https://eras256.github.io/memoless/).** On the home page, one button pays an invoice on testnet. Then a thief tries to take the money twice: once with their own account on the invoice, and gets 0; once with the real one, and it goes to the studio. Further down, **Now try to rob it** lets you edit an invoice by hand, or make 1,000 random edits in your browser and count how many keep the address.
3. **[Open a perfect forgery](https://eras256.github.io/memoless/pay/#i=eyJpbnZvaWNlIjp7Im51bWJlciI6IjAwNDIiLCJmcm9tIjoiRXN0dWRpbyBOb3BhbCIsInRvIjoiQWNtZSIsImNvbmNlcHQiOiJCcmFuZCBkZXNpZ24iLCJ0b2tlbiI6IkNETFpGQzNTWUpZRFpUN0s2N1ZaNzVIUEpWSUVVVk5JWEY0N1pHMkZCMlJNUVFWVTJISEdDWVNDIiwicGF5ZWUiOiJHRFdVV1ZFS05RU01PQkhQTkRXWFVNWlhISUNEWlEzSUNRTURYVldWSjQ0TUJCWVczTDZGQjU2RyIsImR1ZSI6MTc5OTIxMzEyMSwicGFydHMiOlsiNTAwMDAwMDAwIiwiNTAwMDAwMDAwIl0sInNlY3JldCI6IjVlMWYwYzlhYjI3ZDQ0MzZiOGExZjNlMDdjNjJkOTU0Iiwid2Vic2l0ZSI6ImVyYXMyNTYuZ2l0aHViLmlvIn0sImFkZHJlc3MiOiJDQUZUNElYRE5VTUxLN0ZLVUFJRlhMUzRBSDJDTFZIRVZKVVlPN0lGNkpKUU8yM1RSRE9EU0JFRyJ9).** The thief wrote the invoice again with their own account and worked the address out again, so it matches. The page asks the website written on it, our [example studio's](https://github.com/Eras256/Eras256.github.io), which lists another account: "Don't pay", and the pay buttons stay off. Here is [the studio's real one](https://eras256.github.io/memoless/pay/#i=eyJpbnZvaWNlIjp7Im51bWJlciI6IjAwNDIiLCJmcm9tIjoiRXN0dWRpbyBOb3BhbCIsInRvIjoiQWNtZSIsImNvbmNlcHQiOiJCcmFuZCBkZXNpZ24iLCJ0b2tlbiI6IkNETFpGQzNTWUpZRFpUN0s2N1ZaNzVIUEpWSUVVVk5JWEY0N1pHMkZCMlJNUVFWVTJISEdDWVNDIiwicGF5ZWUiOiJHQk1DN1ZEVFVNWUJLN1pKQzJWNjI2S1dRT0dBQ1lBQ1I2UVRHU0dJMjRKSzdaQVQ2SVpOSDMyVSIsImR1ZSI6MTc5OTIxMzEyMSwicGFydHMiOlsiNTAwMDAwMDAwIiwiNTAwMDAwMDAwIl0sInNlY3JldCI6IjVlMWYwYzlhYjI3ZDQ0MzZiOGExZjNlMDdjNjJkOTU0Iiwid2Vic2l0ZSI6ImVyYXMyNTYuZ2l0aHViLmlvIn0sImFkZHJlc3MiOiJDQTNNV0g3R1NTUlVFQkVRTkdCRlRYWjQ3NVpRQUw2QUhLQVJHUFZHNzI0U0dSQ0tOREtGUTVDRyJ9): the same website says yes, and the page asks whether you already knew it.
4. **[Do it all yourself](https://eras256.github.io/memoless/invoice/)**, in about a minute more. Press **Fill in an example** and make the invoice, open its payment page, tick that you knew the website, pay with **Use a test wallet**, press **Collect it**, and on the dashboard press **Collect with a test wallet**. The pages make the test wallet, so nothing is installed. The example pays our example studio; to be paid yourself, press **Use a test account** instead. Change the account in your link and the page says "Don't pay".
5. **[Pick Mainnet at the top](https://eras256.github.io/memoless/mainnet/).** The page reads our seven invoices from Stellar's main network: our own money, paid and collected. You can look and open each transaction, not pay.

What you will see:

| 1. An edited invoice | 3. A perfect forgery | 3. The studio's real invoice |
| --- | --- | --- |
| ![The page says "Don't pay. This invoice was edited after it was made." and the pay buttons are off](docs/img/edited-invoice.png) | ![The page says "Don't pay. This account isn't one of those on eras256.github.io."](docs/img/website-lists-another.png) | ![The page says "eras256.github.io lists this account as its own" and asks whether you already knew that website](docs/img/website-lists-it.png) |

Steps 4 and 5, after paying:

| The customer paid, and can tell the business | The business: the money waits to be collected | Our first invoice on mainnet |
| --- | --- | --- |
| ![The page says "Paid in full: 100 XLM to Example studio" and offers WhatsApp, email or a copy of the link to tell the business](docs/img/paid-in-full.png) | ![The dashboard says "Paid: collect it", with 100 XLM ready to collect](docs/img/dashboard-collect.png) | ![The mainnet page says "1 of 1 XLM paid, and collected", with the invoice's address](docs/img/mainnet-invoice.png) |

And the thief from step 2:

![The six steps of the test invoice: the thief gets 0 with their own account, and then sends the real collect and the studio gets the 10 XLM](docs/img/thief-run.png)

### By what you score

| | Look here |
| --- | --- |
| Working product | Steps 1 to 5 above, with no wallet. Or [one command](#how-to-run) that pays, attacks and collects on testnet |
| Innovation | [The address comes from the invoice](#one-w-address-per-invoice-or-an-address-that-is-the-invoice), and Protocol 30 numbers each payment to it. [The format is written down](spec/README.md) so any wallet can check an invoice. [What isn't new](#what-is-new-and-what-isnt) is there too |
| Market fit | Who it is for and why now are at the top. We have no users yet: [two people who know us](#what-testers-told-us) tried it and said what stands in the way |
| Code quality | 128 tests: 34 for the contracts, 43 for the checks, 40 for the pages' code and [11 that open the built pages in Chrome](app/browser/pages.test.mjs). Two of them attack it at random: [3,000 edits](src/spec.test.ts) and [200 thefts](contracts/factory/src/test.rs). [A second implementation](spec/check.py), in Python with no libraries, has to give the same addresses. CI also compares the code with what runs on testnet. [Our own review](docs/self-review.md) lists what we found |

## What we use from Stellar

| Piece | What it does here | Where |
| --- | --- | --- |
| **`W…` addresses, new in Protocol 30** ([CAP-84](https://github.com/stellar/stellar-protocol/blob/master/core/cap-0084.md)) | Each payment of an invoice has its own number: 1 for the deposit, 2 for the balance. Nobody types a memo, and the network writes the number in the transfer | [`src/address.ts`](src/address.ts), [`src/chain.ts`](src/chain.ts). In the run below the network wrote `to_muxed_id: 1` on [the first payment](https://stellar.expert/explorer/testnet/tx/e287949352c18a807b4290864cae2581b86a4b39ab85742eef1b391b4c2ac08e) and `2` on [the second](https://stellar.expert/explorer/testnet/tx/2b4fc2acf7c44c6327a23964b188930a51fd39fc3e666c75543afcaf7c6adba5) |
| **A contract's address, known before the contract exists** | We work it out from the invoice's terms, so the customer can pay before anything is created | [`src/address.ts`](src/address.ts), [`contracts/factory`](contracts/factory/src/lib.rs) |
| **Smart contracts** (soroban-sdk 30) | The first collect creates the invoice's contract and pays the account in its terms. No other account can be paid | [`contracts/`](contracts) |
| **Token contracts** (testnet XLM and USDC) | The customer makes a normal transfer. There is no contract of ours to call or approve | [`app/src/lib`](app/src/lib) |
| **[SEP-1](https://github.com/stellar/stellar-protocol/blob/master/ecosystem/sep-0001.md)** (`stellar.toml`) | On a first payment, the page asks the business's website which accounts are theirs | [`src/website.ts`](src/website.ts) |

`W…` addresses alone don't make this different: other projects use them too. What we add is that the address they number comes from the invoice.

Built with `@stellar/stellar-sdk` 17.5.0, stellar-cli 30.0.1, Next.js 16.5.1 and Stellar Wallets Kit 2.8.0.

### What we say, and where to check it

| We say | Check it |
| --- | --- |
| You can pay an invoice before its contract exists | [50 XLM paid to an address with no contract yet](https://stellar.expert/explorer/testnet/tx/e287949352c18a807b4290864cae2581b86a4b39ab85742eef1b391b4c2ac08e) |
| An edited invoice collects nothing | [A thief puts their own account in the invoice, collects and gets 0](https://stellar.expert/explorer/testnet/tx/16ccf503cb5029b3c6c3d1ad0e71b47391e97fbd57ae57b116bd8b6f48ce7071) |
| The money can only go to the account in the invoice | [The thief sends the collect of the real invoice, and the 50 XLM go to the studio](https://stellar.expert/explorer/testnet/tx/97b5dd35be16a63656c8b3654878cfa87d3d9c9eb0fa34b98da040746be24605) |
| A thief who writes the whole invoice again gets caught by the business's website | Step 3 above: the forgery names the website, and the website doesn't list the thief's account |
| Any wallet can check an invoice without our code | [The format](spec/README.md), with examples. [`spec/check.py`](spec/check.py) does it in Python with no libraries: `python3 spec/check.py "<link>"`. No wallet has it yet |
| Changing the payment number can't send the money elsewhere | The number is only the payment; the invoice is the contract ([test](src/spec.test.ts)) |
| Nobody can take the website off an invoice, or change it | It is one of the terms, so the address would be another one ([test](src/address.test.ts)) |
| Anyone can make, pay and collect an invoice with nothing installed | Step 4 above. Ours, after the website said yes: 100 testnet XLM [paid](https://stellar.expert/explorer/testnet/tx/9a7e5e1af66d87cfe52647cbcb85bdaa26ceb8b586e6f4d20e72d899cb5aa204) and [collected](https://stellar.expert/explorer/testnet/tx/c4e4df50f8d035ed5bc5d725e8ed188da523b297e9fe4c9594a8303226474d41) |
| The same contracts work on mainnet | Seven invoices of ours. The first one, 1 XLM: [paid](https://stellar.expert/explorer/public/tx/01fa44dd6153cb7c291d453ecc7b91624177f71cc2d2c2d9a2f7e0d413f02268) and [collected](https://stellar.expert/explorer/public/tx/4c1ba4dbde6186f95bd137216956107cf9d6006d3a29a2f1e1316a390da0f924). [The whole run](#seven-invoices-on-mainnet), or [read live](https://eras256.github.io/memoless/mainnet/) |
| It works with testnet USDC | [10 USDC collected](https://stellar.expert/explorer/testnet/tx/e9935f3d51780f5edc8bc91c92bc282464e106e10779569dae87e73ae160d70f) |
| Nobody can change where an invoice pays, us included | No owner, admin or upgrade in [`contracts/factory`](contracts/factory/src/lib.rs) or [`contracts/invoice`](contracts/invoice/src/lib.rs) |
| The code here is the code on testnet | Every [CI run](https://github.com/Eras256/memoless/actions/workflows/ci.yml) builds it and compares it with [`contracts/testnet.sha256`](contracts/testnet.sha256) |
| This repo started during the event | [First commit](https://github.com/Eras256/memoless/commit/e75cc07), 14 Dec 2026 |

To see the attack again with new accounts, run the demo below.

## What is new, and what isn't

**What we add:** the page asks the business whose account it is. A thief can write a perfect invoice of their own, and its address will match. The business's website can be one of the terms, and on a first payment the page asks it for its accounts: if it lists others, the pay buttons stay off. The rest is kept small. The invoice travels in the link, not on a server of ours. The business deploys nothing and signs nothing to make one, unless it wants to be paid early. The money that reached the address says whether it's paid, so nobody has to report the payment, and no owner, admin or operator stands behind the contracts.

[Sendrun's comparison](https://github.com/enzoblain/Sendrun/blob/4a17800cc7e831c5f108961db48c1a6c0e98236c/docs/comparison.md), written by another team in this event after reading our code, calls Memoless "the closest one we found". In their words, it "paid and collected an invoice on mainnet", "hashes the readable invoice so that an edited one is detected, and collects any token sent by mistake". They also say what we lack: a refund, and calling other contracts. We still don't call other contracts. Since they wrote it, the business can refund the whole payment, or only what was overpaid, from the dashboard. It isn't built into the contract, as theirs is: it's a normal payment that the business decides and signs. The same page lists 16 entries whose contracts credit a plain transfer afterwards, each only through keys chosen in advance.

**Not new:**

- **An address that comes from the payment's own terms, paid before its contract exists.** At least three other projects in this event do it on Stellar too:
  - [Kite](https://github.com/Kite-01/stellar-contracts) is for merchant checkouts. An operator settles each payment and an admin can upgrade the factory. It also swaps tokens and refunds, which our contracts don't do.
  - [TieOut](https://github.com/Automationbot24x7/tieout) keeps a seller's books. Its pay page checks the invoice before showing the address, it handles refunds, and it is built to take payments from an exchange, which can't pay us. Each seller has a contract of their own and records every invoice in it. Whose contract it is, its README says, "only the seller can tell you". That is the question our page asks the website.
  - [Sendrun](https://github.com/enzoblain/Sendrun) turns a contract call into an address: the money pays for the call, or can be refunded.

  The parts are older: Ethereum has [CREATE2](https://eips.ethereum.org/EIPS/eip-1014), and Stellar contracts can [derive an address before deploying](https://docs.rs/soroban-sdk/30.0.0/soroban_sdk/deploy/index.html).
- **A warning for an edited invoice.** [Waxbill](https://github.com/oopsitsfay/waxbill) signs each invoice with a post-quantum key, and its contract rejects one that was changed. The customer pays by calling that contract: [its docs](https://github.com/oopsitsfay/waxbill/blob/452816e10010b8363b03c73fb6243061d0a217b1/docs/developing.md#current-limits) say the pay page doesn't count a transfer sent straight to the invoice's address. In Memoless a normal transfer is the payment.
- **A check of who is behind an address.** [Drawee](https://github.com/Yeypayeyy/Drawee) ties a company's LEI, its number in a public worldwide register, to one address, and pays only that one. Before it registers a company, its verifier can look at the `stellar.toml` of the company's site too. It is stronger for companies that have an LEI and a verifier to vouch for them. Memoless is for a freelancer or a studio that has neither: it asks their website, or says to call.
- **One `W…` address per invoice.** It tells the business which invoice was paid. [Our first version](https://github.com/Eras256/memoless/blob/0b1dced/docs/first-version.md) did only that, and other projects do it too. The table below says what changes.
- **Escrow** holds the money until something happens, and the customer pays by calling its contract. It fits when the two sides don't trust each other yet. Memoless is for an invoice you already mean to pay: a normal transfer, and the business can collect at any time.

### One `W…` address per invoice, or an address that is the invoice

| | One `W…` address per invoice | The address is the invoice |
| --- | --- | --- |
| What the address comes from | A number the business picks | The invoice's own terms: account, token, amount, date and text |
| If someone edits the invoice | The number says nothing about it | The address no longer matches, and the payment page says "Don't pay" |
| Where the money waits | In one account or contract, with the other invoices' money | Each invoice at its own address |
| How anyone knows which invoice was paid | The number is only in the token's event, which a contract can't read. Someone has to read it and keep the tally | The address's own balance |
| What it costs the business | It can collect many invoices at once | One collect per invoice, and the first one creates its contract |

## What the business gets

- **It can check a pile of invoices to pay.** On [the Pay page](https://eras256.github.io/memoless/pay/), paste up to 20 links and each one says "Don't pay", "Check who it is" or "Matches", with the same check as its own page. Nothing is paid from the list. "Try three examples" loads a real invoice, an edited one and a perfect forgery.
- **Send it anywhere.** The link goes by WhatsApp, email, the phone's own share menu or a copy. The message above it never writes the account, because that is the part a thief edits.
- **It knows what waits.** The dashboard says "Paid: collect it" while the money is on the invoice, "Paid and collected" after, and "overdue" when the day has passed.
- **The customer can tell them.** Right after paying, the customer can send the receipt's link by the same ways. Memoless sends nothing by itself.
- **It can give the money back.** The business can refund the whole payment, or only what was overpaid, from the dashboard. It's a normal payment that the business signs. The receipt, its PDF, the dashboard and the Excel list then say "Refunded", with the transaction, and the payment page says not to pay it again.
- **It can get paid early by someone it knows, on testnet.** One person pays part of an invoice today, and gets paid first when the customer pays: [9 XLM early](https://stellar.expert/explorer/testnet/tx/2859c98b82f1f890fd6c04b44a26b374e77963169225a0fb125aa02dd25a4a47), [the customer pays 10](https://stellar.expert/explorer/testnet/tx/4775c01a927355f05bde04b8391cf76b2194c3483653935cec8b283f6fe50000), [9.5 to that person and 0.5 to the business](https://stellar.expert/explorer/testnet/tx/7a754afae0474843ba42598a87557595c4ee09e1eee8389914370510397fb1d0). The customer pays the same address that comes out of the invoice, and [their page](https://eras256.github.io/memoless/pay/#i=eyJpbnZvaWNlIjp7Im51bWJlciI6IjAxMDciLCJmcm9tIjoiVGVzdCBzdHVkaW8iLCJ0byI6IlRlc3QgY3VzdG9tZXIiLCJjb25jZXB0IjoiRWFybHkgcGF5bWVudCB0ZXN0IiwidG9rZW4iOiJDRExaRkMzU1lKWURaVDdLNjdWWjc1SFBKVklFVVZOSVhGNDdaRzJGQjJSTVFRVlUySEhHQ1lTQyIsInBheWVlIjoiQ0JLWks2VUlSVklMWUNaTFlKMkZNTzJKR1Y2TUZEQ05XWDROUFU3TE81M1hOUURGU0tMNTRGQUoiLCJkdWUiOjE3OTk3MTE5OTksInBhcnRzIjpbIjEwMDAwMDAwMCJdLCJzZWNyZXQiOiJiZWU4YTNiYzBhNWZlYzM5ZmVlMGM3ZWI2NjFhNjA3ZiJ9LCJhZGRyZXNzIjoiQ0RMVkQzQk1JNERJVlpERkNHVVJJQUlTSUdBU1ZZUlNXWjZQVVRCUVpEWlQzWUxKQzdZNkRIT0wifQ) checks the contract behind it. [Lockbox](https://github.com/linoxbt/Lockbox), also in this event, does this with more tools and on mainnet. [The limits](#what-it-doesnt-do) are below.
- **A receipt anyone can open.** Its page reads what arrived from the network every time, with no wallet. It can be saved as a PDF, with a code that opens the page again.
- **A list for the accountant.** The dashboard adds up what was billed, received and is still missing, one total per currency, and saves it all as an Excel file.

There is no PDF of an invoice that hasn't been paid. A PDF is what a thief edits, so before the payment there is only the link.

## How to run

Node 22.12 or newer and internet. No keys, no Rust, nothing to configure. It takes under a minute.

```bash
npm install
npm run demo
```

It creates three testnet accounts (a studio, its customer and a thief) and runs the whole story: an invoice paid before its contract exists, three forgeries, a theft attempt and the collection. Every hash goes to `demo-output/run.json`. `AGENTS.md` has the other commands.

## How it works

```mermaid
flowchart TB
  subgraph B["Business's browser"]
    make["Writes the invoice.<br/>Its terms give its address"]
  end
  subgraph C["Customer's browser"]
    check["Works out the address<br/>again and compares<br/>the account"]
  end
  site["Business's website<br/>stellar.toml"]
  subgraph S["Stellar testnet"]
    token["Token contract<br/>XLM or USDC"]
    address["Invoice address<br/>can hold money before<br/>its contract exists"]
    factory["Factory contract"]
    account["Account written<br/>on the invoice"]
  end
  anyone["Anyone, usually<br/>the business"]
  make -- "1. A link with the invoice in it" --> check
  check -. "2. First payment: is this account yours?" .-> site
  check -- "3. Pays from their wallet" --> token
  token --> address
  anyone -- "4. collect, with the invoice's terms" --> factory
  factory -- "Creates the contract if needed" --> address
  address -- "The money can only go here" --> account
```

The same, seen from the customer's page:

```mermaid
flowchart TD
  open["The customer opens the link"] --> match{"Do the terms give<br/>this address?"}
  match -- "No" --> stop["Don't pay:<br/>the invoice was edited"]
  match -- "Yes" --> before{"Paid this business<br/>before, on this device?"}
  before -- "Yes, same account" --> pay["Pay"]
  before -- "Yes, another account" --> stop2["Don't pay:<br/>another account"]
  before -- "No" --> ask{"What does its<br/>website say?"}
  ask -- "Lists other accounts" --> stop3["Don't pay:<br/>not their account"]
  ask -- "Lists this account" --> knew["Did you already know<br/>this website?"]
  ask -- "No list, or no website" --> phone["Call them and compare<br/>the whole account"]
  knew -- "The customer says yes" --> pay
  phone -- "The customer says it matches" --> pay
  pay --> waits["The money waits at<br/>the invoice's address"]
  waits --> collect["Collect: it goes to the<br/>account on the invoice"]
```

There is no server of ours in it. The pages are static files that read Stellar through a public RPC.

1. **The business writes an invoice.** No transaction, no fee, no contract of its own. The invoice travels in a link.
2. **The customer opens it.** Their side works out the address again and compares the account with the ones they paid before. The first time, it asks the website written on the invoice.
3. **They pay with a normal token transfer.** The invoice contract doesn't need to exist yet. Each payment has its own `W…` address (Protocol 30, CAP-84): 1 for the deposit, 2 for the balance.
4. **Anyone sends the `collect`.** It creates the contract if needed and moves the money, which can only go to the account in the invoice.

What the customer sees before paying (`src/check.ts`):

| Answer | When |
| --- | --- |
| `ok` | The address matches and this account was paid before |
| `changed` | The invoice was edited: its terms give another address |
| `other_account` | The address matches, but this business was paid at another account before |
| `new_account` | The address matches and this business was never paid before. The page asks their website; with no website, call them and compare the account |

The business can write its website on the invoice. On that first payment the page asks the site itself (`src/website.ts`), with nothing to type. It reads the `ACCOUNTS` list in the site's `stellar.toml`, the file [SEP-1](https://github.com/stellar/stellar-protocol/blob/master/ecosystem/sep-0001.md) defines for this, straight from the browser:

| The site says | The page says |
| --- | --- |
| It lists this account | Did you already know this website? Paying stays off until the customer says yes |
| It lists other accounts | Don't pay. The pay buttons are off |
| No list, or it can't be read | Nothing good or bad: call them and compare the account |

Whoever makes an invoice chooses the website on it, so there are three things a forger can write there, and none of them helps:

- **The real website:** it doesn't list their account, so the page says "Don't pay".
- **One of their own:** it says yes, so the page doesn't take that as an answer. It shows the name and asks the customer whether they knew it. They can also type the website they do know, and that one decides.
- **None:** the page asks the customer to type the business's website, or to call and compare the whole account.

Next to that answer the page says when the account was opened, read from the network's history (`src/account.ts`). An account from yesterday is odd for a business that says it has billed that way for years. It's a hint and never turns paying on or off: a thief can use an old account.

The business finds out first: right after making the invoice, the page asks its website and says what the customer will see.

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

`python3 spec/check.py` and `npm test` work out the seven addresses too, from [`spec/vectors.json`](spec/vectors.json).

## Contracts

| | Testnet | Mainnet, our own test |
| --- | --- | --- |
| `contracts/factory`: gives each invoice its address, creates it, collects | [`CC4LPNCU4H7CFBB7FIQQDAREGI5Y37JE2Z5HRUSAK4OYCRRKQBAS4QAK`](https://stellar.expert/explorer/testnet/contract/CC4LPNCU4H7CFBB7FIQQDAREGI5Y37JE2Z5HRUSAK4OYCRRKQBAS4QAK) | [`CCFXY2JMUQXXYTIO7FBTODK5HHR5JAZ7WQTCZXFKJKJXEZB3PMZWGDA4`](https://stellar.expert/explorer/public/contract/CCFXY2JMUQXXYTIO7FBTODK5HHR5JAZ7WQTCZXFKJKJXEZB3PMZWGDA4) |
| `contracts/invoice`: one per invoice | Created by the factory from wasm `730cc086…` | The same wasm, `730cc086…` |
| `contracts/advance`: only for an invoice that can be paid early. It is that invoice's payee and shares the money out | Made by the business from wasm `161cd02d…`, like [this one](https://stellar.expert/explorer/testnet/contract/CBKZK6UIRVILYCZLYJ2FMO2JGV6MFDCNWX4NPU7LO53XNQDFSKL54FAJ) | Not there |

- **No owner, no admin, no upgrade.** Whoever could change the invoice code could take money already sent to an address.
- **No check can lock money.** Odd terms (a negative amount, a past date) still collect, and a payment in the wrong token does too.
- **The total lives on the ledger** (`received`), so it doesn't depend on RPC's event history. Only the split between deposit and balance does (about 7 days).
- **You can check what is running.** Rust is pinned, and CI fails if this code doesn't build to the same bytes as the contracts on testnet (`contracts/testnet.sha256`).

```bash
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
| Paying from a browser wallet | Done by hand with Varial 5.55.0 on testnet from these pages, 23 Dec 2026 ([its screen](docs/img/varial-confirm.png): no memo to type). 2 XLM: [paid](https://stellar.expert/explorer/testnet/tx/71642f7491039ded154c5764619cb13b0baef373dbddd91bf57c504c12cf7ce9) and [collected](https://stellar.expert/explorer/testnet/tx/63b9f30ba67da918cf4efd4329f14e8d9d09bb07a1669f546d9384bad27c5903). 1 USDC: [paid](https://stellar.expert/explorer/testnet/tx/7397fb7ccf7585992ce1d4ba40b120db003ebbfc009c3b27cb3a48098f6a2356) and [collected](https://stellar.expert/explorer/testnet/tx/d3db4df6070dda1f4503ef213a2beb16b317d9723640cddd74a42f0e803b65d4). Neither invoice had a contract when it was paid. Our own test: we made the business's account for it. On an earlier build, Varial's own Send also [paid an invoice address](https://stellar.expert/explorer/testnet/tx/1f9dcfb0fea990b7f2cac3a8b4179710ae23767d563edefda291a5e2a355e224). No other wallet tried |
| Asking the business's website | 24 Dec 2026, in Chrome: the website written on the invoice says yes, and with the page's test wallet the invoice is [paid](https://stellar.expert/explorer/testnet/tx/9a7e5e1af66d87cfe52647cbcb85bdaa26ceb8b586e6f4d20e72d899cb5aa204) and [collected](https://stellar.expert/explorer/testnet/tx/c4e4df50f8d035ed5bc5d725e8ed188da523b297e9fe4c9594a8303226474d41); on the forgery it says no and paying is off. The day before, typing the website, with a simulated wallet: the example studio's website lists the account, the customer [pays 20 XLM](https://stellar.expert/explorer/testnet/tx/d574cea239c25f31f738e836d92248406baf50bce47af5beb72ef10ebbe28e57) and the studio's account [gets them](https://stellar.expert/explorer/testnet/tx/666cf3b2f25a7bd24ffd7be21260ede61c3d74b872c773648c922da4bae8021f). We also asked a real company's website, `circle.com`: it lists its own account and not the forger's. That was only a read. Circle has nothing to do with this project |
| [The video](https://eras256.github.io/memoless/demo.mp4) | Recorded on 24 Dec 2026 on the live site and the explorer, in Chrome, paying with the page's own test wallet. Three real testnet transactions on one invoice: [the customer pays 100 XLM](https://stellar.expert/explorer/testnet/tx/393f2b67c57891739d3dc0787c2c06cade460bafc1950f6dce8144150e9d2b81), [the thief gets 0](https://stellar.expert/explorer/testnet/tx/48c146c03de7f8856a8e29557a1432a0b3e22eb2bb750887fb8cd47f36862a35) and [the studio gets the money](https://stellar.expert/explorer/testnet/tx/9f4420bfee8180b5be0cfa249eb23915d491f389c5e6659a2aa4e4da5ec0cc58). A script sent the thief's two. The two invoices in the first scene and the chat are drawn as examples; the chat shows the text our **Send by WhatsApp** button writes. The edited invoice is the link from step 1 and the forged one is the link from step 3. Its last nine seconds were redone on 28 Dec, to show [the mainnet page](https://eras256.github.io/memoless/mainnet/) with our seven invoices |
| [The pages](https://eras256.github.io/memoless/) in `app/` | Make, pay and collect an invoice on testnet. An invoice in two payments was run in Chrome only. On 24 Dec 2026, with the page's own test wallet, on a local build: [deposit](https://stellar.expert/explorer/testnet/tx/3a3a66aef4063c15370705a1d9e8d43e1f39a29acee4d2b0caf33b7fd1c71c55) and [collect](https://stellar.expert/explorer/testnet/tx/407f15511e6fe19c24a1d29cf7b45d565744df3f0628c44a6d231f0e50aa55fc) of the whole 100 XLM. Before that, with a script that signs with a throwaway account: [deposit](https://stellar.expert/explorer/testnet/tx/fa257c823725e44c1bc40675f1c3a324327503ba3764357d694cd70bad36aae3), [balance](https://stellar.expert/explorer/testnet/tx/8a1c1c8fb578151edd9e3356b6d59498867f4b60789a2e9cdd3a921a9bd85585), [collect](https://stellar.expert/explorer/testnet/tx/e934dcfea2210388a6d661d1db462bffa9f0c1f94e20d340584bb98659b93d09). |
| [The mainnet page](https://eras256.github.io/memoless/mainnet/) | Reads our seven invoices from two public nodes, `mainnet.sorobanrpc.com` and `rpc.lightsail.network`, which aren't ours. It has no wallet and no pay button |
| The test wallet | Testnet keys made in your browser and kept there: one for the business, one for the customer and one for the person who pays early. Friendbot sends them XLM, and they buy testnet USDC with it. It is only for trying the pages: a business would use its own wallet |
| Sending back the extra | 28 Dec 2026, in Chrome with the page's test wallet, on a local build. An invoice of 10 XLM [gets 12](https://stellar.expert/explorer/testnet/tx/e9387aed239fc46ec07ee261f50db1aec0c401bc91e7b35a55080687d9a732c9), is [collected](https://stellar.expert/explorer/testnet/tx/a9340781772c26ac977a51a343e0d6328897501ad2167402209b4f4c4a57f9f7), and the business [sends 2 back](https://stellar.expert/explorer/testnet/tx/7b2bcc430b840c694f7fd00c9b92facd36fec73264a3738ba52b7f3a318b2de8) to the account that paid. The same in testnet USDC: [12](https://stellar.expert/explorer/testnet/tx/3c3874a955b37629f99b641d8cb87a5ef75523f607ff19e16702ea794d30c2c0), [collected](https://stellar.expert/explorer/testnet/tx/6e66bf8e87cc7c52246899cc837a0e059cf8272315741d7bd025bf2267af45dc), [2 back](https://stellar.expert/explorer/testnet/tx/46d2f2a88a50f865b79d107e72b216c33dc331d98b986db01bc600a73d56a039). Pressed in two tabs at once, one payment reached the ledger |
| Refunding the whole payment | 28 Dec 2026, in Chrome at desktop and phone size, with the page's test wallet, on a local build. 10 XLM: [paid](https://stellar.expert/explorer/testnet/tx/cf5e32fe8085b2ef67d973d50521aea2446cdf9618668d0b4e27f972e1ac3f56), [collected](https://stellar.expert/explorer/testnet/tx/139d6838a7c8a4c99e2482b53aebcdc43d12f34c4695043ef48291c952179ae8), [refunded](https://stellar.expert/explorer/testnet/tx/d72dc511c933334afaf58b17cb910f51d5881b4929a0a3873ac2ab07beea7392). 12 XLM on an invoice of 10: [paid](https://stellar.expert/explorer/testnet/tx/ffa33c0febfc2d23fd185d725dc06f00f5eddf4b23a1925f6409fe428dfcd9c9), [collected](https://stellar.expert/explorer/testnet/tx/6c9dd0132b995381547ff16913152069fd2036bbb0fe3236d774beb5dd040e85), [the extra 2 back](https://stellar.expert/explorer/testnet/tx/3821364bea663359428b8d15be2691101662c7f5be2a81990ceedad4d28f0790), [the other 10 back](https://stellar.expert/explorer/testnet/tx/65ac0d5171739a80708308db38b8c6c3a4858937e5436fab52cf78d9674cde3a). 10 testnet USDC: [paid](https://stellar.expert/explorer/testnet/tx/338860c4e9e6e997208a890dbbaba669154a478de3dba50fd4c3f2b7e351023a), [refunded](https://stellar.expert/explorer/testnet/tx/8bb8bf2b9f8a0d226a5e4c7a8f2bc05378fc8884a4de7267ca1a416b38d1e711). Pressed in two tabs at once, one refund reached the ledger. Not tried with a browser wallet |
| Being paid early | 28 Dec 2026, in Chrome with the pages' test wallets, on a local build. At desktop size, 10 XLM: [9 paid early](https://stellar.expert/explorer/testnet/tx/2859c98b82f1f890fd6c04b44a26b374e77963169225a0fb125aa02dd25a4a47), [the customer pays](https://stellar.expert/explorer/testnet/tx/4775c01a927355f05bde04b8391cf76b2194c3483653935cec8b283f6fe50000), [shared out](https://stellar.expert/explorer/testnet/tx/7a754afae0474843ba42598a87557595c4ee09e1eee8389914370510397fb1d0). At phone size, 10 testnet USDC in two payments: [9 early](https://stellar.expert/explorer/testnet/tx/d5c67388fdc9007d6ae00f16bc5d7440c3a6c501131a4cf8d9525a83f618a430), [deposit](https://stellar.expert/explorer/testnet/tx/d1b87cdb2ceefd9780b4f6e53e6c2757eb2e2ddd00b743f9c9d7904005ea4e2c), [balance](https://stellar.expert/explorer/testnet/tx/3b924dd00d1b4e1432bf3cc36185c028b22465d3c3425ab3cd91475cbc344f44), [shared out](https://stellar.expert/explorer/testnet/tx/f0a5647e526dd16d2b2a125b5a8665a09c33f5223db70cb648641bc56a7eda15). We made every account. Also tried: a contract that isn't there, one for another invoice, a website that lists another account, a cancelled offer and an invoice that already received money. All of them were refused. Not tried with a browser wallet |
| The receipt, its PDF and the Excel list | Read from testnet, 24 Dec 2026, in Chrome: [the example](https://eras256.github.io/memoless/receipt/#i=eyJpbnZvaWNlIjp7Im51bWJlciI6IjAwNDIiLCJmcm9tIjoiRXN0dWRpbyBOb3BhbCIsInRvIjoiQWNtZSIsImNvbmNlcHQiOiJCcmFuZCBkZXNpZ24iLCJ0b2tlbiI6IkNETFpGQzNTWUpZRFpUN0s2N1ZaNzVIUEpWSUVVVk5JWEY0N1pHMkZCMlJNUVFWVTJISEdDWVNDIiwicGF5ZWUiOiJHQk1DN1ZEVFVNWUJLN1pKQzJWNjI2S1dRT0dBQ1lBQ1I2UVRHU0dJMjRKSzdaQVQ2SVpOSDMyVSIsImR1ZSI6MTc5OTIxMzEyMSwicGFydHMiOlsiNTAwMDAwMDAwIiwiNTAwMDAwMDAwIl0sInNlY3JldCI6ImFkMzBmMzMzY2E2NjdkOWNjODNhYzZiMTg3OGJkNTBlIn0sImFkZHJlc3MiOiJDRElNSkNIUkFMSjc2M0xKNjVOQTRSWldOVkxSTzc3VkpFU1YzSlNQNldGTUpESExKNE5PMzRXWSJ9), a half-paid invoice, an overpaid one in Japanese and one with the longest texts the form takes. We scanned the codes in the PDFs and opened the list in Excel. The WhatsApp and email buttons only write the message: your app sends it |
| Users | None yet |
| Outside opinions | [Two](#what-testers-told-us), from people who know us: a developer who works with us on another project, and Aldo Hernández, from KINEOS, who works in the industrial sector |

## What testers told us

Two people, both of whom we know. Neither is a customer.

### A developer

On 23 Dec 2026 we asked @edgadafi, a developer we know, to try the pages. They aren't a customer, and they aren't neutral either: they contribute code to another open source project of ours and use it in their own product. They answered in writing, in Spanish, and said we could quote them by name. The translation is ours; their words are below.

- **Would you bill with it?** "Yes, I would consider it for international USDC payments from recurring customers: removing the memo removes operating errors, and blocking account changes in email threads goes after a real risk."
- **Has an invoice's account ever been changed on you?** "I don't remember one; if they change the account, they say so at the start of the process."

What they found confusing, and what we did:

| They said | Now |
| --- | --- |
| The perfect forgery matches its address, which can make people "think the filter failed" | The page says why it matches, and what to do on a first payment |
| It isn't obvious "who pays the gas of the collect", or why anyone else would send it | The pages say that the wallet that signs pays the fee, usually the business's |
| The filter "depends on checking the business's website or calling" the first time | The website goes on the invoice and the page asks it alone. The customer only says whether they knew it |
| Setting up SEP-1 on their own domain is "a high barrier" for a small business or a freelancer | Still true: it is one line in a file, but it may need help. The page gives the line, checks that it works and says it's optional |

<details>
<summary>Their words, in Spanish</summary>

> **¿Qué no entendiste?** Para un cliente no técnico hay dos fricciones:
>
> - "Make a perfect forgery" sí coincide en dirección puede confundir al principio y hacer pensar que el filtro falló, hasta que queda claro que la primera vez depende de verificar el sitio web del negocio o llamar.
> - "Pay before its contract exists" y "anyone can send the collect" suenan raros, no queda obvio quién paga el gas del cobro ni por qué alguien externo querría ejecutarlo. Además, pedir que una pyme o freelancer configure SEP-1 en su dominio es una barrera alta.
>
> **¿Cobrarías con ella? ¿Por qué?** Sí la consideraría para cobros internacionales en USDC a clientes recurrentes: eliminar el memo quita errores operativos y bloquear cambios de cuenta en hilos de correo ataca un riesgo real.
>
> **¿Te han cambiado la cuenta de una factura, o a alguien que conozcas?** No recuerdo, si cambian la cuenta avisan al iniciar el proceso.

</details>

### Someone in the industrial sector

On 24 Dec 2026 Aldo Hernández, from KINEOS, who works in the industrial sector, made our example invoice and [paid it](https://stellar.expert/explorer/testnet/tx/8d7202bcbadcf79162f54add09f4c5f491c27d554c292482b1f7ec5ebd465d39): 100 testnet XLM, with the page's own test wallet. He is not a customer. He has previously contributed to security testing of another of our open-source projects, and we have discussed a potential joint experiment after this event. His feedback on Memoless is based on his hands-on experience using the application on testnet. He wrote in Spanish and said we could quote him by name. The translation is ours; his words are below.

- **Would you use it?** "Because of our work in the industrial sector, the problem of protecting payments to suppliers seems very relevant to me. I would consider using a tool like this, especially for important payments, if it could be integrated with the payment methods and invoicing systems we normally use."

| What stopped him | Now |
| --- | --- |
| He had to press "Make the invoice" three times before he saw it | The invoice was there from the first press, off the screen on a phone. Now the page goes to it, and pressing again doesn't make another one |
| He tried to pay before making the test wallet | One line at the top of the Pay box always says what comes next |
| It has to work with the payment methods and invoicing systems his company already uses | Still true: Memoless doesn't connect to any of them |
| Any business owner should be able to use it "without needing to understand blockchain or cryptocurrencies" | Still true: outside the test wallet, you need a Stellar wallet |

<details>
<summary>His words, in Spanish</summary>

> Ya hice toda la prueba y conseguí pagar la factura de 100 XLM.
>
> Me trabé en dos puntos: tuve que presionar tres veces «Make the invoice» para que apareciera la factura y después intenté pagar sin darme cuenta de que primero debía generar la wallet de prueba. Creo que ayudaría mostrar más claramente qué está procesando el sistema y cuál es la siguiente acción.
>
> Por nuestra actividad en el sector industrial, el problema de proteger los pagos a proveedores me parece muy relevante. Sí consideraría utilizar una herramienta así, especialmente para pagos importantes, si pudiera integrarse con los medios de pago y sistemas de facturación que utilizamos habitualmente.
>
> Me gustó mucho que puedas compartir la factura y el comprobante por WhatsApp. También creo que tienes una oportunidad importante si consigues que cualquier empresario pueda utilizarlo sin necesidad de entender blockchain ni criptomonedas.

</details>

## Where things are

| Path | What is there |
| --- | --- |
| [`contracts/`](contracts) | The factory, the invoice, the early payment and their shared terms, in Rust, with 34 tests |
| [`src/`](src) | The address, the check before paying, the website check and reading an invoice's state, in TypeScript |
| [`app/`](app) | The pages, in Next.js, exported as static files to GitHub Pages |
| [`spec/`](spec/README.md) | The address format, examples, and a second implementation in Python |
| [`docs/self-review.md`](docs/self-review.md) | What we looked for, found, fixed and left |
| [`AGENTS.md`](AGENTS.md) | Commands to install, run, test and build |
| [`llms.txt`](https://eras256.github.io/memoless/llms.txt) | This project in one page, for tools that read text |

## What it doesn't do

- **It can't tell a real website from a lookalike.** It says which website stands behind the account. Knowing that website is the customer's part, so the page asks before the first payment.
- **It says who gets paid, not who typed the invoice.** Anyone can write an invoice that pays the studio, and the money still goes to the studio.
- **The website check needs the business to publish the file.** Few small businesses do today, so without it a first payment still needs a call. If someone breaks into the website itself, it can list the thief's account.
- **It can't warn about a copy of this site.** A forger can send a link to a lookalike page that always says the invoice is fine. The check only helps on the real site, so open it from your own bookmark and paste the link there.
- **It doesn't catch every imitated name.** Swapped letters, accents and invisible characters in the name of a business you already paid are caught. A different spelling shows up as a business you never paid, and the page asks you to compare the account.
- **It only covers payments to the address.** A customer who pays an account copied from an email isn't covered. If they stop to check, [the pay page](https://eras256.github.io/memoless/pay/) can ask the business's website about that account too.
- **Classic payments can't reach it.** Many exchanges send those; a `C…` or `W…` address needs a token transfer.
- **Nothing is refunded on its own.** Collecting sends everything to the business. A refund is a normal payment that the business decides and signs, and the customer can't force it. The button needs the payment's history (about 7 days) and one ordinary account that paid. Otherwise it says why, and the business does it by hand. It can't tell whether that account belongs to an exchange, so it says to ask the customer where to send the money.
- **Being paid early is for people who already know each other.** Memoless has no list of invoices, introduces nobody, holds none of that money, charges nothing and suggests no price. It is on testnet only, and nobody outside our team has reviewed that contract. If the customer never pays, or pays the business some other way, whoever paid early loses their money.
- **It has to be chosen when the invoice is made,** and for one person only. A tiny payment by a stranger to the invoice's address, before that person pays, blocks the early payment, and the business has to make another invoice. The dashboard can't send refunds on these invoices, and the receipt can't see them.
- **It only sees refunds from about the last 7 days.** After that, or if the business paid it back some other way, the receipt can't show the refund. It says so instead of saying there was none.
- **Collecting makes the account and amount public,** like any transfer. Each invoice has its own contract, so one customer's address doesn't lead to another's.
- **A receipt shows what arrived, not who sent it.** It doesn't prove who made the invoice either, and it isn't a tax invoice. Each payment is listed only while the network keeps its history (about 7 days); the total stays.
- **The businesses in the examples aren't real.** Estudio Nopal, Example studio and Acme are made-up names, and every payment listed here is a test, not a customer.
- **You can't pay on mainnet from our pages.** They only show the seven invoices we ran there.
- **It isn't audited.** We reviewed it ourselves and wrote down [what we found and fixed](docs/self-review.md).

## Who made it

- [Giovanny Amador](https://github.com/Eras256): the contracts, the checks in `src/`, the demo and this README.
- [Monserrat Mendoza](https://github.com/M0nsxx): the pages in `app/`, their design, and the wallet test with Varial.

## How we used AI

We wrote this with Claude Code. Every commit that isn't a merge carries a `Co-Authored-By: Claude` line with the model that wrote it, and every pull request review says in its first line that it was AI-assisted. We decided what to build and did the Varial wallet test by hand.

## License

Apache-2.0
