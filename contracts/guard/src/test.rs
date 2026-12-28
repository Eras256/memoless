extern crate std;

use super::*;
use ed25519_dalek::{Signer, SigningKey};
use soroban_sdk::{
    auth::{ContractContext, ContractExecutable, CreateContractHostFnContext},
    contractclient,
    testutils::{Address as _, Ledger as _},
    vec,
    xdr::{self, Limits, WriteXdr},
    Bytes, IntoVal, InvokeError, Symbol, Val,
};

// The real contracts, the ones that run on testnet. Build them first: stellar contract build
const INVOICE_WASM: &[u8] = include_bytes!("../../../target/wasm32v1-none/release/memoless_invoice.wasm");
const FACTORY_WASM: &[u8] = include_bytes!("../../../target/wasm32v1-none/release/memoless_factory.wasm");
const GUARD_WASM: &[u8] = include_bytes!("../../../target/wasm32v1-none/release/memoless_guard.wasm");

#[contractclient(name = "FactoryClient")]
#[allow(dead_code)]
trait Factory {
    fn address(env: Env, terms: Terms) -> Address;
    fn collect(env: Env, terms: Terms) -> i128;
}

/// An account with 5,000 whose owner approved one business, the studio.
struct Setup {
    env: Env,
    guard: GuardClient<'static>,
    factory: FactoryClient<'static>,
    token: Address,
    owner: Address,
    studio: Address,
    key: SigningKey,
}

fn new_token(env: &Env) -> Address {
    env.register_stellar_asset_contract_v2(Address::generate(env)).address()
}

fn public(env: &Env, key: &SigningKey) -> BytesN<32> {
    BytesN::from_array(env, &key.verifying_key().to_bytes())
}

fn setup() -> Setup {
    let env = Env::default();
    // The owner signs inside the constructor, which the network calls, not us.
    env.mock_all_auths_allowing_non_root_auth();
    env.ledger().set_sequence_number(1_000);
    let token = new_token(&env);
    let wasm = env.deployer().upload_contract_wasm(Bytes::from_slice(&env, INVOICE_WASM));
    let factory = FactoryClient::new(&env, &env.register(FACTORY_WASM, (wasm,)));
    let [owner, studio] = core::array::from_fn(|_| Address::generate(&env));
    let key = SigningKey::from_bytes(&[1; 32]);
    let id = env.register(GUARD_WASM, (owner.clone(), public(&env, &key), factory.address.clone()));
    env.mock_all_auths();
    let guard = GuardClient::new(&env, &id);
    token::StellarAssetClient::new(&env, &token).mint(&guard.address, &5_000);
    guard.approve(&studio);
    Setup { env, guard, factory, token, owner, studio, key }
}

impl Setup {
    /// An invoice for 1,000. `n` makes it another one.
    fn invoice(&self, payee: &Address, n: u8) -> Terms {
        Terms { amount: 1000, details: BytesN::from_array(&self.env, &[n; 32]), due: 1, payee: payee.clone(), token: self.token.clone() }
    }
    fn call(&self, contract: &Address, name: &str, args: Vec<Val>) -> Context {
        Context::Contract(ContractContext { contract: contract.clone(), fn_name: Symbol::new(&self.env, name), args })
    }
    fn transfer(&self, to: &Address, amount: i128) -> Context {
        self.call(&self.token, "transfer", (&self.guard.address, to, amount).into_val(&self.env))
    }
    /// What the account answers when the network asks it about these calls.
    fn ask(&self, key: &SigningKey, terms: &Terms, calls: Vec<Context>) -> Result<(), Result<Error, InvokeError>> {
        let payload = [9; 32];
        let signature = BytesN::from_array(&self.env, &key.sign(&payload).to_bytes());
        let proof = Proof { signature, terms: terms.clone() };
        let payload = BytesN::from_array(&self.env, &payload);
        self.env.try_invoke_contract_check_auth::<Error>(&self.guard.address, &payload, proof.into_val(&self.env), &calls)
    }
    fn pay(&self, terms: &Terms, to: &Address, amount: i128) -> Result<(), Result<Error, InvokeError>> {
        self.ask(&self.key, terms, vec![&self.env, self.transfer(to, amount)])
    }
    fn balance(&self, of: &Address) -> i128 {
        token::TokenClient::new(&self.env, &self.token).balance(of)
    }
}

