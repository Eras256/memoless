extern crate std;

use super::*;
use soroban_sdk::{
    testutils::{Address as _, Ledger, MockAuth, MockAuthInvoke},
    token::{StellarAssetClient, TokenClient},
    Address, Env, IntoVal,
};

const DUE: u64 = 2_000_000;

struct Setup<'a> {
    env: Env,
    owner: Address,
    contract: Address,
    client: MemolessClient<'a>,
    token: Address,
}

fn setup<'a>() -> Setup<'a> {
    let env = Env::default();
    env.ledger().with_mut(|l| l.timestamp = 1_000_000);
    let owner = Address::generate(&env);
    let contract = env.register(Memoless, (&owner,));
    let client = MemolessClient::new(&env, &contract);
    let issuer = Address::generate(&env);
    let token = env.register_stellar_asset_contract_v2(issuer).address();
    Setup { env, owner, contract, client, token }
}

/// Pays the contract directly, the way the token would after a payment to an invoice's W address.
fn fund(s: &Setup, amount: i128) {
    s.env.mock_all_auths();
    StellarAssetClient::new(&s.env, &s.token).mint(&s.contract, &amount);
}

#[test]
fn constructor_sets_owner() {
    let s = setup();
    assert_eq!(s.client.owner(), s.owner);
}

#[test]
fn create_invoice_stores_it_and_needs_the_owner() {
    let s = setup();
    s.env.mock_all_auths();
    s.client.create_invoice(&1001, &250_0000000, &s.token, &DUE);

    let auths = s.env.auths();
    assert_eq!(auths.len(), 1);
    assert_eq!(auths[0].0, s.owner);

    let invoice = s.client.invoice(&1001);
    assert_eq!(invoice.amount, 250_0000000);
    assert_eq!(invoice.token, s.token);
    assert_eq!(invoice.due, DUE);
    assert_eq!(invoice.status, Status::Open);
    assert_eq!(invoice.created, 1_000_000);
}

#[test]
fn create_invoice_rejects_someone_else() {
    let s = setup();
    let stranger = Address::generate(&s.env);
    let result = s
        .client
        .mock_auths(&[MockAuth {
            address: &stranger,
            invoke: &MockAuthInvoke {
                contract: &s.contract,
                fn_name: "create_invoice",
                args: (1001u64, 10i128, s.token.clone(), DUE).into_val(&s.env),
                sub_invokes: &[],
            },
        }])
        .try_create_invoice(&1001, &10, &s.token, &DUE);
    assert!(result.is_err());
}

#[test]
fn create_invoice_rejects_a_repeated_id() {
    let s = setup();
    s.env.mock_all_auths();
    s.client.create_invoice(&1001, &10, &s.token, &DUE);
    let result = s.client.try_create_invoice(&1001, &20, &s.token, &DUE);
    assert_eq!(result, Err(Ok(Error::InvoiceExists)));
}

#[test]
fn create_invoice_rejects_zero_and_negative_amounts() {
    let s = setup();
    s.env.mock_all_auths();
    assert_eq!(s.client.try_create_invoice(&1, &0, &s.token, &DUE), Err(Ok(Error::InvalidAmount)));
    assert_eq!(s.client.try_create_invoice(&2, &-5, &s.token, &DUE), Err(Ok(Error::InvalidAmount)));
}

#[test]
fn create_invoice_rejects_a_due_date_in_the_past() {
    let s = setup();
    s.env.mock_all_auths();
    let result = s.client.try_create_invoice(&1, &10, &s.token, &1_000_000);
    assert_eq!(result, Err(Ok(Error::InvalidDueDate)));
}

#[test]
fn invoice_that_does_not_exist() {
    let s = setup();
    assert_eq!(s.client.try_invoice(&77), Err(Ok(Error::InvoiceNotFound)));
}

#[test]
fn cancel_invoice_marks_it_and_only_once() {
    let s = setup();
    s.env.mock_all_auths();
    s.client.create_invoice(&1001, &10, &s.token, &DUE);
    s.client.cancel_invoice(&1001);
    assert_eq!(s.client.invoice(&1001).status, Status::Cancelled);
    assert_eq!(s.client.try_cancel_invoice(&1001), Err(Ok(Error::InvoiceCancelled)));
    assert_eq!(s.client.try_cancel_invoice(&9), Err(Ok(Error::InvoiceNotFound)));
}

