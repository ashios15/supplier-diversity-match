# 2. Product requirements

## Capabilities

| # | Capability | Users |
|---|---|---|
| 1 | Buyer discovery: describe a need in plain language, get eligible suppliers ranked with explanations | Category buyers |
| 2 | Explainable eligibility: hard rules with a reason for every exclusion | Buyers, supplier diversity team |
| 3 | Fair exposure for qualified first-time suppliers | Supplier diversity team |
| 4 | Shortlist pipeline: shortlisted → contacted → quoted → awarded / declined | Buyers |
| 5 | Supplier management: onboarding funnel, certification verification and renewal queue | Supplier diversity team |
| 6 | Diverse spend reporting by category vs goal, counting only certifications valid on the PO date | Leadership, auditors |

## Eligibility rules (hard)

A supplier is eligible only if all are true; otherwise it's excluded with the first failing reason:
1. Status is **active** (not applied, documents submitted or suspended).
2. Holds at least one **verified** certification **valid on the start date**.
3. If the buyer named certifications, holds one of them.
4. Serves the delivery state (or nationwide).
5. Annual capacity ≥ the expected value.

## Ranking (soft)

Score = 0.60 × capability relevance + 0.15 × proximity + 0.10 × capacity headroom + 0.15 × past performance. Weights are visible and adjustable.

- **Relevance:** text match between the need and the supplier's capability statement, plus a boost for NAICS match.
- **Performance:** suppliers with no history get a neutral 0.6, so a newcomer isn't ranked below an incumbent with a middling record.
- **Fair exposure:** if no first-time supplier is in the top 5 and one is within 15% of the 5th score, it's promoted, with the reason shown.
- **Warnings:** certification expiring within 4 months of the start date.

## Request understanding

Free text → structured criteria (certifications, delivery state, value, start date, NAICS). The rule parser runs offline; a Claude parser ([src/providers/claude.ts](../src/providers/claude.ts)) handles phrasing the rules miss. The structured criteria are shown back to the buyer as chips, so misunderstandings are visible before results are trusted.

## Acceptance criteria (evaluation gate)

| Gate | Threshold |
|---|---|
| Results violating a hard rule | 0 |
| Mean precision@5 (requests with at least one qualified supplier) | ≥ 70% |
| Mean nDCG@10 | ≥ 70% |
| Fair exposure: a qualified first-time supplier in the top 5 when one exists | ≥ 80% |
| Request parser field accuracy | ≥ 90% |

## Non-functional

- Every ranking reproducible from inputs and weights (audit).
- Owner demographic data is never stored: only certification type, certifying body, number, expiry and verification status.
- Supplier-facing transparency: suppliers can see why they weren't eligible for a request category (e.g. certification expired).

## Out of scope

Price comparison, sourcing event management (RFx), Tier 2 (subcontractor) spend reporting, automated certificate verification with certifying bodies' APIs.
