const hosted=document.documentElement.dataset.hosted==="true";
import { reconcile, checkFinal, unit, issuer, tokenId } from "./model.mjs";
import { sample, policy, calc, today, iso } from "./model.mjs";
import { connect, disconnectWallet, signStep, checkUSDC } from "./wallet.mjs";
const $ = (id) => document.getElementById(id),
  fmt = (n) =>
    (n / 100).toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
const labels = [
  "Fund order",
  "Issue invoice",
  "Submit inspection",
  "Confirm split",
  "Resolve dispute",
  "Closed",
];
const roles = [
  "Buyer",
  "Supplier",
  "Buyer",
  "Supplier",
  "Arbitrator",
  "Completed",
];
const esc = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;");
const key = "accord.v6";
const make = (n) => ({
  ...sample(),
  stage: 0,
  ref: "PO-" + (1048 + n),
  accounts: ["", "", ""],
  mode: "local",
  events: [],
});
const selectionKey = key + ".selected";
const selected = sessionStorage.getItem(selectionKey);
let records = JSON.parse(localStorage.getItem(key) || "null") || [make(0)],
  o = records.find(r => r.localId === selected) ?? records[0],
  busy = false;
const save = () => {
  o.localId ??= crypto.randomUUID();
  localStorage.setItem(key, JSON.stringify(records));
  sessionStorage.setItem(selectionKey,o.localId);
};
const summary = () => {
  const s = calc(o, o.inspected ?? today());
  if (o.escalated)
    return { ...s, paid: 0, refund: 0, held: s.total, discount: 0 };
  return s;
};
let role = "All orders";
function desk() {
  $("roles").replaceChildren();
  for (const name of ["All orders", "Buyer", "Supplier", "Arbitrator"]) {
    const btn = document.createElement("button");
    btn.textContent = name;
    btn.className = role === name ? "chosen" : "";
    btn.onclick = () => {
      role = name;
      desk();
    };
    $("roles").append(btn);
  }
  $("queue").hidden = role === "All orders";
  const due = records.filter((r) => roles[r.stage] === role);
  $("queue").textContent = due.length
    ? due.length + " awaiting " + role.toLowerCase() + " action · "
    : "No pending " + role.toLowerCase() + " actions in this browser.";
  due.forEach((r) => {
    const btn = document.createElement("button");
    btn.textContent = r.ref + " / " + labels[r.stage];
    btn.onclick = () => {
      o = r;
      render();
    };
    $("queue").append(btn);
  });
}
function log(line) {
  if (!line) return;
  o.events.push(new Date().toLocaleString() + " · " + line);
  save();
  events();
}
function events() {
  $("log").innerHTML = o.events
    .slice()
    .reverse()
    .map(
      (s) =>
        "<div>" +
        esc(s).replace(
          /\b([0-9a-f]{64})\b/g,
          (_, h) =>
            '<a target="_blank" rel="noopener" href="https://stellar.expert/explorer/testnet/tx/' +
            h +
            '">' +
            h.slice(0, 12) +
            "…" +
            h.slice(-8) +
            "</a>",
        ) +
        "</div>",
    )
    .join("");
}
function lock(v) {
  busy = v;
  for (const id of [
    "desk",
    "rail",
    "brand",
    "overview",
    "proof",
    "home",
    "queue",
    "lookup",
    "shared",
    "workspace",
    "history",
    "new",
    "trial",
    "connect",
    "disconnect",
    "replay",
  ])
    $(id).inert = v;
}
function render() {
  evidencePanel();
  desk();
  $("shared").hidden = !(o.contract && o.stage);
  $("ledger").textContent = o.contract
    ? o.contract.slice(0, 9) +
      "…" +
      o.contract.slice(-6) +
      (o.ledger ? " · Ledger " + o.ledger : "")
    : "";
  $("escalate").hidden = !(
    o.mode === "wallet" &&
    o.stage > 0 &&
    o.stage < 4 &&
    o.deadline <= Date.now() / 1000 &&
    !o.pending
  );
  $("savings").textContent = "";

  const a = o.stage,
    draft = !a && !o.pending,
    inspect = a === 2 && !o.pending;
  $("history").replaceChildren(
    ...records.map(
      (r, i) => new Option(r.ref + " · " + labels[r.stage], i, false, r === o),
    ),
  );
  $("title").textContent = o.ref || "New order";
  $("heading").textContent =
    roles[a] +
    " / " +
    [
      "Purchase order",
      "Invoice review",
      "Lot inspection",
      "Settlement review",
      "Dispute decision",
      "Settlement report",
    ][a];
  $("status").textContent = labels[a];
  $("mode").textContent =
    (o.mode === "wallet" ? "Wallet · Testnet" : "Local simulation") + " / " + unit(o);
  $("steps").innerHTML = [
    "Order",
    "Invoice",
    "Inspection",
    "Confirmation",
    "Arbitration",
    "Closed",
  ]
    .map(
      (s, i) =>
        '<span class="' +
        (a === i ? "active" : "") +
        '">' +
        (i + 1) +
        " · " +
        s +
        "</span>",
    )
    .join("");
  $("asset").value=unit(o);
  $("asset").disabled=!!o.contract || !!o.pending;
  $("awardUnit").textContent=unit(o);
  $("assetInfo").hidden=unit(o)!=="USDC";
  $("assetInfo").textContent="Testnet USDC · No monetary value. Buyer and supplier need USDC trustlines. Use test XLM for network fees and reserves. Issuer "+issuer;
  $("assetInfo").textContent=$("assetInfo").textContent.slice(0,-issuer.length);
  $("assetInfo").append(keyChip(issuer));
  $("setup").hidden = !draft;
  $("ref").value = o.ref;
  $("days").value = o.minimum;
  $("terms").hidden = !draft;
  $("tiered").checked = !!o.tiers;
  $("bands").hidden = !o.tiers;
  ["mid", "full", "low", "high"].forEach(
    (k, i) => ($(k).value = o.tiers?.[i] ?? ""),
  );

  $("execution").value = o.mode;
  $("parties").hidden = o.mode !== "wallet";
  $("parties").open = o.mode === "wallet" && draft;
  $("addresses").innerHTML =
    o.mode === "wallet"
      ? o.accounts
          .map(
            (x, i) =>
              "<label>" +
              ["Buyer", "Supplier", "Arbitrator"][i] +
              ' public key<input data-address="' +
              i +
              '" value="' +
              esc(x) +
              '" placeholder="G…" ' +
              (draft ? "" : "readonly") +
              "></label>",
          )
          .join("")
      : "";
  if(!draft)for(const input of $("addresses").querySelectorAll("input"))input.replaceWith(keyChip(input.value));
  $("trialGuide").hidden = !o.trial || unit(o)!=="USDC" || !!o.escalated;
  $("trialStep").textContent = [
    "Connect the buyer, then enter the supplier and arbitrator public keys. Both trading parties need test USDC trustlines. All three need test XLM. The account check is read-only.",
    "Switch to the supplier. Verify the 10 USDC invoice before signing.",
    "Switch to buyer. Enter 9 received, 1 damaged and 1 disputed. Set expiry to "+iso(today()+100)+" (100 days from today).",
    "Switch to supplier. For the original trial inputs expect 5.20 paid, 3.80 refunded and 1.00 held. Check all values before confirming.",
    "Switch to arbitrator. Enter a supplier award of 0.30 USDC from the 1.00 hold.",
    "For unchanged trial inputs expect 5.50 to supplier, 4.50 to buyer and zero held. Verify by contract ID."
  ][a];
  $("preflight").hidden = !draft || o.mode!=="wallet";
  $("accountResult").textContent = "";
  $("instruction").textContent = [
    "Use one lot ID per batch. Prices are in test " + unit(o) + ". " +
      (o.mode === "wallet"
        ? "Use three distinct funded test accounts. Varial asks the buyer to approve upload, deployment and funding separately. Check the testnet and each amount before signing."
        : "Practice mode moves no tokens."),
    "Check the full order amount and shelf-life requirement before invoicing.",
    "Enter delivered quantities and labelled expiry dates. Disputes are a subset of rejected units.",
    "Review the exact split. Confirmation releases accepted and uncontested amounts.",
    "Allocate only the held amount. The remaining balance returns to the buyer.",
    "Settlement complete. Download the report for the inspection and activity record.",
  ][a];
  const heads =
    a < 2
      ? ["Lot ID", "Units", "Unit price", "Line total", ""]
      : [
          "Lot ID",
          "Ordered",
          "Received",
          "Damaged",
          "Expiry",
          "Disputed",
          "Accepted",
          "Rejected",
          "Missing",
          "Shelf life",
        ];
  $("thead").innerHTML =
    "<tr>" + heads.map((x) => "<th>" + x + "</th>").join("") + "</tr>";
  $("lots").innerHTML = o.rows
    .map((r, i) => {
      const cell = (k, type = "number") =>
        "<td>" +
        ((a < 2 ? draft : inspect)
          ? '<input data-row="' +
            i +
            '" data-field="' +
            k +
            '" aria-label="' +
            k +
            " " +
            (i + 1) +
            '" type="' +
            type +
            '" min="0" step="' +
            (k === "p" ? ".01" : "1") +
            '" value="' +
            esc(k === "p" ? r.p / 100 : r[k]) +
            '">'
          : esc(k === "p" ? fmt(r[k]) : r[k])) +
        "</td>";
      return (
        "<tr>" +
        (a < 2
          ? cell("sku", "text") +
            cell("q") +
            cell("p") +
            '<td id="v' +
            i +
            '"></td><td>' +
            (draft && o.rows.length > 1
              ? '<button data-delete="' + i + '">Remove</button>'
              : "") +
            "</td>"
          : "<td>" +
            esc(r.sku) +
            "</td><td>" +
            r.q +
            "</td>" +
            cell("received") +
            (r.damageUnknown ? "<td>Unknown</td>" : cell("damage")) +
            cell("expires", "date") +
            cell("dispute") +
            ["a", "r", "m", "life"]
              .map((x) => '<td id="' + x + i + '"></td>')
              .join("")) +
        "</tr>"
      );
    })
    .join("");
  for (const row of $("lots").rows)
    for (const [index, cell] of Array.from(row.cells).entries())
      cell.dataset.label = heads[index];
  $("add").hidden = !draft || o.rows.length >= 24;
  $("awardBox").hidden = a !== 4;
  $("award").value = o.award / 100;
  $("award").disabled = !!o.pending;
  $("next").hidden = a === 5;
  $("next").textContent = o.pending ? "Check pending transaction" : labels[a];
  $("replay").hidden =
    hosted || unit(o)!=="XLM" || a !== 5 || o.mode !== "local" || location.protocol === "file:";
  $("hint").textContent =
    o.mode === "wallet"
      ? "Stellar testnet · " + (o.contract || "")
      : hosted || unit(o)!=="XLM" ? "Local simulation. Use Verification for live Stellar records or create a Testnet wallets order to sign with Varial." : a === 5
        ? "Replay this order with three disposable testnet accounts. No personal wallet required."
        : "Local actions are saved here. Close the order to run its testnet replay.";
  events();
  update();
}
function update() {
  sessionView();
  const a = o.stage;
  const wasOpen = $("breakdown").querySelector("details")?.open ?? true;
  $("breakdown").replaceChildren();
  $("message").textContent = "";
  $("status").textContent = labels[a];
  $("next").disabled = false;
  $("liveCert").hidden=a!==5;
  $("resolution").hidden=a!==4;
  $("pdf").hidden = a !== 5;
  $("pdf").disabled = false;
  $("print").disabled = false;
  $("export").disabled = false;
  $("rule").textContent =
    "Minimum remaining shelf life · " + o.minimum + " days";
  if (a < 2)
    o.rows.forEach((r, i) => ($("v" + i).textContent = fmt(r.q * r.p)));
  try {
    if (!o.ref.trim()) throw Error("Enter an order reference.");
    const s = summary();
    reconcile(o, s);
    const [m, mid, full, lo, hi] = policy(o);
    $("policy").textContent =
      lo < 100
        ? "Below " +
          m +
          " days · Reject   |   " +
          m +
          "+ days · " +
          lo +
          "%   |   " +
          mid +
          "+ days · " +
          hi +
          "%   |   " +
          full +
          "+ days · 100%"
        : "Minimum " + m + " days · Full price for eligible units";
    $("savings").textContent = o.escalated
      ? "Escalated · Entire order subject to arbitration"
      : a >= 2
        ? "Shelf-life discount returned to buyer · " + fmt(s.discount) + " " + unit(o)
        : "";

    $("lots").closest(".scroll").hidden = !!o.escalated && !o.inspected;
    if (a >= 2)
      s.report.forEach(([accepted, rejected, d, exp], i) => {
        const r = o.rows[i],
          days = exp - (o.inspected ?? today());
        $("a" + i).textContent = accepted;
        $("r" + i).textContent = rejected;
        $("m" + i).textContent = r.q - r.received;
        $("life" + i).textContent =
          days +
          "d " +
          (days < o.minimum ? "· Reject" : "· " + s.rates[i] + "%");
        $("life" + i).className = days < o.minimum ? "warn" : "pass";
      });
    if (a === 4) {
      $("awardText").textContent="Enter an award within the hold.";
      $("resolution").querySelector("i").style.width="0";
      if (!Number.isSafeInteger(o.award) || o.award < 0 || o.award > s.held)
        throw Error("Enter an award from 0 to " + fmt(s.held) + ".");
      $("awardText").textContent=fmt(s.held)+" "+unit(o)+" held · Supplier "+fmt(o.award)+" · Buyer "+fmt(s.held-o.award);
      $("resolution").querySelector("i").style.width=(100*o.award/s.held)+"%";
      $("rule").textContent =
        "Return to buyer · " + fmt(s.held - o.award) + " " + unit(o);
    }
    const nums =
      a < 2
        ? [s.total, 0, 0, a ? s.total : 0]
        : [
            s.total,
            s.paid + (a === 5 ? o.award : 0),
            s.refund + (a === 5 ? s.held - o.award : 0),
            a === 5 ? 0 : s.held,
          ];
    if (a >= 2 && !o.escalated) {
      lotChart(s);
      $("breakdown").querySelector("details").open = wasOpen;
    }
    const colors = ["", "#72e8c2", "#9bbaff", "#ffca74"];
    $("stats").innerHTML = [
      "Order total",
      "Supplier",
      "Buyer refund",
      a < 2 ? "Escrow" : "Disputed",
    ]
      .map(
        (x, i) =>
          '<div><small><i style="background:' +
          colors[i] +
          '"></i>' +
          x +
          "</small><b>" +
          fmt(nums[i]) +
          "</b></div>",
      )
      .join("");
    const bar=$("bar");
    if(bar.children.length!==3)bar.innerHTML="<span></span><span></span><span></span>";
    nums.slice(1).forEach((v,i)=>{
      const segment=bar.children[i];
      segment.style.background=colors[i+1];
      segment.style.width=(v*100/s.total)+"%";
    });
    if (a === 2 || a === 3)
      $("status").textContent = "Proposed split · " + labels[a];
  } catch (e) {
    $("message").textContent = e.message;
    $("status").textContent = "Review required";
    if (o.mode === "wallet" && a === 5)
      $("instruction").textContent = e.message;
    $("next").disabled = true;
    $("pdf").disabled = true;
    $("print").disabled = true;
    $("export").disabled = true;
    $("stats").textContent = "Check order details";
    $("savings").textContent = "";
    $("policy").textContent = "";
    $("bar").replaceChildren();
    if (a >= 2)
      o.rows.forEach((_, i) =>
        ["a", "r", "m", "life"].forEach((k) => ($(k + i).textContent = "—")),
      );
  }
  save();
}
const cents = (v) =>
  /^\d+(\.\d{1,2})?$/.test(v) ? Math.round(Number(v) * 100) : NaN;
