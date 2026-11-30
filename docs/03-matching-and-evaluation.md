# 3. Matching design and evaluation

## Pipeline

```
buyer text ─► parser (rules │ Claude) ─► criteria shown to buyer
                                      └► eligibility (hard rules, reasons) ─► ranking (weighted, explained)
                                                                           └► fair-exposure re-rank ─► results + warnings
```

## Data

- **Suppliers:** 600 synthetic suppliers across 10 capabilities and 9 metro areas, with realistic certification mixes, expiries (some expired, some pending verification, a few rejected), capacity, and performance history for about half ([src/data/suppliers.ts](../src/data/suppliers.ts)). Seeded and reproducible.
- **Golden requests:** 14 buyer requests written in buyers' language ([src/data/requests.ts](../src/data/requests.ts)), with the criteria an analyst would extract.
- **Relevance ground truth:** a supplier is relevant if its true capability matches the need *and* it passes every hard rule for the correctly parsed request. The engine never sees the true capability.

## Results (synthetic)

`npm run eval` writes [reports/match-eval.md](../reports/match-eval.md). Current run:

| Gate | Result |
|---|---|
| Hard-rule violations | 0 |
| Mean precision@5 | 90.4% |
| Mean nDCG@10 | 96.6% |
| Fair exposure | 90.0% |
| Parser field accuracy | 100% |

**Sourcing gap:** R-10 (service-disabled veteran-owned change-management consultants in Dallas) has no qualified supplier. That's a supplier-development finding, reported separately instead of counted as a ranking failure.

## What the evaluation does and doesn't show

- The **rule parser** was written alongside these requests, so 100% is optimistic. Next step: a held-out set of requests written by someone else, and the Claude parser compared on both.
- **Fair exposure** scores the same with the re-rank on or off on this set, because the neutral prior for newcomers already gets qualified first-time suppliers into the top 5. The re-rank stays as a safety net and is visible to buyers when it fires; the comparison is shown in the Evaluation tab.
- Precision drops on broad categories with many qualified suppliers (R-09 office supplies: 60%) where adjacent capabilities (cleaning chemicals vs office products) compete. Better capability taxonomies or embeddings are the next lever.
