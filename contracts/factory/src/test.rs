use super::*;
use soroban_sdk::{testutils::Address as _, token, Bytes};

// Needs the invoice wasm first: stellar contract build --package memoless-invoice
const INVOICE_WASM: &[u8] = include_bytes!("../../../target/wasm32v1-none/release/memoless_invoice.wasm");

struct Setup {
    env: Env,
    factory: FactoryClient<'static>,
    terms: Terms,
    payer: Address,
}

fn setup() -> Setup {
    let env = Env::default();
    env.mock_all_auths();
    let token = env.register_stellar_asset_contract_v2(Address::generate(&env)).address();
    let payer = Address::generate(&env);
    token::StellarAssetClient::new(&env, &token).mint(&payer, &10_000);
    let wasm = env.deployer().upload_contract_wasm(Bytes::from_slice(&env, INVOICE_WASM));
    let factory = FactoryClient::new(&env, &env.register(Factory, (wasm,)));
    let terms = Terms { amount: 1000, details: BytesN::from_array(&env, &[7; 32]), due: 1, payee: Address::generate(&env), token };
    Setup { env, factory, terms, payer }
}

#[test]
fn changing_any_term_changes_the_address() {
    let s = setup();
    let (t, f) = (&s.terms, &s.factory);
    let a = f.address(t);
    assert_eq!(a, f.address(&t.clone()));
    for changed in [
        Terms { amount: 1001, ..t.clone() },
        Terms { details: BytesN::from_array(&s.env, &[8; 32]), ..t.clone() },
        Terms { due: 2, ..t.clone() },
        Terms { payee: Address::generate(&s.env), ..t.clone() },
        Terms { token: Address::generate(&s.env), ..t.clone() },
    ] {
        assert_ne!(a, f.address(&changed));
    }
}

#[test]
fn paid_before_the_contract_exists_then_collected_by_anyone() {
    let s = setup();
    let a = s.factory.address(&s.terms);
    let t = token::TokenClient::new(&s.env, &s.terms.token);
    assert!(!a.exists());
    t.transfer(&s.payer, &a, &400);
    s.env.set_auths(&[]);
    assert_eq!(s.factory.collect(&s.terms), 400);
    assert!(a.exists());
    assert_eq!((t.balance(&s.terms.payee), t.balance(&a)), (400, 0));
    s.env.mock_all_auths();
    t.transfer(&s.payer, &a, &600);
    s.env.set_auths(&[]);
    assert_eq!(s.factory.collect(&s.terms), 600);
    assert_eq!(t.balance(&s.terms.payee), 1000);
}

#[test]
fn a_thief_with_changed_terms_gets_nothing() {
    let s = setup();
    let thief = Address::generate(&s.env);
    let t = token::TokenClient::new(&s.env, &s.terms.token);
    t.transfer(&s.payer, &s.factory.address(&s.terms), &1000);
    s.env.set_auths(&[]);
    assert_eq!(s.factory.collect(&Terms { payee: thief.clone(), ..s.terms.clone() }), 0);
    assert_eq!(t.balance(&thief), 0);
    assert_eq!(s.factory.collect(&s.terms), 1000);
}

#[test]
fn opening_twice_or_first_by_someone_else_changes_nothing() {
    let s = setup();
    s.env.set_auths(&[]);
    let a = s.factory.open(&s.terms);
    assert_eq!(a, s.factory.open(&s.terms));
    assert_eq!(s.factory.collect(&s.terms), 0);
}

#[test]
fn odd_terms_never_lock_money() {
    let s = setup();
    let odd = Terms { amount: -1, due: 0, ..s.terms.clone() };
    let t = token::TokenClient::new(&s.env, &odd.token);
    t.transfer(&s.payer, &s.factory.address(&odd), &5);
    s.env.set_auths(&[]);
    assert_eq!(s.factory.collect(&odd), 5);
    assert_eq!(t.balance(&odd.payee), 5);
}
