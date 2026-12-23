use super::*;
use soroban_sdk::{testutils::Address as _, token::StellarAssetClient, BytesN};

struct Setup {
    env: Env,
    terms: Terms,
    other: Address,
    payer: Address,
}

fn setup() -> Setup {
    let env = Env::default();
    env.mock_all_auths();
    let asset = |env: &Env| env.register_stellar_asset_contract_v2(Address::generate(env)).address();
    let (token, other) = (asset(&env), asset(&env));
    let payer = Address::generate(&env);
    for t in [&token, &other] {
        StellarAssetClient::new(&env, t).mint(&payer, &10_000);
    }
    let terms = Terms { amount: 1000, details: BytesN::from_array(&env, &[7; 32]), due: 1, payee: Address::generate(&env), token };
    Setup { env, terms, other, payer }
}

fn balance(env: &Env, token: &Address, who: &Address) -> i128 {
    token::TokenClient::new(env, token).balance(who)
}

#[test]
fn collect_needs_no_signature_and_pays_only_the_payee() {
    let s = setup();
    let id = s.env.register(Invoice, (s.terms.clone(),));
    token::TokenClient::new(&s.env, &s.terms.token).transfer(&s.payer, &id, &1000);
    s.env.set_auths(&[]);
    assert_eq!(InvoiceClient::new(&s.env, &id).collect(&s.terms.token), 1000);
    assert_eq!(balance(&s.env, &s.terms.token, &s.terms.payee), 1000);
    assert_eq!(balance(&s.env, &s.terms.token, &id), 0);
}

#[test]
fn received_adds_up_across_collections() {
    let s = setup();
    let id = s.env.register(Invoice, (s.terms.clone(),));
    let (c, t) = (InvoiceClient::new(&s.env, &id), token::TokenClient::new(&s.env, &s.terms.token));
    assert_eq!(c.received(), 0);
    t.transfer(&s.payer, &id, &300);
    assert_eq!(c.received(), 300);
    c.collect(&s.terms.token);
    assert_eq!(c.received(), 300);
    t.transfer(&s.payer, &id, &900);
    assert_eq!(c.received(), 1200);
    c.collect(&s.terms.token);
    assert_eq!((c.received(), balance(&s.env, &s.terms.token, &s.terms.payee)), (1200, 1200));
}

#[test]
fn another_token_is_not_stuck_and_does_not_count() {
    let s = setup();
    let id = s.env.register(Invoice, (s.terms.clone(),));
    let c = InvoiceClient::new(&s.env, &id);
    token::TokenClient::new(&s.env, &s.other).transfer(&s.payer, &id, &50);
    assert_eq!(c.collect(&s.other), 50);
    assert_eq!((balance(&s.env, &s.other, &s.terms.payee), c.received()), (50, 0));
}

#[test]
fn collecting_nothing_does_nothing() {
    let s = setup();
    let id = s.env.register(Invoice, (s.terms.clone(),));
    let c = InvoiceClient::new(&s.env, &id);
    assert_eq!(c.collect(&s.terms.token), 0);
    assert_eq!(c.terms(), s.terms);
}

// A token that lies about its balance and never moves anything.
#[contract]
struct BadToken;

#[contractimpl]
impl BadToken {
    pub fn balance(_env: Env, _id: Address) -> i128 {
        i128::MAX
    }
    pub fn transfer(_env: Env, _from: Address, _to: Address, _amount: i128) {
        panic!()
    }
}

#[test]
fn a_bad_billed_token_does_not_lock_the_others() {
    let s = setup();
    let bad = s.env.register(BadToken, ());
    let id = s.env.register(Invoice, (Terms { token: bad.clone(), ..s.terms.clone() },));
    let c = InvoiceClient::new(&s.env, &id);
    token::TokenClient::new(&s.env, &s.other).transfer(&s.payer, &id, &50);
    s.env.set_auths(&[]);
    assert!(c.try_collect(&bad).is_err());
    assert_eq!(c.collect(&s.other), 50);
    assert_eq!(balance(&s.env, &s.other, &s.terms.payee), 50);
}

#[test]
fn a_payee_that_cannot_receive_yet_leaves_the_money_waiting() {
    let s = setup();
    // An account with no trustline for the token.
    let payee = Address::from_str(&s.env, "GDW63O6232VJBXRM26IPRZVAXXGU55XYKGZWM2UQ6YITPW6KNEBQ7V37");
    let id = s.env.register(Invoice, (Terms { payee, ..s.terms.clone() },));
    let c = InvoiceClient::new(&s.env, &id);
    token::TokenClient::new(&s.env, &s.terms.token).transfer(&s.payer, &id, &1000);
    assert!(c.try_collect(&s.terms.token).is_err());
    assert_eq!((balance(&s.env, &s.terms.token, &id), c.received()), (1000, 1000));
}