#[test]
fn cancel_invoice_rejects_someone_else() {
    let s = setup();
    s.env.mock_all_auths();
    s.client.create_invoice(&1001, &10, &s.token, &DUE);
    let stranger = Address::generate(&s.env);
    let result = s
        .client
        .mock_auths(&[MockAuth {
            address: &stranger,
            invoke: &MockAuthInvoke {
                contract: &s.contract,
                fn_name: "cancel_invoice",
                args: (1001u64,).into_val(&s.env),
                sub_invokes: &[],
            },
        }])
        .try_cancel_invoice(&1001);
    assert!(result.is_err());
}

#[test]
fn refund_sends_the_invoice_token_back() {
    let s = setup();
    s.env.mock_all_auths();
    s.client.create_invoice(&1001, &100, &s.token, &DUE);
    fund(&s, 130); // the customer paid 30 more than the invoice
    let customer = Address::generate(&s.env);

    s.client.refund(&1001, &customer, &30);

    let token = TokenClient::new(&s.env, &s.token);
    assert_eq!(token.balance(&customer), 30);
    assert_eq!(token.balance(&s.contract), 100);
}

#[test]
fn refund_works_on_a_cancelled_invoice() {
    let s = setup();
    s.env.mock_all_auths();
    s.client.create_invoice(&1001, &100, &s.token, &DUE);
    s.client.cancel_invoice(&1001);
    fund(&s, 100);
    let customer = Address::generate(&s.env);
    s.client.refund(&1001, &customer, &100);
    assert_eq!(TokenClient::new(&s.env, &s.token).balance(&customer), 100);
}

#[test]
fn refund_errors() {
    let s = setup();
    s.env.mock_all_auths();
    let customer = Address::generate(&s.env);
    assert_eq!(s.client.try_refund(&5, &customer, &10), Err(Ok(Error::InvoiceNotFound)));
    s.client.create_invoice(&5, &100, &s.token, &DUE);
    assert_eq!(s.client.try_refund(&5, &customer, &0), Err(Ok(Error::InvalidAmount)));
    // More than the contract holds: the token refuses the transfer.
    assert!(s.client.try_refund(&5, &customer, &10).is_err());
}

#[test]
fn refund_rejects_someone_else() {
    let s = setup();
    s.env.mock_all_auths();
    s.client.create_invoice(&1001, &100, &s.token, &DUE);
    fund(&s, 100);
    let stranger = Address::generate(&s.env);
    let result = s
        .client
        .mock_auths(&[MockAuth {
            address: &stranger,
            invoke: &MockAuthInvoke {
                contract: &s.contract,
                fn_name: "refund",
                args: (1001u64, stranger.clone(), 100i128).into_val(&s.env),
                sub_invokes: &[],
            },
        }])
        .try_refund(&1001, &stranger, &100);
    assert!(result.is_err());
    assert_eq!(TokenClient::new(&s.env, &s.token).balance(&s.contract), 100);
}

#[test]
fn withdraw_moves_funds_out() {
    let s = setup();
    fund(&s, 500);
    let treasury = Address::generate(&s.env);
    s.client.withdraw(&s.token, &treasury, &450);
    let token = TokenClient::new(&s.env, &s.token);
    assert_eq!(token.balance(&treasury), 450);
    assert_eq!(token.balance(&s.contract), 50);
    assert_eq!(s.client.try_withdraw(&s.token, &treasury, &0), Err(Ok(Error::InvalidAmount)));
}

#[test]
fn withdraw_rejects_someone_else() {
    let s = setup();
    fund(&s, 500);
    let stranger = Address::generate(&s.env);
    let result = s
        .client
        .mock_auths(&[MockAuth {
            address: &stranger,
            invoke: &MockAuthInvoke {
                contract: &s.contract,
                fn_name: "withdraw",
                args: (s.token.clone(), stranger.clone(), 500i128).into_val(&s.env),
                sub_invokes: &[],
            },
        }])
        .try_withdraw(&s.token, &stranger, &500);
    assert!(result.is_err());
    assert_eq!(TokenClient::new(&s.env, &s.token).balance(&s.contract), 500);
}
