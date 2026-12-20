import fs from "node:fs";
import { rpc, scValToNative } from "@stellar/stellar-sdk";
import assert from "node:assert/strict";
const proof = JSON.parse(fs.readFileSync(process.argv[2] || "evidence.json"));
const server = new rpc.Server("https://soroban-testnet.stellar.org");
for (const key of ["split", "closed"]) {
  const tx = await server.getTransaction(proof.transactions[key]);
  assert.equal(tx.status, "SUCCESS");
  const order = scValToNative(tx.returnValue);
  assert.deepEqual(
    [order.paid, order.refunded, order.held].map((x) => Number(x) / 1e5),
    proof[key],
  );
  assert.deepEqual([order.buyer, order.seller, order.judge], proof.accounts);
  console.log(key, proof[key]);
}
const { recover } = await import("./recover.mjs");
const live = await recover(proof.contract);
assert.equal(live.stage, 5);
assert.deepEqual(live.accounts, proof.accounts);
assert.deepEqual(live.balances, proof.closed);
const { policy, calc } = await import("./model.mjs");
assert.deepEqual(policy(live), policy(proof.order));
const terms = (o) => o.rows.map(({ sku, q, p }) => [sku, q, p]);
assert.deepEqual(terms(live), terms(proof.order));
const expected = calc(proof.order, live.inspected);
assert.deepEqual(calc(live, live.inspected).report, expected.report);
assert.deepEqual([expected.paid, expected.refund, expected.held], proof.split);
assert.equal(live.award, proof.order.award);
console.log(
  "Live contract, parties, lot terms, inspection and final split match at ledger",
  live.ledger,
);
