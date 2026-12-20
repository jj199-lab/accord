use super::*;
use soroban_sdk::{
    symbol_short,
    testutils::{Address as _, Ledger},
    vec,
};
fn setup(e: &Env) -> (Address, Address, Address, Address, Address) {
    e.mock_all_auths();
    let b = Address::generate(e);
    let s = Address::generate(e);
    let j = Address::generate(e);
    let a = e
        .register_stellar_asset_contract_v2(Address::generate(e))
        .address();
    token::StellarAssetClient::new(e, &a).mint(&b, &10000);
    let id = e.register(Accord, ());
    AccordClient::new(e, &id).fund(
        &b,
        &s,
        &j,
        &a,
        &vec![
            e,
            (symbol_short!("A"), 1000, 5),
            (symbol_short!("B"), 500, 6),
            (symbol_short!("C"), 200, 10),
        ],
        &(90, 90, 90, 100, 100),
    );
    (id, b, s, j, a)
}
#[test]
fn balances_and_replays() {
    let e = Env::default();
    let (id, b, s, _, a) = setup(&e);
    let c = AccordClient::new(&e, &id);
    let t = token::Client::new(&e, &a);
    let report = vec![
        &e,
        (900, 50, 0, 100),
        (400, 100, 100, 100),
        (180, 10, 0, 100),
    ];
    c.invoice(&10000);
    c.inspect(&report);
    assert!(c.try_confirm(&vec![&e, (1, 0, 0, 100)]).is_err());
    c.confirm(&report);
    assert_eq!(
        (t.balance(&s), t.balance(&b), t.balance(&id)),
        (8700, 700, 600)
    );
    assert!(c.try_confirm(&report).is_err());
    assert!(c.try_resolve(&601).is_err());
    assert!(c.try_resolve(&-1).is_err());
    c.resolve(&400);
    assert_eq!(
        (t.balance(&s), t.balance(&b), t.balance(&id)),
        (9100, 900, 0)
    );
    assert!(c.try_resolve(&0).is_err());
}
#[test]
fn invoice_and_inspection_guards() {
    let e = Env::default();
    let (id, ..) = setup(&e);
    let c = AccordClient::new(&e, &id);
    assert!(c.try_invoice(&9999).is_err());
    c.invoice(&10000);
    assert!(c.try_inspect(&vec![&e, (1, 0, 0, 100)]).is_err());
    for bad in [(1001, 0, 0, 100), (999, 2, 0, 100), (999, 1, 2, 100)] {
        assert!(c
            .try_inspect(&vec![&e, bad, (500, 0, 0, 100), (200, 0, 0, 100)])
            .is_err());
    }
    let report = vec![&e, (1000, 0, 0, 100), (500, 0, 0, 100), (200, 0, 0, 100)];
    c.inspect(&report);
    c.confirm(&report);
    assert_eq!(c.read().paid, 10000);
    assert_eq!(c.read().phase, 4);
}
#[test]
fn deadline() {
    let e = Env::default();
    let (id, ..) = setup(&e);
    let c = AccordClient::new(&e, &id);
    assert!(c.try_escalate().is_err());
    e.ledger().set_timestamp(604800);
    c.escalate();
    c.resolve(&0);
    assert_eq!(c.read().refunded, 10000);
}
#[test]
fn missing_authorization() {
    let e = Env::default();
    let (id, ..) = setup(&e);
    let c = AccordClient::new(&e, &id);
    e.mock_auths(&[]);
    assert!(c.try_invoice(&10000).is_err());
    assert_eq!(c.read().phase, 0);
}
#[test]
fn shelf_life_boundary() {
    let e = Env::default();
    let (id, ..) = setup(&e);
    let c = AccordClient::new(&e, &id);
    e.ledger().set_timestamp(86400);
    c.invoice(&10000);
    for expiry in [0, 1, 90] {
        assert!(c
            .try_inspect(&vec![&e, (1, 999, 0, expiry), (0, 0, 0, 0), (0, 0, 0, 0)])
            .is_err());
    }
    let r = vec![&e, (1000, 0, 0, 91), (0, 500, 200, 30), (0, 0, 0, 0)];
    c.inspect(&r);
    c.confirm(&r);
    let o = c.read();
    assert_eq!((o.paid, o.refunded, o.held), (5000, 3800, 1200));
}
#[test]
fn all_missing() {
    let e = Env::default();
    let (id, ..) = setup(&e);
    let c = AccordClient::new(&e, &id);
    c.invoice(&10000);
    let r = vec![&e, (0, 0, 0, 0), (0, 0, 0, 0), (0, 0, 0, 0)];
    c.inspect(&r);
    c.confirm(&r);
    assert_eq!(c.read().refunded, 10000);
}
#[test]
fn tiered_rounding_and_date_lock() {
    let e = Env::default();
    e.mock_all_auths();
    let b = Address::generate(&e);
    let s = Address::generate(&e);
    let j = Address::generate(&e);
    let a = e
        .register_stellar_asset_contract_v2(Address::generate(&e))
        .address();
    token::StellarAssetClient::new(&e, &a).mint(&b, &1000000000);
    let id = e.register(Accord, ());
    let c = AccordClient::new(&e, &id);
    let lines = vec![
        &e,
        (symbol_short!("A"), 1, 1000000),
        (symbol_short!("B"), 1, 1000000),
        (symbol_short!("C"), 1, 1000000),
    ];
    assert!(c
        .try_fund(&b, &s, &j, &a, &lines, &(90, 80, 180, 65, 85))
        .is_err());
    c.fund(&b, &s, &j, &a, &lines, &(90, 120, 180, 65, 85));
    c.invoice(&3000000);
    let r = vec![&e, (1, 0, 0, 90), (1, 0, 0, 120), (1, 0, 0, 180)];
    c.inspect(&r);
    e.ledger().set_timestamp(864000);
    c.confirm(&r);
    assert_eq!(c.read().paid, 2600000);
    assert_eq!(c.read().refunded, 400000);
}
#[test]
fn bilateral_exit() {
    let e = Env::default();
    let (id, ..) = setup(&e);
    let c = AccordClient::new(&e, &id);
    e.ledger().set_timestamp(604801);
    c.escalate();
    e.mock_auths(&[]);
    assert!(c.try_mutual(&7500).is_err());
    e.mock_all_auths();
    c.mutual(&7500);
    assert_eq!(c.read().refunded, 2500);
    assert!(c.try_mutual(&0).is_err());
}
#[test]
fn missing_approvals_preserve_state() {
    let e = Env::default();
    let (id, b, s, _, asset) = setup(&e);
    let c = AccordClient::new(&e, &id);
    let report = vec![
        &e,
        (900, 50, 0, 100),
        (400, 100, 100, 100),
        (180, 10, 0, 100),
    ];
    c.invoice(&10000);
    e.mock_auths(&[]);
    assert!(c.try_inspect(&report).is_err());
    assert_eq!(c.read().phase, 1);
    e.mock_all_auths();
    c.inspect(&report);
    e.mock_auths(&[]);
    assert!(c.try_confirm(&report).is_err());
    assert_eq!(c.read().held, 10000);
    e.mock_all_auths();
    c.confirm(&report);
    e.mock_auths(&[]);
    assert!(c.try_resolve(&600).is_err());
    let t = token::Client::new(&e, &asset);
    assert_eq!(
        (t.balance(&b), t.balance(&s), t.balance(&id)),
        (700, 8700, 600)
    );
}
#[test]
fn deadline_and_resolution_bounds() {
    for award in [0, 10000] {
        let e = Env::default();
        let (id, b, s, _, asset) = setup(&e);
        let c = AccordClient::new(&e, &id);
        e.ledger().set_timestamp(604799);
        assert!(c.try_escalate().is_err());
        e.ledger().set_timestamp(604800);
        c.escalate();
        assert!(c.try_invoice(&10000).is_err());
        c.resolve(&award);
        assert!(c.try_escalate().is_err());
        let t = token::Client::new(&e, &asset);
        assert_eq!(
            (t.balance(&b), t.balance(&s), t.balance(&id)),
            (10000 - award, award, 0)
        );
    }
}
