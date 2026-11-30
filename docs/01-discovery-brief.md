# 1. Discovery brief

> This repository is an independent prototype with synthetic data. The product problem comes from solution-design and architecture work I did on an RFP response for a supplier-diversity certification and buyer-matching platform; no client code, data, documents or proposal content are included.

## The problem

Large buyers commit to spending a share of their budget with certified diverse suppliers (minority-, women-, veteran-, disability- and LGBTQ+-owned businesses, HUBZone and 8(a) firms). In practice:

- **Category buyers can't find qualified diverse suppliers quickly**, so they default to incumbents. Directories are searchable by keyword but don't say who can actually take on the work.
- **Certifications expire**, and expired certifications quietly inflate diverse-spend reports until an audit catches them.
- **Diverse suppliers can't get noticed**: a ranking based on past performance rewards incumbents, so first-time suppliers rarely appear.
- **The supplier diversity team spends its time chasing paperwork** instead of developing suppliers.

## Personas and jobs to be done

| Persona | Job | Pain today |
|---|---|---|
| Category buyer | "Find three qualified diverse suppliers for this sourcing event this week" | Keyword search, phone calls, no capacity information |
| Supplier diversity manager | "Hit our diverse-spend goal and prove it to auditors" | Spreadsheets, expired certificates, no view of where the gaps are |
| Diverse supplier | "Get considered for work I can do" | Invisible without an existing relationship |
| Procurement leadership | "Report diverse spend credibly" | Numbers that don't survive an audit |

## Discovery questions I'd use

1. Walk me through the last time you looked for a diverse supplier. Where did you start? What made you give up or pick one?
2. Which certifications does your program count, and who verifies them?
3. What disqualifies a supplier before price is discussed (capacity, insurance, geography)?
4. How is diverse spend calculated today, and what did the last audit question?
5. What would make you trust a ranked list of suppliers?

## Key insights (the ones the product is built around)

1. **Hard rules first, ranking second.** Buyers won't trust a "best match" that turns out to be uncertified or unable to serve the site. Eligibility must be explicit and explainable.
2. **Explain every result and every exclusion.** "Why is this supplier here, and why isn't that one?" decides adoption.
3. **Fairness is a requirement, not a nice-to-have:** newcomers need a neutral starting score, not a penalty for having no history.
4. **No match is information.** A request with no qualified supplier is a sourcing gap that should drive supplier development.
5. **Certification validity on the date that matters** (start of work, PO date) is what auditors check.

## Success metrics

| Metric | Why |
|---|---|
| Time from request to a shortlist of qualified suppliers | Buyer productivity |
| Share of sourcing events that include at least one diverse supplier | Leading indicator of spend |
| Tier 1 diverse spend share vs goal, audit-proof | The outcome the program is judged on |
| First-time diverse suppliers shortlisted and awarded | Widening the supplier base |
| Certification queue age (expired / pending) | Data quality |
