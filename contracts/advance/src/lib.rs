#![no_std]
//! Someone the business already knows pays it early for one invoice. When the
//! customer pays, that person gets their part first and the business the rest.
//!
//! One contract per invoice, made before the invoice: it is the invoice's payee.
//! The invoice and the factory don't change, and the customer pays the same way.
//!
//! The money paid early goes straight from one account to the other, never
//! through here. There is no owner, no admin, no upgrade and no fee. If the
//! customer never pays, whoever paid early loses that money.

use memoless_terms::Terms;
use soroban_sdk::{
    contract, contractclient, contracterror, contractevent, contractimpl, contracttype, panic_with_error, token,
    xdr::ToXdr, Address, BytesN, Env,
};

const DAY_IN_LEDGERS: u32 = 17_280;
/// Kept alive this long after the due date, because customers pay late.
const AFTER_DUE: u32 = 30 * DAY_IN_LEDGERS;
/// Ledgers close every 5 seconds or so. Counting 4 keeps it alive longer, not less.
const SECONDS_PER_LEDGER: u64 = 4;

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum Error {
    /// The amounts must be 0 < price <= funder_gets <= the invoice's amount.
    Amounts = 1,
    SameAccount = 2,
    /// The due date is in the past, or there isn't one.
    PastDue = 3,
    AlreadyFunded = 4,
    Cancelled = 5,
    /// The invoice received money already, so there is nothing to pay early.
    InvoicePaid = 6,
    /// `settle` is the only way out for the token of the invoice.
    BilledToken = 7,
}

