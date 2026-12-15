#![no_std]
//! Memoless: one address per invoice.
//!
//! The business deploys this contract and owns it. Each invoice gets an id, and
//! the customer pays the invoice's `W…` address (this contract's id plus the
//! invoice id, CAP-84). The token moves the balance to this contract and puts
//! the id in its `transfer` event as `to_muxed_id`.
//!
//! This contract is not called when it is paid, so it does not know who paid
//! or whether an invoice is settled. It keeps what each invoice expects, and the
//! off-chain reconciler matches the token's events against it. Funds only leave
//! with the owner's signature: `withdraw` and `refund`.

use soroban_sdk::{
    contract, contracterror, contractevent, contractimpl, contracttype, token, Address, Env,
};

/// Persistent entries are kept for about 30 days after each write.
const DAY_IN_LEDGERS: u32 = 17_280;
const TTL_EXTEND_TO: u32 = 30 * DAY_IN_LEDGERS;
const TTL_THRESHOLD: u32 = TTL_EXTEND_TO - DAY_IN_LEDGERS;

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum Error {
    InvoiceExists = 1,
    InvoiceNotFound = 2,
    InvoiceCancelled = 3,
    InvalidAmount = 4,
    InvalidDueDate = 5,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub enum Status {
    Open,
    Cancelled,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Invoice {
    /// Amount expected, in the token's smallest unit.
    pub amount: i128,
    /// Token (SAC or any SEP-41 token) the invoice is billed in.
    pub token: Address,
    /// Due date, unix seconds. Informational: payments after it still arrive.
    pub due: u64,
    pub status: Status,
    /// Ledger timestamp when the invoice was created.
    pub created: u64,
}

#[contracttype]
#[derive(Clone)]
enum DataKey {
    Owner,
    Invoice(u64),
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct InvoiceCreated {
    #[topic]
    pub id: u64,
    pub amount: i128,
    pub token: Address,
    pub due: u64,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct InvoiceCancelled {
    #[topic]
    pub id: u64,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Refunded {
    #[topic]
    pub id: u64,
    pub to: Address,
    pub amount: i128,
    pub token: Address,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Withdrawn {
    #[topic]
    pub token: Address,
    pub to: Address,
    pub amount: i128,
}

#[contract]
pub struct Memoless;

fn owner(env: &Env) -> Address {
    env.storage().instance().extend_ttl(TTL_THRESHOLD, TTL_EXTEND_TO);
    env.storage().instance().get(&DataKey::Owner).unwrap()
}

fn require_owner(env: &Env) {
    owner(env).require_auth();
}

fn load(env: &Env, id: u64) -> Result<Invoice, Error> {
    let key = DataKey::Invoice(id);
    let invoice: Invoice = env.storage().persistent().get(&key).ok_or(Error::InvoiceNotFound)?;
    env.storage().persistent().extend_ttl(&key, TTL_THRESHOLD, TTL_EXTEND_TO);
    Ok(invoice)
}

fn save(env: &Env, id: u64, invoice: &Invoice) {
    let key = DataKey::Invoice(id);
    env.storage().persistent().set(&key, invoice);
    env.storage().persistent().extend_ttl(&key, TTL_THRESHOLD, TTL_EXTEND_TO);
}

fn positive(amount: i128) -> Result<(), Error> {
    if amount <= 0 {
        return Err(Error::InvalidAmount);
    }
    Ok(())
}

#[contractimpl]
impl Memoless {
    pub fn __constructor(env: Env, owner: Address) {
        env.storage().instance().set(&DataKey::Owner, &owner);
        env.storage().instance().extend_ttl(TTL_THRESHOLD, TTL_EXTEND_TO);
    }

    /// Records what invoice `id` expects. Only the owner can create invoices.
    pub fn create_invoice(env: Env, id: u64, amount: i128, token: Address, due: u64) -> Result<(), Error> {
        require_owner(&env);
        positive(amount)?;
        let now = env.ledger().timestamp();
        if due <= now {
            return Err(Error::InvalidDueDate);
        }
        if env.storage().persistent().has(&DataKey::Invoice(id)) {
            return Err(Error::InvoiceExists);
        }
        let invoice = Invoice { amount, token: token.clone(), due, status: Status::Open, created: now };
        save(&env, id, &invoice);
        InvoiceCreated { id, amount, token, due }.publish(&env);
        Ok(())
    }

    /// Marks an invoice as cancelled. Payments to its address still arrive and
    /// the reconciler reports them, so the owner can refund them.
    pub fn cancel_invoice(env: Env, id: u64) -> Result<(), Error> {
        require_owner(&env);
        let mut invoice = load(&env, id)?;
        if invoice.status == Status::Cancelled {
            return Err(Error::InvoiceCancelled);
        }
        invoice.status = Status::Cancelled;
        save(&env, id, &invoice);
        InvoiceCancelled { id }.publish(&env);
        Ok(())
    }

    /// Sends `amount` of the invoice's token back to `to`, for an overpayment
    /// or a payment to a cancelled invoice. The reconciler says how much.
    pub fn refund(env: Env, id: u64, to: Address, amount: i128) -> Result<(), Error> {
        require_owner(&env);
        positive(amount)?;
        let invoice = load(&env, id)?;
        token::TokenClient::new(&env, &invoice.token).transfer(&env.current_contract_address(), &to, &amount);
        Refunded { id, to, amount, token: invoice.token }.publish(&env);
        Ok(())
    }

    /// Moves collected funds out of the contract. Only the owner can withdraw.
    /// Also how a payment with an unknown id or no id is sent back.
    pub fn withdraw(env: Env, token: Address, to: Address, amount: i128) -> Result<(), Error> {
        require_owner(&env);
        positive(amount)?;
        token::TokenClient::new(&env, &token).transfer(&env.current_contract_address(), &to, &amount);
        Withdrawn { token, to, amount }.publish(&env);
        Ok(())
    }

    pub fn invoice(env: Env, id: u64) -> Result<Invoice, Error> {
        load(&env, id)
    }

    pub fn owner(env: Env) -> Address {
        owner(&env)
    }
}

#[cfg(test)]
mod test;
