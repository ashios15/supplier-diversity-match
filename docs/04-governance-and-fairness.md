# 4. Governance, fairness and risks

## Principles

1. **No demographic data.** The system stores certification facts (type, body, number, expiry, status), never the owners' personal characteristics.
2. **Explainability.** Every result shows its score components and reasons; every exclusion has a reason. Weights are visible.
3. **Rules over models for eligibility.** Eligibility is policy; it must be deterministic and auditable. Models only help understand language.
4. **Neutral treatment of newcomers.** No history ≠ bad history.
5. **Human decision.** The system shortlists; buyers decide and record why.

## Risk register

| Risk | Mitigation |
|---|---|
| Expired or unverified certifications counted | Eligibility and spend use validity on the relevant date; verification queue with ageing |
| Ranking entrenches incumbents | Neutral prior for newcomers, fair-exposure re-rank, monitoring of first-time supplier share |
| Buyers over-trust the ranking | Criteria shown back as chips, reasons on every result, buyer records the decision |
| Parser misreads a requirement (e.g. drops "service-disabled") | Criteria chips are visible and editable; parser accuracy is a release gate |
| Gaming capability statements with keywords | NAICS evidence, past performance, periodic review of statements |
| Legal constraints on preferences | Program rules configured with legal/compliance; the tool supports buyer goals, it doesn't make awards |

## Monitoring after launch

- Share of sourcing events with ≥ 1 diverse supplier shortlisted; first-time supplier share in shortlists and awards.
- Exclusion reasons over time (e.g. a spike in expired certifications → outreach campaign).
- Sourcing gaps by category and region → supplier development priorities.
