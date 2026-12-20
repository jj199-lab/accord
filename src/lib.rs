#![no_std]
use soroban_sdk::{contract, contractimpl, contracttype, token, Address, Env, Symbol, Vec};

#[contracttype]
#[derive(Clone)]
pub struct Order {
    pub buyer: Address,
    pub seller: Address,
    pub judge: Address,
    pub asset: Address,
    // Each tuple contains SKU, ordered units, price in token base units.
    pub lines: Vec<(Symbol, u32, i128)>,
    pub policy: (u32, u32, u32, u32, u32),
    pub inspected: u32,
    pub escalated: bool,
    pub deadline: u64,
    pub total: i128,
    pub paid: i128,
    pub refunded: i128,
    pub held: i128,
    pub phase: u32,
    pub report: Vec<(u32, u32, u32, u32)>,
}
#[contract]
pub struct Accord;
fn save(e: &Env, o: &Order) {
    assert_eq!(o.total, o.paid + o.refunded + o.held);
    e.storage().instance().set(&0u32, o);
    e.storage().instance().extend_ttl(200000, 500000);
}
fn pay(e: &Env, o: &mut Order, p: i128, r: i128) {
    assert!(p >= 0 && r >= 0 && p + r <= o.held);
    o.paid += p;
    o.refunded += r;
    o.held -= p + r;
    o.phase = if o.held == 0 { 4 } else { 3 };
    save(e, o);
    let t = token::Client::new(e, &o.asset);
    let a = e.current_contract_address();
    if p > 0 {
        t.transfer(&a, &o.seller, &p);
    }
    if r > 0 {
        t.transfer(&a, &o.buyer, &r);
    }
}
#[contractimpl]
impl Accord {
    pub fn read(e: Env) -> Order {
        e.storage().instance().get(&0u32).unwrap()
    }
    pub fn fund(
        e: Env,
        buyer: Address,
        seller: Address,
        judge: Address,
        asset: Address,
        lines: Vec<(Symbol, u32, i128)>,
        policy: (u32, u32, u32, u32, u32),
    ) {
        assert!(!e.storage().instance().has(&0u32));
        buyer.require_auth();
        assert!(buyer != seller && seller != judge && buyer != judge);
        assert!(lines.len() > 0 && lines.len() <= 24);
        let (minimum, mid, full, low_rate, mid_rate) = policy;
        assert!(
            minimum <= mid
                && mid <= full
                && full <= 7300
                && low_rate > 0
                && low_rate <= mid_rate
                && mid_rate <= 100
        );
        let mut total = 0i128;
        let mut seen = Vec::new(&e);
        for (sku, q, u) in lines.iter() {
            assert!(q > 0 && u > 0 && !seen.contains(&sku));
            if low_rate < 100 {
                assert!(u % 100000 == 0);
            }
            seen.push_back(sku);
            total += i128::from(q) * u;
        }
        let o = Order {
            buyer,
            seller,
            judge,
            asset,
            lines,
            policy,
            inspected: 0,
            escalated: false,
            deadline: e.ledger().timestamp() + 604800,
            total,
            paid: 0,
            refunded: 0,
            held: total,
            phase: 0,
            report: Vec::new(&e),
        };
        save(&e, &o);
        token::Client::new(&e, &o.asset).transfer(&o.buyer, &e.current_contract_address(), &total);
    }
    pub fn invoice(e: Env, amount: i128) {
        let mut o = Self::read(e.clone());
        o.seller.require_auth();
        assert!(o.phase == 0 && amount == o.total);
        o.phase = 1;
        save(&e, &o);
    }
    // Report per line: accepted, rejected, disputed subset of rejected, expiry day since Unix epoch. Remainder missing.
    pub fn inspect(e: Env, report: Vec<(u32, u32, u32, u32)>) {
        let mut o = Self::read(e.clone());
        o.buyer.require_auth();
        assert!(o.phase == 1 && report.len() == o.lines.len());
        for (i, (a, r, d, expiry)) in report.iter().enumerate() {
            let (_, q, _) = o.lines.get(i as u32).unwrap();
            assert!(
                a == 0
                    || u64::from(expiry) >= e.ledger().timestamp() / 86400 + u64::from(o.policy.0)
            );
            assert!(a <= q && r <= q - a && d <= r);
        }
        o.inspected = (e.ledger().timestamp() / 86400) as u32;
        o.report = report;
        o.phase = 2;
        save(&e, &o);
    }
    pub fn confirm(e: Env, report: Vec<(u32, u32, u32, u32)>) {
        let mut o = Self::read(e.clone());
        o.seller.require_auth();
        assert!(o.phase == 2 && o.report == report);
        let (mut p, mut refund) = (0, 0);
        for (i, (a, _, d, expiry)) in report.iter().enumerate() {
            let (_, q, u) = o.lines.get(i as u32).unwrap();
            let days = expiry.saturating_sub(o.inspected);
            let (_, mid, full, low, high) = o.policy;
            let rate = if days >= full {
                100
            } else if days >= mid {
                high
            } else {
                low
            };
            let face = i128::from(a) * u;
            let net = if rate == 100 {
                face
            } else {
                ((face / 100000 * i128::from(rate) + 50) / 100) * 100000
            };
            p += net;
            refund += face - net;
            refund += i128::from(q - a - d) * u;
        }
        pay(&e, &mut o, p, refund);
    }
    pub fn resolve(e: Env, seller_share: i128) {
        let mut o = Self::read(e.clone());
        o.judge.require_auth();
        assert!(o.phase == 3 && seller_share >= 0 && seller_share <= o.held);
        let refund = o.held - seller_share;
        pay(&e, &mut o, seller_share, refund);
    }
    pub fn mutual(e: Env, seller_share: i128) {
        let mut o = Self::read(e.clone());
        assert!(o.phase == 3 && seller_share >= 0 && seller_share <= o.held);
        o.buyer.require_auth();
        o.seller.require_auth();
        let r = o.held - seller_share;
        pay(&e, &mut o, seller_share, r);
    }
    pub fn escalate(e: Env) {
        let mut o = Self::read(e.clone());
        assert!(o.phase < 3 && e.ledger().timestamp() >= o.deadline);
        o.escalated = true;
        o.phase = 3;
        save(&e, &o);
    }
}
#[cfg(test)]
mod tests;
