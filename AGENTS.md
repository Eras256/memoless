# AGENTS.md

How to install and run this repo.

- Node 22.12 or newer. `npm install`.
- Day-1 check against testnet: `STELLAR_SECRET=S... RECEIVER=C... INVOICE_ID=1001 npm run check:w`.
  `STELLAR_SECRET` is a funded testnet secret key; `RECEIVER` is any contract id (`C...`).
- `npm run lint` checks the scripts parse.
- Payment page (testnet): `cd app && npm install && npm run dev`, then open http://localhost:3000.
  It needs a browser wallet set to testnet. `npm run build` in `app/` builds it.

No mainnet. No secrets in the repo: pass them as environment variables.
