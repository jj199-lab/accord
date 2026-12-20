import test from "node:test";
import assert from "node:assert/strict";
import * as S from "@stellar/stellar-sdk";
import {fingerprint,verifyEvidence} from "./evidence.mjs";

test("file order is irrelevant, changes and duplicates are detected",async()=>{
  const a=new Blob(["abc"]), b=new Blob(["other"]);
  assert.equal(await fingerprint([a]),"ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  assert.equal(await fingerprint([a,b]),await fingerprint([b,a]));
  assert.notEqual(await fingerprint([a]),await fingerprint([b]));
  await assert.rejects(fingerprint([a,a]),/duplicate/);
  await assert.rejects(fingerprint([new Blob()]),/nonempty/);
});
test("receipt binds account, order, hash and success",async t=>{
  const k=S.Keypair.random();
  const order={accounts:[k.publicKey(),S.Keypair.random().publicKey()],contract:S.StrKey.encodeContract(Buffer.alloc(32))};
  const root=await fingerprint([new Blob(["inspection"])]);
  const tx=new S.TransactionBuilder(new S.Account(k.publicKey(),"1"),{fee:"100",networkPassphrase:S.Networks.TESTNET})
    .addOperation(S.Operation.manageData({name:"AC:"+order.contract,value:Buffer.from(root,"hex")})).setTimeout(180).build();
  tx.sign(k);
  const id=Buffer.from(tx.hash()).toString("hex");
  const record={successful:true,envelope_xdr:tx.toXDR()};
  t.mock.method(globalThis,"fetch",async()=>Response.json(record));
  await verifyEvidence(S,order,"inspect",id,root);
  await assert.rejects(verifyEvidence(S,order,"confirm",id,root),/Wrong/);
  await assert.rejects(verifyEvidence(S,{...order,contract:"other"},"inspect",id,root),/Wrong/);
  await assert.rejects(verifyEvidence(S,order,"inspect",id,"00".repeat(32)),/differ/);
  record.successful=false;
  await assert.rejects(verifyEvidence(S,order,"inspect",id,root),/Wrong/);
});
