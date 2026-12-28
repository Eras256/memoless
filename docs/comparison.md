# What is new, and what isn't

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
