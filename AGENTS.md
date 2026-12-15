# AGENTS.md

How to install and run this repo.

- Node 22.12 or newer. `npm install`.
- Full demo on testnet, one command, no keys needed: `npm run demo`.
  It funds new accounts with Friendbot, deploys a contract, pays invoices and reconciles. Hashes go to `demo-output/last-run.json`.
- Reconcile any Memoless contract: `npm run reconcile -- --contract C... [--start-ledger N] [--json]`.
- Tests: `npm test` (reconciler) and `cargo test --package memoless` (contract, Rust stable).
- Build the contract: `stellar contract build --package memoless` (stellar-cli 30+).
- Payment page (testnet): `cd app && npm install && npm run dev`, then open http://localhost:3000.
  It needs a browser wallet set to testnet. `npm run build` in `app/` exports the static site to `app/out/` (what GitHub Pages serves; there is no `npm run start`).
- Day-1 check: `STELLAR_SECRET=S... RECEIVER=C... INVOICE_ID=1001 npm run check:w` (a funded testnet secret).
- Optional environment: `RPC_URL` (default testnet RPC), `MEMOLESS_WASM_HASH`, `MEMOLESS_CONTRACT`, `START_LEDGER`.

No mainnet. No secrets in the repo: pass them as environment variables.
