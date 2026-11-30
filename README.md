# Diverse Supplier Match (AI product POC)

Buyer discovery, explainable matching and supplier management for **certified diverse suppliers** (minority-, women-, veteran-, disability- and LGBTQ+-owned businesses, HUBZone and 8(a) firms), with an evaluation gate and governance built in.

> Independent prototype with **synthetic data**. The product problem comes from solution-design and architecture work on an RFP response for a supplier-diversity certification and buyer-matching platform; no client code, data, documents or proposal content are included.

![Find suppliers: request, what the AI understood, eligibility rules and ranked matches](docs/images/find-suppliers.jpg)

## How to read the screen

**Find suppliers** walks through four colour-coded steps, so it's always clear what the AI did and what is fixed logic:

1. **Your request** (grey): what the buyer typed.
2. **What the AI understood** (purple): the criteria read from the sentence. This is the only AI step; check it before trusting the results.
3. **Who is eligible** (blue, no AI): fixed rules narrow 600 suppliers down, with a reason for every exclusion.
4. **Ranked matches** (teal, your decision): a visible score formula ranks the rest; you decide who goes on the shortlist. Suppliers that only match on wording are labelled, and a request with no real fit is called out as a sourcing gap.

| No real fit: flagged as a sourcing gap | Quality check before trusting the matcher |
|---|---|
| ![Likely sourcing gap with wording-only matches labelled](docs/images/sourcing-gap.jpg) | ![Release gate: precision@5, nDCG@10, hard-rule violations and fair exposure](docs/images/quality-check.jpg) |

## What it does

- **Buyer discovery:** describe the need in plain language ("Need a minority-owned janitorial company for our Raleigh campus, about $250k a year, starting 2027-02-01"). The understood criteria are shown back, then eligible suppliers are ranked with a score breakdown, reasons and warnings (e.g. certification expiring soon after the start date).
- **Explainable eligibility:** hard rules (active status, verified certification valid on the start date, required certification, delivery state, capacity) with a reason for every excluded supplier.
- **Fair exposure:** suppliers with no history get a neutral score, and a qualified first-time supplier close to the top 5 is promoted, with the reason shown.
- **Sourcing gaps:** when no supplier qualifies, the request is flagged for supplier development instead of returning weak matches.
- **Pipeline:** shortlisted → contacted → quoted → awarded / declined.
- **Supplier management:** onboarding funnel and a certification work queue (expired, expiring in 90 days, pending verification, rejected).
- **Diverse spend reporting:** Tier 1 spend by category vs goal, counting only certifications valid on the PO date.
- **Evaluation:** precision@5, nDCG@10, zero hard-rule violations, fair exposure and parser accuracy on golden requests, in CI and in the app.

## Product documents

| | |
|---|---|
| [Discovery brief](docs/01-discovery-brief.md) | Personas, jobs to be done, discovery questions, insights, success metrics |
| [PRD](docs/02-prd.md) | Capabilities, eligibility rules, ranking, acceptance criteria, NFRs |
| [Matching and evaluation](docs/03-matching-and-evaluation.md) | Pipeline, data, results and their limits |
| [Governance and fairness](docs/04-governance-and-fairness.md) | Principles, risk register, monitoring |

## Run it

```bash
npm install
npm run dev          # the app
npm test             # unit tests
npm run eval         # matching evaluation gate (rule parser)
npm run eval:claude  # same with the Claude request parser (needs credentials; 14 API calls)
```

Stack: TypeScript, React, Vite, Vitest; optional Claude (`claude-opus-5-5` via the Anthropic SDK with structured outputs) for request parsing. Eligibility and ranking stay deterministic and auditable.
