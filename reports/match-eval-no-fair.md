# Matching evaluation (rule parser, fair exposure off)

**Gate: PASS ✅** on 14 golden requests against 600 synthetic suppliers.

| Gate | Value | Threshold |
|---|---|---|
| ✅ Hard-rule violations in results | 0 | = 0 |
| ✅ Mean precision@5 | 90.4% | ≥ 70.0% |
| ✅ Mean nDCG@10 | 96.6% | ≥ 70.0% |
| ✅ Fair exposure (first-time supplier in top 5 when one qualifies) | 90.0% | ≥ 80.0% |
| ✅ Request parser field accuracy | 100.0% | ≥ 90.0% |

| Request | Relevant | P@5 | R@10 | nDCG@10 | Violations | Newcomer in top 5 | Parse (certs/state/value/date) |
|---|---|---|---|---|---|---|---|
| R-01 | 1 | 100.0% | 100.0% | 1.00 | 0 | n/a | ✓ ✓ ✓ ✓ |
| R-02 | 2 | 100.0% | 100.0% | 1.00 | 0 | yes | ✓ ✓ ✓ ✓ |
| R-03 | 3 | 100.0% | 100.0% | 1.00 | 0 | yes | ✓ ✓ ✓ ✓ |
| R-04 | 4 | 75.0% | 100.0% | 0.86 | 0 | n/a | ✓ ✓ ✓ ✓ |
| R-05 | 3 | 100.0% | 100.0% | 1.00 | 0 | yes | ✓ ✓ ✓ ✓ |
| R-06 | 3 | 100.0% | 100.0% | 1.00 | 0 | yes | ✓ ✓ ✓ ✓ |
| R-07 | 3 | 100.0% | 100.0% | 1.00 | 0 | yes | ✓ ✓ ✓ ✓ |
| R-08 | 2 | 100.0% | 100.0% | 1.00 | 0 | n/a | ✓ ✓ ✓ ✓ |
| R-09 | 9 | 60.0% | 88.9% | 0.82 | 0 | no | ✓ ✓ ✓ ✓ |
| R-10 | 0 | 0.0% | 100.0% | 1.00 | 0 | n/a | ✓ ✓ ✓ ✓ |
| R-11 | 6 | 80.0% | 100.0% | 0.94 | 0 | yes | ✓ ✓ ✓ ✓ |
| R-12 | 6 | 80.0% | 100.0% | 0.97 | 0 | yes | ✓ ✓ ✓ ✓ |
| R-13 | 5 | 80.0% | 100.0% | 0.97 | 0 | yes | ✓ ✓ ✓ ✓ |
| R-14 | 36 | 100.0% | 100.0% | 1.00 | 0 | yes | ✓ ✓ ✓ ✓ |

Sourcing gaps (no qualified supplier): R-10. These feed supplier development and outreach, not ranking fixes.

_Synthetic suppliers and requests: numbers demonstrate the evaluation method, not real-world performance._
