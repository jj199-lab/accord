# ACCORD · Three-account settlement

Stellar Testnet · 20 December 2026 · Closed at ledger 6,343,214 · Verified at ledger 6,343,227

**10.00 test XLM funded, 5.50 paid to the supplier, 4.50 refunded to the buyer, 0.00 held.** Network fees are separate.

The buyer ordered ten units at 1 XLM each. Nine arrived. Eight were accepted and one was disputed. With 100 days of shelf life remaining, the agreed 65% rate paid the supplier 5.20 XLM. The buyer recovered 2.80 for shelf life and 1.00 for the missing unit. The arbitrator split the remaining 1.00 between the supplier (0.30) and buyer (0.70).

| Stage | Supplier received | Buyer recovered | Escrow remaining |
|---|---:|---:|---:|
| Funding | 0.00 | 0.00 | 10.00 |
| Supplier confirmation | 5.20 | 3.80 | 1.00 |
| Arbitration, cumulative | 5.50 | 4.50 | 0.00 |

## Transaction record

| Action | Source | UTC | Ledger | Stellar Horizon |
|---|---|---|---:|---|
| Upload | Buyer | 03:50:01 | 6342989 | [393236e44e82…](https://horizon-testnet.stellar.org/transactions/393236e44e822a344d966c85435b4de4b67eed63fbeb69fdeaa92845ac0fb7d7) |
| Deploy | Buyer | 03:50:16 | 6342992 | [45513205d547…](https://horizon-testnet.stellar.org/transactions/45513205d547c1f6bca047c7b5f1ae92f825c9984c5ce60712b0397d62aec22a) |
| Fund | Buyer | 03:50:26 | 6342994 | [3be85aab87de…](https://horizon-testnet.stellar.org/transactions/3be85aab87de1190b910f2254b6a05dd6f961ba1fb870b2089ad00ca57d30b79) |
| Invoice | Supplier | 03:54:41 | 6343045 | [8e179628af28…](https://horizon-testnet.stellar.org/transactions/8e179628af284d5b82c89139ac400f831381c05d262cadb319f4d262c690cd6e) |
| Inspect | Buyer | 04:00:41 | 6343117 | [ba9e3bfb9abe…](https://horizon-testnet.stellar.org/transactions/ba9e3bfb9abe7f49825fe04992a6f6a4d607c08ebeeb25c4870f051729f3749a) |
| Confirm | Supplier | 04:04:06 | 6343158 | [1eb032d464b1…](https://horizon-testnet.stellar.org/transactions/1eb032d464b1db625e1752b84676466b534382dc2d4adf575ba345dc7228e122) |
| Resolve | Arbitrator | 04:08:46 | 6343214 | [dacbdef43e95…](https://horizon-testnet.stellar.org/transactions/dacbdef43e957f0453aa34d45fb613a2abe856d7d04263855c7f90fa98d56e31) |

## Reproduce the check

In ACCORD, choose Orders, then Open Stellar order and paste this contract ID.

`CDBRF5GSYQ76GK2N7QSPXPNJEVJMBZ43TD2JLBJQPINOIBOCIR2UOOFF`

The contract records the agreed inspection and payouts. The delivery is synthetic. Testnet resets can remove these records. The transactions show three source accounts and do not independently establish three separate human operators.
