# ACCORD v0.5 · Internal review, 19 December 2026

**Decision** — Suitable for a testnet demonstration with synthetic data. Production use remains out of scope. This is a developer review of v0.4 (c75ddc1), not independent assurance. The review covered settlement arithmetic, authorization tests, browser state, wallet transaction handling and evidence consistency. No real accounts or customer records were used.

## Findings and fixes

| Priority | Finding | Resolution and evidence |
| --- | --- | --- |
| High | An interrupted refresh could leave the closed order and dashboard using different amounts. A simulated stale record showed 8,700 paid in the order and zero paid on the dashboard. | The order, exports and totals require a consistent snapshot. A mismatch blocks report controls and excludes that record from portfolio totals. Refresh from Stellar rehydrates it. Reproduced with a synthetic browser fixture in test_audit.py. |
| High | A network interruption after broadcasting but before the RPC response could lose the pending transaction reference. | Save the locally calculated hash before sending. Checking a pending hash now works without a new signature. The mock test lost the RPC response, then recovered with one send and one signature. If the network never received it, the hash may remain unresolved. No automatic resend. |
| Medium | A recovered wallet order did not include the local upload cache and could ask for another Wasm upload even though an instance existed. | Reuse the deployed contract ID. The recovery test signs only the invoice. |
| Medium | Replay checking previously divided by 100,000 before comparison, discarding smaller fractions. | Compare exact base units with integer expectations before conversion. A live 0.40 test XLM case confirms half-up rounding of 0.195 to 0.20. See rounding-evidence.json. |
| Medium | A pre-inspection escalation could display placeholder quantities as received. | Hide placeholder lots on escalation without inspection and omit the inspection from the JSON report. PDF distinguishes full escalation from normal settlement. |

## Test evidence

- Rust tests verify role authorization requirements, failed-call state preservation, replay rejection, invalid invoices, inspection limits, exact deadline, all-missing delivery, tier boundaries and bilateral settlement. Some tests mock successful authorizations.
- JavaScript tests include 30,000 deterministic model comparisons against a BigInt formula and 1,024 conservation cases. These are browser-model checks, not 30,000 on-chain transactions.
- Testnet trial used four units at 0.10 each, three accepted at 65% and one disputed. Supplier received 0.20 immediately. The buyer received 0.10 and 0.10 was held. An award of 0.03 left the supplier with 0.23 and buyer with 0.17.
- Browser tests cover local settlement, testnet recovery, dashboard, small screens and exports. PDF checks include a single page and a 24-lot, three-page example.
- See README.md for commands. The two evidence files contain public testnet references. RPC history expires and ledger data may be archived.

## Remaining risk

1. A real extension and independent signers have not been exercised. The Freighter adapter logs a deprecation warning. An actual wallet signing session remains a release gate for any claim of verified extension support.
2. The first funder controls the initial terms. The UI handles native test XLM and two decimals. Other valid contract-level assets or precisions may be unsupported in recovery.
3. Financial snapshots are local records. An internally consistent old snapshot can be out of date. Refresh before use. Local reports cannot prove real deliveries, prove authenticity or replace independent verification.
4. A missing arbitrator can delay settlement indefinitely if the parties cannot cooperate. Mutual authorization requires tooling outside the browser UI. No production recovery, data privacy or long-term storage plan is provided.
5. Only compatible contracts can be recovered. Unsent drafts, local events and pending deployment state remain in the original browser. Keep the original installation for any unfinished orders.
