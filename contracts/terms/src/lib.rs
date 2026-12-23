#![no_std]
//! The terms of an invoice, shared by the factory and the invoice contract.
//!
//! The XDR of `Terms` is hashed to get the invoice's address, so its fields,
//! their names and their types can't change without changing every address.
//! `src/address.ts` builds the same bytes in TypeScript.

use soroban_sdk::{contractclient, contracttype, Address, BytesN, Env};

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Terms {
    /// Total, in the token's smallest unit.
    pub amount: i128,
    /// SHA-256 of the readable invoice: number, names, concept, parts, secret.
    pub details: BytesN<32>,
    /// Due date, unix seconds. Informational: later payments still arrive.
    pub due: u64,
    /// The only account the money can go to.
    pub payee: Address,
    /// Token (SAC or any SEP-41 token) the invoice is billed in.
    pub token: Address,
}

/// What the factory calls on an invoice.
#[contractclient(name = "InvoiceClient")]
pub trait InvoiceInterface {
    fn collect(env: Env, token: Address) -> i128;
}