#[contracttype]
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum State {
    Open = 0,
    Funded = 1,
    Cancelled = 2,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Deal {
    pub business: Address,
    /// The one account that can pay early.
    pub funder: Address,
    /// What the business gets now, from the funder.
    pub price: i128,
    /// What the funder gets first when the customer pays.
    pub funder_gets: i128,
    pub factory: Address,
    /// The invoice's terms. The payee is this contract.
    pub terms: Terms,
    /// The invoice's address.
    pub invoice: Address,
}

#[contracttype]
#[derive(Clone)]
enum DataKey {
    Deal,
    State,
    /// What the funder has received so far.
    FunderGot,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Funded {
    #[topic]
    pub invoice: Address,
    pub price: i128,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Settled {
    #[topic]
    pub invoice: Address,
    pub to_funder: i128,
    pub to_business: i128,
}

#[contractclient(name = "FactoryClient")]
pub trait FactoryInterface {
    fn open(env: Env, terms: Terms) -> Address;
    fn collect(env: Env, terms: Terms) -> i128;
}

#[contractclient(name = "InvoiceClient")]
pub trait InvoiceInterface {
    fn collect(env: Env, token: Address) -> i128;
    fn received(env: Env) -> i128;
}

#[contract]
pub struct Advance;

fn deal(env: &Env) -> Deal {
    env.storage().instance().get(&DataKey::Deal).unwrap()
}

fn state(env: &Env) -> State {
    env.storage().instance().get(&DataKey::State).unwrap_or(State::Open)
}

fn funder_got(env: &Env) -> i128 {
    env.storage().instance().get(&DataKey::FunderGot).unwrap_or(0)
}

/// Past the due date, or as far as the network allows.
fn keep_alive(env: &Env, due: u64) {
    let left = due.saturating_sub(env.ledger().timestamp()) / SECONDS_PER_LEDGER;
    let wanted = u32::try_from(left).unwrap_or(u32::MAX).saturating_add(AFTER_DUE);
    let to = wanted.min(env.storage().max_ttl());
    env.storage().instance().extend_ttl(to.saturating_sub(DAY_IN_LEDGERS), to);
}

/// Whether it arrived. An account that can't receive must not stop the other one.
fn send(env: &Env, token: &Address, to: &Address, amount: i128) -> bool {
    amount > 0 && matches!(token::TokenClient::new(env, token).try_transfer(&env.current_contract_address(), to, &amount), Ok(Ok(())))
}

#[contractimpl]
impl Advance {
    /// Signed by the business: nobody can make one of these in its name.
    #[allow(clippy::too_many_arguments)]
    pub fn __constructor(
        env: Env,
        business: Address,
        funder: Address,
        price: i128,
        funder_gets: i128,
        factory: Address,
        amount: i128,
        details: BytesN<32>,
        due: u64,
        token: Address,
    ) {
        business.require_auth();
        if price <= 0 || price > funder_gets || funder_gets > amount {
            panic_with_error!(&env, Error::Amounts);
        }
        if business == funder {
            panic_with_error!(&env, Error::SameAccount);
        }
        if due <= env.ledger().timestamp() {
            panic_with_error!(&env, Error::PastDue);
        }
        let terms = Terms { amount, details, due, payee: env.current_contract_address(), token };
        // The same address the factory gives, worked out here instead of asking it.
        let salt = env.crypto().sha256(&terms.clone().to_xdr(&env)).to_bytes();
        let invoice = env.deployer().with_address(factory.clone(), salt).deployed_address();
        env.storage().instance().set(&DataKey::Deal, &Deal { business, funder, price, funder_gets, factory, terms, invoice });
        keep_alive(&env, due);
    }

    /// The funder pays the business now. Not after the due date, and not once the
    /// invoice received anything: by then the customer's payment is no longer at risk.
    pub fn fund(env: Env) -> Result<(), Error> {
        let d = deal(&env);
        d.funder.require_auth();
        match state(&env) {
            State::Open => {}
            State::Funded => return Err(Error::AlreadyFunded),
            State::Cancelled => return Err(Error::Cancelled),
        }
        if env.ledger().timestamp() > d.terms.due {
            return Err(Error::PastDue);
        }
        let token = token::TokenClient::new(&env, &d.terms.token);
        let received =
            if d.invoice.exists() { InvoiceClient::new(&env, &d.invoice).received() } else { token.balance(&d.invoice) };
        if received > 0 {
            return Err(Error::InvoicePaid);
        }
        env.storage().instance().set(&DataKey::State, &State::Funded);
        keep_alive(&env, d.terms.due);
        token.transfer(&d.funder, &d.business, &d.price);
        Funded { invoice: d.invoice, price: d.price }.publish(&env);
        Ok(())
    }

    /// The business takes the offer back, while nobody has paid early.
    pub fn cancel(env: Env) -> Result<(), Error> {
        let d = deal(&env);
        d.business.require_auth();
        match state(&env) {
            State::Open => {}
            State::Funded => return Err(Error::AlreadyFunded),
            State::Cancelled => return Err(Error::Cancelled),
        }
        env.storage().instance().set(&DataKey::State, &State::Cancelled);
        keep_alive(&env, d.terms.due);
        Ok(())
    }

    /// Collects the invoice and shares out all that is here in its token: first the
    /// funder, up to `funder_gets`, and the rest to the business. Anyone can call it, as
    /// many times as they want. It shares the balance, not what `collect` says, because
    /// anyone could have collected the invoice before.
    ///
    /// If one of the two can't receive, the other still gets its part, and what is left
    /// waits here for the next call.
    pub fn settle(env: Env) -> (i128, i128) {
        let d = deal(&env);
        keep_alive(&env, d.terms.due);
        FactoryClient::new(&env, &d.factory).collect(&d.terms);
        let balance = token::TokenClient::new(&env, &d.terms.token).balance(&env.current_contract_address());
        let got = funder_got(&env);
        let first = if state(&env) == State::Funded { (d.funder_gets - got).min(balance) } else { 0 };
        let rest = balance - first;
        let to_funder = if send(&env, &d.terms.token, &d.funder, first) { first } else { 0 };
        let to_business = if send(&env, &d.terms.token, &d.business, rest) { rest } else { 0 };
        if to_funder > 0 {
            env.storage().instance().set(&DataKey::FunderGot, &(got + to_funder));
        }
        if to_funder > 0 || to_business > 0 {
            Settled { invoice: d.invoice, to_funder, to_business }.publish(&env);
        }
        (to_funder, to_business)
    }

    /// A payment in some other token goes whole to the business. Never the token of the
    /// invoice: anyone could call this and leave the funder with nothing.
    pub fn other_token(env: Env, token: Address) -> Result<i128, Error> {
        let d = deal(&env);
        if token == d.terms.token {
            return Err(Error::BilledToken);
        }
        FactoryClient::new(&env, &d.factory).open(&d.terms);
        InvoiceClient::new(&env, &d.invoice).collect(&token);
        let client = token::TokenClient::new(&env, &token);
        let me = env.current_contract_address();
        let amount = client.balance(&me);
        if amount > 0 {
            client.transfer(&me, &d.business, &amount);
        }
        Ok(amount)
    }

    pub fn deal(env: Env) -> Deal {
        deal(&env)
    }

    /// Whether someone paid early, and how much the funder has received since.
    pub fn state(env: Env) -> (State, i128) {
        (state(&env), funder_got(&env))
    }
}

#[cfg(test)]
mod test;
