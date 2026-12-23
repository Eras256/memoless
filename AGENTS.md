# AGENTS.md

How to install and run this repo. What it does, what it doesn't and where to check each claim: `README.md`, or the shorter [`llms.txt`](app/public/llms.txt).

- Node 22.12 or newer. `npm install`.
- Full demo on testnet, one command, no keys needed, under a minute: `npm run demo`.
  It pays an invoice before its contract exists, has a thief try to take it, and collects. Hashes go to `demo-output/run.json`.
- Demo of the first version (one contract per business, `docs/first-version.md`): `npm run demo:v1`.
  It funds new accounts with Friendbot, deploys a contract, pays invoices and reconciles. Hashes go to `demo-output/last-run.json`.
- Reconcile a first-version contract: `npm run reconcile -- --contract C... [--start-ledger N] [--json]`.
- Tests: `npm test`, and for the contracts `stellar contract build` first, then `cargo test` (the factory tests load the invoice wasm).
- Build the contracts: `stellar contract build` (stellar-cli 30+; Rust is pinned in `rust-toolchain.toml`). `sha256sum -c contracts/testnet.sha256` compares them with the ones on testnet.
- Payment page (testnet): `cd app && npm install && npm run dev`, then open http://localhost:3000.
  It needs a browser wallet set to testnet. `npm run build` in `app/` exports the static site to `app/out/` (what GitHub Pages serves; there is no `npm run start`).
- Day-1 check: `STELLAR_SECRET=S... RECEIVER=C... INVOICE_ID=1001 npm run check:w` (a funded testnet secret).
- Optional environment: `RPC_URL` (default testnet RPC), `MEMOLESS_FACTORY`, `MEMOLESS_WASM_HASH`, `MEMOLESS_CONTRACT`, `START_LEDGER`.

No mainnet. No secrets in the repo: pass them as environment variables.
