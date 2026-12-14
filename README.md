# Memoless

**One address per invoice. No memo needed.**

A business that bills in USDC on Stellar usually receives every payment in one account or contract and relies on the customer typing the right memo to know who paid. A transaction that calls a contract can't carry a memo at all. When the memo is missing or wrong, someone reconciles the payment by hand.

Since Protocol 30 (CAP-84), a contract can be paid at a `W…` address: the contract id plus a 64-bit number. Memoless gives each invoice its own `W…` address and reconciles payments from the token's transfer events, so the customer just pays the address.

Built for Stellar Hacks: Full Orbit (DoraHacks, 14-29 Dec 2026). Testnet only.

## Status

| Piece | State |
| --- | --- |
| Pay a `W…` address and read the invoice id back from the event | **Done**, verified on testnet (below) |
| `memoless` Soroban contract (invoices, cancel, withdraw, refund) | **Done**: 15 tests, deployed on testnet (below) |
| Reconciler (paid, partial, overpaid, unknown id, no id) | Not started |
| Invoice page and dashboard | Not started |
| One-command demo | Not started |

## What we verified on testnet (14 Dec 2026)

Paying `W…` = receiver contract + invoice id moves the balance to the contract as usual. The contract does not run and does not learn who paid. The native asset's contract (SAC) emits a `transfer` event whose `to` topic is the plain `C…` address and whose data carries the id:

```json
{ "amount": "10000000", "to_muxed_id": "1002" }
```

A payment straight to the `C…` address, with no id, has only the amount as data. That difference is what the reconciler reads.

| Payment | Transaction | `to_muxed_id` |
| --- | --- | --- |
| 1 XLM to invoice 1001's `W…` | [`5f1d2741…`](https://stellar.expert/explorer/testnet/tx/5f1d27412597b7a2ee3de739b1ccd59e212f633e6b5de2a845cb9697f30520e4) | 1001 |
| 0.5 XLM to the contract, no id | [`d8632d70…`](https://stellar.expert/explorer/testnet/tx/d8632d70159302d2a7a6ec8f9c85455abb2b5dcc570075b472532b1392cd05a5) | none |
| 1 XLM to invoice 1002's `W…` (`npm run check:w`) | [`51a37181…`](https://stellar.expert/explorer/testnet/tx/51a37181676b1df9f94a0993e94905640917c44c26281978037f7c471e0252ff) | 1002 |
| 0.5 XLM to the contract, no id (`npm run check:w`) | [`2f1898c1…`](https://stellar.expert/explorer/testnet/tx/2f1898c122532507a81811b94b783f0863fbb5feee7876148abd84b03d81cf48) | none |

Receiver contract used for this check: `CD63HHHLMRTDI22C7OIBUY7LVJXPGF2YAVY7PZAMASTXL3SB5HCNNGRJ` (testnet).

## The contract

`contracts/memoless` (Rust, soroban-sdk 30). The business deploys it and is its owner.

| Function | Who | What |
| --- | --- | --- |
| `__constructor(owner)` | deployer | Sets the owner |
| `create_invoice(id, amount, token, due)` | owner | Records what invoice `id` expects. Errors: id already used, amount not positive, due date not in the future |
| `cancel_invoice(id)` | owner | Marks it cancelled. Payments to its address still arrive and can be refunded |
| `refund(id, to, amount)` | owner | Sends the invoice's token back, for an overpayment or a payment to a cancelled invoice |
| `withdraw(token, to, amount)` | owner | Moves collected funds out; also how a payment with an unknown id or no id goes back |
| `invoice(id)`, `owner()` | anyone | Reads |

The contract does not run when it is paid and never marks an invoice as paid: it can't see who paid. Settlement comes from the reconciler reading the token's events. Funds only leave with the owner's signature.

Each write emits an event (`invoice_created`, `invoice_cancelled`, `refunded`, `withdrawn`) with the id as a topic.

Testnet deployment (14 Dec 2026):

| | |
| --- | --- |
| Contract | `CA3D7KKVKTMZLHOP2E7LR6TC2ZCXVJM7LZL56UXVU7FP5CEP6COKJWSI` |
| Wasm hash | `a9f4203390c43446f31fc3f9cacf33f5f68b14057fcbeb70edc875d8637cf67f` |
| First invoice | [`3527f5ee…`](https://stellar.expert/explorer/testnet/tx/3527f5eea6648ebc4b7a8cc6e93a10114cd57de1e89e63600e74e402b0406dbe) |

Build and test:

```bash
cargo test --package memoless
stellar contract build --package memoless   # stellar-cli 30+
```

## How to run the check

Needs Node 22.12+ and a funded testnet account.

```bash
npm install
STELLAR_SECRET=S... RECEIVER=C... INVOICE_ID=1001 npm run check:w
```

It sends 1 XLM to the invoice's `W…` address and 0.5 XLM straight to the contract, then prints both transfer events.

## Stack

- `@stellar/stellar-sdk` 17.5.0 (`encodeMuxedContractAddress`, `addSacTransferOperation`). 16.x rejects `W…` addresses.
- stellar-cli 30.0.1 and soroban-sdk 30 for the contract.

## References

- CAP-84 and [Sending to a muxed address](https://developers.stellar.org/docs/tokens/stellar-asset-contract#sending-to-a-muxed-address) in the Stellar docs.
- [Send and receive with C accounts](https://developers.stellar.org/docs/build/guides/transactions/send-and-receive-c-accounts).

## License

Apache-2.0
