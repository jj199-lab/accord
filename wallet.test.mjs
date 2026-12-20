import test from "node:test";
import assert from "node:assert/strict";
import * as S from "@stellar/stellar-sdk";
import { signStep } from "./wallet.mjs";
import { sample, calc } from "./model.mjs";
import fs from "node:fs";
test("wallet route builds and signs seven testnet envelopes with mock extension and mocked RPC", async () => {
  const keys = [S.Keypair.random(), S.Keypair.random(), S.Keypair.random()];
  const order = {
    ...sample(),
    stage: 0,
    accounts: keys.map((k) => k.publicKey()),
  };
  let index = 0,
    count = 0;
  const names = [];
  globalThis.StellarSdk = {
    ...S,
    rpc: {
      Server: class {
        async getAccount(a) {
          return new S.Account(a, "123");
        }
        async prepareTransaction(tx) {
          return tx;
        }
        async sendTransaction(tx) {
          const key = keys[index];
          assert.ok(key.verify(tx.hash(), tx.signatures[0].signature));
          count++;
          return { status: "PENDING", hash: tx.hash().toString("hex") };
        }
        async getTransaction() {
          return {
            status: "SUCCESS",
            returnValue:
              count === 1
                ? S.xdr.ScVal.scvBytes(Buffer.alloc(32))
                : count === 2
                  ? new S.Address(
                      S.Asset.native().contractId(S.Networks.TESTNET),
                    ).toScVal()
                  : undefined,
          };
        }
      },
    },
  };
  globalThis.window = globalThis;
  globalThis.freighterApi = {
    isConnected: async () => ({ isConnected: true }),
    requestAccess: async () => ({ address: keys[index].publicKey() }),
    getNetwork: async () => ({ networkPassphrase: S.Networks.TESTNET }),
    signTransaction: async (x, { address, networkPassphrase }) => {
      assert.equal(address, keys[index].publicKey());
      assert.equal(networkPassphrase, S.Networks.TESTNET);
      const tx = S.TransactionBuilder.fromXDR(x, networkPassphrase);
      tx.sign(keys[index]);
      return { signedTxXdr: tx.toXDR() };
    },
  };
  globalThis.fetch = async () => new Response(fs.readFileSync("accord.wasm"));
  const step = () =>
    signStep(
      order,
      calc(order),
      (x) => {
        if (!x.startsWith("Review")) names.push(x.split(" ")[0]);
      },
      () => {},
    );
  index = 2;
  await assert.rejects(step, /designated/);
  index = 0;
  const api = globalThis.freighterApi;
  const {getNetwork, signTransaction, requestAccess} = api;
  api.getNetwork = async () => ({networkPassphrase:S.Networks.PUBLIC});
  await assert.rejects(step,/Switch your wallet/);
  api.getNetwork = getNetwork;
  api.requestAccess = async () => ({error:"declined"});
  await assert.rejects(step,/access declined/);
  api.requestAccess = requestAccess;
  api.signTransaction = async () => ({error:"cancelled"});
  await assert.rejects(step,/Signing cancelled/);
  assert.equal(count,0);
  assert.equal(order.stage,0);
  assert.equal(order.pending,undefined);
  api.signTransaction = signTransaction;
  for (index of [0, 1, 0, 1, 2]) await step();
  assert.equal(order.stage, 5);
  assert.deepEqual(names, [
    "upload",
    "deploy",
    "fund",
    "invoice",
    "inspect",
    "confirm",
    "resolve",
  ]);
});
test("lost submission response retains hash and resumes without a second signature", async () => {
  const keys = [S.Keypair.random(), S.Keypair.random(), S.Keypair.random()];
  const order = {
    ...sample(),
    stage: 1,
    accounts: keys.map((k) => k.publicKey()),
    contract: S.Asset.native().contractId(S.Networks.TESTNET),
  };
  let signatures = 0,
    sent = 0,
    persisted;
  globalThis.window = globalThis;
  globalThis.StellarSdk = {
    ...S,
    rpc: {
      Server: class {
        async getAccount(a) {
          return new S.Account(a, "123");
        }
        async prepareTransaction(tx) {
          return tx;
        }
        async sendTransaction() {
          sent++;
          assert.match(persisted, /^[0-9a-f]{64}$/);
          throw Error("network interrupted");
        }
        async getTransaction(hash) {
          assert.equal(hash, persisted);
          return { status: "SUCCESS" };
        }
      },
    },
  };
  globalThis.freighterApi = {
    isConnected: async () => ({ isConnected: true }),
    requestAccess: async () => ({ address: order.accounts[1] }),
    getNetwork: async () => ({ networkPassphrase: S.Networks.TESTNET }),
    signTransaction: async (x) => {
      signatures++;
      const tx = S.TransactionBuilder.fromXDR(x, S.Networks.TESTNET);
      tx.sign(keys[1]);
      return { signedTxXdr: tx.toXDR() };
    },
  };
  const step = () =>
    signStep(
      order,
      calc(order),
      () => {},
      () => {
        if (order.pending) persisted = order.pending.hash;
      },
    );
  await assert.rejects(step, /response lost/);
  assert.equal(order.pending.hash, persisted);
  globalThis.freighterApi = null;
  await step();
  assert.equal(signatures, 1);
  assert.equal(sent, 1);
  assert.equal(order.stage, 2);
  assert.equal(order.needsRefresh, true);
});
