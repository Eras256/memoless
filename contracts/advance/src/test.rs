extern crate std;

use super::*;
use soroban_sdk::{
    testutils::{storage::Instance as _, Address as _, Ledger as _, MockAuth, MockAuthInvoke},
    Bytes, ContractExecutable, IntoVal,
};

// The real contracts, the ones that run on testnet. Build them first: stellar contract build
const INVOICE_WASM: &[u8] = include_bytes!("../../../target/wasm32v1-none/release/memoless_invoice.wasm");
const FACTORY_WASM: &[u8] = include_bytes!("../../../target/wasm32v1-none/release/memoless_factory.wasm");
const ADVANCE_WASM: &[u8] = include_bytes!("../../../target/wasm32v1-none/release/memoless_advance.wasm");
const NOW: u64 = 1_800_000_000;
const DUE: u64 = NOW + 30 * 86_400;

/// 1,000 to pay, 900 now, 950 first. The funder starts with 5,000.
struct Setup {
    env: Env,
    advance: AdvanceClient<'static>,
    factory: Address,
    token: Address,
    business: Address,
    funder: Address,
    customer: Address,
}

type Args = (Address, Address, i128, i128, Address, i128, BytesN<32>, u64, Address);

impl Setup {
    fn args(&self, price: i128, funder_gets: i128, funder: &Address, due: u64) -> Args {
        (self.business.clone(), funder.clone(), price, funder_gets, self.factory.clone(), 1000, BytesN::from_array(&self.env, &[7; 32]), due, self.token.clone())
    }
    fn token(&self) -> token::TokenClient<'static> {
        token::TokenClient::new(&self.env, &self.token)
    }
    /// The customer pays the invoice's address, like any other invoice.
    fn pay(&self, amount: i128) {
        self.token().transfer(&self.customer, &self.advance.deal().invoice, &amount);
    }
    /// From here nobody signs anything.
    fn no_signatures(&self) {
        self.env.set_auths(&[]);
    }
    /// (business, funder), counted from what each one started with.
    fn got(&self) -> (i128, i128) {
        (self.token().balance(&self.business), self.token().balance(&self.funder) - 5_000)
    }
    fn here(&self) -> i128 {
        self.token().balance(&self.advance.address)
    }
}

fn new_token(env: &Env) -> Address {
    env.register_stellar_asset_contract_v2(Address::generate(env)).address()
}

fn setup() -> Setup {
    let env = Env::default();
    env.mock_all_auths();
    env.ledger().set_timestamp(NOW);
    let token = new_token(&env);
    let wasm = env.deployer().upload_contract_wasm(Bytes::from_slice(&env, INVOICE_WASM));
    let factory = env.register(FACTORY_WASM, (wasm,));
    let [business, funder, customer] = core::array::from_fn(|_| Address::generate(&env));
    let mint = token::StellarAssetClient::new(&env, &token);
    mint.mint(&funder, &5_000);
    mint.mint(&customer, &5_000);
    let mut s = Setup { advance: AdvanceClient::new(&env, &factory), env, factory, token, business, funder, customer };
    s.advance = AdvanceClient::new(&s.env, &s.env.register(Advance, s.args(900, 950, &s.funder, DUE)));
    s
}

#[test]
fn paid_early_then_the_funder_gets_their_part_first() {
    let s = setup();
    s.advance.fund();
    // The money went straight to the business: this contract never had it.
    assert_eq!((s.got(), s.here()), ((900, -900), 0));
    s.pay(1000);
    s.no_signatures();
    assert_eq!(s.advance.settle(), (950, 50));
    assert_eq!((s.got(), s.here()), ((950, 50), 0));
    assert_eq!(s.advance.state(), (State::Funded, 950));
}

#[test]
fn the_factory_gives_the_same_address() {
    #[contractclient(name = "RealFactory")]
    #[allow(dead_code)]
    trait F {
        fn address(env: Env, terms: Terms) -> Address;
    }
    let s = setup();
    let d = s.advance.deal();
    assert_eq!(d.terms.payee, s.advance.address);
    assert_eq!(RealFactory::new(&s.env, &s.factory).address(&d.terms), d.invoice);
}

#[test]
fn two_payments_fill_the_funder_first() {
    let s = setup();
    s.advance.fund();
    s.pay(600);
    assert_eq!(s.advance.settle(), (600, 0));
    s.pay(400);
    assert_eq!(s.advance.settle(), (350, 50));
    assert_eq!(s.got(), (950, 50));
}

#[test]
fn paid_too_much_the_extra_is_the_business_s() {
    let s = setup();
    s.advance.fund();
    s.pay(1500);
    assert_eq!(s.advance.settle(), (950, 550));
}

#[test]
fn paid_too_little_the_funder_loses_first() {
    let s = setup();
    s.advance.fund();
    s.pay(300);
    assert_eq!(s.advance.settle(), (300, 0));
    assert_eq!(s.got(), (900, -600));
}

#[test]
fn nobody_paid_early_the_business_gets_it_all() {
    let s = setup();
    s.pay(1000);
    assert_eq!(s.advance.settle(), (0, 1000));
    assert_eq!(s.got(), (1000, 0));
}

