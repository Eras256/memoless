#![no_std]
//! The address is the invoice.
//!
//! An invoice's address comes from this contract's id plus the SHA-256 of the
//! invoice's terms. Change the account, the amount or the date and the address
//! is another one. Anyone can work it out without the network, and the customer
//! can pay it before the invoice contract exists.
//!
//! There is no owner, no admin and no upgrade: whoever controlled the invoice
//! code could take money already sent to an address.

use memoless_terms::{InvoiceClient, Terms};
use soroban_sdk::{
    contract, contractevent, contractimpl, contracttype, xdr::ToXdr, Address, BytesN, ContractExecutable, Env,
};

const DAY_IN_LEDGERS: u32 = 17_280;
const TTL_EXTEND_TO: u32 = 30 * DAY_IN_LEDGERS;
const TTL_THRESHOLD: u32 = TTL_EXTEND_TO - DAY_IN_LEDGERS;

#[contracttype]
#[derive(Clone)]
enum DataKey {
    InvoiceWasm,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Opened {
    #[topic]
    pub invoice: Address,
}

#[contract]
pub struct Factory;

fn salt(env: &Env, terms: &Terms) -> BytesN<32> {
    env.crypto().sha256(&terms.clone().to_xdr(env)).to_bytes()
}

fn address(env: &Env, terms: &Terms) -> Address {
    env.deployer().with_current_contract(salt(env, terms)).deployed_address()
}

fn open(env: &Env, terms: Terms) -> Address {
    let invoice = address(env, &terms);
    if !invoice.exists() {
        env.storage().instance().extend_ttl(TTL_THRESHOLD, TTL_EXTEND_TO);
        let wasm: BytesN<32> = env.storage().instance().get(&DataKey::InvoiceWasm).unwrap();
        env.deployer().with_current_contract(salt(env, &terms)).deploy_contract(ContractExecutable::Wasm(wasm), (terms,));
        Opened { invoice: invoice.clone() }.publish(env);
    }
    invoice
}

#[contractimpl]
impl Factory {
    pub fn __constructor(env: Env, invoice_wasm: BytesN<32>) {
        env.storage().instance().set(&DataKey::InvoiceWasm, &invoice_wasm);
        env.storage().instance().extend_ttl(TTL_THRESHOLD, TTL_EXTEND_TO);
    }

    /// The address of an invoice, whether or not it has been opened.
    pub fn address(env: Env, terms: Terms) -> Address {
        address(&env, &terms)
    }

    /// Creates the invoice contract if it isn't there yet. Anyone can call it.
    pub fn open(env: Env, terms: Terms) -> Address {
        open(&env, terms)
    }

    /// Opens the invoice if needed and sends its balance to the payee, in one
    /// transaction. Anyone can call it: the money only goes to the payee.
    pub fn collect(env: Env, terms: Terms) -> i128 {
        let token = terms.token.clone();
        let invoice = open(&env, terms);
        InvoiceClient::new(&env, &invoice).collect(&token)
    }
}

#[cfg(test)]
mod test;