$("workspace").oninput = (e) => {
  $("accountResult").textContent="";
  const { field, row, address } = e.target.dataset,
    v = e.target.value;
  if (e.target.id === "tiered") {
    o.tiers = e.target.checked
      ? [o.minimum + 30, o.minimum + 90, 65, 85]
      : undefined;
    render();
    return;
  }
  const idx = ["mid", "full", "low", "high"].indexOf(e.target.id);
  if (idx >= 0) {
    o.tiers[idx] = e.target.valueAsNumber;
    update();
    return;
  }
  if (field) {
    const r = o.rows[row];
    r[field] =
      field === "p"
        ? cents(v)
        : ["sku", "expires"].includes(field)
          ? v
          : e.target.valueAsNumber;
    if (field === "q") {
      r.received = r.q;
      r.damage = 0;
      r.dispute = 0;
    }
  } else if (address !== undefined) o.accounts[address] = v.trim();
  else if (e.target.id === "ref") {
    o.ref = v;
    $("title").textContent = v;
  } else if (e.target.id === "days") o.minimum = e.target.valueAsNumber;
  else if (e.target.id === "award") o.award = cents(v);
  else return;
  update();
};
$("asset").onchange = e => {
  if (!o.stage && !o.pending && !o.contract) o.asset=e.target.value;
  render();
};
$("execution").onchange = (e) => {
  o.mode = e.target.value;
  render();
};
$("lots").onclick = (e) => {
  if (e.target.dataset.delete !== undefined) {
    o.rows.splice(+e.target.dataset.delete, 1);
    render();
  }
};
$("add").onclick = () => {
  o.rows.push({
    sku: "Lot_" + (o.rows.length + 1),
    q: 1,
    p: 100,
    received: 1,
    damage: 0,
    dispute: 0,
    expires: iso(today() + 365),
  });
  render();
};
$("trial").onclick = () => {
  if (busy) return;
  o={...make(records.length),trial:true,asset:"USDC",mode:"wallet",tiers:[120,180,65,85],award:30,
    rows:[{sku:"Gloves",q:10,p:100,received:9,damage:1,dispute:1,expires:iso(today()+100)}]};
  if (activeAccount) o.accounts[0]=activeAccount;
  records.unshift(o);
  render();
};
$("preflight").onclick = async () => {
  if (busy) return;
  lock(true);
  const result=$("accountResult");
  result.textContent="Checking Stellar Testnet…";
  try {
    if (o.accounts.length!==3 || new Set(o.accounts).size!==3 ||
        !o.accounts.every(a=>StellarSdk.StrKey.isValidEd25519PublicKey(a)))
      throw Error("Enter three distinct public addresses starting with G.");
    await checkUSDC(o.accounts,calc(o).total);
    const res=await fetch("https://horizon-testnet.stellar.org/accounts/"+o.accounts[2],
      {cache:"no-store",signal:AbortSignal.timeout(15000)});
    if (!res.ok) throw Error("Could not verify the arbitrator. Check test XLM funding.");
    result.textContent="Three accounts found. Buyer balance and both USDC trustlines checked. Verify XLM fee reserves in each wallet.";
  } catch(e) {
    result.textContent=e.message;
  } finally {
    lock(false);
  }
};
$("new").onclick = () => {
  o = make(records.length);
  o.rows = [
    {
      sku: "Lot_1",
      q: 1,
      p: 100,
      received: 1,
      damage: 0,
      dispute: 0,
      expires: iso(today() + 365),
    },
  ];
  records.unshift(o);
  render();
};
$("history").onchange = (e) => {
  o = records[+e.target.value];
  render();
};
function walletNotice(text, help = false) {
  $("walletText").textContent = text;
  $("walletHelp").hidden = !help;
  $("walletStatus").hidden = false;
}
$("walletClose").onclick = () => { if (switching && !busy) { switching=false; sessionView(); } $("walletStatus").hidden = true; };
let activeAccount = "";
let switching = false;
const shortKey = k => k.slice(0,6)+"…"+k.slice(-4);
function sessionView() {
  const connected = !!activeAccount;
  $("sessionBar").hidden = !connected || $("connect").hidden;
  $("connect").textContent = switching ? "Use selected account" : connected ? "Switch account" : "Connect Varial";
  $("connect").title = activeAccount;
  const role = ["Buyer","Supplier","Arbitrator"][o.accounts.indexOf(activeAccount)] || "Other account";
  const next = o.mode === "wallet" && o.stage < 5 ? " · Next signer: "+roles[o.stage] : "";
  $("sessionSummary").textContent = connected ? role+" · "+shortKey(activeAccount)+next : "";
}
$("disconnect").onclick = async () => {
  if (busy) return;
  lock(true);
  let revoked=false;
  try { revoked=await disconnectWallet(); } catch {}
  finally {
    activeAccount="";
    switching=false;
    sessionView();
    lock(false);
    walletNotice(revoked ? "Disconnected from Varial. Your order is saved." :
      "Disconnected in ACCORD. To revoke site access, open Connected apps in Varial. Your order is saved.");
  }
};
$("connect").onclick = async () => {
  if (busy) return;
  if (activeAccount && !switching) {
    switching=true;
    sessionView();
    walletNotice("Select the new account in the Varial extension, then click Use selected account here. Your order stays open.");
    return;
  }
  lock(true);
  const button = $("connect");
  button.disabled = true;
  button.textContent = "Connecting…";
  walletNotice("Checking for Varial. If prompted, approve access in your extension.");
  try {
    const k = await connect();
    if (switching && k===activeAccount) {
      walletNotice("Same account selected. Switch in Varial first, then click Use selected account.");
      return;
    }
    activeAccount=k;
    switching=false;
    if (!o.stage && !o.pending && !o.contract && !o.code && !o.accounts[0]) {
      o.accounts[0]=k;
      o.mode="wallet";
      render();
    }
    walletNotice("Connected to Stellar Testnet · "+shortKey(k));
  } catch (e) {
    activeAccount="";
    switching=false;
    walletNotice(e.message || "Connection failed. Unlock Varial and retry.", true);
  } finally {
    button.disabled=false;
    sessionView();
    lock(false);
  }
};
function ensureSession() {
  if (o.pending || (activeAccount && !switching)) return true;
  walletNotice(switching ? "Click Use selected account to finish switching." : "Connect Varial before signing.");
  $("connect").scrollIntoView({block:"center"});
  return false;
}
$("next").onclick = async () => {
  if (busy || o.stage === 5) return;
  if (o.mode === "wallet" && !ensureSession()) return;
  lock(true);
  const a = o.stage;
  try {
    const s = summary();
    if (a === 2 && !o.pending) o.inspected = today();
    if (o.mode === "wallet") {
      if (a > 0 && !o.pending) {
        const live = await readOrder(o.contract);
        if (
          unit(live)!==unit(o) || live.stage !== a ||
          live.escalated !== !!o.escalated ||
          JSON.stringify(live.accounts) !== JSON.stringify(o.accounts) ||
          JSON.stringify(policy(live)) !== JSON.stringify(policy(o)) ||
          JSON.stringify(live.rows.map((r) => [r.sku, r.q, r.p])) !==
            JSON.stringify(o.rows.map((r) => [r.sku, r.q, r.p])) ||
          (a >= 3 &&
            live.inspected &&
            (live.inspected !== o.inspected ||
              JSON.stringify(calc(live, live.inspected).report) !==
                JSON.stringify(s.report)))
        )
          throw Error("Order changed. Refresh from Stellar before signing.");
      }
      await signStep(o, s, log, save, false, activeAccount);
      if (o.stage > 0) {
        const live = await readOrder(o.contract);
        if (live.stage !== o.stage || unit(live)!==unit(o))
          throw Error("Ledger update pending. Refresh from Stellar.");
        merge(live);
      }
    } else {
      o.stage++;
      if (o.stage === 4 && !s.held) o.stage++;
      log("Local · " + roles[a] + " · " + labels[a]);
    }
    if (o.stage === 4 && o.mode === "local")
      o.award = Math.min(o.award, s.held);
    if (o.stage === 5 && !s.held && o.mode === "local") o.award = 0;
    render();
  } catch (e) {
    if (o.stage === 2 && !o.pending) delete o.inspected;
    render();
    $("message").textContent = e.message || "Wallet request failed.";
  } finally {
    lock(false);
  }
};
$("export").onclick = () => withReport(() => {
  const s = summary();
  reconcile(o, s);
  const url = URL.createObjectURL(
    new Blob(
      [
        JSON.stringify(
          {
            order: o,
            units: "hundredths of test "+unit(o),
            tokenContract: tokenId(StellarSdk,o),
            inspection: o.stage < 2 || (o.escalated && !o.inspected) ? null : s,
            final:
              o.stage === 5
                ? {
                    paid: s.paid + o.award,
                    refunded: s.refund + s.held - o.award,
                    held: 0,
                  }
                : null,
          },
          null,
          2,
        ),
      ],
      { type: "application/json" },
    ),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = "Accord-" + o.ref + ".json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});
$("replay").onclick = async () => {
  if (busy) return;
  lock(true);
  $("replay").disabled = true;
  try {
    if (JSON.stringify(calc(o)) !== JSON.stringify(summary()))
      throw Error("Shelf life changed. Create a new inspection.");
    const res = await fetch("/run", {
      method: "POST",
      headers: { "X-Accord": "testnet" },
      body: JSON.stringify({
        minimum: o.minimum,
        tiers: o.tiers,
        rows: o.rows,
        award: o.award,
      }),
    });
    const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
    let tail = "";
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      const lines = (tail + value).split("\n");
      tail = lines.pop();
      lines.forEach(log);
    }
    log(tail);
  } catch (e) {
    log(e.message);
  } finally {
    lock(false);
    $("replay").disabled = false;
  }
};
render();
async function withReport(action) {
  if (busy) return;
  lock(true);
  try {
    if (o.mode === "wallet" && o.stage === 5) {
      $("message").textContent = "Checking final settlement on Stellar…";
      const live = await readOrder(o.contract);
      checkFinal(o,live);
      merge(live);
      render();
    }
    await action();
  } catch (e) {
    $("message").textContent = "Report stopped. " + e.message;
  } finally {
    lock(false);
  }
}
$("print").onclick = () => withReport(() => window.print());
async function readOrder(id) {
  if (!/^C[A-Z2-7]{55}$/.test(id))
    throw Error("Enter a Stellar contract ID beginning with C.");
  if(hosted)return (await import("./recover.mjs")).recover(id);
  const res = await fetch("/order/" + id);
  const data = await res.json();
  if (!res.ok) throw Error(data.error);
  return data;
}
function merge(data) {
  if (data.stage === 4) data.award = 0;
  const old = records.find((r) => r.contract === data.contract);
  if (old) {
    if (old.ledger > data.ledger)
      throw Error("Stale response. Please refresh again.");
    const { ref, events } = old;
    data.localId=old.localId;
    data.roots=old.roots; data.receipts=old.receipts;
    if (old.trial) data.trial=true;
    o = data;
    o.ref = ref;
    o.events = events;
    records[records.indexOf(old)] = o;
  } else {
    records.unshift(data);
    o = data;
  }
  log("Restored from Stellar · ledger " + data.ledger);
}
async function loadShared(id) {
  if (busy) return;
  lock(true);
  $("lookup").hidden = false;
  $("result").textContent = "Checking contract and reading ledger…";
  try {
    const data = await readOrder(id);
    if (
      records.some(
        (r) => r.contract === id && r.pending && r.stage === data.stage,
      )
    )
      throw Error("Check the pending transaction first.");
    merge(data);
    role = "All orders";
    render();
    $("lookup").hidden = true;
    $("result").textContent = "";
  } catch (e) {
    $("result").textContent = e.message;
  } finally {
    lock(false);
  }
}
$("open").onclick = () => {
  $("lookup").hidden = !$("lookup").hidden;
};
$("fetchOrder").onclick = () => loadShared($("cid").value.trim());
$("sync").onclick = () => loadShared(o.contract);
$("example").onclick = async () =>
  loadShared((await (await fetch("/evidence.json",{signal:AbortSignal.timeout(8000)})).json()).contract);
$("copy").onclick = async () => {
  try {
    await navigator.clipboard.writeText(o.contract);
    $("ledger").textContent = "Copied · " + o.contract;
  } catch {
    $("ledger").textContent = o.contract;
  }
};

$("escalate").onclick = async () => {
  if (!ensureSession()) return;
  if (
    busy ||
    !confirm(
      "Send this stalled order to arbitration? The entire remaining escrow will be disputed.",
    )
  )
    return;
  lock(true);
  try {
    const live = await readOrder(o.contract);
    if (live.stage !== o.stage || live.deadline > Date.now() / 1000)
      throw Error("Refresh the order before escalating.");
    await signStep(o, summary(), log, save, true, activeAccount);
    merge(await readOrder(o.contract));
    render();
  } catch (e) {
    render();
    $("message").textContent = e.message;
  } finally {
    lock(false);
  }
};

// Release 0.4 • navigation and inspection visualizations
function lotChart(s) {
  const rows = s.report
    .map(([accepted, rejected, disputed], i) => {
      const { sku, p, q } = o.rows[i],
        face = accepted * p,
        net = Math.floor((face * s.rates[i] + 50) / 100),
        den = q * p;
      const amounts = [
        net,
        face - net,
        den - face - disputed * p,
        disputed * p,
      ];
      return (
        '<div class="line"><span>' +
        esc(sku) +
        " · " +
        s.rates[i] +
        '%</span><div class="track">' +
        amounts
          .map(
            (v, k) =>
              '<div class="' +
              ["net", "loss", "rest", "hold"][k] +
              '" style="width:' +
              (100 * v) / den +
              '%"></div>',
          )
          .join("") +
        "</div><span>" +
        fmt(net) +
        " "+unit(o)+"</span></div><small>Discount " +
        fmt(amounts[1]) +
        " · Other refund " +
        fmt(amounts[2]) +
        " · Hold " +
        fmt(amounts[3]) +
        "</small>"
      );
    })
    .join("");
  $("breakdown").innerHTML =
    "<details open><summary>Lot payments before arbitration</summary><p>Green shows supplier payment, gold shows shelf-life discount, blue shows other refunds and purple shows disputes.</p>" +
    rows +
    "</details>";
}
function tile(label, value) {
  return (
    '<div class="tile"><small>' + label + "</small><b>" + value + "</b></div>"
  );
}
function dashboard() {
  const source = $("source").value;
  const currency=$("currency").value;
  const list = records.filter((r) => r.mode === source && (r.asset===undefined?"XLM":r.asset)===currency);
  const counts = [0, 0, 0, 0],
    totals = [0, 0, 0];
  let invalid = 0;
  const rows = list.map((r) => {
    let value;
    try {
      const s = calc(r, r.inspected ?? today());
      value = fmt(s.total);
      const values = reconcile(r, s);
      if (!r.stage) counts[0]++;
      else {
        counts[r.stage === 5 ? 3 : r.stage === 4 ? 2 : 1]++;
        values.forEach((v, i) => (totals[i] += v));
      }
    } catch {
      invalid++;
      value = "Check order";
    }
    return [r, value];
  });
  const sum = totals.reduce((a, b) => a + b, 0);
  $("scope").textContent =
    (source === "wallet"
      ? "Last known testnet balances. Refresh individual orders for current figures."
      : "Simulated balances in this browser. No real funds.") +
    " Drafts excluded from totals." +
    (invalid ? " Incomplete entries excluded: " + invalid : "");
  $("metrics").innerHTML =
    tile("Funded · "+currency, fmt(sum)) +
    tile("Paid to suppliers", fmt(totals[0])) +
    tile("Still in escrow", fmt(totals[2]));
  const colors = ["#18ac87", "#9675ff", "#f9bb63"];
  const first = sum ? (totals[0] * 100) / sum : 0,
    second = sum ? ((totals[0] + totals[1]) * 100) / sum : 0;
  const fill = sum
    ? "conic-gradient(#18ac87 0 " +
      first +
      "%,#9675ff " +
      first +
      "% " +
      second +
      "%,#f9bb63 " +
      second +
      "% 100%)"
    : "var(--edge)";
  $("distribution").innerHTML =
    '<div class="ring" style="background:' +
    fill +
    '"><div><b>' +
    (sum ? Math.round(second * 10) / 10 + "%" : "—") +
    '</b><small>Released</small></div></div><div class="legend">' +
    totals
      .map(
        (v, i) =>
          '<div class="line"><span><i style="background:' +
          colors[i] +
          '"></i>' +
          ["Supplier", "Refunded", "Held"][i] +
          "</span><output>" +
          fmt(v) +
          "</output></div>",
      )
      .join("") +
    "</div>";
  $("progress").innerHTML = counts
    .map(
      (n, i) =>
        '<div class="line">' +
        ["Draft", "In progress", "Disputed", "Closed"][i] +
        "<output>" +
        n +
        '</output></div><div class="track"><div style="width:' +
        (n * 100) / Math.max(1, list.length - invalid) +
        '%"></div></div>',
    )
    .join("");
  const visible = rows.filter(([r]) =>
    r.ref.toLowerCase().includes($("find").value.trim().toLowerCase()),
  );
  $("register").replaceChildren();
  for (const [r, value] of visible) {
    const el = document.createElement("button");
    el.className = "order";
    el.innerHTML =
      "<span>" +
      esc(r.ref) +
      "</span><span>" +
      labels[r.stage] +
      "</span><span>" +
      value +
      (value === "Check order" ? "" : " "+unit(r)) +
      "</span>";
    el.onclick = () => {
      o = r;
      render();
      location.hash = "orders";
    };
    $("register").append(el);
  }
  if (!visible.length) {
    $("register").textContent = "No matching orders. ";
    if (source === "wallet") {
      const link = document.createElement("a");
      link.href = "#proof";
      link.textContent = "Check a testnet example";
      $("register").append(link);
    } else $("register").append("Create an order or change the filter.");
  }
}
$("currency").onchange = dashboard;
$("source").onchange = dashboard;
$("find").oninput = dashboard;
$("create").onclick = () => {
  $("new").click();
  o.asset=$("currency").value;
  render();
  location.hash = "orders";
};
$("import").onclick = () => {
  $("cid").value=$("verifyId").value.trim();
  location.hash = "orders";
  $("lookup").hidden = false;
};
$("tour").onclick = () => {
  const r = make(records.length);
  r.stage = 2;
  r.tiers = [120, 180, 65, 85];
  r.rows[0].expires = iso(today() + Number($("daysLeft").value));
  r.rows[1].expires = iso(today() + 140);
  o = r;
  records.unshift(o);
  log("Local · Sample funded and invoiced for inspection");
  render();
  location.hash = "orders";
};
function route() {
  const view = ["overview", "orders", "proof"].includes(location.hash.slice(1))
    ? location.hash.slice(1)
    : "home";
  document.body.classList.toggle("landing", view === "home");
  $("connect").hidden = view !== "orders";
  sessionView();
  if (view !== "orders") $("walletStatus").hidden = true;
  document.title =
    "ACCORD · " +
    {
      home: "Procurement settlement",
      orders: "Orders",
      proof: "Verification",
      overview: "Dashboard",
    }[view];
  for (const k of ["home", "overview", "orders", "proof"])
    $(k).hidden = k !== view;
  document
    .querySelectorAll("#rail a")
    .forEach((a) => a.classList.toggle("current", a.hash === "#" + view));
  if (view === "overview") dashboard();

  if (view === "proof" && !$("autoPanel").hidden && !archived) evidence();
  document.documentElement.classList.remove("starting");
  window.scrollTo(0, 0);
}
let archived;
async function evidence() {
  try {
    archived ??= await (await fetch("/evidence.json",{signal:AbortSignal.timeout(8000)})).json();
    const [paid, refund, held] = archived.closed;
    $("proofBody").innerHTML =
      "<code>" +
      esc(archived.contract) +
      '</code><div class="figures">' +
      tile("Supplier · XLM", fmt(paid)) +
      tile("Buyer refund · XLM", fmt(refund)) +
      tile("Held · XLM", fmt(held)) +
      "</div>";
    $("proofBody").querySelector("code").replaceWith(keyChip(archived.contract));
    $("links").innerHTML = Object.entries(archived.transactions)
      .map(
        ([k, h], i) =>
          '<a target="_blank" rel="noopener" href="https://stellar.expert/explorer/testnet/tx/' +
          encodeURIComponent(h) +
          '">' +
          (i + 1) +
          " · " +
          esc(k) +
          "<code>" +
          esc(h.slice(0, 9)) +
          "…" +
          esc(h.slice(-7)) +
          "</code></a>",
      )
      .join("");
    $("proofNote").textContent =
      "Archived example · 10,000 test XLM. Check the current contract state to compare.";
  } catch {
    $("proofNote").textContent = "Archived split · 7,165 XLM paid · 2,835 refunded · 0 held. Timeline unavailable. Use the wallet receipts above.";
  }
}
$("verify").onclick = async () => {
  $("verify").disabled = true;
  $("viewLive").hidden = true;
  try {
    if (!archived) await evidence();
    if(!archived)return;
    $("proofNote").textContent =
      "Checking deployed code, participants and balances…";
    const live = await readOrder(archived.contract);
    if (
      unit(live) !== "XLM" || live.stage !== 5 ||
      JSON.stringify(live.balances) !== JSON.stringify(archived.closed) ||
      JSON.stringify(live.accounts) !== JSON.stringify(archived.accounts)
    )
      throw Error("Live order differs from the archived record.");
    $("proofNote").textContent =
      "Matched on Stellar testnet at ledger " +
      live.ledger +
      " · Participants, code and final balances confirmed.";
    $("viewLive").hidden = false;
  } catch (e) {
    $("proofNote").textContent = "Live check unavailable. " + e.message;
  } finally {
    $("verify").disabled = false;
  }
};
$("walletProof").onclick = () => {
  $("source").value = "wallet";
  $("currency").value = "XLM";
  location.hash = "orders";
  loadShared("CDBRF5GSYQ76GK2N7QSPXPNJEVJMBZ43TD2JLBJQPINOIBOCIR2UOOFF");
};
$("viewLive").onclick = () => {
  $("source").value = "wallet";
  location.hash = "orders";
  loadShared(archived.contract);
};
$("brand").onkeydown = (e) => {
  if (e.key === "Enter") location.hash = "home";
};
$("brand").onclick = () => (location.hash = "home");
function theme(dark) {
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  $("theme").innerHTML =
    '<svg viewBox="0 0 24 24">' +
    (dark
      ? '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1"/>'
      : '<path d="M21 14A9 9 0 0 1 10 3a9 9 0 1 0 11 11Z"/>') +
    "</svg>";
  localStorage.setItem("accord.theme", dark ? "dark" : "light");
}
theme(localStorage.getItem("accord.theme") === "dark");
$("theme").onclick = () =>
  theme(document.documentElement.dataset.theme !== "dark");
let frame=-1, timer;
const scenes=[
 ["1 / Agree","Both parties set the price at 1 USDC per box. The buyer funds escrow."],
 ["2 / Inspect","Nine boxes arrive. One is damaged and disputed. Eight qualify at the agreed rate."],
 ["3 / Confirm","The supplier confirms. One missing box and the shelf-life discount go back to the buyer."],
 ["4 / Arbitrate","The arbitrator awards 0.30 to the supplier and 0.70 to the buyer from the held USDC."],
 ["5 / Settled","All 10 USDC accounted for. See the separate recorded testnet order below."]];
const draw=()=>{
 const d=+$("daysLeft").value, rate=d<90?0:d<120?65:d<180?85:100;
 $("storyDays").textContent=d;
 $("sale").textContent=rate?"8 × 1 × "+rate+"%":"8 below minimum";
 $("pay").textContent=fmt(8*rate);
 $("back").textContent="1 missing + "+fmt(800-8*rate)+(rate?" discount":" rejected");
 $("returnAmt").textContent=fmt(900-8*rate);
 $("daysLabel").textContent=d+" days";
 $("pct").textContent=rate+"%";
 const values=frame===0||frame===1?[0,0,1000]:frame>=3?[8*rate+30,970-8*rate,0]:[8*rate,900-8*rate,100];
 $("demoStep").textContent=scenes[frame]?.[0]||"After confirmation";
 $("narrate").textContent=scenes[frame]?.[1]|| (rate?"Eight boxes paid at "+rate+"%. One missing, one disputed.":"All delivered boxes fall below the minimum. One remains disputed.");
 document.querySelectorAll("#flow i").forEach((el,i)=>el.style.width=values[i]/10+"%");
 document.querySelectorAll(".amounts b").forEach((el,i)=>{
   cancelAnimationFrame(el.anim);
   const start=performance.now(),from=Number(el.textContent),to=values[i]/100;
   function tick(now){
     const k=matchMedia("(prefers-reduced-motion: reduce)").matches?1:Math.min(1,(now-start)/350);
     el.textContent=(from+(to-from)*k).toFixed(2);
     if(k<1)el.anim=requestAnimationFrame(tick);
   }
   tick(start);
 });
 $("advance").hidden=frame<0||frame===4;
 $("play").textContent=timer?"Pause demo":frame===4?"Replay demo":frame<0?"Run the demo":"Resume demo";
};
function pauseDemo(){clearInterval(timer);timer=null;}
function advance(){frame++;if(frame===4)pauseDemo();draw();}
$("advance").onclick=()=>{pauseDemo();advance()};
$("play").onclick=()=>{
 if(timer)pauseDemo();
 else{
   if(frame===4||frame<0){frame=0;$("daysLeft").value=100;}
   timer=setInterval(advance,4200);
   if(innerWidth<850)$("play").scrollIntoView({block:"start"});
 }
 draw();
};
$("daysLeft").oninput=()=>{pauseDemo();frame=-1;draw()};
window.addEventListener("hashchange",()=>{pauseDemo();draw()});
const rolesDemo=[...document.querySelectorAll("#partiesDemo button")];
rolesDemo.forEach((btn,i)=>btn.onclick=()=>{
 rolesDemo.forEach(b=>b.setAttribute("aria-pressed",String(b===btn)));
 practiceView(i);
 $("authority").textContent=[
 "The hospital funds 10 USDC and signs the inspection. It can attach photos and flag damage. The buyer cannot release its own refund.",
 "The supplier invoices the order and signs the proposed split. Counter-evidence can accompany confirmation. It cannot reopen the agreed payments or freeze additional funds.",
 "The account chosen when the order was funded can divide only what remains in escrow between buyer and supplier. Here that’s 1 USDC. If an unconfirmed order escalates after seven days, the entire balance can be at stake. The arbitrator cannot pay themselves. Both parties can also jointly settle through the contract."
 ][i];
});

$("certificate").onclick=()=>$("receipt").showModal();
draw();
$("paper").onclick=()=>window.print();
window.onhashchange = route;
route();
$("pdf").onclick = () => withReport(async () => {
  const { download } = await import("./report.mjs");
  await download(structuredClone(o));
});

import { fingerprint, verifyEvidence } from "./evidence.mjs";
function evidencePanel(){
  const panel=$("filesPanel"), wallet=o.mode==="wallet";
  panel.hidden=o.stage<2;
  panel.replaceChildren();
  if(panel.hidden) return;
  function add(tag,text){
    const el=document.createElement(tag);
    el.textContent=text;
    panel.append(el);
    return el;
  }
  add("h3","Inspection evidence");
  add("p","Keep the originals and share them privately. Only SHA-256 fingerprints are saved. A match checks file contents, not delivery quality.");
  const step=[,, "inspect","confirm"][o.stage];
  if(step && !o.pending && !o.receipts?.[step]){
    add("strong",step==="inspect"?"Buyer · Attach inspection photos or certificates":"Supplier · Accept the split or attach counter-evidence");
    if(step==="confirm") add("p","Confirming still releases the agreed amounts. Only units already marked disputed stay in escrow. If you disagree with the split, do not confirm.");
    add("p","Optional · Up to 8 files, 10 MiB each. "+(wallet?"Your next action signs a public Manage Data entry first, increasing the account reserve for a new entry. Settlement needs a separate signature. The entry persists even if you cancel settlement.":"Local simulation only."));
    const input=add("input","");
    input.type="file"; input.multiple=true; input.accept="image/*,application/pdf";
    input.id="attachments";
    input.setAttribute("aria-label","Attach evidence");
    input.onchange=async()=>{
      if(!input.files.length || busy) return;
      lock(true);
      const target=o;
      try{
        const hash=await fingerprint([...input.files]);
        if(target!==o) return;
        (o.roots??={})[step]=hash;
        save(); render();
      }catch(e){input.value="";$("message").textContent=e.message;}
      finally{lock(false);}
    };
    if(o.roots?.[step]){
      add("button","Remove attachment").onclick=()=>{delete o.roots[step];save();render();};
    }
  }
  for(const action of ["inspect","confirm"]){
    const root=o.roots?.[action], tx=o.receipts?.[action];
    if(!root && (!wallet || o.stage<(action==="inspect"?3:4))) continue;
    add("h4",action==="inspect"?"Buyer inspection":"Supplier response");
    if(root) add("p",(wallet?(tx?"Recorded":"Unsigned"):"Local")+" · "+root);
    if(tx) add("p","Transaction · "+tx);
    const details=add("details","");
    const summary=document.createElement("summary");
    summary.textContent=wallet?"Verify files against a Stellar receipt":"Check original files";
    details.append(summary);
    const id=add("input","");
    id.placeholder="Evidence transaction hash";id.value=tx||"";id.hidden=!wallet;
    const files=add("input","");
    files.type="file";files.multiple=true;files.setAttribute("aria-label","Original files");
    const check=add("button","Verify files"), result=add("p","");
    result.role="status";
    details.append(id,files,check,result);
    id.oninput=files.onchange=()=>result.textContent="";
    check.onclick=async()=>{
      const order=o, hash=id.value.trim();
      result.textContent="Checking…";
      check.disabled=id.disabled=files.disabled=true;
      try{
        const candidate=await fingerprint([...files.files]);
        if(wallet) await verifyEvidence(StellarSdk,order,action,hash,candidate);
        if(root && root!==candidate) throw Error("Files differ from the saved fingerprint.");
        result.textContent=wallet?"Match · Signed for this order on Stellar Testnet.":"Match · Local fingerprint only.";
      } catch(e){result.textContent=e.message;}
      finally{check.disabled=id.disabled=files.disabled=false;}
    };
  }
}
$("usdcProof").onclick=()=>{
  $("source").value="wallet";
  $("currency").value="USDC";
  location.hash="orders";
  loadShared("CCFU24YBTOR7V4GE3HSRK4AF5CBI3AEY3L4O35QRLIFPEE4H5S3GSCOW");
};

// The rehearsal has its own state and never opens a signing session.
const tasks=[
 [0,"Fund 10 USDC","10 boxes at 1 USDC each. No funds released."],
 [1,"Issue invoice","10 USDC in escrow. Invoice the agreed price."],
 [0,"Submit inspection","Nine received. Eight eligible at 65%, one damaged and disputed."],
 [1,"Confirm split","Release 5.20 to the supplier, refund 3.80 and retain 1.00 for review."],
 [2,"Resolve dispute","Divide only the remaining 1 USDC."]
];
let practiceStage=0, viewer=0;
function practiceView(index){
 viewer=index;
 const task=tasks[practiceStage], award=Number($("awardPractice").value);
 const allowed=task && index===task[0];
 $("decision").hidden=!(allowed && practiceStage===4);
 $("roleTask").textContent=task?rolesDemo[task[0]].textContent+" · "+task[1]:"Order settled";
 $("roleStatus").textContent=task?task[2]+(practiceStage===4?" Supplier "+fmt(award)+" · Buyer "+fmt(100-award):""):
 "Supplier "+fmt(520+award)+" · Buyer "+fmt(480-award)+" · Held 0.00 USDC";
 $("roleAction").hidden=!task;
 $("roleAction").textContent=task?(allowed?task[1]:"Switch to "+rolesDemo[task[0]].textContent):"";
}
$("awardPractice").oninput=()=>practiceView(viewer);
$("resetPractice").onclick=()=>{practiceStage=0;$("awardPractice").value=30;rolesDemo[0].click()};
$("roleAction").onclick=()=>{
 const task=tasks[practiceStage];
 if(!task)return;
 if(task[0]!==viewer)return rolesDemo[task[0]].click();
 practiceStage++;
 practiceView(viewer);
};
rolesDemo[0].click();
["Escrow","Inspection","Confirmation","Arbitration","Settlement"].forEach((label,i)=>{
 const btn=document.createElement("button");
 btn.textContent=label;
 btn.onclick=()=>{
   for(const el of $("explore").children)el.setAttribute("aria-pressed",String(btn===el));
   $("exampleStep").textContent=scenes[i][1]+" "+["10.00 held","10.00 still held","9.00 released","1.00 allocated","5.50 paid · 4.50 refunded · 0 held"][i]+" USDC";
 };
 $("explore").append(btn);
 if(!i)btn.click();
});
function publicLink(id){
 const url=new URL("/",location.origin);
 url.searchParams.set("verify",id);
 return url.href+"#proof";
}
function settlement(order){
 const s=calc(order,order.inspected??today()), amounts=reconcile(order,s);
 const hold=order.escalated?s.total:s.held;
 const result=order.stage!==5?(order.stage===4?"Resolution pending":"Awaiting agreement"):
 hold?"Final allocation of held funds · "+fmt(order.award)+" to supplier · "+fmt(hold-order.award)+" to buyer":"No disputed balance";
 return '<h3>'+esc(unit(order))+' · '+(order.stage===5?"Closed":"Open")+'</h3><div class="facts">'+
 ["Funded","Supplier","Buyer refund","Held"].map((label,i)=>tile(label,fmt([s.total,...amounts][i]))).join("")+
 '</div><p>'+result+'</p>';
}
function showReceipt(order){
 const wallet=order.mode==="wallet";
 if(order.stage!==5)throw Error("Only a closed order has a final certificate.");
 $("printBody").innerHTML='<small>ACCORD / '+(wallet?"Stellar Testnet · ledger "+Number(order.ledger):"Local simulation · no on-chain payment")+
 '</small><h2>Settlement certificate</h2>'+settlement(order);
 if(wallet){
   const link=publicLink(order.contract);
   const qr=qrcode(0,"M");
   qr.addData(link);qr.make();
   const rows=["Contract","Buyer","Supplier","Arbitrator"].map((role,i)=>'<p>'+role+'<br><code>'+esc([order.contract,...order.accounts][i])+'</code></p>');
   $("printBody").insertAdjacentHTML("beforeend",rows.join("")+'<a href="'+esc(link)+'">'+qr.createSvgTag({cellSize:3,margin:12})+'<br>Scan to recheck the contract on Stellar Testnet</a>');
 }
 for(const el of $("printBody").querySelectorAll("code"))el.replaceWith(keyChip(el.textContent));
 $("liveReceipt").showModal();
}
$("liveCert").onclick=()=>withReport(()=>showReceipt(o));
let checkIndex=0;
$("verifyId").oninput=()=>{checkIndex++;$("verified").replaceChildren();$("checkId").disabled=false};
$("verifyForm").onsubmit=async e=>{
 e.preventDefault();
 const id=$("verifyId").value.trim(),token=++checkIndex, panel=$("verified");
 $("checkId").disabled=true;
 panel.innerHTML='<p class="checking">Reading the Stellar Testnet ledger…</p>';
 let timeout;
 try{
   const data=await Promise.race([readOrder(id),new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Error("Ledger request timed out. Please retry.")),20000)})]);
   if(token!==checkIndex)return;
   if(data.contract!==id||data.mode!=="wallet")throw Error("Unexpected contract response.");
   panel.innerHTML='<p class="pass">Verified on Stellar Testnet · Ledger '+Number(data.ledger)+'</p>'+settlement(data)+
     '<a href="'+esc(publicLink(id))+'">Share this order</a> · <a target="_blank" rel="noopener" href="https://stellar.expert/explorer/testnet/contract/'+id+'">Stellar Expert</a>';
   panel.append(document.createElement("br"),keyChip(id));
   if(data.stage===5){
     const button=document.createElement("button");
     button.textContent="Settlement certificate";
     button.onclick=()=>showReceipt(data);
     panel.append(document.createElement("br"),button);
   }
 }catch(err){
   if(token===checkIndex)panel.textContent="Unable to verify. "+err.message+" Check the ID and retry. Testnet records can expire.";
 }finally{
   clearTimeout(timeout);
   if(token===checkIndex)$("checkId").disabled=false;
 }
};
$("sampleId").onclick=()=>{
 $("verifyId").value="CCFU24YBTOR7V4GE3HSRK4AF5CBI3AEY3L4O35QRLIFPEE4H5S3GSCOW";
 $("verifyForm").requestSubmit();
};
const linkId=new URLSearchParams(location.search).get("verify");
if(linkId && location.hash==="#proof"){
 $("verifyId").value=linkId;
 $("verifyForm").requestSubmit();
}
if("IntersectionObserver" in window){
 const observer=new IntersectionObserver(entries=>entries.forEach(({target,isIntersecting})=>{
   if(isIntersecting){target.classList.remove("entering");observer.unobserve(target)}
 }));
 document.querySelectorAll(".chapter,.pair,.journey").forEach(el=>{el.classList.add("entering");observer.observe(el)});
}

const receiptTabs=[...document.querySelectorAll("#receiptsNav button")];
receiptTabs.forEach((tab,i)=>{
 tab.onclick=()=>{
   for(const button of receiptTabs){
     button.setAttribute("aria-selected",String(button===tab));
     button.tabIndex=button===tab?0:-1;
     $(button.getAttribute("aria-controls")).hidden=button!==tab;
   }
   if(tab.id==="autoTab"&&!archived)evidence();
 };
 tab.onkeydown=e=>{
   const next={ArrowLeft:(i+2)%3,ArrowRight:(i+1)%3,Home:0,End:2}[e.key];
   if(next===undefined)return;
   e.preventDefault();receiptTabs[next].focus();receiptTabs[next].click();
 };
});
