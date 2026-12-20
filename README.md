# ACCORD 1.1.0

A hospital orders ten boxes of gloves. One is missing, one is damaged, and eight arrive with 100 days of shelf life left.

ACCORD lets buyer and supplier agree in advance how much those eight boxes are worth. They can settle the agreed portion immediately and leave just the damaged box in escrow.

[Run the interactive demo](https://accord-stellar.vercel.app/) · [Verify the USDC order](https://accord-stellar.vercel.app/?verify=CCFU24YBTOR7V4GE3HSRK4AF5CBI3AEY3L4O35QRLIFPEE4H5S3GSCOW#proof) · [Contract](src/lib.rs) · [Tests](src/tests.rs) · [Internal review](SECURITY.md)

**Stellar Testnet only.** Use synthetic records and test assets. Never enter private keys or patient information.

## Why Stellar?

Soroban applies the agreed price rules and moves test USDC in the same transaction, so both sides can verify the split on Stellar.

## Follow the money

Three accounts completed seven transactions on 20 December 2026. The order used 10 test USDC. Network fees were paid separately in test XLM.

| Event | Supplier | Buyer refund | Held |
| --- | ---: | ---: | ---: |
| Buyer funds 10 boxes at 1 USDC each | 0.00 | 0.00 | 10.00 |
| Supplier confirms the inspection | 5.20 | 3.80 | 1.00 |
| Arbitrator divides the last 1 USDC | 5.50 | 4.50 | 0.00 |

Eight accepted boxes earned 8 × 1 × 65% = 5.20. The missing box returned 1.00 and the shelf-life discount returned 2.80. Arbitration added 0.30 to the supplier payment and 0.70 to the refund.

[Seven transactions and receipt](ACCORD-USDC-receipt.md) · [USDC transfer data](ACCORD-USDC-evidence.json) · [Separate 10 XLM wallet trial](ACCORD-testnet-receipt.md) · [10,000 XLM automated example](evidence.json)

## Try it without a wallet

1. Choose **Run the demo**. Move the slider to see the sample policy reject goods below 90 days and pay 65% at 90–119 days, 85% at 120–179 and 100% at 180 or more.
2. In **Who decides what?**, switch roles to fund, invoice, inspect, confirm and choose the disputed split. This is a simulation.
3. **Launch ACCORD** opens the dashboard. Orders keeps the selected order in the current tab. Local simulations and testnet records are separate.
4. Open [Verification](https://accord-stellar.vercel.app/#proof). Paste an ACCORD contract ID or choose **Try the 10 USDC order**. The verifier checks the Wasm hash and reconciles the contract balances. The contract state shows the final allocation but does not identify whether it came from joint settlement or an arbitrator.
5. For a closed testnet order, open **Settlement certificate** and print or save a PDF. The QR code reopens the verifier. Use the public site for externally shareable links. Testnet records may expire.

## Run locally

Use Node 24 and npm. From a checkout of this repository run

```sh
npm ci
npm start
```

Open [the local desk](http://127.0.0.1:4178/). The local server accepts only this host and port. The checked-in Wasm lets the demo run without a Rust installation.

## Sign a testnet order

Set up [Varial](https://help.varialwallet.com/category/pib38fpzc5-get-started). Fund three distinct accounts with [test XLM](https://lab.stellar.org/account/fund) for fees and reserves. Enable [test USDC](https://accord-stellar.vercel.app/setup.html) for the buyer and supplier. Fund the buyer with at least 10 test USDC from the [Circle faucet](https://faucet.circle.com/). Keep both trustlines authorized with room to receive payouts.

- Test issuer `GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5`
- Token contract `CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA`

Choose **Orders**, then **10 USDC trial**. Connect the buyer, enter the other two public addresses and choose **Check accounts**. Review each wallet prompt. Save the contract ID after funding.

| Signer | Action |
| --- | --- |
| Buyer | Upload and deploy the contract, then fund the order. |
| Supplier | Invoice the exact total. |
| Buyer | Record nine received, one damaged, one disputed and 100 days remaining. |
| Supplier | Check the report before confirming. Confirmation releases uncontested amounts. |
| Arbitrator | Award 0.30 USDC to the supplier to reproduce the recorded split. |

Use **Switch account** and confirm the selected address in ACCORD. Across devices, use **Open Stellar order** with the contract ID. Ledger refresh replaces unsent edits. If submission is uncertain, check the pending transaction before starting another order.

## File evidence

At inspection, choose up to eight photos or PDFs. At confirmation, the supplier can attach counter-evidence before accepting the split. Confirmation releases uncontested amounts. If the split is wrong, stop before confirming. Counter-evidence alone cannot create a dispute or freeze a payment.

Keep originals private and share them directly with the reviewer alongside the order ID and evidence transaction hash. Open the order, expand **Verify files against a Stellar receipt**, paste that hash and select the original set. The app checks a successful Horizon testnet transaction, its hash, source account, order key and fingerprint. Testnet history may expire. The PDF and JSON carry locally saved evidence references. Reopening by contract alone requires the transaction hashes separately.

One file uses SHA-256 of its bytes. For multiple distinct files, sort the lowercase SHA-256 hex strings, join with LF, prefix with `ACCORD/1\n` (one LF after 1), and SHA-256 the UTF-8 result. Names and file order are ignored. Use synthetic files only. Public hashes can reveal whether someone has a matching file.

The buyer and supplier each sign a separate Stellar Manage Data transaction with key `AC:` plus the contract ID and a 32-byte value. A new entry increases the account reserve. Its owner can replace or remove it. Keep the historical transaction ID. The entry can survive cancelled settlement and can be signed independently of inspection. The unchanged Soroban contract does not require evidence or judge physical accuracy. A receipt proves an account committed those bytes for an order, without proving when the goods arrived or that the arbitrator reviewed them.

[Evidence test run](evidence-run.json) used disposable signers and fixed 32-byte test values on Stellar Testnet. Run `node verify-evidence-run.mjs` to check both entries against Horizon while available. This XLM test closed at 5.50 paid, 4.50 refunded and zero held. Browser file hashing and changed-file rejection are tested separately in `test_ui.py`.

## Limits and next steps

- **Physical delivery.** The buyer reports condition and expiry. Supplier confirmation binds the exact report. Fingerprints detect changed files but cannot validate a shipment.
- **One arbitrator.** The designated arbitrator can divide the held amount between the original parties. After seven days from funding, anyone can escalate an unconfirmed order for full arbitration. There is no automatic payout if the arbitrator is silent. Joint settlement requires both signatures and separate tooling.
- **Mainnet.** Priorities include independent review, contract-level asset restrictions, a dispute fallback, payout recovery tests, storage monitoring, privacy safeguards and legal review. See [the review and test limitations](SECURITY.md).

## Development

The web app is 1.1.0. The unchanged [Rust contract package](Cargo.toml) is versioned separately at 0.3.0. Each order uses one contract with up to 24 lots. The client accepts hundredths of XLM or USDC and limits each order to 10,000 units.

```sh
npm test
npm run web
node --test setup.test.mjs
cargo test --locked
```

The static build is in `dist/`. Vercel runs `npm run web` on pushes to main. The backup site requires a separate deployment from that same build. To rebuild the contract use the Rust version and target in [CI](.github/workflows/check.yml), then run `npm run build`. A different Wasm digest affects which orders can be recovered.

For browser checks, install Python Playwright and Chromium, stop the local server and run the scripts in [CI](.github/workflows/check.yml) individually. The additional `python test_release.py` reads the recorded order and needs live Testnet access.

## License

[Apache License 2.0](LICENSE). Third-party dependencies retain their respective licenses.
