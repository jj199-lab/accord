import {recover} from "./recover.mjs";
import fs from "node:fs";
import assert from "node:assert/strict";
import * as S from "@stellar/stellar-sdk";
import {tokenId} from "./model.mjs";
const id=tokenId(S,{asset:"USDC"});
const x=await new S.rpc.Server("https://soroban-testnet.stellar.org").getLedgerEntries(new S.Contract(id).getFootprint());
assert.ok(x.entries[0]?.val.contractData.val.instance);
console.log("Test USDC token instance",id,x.latestLedger);
for (const f of ["signing-proof.json","evidence.json"]) {
  const a=JSON.parse(fs.readFileSync(f)),o=await recover(a.contract);
  assert.equal(o.asset,"XLM");
  assert.deepEqual(o.balances,a.closed??a.balances);
  console.log("XLM settlement",o.contract,o.ledger,o.balances);
}
