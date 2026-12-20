# ACCORD v0.3 engineering review

Scope covers the previous v0.2 contract, client and scripted testnet driver. This is a developer review, not an independent security audit.

| Finding | Change | Remaining limitation |
| --- | --- | --- |
| A browser could display stale state after another signer acted | The server reads the deployed contract instance from Stellar RPC, compares the Wasm hash with the bundled binary, checks the native asset, and verifies the balance split. The wallet path checks the expected phase, participants, order and submitted report before new signatures. | Users must refresh. Off-chain notes and local history are not replicated. |
| Missing arbitrator could leave an order permanently held | Added mutual settlement with explicit buyer and supplier authorization and a seven-day escalation control for unfinished orders. | Mutual settlement needs a multi-auth client outside this UI. No unilateral release if both cooperation and arbitration fail. |
| Day boundaries could change pricing between inspection and confirmation | Store UTC inspection ledger day. Apply the reserved policy to that day at confirmation. Reject replay if calculated financials change. | A date entered by a receiving officer is an attestation, not verified physical provenance. |
| Rounding could differ by item | Both implementations round half up once per lot in hundredths of XLM. Test boundary prices include 0.065 and 0.085 XLM. | No conversion to fiat or restitution of fees. |
| Recovery could mislabel expiry rejection as physical damage | Mark damage as unknown for recovered short-dated lots. | The original count of damaged units in a rejected batch is not on chain. |

## Before production

Use atomic initialization and restrict asset and participant types on chain. The current funder chooses the roles and token. The interface supports only native test XLM and standard G accounts. Contract instance data and wallet addresses are public. The contract does not manage perpetual storage rent, regulatory checks, physical verification, or unavailable signers. The UI trusts its local server, packaged Wasm and configured testnet RPC. A local JSON report is not independent proof. Confirm network transactions separately.

## Verification

Run cargo test --locked, npm test and python test_ui.py. RECOVER=1 enables a fresh browser context reading the recorded order. LIVE=1 adds a new disposable-account replay. Neither test substitutes for a real extension session with independent users.
