import {
  Keypair,
  Asset,
  Networks,
  TransactionBuilder,
  Operation as Op,
  rpc,
  Contract,
  Address,
  nativeToScVal as val,
  scValToNative as decode,
  xdr,
} from "@stellar/stellar-sdk";
import fs from "node:fs";
import assert from "node:assert/strict";
import { sample, policy, validate } from "./model.mjs";
const o = process.argv[2] ? JSON.parse(process.argv[2]) : sample();
if ((o.asset ?? "XLM") !== "XLM") throw Error("Disposable replay supports XLM only.");
const { total, paid, refund, held, report: inspection } = validate(o);
const net = Networks.TESTNET,
  server = new rpc.Server("https://soroban-testnet.stellar.org");
const keys = Array.from({ length: 3 }, () => Keypair.random());
const [buyer, seller, judge] = keys;
const proof = {
  network: net,
  accounts: keys.map((k) => k.publicKey()),
  transactions: {},
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function tx(name, key, op, classic = false) {
  const account = await server.getAccount(key.publicKey());
  const raw = new TransactionBuilder(account, {
    networkPassphrase: net,
    fee: "10000",
  })
    .addOperation(op)
    .setTimeout(180)
    .build();
  const ready = classic ? raw : await server.prepareTransaction(raw);
  ready.sign(key);
  const sent = await server.sendTransaction(ready);
  if (sent.status === "ERROR") throw Error(sent.errorResult?.toXDR("base64"));
  for (let i = 0; i < 24; i++) {
    await wait(1600);
    const t = await server.getTransaction(sent.hash);
    if (t.status === "NOT_FOUND") continue;
    assert.equal(t.status, "SUCCESS", name);
    proof.transactions[name] = sent.hash;
    console.log(name, sent.hash);
    return t.returnValue && decode(t.returnValue);
  }
  throw Error("transaction pending " + sent.hash);
}
const addr = (k) => new Address(k.publicKey()).toScVal(),
  num = (n) => val(BigInt(n) * 100000n, { type: "i128" }),
  u = (n) => val(n, { type: "u32" }),
  vec = xdr.ScVal.scvVec.bind(xdr.ScVal);
const wasm = fs.readFileSync("accord.wasm");
for (const k of keys) {
  const response = await fetch(
    "https://friendbot.stellar.org/?addr=" + k.publicKey(),
  );
  if (!response.ok)
    throw Error(response.status + " " + (await response.text()).slice(0, 150));
  console.log("funded", k.publicKey());
}
await wait(4500);
await tx(
  "topup",
  seller,
  Op.payment({
    destination: buyer.publicKey(),
    asset: Asset.native(),
    amount: "100",
  }),
  true,
);
const wasmHash = await tx("upload", buyer, Op.uploadContractWasm({ wasm }));
const id = await tx(
  "deploy",
  buyer,
  Op.createCustomContract({
    address: new Address(buyer.publicKey()),
    wasmHash,
  }),
);
proof.contract = id;
console.log(id);
const c = new Contract(id),
  asset = new Address(Asset.native().contractId(net)).toScVal();
const lines = vec(
  o.rows.map(({ sku, q, p }) =>
    vec([val(sku, { type: "symbol" }), u(q), num(p)]),
  ),
);
const report = vec(inspection.map((row) => vec(row.map(u))));
async function check(label, expected) {
  const o = await tx(label, buyer, c.call("read"));
  assert.deepEqual(
    [o.paid, o.refunded, o.held],
    expected.map((v) => BigInt(v) * 100000n),
  );
  const balances = [o.paid, o.refunded, o.held].map((v) => Number(v / 100000n));
  assert.deepEqual(balances, expected);
  proof[label] = balances;
}
async function reject(label, key, op, reason) {
  const account = await server.getAccount(key.publicKey());
  const raw = new TransactionBuilder(account, {
    networkPassphrase: net,
    fee: "10000",
  })
    .addOperation(op)
    .setTimeout(180)
    .build();
  const sim = await server.simulateTransaction(raw);
  assert.ok(
    rpc.Api.isSimulationError(sim) && sim.error.includes(reason),
    sim.error || "unexpected success",
  );
  console.log("rejected", label);
}
await tx(
  "fund",
  buyer,
  c.call("fund", ...keys.map(addr), asset, lines, vec(policy(o).map(u))),
);
await tx("invoice", seller, c.call("invoice", num(total)));
await tx("inspect", buyer, c.call("inspect", report));
await tx("confirm", seller, c.call("confirm", report));
await check("split", [paid, refund, held]);
if (held) await tx("resolve", judge, c.call("resolve", num(o.award)));
await check("closed", [paid + o.award, refund + held - o.award, 0]);

await reject(
  "duplicate",
  judge,
  c.call("resolve", num(o.award)),
  "Error(WasmVm",
);

proof.order = o;
proof.units = "hundredths of test XLM";
fs.writeFileSync("proof.json", JSON.stringify(proof, null, 2));
