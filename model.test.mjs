import test from "node:test";
import assert from "node:assert/strict";
import { sample, today, iso, calc, validate, reconcile } from "./model.mjs";
test("initial split", () => {
  const { paid, refund, held } = validate(sample());
  assert.deepEqual([paid, refund, held], [870000, 70000, 60000]);
});
test("inclusive minimum", () => {
  const o = sample();
  o.rows[2].expires = iso(today() + 90);
  assert.equal(calc(o).paid, 870000);
  o.rows[2].expires = iso(today() + 89);
  assert.equal(calc(o).paid, 690000);
});
test("bad inputs cannot be settled", () => {
  for (const patch of [
    { q: 0 },
    { damage: 951 },
    { received: 1001 },
    { dispute: 51 },
    { q: 1.1 },
    { p: -1 },
    { expires: "2027-02-30" },
    { sku: "Strips" },
  ]) {
    const o = sample();
    Object.assign(o.rows[0], patch);
    assert.throws(() => calc(o));
  }
});
test("award limit and precision", () => {
  for (const award of [-1, 60001, 0.5, NaN])
    assert.throws(() => validate({ ...sample(), award }));
});
test("integer conservation across 1024 distinct lots", () => {
  for (let i = 0; i < 1024; i++) {
    const received = i % 101,
      damage = Math.floor(received / 3),
      dispute = Math.floor(damage / 2);
    const s = calc({
      minimum: 60,
      rows: [
        {
          sku: "lot",
          q: 100,
          p: i + 1,
          received,
          damage,
          dispute,
          expires: iso(today() + (i % 120)),
        },
      ],
    });
    assert.equal(s.total, s.paid + s.refund + s.held);
    assert.ok(s.refund >= 0 && s.paid >= 0 && s.held >= 0);
    assert.equal(s.paid, (i % 120 < 60 ? 0 : received - damage) * (i + 1));
  }
});
test("tier rates and integer half-up per lot", () => {
  for (const [day, expected] of [
    [89, 0],
    [90, 7],
    [119, 7],
    [120, 9],
    [179, 9],
    [180, 10],
  ]) {
    const o = sample();
    o.tiers = [120, 180, 65, 85];
    o.rows = [
      {
        sku: "A",
        q: 1,
        received: 1,
        damage: 0,
        p: 10,
        dispute: 0,
        expires: iso(today() + day),
      },
    ];
    const s = calc(o);
    assert.equal(s.paid, expected);
    assert.equal(s.paid + s.refund, 10);
  }
});
test("invalid payment schedule rejected", () => {
  for (const tiers of [
    [30, 180, 65, 85],
    [120, 100, 65, 85],
    [120, 180, 90, 85],
    [120, 180, 65, 110],
  ])
    assert.throws(() => calc({ ...sample(), tiers }));
});
test("exclude inconsistent or unrefreshed wallet records", () => {
  const r = {
    ...sample(),
    stage: 5,
    mode: "wallet",
    ledger: 123,
    contract: "example",
    balances: [910000, 90000, 0],
  };
  assert.deepEqual(reconcile(r), r.balances);
  for (const patch of [
    { balances: [0, 0, 1000000] },
    { balances: [910001, 89999, 0] },
    { award: -1 },
    { award: 60001 },
    { needsRefresh: true },
    { ledger: undefined },
  ]) {
    assert.throws(() => reconcile({ ...r, ...patch }));
  }
});
test("line rounding agrees with independent integer oracle across all percentage points", () => {
  let n = 0;
  for (let rate = 1; rate <= 100; rate++)
    for (let p = 1; p <= 100; p++)
      for (const quantity of [1, 3, 99]) {
        const order = {
          minimum: 90,
          tiers: [120, 180, rate, 100],
          rows: [
            {
              sku: "A",
              q: quantity,
              p,
              received: quantity,
              damage: 0,
              dispute: 0,
              expires: iso(20095),
            },
          ],
        };
        const s = calc(order, 20000);
        const expected = Number(
          (BigInt(quantity) * BigInt(p) * BigInt(rate) + 50n) / 100n,
        );
        assert.equal(s.paid, expected);
        assert.equal(s.refund, quantity * p - expected);
        n++;
      }
  assert.equal(n, 30000);
});
test("full escalation supersedes the unconfirmed inspection", () => {
  const order = { ...sample(), escalated: true, stage: 5, award: 550000 };
  assert.deepEqual(reconcile(order), [550000, 450000, 0]);
});

import {checkFinal} from "./model.mjs";
const closed = () => ({
  ...sample(), contract:"C-test", accounts:["buyer","supplier","judge"],
  stage:5, mode:"wallet", inspected:today(), ledger:25,
  balances:[910000,90000,0]
});
test("final review accepts a newer matching ledger and independent local notes",()=>{
  checkFinal({...closed(),ref:"local"}, {...closed(),ledger:26});
});
test("final review stops on old ledgers or changed recipients",()=>{
  for(const change of [{ledger:24},{accounts:["buyer","other","judge"]},{stage:4}])
    assert.throws(()=>checkFinal(closed(),{...closed(),...change}));
});
test("same total cannot conceal changed lots or inspection dates",()=>{
  const altered=closed();
  altered.rows[0].sku="Replacement";
  assert.throws(()=>checkFinal(altered,closed()));
  assert.throws(()=>checkFinal({...closed(),inspected:today()-1},closed()));
});
test("all dispute awards conserve order value, including full escalation",()=>{
  for(const escalated of [false,true]) {
    const o={...sample(),mode:"local",stage:5,escalated};
    const s=calc(o), limit=escalated?s.total:s.held;
    for(let award=0;award<=limit;award++){
      o.award=award;
      const [p,r,h]=reconcile(o,s);
      if(p+r!==s.total||p<0||r<0||h!==0||p!==(escalated?0:s.paid)+award)
        assert.fail("unexpected settlement at "+award);
    }
    o.award=limit+1;
    assert.throws(()=>reconcile(o,s));
  }
});
test("equal amounts in different assets cannot pass report verification",()=>{
  assert.throws(()=>checkFinal(closed(),{...closed(),asset:"USDC"}));
});
