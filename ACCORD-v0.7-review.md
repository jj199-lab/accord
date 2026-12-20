# ACCORD competition review
19 December 2026 · Baseline 7a29a97 · Testnet only

**Verdict — Ready for a supervised demonstration. Submission evidence remains incomplete.** This is a first-party engineering review. No independent auditor or procurement customer has signed off.

## What changed

| Priority | Observation | Handling in 0.7 |
|---|---|---|
| High | A locally consistent cached settlement could be exported even if its recipients differed from the ledger. | Final wallet PDFs, JSON downloads and the app Print button read the ledger again. Changes to parties, contract, terms, inspection, award or reconciled amounts stop export. An older ledger or unavailable RPC also stops it. |
| Medium | The stale-record browser test used accord.v5 while the app stored accord.v6. | Fixed the test key and preserved v0.6 browser storage. Added a separate test for a changed supplier with unchanged amounts. |
| Medium | A seven-day timeout escalates the whole unsettled order. It does not release funds automatically. | Disclose in the demo. Resolution needs the arbitrator or both parties. Mutual settlement is contract-only. If neither route is available, funds can remain held. |
| Medium | A recovered rejection below minimum shelf life cannot distinguish damage from expiry. | Describe these units as rejected. Physical condition and expiry are supplied by people. The contract enforces agreed calculations and authorizations. |
| Open | Real wallet extension prompts and account changes remain untested. | With three funded testnet accounts, reject one signing request, check that no stage advances, then sign as buyer, supplier, buyer, supplier and arbitrator. Reopen by contract ID in a second profile and compare final balances. |

The app's local references and notes remain local. A PDF is a snapshot. Verify the contract ID independently. Browser-native print shortcuts, screenshots and edited files are outside the export checks. Earlier draft exports and dashboard totals can still reflect local data.

## Reproducible evidence

- Rust contract unchanged. 10 tests passed with cargo test --locked, covering permissions, replay, deadlines, precision, bilateral exit and resolution bounds. The save function asserts that paid plus refunded plus held equals funded. No formal proof was performed.
- npm test passed 16 checks. The client test stepped through 60,001 ordinary awards and 1,000,001 full escalation awards in hundredths of XLM for the sample order. These are model checks, not separate Stellar transactions.
- npm run web built the static files. Run test_ui.py, test_studio.py, test_audit.py and test_final.py using Python Playwright with Chromium. All four passed locally, including 390px width checks and simulated ledger changes. Mobile checks used emulation.
- Testnet recovery at ledger 6331128 matched evidence.json (7,165 supplier, 2,835 buyer, zero held) and signing-proof.json (5.50 supplier, 4.50 buyer, zero held). Earlier signing used disposable keys. This review read the two existing contracts. Testnet resets can invalidate archived lookups.

## Competition assessment

| Criterion | Evidence and next action |
|---|---|
| Working product | Lead with the guided inspection. Show the separate live check on the 10,000 test XLM order. Avoid implying that local edits moved funds. |
| Innovation | Trustless Work already offers escrow with dispute resolution. Demonstrate the procurement rule instead. On a 4,500 XLM accepted lot, 100 days at 65% pays 2,925 and returns 1,575. At 180 days the full 4,500 is payable. Show a disputed unit separately. |
| Market fit | No buyer validation in this package. Ask a procurement lead how they handled their last short-dated delivery, who approved a credit and how many days the undisputed invoice waited. Ask a supplier whether they would accept preset shelf-life tiers. Record objections and actual timings before claiming savings. |
| Code quality | Source, CI, run instructions and test evidence are included. Select an open-source license and publish a public repository before submission. Verify a clean clone and record the exact commit. |

## Submission checks

The secondary listing calls for open source, Stellar deployment and clear run instructions. The package has run instructions and testnet evidence. Repository publication, license, registration, final form requirements and exact cutoff time remain unconfirmed. Target December 28 for readiness ahead of the reported December 29 deadline. A short walkthrough is recommended. Its mandatory status could not be verified.

- [Official event page](https://dorahacks.io/hackathon/stellar-hacks-full-orbit/detail) was inaccessible during review.
- [CompeteHub event summary](https://competehub.dev/en/competitions/dorahacksstellar-hacks-full-orbit) supplied the provisional rubric.
- [Rise In listing](https://www.risein.com/programs/stellar-hacks-full-orbit) lists December 29.
- [Trustless Work documentation](https://docs.trustlesswork.com/trustless-work/api-rest/deploy) describes escrow roles.
