# ACCORD 1.1 · Procurement settlement on Stellar

A hospital orders gloves. The shipment arrives with only 90 days of shelf life remaining. Should the supplier receive full payment?

In this illustrative order, both sides agreed to 65% at 90 days. On 4,500 of accepted goods the supplier gets 2,925 and the buyer gets 1,575 back. Only contested units remain in escrow after confirmation. People attest to the delivery. Soroban enforces their agreed calculation.

[Open ACCORD](https://accord-stellar-desk.hummingchinchilla8.chatgpt.site/) · [Verify a settlement](https://accord-stellar-desk.hummingchinchilla8.chatgpt.site/#proof)

## Verify without a wallet

[Check the recorded USDC order](https://accord-stellar-desk.hummingchinchilla8.chatgpt.site/?verify=CCFU24YBTOR7V4GE3HSRK4AF5CBI3AEY3L4O35QRLIFPEE4H5S3GSCOW#proof) or paste another ACCORD contract ID in Verification. The verifier checks the deployed code and reconciles the contract balances. It reads the current contract state, which does not distinguish a joint resolution from an arbitrator decision. Testnet data can expire.

Closed orders have a one-page settlement certificate. Its QR code reopens the verifier on the originating host. Use the public site to share externally. Practice certificates are labeled simulations. For a walkthrough, select each signer in the homepage practice panel and adjust the final award. No wallet opens.

## Three-account wallet run · USDC

The buyer funded 10 test USDC. Nine of ten boxes of gloves arrived, including one disputed unit. Eight accepted units earned 65% each under the shelf-life rule. Confirmation paid 5.20 to the supplier and returned 3.80 to the buyer. Arbitration split the last 1.00 into 0.30 and 0.70. Final balances were **5.50 paid, 4.50 refunded, zero held**.

[Seven transactions](ACCORD-USDC-receipt.md) · [USDC settlement data](ACCORD-USDC-evidence.json) · v0.8, before file evidence

## Inspection evidence in 0.9

At inspection, choose up to eight photos or PDFs. At confirmation, the supplier can attach counter-evidence before accepting the split. Confirmation releases uncontested amounts. If the split is wrong, stop before confirming. Counter-evidence alone cannot create a dispute or freeze a payment.

Keep originals private and share them directly with the reviewer alongside the order ID and evidence transaction hash. Open the order, expand **Verify files against a Stellar receipt**, paste that hash and select the original set. The app checks a successful Horizon testnet transaction, its hash, source account, order key and fingerprint. Testnet history may expire. The PDF and JSON carry locally saved evidence references. Reopening by contract alone requires the transaction hashes separately.

One file uses SHA-256 of its bytes. For multiple distinct files, sort the lowercase SHA-256 hex strings, join with LF, prefix with `ACCORD/1\n` (one LF after 1), and SHA-256 the UTF-8 result. Names and file order are ignored. Use synthetic files only. Public hashes can reveal whether someone has a matching file.

The buyer and supplier each sign a separate Stellar Manage Data transaction with key `AC:` plus the contract ID and a 32-byte value. A new entry increases the account reserve. Its owner can replace or remove it. Keep the historical transaction ID. The entry can survive cancelled settlement and can be signed independently of inspection. The unchanged Soroban contract does not require evidence or judge physical accuracy. A receipt proves an account committed those bytes for an order, without proving when the goods arrived or that the arbitrator reviewed them.

[Evidence test run](evidence-run.json) used disposable signers and fixed 32-byte test values on Stellar Testnet. Run `node verify-evidence-run.mjs` to check both entries against Horizon while available. This XLM test closed at 5.50 paid, 4.50 refunded and zero held. Browser file hashing and changed-file rejection are tested separately in `test_ui.py`.

## Three-account wallet run · XLM

On December 20, 2026, the buyer, supplier and arbitrator completed seven transactions using Varial on Stellar Testnet. The buyer funded 10 test XLM. Confirmation released 9 XLM before arbitration, leaving only 1 XLM in dispute. The final split was 5.50 to the supplier and 4.50 to the buyer. The contract closed with zero held. The network records the three source accounts. The wallet interface was observed during the test.

[Settlement receipt and transaction links](ACCORD-testnet-receipt.md) · [Machine-readable evidence](ACCORD-testnet-evidence.json)

## Testnet assets in 0.8

Open Orders and click **10 USDC trial** to make a fresh wallet draft. Connect the buyer, enter the supplier and arbitrator public addresses and click **Check accounts**. This reads public account details from Stellar Horizon without requesting a signature. Follow the instructions in each stage. Record the contract ID after funding. The wallet path reloads data from Stellar, so enter the actual inspection values and award when prompted. For an offline rehearsal, switch Order mode to Practice without a wallet before funding.

Choose **Settlement asset** on a new order. Practice without a wallet works without a wallet for both assets. The dashboard separates currencies. XLM is the default for legacy records and the only asset for the disposable replay. The hosted demo supports both assets.

For a wallet order, fund three separate testnet accounts with [test XLM](https://lab.stellar.org/account/fund) for fees and reserves. Use [Enable test USDC](https://accord-stellar-desk.hummingchinchilla8.chatgpt.site/setup.html) with each of the buyer and supplier wallets to add a USDC trustline to the exact issuer below. Use the [Circle faucet](https://faucet.circle.com) on Stellar Testnet to fund the buyer. Use only public addresses. These assets have no monetary value.

- [Stellar setup reference](https://developers.stellar.org/docs/build/agentic-payments/x402/quickstart-guide)
- Test issuer `GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5`
- Stellar asset contract `CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA`

Use Testnet wallets and repeat the manual test below with USDC selected and 10 test USDC available. The app checks the trustlines and available buyer balance via Horizon before funding. Keep both trustlines authorized with enough receiving capacity until closure. These conditions can change after funding and block payouts. XLM fees are outside the settlement amounts. This release does not total actual network fees.

The existing Soroban contract accepts token addresses. The two-asset restriction is enforced by this client and its recovery checks. The Wasm is unchanged. Run `node check-assets.mjs` to read the token instance and recover both archived XLM orders. The USDC envelope test inspects the unsigned transaction using mocked services.

## How to run

Use Node 22.22+ or Node 24 with npm. From the extracted directory run

    npm ci
    npm start

Visit http://127.0.0.1:4178 in the same computer's browser. No API key, real tokens, account registration or Rust installation is needed for the local review or disposable-account replay. The loopback server deliberately accepts only that hostname and port.

### Interactive demo

Move the shelf-life slider. “Try a larger example” creates a new local example with the selected remaining days on the first lot. The preview refers only to that lot. The full inspection includes two other lots. At 100 days the first lot pays 2,925 and all three pay 6,765 before arbitration. Submit, confirm and allocate 400 of the 600 held. The order closes with 7,165 to the supplier and 2,835 to the buyer. Local mode needs no wallet.

Open Dashboard for the searchable order register and financial totals. Choose Local simulations or Testnet records separately. The dashboard uses this browser's last recorded snapshots, excludes drafts from totals and counts escrow as released when paid or refunded. Refresh from Stellar on individual orders before relying on balances. Disposable runs from a simulation do not overwrite the local example. To open them use the emitted contract ID. The Verification center compares the bundled example's participants and final amounts against current ledger state. It does not attest to the physical shipment or verify every historical transaction.

### Check the live example

From the landing page choose Explore the recorded 10,000 XLM testnet order. In Verification choose Check live balances and then View recovered order. Alternatively choose Orders, Open Stellar order and View verified example. This queries the current testnet contract instance. No signing is needed. The server checks that the deployed Wasm hash matches this build. This release preserves the v0.3 contract binary. Paste a v0.3 contract ID to reload an existing wallet order. Earlier contract versions are incompatible. Browser-only drafts and activity logs from 4175 or 4176 do not transfer to 4178. Testnet resets and archived ledger entries can make the example unavailable.

The example pays 65% for 900 accepted gloves at 5 XLM with 100 days remaining, 85% for 400 accepted strips at 6 XLM with 140 days remaining, and 100% for 180 dressings at 10 XLM. The supplier receives 6,765. The buyer immediately receives 2,635 including a 1,935 discount. The disputed 600 is later divided 400 to the supplier and 200 to the buyer. The final split is 7,165 / 2,835.

### Pricing

Enable Graduated pricing before funding. The default minimum is 90 days. At 90 days the rate is 65%, at 120 days it becomes 85%, and at 180 days full price applies. Change these terms before funding. Below the minimum all delivered units are rejected. These are sample commercial terms only. Eligibility and actual expiry must be verified off-chain. The inspection day is fixed on the ledger. Each accepted lot is rounded half up to 0.01 test XLM. Disputes reserve full face value on disputed rejected units. Keep graduated pricing off for the following walkthrough.

### Three-minute walkthrough

1. Choose Open dashboard, then Orders and PO-1048. Keep Practice without a wallet selected. Fund PO-1048 and issue the invoice. These steps only simulate role changes.
2. At inspection, change the Gauze expiry to a date less than 90 days away and set its disputed units to 20. Of 200 ordered, 190 arrived and all 190 now fail inspection. The 10 damaged units are already included in that rejection. Another 10 are missing.
3. Submit and confirm. Of 10,000 test XLM the supplier gets 6,900, the buyer gets 2,300 and 800 stays in escrow. Award 450 to the supplier. The final amounts are 7,350 and 2,650.
4. Select Run this order on testnet. The server creates three fresh disposable test accounts, uploads the bundled Wasm, deploys, funds and executes the edited order. It checks the contract's returned accounting and simulates a duplicate resolution. Open transaction links in the history. Allow several minutes. No private keys are saved. A failed run cannot be resumed, and a new run creates a new instance. If time changes the eligible lots, repeat inspection in a new order.
5. Download the JSON report or use Print to save a PDF. History is local to this browser and origin. New order starts with a single editable lot. Use distinct identifiers without patient or personal data.

Without edits the original 8,700 / 700 / 600 example remains available. The last disposable replay writes proof.json. The archived evidence.json contains a graduated pricing example, with amounts in hundredths of test XLM. After npm ci run node verify.mjs for a read-only check of the two archived transaction results while RPC history lasts.

### Optional wallet signing

On Orders, connect Varial and check the displayed role and next signer. Choose Switch account, select a different account in Varial and click Use selected account. Disconnect ends the ACCORD session and requests removal of wallet access. Saved orders and participant addresses remain on this browser. Reconnect before signing.

Choose Testnet wallets before funding. Use three distinct funded test accounts in a compatible Varial extension with testnet selected. Connect as buyer and enter the supplier and arbitrator public keys. Start with a small new order so funds cover fees and reserves. Review each prompt. The buyer signs upload, deployment and funding. Switch the selected extension account in this same browser to the supplier for invoicing, buyer for inspection, supplier for confirmation, then arbitrator if required. The contract enforces authorization. Alternatively copy the contract ID after funding. Each participant can run v0.8 independently on their own device and use Open Stellar order to load that ID. Use Refresh from Stellar after each handoff. Refresh replaces unsent edits. Buyer, Supplier and Arbitrator tabs filter the local action queue. They do not confer authority. Browser history, the friendly order reference and unsubmitted inputs do not sync. Before inspection any displayed quantities and dates are proposed defaults. A recovered short-dated lot does not identify separate damage counts. The automated wallet tests use mocks. The linked three-account XLM run used real testnet transactions. Network errors or closing the tab mid-signature can leave local state out of sync. Keep the contract ID and check pending hashes before retrying.

## Verification and development

    npm test
    npm run testnet
    rustup target add wasm32v1-none
    cargo test --locked
    npm run build
    python -m pip install playwright
    python -m playwright install chromium
    python test_ui.py
    python test_studio.py
    python test_audit.py

npm test runs local model and mocked wallet tests. npm run testnet runs the standard fresh-account example. Rust 1.100.1 with wasm32v1-none built accord.wasm. Its SHA-256 is 00fddf2a5e69e7468f8ee7cca4ce4e43e09bc64d3ce9d128c7c792716cbfa51a. Browser tests start their own local server when needed. Set LIVE=1 to exercise the edited browser testnet replay. CHROME can specify an alternative browser executable.

## Scope and invariants

One contract per order, 1–24 lots. Browser limit 10,000 units of the selected asset and two decimal places. Contract amounts use checked integer token base units. At every transition paid + refunded + held equals funded. Invoice amount must match the total. Report tuples contain accepted, rejected, disputed subset and expiry as a UTC epoch day. Missing units are the ordered remainder. The contract refuses positive accepted units if the declared expiry day minus the inspection ledger day falls below the order minimum. The client calculates rejections using UTC and the supplier signs the exact report. Physical dates, damage and delivery are human attestations. No manufacturer verification, real bank transfers or independent invoice document matching is provided.

The arbitrator can resolve a hold. After seven days an unconfirmed order can be escalated for full arbitration. Refresh to display the escalation control. The contract also supports mutual settlement of held funds when buyer and supplier both authorize. This requires separate multi-party signing tooling. Read REVIEW.md for limitations. Testnet only. Do not enter secrets, patient data or real procurement records.

## Release 0.5

See AUDIT.md for scope, fixes, tests and open risks. Use Download PDF on a closed order to generate the report locally. JSON remains available. No third-party report service receives the data. The PDF uses standard Latin fonts. Non-ASCII reference characters are replaced with question marks, so keep the JSON for original references.

Use node verify.mjs for the main example and node verify.mjs rounding-evidence.json for the small-value example. They compare the two recorded reads and the live contract with the saved order. This requires live RPC access and retained test history. If a wallet submission loses its response, use Check pending transaction. Do not duplicate a payment while its outcome is unknown. For funded orders refresh from Stellar after resolving the pending status.

## Release 0.6

Open https://accord-stellar-desk.hummingchinchilla8.chatgpt.site and select Try an inspection for a simulated order. Use synthetic data only. Browser records stay on that device. Testnet transactions are public.

After npm ci, run npm run web to generate the static dist directory. Serve it at the domain root. The hosted build reads testnet data directly. The disposable replay button requires the local Node server.

Run npm run signing-check to create a fresh testnet order using temporary in-process signers. The recorded run in signing-proof.json paid 5.50 test XLM, refunded 4.50 and left zero held at ledger 6330993. This validates transaction processing. Wallet prompts still require a manual browser extension test with three separate testnet accounts.

## Release 0.7

See [the review](ACCORD-v0.7-review.md) for evidence and limitations. Use npm start to test this version. The final wallet report controls now require a working Stellar connection. Refresh the order if the live record differs. The Soroban contract and storage key are unchanged.

## Manual wallet acceptance test

Use three distinct funded Stellar testnet accounts in the same browser. Keep secrets in the extension. The app needs only public addresses. Use synthetic data.

1. Start a new Testnet wallets order. Connect as buyer. Fill in the supplier and arbitrator addresses. Keep one lot with 10 units priced at 1 XLM each. Set the minimum to 90 days. Enable Graduated pricing with thresholds 120 and 180 days and rates 65% and 85%.
2. Decline the first signing prompt. Confirm that the order remains a draft. Retry and review each buyer prompt for upload, deployment and funding. Save the contract ID.
3. Switch to the supplier to issue the invoice. As buyer record 9 received, 1 damaged and 1 disputed. Choose expiry 100 days after the inspection date.
4. Switch to supplier and confirm only if the split is 5.20 paid, 3.80 refunded and 1.00 held. As arbitrator award 0.30 XLM to the supplier.
5. Recover the contract in another browser profile. Expect 5.50 paid, 4.50 refunded and 0 held before network fees. Save the final PDF and transaction hashes. Record the extension version and whether cancellation and switching roles worked.

The expected results above come from a disposable signer run. See the separate wallet receipts above for the completed v0.8 trials.

## License

ACCORD is licensed under [Apache License 2.0](LICENSE). Third-party dependencies retain their respective licenses.