#[test]
fn cancelled_then_nobody_can_pay_early() {
    let s = setup();
    s.advance.cancel();
    assert_eq!(s.advance.try_fund(), Err(Ok(Error::Cancelled)));
    assert_eq!(s.advance.try_cancel(), Err(Ok(Error::Cancelled)));
    s.pay(1000);
    assert_eq!(s.advance.settle(), (0, 1000));
}

#[test]
fn once_paid_early_it_cant_be_cancelled_or_paid_again() {
    let s = setup();
    s.advance.fund();
    assert_eq!(s.advance.try_cancel(), Err(Ok(Error::AlreadyFunded)));
    assert_eq!(s.advance.try_fund(), Err(Ok(Error::AlreadyFunded)));
    assert_eq!(s.got(), (900, -900));
}

/// Otherwise the funder could wait for the customer and take the difference with no risk.
#[test]
fn too_late_once_the_customer_paid() {
    for collected in [false, true] {
        for amount in [1, 1000] {
            let s = setup();
            s.pay(amount);
            if collected {
                s.advance.settle();
            }
            assert_eq!(s.advance.try_fund(), Err(Ok(Error::InvoicePaid)));
        }
    }
}

#[test]
fn too_late_after_the_due_date() {
    let s = setup();
    s.env.ledger().set_timestamp(DUE + 1);
    assert_eq!(s.advance.try_fund(), Err(Ok(Error::PastDue)));
    s.env.ledger().set_timestamp(DUE);
    s.advance.fund();
}

/// A stranger can send a little money straight to this contract. It must not stop the deal.
#[test]
fn a_tiny_payment_straight_to_this_contract_blocks_nothing() {
    let s = setup();
    s.token().transfer(&s.customer, &s.advance.address, &1);
    assert_eq!(s.advance.settle(), (0, 1));
    s.advance.fund();
    s.pay(1000);
    assert_eq!(s.advance.settle(), (950, 50));
}

#[test]
fn only_the_funder_pays_early_and_only_the_business_cancels() {
    let s = setup();
    let sign = |who: &Address, name: &'static str| {
        s.env.mock_auths(&[MockAuth { address: who, invoke: &MockAuthInvoke { contract: &s.advance.address, fn_name: name, args: ().into_val(&s.env), sub_invokes: &[] } }]);
    };
    sign(&s.customer, "fund");
    assert!(s.advance.try_fund().is_err());
    sign(&s.business, "fund");
    assert!(s.advance.try_fund().is_err());
    sign(&s.funder, "cancel");
    assert!(s.advance.try_cancel().is_err());
    assert_eq!(s.advance.state(), (State::Open, 0));
    sign(&s.business, "cancel");
    s.advance.cancel();
}

#[test]
fn another_token_goes_whole_to_the_business() {
    let s = setup();
    s.advance.fund();
    let other = new_token(&s.env);
    let t = token::TokenClient::new(&s.env, &other);
    token::StellarAssetClient::new(&s.env, &other).mint(&s.customer, &70);
    t.transfer(&s.customer, &s.advance.deal().invoice, &40);
    t.transfer(&s.customer, &s.advance.address, &30);
    s.no_signatures();
    assert_eq!(s.advance.other_token(&other), 70);
    assert_eq!((t.balance(&s.business), t.balance(&s.funder)), (70, 0));
    assert_eq!(s.advance.state(), (State::Funded, 0));
}

/// With this door open, anyone could send the funder's part to the business.
#[test]
fn the_other_token_door_refuses_the_billed_token() {
    let s = setup();
    s.advance.fund();
    s.pay(1000);
    s.no_signatures();
    assert_eq!(s.advance.try_other_token(&s.token), Err(Ok(Error::BilledToken)));
    assert_eq!(s.advance.settle(), (950, 50));
}

/// Anyone can collect the invoice first. The money waits here, and `settle` still shares it.
#[test]
fn collected_by_someone_else_before_settling() {
    let s = setup();
    s.advance.fund();
    s.pay(1000);
    s.no_signatures();
    let d = s.advance.deal();
    assert_eq!(FactoryClient::new(&s.env, &d.factory).collect(&d.terms), 1000);
    assert_eq!(s.here(), 1000);
    assert_eq!(s.advance.settle(), (950, 50));
}

#[test]
fn settling_again_moves_nothing() {
    let s = setup();
    s.advance.fund();
    assert_eq!(s.advance.settle(), (0, 0));
    s.pay(1000);
    assert_eq!(s.advance.settle(), (950, 50));
    assert_eq!(s.advance.settle(), (0, 0));
    assert_eq!(s.got(), (950, 50));
}

/// A token that refuses to pay some accounts, like a trustline that was removed.
#[contract]
struct Picky;

