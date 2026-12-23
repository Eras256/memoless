#![no_std]
//! One invoice. Its address is derived from its own terms (see the factory), so
//! it can be paid before this contract exists.
//!
//! There is no owner, no admin and no upgrade. `collect` needs no signature
//! because the money can only go to the payee written in the terms.

use memoless_terms::Terms;
use soroban_sdk::{contract, contractevent, contractimpl, contracttype, token, Address, Env};

const DAY_IN_LEDGERS: u32 = 17_280;
const TTL_EXTEND_TO: u32 = 30 * DAY_IN_LEDGERS;
const TTL_THRESHOLD: u32 = TTL_EXTEND_TO - DAY_IN_LEDGERS;

#[contracttype]
#[derive(Clone)]
enum DataKey {
    Terms,
    Collected,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Collected {
    #[topic]
    pub payee: Address,
    pub token: Address,
    pub amount: i128,
}

#[contract]
pub struct Invoice;

fn load(env: &Env) -> Terms {
    env.storage().instance().get(&DataKey::Terms).unwrap()
}

fn collected(env: &Env) -> i128 {
    env.storage().instance().get(&DataKey::Collected).unwrap_or(0)
}

#[contractimpl]
impl Invoice {
    // Nothing is validated here on purpose: a check that fails would lock money
    // already sent to this address.
    pub fn __constructor(env: Env, terms: Terms) {
        env.storage().instance().set(&DataKey::Terms, &terms);
        env.storage().instance().extend_ttl(TTL_THRESHOLD, TTL_EXTEND_TO);
    }

    /// Sends this invoice's whole balance of `token` to the payee and returns
    /// how much it was. Anyone can call it. Any token works, so a payment in
    /// the wrong one isn't stuck here.
    pub fn collect(env: Env, token: Address) -> i128 {
        env.storage().instance().extend_ttl(TTL_THRESHOLD, TTL_EXTEND_TO);
        let terms = load(&env);
        let client = token::TokenClient::new(&env, &token);
        let me = env.current_contract_address();
        let amount = client.balance(&me);
        if amount <= 0 {
            return 0;
        }
        // Only the billed token is counted, so nobody can fill this storage
        // with made-up tokens.
        if token == terms.token {
            env.storage().instance().set(&DataKey::Collected, &(collected(&env) + amount));
        }
        client.transfer(&me, &terms.payee, &amount);
        Collected { payee: terms.payee, token, amount }.publish(&env);
        amount
    }

    /// Everything received in the billed token: already collected plus what is
    /// still here. Kept on the ledger, so it doesn't depend on event history.
    pub fn received(env: Env) -> i128 {
        let me = env.current_contract_address();
        collected(&env) + token::TokenClient::new(&env, &load(&env).token).balance(&me)
    }

    pub fn terms(env: Env) -> Terms {
        load(&env)
    }
}

#[cfg(test)]
mod test;
