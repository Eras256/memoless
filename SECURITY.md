# Security

Memoless is a hackathon project on Stellar testnet. It isn't audited. We reviewed it ourselves and wrote down [what we found, fixed and left](docs/self-review.md).

## Report a problem

Use **Report a vulnerability** in [this repo's Security tab](https://github.com/Eras256/memoless/security). It opens a private report. Please don't open a public issue for something that could cost a person money.

What helps: what an attacker gains, the steps, and the invoice link or transaction if there is one. Never send a secret key.

## What matters most

- A way to send an invoice's money to an account that isn't on it.
- An edited invoice that the page accepts.
- A page that turns the pay buttons on when the business's website lists another account.
- A way to lock the money of an invoice.

[What it doesn't do](docs/limits.md) lists the limits we already know. The wallet kit's open advisories are in [the self-review](docs/self-review.md#known-and-left-as-it-is).
