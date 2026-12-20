import { policy, issuer, unit, tokenId } from "./model.mjs";
// Browser-only. Signing stays in the user's testnet extension.
async function walletRequest(request, ms, message) {
  let timer;
  try {
    return await Promise.race([
      request(),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(Error(message)), ms);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}
export async function connect() {
  const api = window.freighterApi;
  if (!api) throw Error("Wallet client failed to load. Reload ACCORD and try again.");
  if (!(await walletRequest(() => api.isConnected(), 5000,
    "No response from Varial. Check extension access for this site, then reload.")).isConnected)
    throw Error(
      "Varial not detected. Install or enable the extension in this browser profile, allow access to this site, then reload.",
    );
  const { address, error } = await walletRequest(() => api.requestAccess(), 60000, "Connection timed out. Unlock Varial and check its pending requests before retrying.");
  if (error || !address) throw Error("Wallet access declined.");
  const network = await walletRequest(() => api.getNetwork(), 8000, "Could not read the network. Unlock Varial and retry.");
  if (network.networkPassphrase !== StellarSdk.Networks.TESTNET)
    throw Error("Switch your wallet to Stellar Testnet.");
  return address;
}
export async function disconnectWallet() {
  const api = window.freighterApi;
  if (!api?.disconnect) return false;
  const result = await walletRequest(() => api.disconnect(), 8000, "Disconnect timed out.");
  return !!result && !result.error;
}
export async function signStep(order, summary, log, save, escalate = false, expectedAccount) {
  const S = StellarSdk,
    net = S.Networks.TESTNET,
    server = new S.rpc.Server("https://soroban-testnet.stellar.org");
  if (order.pending) return poll();
  const active = await connect(),
    keys = order.accounts;
  if (expectedAccount && expectedAccount !== active)
    throw Error("Varial changed accounts. Use Switch account to confirm the new address.");
  if (
    !keys.every((a) => S.StrKey.isValidEd25519PublicKey(a)) ||
    new Set(keys).size !== 3
  )
    throw Error("Enter three distinct Stellar testnet account addresses.");
  if (
    escalate || order.pending?.name === "escalate"
      ? !keys.includes(active)
      : keys[[0, 1, 0, 1, 2][order.stage]] !== active
  )
    throw Error("Switch to the designated signer for this step.");
  async function send(name, op) {
    const acct = await server.getAccount(active);
    const raw = new S.TransactionBuilder(acct, {
      fee: "10000",
      networkPassphrase: net,
    })
      .addOperation(op)
      .setTimeout(180)
      .build();
    const prepared = name.startsWith("evidence-") ? raw : await server.prepareTransaction(raw);
    log("Review " + name + " in your wallet.");
    const signed = await freighterApi.signTransaction(prepared.toXDR(), {
      address: active,
      networkPassphrase: net,
    });
    if (!signed.signedTxXdr) throw Error("Signing cancelled.");
    const tx = S.TransactionBuilder.fromXDR(signed.signedTxXdr, net);
    if (tx.hash().toString("hex") !== prepared.hash().toString("hex"))
      throw Error("Wallet changed transaction.");
    const hash = Array.from(tx.hash(), (b) =>
      b.toString(16).padStart(2, "0"),
    ).join("");
    order.pending = { name, hash };
    save();
    let sent;
    try {
      sent = await server.sendTransaction(tx);
    } catch {
      throw Error(
        "Submission response lost. Check pending transaction before retrying. " +
          hash,
      );
    }
    if (!["PENDING", "DUPLICATE"].includes(sent.status)) {
      delete order.pending;
      save();
      throw Error("Submission failed: " + sent.status);
    }
    return await poll();
  }
  async function poll() {
    const { name, hash } = order.pending;
    for (let i = 0; i < 36; i++) {
      await new Promise((r) => setTimeout(r, 1800));
      const t = await server.getTransaction(hash);
      if (t.status === "NOT_FOUND") continue;
      delete order.pending;
      if (t.status !== "SUCCESS") {
        save();
        throw Error("Testnet transaction failed.");
      }
      const result = t.returnValue && S.scValToNative(t.returnValue);
      if (name.startsWith("evidence-")) (order.receipts ??= {})[name.slice(9)]=hash;
      else if (name === "upload") order.code = Array.from(result);
      else if (name === "deploy") order.contract = result;
      else {
        order.needsRefresh = true;
        if (name === "escalate") {
          order.stage = 4;
          order.escalated = true;
          order.award = 0;
        } else order.stage++;
        if (order.stage === 4 && !order.escalated && !summary.held)
          order.stage = 5;
      }
      log(name + " " + hash);
      save();
      return;
    }
    throw Error(
      "Still pending. Retry to check this transaction before sending another.",
    );
  }

  const addr = (a) => new S.Address(a).toScVal(),
    u = (n) => S.nativeToScVal(n, { type: "u32" }),
    money = (n) => S.nativeToScVal(BigInt(n) * 100000n, { type: "i128" }),
    vec = (a) => S.xdr.ScVal.scvVec(a);
  if (!order.stage && unit(order)==="USDC") {
    log("Checking USDC trustlines and available balance…");
    await checkUSDC(keys,summary.total);
  }
  if (!order.code && !order.contract) {
    const wasm = new Uint8Array(
      await (await fetch("/accord.wasm")).arrayBuffer(),
    );
    await send("upload", S.Operation.uploadContractWasm({ wasm }));
  }
  if (!order.contract)
    await send(
      "deploy",
      S.Operation.createCustomContract({
        address: new S.Address(active),
        wasmHash: new Uint8Array(order.code),
      }),
    );
  const contract = new S.Contract(order.contract);
  if (escalate) return send("escalate", contract.call("escalate"));
  const lines = vec(
    order.rows.map(({ sku, q, p }) =>
      vec([S.nativeToScVal(sku, { type: "symbol" }), u(q), money(p)]),
    ),
  );
  const report = vec(summary.report.map((row) => vec(row.map(u))));
  const [name, ...args] = [
    [
      "fund",
      ...keys.map(addr),
      addr(tokenId(S,order)),
      lines,
      vec(policy(order).map(u)),
    ],
    ["invoice", money(summary.total)],
    ["inspect", report],
    ["confirm", report],
    ["resolve", money(order.award)],
  ][order.stage];
  const root=order.roots?.[name];
  if (["inspect","confirm"].includes(name) && root && !order.receipts?.[name]) {
    if(!/^[0-9a-f]{64}$/.test(root)) throw Error("Invalid evidence digest.");
    const value=Uint8Array.from(root.match(/../g),x=>parseInt(x,16));
    await send("evidence-"+name,S.Operation.manageData({name:"AC:"+order.contract,value}));
    log("Evidence recorded. Review settlement separately.");
  }
  await send(name, contract.call(name, ...args));
}

export async function checkUSDC(accounts, total) {
  const amount = BigInt(total)*100000n;
  const toUnits = value => {
    if (!/^\d+\.\d{7}$/.test(value)) throw Error("Invalid Stellar balance response.");
    return BigInt(value.replace(".",""));
  };
  for (const [i, role] of ["Buyer","Supplier"].entries()) {
    const res = await fetch("https://horizon-testnet.stellar.org/accounts/"+accounts[i],
      {cache:"no-store",signal:AbortSignal.timeout(15000)});
    if (!res.ok) throw Error("Cannot verify "+role+" on Stellar Testnet. Check account funding and retry.");
    const line = (await res.json()).balances.find(b=>b.asset_code==="USDC" && b.asset_issuer===issuer);
    if (!line?.is_authorized) throw Error(role+" needs an authorized test USDC trustline for the displayed issuer.");
    const balance = toUnits(line.balance);
    const available = balance-toUnits(line.selling_liabilities);
    const room = toUnits(line.limit)-balance-toUnits(line.buying_liabilities);
    if (!i && available<amount) throw Error("Buyer needs more available test USDC.");
    if (i && room<amount) throw Error("Supplier needs more USDC trustline capacity.");
  }
}