#[test]
fn approved_once_each_new_invoice_can_be_paid() {
    let s = setup();
    let [first, second] = [1, 2].map(|n| s.invoice(&s.studio, n));
    let [a, b] = [&first, &second].map(|t| s.factory.address(t));
    assert_ne!(a, b);
    assert_eq!(s.pay(&first, &a, 1000), Ok(()));
    assert_eq!(s.pay(&second, &b, 1000), Ok(()));
    assert_eq!((s.guard.paid(&a), s.guard.paid(&b)), (1000, 1000));
}

#[test]
fn an_edited_invoice_is_refused() {
    let s = setup();
    let real = s.invoice(&s.studio, 1);
    let a = s.factory.address(&real);
    // The thief's account on it, and the address that goes with it.
    let forged = Terms { payee: Address::generate(&s.env), ..real.clone() };
    assert_eq!(s.pay(&forged, &s.factory.address(&forged), 1000), Err(Ok(Error::UnknownBusiness)));
    // The real terms, and the money going somewhere else.
    assert_eq!(s.pay(&real, &s.factory.address(&forged), 1000), Err(Ok(Error::NotThisInvoice)));
    assert_eq!(s.pay(&real, &forged.payee, 1000), Err(Ok(Error::NotThisInvoice)));
    assert_eq!(s.pay(&real, &s.studio, 1000), Err(Ok(Error::NotThisInvoice)));
    // The real address with a bigger amount, another date or another token in the terms.
    for changed in [
        Terms { amount: 5000, ..real.clone() },
        Terms { due: 2, ..real.clone() },
        Terms { token: new_token(&s.env), ..real.clone() },
    ] {
        assert_eq!(s.pay(&changed, &a, 1000), Err(Ok(Error::NotThisInvoice)));
    }
    // The real invoice, paid with another token.
    let other = s.call(&new_token(&s.env), "transfer", (&s.guard.address, &a, 1000_i128).into_val(&s.env));
    assert_eq!(s.ask(&s.key, &real, vec![&s.env, other]), Err(Ok(Error::NotThisInvoice)));
    assert_eq!(s.guard.paid(&a), 0);
}

#[test]
fn never_more_than_the_invoice_bills() {
    let s = setup();
    let t = s.invoice(&s.studio, 1);
    let a = s.factory.address(&t);
    assert_eq!(s.pay(&t, &a, 1001), Err(Ok(Error::MoreThanBilled)));
    assert_eq!(s.pay(&t, &a, 400), Ok(()));
    // Two payments in one signature count together.
    let both = vec![&s.env, s.transfer(&a, 400), s.transfer(&a, 201)];
    assert_eq!(s.ask(&s.key, &t, both), Err(Ok(Error::MoreThanBilled)));
    assert_eq!(s.pay(&t, &a, 600), Ok(()));
    // Paid already: the same invoice sent twice isn't paid twice.
    assert_eq!(s.pay(&t, &a, 1), Err(Ok(Error::MoreThanBilled)));
    assert_eq!(s.guard.paid(&a), 1000);
}

#[test]
fn the_key_can_do_nothing_but_pay_invoices() {
    let s = setup();
    let t = s.invoice(&s.studio, 1);
    let a = s.factory.address(&t);
    let (me, other) = (&s.guard.address, Address::generate(&s.env));
    let refused = [
        s.call(&s.token, "approve", (me, &a, 1000_i128, 5000_u32).into_val(&s.env)),
        s.call(&s.token, "burn", (me, 1000_i128).into_val(&s.env)),
        s.call(&s.token, "transfer_from", (me, me, &a, 1000_i128).into_val(&s.env)),
        // Somebody else's money, nothing, and less than nothing.
        s.call(&s.token, "transfer", (&other, &a, 1000_i128).into_val(&s.env)),
        s.transfer(&a, 0),
        s.transfer(&a, -5),
        Context::CreateContractHostFn(CreateContractHostFnContext {
            executable: ContractExecutable::Wasm(BytesN::from_array(&s.env, &[0; 32])),
            salt: BytesN::from_array(&s.env, &[0; 32]),
        }),
    ];
    for call in refused {
        // Alone, and hidden next to a payment that would pass.
        assert_eq!(s.ask(&s.key, &t, vec![&s.env, call.clone()]), Err(Ok(Error::NotAPayment)));
        assert_eq!(s.ask(&s.key, &t, vec![&s.env, s.transfer(&a, 1), call]), Err(Ok(Error::NotAPayment)));
    }
    assert_eq!(s.guard.paid(&a), 0);
}

