# AGENTS.md

How to install and run this repo.

- Node 22.12 or newer. `npm install`.
- Full demo on testnet, one command, no keys needed, under a minute: `npm run demo`.
  It pays an invoice before its contract exists, has a thief try to take it, and collects. Hashes go to `demo-output/run.json`.
- `npm run demo:guard`, about 25 seconds: an account on testnet that pays two real invoices and refuses a fake one its owner signed (`contracts/guard`).
- `npm run verify`, about 10 seconds, no keys: looks up every transaction the docs cite, and the code the contracts run, on Stellar's public servers.
- Tests: `npm test` (55), and for the contracts `stellar contract build` first, then `cargo test` (42; the tests load the built wasm).
- The address format: `spec/README.md`. `python3 spec/check.py` checks its examples with no libraries, and `python3 spec/check.py "<invoice link>"` checks one invoice.
- Build the contracts: `stellar contract build` (stellar-cli 30+; Rust is pinned in `rust-toolchain.toml`). `sha256sum -c contracts/testnet.sha256` compares them with the ones on testnet.
- Payment page (testnet): `cd app && npm install && npm run dev`, then open http://localhost:3000.
  No wallet needed: the pages can make a test wallet. A browser wallet set to testnet works too. `npm run build` in `app/` exports the static site to `app/out/` (what GitHub Pages serves; there is no `npm run start`).
  In `app/`: `npm test` (44), and after a build `npm run test:browser` (13), which opens those pages in Google Chrome with the network cut. `npm run test:live` isn't in CI: in about a minute, two people in two browsers use the account that refuses fake invoices, on testnet.
- Optional environment for the demo: `RPC_URL` (default testnet RPC) and `MEMOLESS_FACTORY`.

Paying is testnet only, in the pages and in the demo. `/mainnet` only reads the seven invoices of ours in `docs/evidence.md` (`app/src/lib/mainnet.ts`), and there is no script here to repeat that run. No secrets in the repo: pass them as environment variables.