#[contractimpl]
impl Picky {
    pub fn set(env: Env, who: Address, amount: i128) {
        env.storage().instance().set(&who, &amount);
    }
    pub fn block(env: Env, who: Address, on: bool) {
        env.storage().instance().set(&(who, 0u32), &on);
    }
    pub fn balance(env: Env, id: Address) -> i128 {
        env.storage().instance().get(&id).unwrap_or(0)
    }
    pub fn transfer(env: Env, from: Address, to: Address, amount: i128) {
        from.require_auth();
        assert!(!env.storage().instance().get(&(to.clone(), 0u32)).unwrap_or(false));
        let (a, b) = (Self::balance(env.clone(), from.clone()) - amount, Self::balance(env.clone(), to.clone()) + amount);
        assert!(a >= 0);
        env.storage().instance().set(&from, &a);
        env.storage().instance().set(&to, &b);
    }
}

#[test]
fn one_account_that_cant_receive_doesnt_stop_the_other() {
    for blocked_funder in [true, false] {
        let mut s = setup();
        s.token = s.env.register(Picky, ());
        let picky = PickyClient::new(&s.env, &s.token);
        picky.set(&s.funder, &5_000);
        picky.set(&s.customer, &5_000);
        s.advance = AdvanceClient::new(&s.env, &s.env.register(Advance, s.args(900, 950, &s.funder, DUE)));
        s.advance.fund();
        s.pay(1000);
        let blocked = if blocked_funder { s.funder.clone() } else { s.business.clone() };
        picky.block(&blocked, &true);
        let (first, second) = if blocked_funder { ((0, 50), (950, 0)) } else { ((950, 0), (0, 50)) };
        assert_eq!(s.advance.settle(), first);
        // Trying again while it is still blocked gives nobody more than their part.
        assert_eq!(s.advance.settle(), (0, 0));
        picky.block(&blocked, &false);
        assert_eq!(s.advance.settle(), second);
        assert_eq!((s.got(), s.here()), ((950, 50), 0));
    }
}

/// A factory that lies. The contract can't know, so the pages compare `deal().factory`
/// with ours. What this shows: the invoice of a false factory isn't the real one.
#[contract]
struct FalseFactory;

#[contractimpl]
impl FalseFactory {
    pub fn collect(_env: Env, _terms: Terms) -> i128 {
        1_000_000
    }
}

#[test]
fn a_false_factory_gives_another_invoice_and_no_money() {
    let mut s = setup();
    let real = s.advance.deal();
    s.factory = s.env.register(FalseFactory, ());
    let id = s.advance.address.clone();
    let args = s.args(900, 950, &s.funder, DUE);
    s.env.register_at(&id, Advance, args);
    let fake = s.advance.deal();
    assert_eq!(fake.terms, real.terms);
    assert_ne!(fake.invoice, real.invoice);
    assert_eq!(fake.factory, s.factory);
    // It says it collected a million. Only what is really here gets shared.
    assert_eq!(s.advance.settle(), (0, 0));
}

/// Makes contracts from its own address, so the only signature missing is the business's.
/// (`env.register` signs for everybody in the constructor.)
#[contract]
struct Maker;

#[contractimpl]
impl Maker {
    pub fn make(env: Env, wasm: BytesN<32>, args: soroban_sdk::Vec<soroban_sdk::Val>) -> Address {
        env.deployer().with_current_contract(BytesN::from_array(&env, &[1; 32])).deploy_contract(ContractExecutable::Wasm(wasm), args)
    }
}

#[test]
fn nobody_can_make_one_in_the_name_of_the_business() {
    let s = setup();
    let wasm = s.env.deployer().upload_contract_wasm(Bytes::from_slice(&s.env, ADVANCE_WASM));
    let maker = MakerClient::new(&s.env, &s.env.register(Maker, ()));
    let args: soroban_sdk::Vec<soroban_sdk::Val> = s.args(900, 950, &s.funder, DUE).into_val(&s.env);
    s.no_signatures();
    assert!(maker.try_make(&wasm, &args).is_err());
    s.env.mock_all_auths_allowing_non_root_auth();
    let made = maker.make(&wasm, &args);
    assert!(s.env.auths().iter().any(|(who, _)| *who == s.business));
    assert_eq!(AdvanceClient::new(&s.env, &made).deal().business, s.business);
}

#[test]
fn odd_deals_are_refused() {
    let s = setup();
    let refused = |price, gets, funder: &Address, due| {
        let args = s.args(price, gets, funder, due);
        std::panic::catch_unwind(std::panic::AssertUnwindSafe(|| s.env.register(Advance, args))).is_err()
    };
    assert!(refused(0, 950, &s.funder, DUE));
    assert!(refused(-5, 950, &s.funder, DUE));
    assert!(refused(951, 950, &s.funder, DUE));
    assert!(refused(900, 1001, &s.funder, DUE));
    assert!(refused(900, 950, &s.business, DUE));
    assert!(refused(900, 950, &s.funder, NOW));
    assert!(refused(900, 950, &s.funder, 0));
    assert!(!refused(1000, 1000, &s.funder, DUE));
}

#[test]
fn it_stays_alive_past_the_due_date() {
    let s = setup();
    let ttl = s.env.as_contract(&s.advance.address, || s.env.storage().instance().get_ttl());
    assert!(u64::from(ttl) * 5 > DUE - NOW + 20 * 86_400, "{ttl}");
}
