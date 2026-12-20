# ACCORD 1.1.0 · Contract review

20 December 2026 · Internal review · Stellar Testnet only

Scope covers [contract source](src/lib.rs), [Rust tests](src/tests.rs), [client accounting](model.mjs), [ledger recovery](recover.mjs) and [signing](wallet.mjs). The 1.1.0 web release uses the unchanged Rust package 0.3.0. This review provides no independent assurance or approval for real funds.

## Who can change an order?

| Action | Required authority | Guard and effect |
| --- | --- | --- |
| Fund | Buyer | One initialization per instance. The first funding call chooses three distinct addresses, asset, lots and policy. The supplier and arbitrator do not sign this selection. |
| Invoice | Supplier | Requires funded phase and exact total. |
| Inspect | Buyer | Requires invoiced phase. One tuple per lot. Accepted plus rejected cannot exceed ordered units. Disputed units are a subset of rejected units. |
| Confirm | Supplier | Requires inspected phase and the exact stored report. Pays uncontested amounts using the inspection ledger day. |
| Escalate | Any caller | At or after 604,800 seconds from funding, before confirmation only. Moves the entire order to resolution without paying anyone. |
| Resolve | Named arbitrator | Can divide the remaining hold between the two original trading parties. |
| Mutual | Buyer and supplier together | Alternative allocation of the same hold. Requires separate signing tooling. |

Deployment alone does not establish the intended parties. Check the funded order's addresses, token and policy before signing. The browser's role switcher does not grant authority.

## Accounting and duplicate actions

For each lot, let q be ordered units, a accepted units, d disputed units, u unit price and P the discounted payment on accepted units.

- Supplier receives P. Discounted lots round to the nearest hundredth of a token, halves up, once per lot for the supported seven-decimal assets.
- Buyer receives (a × u − P) + (q − a − d) × u.
- The hold is d × u. Adding all three terms yields q × u.

The contract checks funded = paid + refunded + held on each save. Allocation is bounded by the current hold. A zero hold closes the order. Internal conservation assumes the selected token actually transfers as requested. The browser checks supported assets. The contract accepts an asset address without enforcing that list.

Funding requires an unused instance. Later actions check the stored phase. After confirmation, the same report cannot pay twice. After closure, neither resolution path accepts another award. This protects a single order instance. Separate contracts can represent the same business purchase. A lost network response should be reconciled by transaction hash before starting another order.

## Mainnet blockers

1. **Settlement availability.** One arbitrator can choose any split of the hold. The seven-day deadline enables escalation, never an automatic refund. A silent judge and parties unable to agree can leave funds held indefinitely. Define an appeal or timeout policy and implement joint signing in the app.
2. **Asset and payout controls.** Restrict token contracts on chain. Test trustline capacity, account authorization changes, transfer failures and recovery before accepting funds. Monitor contract storage lifetime and restoration.
3. **Physical evidence and privacy.** People attest to delivery. Separate signed account-data entries can persist after cancelled settlement, be replaced or be removed. They are outside the contract's payment rules. Preserve transaction IDs, keep originals private and use synthetic data only.
4. **Independent assurance.** Obtain an external review, reproduce the deployed build, test signer-specific failures and recovery with real wallet extensions, and establish operational and jurisdiction-specific controls.

## Checks and limits

The existing compiled Rust test executable passed all ten tests in this review. Cargo was unavailable locally, so this was a rerun of an existing build. The suite uses mocked authorization and covers missing approvals, invalid invoices and inspections, rounding, date boundaries, replayed confirmation and resolution, joint settlement and deadline bounds. It does not establish all wrong-signer combinations or end-to-end wallet behavior. Add explicit tests for individual missing joint signatures, duplicate funding, duplicate inspection and token-transfer rollback.

To repeat from source, run `cargo test --locked`. For the client, run `npm ci`, `npm test`, `npm run web` and `node --test setup.test.mjs`. The checked-in Wasm SHA-256 is `00fddf2a5e69e7468f8ee7cca4ce4e43e09bc64d3ce9d128c7c792716cbfa51a`. No contract or Wasm changes were made for this review.
