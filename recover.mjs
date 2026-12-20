import {
  Contract,
  Asset,
  Networks,
  rpc,
  scValToNative,
} from "@stellar/stellar-sdk";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { today, iso, calc } from "./model.mjs";
const server = new rpc.Server("https://soroban-testnet.stellar.org");
const digest = createHash("sha256")
  .update(readFileSync("accord.wasm"))
  .digest("hex");
function cents(x) {
  if (x % 100000n !== 0n || x < 0n || x > 100000000000n)
    throw Error("Unsupported amount or precision");
  return Number(x / 100000n);
}
export async function recover(id) {
  if (!/^C[A-Z2-7]{55}$/.test(id)) throw Error("Enter a valid contract ID.");
  const c = new Contract(id);
  const { entries, latestLedger } = await server.getLedgerEntries(
    c.getFootprint(),
  );
  const inst = entries[0]?.val.contractData.val.instance;
  if (
    !inst ||
    Buffer.from(inst.executable.wasmHash.value).toString("hex") !== digest
  )
    throw Error("Expected a deployed ACCORD 0.3 contract on Stellar testnet.");
  const entry = inst.storage?.find((pair) => scValToNative(pair.key) === 0);
  if (!entry) throw Error("Order has not been funded.");
  const state = scValToNative(entry.val);
  if (state.asset !== Asset.native().contractId(Networks.TESTNET))
    throw Error("Only native test XLM is supported.");
  const [minimum, ...tiers] = state.policy;
  const rows = state.lines.map(([sku, q, p], i) => {
    const [accepted, rejected, dispute, expiry] = state.report[i] ?? [
      q,
      0,
      0,
      today() + 365,
    ];
    return {
      sku,
      q,
      p: cents(p),
      received: accepted + rejected,
      damage:
        state.inspected && expiry - state.inspected < minimum ? 0 : rejected,
      damageUnknown: !!state.inspected && expiry - state.inspected < minimum,
      dispute,
      expires: iso(expiry),
    };
  });
  const order = {
    ref: "PO-" + id.slice(-8),
    mode: "wallet",
    contract: id,
    accounts: [state.buyer, state.seller, state.judge],
    minimum,
    tiers,
    rows,
    stage: state.phase + 1,
    inspected: state.inspected || undefined,
    award: 0,
    events: [],
    ledger: latestLedger,
    deadline: Number(state.deadline),
    escalated: state.escalated,
    balances: [state.paid, state.refunded, state.held].map(cents),
  };
  const s = calc(order, order.inspected ?? today());
  const [paid, refund, held] = order.balances;
  if (paid + refund + held !== s.total || s.total !== cents(state.total))
    throw Error("Ledger amount mismatch.");
  if (order.stage === 5) order.award = paid - (order.escalated ? 0 : s.paid);
  if (
    order.stage === 4 &&
    !order.escalated &&
    (paid !== s.paid || refund !== s.refund || held !== s.held)
  )
    throw Error("Split mismatch.");
  if (
    order.stage === 5 &&
    (order.award < 0 ||
      order.award > (order.escalated ? s.total : s.held) ||
      held)
  )
    throw Error("Final allocation mismatch.");
  return order;
}
