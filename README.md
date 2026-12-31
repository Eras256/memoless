# Memoless

[![ci](https://github.com/Eras256/memoless/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/Eras256/memoless/actions/workflows/ci.yml) [![dependency security](https://github.com/Eras256/memoless/actions/workflows/dependencies.yml/badge.svg?branch=main)](https://github.com/Eras256/memoless/actions/workflows/dependencies.yml)

If someone edits your invoice, your customer's page says "Don't pay". **The address is the invoice:** the money can only go to the account on it.

[Try it](https://eras256.github.io/memoless/) · [Video, 78 seconds](https://eras256.github.io/memoless/demo.mp4) · [For judges](JUDGES.md) · [How it differs](#how-it-differs-from-other-ways-to-be-paid) · [Our mainnet invoices, read live](https://eras256.github.io/memoless/mainnet/) · [Every transaction](docs/evidence.md)

![The home page: an invoice with its account changed, and the answer "Don't pay. This invoice was edited after it was made."](docs/img/home.png)

Someone gets into an email thread, changes the account on an invoice and sends it on. It looks the same, the customer pays, and the money is gone. The FBI received reports of $3,046,598,558 lost to business email compromise in 2025, the fraud this belongs to ([IC3 2025 report](https://www.ic3.gov/AnnualReport/Reports/2025_IC3Report.pdf), PDF page 26; the figure covers every form of it, not only invoices).

Memoless works out an invoice's Stellar address from the invoice itself: who gets paid, the token, the amount, the date and the text. Edit one of them and the address is another one, so the customer's side can say so before any money moves. If a thief writes the whole invoice again, the page asks the business's own website whose account it is. With no website, the customer calls and types 20 digits that only the real invoice has. And if they are fooled anyway, an account of their own can still refuse the payment: on testnet, anyone can [open one](https://eras256.github.io/memoless/account/).

Built for Stellar Hacks: Full Orbit (DoraHacks, 14 Dec 2026 to 1 Jan 2027). The repo started on 14 December. You make, pay and collect invoices on testnet. We also ran [seven small invoices of our own on mainnet](docs/evidence.md#seven-invoices-on-mainnet).

## For judges, 60 seconds

Nothing to install, and no wallet. The first step alone shows the idea. Steps 2 and 5 run on testnet and take about 25 seconds each.

1. **[Open an edited invoice](https://eras256.github.io/memoless/pay/#i=eyJpbnZvaWNlIjp7Im51bWJlciI6IjAwNDIiLCJmcm9tIjoiRXN0dWRpbyBOb3BhbCIsInRvIjoiQWNtZSIsImNvbmNlcHQiOiJCcmFuZCBkZXNpZ24iLCJ0b2tlbiI6IkNETFpGQzNTWUpZRFpUN0s2N1ZaNzVIUEpWSUVVVk5JWEY0N1pHMkZCMlJNUVFWVTJISEdDWVNDIiwicGF5ZWUiOiJHRFdVV1ZFS05RU01PQkhQTkRXWFVNWlhISUNEWlEzSUNRTURYVldWSjQ0TUJCWVczTDZGQjU2RyIsImR1ZSI6MTc5OTIxMzEyMSwicGFydHMiOlsiNTAwMDAwMDAwIiwiNTAwMDAwMDAwIl0sInNlY3JldCI6ImFkMzBmMzMzY2E2NjdkOWNjODNhYzZiMTg3OGJkNTBlIn0sImFkZHJlc3MiOiJDRElNSkNIUkFMSjc2M0xKNjVOQTRSWldOVkxSTzc3VkpFU1YzSlNQNldGTUpESExKNE5PMzRXWSJ9).** Only the account was changed. The page says "Don't pay" and the pay buttons stay off. Here is [the same invoice untouched](https://eras256.github.io/memoless/pay/#i=eyJpbnZvaWNlIjp7Im51bWJlciI6IjAwNDIiLCJmcm9tIjoiRXN0dWRpbyBOb3BhbCIsInRvIjoiQWNtZSIsImNvbmNlcHQiOiJCcmFuZCBkZXNpZ24iLCJ0b2tlbiI6IkNETFpGQzNTWUpZRFpUN0s2N1ZaNzVIUEpWSUVVVk5JWEY0N1pHMkZCMlJNUVFWVTJISEdDWVNDIiwicGF5ZWUiOiJHQk1DN1ZEVFVNWUJLN1pKQzJWNjI2S1dRT0dBQ1lBQ1I2UVRHU0dJMjRKSzdaQVQ2SVpOSDMyVSIsImR1ZSI6MTc5OTIxMzEyMSwicGFydHMiOlsiNTAwMDAwMDAwIiwiNTAwMDAwMDAwIl0sInNlY3JldCI6ImFkMzBmMzMzY2E2NjdkOWNjODNhYzZiMTg3OGJkNTBlIn0sImFkZHJlc3MiOiJDRElNSkNIUkFMSjc2M0xKNjVOQTRSWldOVkxSTzc3VkpFU1YzSlNQNldGTUpESExKNE5PMzRXWSJ9), already paid, and [its receipt](https://eras256.github.io/memoless/receipt/#i=eyJpbnZvaWNlIjp7Im51bWJlciI6IjAwNDIiLCJmcm9tIjoiRXN0dWRpbyBOb3BhbCIsInRvIjoiQWNtZSIsImNvbmNlcHQiOiJCcmFuZCBkZXNpZ24iLCJ0b2tlbiI6IkNETFpGQzNTWUpZRFpUN0s2N1ZaNzVIUEpWSUVVVk5JWEY0N1pHMkZCMlJNUVFWVTJISEdDWVNDIiwicGF5ZWUiOiJHQk1DN1ZEVFVNWUJLN1pKQzJWNjI2S1dRT0dBQ1lBQ1I2UVRHU0dJMjRKSzdaQVQ2SVpOSDMyVSIsImR1ZSI6MTc5OTIxMzEyMSwicGFydHMiOlsiNTAwMDAwMDAwIiwiNTAwMDAwMDAwIl0sInNlY3JldCI6ImFkMzBmMzMzY2E2NjdkOWNjODNhYzZiMTg3OGJkNTBlIn0sImFkZHJlc3MiOiJDRElNSkNIUkFMSjc2M0xKNjVOQTRSWldOVkxSTzc3VkpFU1YzSlNQNldGTUpESExKNE5PMzRXWSJ9).
2. **[Pay a test invoice](https://eras256.github.io/memoless/).** One button on the home page pays an invoice on testnet. Then a thief tries to take the money twice: with their own account they get 0, and with the real invoice it goes to the studio. Further down, **Now try to rob it** lets you edit an invoice by hand or make 1,000 random edits.
3. **[Open a perfect forgery](https://eras256.github.io/memoless/pay/#i=eyJpbnZvaWNlIjp7Im51bWJlciI6IjAwNDIiLCJmcm9tIjoiRXN0dWRpbyBOb3BhbCIsInRvIjoiQWNtZSIsImNvbmNlcHQiOiJCcmFuZCBkZXNpZ24iLCJ0b2tlbiI6IkNETFpGQzNTWUpZRFpUN0s2N1ZaNzVIUEpWSUVVVk5JWEY0N1pHMkZCMlJNUVFWVTJISEdDWVNDIiwicGF5ZWUiOiJHRFdVV1ZFS05RU01PQkhQTkRXWFVNWlhISUNEWlEzSUNRTURYVldWSjQ0TUJCWVczTDZGQjU2RyIsImR1ZSI6MTc5OTIxMzEyMSwicGFydHMiOlsiNTAwMDAwMDAwIiwiNTAwMDAwMDAwIl0sInNlY3JldCI6IjVlMWYwYzlhYjI3ZDQ0MzZiOGExZjNlMDdjNjJkOTU0Iiwid2Vic2l0ZSI6ImVyYXMyNTYuZ2l0aHViLmlvIn0sImFkZHJlc3MiOiJDQUZUNElYRE5VTUxLN0ZLVUFJRlhMUzRBSDJDTFZIRVZKVVlPN0lGNkpKUU8yM1RSRE9EU0JFRyJ9).** The thief wrote the invoice again with their own account, so its address matches. The page asks the website written on it, our [example studio's](https://github.com/Eras256/Eras256.github.io), which lists another account: "Don't pay". Here is [the studio's real one](https://eras256.github.io/memoless/pay/#i=eyJpbnZvaWNlIjp7Im51bWJlciI6IjAwNDIiLCJmcm9tIjoiRXN0dWRpbyBOb3BhbCIsInRvIjoiQWNtZSIsImNvbmNlcHQiOiJCcmFuZCBkZXNpZ24iLCJ0b2tlbiI6IkNETFpGQzNTWUpZRFpUN0s2N1ZaNzVIUEpWSUVVVk5JWEY0N1pHMkZCMlJNUVFWVTJISEdDWVNDIiwicGF5ZWUiOiJHQk1DN1ZEVFVNWUJLN1pKQzJWNjI2S1dRT0dBQ1lBQ1I2UVRHU0dJMjRKSzdaQVQ2SVpOSDMyVSIsImR1ZSI6MTc5OTIxMzEyMSwicGFydHMiOlsiNTAwMDAwMDAwIiwiNTAwMDAwMDAwIl0sInNlY3JldCI6IjVlMWYwYzlhYjI3ZDQ0MzZiOGExZjNlMDdjNjJkOTU0Iiwid2Vic2l0ZSI6ImVyYXMyNTYuZ2l0aHViLmlvIn0sImFkZHJlc3MiOiJDQTNNV0g3R1NTUlVFQkVRTkdCRlRYWjQ3NVpRQUw2QUhLQVJHUFZHNzI0U0dSQ0tOREtGUTVDRyJ9).
4. **[Open a forgery with no website on it](https://eras256.github.io/memoless/pay/#i=eyJpbnZvaWNlIjp7Im51bWJlciI6IjAwNDMiLCJmcm9tIjoiRXN0dWRpbyBOb3BhbCIsInRvIjoiQWNtZSIsImNvbmNlcHQiOiJCcmFuZCBkZXNpZ24iLCJ0b2tlbiI6IkNETFpGQzNTWUpZRFpUN0s2N1ZaNzVIUEpWSUVVVk5JWEY0N1pHMkZCMlJNUVFWVTJISEdDWVNDIiwiZHVlIjoxODAxNDM5OTk5LCJwYXJ0cyI6WyIxMDAwMDAwMDAwIl0sInNlY3JldCI6ImNjMDRhMDc5MjAzMjQ4YzNlMjBjNGU3ZDRmMjU0ZDE0IiwicGF5ZWUiOiJHRFdVV1ZFS05RU01PQkhQTkRXWFVNWlhISUNEWlEzSUNRTURYVldWSjQ0TUJCWVczTDZGQjU2RyJ9LCJhZGRyZXNzIjoiQ0RWWkVHQUxPWVFNS1ZHUUI0U1ZWQzQyRllPT1dCUURGVFJTWkxOWVFESktGRVZOMjVKUk1GM0sifQ).** Now the call decides. The real studio would read `17053 44847 34949 38490` from its dashboard. Type it: "Don't pay". Type it on [the studio's real one](https://eras256.github.io/memoless/pay/#i=eyJpbnZvaWNlIjp7Im51bWJlciI6IjAwNDMiLCJmcm9tIjoiRXN0dWRpbyBOb3BhbCIsInRvIjoiQWNtZSIsImNvbmNlcHQiOiJCcmFuZCBkZXNpZ24iLCJ0b2tlbiI6IkNETFpGQzNTWUpZRFpUN0s2N1ZaNzVIUEpWSUVVVk5JWEY0N1pHMkZCMlJNUVFWVTJISEdDWVNDIiwiZHVlIjoxODAxNDM5OTk5LCJwYXJ0cyI6WyIxMDAwMDAwMDAwIl0sInNlY3JldCI6ImNjMDRhMDc5MjAzMjQ4YzNlMjBjNGU3ZDRmMjU0ZDE0IiwicGF5ZWUiOiJHQk1DN1ZEVFVNWUJLN1pKQzJWNjI2S1dRT0dBQ1lBQ1I2UVRHU0dJMjRKSzdaQVQ2SVpOSDMyVSJ9LCJhZGRyZXNzIjoiQ0RERzc3NVlYRk8yUUtUSERYRFdOUzdQMzJLVzdXUERGN0tES0kzTVVDVFY0WlNDWE1KQzJXQzIifQ) and it matches.
5. **[Now fool the customer](https://eras256.github.io/memoless/#fooled).** Press the button: the customer signs a fake invoice, and then a thief steals the key they pay with. Their account refuses both, and you can open the two failed payments on the network. Or, in about 25 seconds more, [open an account of your own](https://eras256.github.io/memoless/account/): press **Use a test wallet**, then **Try a forged one**, and sign it anyway.
6. **[Do it all yourself](https://eras256.github.io/memoless/invoice/)**, in about a minute more. Press **Fill in an example** and make the invoice, open its payment page, tick that you knew the website, pay with **Use a test wallet**, press **Collect it**, and on the dashboard press **Collect with a test wallet**.
7. **[Pick Mainnet at the top](https://eras256.github.io/memoless/mainnet/).** The page reads our seven invoices from Stellar's main network: our own money, paid and collected. You can look, not pay.

| 1. An edited invoice | 3. A perfect forgery | 5. The customer signed a fake one |
| --- | --- | --- |
| ![The page says "Don't pay. This invoice was edited after it was made." and the pay buttons are off](docs/img/edited-invoice.png) | ![The page says "Don't pay. This account isn't one of those on eras256.github.io."](docs/img/website-lists-another.png) | ![The page lists what happened: the account paid two real invoices, refused the fake one the customer had signed, and refused the thief who stole the key](docs/img/account-refuses.png) |

**To check our proof all at once,** `npm install && npm run verify` looks up the 95 transactions and 7 contracts this repo cites. No keys, about 10 seconds.

**[`JUDGES.md`](JUDGES.md)** goes by what you score, with each claim next to its proof.

## Who it is for

**Who sends the invoice:** freelancers and small studios that bill by email or chat and get paid in digital dollars by customers in other countries.

**They don't type it twice:** the form opens the XML their invoicing system already exports, a CFDI 4.0 in Mexico or a UBL invoice in Europe. Between VAT-registered companies in Belgium that format [is mandatory since 1 January 2026](https://ec.europa.eu/digital-building-blocks/sites/display/DIGITAL/eInvoicing%2Bin%2BBelgium).

**Where we'd start:** Mexico, where we live. Businesses there [have to issue their invoices as digital files](https://www.diputados.gob.mx/LeyesBiblio/pdf/CFF.pdf) (Código Fiscal, article 29), so the XML that fills in our form already exists.

**Who pays it:** companies with several suppliers. The person who pays checks up to 20 links at once. On testnet, the company can also [open an account](https://eras256.github.io/memoless/account/) and approve each supplier once. That account pays only their invoices, whoever holds the key that day: one person approves, and another one can do the paying.

**Why now:** in the United States, 74% of the organizations in [a survey by the Association for Financial Professionals](https://www.financialprofessionals.org/about/learn-more/press-releases/Details/over-75-percent-of-us-firms-experienced-payments-fraud-in-2025-while-ai-adoption-for-fraud-mitigation-lags) were affected by business email compromise in 2025. Banks already react: since 9 October 2025, banks in the euro area must offer to check, for free and before you pay, that the name matches the account ([European Central Bank](https://www.ecb.europa.eu/paym/retail/instant_payments/html/instant_payments_regulation.en.html), "Verification of payee"). A Stellar transfer has no such step of its own. Memoless adds a check before paying an invoice. It isn't the banks' check, and no bank stands behind the answer.

**Who would pay:** companies that pay many suppliers, for accounts that refuse fake invoices and a record of who approved each supplier. They already pay for this kind of check on bank transfers: [Trustpair](https://trustpair.com/), which checks suppliers' bank accounts, says it has more than 600 enterprise clients. Checking an invoice would stay free. This is a plan: we haven't tested it with any company.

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

1. **The business writes an invoice.** No transaction, no fee, no contract of its own. The invoice travels in a link.
2. **The customer opens it.** Their side works out the address again and compares the account with the ones they paid before. The first time, it asks the website written on the invoice.
3. **They pay with a normal token transfer.** The invoice's contract doesn't need to exist yet.
4. **Anyone sends the `collect`.** It creates the contract if needed and moves the money, which can only go to the account in the invoice.

There is no server of ours in it. [All the details](docs/how-it-works.md).

**What it costs:** we charge nothing. On mainnet, [paying our first invoice](https://stellar.expert/explorer/public/tx/01fa44dd6153cb7c291d453ecc7b91624177f71cc2d2c2d9a2f7e0d413f02268) cost 0.04 XLM in network fees and [collecting it](https://stellar.expert/explorer/public/tx/4c1ba4dbde6186f95bd137216956107cf9d6006d3a29a2f1e1316a390da0f924) 0.07. Together that was a little over one US cent, at the price of 28 December 2026.

## How it differs from other ways to be paid

**What we add:** the page asks the business whose account it is. A thief can write a perfect invoice of their own, and its address will match. On a first payment the page asks the website written on the invoice, and if it lists other accounts, the pay buttons stay off. Few small businesses can publish that list, so there is a second way: every invoice has its own 20 digits, worked out from its address. The customer calls, types what the business reads, and the page says whether it's the same invoice.

All that tells a person not to pay. The last piece doesn't need them to listen: an account that knows which businesses its owner approved, works out each invoice's address from its terms, and refuses the rest. An ordinary list of approved addresses can't do that here, because every invoice has a new one. On testnet you can [open one](https://eras256.github.io/memoless/account/), and here is [how it works](docs/how-it-works.md#if-everyone-was-fooled).

| | **Memoless** | An account written in an email | A numbered address per invoice | Paying by calling a contract |
| --- | --- | --- | --- | --- |
| **Someone edits the invoice** | The page says "Don't pay" | Nothing shows it | The number alone doesn't show it | Depends on the contract |
| **A thief writes a new one** | The page asks the business's website, or for the code they read on a call | Nothing shows it | The number alone doesn't show it | Depends on the contract |
| **The customer believes the thief and signs** | On testnet, their own account can refuse | The money goes | The money goes | Depends on the contract |
| **To start, the business** | Only writes the invoice | Has an account | Has an account or a contract | Works through a contract |
| **The customer pays with** | A normal transfer | A normal transfer | A normal transfer | A call to the contract |
| **How you know which invoice was paid** | The money is at its own address | A memo, or asking | Someone reads the number | The contract writes it down |

**Not new:** an address that comes from the payment's own terms, paid before its contract exists, a warning for an edited invoice, and accounts that only pay who is on a list. Other teams in this event work on close ideas, and each does something better than we do. [Who they are and what each does well](docs/comparison.md).

## Everything it does

On testnet, unless it says otherwise:

| | See it |
| --- | --- |
| Make an invoice, in one payment or a deposit and a balance. No transaction | [Invoice](https://eras256.github.io/memoless/invoice/) |
| Fill it in from the XML of your invoicing system: CFDI 4.0 (Mexico) or UBL (Peppol, in Europe) | [Try a sample](https://eras256.github.io/memoless/invoice/) |
| Say "Don't pay" if the invoice was edited | [Step 1](#for-judges-60-seconds) |
| Ask the business's website whose account it is | [Step 3](#for-judges-60-seconds) |
| Check an invoice on a call: the business reads 20 digits, the customer types them | [Step 4](#for-judges-60-seconds) |
| Give the customer an account that refuses fake invoices, even after they signed one. They approve each business once, and can let someone else do the paying. On testnet only | [Open one](https://eras256.github.io/memoless/account/) |
| Check up to 20 invoices at once, or an account with no invoice | [Pay](https://eras256.github.io/memoless/pay/) |
| Pay with a normal transfer, in XLM or USDC, before the contract exists. Also in our own test on mainnet | [Transactions](docs/evidence.md) |
| Let anyone collect, always to the account on the invoice. Also in our own test on mainnet | [Transactions](docs/evidence.md) |
| Give the customer a receipt, with a PDF | [How it works](docs/how-it-works.md#what-the-business-gets) |
| Show the business what is paid, collected and overdue, with an Excel list | [Dashboard](https://eras256.github.io/memoless/dashboard/) |
| Refund the whole payment, or only what was overpaid | [10 XLM refunded](https://stellar.expert/explorer/testnet/tx/d72dc511c933334afaf58b17cb910f51d5881b4929a0a3873ac2ab07beea7392) |
| Get paid early by someone the business knows, on testnet only | [9.5 to them, 0.5 to the business](https://stellar.expert/explorer/testnet/tx/7a754afae0474843ba42598a87557595c4ee09e1eee8389914370510397fb1d0) |
| Check an invoice without our code | [The format](spec/README.md) and a checker in Python |

## Contracts and proof

| | Check it |
| --- | --- |
| Factory on testnet | [`CC4LPNCU4H7CFBB7FIQQDAREGI5Y37JE2Z5HRUSAK4OYCRRKQBAS4QAK`](https://stellar.expert/explorer/testnet/contract/CC4LPNCU4H7CFBB7FIQQDAREGI5Y37JE2Z5HRUSAK4OYCRRKQBAS4QAK) |
| Factory on mainnet, our own test | [`CCFXY2JMUQXXYTIO7FBTODK5HHR5JAZ7WQTCZXFKJKJXEZB3PMZWGDA4`](https://stellar.expert/explorer/public/contract/CCFXY2JMUQXXYTIO7FBTODK5HHR5JAZ7WQTCZXFKJKJXEZB3PMZWGDA4) |
| Paid before its contract exists | [50 testnet XLM](https://stellar.expert/explorer/testnet/tx/e287949352c18a807b4290864cae2581b86a4b39ab85742eef1b391b4c2ac08e) |
| A thief collects with their own account | [They get 0](https://stellar.expert/explorer/testnet/tx/16ccf503cb5029b3c6c3d1ad0e71b47391e97fbd57ae57b116bd8b6f48ce7071) |
| The thief sends the real collect | [The studio gets the 50 XLM](https://stellar.expert/explorer/testnet/tx/97b5dd35be16a63656c8b3654878cfa87d3d9c9eb0fa34b98da040746be24605) |
| The customer signs a fake invoice | [Their account refuses it](https://stellar.expert/explorer/testnet/tx/be207f15db8a7bd3fcb9cdcb6ba3ecc16ed858c48c3ce6cd414db57d9ac06a7b), and still [pays the real ones](https://stellar.expert/explorer/testnet/tx/b715cd87b3c10bbf18a02a9bd624ad06365978fa55c56392f931370152281151). With the wallet Varial, [the same no](https://stellar.expert/explorer/testnet/tx/02369a9f19bec4eddbc3610a4ddc6df5b28ef886b8268c0da3a5e894a8d23169) |
| Our first invoice on mainnet, 1 XLM | [Paid](https://stellar.expert/explorer/public/tx/01fa44dd6153cb7c291d453ecc7b91624177f71cc2d2c2d9a2f7e0d413f02268) and [collected](https://stellar.expert/explorer/public/tx/4c1ba4dbde6186f95bd137216956107cf9d6006d3a29a2f1e1316a390da0f924) |
| Someone else rebuilt our four contracts | [Soroban Verifier](docs/evidence.md#contracts), a service by 57Blocks, got the same bytes that run on testnet |
| Tests | 154 tests: 42 for the contracts, 55 for the checks, 44 for the pages' code and 13 in Chrome. [CI](https://github.com/Eras256/memoless/actions/workflows/ci.yml) runs them all |

[Every transaction](docs/evidence.md). No contract has an admin or an upgrade. Only the customer's own account has an owner: the customer. CI checks that this code builds to the same bytes that run on testnet.

## What we use from Stellar

| Piece | What it does here | Where |
| --- | --- | --- |
| **`W…` addresses, new in Protocol 30** ([CAP-84](https://github.com/stellar/stellar-protocol/blob/master/core/cap-0084.md)) | Each payment of an invoice has its own number: 1 for the deposit, 2 for the balance. Nobody types a memo, and the network writes the number in the transfer | [`src/address.ts`](src/address.ts), [`src/chain.ts`](src/chain.ts). In our run the network wrote `to_muxed_id: 1` on [the first payment](https://stellar.expert/explorer/testnet/tx/e287949352c18a807b4290864cae2581b86a4b39ab85742eef1b391b4c2ac08e) and `2` on [the second](https://stellar.expert/explorer/testnet/tx/2b4fc2acf7c44c6327a23964b188930a51fd39fc3e666c75543afcaf7c6adba5) |
| **A contract's address, known before the contract exists** | We work it out from the invoice's terms, so the customer can pay before anything is created | [`src/address.ts`](src/address.ts), [`contracts/factory`](contracts/factory/src/lib.rs) |
| **Smart contracts** (soroban-sdk 30) | The first collect creates the invoice's contract and pays the account in its terms. No other account can be paid | [`contracts/`](contracts) |
| **An account with its own rules** (`__check_auth`) | The network asks the customer's account before any money leaves it. It works out the invoice's address from the terms and refuses any other payment | [`contracts/guard`](contracts/guard/src/lib.rs), [`src/guard.ts`](src/guard.ts), [its page](app/src/app/account) |
| **Token contracts** (testnet XLM and USDC) | The customer makes a normal transfer. There is no contract of ours to call or approve | [`app/src/lib`](app/src/lib) |
| **[SEP-1](https://github.com/stellar/stellar-protocol/blob/master/ecosystem/sep-0001.md)** (`stellar.toml`) | On a first payment, the page asks the business's website which accounts are theirs | [`src/website.ts`](src/website.ts) |

`W…` addresses alone don't make this different: other projects use them too. What we add is that the address they number comes from the invoice.

Built with `@stellar/stellar-sdk` 17.5.0, stellar-cli 30.0.1, Next.js 16.5.1 and Stellar Wallets Kit 2.8.0.

## How to run

Node 22.12 or newer and internet. No keys, no Rust, nothing to configure. It takes under a minute.

```bash
npm install
npm run demo
```

It creates three testnet accounts (a studio, its customer and a thief) and runs the whole story: an invoice paid before its contract exists, three forgeries, a theft attempt and the collection. Every hash goes to `demo-output/run.json`. `npm run demo:guard` runs step 5 the same way, and `npm run verify` looks up every transaction and contract we cite. [`AGENTS.md`](AGENTS.md) has the other commands.

## Use it in your own app

It installs from GitHub; it isn't on npm yet.

```bash
npm install github:Eras256/memoless
```

One call checks an invoice link before you pay it:

```js
// node examples/check-before-paying.mjs "https://…/pay/#i=…"
import { checkBeforePaying } from 'memoless';

const { answer, invoice, website, payTo } = await checkBeforePaying(process.argv[2], {
  paidBefore: [], // { name, payee } of each business you already paid
});

if (answer === 'stop') {
  console.log("Don't pay it.");
} else if (answer === 'ok') {
  console.log(`Send the first payment to ${payTo[0]}`);
} else if (website?.answer === 'listed') {
  console.log(`First payment to ${invoice.from}. Did you already know ${website.host}?`);
} else {
  console.log(`First payment to ${invoice.from}. Call them on a number you already had.`);
}
```

CI runs [that file](examples/check-before-paying.mjs). When the answer is `stop`, `payTo` is empty, so there is no address to pay by mistake. A website that says yes never makes it `ok`, because a thief can name a website of their own.

[`src/index.ts`](src/index.ts) lists the rest: make an invoice link, compare the code of a call, or pay from an account that refuses fake invoices. For another language, follow [the format](spec/README.md); [the one in Python](spec/check.py) uses no libraries.

## Real or not

| | |
| --- | --- |
| Contracts, payments, collections | Real testnet transactions, and [seven invoices of our own on mainnet](docs/evidence.md#seven-invoices-on-mainnet), between two accounts we hold |
| Studio, customer and thief | Made up. The demo makes their accounts |
| Using a browser wallet | Paying an invoice: by hand with Varial on testnet, 23 Dec 2026. The account that refuses fake invoices: with Varial too, clicked by a script, 31 Dec 2026. Refunds and being paid early weren't tried with one |
| Users | None yet |
| Audit | None. [We reviewed it ourselves](docs/self-review.md). The "dependency security" badge only looks for known holes in the packages we use |

[The full table, with every transaction](docs/evidence.md#real-or-not).

## What testers told us

Two people, both of whom we know. Neither is a customer.

- **@edgadafi, a developer** who contributes code to another open source project of ours and uses it in their own product. Would they bill with it? "Yes, I would consider it for international USDC payments from recurring customers: removing the memo removes operating errors, and blocking account changes in email threads goes after a real risk." They also said that setting up the website check is "a high barrier" for a small business. The code for a call, added on 28 December, needs nothing set up. They haven't tried it.
- **Aldo Hernández, from KINEOS**, who works in the industrial sector, made our example invoice and paid it: 100 testnet XLM, with the page's own test wallet. He is not a customer. He has previously contributed to security testing of another of our open-source projects, and we have discussed a potential joint experiment after this event. His feedback on Memoless is based on his hands-on experience using the application on testnet: "I would consider using a tool like this, especially for important payments, if it could be integrated with the payment methods and invoicing systems we normally use." Since 28 December the form opens the XML that invoicing systems export. He tried it that day with two files, our sample and a made-up Mexican invoice for 11,600 pesos, and both filled in the form: "I see potential in it for payments to suppliers, especially international ones." He asks for the pages in Spanish, and for the original amount and the exchange rate on the invoice. A real company's file is still untested.

Both wrote in Spanish and the translation is ours. [Their full answers, what stopped them and what we changed](docs/testers.md).

## What it doesn't do

- **It can't tell a real website from a lookalike.** It says which website stands behind the account, and asks the customer whether they already knew it.
- **It can't warn about a copy of this site.** A thief's copy can say that every invoice is fine. Open ours from your own bookmark and paste the link there.
- **The website check needs the business to publish a file.** Few small businesses do today, so without it a first payment needs a call. The code makes that call short, and it only helps if the customer dials a number they already had.
- **It only covers payments to the address.** Someone who pays an account copied from an email, without checking it, isn't covered.
- **The account that refuses fake invoices is only on testnet.** No wallet has it built in, so you use it from our page. If its owner approves a thief, it pays the thief.
- **Nothing is refunded on its own.** A refund is a normal payment that the business decides and signs.
- **Whoever pays a business early can lose that money** if the customer never pays, or pays some other way. It is for people who already know each other.
- **You can't pay on mainnet from our pages,** and nothing here is audited.

[The full list](docs/limits.md).

## Where things are

| Path | What is there |
| --- | --- |
| [`JUDGES.md`](JUDGES.md) | By what you score, and each claim with its proof |
| [`contracts/`](contracts) | The factory, the invoice, the early payment, the account that refuses fake invoices and their shared terms, in Rust, with 42 tests |
| [`src/`](src) | The address, the check before paying, the website check and reading an invoice's state, in TypeScript |
| [`app/`](app) | The pages, in Next.js, exported as static files to GitHub Pages |
| [`spec/`](spec/README.md) | The address format, examples, and a second implementation in Python |
| [`docs/`](docs) | [How it works](docs/how-it-works.md), [evidence](docs/evidence.md), [comparison](docs/comparison.md), [testers](docs/testers.md), [limits](docs/limits.md) and [our own review](docs/self-review.md) |
| [`llms.txt`](https://eras256.github.io/memoless/llms.txt) | This project in one page, for tools that read text |
| [`SECURITY.md`](SECURITY.md) | How to report a problem in private |

## Who made it

- [Giovanny Amador](https://github.com/Eras256): the contracts, the checks in `src/`, the demo, the company account page and this README.
- [Monserrat Mendoza](https://github.com/M0nsxx): the other pages in `app/`, their design, and the wallet test by hand.

## How we used AI

We wrote this with Claude Code. Every commit that isn't a merge carries a `Co-Authored-By: Claude` line with the model that wrote it, and every pull request review says in its first line that it was AI-assisted. We decided what to build, and did the wallet test of 23 December by hand.

## License

Apache-2.0
