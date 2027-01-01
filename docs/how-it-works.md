# How it works

The short version is in the [README](../README.md#how-it-works).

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
  ask -- "No list, or no website" --> phone{"Call them. Do the 20 digits<br/>they read match?"}
  knew -- "The customer says yes" --> pay
  phone -- "Yes" --> pay
  phone -- "No" --> stop4["Don't pay:<br/>it's another invoice"]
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
| `new_account` | The address matches and this business was never paid before. The page asks their website; with no website, the customer calls and types the code |

The business can write its website on the invoice. On that first payment the page asks the site itself (`src/website.ts`), with nothing to type. It reads the `ACCOUNTS` list in the site's `stellar.toml`, the file [SEP-1](https://github.com/stellar/stellar-protocol/blob/master/ecosystem/sep-0001.md) defines for this, straight from the browser:

| The site says | The page says |
| --- | --- |
| It lists this account | Did you already know this website? Paying stays off until the customer says yes |
| It lists other accounts | Don't pay. The pay buttons are off |
| No list, or it can't be read | Nothing good or bad: call them and type the code |

Whoever makes an invoice chooses the website on it, so there are three things a forger can write there, and none of them helps:

- **The real website:** it doesn't list their account, so the page says "Don't pay".
- **One of their own:** it says yes, so the page doesn't take that as an answer. It shows the name and asks the customer whether they knew it. They can also type the website they do know, and that one decides.
- **None:** the page asks the customer to type the business's website, or to call and type the code. A forged invoice has another one.

### The code for a call

Most small businesses can't publish that file. Before, the customer had to call and compare an account of 56 characters. Now every invoice has a code of 20 digits, worked out from its address (`src/phone-code.ts`):

1. The business sees it on its dashboard, next to the invoice, and reads it out.
2. The customer types what they hear. The page never shows them the code, so they can't just say "yes, that's it".
3. If it matches, both have the same invoice: same account, amount, date and text. If it doesn't, the page says "Don't pay" and the pay buttons go off.

The code isn't a secret. A thief who hears it still can't make an invoice that gives it. What matters is who the customer calls: a number they already had, not one from the invoice or the email. Comparing digits on a call isn't our idea, messaging apps do it with their keys. Here the digits stand for one invoice.

Next to that answer the page says when the account was opened, read from the network's history (`src/account.ts`). An account from yesterday is odd for a business that says it has billed that way for years. It's a hint and never turns paying on or off: a thief can use an old account.

The business finds out first: right after making the invoice, the page asks its website and says what the customer will see.

### If everyone was fooled

All of the above tells a person not to pay. On testnet there is one more step that doesn't need them to listen: the customer's own account can refuse (`contracts/guard`). The customer keeps the money for invoices in an account made for that, and approves each business once, by its Stellar account. From then on the network asks that account about every payment:

1. The key that pays signs, and hands over the invoice's terms with the signature.
2. The account works out the invoice's address from those terms, the same way the factory does.
3. It says yes only if the money goes to that address, in the invoice's token, for no more than it bills, and the terms pay a business its owner approved.

An ordinary list of approved addresses wouldn't work here, because every invoice has a new one. Approving the business once covers the invoices it hasn't made yet.

It holds if the person was fooled, if the page was a copy of ours, or if someone stole the key that pays: that key can't do anything else. We ran it: [the account pays an invoice](https://stellar.expert/explorer/testnet/tx/b715cd87b3c10bbf18a02a9bd624ad06365978fa55c56392f931370152281151), [it refuses the same business's invoice with a thief's account on it](https://stellar.expert/explorer/testnet/tx/be207f15db8a7bd3fcb9cdcb6ba3ecc16ed858c48c3ce6cd414db57d9ac06a7b), which the customer had signed, and [it refuses to send the money to whoever stole the key](https://stellar.expert/explorer/testnet/tx/e30d6e3876d8f29398207201b64aa2e112c89232624bef72f210ab47bc48b4a4). The last two are on the network as failed. `npm run demo:guard` does it again with new accounts, and so does a button on [the home page](https://eras256.github.io/memoless/#fooled).

**[Anyone can open one](https://eras256.github.io/memoless/account/)** on testnet, with a wallet of their own or a test one. Two keys share the work:

| | The wallet that opens it | The key that pays |
| --- | --- | --- |
| Where it lives | In the owner's wallet | In a browser. The page makes it |
| Pays the invoices of approved businesses | Through that key | Yes |
| Approves a business, or removes it | Yes | No |
| Takes the money out | Yes | No |
| Lets another key pay instead | Yes | No |

So in a company one person approves and another one pays. The owner sends the account's link, the other person's browser makes a key, and the owner lets it pay with one transaction. The page checks each invoice the way [the Pay page](https://eras256.github.io/memoless/pay/) does, and the owner can't approve a business before its website, or the code of a call, says the account is theirs. **Try a forged one** and **Sign it anyway** let you be the person who doesn't listen.

The account's address comes from the wallet's, so the same wallet finds it from any browser. The network keeps the accounts of the approved businesses. Their names stay in the browser.

[What it doesn't do](limits.md) has its limits. The main ones: it's only on testnet, and no wallet has it built in yet.

## From your invoicing system

Most businesses already make the invoice somewhere else. [The form](https://eras256.github.io/memoless/invoice/) opens the XML that system exports and fills itself in with the names, the number, what it's for, the total and the due date. It reads two formats:

- **CFDI 4.0**, the electronic invoice of Mexico.
- **UBL**, the format of [Peppol](https://docs.peppol.eu/poacc/billing/3.0/), which VAT-registered companies in Belgium [have to use between them since 1 January 2026](https://ec.europa.eu/digital-building-blocks/sites/display/DIGITAL/eInvoicing%2Bin%2BBelgium).

A total in US dollars becomes the same amount of USDC. In any other currency the amount stays empty, and the two of them agree on it. The file has no Stellar account, so the business adds where it gets paid.

The browser reads the file and sends it nowhere. It doesn't check the file's seal, or ask the tax office about it.

## What the business gets

- **It can check a pile of invoices to pay.** On [the Pay page](https://eras256.github.io/memoless/pay/), paste up to 20 links and each one says "Don't pay", "Check who it is" or "Matches", with the same check as its own page. Nothing is paid from the list. "Try three examples" loads a real invoice, an edited one and a perfect forgery.
- **Send it anywhere.** The link goes by WhatsApp, email, the phone's own share menu or a copy. The message above it never writes the account, because that is the part a thief edits.
- **It knows what waits.** The dashboard says "Paid: collect it" while the money is on the invoice, "Paid and collected" after, and "overdue" when the day has passed.
- **The customer can tell them.** Right after paying, the customer can send the receipt's link by the same ways. Memoless sends nothing by itself.
- **It can give the money back.** The business can refund the whole payment, or only what was overpaid, from the dashboard. It's a normal payment that the business signs. The receipt, its PDF, the dashboard and the Excel list then say "Refunded", with the transaction, and the payment page says not to pay it again.
- **It can get paid early by someone it knows, on testnet.** One person pays part of an invoice today, and gets paid first when the customer pays: [9 XLM early](https://stellar.expert/explorer/testnet/tx/2859c98b82f1f890fd6c04b44a26b374e77963169225a0fb125aa02dd25a4a47), [the customer pays 10](https://stellar.expert/explorer/testnet/tx/4775c01a927355f05bde04b8391cf76b2194c3483653935cec8b283f6fe50000), [9.5 to that person and 0.5 to the business](https://stellar.expert/explorer/testnet/tx/7a754afae0474843ba42598a87557595c4ee09e1eee8389914370510397fb1d0). The customer pays the same address that comes out of the invoice, and [their page](https://eras256.github.io/memoless/pay/#i=eyJpbnZvaWNlIjp7Im51bWJlciI6IjAxMDciLCJmcm9tIjoiVGVzdCBzdHVkaW8iLCJ0byI6IlRlc3QgY3VzdG9tZXIiLCJjb25jZXB0IjoiRWFybHkgcGF5bWVudCB0ZXN0IiwidG9rZW4iOiJDRExaRkMzU1lKWURaVDdLNjdWWjc1SFBKVklFVVZOSVhGNDdaRzJGQjJSTVFRVlUySEhHQ1lTQyIsInBheWVlIjoiQ0JLWks2VUlSVklMWUNaTFlKMkZNTzJKR1Y2TUZEQ05XWDROUFU3TE81M1hOUURGU0tMNTRGQUoiLCJkdWUiOjE3OTk3MTE5OTksInBhcnRzIjpbIjEwMDAwMDAwMCJdLCJzZWNyZXQiOiJiZWU4YTNiYzBhNWZlYzM5ZmVlMGM3ZWI2NjFhNjA3ZiJ9LCJhZGRyZXNzIjoiQ0RMVkQzQk1JNERJVlpERkNHVVJJQUlTSUdBU1ZZUlNXWjZQVVRCUVpEWlQzWUxKQzdZNkRIT0wifQ) checks the contract behind it. [Another project in this event](comparison.md) does this with more tools and on mainnet. [The limits](limits.md) have their own page.
- **A receipt anyone can open.** Its page reads what arrived from the network every time, with no wallet. It can be saved as a PDF, with a code that opens the page again.
- **A list for the accountant.** The dashboard adds up what was billed, received and is still missing, one total per currency, and saves it all as an Excel file.

There is no PDF of an invoice that hasn't been paid. A PDF is what a thief edits, so before the payment there is only the link.
