# ACCORD · Three-account USDC settlement

Stellar Testnet · 20 December 2026 · Closed at ledger 6,343,459 · Verified at ledger 6,343,510

**10.00 test USDC funded, 5.50 paid to the supplier, 4.50 returned to the buyer, zero remaining.** The seven transactions cost 0.3187042 test XLM in network fees, separate from the USDC principal.

The buyer ordered ten units of gloves at 1 USDC each. Nine arrived. Eight were accepted and one was disputed. With 100 days remaining, the agreed 65% rate paid the supplier 5.20 USDC. The buyer recovered 2.80 for shelf life and 1.00 for the missing unit. The arbitrator awarded 0.30 of the disputed unit to the supplier and 0.70 to the buyer.

| Stage | Supplier received | Buyer recovered | Escrow remaining |
|---|---:|---:|---:|
| Funding | 0.00 | 0.00 | 10.00 |
| Supplier confirmation | 5.20 | 3.80 | 1.00 |
| Arbitration, cumulative | 5.50 | 4.50 | 0.00 |

## Transaction record

| Action | Source | UTC | Ledger | Stellar Horizon |
|---|---|---|---:|---|
| Upload | Buyer | 04:17:26 | 6343318 | [125891713b34…](https://horizon-testnet.stellar.org/transactions/125891713b344e224f457aab7c19ad373952291e48109d610195e571ae0d7cd5) |
| Deploy | Buyer | 04:17:56 | 6343324 | [75bc1a884eb0…](https://horizon-testnet.stellar.org/transactions/75bc1a884eb0ff641b10ca7e90882daab5c92eba30a67d7aba471099c5c8e7ce) |
| Fund | Buyer | 04:18:26 | 6343330 | [fd3c5b2e87c7…](https://horizon-testnet.stellar.org/transactions/fd3c5b2e87c780c7be6e961fcfe06b9af19f9c933a36c2b8e57cf155540b175a) |
| Invoice | Supplier | 04:21:56 | 6343372 | [bbc03dfe6e34…](https://horizon-testnet.stellar.org/transactions/bbc03dfe6e3402cb2d5a689890383fdece53b9884271256ffab799971dc823eb) |
| Inspect | Buyer | 04:25:21 | 6343413 | [6e4cba166dba…](https://horizon-testnet.stellar.org/transactions/6e4cba166dbacb92b5fe5056033ec834e19c2defa19a7a95701aeaf1b43980b1) |
| Confirm | Supplier | 04:27:41 | 6343441 | [36cb607908ec…](https://horizon-testnet.stellar.org/transactions/36cb607908ecc944608c545a65e6a4055b1774c32f55c891f7cd589ac5d4ed46) |
| Resolve | Arbitrator | 04:29:11 | 6343459 | [48d30aa0c23a…](https://horizon-testnet.stellar.org/transactions/48d30aa0c23a765453bd449351e75507e4b6046e2041ea8ceb5133b021b75486) |

## Verify the order

In [ACCORD](https://accord-stellar-desk.hummingchinchilla8.chatgpt.site/#orders), select Open Stellar order and paste the contract ID.

`CCFU24YBTOR7V4GE3HSRK4AF5CBI3AEY3L4O35QRLIFPEE4H5S3GSCOW`

Test USDC issuer — `GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5`

This was a synthetic delivery with test assets. The ledger verifies account activity and settlement. Physical condition was entered by the participants. Testnet resets can remove ledger history.
