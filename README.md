# Memoless

**One address per invoice. No memo needed.**

A business that bills in USDC on Stellar usually receives every payment in one account or contract and relies on the customer typing the right memo to know who paid. A transaction that calls a contract can't carry a memo at all. When the memo is missing or wrong, someone reconciles the payment by hand.

What a missing memo costs is written in wallets' own help pages. LOBSTR's support page, for example: if the destination needs a memo and none is sent, "your money will not be returned to LOBSTR and won’t be visible on your exchange account automatically" ([LOBSTR support](https://lobstr.freshdesk.com/support/solutions/articles/151000001167-i-forgot-to-specify-memo-for-transaction), modified 26 Apr 2024).

Stellar's own docs say memos "were previously used to differentiate between individual accounts in a pooled account - something we used muxed accounts for now" ([Operations and Transactions](https://developers.stellar.org/docs/learn/fundamentals/transactions/operations-and-transactions)).

Since Protocol 30 (CAP-84), a contract can be paid at a `W…` address: the contract id plus a 64-bit number. Memoless gives each invoice its own `W…` address and reconciles payments from the token's transfer events, so the customer just pays the address.

Built for Stellar Hacks: Full Orbit (DoraHacks, 14-29 Dec 2026). Testnet only.

## Status

| Piece | State |
| --- | --- |
| Pay a `W…` address and read the invoice id back from the event | **Done**, verified on testnet (below) |
| `memoless` Soroban contract (invoices, cancel, withdraw, refund) | **Done**: 15 tests, deployed on testnet (below) |
| Reconciler (paid, partial, overpaid, unknown id, no id) | **Done**: 15 tests, ran on testnet (below) |
| Payment page and invoice page | **Done**: online (`app/`); a run signed from them is recorded below |
| Dashboard | **Done**: `/dashboard` shows every invoice from the reconciler; the owner signs refunds from it |
| One-command demo (`npm run demo`) | **Done**, last run below |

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

## A run from the public pages (23 Dec 2026)

Made from the pages on GitHub Pages and signed in Varial 5.55.0 on testnet. This is our own test, not a customer: the same wallet owns the contract and paid the invoice.

Contract `CAMW7SXKJLPJPNWRLUB4LOYBELNAV63KXFG5QI323UAHCRUZEI2GXTYF`, start ledger 6394175.

| Step | Transaction | Reconciler after it |
| --- | --- | --- |
| Create invoice 1 for 2 XLM (`/invoice`) | [`f9556f5a…`](https://stellar.expert/explorer/testnet/tx/f9556f5a5f6311eaf455dae69917dadf9245177aeb6a0f8e313cc794e8cdbc16) | `open` |
| Pay 3 XLM to its `W…` address, no memo (payment page) | [`4c78c407…`](https://stellar.expert/explorer/testnet/tx/4c78c407498a1ce1df3810283fbc2af6d1c22350888c203fc36079d35493a03e) | `overpaid`, 1 to refund |
| Refund 1 XLM from the dashboard | [`9c3111cf…`](https://stellar.expert/explorer/testnet/tx/9c3111cfa6882d56ab92b8327edf49c71c5d3a3508ca8307dc3d24b0505538ed) | `paid` |

`npm run reconcile -- --contract CAMW7SXKJLPJPNWRLUB4LOYBELNAV63KXFG5QI323UAHCRUZEI2GXTYF --start-ledger 6394175` shows invoice 1 as `paid`, with 3 paid and 1 refunded. Testnet RPC drops these events after about 7 days, so after that the command finds nothing; the transactions stay on the explorer.

## Try it in the browser

Testnet only, deployed by `.github/workflows/pages.yml` from `main`. Set your wallet to Testnet and fund it with Friendbot first.

- Pay an invoice: https://eras256.github.io/memoless/pay/ (payment links fill in the address and amount)
- Create an invoice: https://eras256.github.io/memoless/invoice/
- Dashboard: https://eras256.github.io/memoless/dashboard/ (a contract id and a start ledger)

## Run the demo

Needs Node 22.12+ and internet. No keys, no Rust, nothing to configure.

```bash
npm install
npm run demo
```

It funds two new testnet accounts with Friendbot (a business and a customer), deploys the business's own Memoless contract from the wasm already on testnet, creates invoices 1001-1004, cancels 1004, and has the customer pay. Then it reconciles, the owner refunds what the reconciler says, and it reconciles again. It saves every hash to `demo-output/last-run.json`.

Last run (14 Dec 2026), contract [`CD6QPNKB…W3NE`](https://stellar.expert/explorer/testnet/contract/CD6QPNKBEUCIH6YPNLM4GSPFHSY2JGQQEBELBYL5HQUB4LUYGTNOW3NE):

| Case | Paid to | Transaction | Reconciler says |
| --- | --- | --- | --- |
| Invoice 1001, 10 XLM, paid 10 | its `W…` | [`da799678…`](https://stellar.expert/explorer/testnet/tx/da7996786f4011ec121ccb7f77522a51c43de37d4cb741f80bd812da2a84c189) | `paid` |
| Invoice 1002, 10 XLM, paid 4 | its `W…` | [`d2ce4df6…`](https://stellar.expert/explorer/testnet/tx/d2ce4df6b2454595116abd370630615fb4188b81ce383f292338102b6ab01b12) | `partial`, 6 missing |
| Invoice 1003, 10 XLM, paid 13 | its `W…` | [`519ad55f…`](https://stellar.expert/explorer/testnet/tx/519ad55f49eee3a0474d3fb32942e9fd6ffb62e0ac55c57ed62d96167c586f22) | `overpaid`, refund 3 |
| Invoice 1004 cancelled, paid 5 | its `W…` | [`3f991353…`](https://stellar.expert/explorer/testnet/tx/3f99135320015747f51ac5c3f5711f6cbdb1acf54b0643c939150009deaed5b2) | `cancelled_paid`, refund 5 |
| Id 9999, no invoice, paid 2 | a `W…` with id 9999 | [`72c4bac7…`](https://stellar.expert/explorer/testnet/tx/72c4bac717ac214316b664614782db2501943b6656e71f3b46180cf9dddb8268) | `unknown_id` |
| No id, paid 1 | the plain `C…` | [`23af0069…`](https://stellar.expert/explorer/testnet/tx/23af0069361e62fcacdbb1c3d7c57a811cfcb0f764745a9722334171161a3c19) | `no_id` |
| Owner refunds 3 on 1003 | `refund` | [`91bf7ded…`](https://stellar.expert/explorer/testnet/tx/91bf7ded5b9da87f502a7232a922527efad7287aacf8206043e46323af2c7a94) | 1003 becomes `paid` |
| Owner refunds 5 on 1004 | `refund` | [`37d879ec…`](https://stellar.expert/explorer/testnet/tx/37d879ec26e7d6841636936fa44ff2b316dd1823ed955d8c3ce51c177afdee39) | 1004 becomes `cancelled` |
| Owner returns the 3 unmatched XLM | `withdraw` | [`97791749…`](https://stellar.expert/explorer/testnet/tx/9779174971b01feb54353e51a9b85ee3ccd98c523b084c709e7c9b1ce282e98e) | listed under `withdrawn` |

## The reconciler

`npm run reconcile -- --contract C... [--start-ledger N] [--tokens C1,C2] [--json]`

It rebuilds the invoices from the contract's own events, reads every `transfer` of the invoices' tokens whose `to` is the contract (one RPC filter per token), and groups payments by `to_muxed_id`.

| Status | Meaning |
| --- | --- |
| `open` | Nothing paid yet |
| `partial` | Paid less than the amount; `missing` says how much |
| `paid` | Paid exactly, after refunds |
| `overpaid` | Paid more; `to refund` says how much |
| `cancelled_paid` | Paid after it was cancelled; refund it |
| `cancelled` | Cancelled, nothing left to refund |

Without `--start-ledger` it reads everything RPC still keeps (about 7 days), in windows of up to 10,000 ledgers, halving a window when RPC says it costs too much; that takes a minute or two on testnet. Pass `--start-ledger` with a ledger just before the contract was deployed to make it fast.

Payments it can't match are listed apart: `unknown_id` (a `W…` id with no invoice), `no_id` (paid to the plain `C…`) and `wrong_token` (right id, other token). The matching itself is a pure function (`src/reconcile.ts`) with 12 tests: `npm test`.

The CLI, the demo and the app's pages all call the same function, `reconcileContract` (`src/report.ts`); pages import it through `app/src/lib/report.ts`.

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

## Real or simulated

| | |
| --- | --- |
| Network | Stellar **testnet** only |
| Money | Testnet XLM from Friendbot. The contract takes any token (USDC included), but the demo bills in XLM so it runs with no faucet or trustline |
| Payments, refunds, events | Real testnet transactions, linked above |
| Customer and business | Fresh accounts created by the demo, and our own test wallet for the run from the pages; not real people or customers |
| Payment, invoice and dashboard pages | Build real testnet transactions that the visitor's wallet signs; one run recorded above, with our own wallet |

## Limits

- The contract can't see payments, so it can't block a payment to a cancelled invoice or refund on its own. The reconciler reports, the owner signs the refund.
- Stellar RPC keeps events for 120,960 ledgers, about 7 days (testnet `getHealth`, 14 Dec 2026). Run the reconciler at least weekly, or point it at an RPC or indexer with longer history.
- `withdraw` isn't tied to a payment, so returned unknown-id or no-id payments still show as unmatched; the withdrawal is listed next to them.
- Amounts in the tables are shown with 7 decimals (XLM and SAC tokens).

## Wallets

Varial (formerly Freighter) can send to `W…` addresses: [stellar/freighter#3047](https://github.com/stellar/freighter/pull/3047) ("support muxed contract (W) destinations") and #3049 (history) are in every release since 5.52.0, including 5.54.0 (checked against the release tags on 14 Dec 2026). Per that PR, only SAC transfers accept `W…` (XLM, USDC and other classic assets), and the memo field is disabled because the id travels in the address. The run above (23 Dec 2026) was signed in Varial 5.55.0, the version the wallet showed; we checked the release tags only up to 5.54.0.

## Stack

- `@stellar/stellar-sdk` 17.5.0 (`encodeMuxedContractAddress`, `addSacTransferOperation`). 16.x rejects `W…` addresses.
- stellar-cli 30.0.1 and soroban-sdk 30 for the contract.
- Payment, invoice and dashboard pages in `app/`: Next.js 16.5.1, `@creit.tech/stellar-wallets-kit` 2.8.0 for the browser wallet, and `qrcode` 1.5.4 (MIT) for the invoice QR.

## References

- CAP-84 and [Sending to a muxed address](https://developers.stellar.org/docs/tokens/stellar-asset-contract#sending-to-a-muxed-address) in the Stellar docs.
- [Send and receive with C accounts](https://developers.stellar.org/docs/build/guides/transactions/send-and-receive-c-accounts).

## License

Apache-2.0