#[test]
fn another_key_is_refused() {
    let s = setup();
    let t = s.invoice(&s.studio, 1);
    let calls = || vec![&s.env, s.transfer(&s.factory.address(&t), 100)];
    let new = SigningKey::from_bytes(&[2; 32]);
    assert!(s.ask(&new, &t, calls()).is_err());
    s.guard.change_key(&public(&s.env, &new));
    assert_eq!(s.ask(&new, &t, calls()), Ok(()));
    assert!(s.ask(&s.key, &t, calls()).is_err());
}

#[test]
fn only_the_owner_decides() {
    let s = setup();
    let to = Address::generate(&s.env);
    s.guard.withdraw(&s.token, &to, &5_000);
    assert_eq!(s.env.auths()[0].0, s.owner);
    assert_eq!(s.balance(&to), 5_000);
    s.guard.remove(&s.studio);
    assert_eq!(s.env.auths()[0].0, s.owner);
    assert!(!s.guard.is_approved(&s.studio));
    let t = s.invoice(&s.studio, 1);
    assert_eq!(s.pay(&t, &s.factory.address(&t), 1), Err(Ok(Error::UnknownBusiness)));
    // From here nobody signs anything.
    s.env.set_auths(&[]);
    assert!(s.guard.try_approve(&to).is_err());
    assert!(s.guard.try_remove(&s.studio).is_err());
    assert!(s.guard.try_change_key(&public(&s.env, &s.key)).is_err());
    assert!(s.guard.try_withdraw(&s.token, &to, &0).is_err());
    assert!(!s.guard.is_approved(&to));
    // Nor makes an account in the owner's name.
    let make = || s.env.register(GUARD_WASM, (s.owner.clone(), public(&s.env, &s.key), s.factory.address.clone()));
    assert!(std::panic::catch_unwind(std::panic::AssertUnwindSafe(make)).is_err());
}

/// The whole way, with a real signature: the token asks the network, the network asks the
/// account, and the business collects.
#[test]
fn a_signed_payment_reaches_the_business() {
    let s = setup();
    let send = |terms: &Terms, to: &Address, nonce: i64| {
        let args: Vec<Val> = (&s.guard.address, to, 1000_i128).into_val(&s.env);
        let args: std::vec::Vec<xdr::ScVal> = args.iter().map(|v| xdr::ScVal::try_from_val(&s.env, &v).unwrap()).collect();
        let root_invocation = xdr::SorobanAuthorizedInvocation {
            function: xdr::SorobanAuthorizedFunction::ContractFn(xdr::InvokeContractArgs {
                contract_address: (&s.token).into(),
                function_name: "transfer".try_into().unwrap(),
                args: args.try_into().unwrap(),
            }),
            sub_invocations: xdr::VecM::default(),
        };
        let signature_expiration_ledger = 1_100;
        let asked = xdr::HashIdPreimage::SorobanAuthorization(xdr::HashIdPreimageSorobanAuthorization {
            network_id: xdr::Hash(s.env.ledger().network_id().to_array()),
            nonce,
            signature_expiration_ledger,
            invocation: root_invocation.clone(),
        });
        let asked = Bytes::from_slice(&s.env, &asked.to_xdr(Limits::none()).unwrap());
        let signature = s.key.sign(&s.env.crypto().sha256(&asked).to_array()).to_bytes();
        let proof: Val = Proof { signature: BytesN::from_array(&s.env, &signature), terms: terms.clone() }.into_val(&s.env);
        s.env.set_auths(&[xdr::SorobanAuthorizationEntry {
            credentials: xdr::SorobanCredentials::Address(xdr::SorobanAddressCredentials {
                address: (&s.guard.address).into(),
                nonce,
                signature_expiration_ledger,
                signature: xdr::ScVal::try_from_val(&s.env, &proof).unwrap(),
            }),
            root_invocation,
        }]);
        token::TokenClient::new(&s.env, &s.token).try_transfer(&s.guard.address, to, &1000).is_ok()
    };
    let real = s.invoice(&s.studio, 1);
    let forged = Terms { payee: Address::generate(&s.env), ..real.clone() };
    assert!(!send(&forged, &s.factory.address(&forged), 1));
    assert_eq!(s.balance(&s.guard.address), 5_000);
    assert!(send(&real, &s.factory.address(&real), 2));
    assert!(!send(&real, &s.factory.address(&real), 3));
    s.env.set_auths(&[]);
    assert_eq!(s.factory.collect(&real), 1000);
    assert_eq!((s.balance(&s.studio), s.balance(&s.guard.address)), (1000, 4_000));
}
