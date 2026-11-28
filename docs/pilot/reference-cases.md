# Pilot reference cases (A11-T01)

Expected results for the synthetic October 2026 statements in `ledger/samples.py`,
budget 100 000 ₸ and cash 8 000 ₸. The numbers were produced by running each case
through the API on 28 Nov 2026 and match the hand-calculated A7 reference ledger.
The reviewer (Darkhan) re-checks two cases by hand.

| Case | Setup | Answers | Spent | Remaining | Income |
|---|---|---|---|---|---|
| C1 (R1) | Kaspi only | duplicate: two purchases; mark the Halyk *5678 transfer as Mine | 23 000 ₸ | 77 000 ₸ | 42 000 ₸ |
| C2 | Kaspi only | duplicate: two purchases; transfer not marked | 43 000 ₸ | 57 000 ₸ | 42 000 ₸ |
| C3 | Kaspi only | as C1, then Undo on the transfer | 43 000 ₸ | 57 000 ₸ | 42 000 ₸ |
| C4 | Kaspi only | duplicate: same purchase; transfer marked | 21 800 ₸ | 78 200 ₸ | 42 000 ₸ |
| C5 | Kaspi and Halyk | duplicate: two purchases; flagged pair: my own transfer | 35 000 ₸ | 65 000 ₸ | 42 000 ₸ |
| C6 | any complete review | open a category with no rows, and the cash category | empty state; cash note | – | – |

Category totals for C1: Cash 8 000, Groceries 6 200, Food delivery 4 600, Cafés 2 400,
Transport 1 800 (sum 23 000 ₸). Opening Cafés shows two Coffee Boom rows of 1 200 ₸.

Real-format files (A11-T02) get one row each here when they arrive: bank, language,
row count and the statement's own totals.
