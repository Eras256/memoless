# What is new, and what isn't

**What we add:** the page asks the business whose account it is. A thief can write a perfect invoice of their own, and its address will match. The business's website can be one of the terms, and on a first payment the page asks it for its accounts: if it lists others, the pay buttons stay off. With no website, the customer calls and types [20 digits that stand for that invoice](how-it-works.md#the-code-for-a-call). If they're fooled anyway, on testnet [their own account can refuse](how-it-works.md#if-everyone-was-fooled): its owner approves businesses, not addresses, and it works out each invoice's address from the terms. The rest is kept small. The invoice travels in the link, not on a server of ours. The business deploys nothing and signs nothing to make one, unless it wants to be paid early. The money that reached the address says whether it's paid, so nobody has to report the payment, and no owner, admin or operator stands behind the contracts.

## Other ways to be paid

| | The address is the invoice | An account written in an email | One `W…` address per invoice | Paying by calling a contract |
| --- | --- | --- | --- | --- |
| What the address comes from | The invoice's own terms: account, token, amount, date, website and text | It is the business's account | The business's account or contract, and a number | It is the contract |
| If someone edits the invoice | The address no longer matches, and the payment page says "Don't pay" | Nothing shows it | The number alone doesn't show it. The page can compare the text with a copy | The contract can reject it, if it was written to |
| Where the money waits | Each invoice at its own address | In the business's account | In one account or contract, with the other invoices' money | In the contract, or it goes straight to the business |
| How anyone knows which invoice was paid | The address's own balance | A memo, or asking | The number is in the token's event, which a contract can't read. Someone reads it and keeps the tally | The contract writes it down |
| What it costs the business | One collect per invoice, and the first one creates its contract | Nothing | It can collect many invoices at once | Depends on the contract |

**Escrow** is one of those contracts. It holds the money until something happens, and fits when the two sides don't trust each other yet. Memoless is for an invoice you already mean to pay, and the business can collect at any time.

## Close projects in this event, and what each does well

Any of these may fit you better than Memoless. We read them on 28 December 2026, and Pay a Domain on the 31st, at the commits linked here. They change fast: if something is wrong or unfair, please open an issue.

| | What it is | What it does better than Memoless | What we share |
| --- | --- | --- | --- |
| [TieOut](https://github.com/Automationbot24x7/tieout/blob/7a063a604d4292980477960de302948d05f32030/README.md) | A seller's books, kept by a contract | Part payments, refunds, statements for the accountant, and an address built for payments from an exchange, which can't pay us | An address that comes from the invoice's terms, paid with a normal transfer |
| [Kite](https://github.com/Kite-01/stellar-contracts/blob/7e752305c5904a59ebf7e15f4437512ce891536d/README.md) | [A checkout](https://github.com/Kite-01/server/blob/e247c75872d5b630b7fc0c6cbc04a1d60f90e1ca/README.md) for people and agents that a merchant runs | Swaps tokens, pays out on other chains, takes payments from agents, refunds from its contract | An address that comes from the payment's terms, paid before its contract exists |
| [Sendrun](https://github.com/enzoblain/Sendrun/blob/7d45fe89f36cfb71caf5b71265c8620fdf545786/README.md) | An address that stands for a contract call | Pays for almost any contract call, and refunds from its contract | An address that comes from the terms, no admin, and anyone can finish the payment |
| [Waxbill](https://github.com/oopsitsfay/waxbill/blob/452816e10010b8363b03c73fb6243061d0a217b1/README.md) | Invoicing for merchants that collect from many payers | Signs each invoice with a post-quantum key, and the contract itself checks it | A customer is told when an invoice was changed |
| [Inlet](https://github.com/nurettebayosa/inlet/blob/8ebe1e000577b430ebf30df5b549ba56c91e24dd/README.md) | Invoices for freelancers who bill abroad | Signing up with a passkey, with no fees, and refunds from its contract | The invoice travels in the link, and the page warns if its text was edited |
| [Drawee](https://github.com/Yeypayeyy/Drawee/blob/b5b32acac2be9759c12ac39699348b5a8c425c38/README.md) | A public register of which company is behind an address | A stronger check, for companies that have an LEI, their number in a worldwide register | Asking who is behind an address before paying it. Its verifier can look at the company's `stellar.toml` too |
| [Pay a Domain](https://github.com/yashsharma22003/pay-a-domain/blob/8f76f8f04e1ef4d3c323273daeeca9aa24cce94b/README.md) | A company account that pays a supplier only at the address the supplier's own domain published | A stronger check of the website. A contract verifies the domain's signed DNS records (DNSSEC), so the account refuses by itself, whatever a page or an employee says | The payer approves a business once, and its account refuses an address that isn't that business's |
| [Lockbox](https://github.com/linoxbt/Lockbox/blob/998750b511b02a9c33e9c5361a55423312db29e8/README.md) | An invoice paid early, with whoever paid it repaid from the customer's payment | More tools for it, and it runs on mainnet. Ours is on testnet only | The customer pays the invoice's own address, and whoever paid early gets their money first |

## What another team says

[Sendrun's comparison](https://github.com/enzoblain/Sendrun/blob/4a17800cc7e831c5f108961db48c1a6c0e98236c/docs/comparison.md), written by another team in this event after reading our code, calls Memoless "the closest one we found". In their words, it "paid and collected an invoice on mainnet", "hashes the readable invoice so that an edited one is detected, and collects any token sent by mistake". They also say what we lack: a refund, and calling other contracts. We still don't call other contracts. Since they wrote it, the business can refund the whole payment, or only what was overpaid, from the dashboard. It isn't built into the contract, as theirs is: it's a normal payment that the business decides and signs.

## Not new

- **An address that comes from the payment's own terms, paid before its contract exists.** Kite, TieOut and Sendrun do it on Stellar in this event too. The parts are older: Ethereum has [CREATE2](https://eips.ethereum.org/EIPS/eip-1014), and Stellar contracts can [derive an address before deploying](https://docs.rs/soroban-sdk/30.0.0/soroban_sdk/deploy/index.html).
- **A warning for an edited invoice.** Waxbill and Inlet have one.
- **A check of who is behind an address.** Drawee and Pay a Domain have one. Memoless is for a freelancer or a studio with no number in that register and no signed DNS records: it asks their website, or for the code they read on a call.
- **An account with rules of its own, and a list of who it can pay.** A Stellar contract [can be an account like that](https://developers.stellar.org/docs/build/guides/contract-accounts), and several projects in this event make one. A list of addresses doesn't work for invoices that each have a new address. Ours is a list of businesses, as Pay a Domain's is, and it works out each address from the invoice's terms.
- **Comparing digits on a call.** Messaging apps do it to check who is on the other side. What we add is that the digits come from the invoice's address, so they stand for its account, amount, date and text.
- **One `W…` address per invoice.** [Our first version](https://github.com/Eras256/memoless/blob/0b1dced/docs/first-version.md) did only that, and other projects do it too.
