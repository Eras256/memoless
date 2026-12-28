use super::*;
use soroban_sdk::{
    testutils::{Address as _, Ledger as _},
    token, Bytes,
};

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
fn money_nobody_collects_for_a_year_is_still_there() {
    // How many entries the collect brings back from disk, where the network keeps archived data.
    let from_disk_after = |ledgers: u32| {
        let s = setup();
        let t = token::TokenClient::new(&s.env, &s.terms.token);
        t.transfer(&s.payer, &s.factory.address(&s.terms), &1000);
        s.env.set_auths(&[]);
        s.env.ledger().with_mut(|l| l.sequence_number += ledgers);
        assert_eq!(s.factory.collect(&s.terms), 1000);
        let read = s.env.cost_estimate().resources().disk_read_entries;
        assert_eq!(t.balance(&s.terms.payee), 1000);
        read
    };
    let (now, a_year_later) = (from_disk_after(1), from_disk_after(365 * 17_280));
    assert!(a_year_later > now, "nothing was archived: {a_year_later} against {now}");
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

/// The twelve-payment invoice of spec/vectors.json, worked out by this contract
/// with the id and the network it has on testnet. TypeScript and Python give the same.
#[test]
fn gives_the_address_written_in_the_spec() {
    let env = Env::default();
    let network = Bytes::from_slice(&env, b"Test SDF Network ; September 2015");
    env.ledger().set_network_id(env.crypto().sha256(&network).to_array());
    let id = Address::from_str(&env, "CC4LPNCU4H7CFBB7FIQQDAREGI5Y37JE2Z5HRUSAK4OYCRRKQBAS4QAK");
    let wasm = env.deployer().upload_contract_wasm(Bytes::from_slice(&env, INVOICE_WASM));
    env.register_at(&id, Factory, (wasm,));
    let terms = Terms {
        amount: 30_000_000_000,
        details: BytesN::from_array(
            &env,
            &[
                0xa7, 0xf1, 0xda, 0x55, 0x83, 0xf9, 0x8a, 0x24, 0x9c, 0x4a, 0xcf, 0xce, 0x0b, 0x8a, 0xc8, 0xf8, 0x23, 0x31, 0xff, 0x13, 0xde, 0x63, 0x3f, 0xc2, 0x41, 0x02, 0x00, 0xc5, 0xff, 0xb2, 0x32, 0x78,
            ],
        ),
        due: 1_830_211_200,
        payee: Address::from_str(&env, "GBMC7VDTUMYBK7ZJC2V626KWQOGACYACR6QTGSGI24JK7ZAT6IZNH32U"),
        token: Address::from_str(&env, "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA"),
    };
    let expected = Address::from_str(&env, "CCW5DCGT7I6PN6S45LHOY6T27D2OJNVL27WB2GSF4UATWJSZYQCYXZSU");
    assert_eq!(FactoryClient::new(&env, &id).address(&terms), expected);
}

/// 200 invoices with random terms, each paid, and each attacked twice by a thief:
/// with one random term changed, and with the real terms. Repeatable on purpose.
#[test]
fn two_hundred_random_thefts_get_nothing() {
    let s = setup();
    s.env.cost_estimate().budget().reset_unlimited();
    let thief = Address::generate(&s.env);
    let t = token::TokenClient::new(&s.env, &s.terms.token);
    let mut seed: u64 = 20_261_224;
    let mut next = || {
        seed = seed.wrapping_mul(6_364_136_223_846_793_005).wrapping_add(1_442_695_040_888_963_407);
        seed >> 33
    };
    for _ in 0..200 {
        let real = Terms {
            amount: next() as i128,
            details: BytesN::from_array(&s.env, &core::array::from_fn(|_| next() as u8)),
            due: next(),
            payee: Address::generate(&s.env),
            token: s.terms.token.clone(),
        };
        let paid = 1 + (next() % 40) as i128;
        s.env.mock_all_auths();
        t.transfer(&s.payer, &s.factory.address(&real), &paid);
        s.env.set_auths(&[]);

        let mut forged = Terms { payee: thief.clone(), ..real.clone() };
        match next() % 4 {
            0 => forged.amount += 1,
            1 => forged.due += 1,
            2 => forged.details = BytesN::from_array(&s.env, &core::array::from_fn(|_| next() as u8)),
            _ => {}
        }
        assert_eq!(s.factory.collect(&forged), 0);
        assert_eq!(t.balance(&thief), 0);
        assert_eq!(s.factory.collect(&real), paid);
        assert_eq!((t.balance(&real.payee), t.balance(&s.factory.address(&real))), (paid, 0));
    }
}
