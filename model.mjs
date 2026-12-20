export const today = () => Math.floor(Date.now() / 86400000);
export const iso = (d) => new Date(d * 86400000).toISOString().slice(0, 10);
export const sample = () => ({
  minimum: 90,
  award: 40000,
  rows: [
    ["Gloves", 1000, 500, 950, 50, 0, 240],
    ["Strips", 500, 600, 500, 100, 100, 180],
    ["Gauze", 200, 1000, 190, 10, 0, 365],
  ].map(([sku, q, p, received, damage, dispute, days]) => ({
    sku,
    q,
    p,
    received,
    damage,
    dispute,
    expires: iso(today() + days),
  })),
});
export function policy(o) {
  const m = o.minimum;
  const values = o.tiers ?? [m, m, 100, 100];
  if (
    !Array.isArray(values) ||
    values.length !== 4 ||
    !values.every(Number.isSafeInteger)
  )
    throw Error("Invalid pricing policy.");
  const [mid, full, lo, hi] = values;
  if (!(
    m <= mid &&
    mid <= full &&
    full <= 7300 &&
    lo >= 1 &&
    lo <= hi &&
    hi <= 100
  ))
    throw Error(
      "Check shelf-life thresholds and increasing payment rates (1–100%).",
    );
  return [m, ...values];
}
export function calc(o, day = today()) {
  unit(o);
  const int = (v, max, min = 0) =>
    Number.isSafeInteger(v) && v >= min && v <= max;
  if (
    !int(o.minimum, 3650) ||
    !Array.isArray(o.rows) ||
    !o.rows.length ||
    o.rows.length > 24
  )
    throw Error("Enter 1–24 lots and a minimum of 0–3650 days.");
  const [minimum, mid, full, lo, hi] = policy(o),
    rates = [];
  let discount = 0;
  const seen = new Set();
  let total = 0,
    paid = 0,
    held = 0;
  const report = o.rows.map(
    ({ sku, q, p, received, damage, dispute, expires }) => {
      if (typeof sku !== "string" || !/^\w{1,24}$/.test(sku) || seen.has(sku))
        throw Error(
          "Use distinct lot IDs with 1–24 letters, digits or underscores.",
        );
      seen.add(sku);
      if (
        !int(q, 100000, 1) ||
        !int(p, 1000000, 1) ||
        !int(received, q) ||
        !int(damage, received)
      )
        throw Error(
          "Check price, quantity, received and damaged units for " + sku,
        );
      const expiry = Date.parse(expires + "T00:00:00Z") / 86400000;
      if (!int(expiry, 3000000) || iso(expiry) !== expires)
        throw Error("Check expiry for " + sku);
      const r = expiry - day < o.minimum ? received : damage;
      if (!int(dispute, r))
        throw Error("Disputed units exceed rejections for " + sku);
      total += q * p;
      const days = expiry - day,
        rate = days < minimum ? 0 : days < mid ? lo : days < full ? hi : 100;
      rates.push(rate);
      const face = (received - r) * p,
        net = Math.floor((face * rate + 50) / 100);
      discount += face - net;
      paid += net;
      held += dispute * p;
      return [received - r, r, dispute, expiry];
    },
  );
  if (total > 1000000)
    throw Error("Testnet demo limit is 10,000 units per order.");
  return {
    total,
    paid,
    held,
    rates,
    discount,
    refund: total - paid - held,
    report,
  };
}
export function validate(o) {
  const s = calc(o);
  if (!Number.isSafeInteger(o.award) || o.award < 0 || o.award > s.held)
    throw Error("Award must fall within the hold.");
  return s;
}

// All amounts are integer hundredths of the selected asset.
export function reconcile(
  order,
  raw = calc(order, order.inspected ?? today()),
) {
  const { stage, award, escalated, mode } = order;
  if (!Number.isInteger(stage) || stage < 0 || stage > 5)
    throw Error("Unknown order stage.");
  const s = escalated
    ? { ...raw, paid: 0, refund: 0, held: raw.total, discount: 0 }
    : raw;
  if (
    stage === 5 &&
    (!Number.isSafeInteger(award) || award < 0 || award > s.held)
  )
    throw Error("Final award exceeds the hold.");
  const a = stage === 5 ? award : 0;
  const amounts =
    stage < 4
      ? [0, 0, stage ? s.total : 0]
      : [
          s.paid + a,
          s.refund + (stage === 5 ? s.held - a : 0),
          stage === 5 ? 0 : s.held,
        ];
  if (mode === "wallet" && stage) {
    const mismatch =
      order.needsRefresh ||
      !order.ledger ||
      !order.contract ||
      !Array.isArray(order.balances) ||
      order.balances.length !== 3 ||
      amounts.some((v, i) => v !== order.balances[i]);
    if (mismatch)
      throw Error(
        "Balance snapshot unavailable or inconsistent. Refresh from Stellar before continuing.",
      );
  }
  return amounts;
}

// Local references and activity notes are deliberately excluded.
export function checkFinal(cached, live) {
  const fields = o => [
    unit(o), o.contract, o.accounts, policy(o), o.inspected, !!o.escalated,
    o.rows.map(r => [r.sku,r.q,r.p]),
    o.inspected ? calc(o,o.inspected).report : null,
    o.award, reconcile(o)
  ];
  if (cached.stage !== 5 || live.stage !== 5 || live.mode !== "wallet" ||
      !Number.isSafeInteger(live.ledger) || live.ledger < cached.ledger ||
      JSON.stringify(fields(cached)) !== JSON.stringify(fields(live)))
    throw Error("Settlement differs from Stellar. Refresh before exporting.");
}

// Old ACCORD records predate asset selection and always used native XLM.
export const issuer = "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5";
export function unit(order) {
  const code = order.asset === undefined ? "XLM" : order.asset;
  if (code !== "XLM" && code !== "USDC") throw Error("Unsupported testnet asset.");
  return code;
}
export function tokenId(S, order) {
  const token = unit(order) === "XLM" ? S.Asset.native() : new S.Asset("USDC",issuer);
  return token.contractId(S.Networks.TESTNET);
}
export function identify(S, id) {
  for (const asset of ["XLM","USDC"]) if (tokenId(S,{asset})===id) return asset;
  throw Error("Unrecognized testnet token contract.");
}
