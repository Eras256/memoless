# The address is the invoice: format 1

How to work out an invoice's Stellar address from the invoice, so any wallet can check one before paying it. No network, no server and no account with us.

This is a draft that this repo uses on testnet. It isn't a Stellar standard, and nobody else uses it yet. Questions and changes are welcome in [an issue](https://github.com/Eras256/memoless/issues).

A payment link such as [SEP-7](https://github.com/stellar/stellar-protocol/blob/master/ecosystem/sep-0007.md) says where to pay and how much. This one carries the whole invoice too, and the address comes from it, so a wallet can compare one with the other.

## 1. The invoice

| Field | Type | Meaning |
| --- | --- | --- |
| `number`, `from`, `to`, `concept` | text | What a person reads |
| `token` | `C…` | The token's contract |
| `payee` | `G…` or `C…` | The only account the money can go to |
| `due` | whole number | Due date in unix seconds. Later payments still arrive |
| `parts` | list of texts | One amount per payment, in the token's smallest unit: `["500","500"]` |
| `secret` | text | Random, so nobody can guess the invoice from its address |
| `website` | text, optional | The business's website: `acme.com`, lower case, no `https://` |

## 2. The hash of what a person reads

SHA-256 of this JSON list in UTF-8, written as `JSON.stringify` writes it, with no spaces:

```
["memoless-invoice-1", number, from, to, concept, parts, secret]
```

With a `website`, it goes last. Without one it is left out, not empty.

## 3. The terms

An `ScVal` map with five keys, in this order:

| Key | Value |
| --- | --- |
| `amount` | `i128`: the sum of `parts` |
| `details` | `bytes`: the 32 bytes of step 2 |
| `due` | `u64` |
| `payee` | `address` |
| `token` | `address` |

The **salt** is the SHA-256 of that map in XDR.

## 4. The address

The address Stellar gives to a contract that the factory creates with that salt: the SHA-256 of a `HashIdPreimage` of type contract id, with the network's id, the factory and the salt. It is written as `C…`.

The factory on testnet is `CC4LPNCU4H7CFBB7FIQQDAREGI5Y37JE2Z5HRUSAK4OYCRRKQBAS4QAK`. Another factory gives other addresses, so a wallet must use one it knows, never one that came in a link.

On mainnet we ran seven invoices of our own, from the factory `CCFXY2JMUQXXYTIO7FBTODK5HHR5JAZ7WQTCZXFKJKJXEZB3PMZWGDA4`. They are in `vectors.json`, under `mainnet` and `mainnet_more`.

## 5. The number of each payment (Protocol 30)

Payment 1 goes to a `W…` address: the 32 bytes of the contract and the number 1 as 8 bytes ([CAP-84](https://github.com/stellar/stellar-protocol/blob/master/core/cap-0084.md)). Payment 2 uses 2, and so on. The network writes the number in the transfer as `to_muxed_id`.

A wrong number can't send the money to another invoice, because the invoice is the contract and the number is only the payment.

## 6. The link

`…/pay/#i=CODE`, where `CODE` is `{"invoice":{…},"address":"C…"}` in base64url with no `=`. It travels after the `#`, which browsers don't send to the server.

## 7. What a wallet does with it

1. Work out the address again. If it isn't the one in the link, the invoice was edited: don't pay.
2. If it matches, it says who gets paid, not that they are who they say. Compare `payee` with the accounts this person paid before under that name.
3. The first time, ask the `website` for its [`stellar.toml`](https://github.com/stellar/stellar-protocol/blob/master/ecosystem/sep-0001.md) and look for `payee` in `ACCOUNTS`. The website was written by whoever made the invoice, so ask the person whether they already knew it. With no website, ask for the code of step 8.
4. Pay with the token's `transfer` to the `W…` address. The contract doesn't need to exist yet.

## 8. The code for a call

Twenty digits that stand for one invoice, for a customer who calls the business before a first payment:

1. SHA-256 of the text `memoless-phone-code-1` followed by the invoice's `C…` address.
2. The first 16 bytes as a big-endian number, modulo 10^20, written with 20 digits (zeros on the left).
3. Shown in four groups of five: `69071 38212 53287 78067`.

The business's side shows it. The customer's side asks for it and never shows it.

## Check your own version

- [`vectors.json`](vectors.json): 4 invoices with their addresses and codes, and 8 edited ones that must not match.
- [`check.py`](check.py): the whole format in Python with no libraries. `python3 spec/check.py` runs those cases, and `python3 spec/check.py "<link>"` checks any invoice link.
- The factory itself: `address(terms)` answers without sending a transaction. Another contract can call it too, before it pays an invoice.

In JavaScript there is nothing to write again. It isn't on npm yet, so it installs from GitHub:

```bash
npm install github:Eras256/memoless
```

```js
import { TESTNET_FACTORY, checkInvoice, decodeLink } from 'memoless';

const { invoice, address } = decodeLink(code); // the text after #i=
const { verdict } = checkInvoice(invoice, address, [], TESTNET_FACTORY, 'Test SDF Network ; September 2015');
// 'changed': don't pay. 'new_account': it matches, and you never paid them before.
```
