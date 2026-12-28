#![no_std]
//! A customer's account that refuses fake invoices.
//!
//! The owner approves a business once, by its Stellar account. From then on the
//! account pays that business's invoices, each at its own address, and refuses
//! everything else. It holds even if the person was fooled, if the page was a
//! copy, or if someone stole the key that pays.
//!
//! An ordinary list of approved addresses can't do this: every invoice has a new
//! one. The key hands over the invoice's terms, and the account works out the
//! address from them, the same way the factory does.
//!
//! There are two roles. The key only pays invoices. The owner approves
//! businesses, changes the key and takes the money out.

use memoless_terms::Terms;
use soroban_sdk::{
    auth::{Context, CustomAccountInterface},
    contract, contracterror, contractimpl, contracttype,
    crypto::Hash,
    symbol_short, token,
    xdr::ToXdr,
    Address, BytesN, Env, MuxedAddress, TryFromVal, Vec,
};

const DAY_IN_LEDGERS: u32 = 17_280;
const TTL_EXTEND_TO: u32 = 30 * DAY_IN_LEDGERS;
const TTL_THRESHOLD: u32 = TTL_EXTEND_TO - DAY_IN_LEDGERS;

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum Error {
    /// The key can only make payments: a token's `transfer` out of this account.
    NotAPayment = 1,
    /// The owner hasn't approved the account these terms pay to.
    UnknownBusiness = 2,
    /// The money isn't going to the address these terms give, or it's another token.
    NotThisInvoice = 3,
    /// With this payment the account would pay more than the invoice bills.
    MoreThanBilled = 4,
}

/// What the key hands over with each payment.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Proof {
    /// The ed25519 signature of what the network asks to authorize.
    pub signature: BytesN<64>,
    /// The terms of the invoice being paid.
    pub terms: Terms,
}

#[contracttype]
#[derive(Clone)]
enum DataKey {
    Owner,
    Key,
    Factory,
    /// A business the owner approved.
    Business(Address),
    /// What this account paid so far to an invoice, by the invoice's address.
    Paid(Address),
}

#[contract]
pub struct Guard;

fn owner(env: &Env) -> Address {
    env.storage().instance().get(&DataKey::Owner).unwrap()
}

/// Every change is the owner's to sign.
fn only_owner(env: &Env) {
    owner(env).require_auth();
    env.storage().instance().extend_ttl(TTL_THRESHOLD, TTL_EXTEND_TO);
}

fn paid(env: &Env, invoice: &Address) -> i128 {
    env.storage().persistent().get(&DataKey::Paid(invoice.clone())).unwrap_or(0)
}

/// The address the factory gives these terms, worked out here instead of asking it.
fn address_of(env: &Env, terms: &Terms) -> Address {
    let factory: Address = env.storage().instance().get(&DataKey::Factory).unwrap();
    let salt = env.crypto().sha256(&terms.clone().to_xdr(env)).to_bytes();
    env.deployer().with_address(factory, salt).deployed_address()
}

/// (token, to, amount), when it is a payment out of this account and nothing else.
fn payment(env: &Env, context: Context) -> Option<(Address, Address, i128)> {
    let Context::Contract(call) = context else { return None };
    if call.fn_name != symbol_short!("transfer") || call.args.len() != 3 {
        return None;
    }
    let from = Address::try_from_val(env, &call.args.get(0)?).ok()?;
    // A C... address, or a W... one with the number of the part being paid.
    let to = MuxedAddress::try_from_val(env, &call.args.get(1)?).ok()?;
    let amount = i128::try_from_val(env, &call.args.get(2)?).ok()?;
    (from == env.current_contract_address() && amount > 0).then(|| (call.contract, to.address(), amount))
}

#[contractimpl]
impl CustomAccountInterface for Guard {
    type Signature = Proof;
    type Error = Error;

    /// The network calls this before any money leaves the account.
    fn __check_auth(env: Env, payload: Hash<32>, proof: Proof, contexts: Vec<Context>) -> Result<(), Error> {
        let key: BytesN<32> = env.storage().instance().get(&DataKey::Key).unwrap();
        // It stops here when the signature is wrong.
        env.crypto().ed25519_verify(&key, &payload.into(), &proof.signature);

        let business = DataKey::Business(proof.terms.payee.clone());
        if !env.storage().persistent().has(&business) {
            return Err(Error::UnknownBusiness);
        }
        let invoice = address_of(&env, &proof.terms);
        let mut total = paid(&env, &invoice);
        for context in contexts.iter() {
            let (token, to, amount) = payment(&env, context).ok_or(Error::NotAPayment)?;
            if to != invoice || token != proof.terms.token {
                return Err(Error::NotThisInvoice);
            }
            total += amount;
        }
        if total > proof.terms.amount {
            return Err(Error::MoreThanBilled);
        }
        let paid = DataKey::Paid(invoice);
        env.storage().persistent().set(&paid, &total);
        for kept in [&business, &paid] {
            env.storage().persistent().extend_ttl(kept, TTL_THRESHOLD, TTL_EXTEND_TO);
        }
        env.storage().instance().extend_ttl(TTL_THRESHOLD, TTL_EXTEND_TO);
        Ok(())
    }
}

#[contractimpl]
impl Guard {
    /// Signed by the owner: nobody can make one in their name.
    pub fn __constructor(env: Env, owner: Address, key: BytesN<32>, factory: Address) {
        owner.require_auth();
        env.storage().instance().set(&DataKey::Owner, &owner);
        env.storage().instance().set(&DataKey::Key, &key);
        env.storage().instance().set(&DataKey::Factory, &factory);
        env.storage().instance().extend_ttl(TTL_THRESHOLD, TTL_EXTEND_TO);
    }

    /// From now on this business's invoices can be paid, the ones it hasn't made yet too.
    pub fn approve(env: Env, business: Address) {
        only_owner(&env);
        let key = DataKey::Business(business);
        env.storage().persistent().set(&key, &());
        env.storage().persistent().extend_ttl(&key, TTL_THRESHOLD, TTL_EXTEND_TO);
    }

    pub fn remove(env: Env, business: Address) {
        only_owner(&env);
        env.storage().persistent().remove(&DataKey::Business(business));
    }

    /// Another key that pays, when the old one is lost or belonged to someone who left.
    pub fn change_key(env: Env, key: BytesN<32>) {
        only_owner(&env);
        env.storage().instance().set(&DataKey::Key, &key);
    }

    /// The owner can always take the money out.
    pub fn withdraw(env: Env, token: Address, to: Address, amount: i128) {
        only_owner(&env);
        token::TokenClient::new(&env, &token).transfer(&env.current_contract_address(), &to, &amount);
    }

    pub fn owner(env: Env) -> Address {
        owner(&env)
    }

    pub fn is_approved(env: Env, business: Address) -> bool {
        env.storage().persistent().has(&DataKey::Business(business))
    }

    /// What this account has paid to an invoice.
    pub fn paid(env: Env, invoice: Address) -> i128 {
        paid(&env, &invoice)
    }
}

#[cfg(test)]
mod test;
