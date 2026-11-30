import type { GoldenRequest } from "../data/requests";
import type { Matcher } from "./match";
import { eligibility } from "./match";
import type { RequestParser } from "./parse";
import type { SourcingRequest, Supplier } from "./types";

/**
 * Relevance ground truth: the supplier's true capability matches the need AND it passes every hard rule
 * for the *expected* (correctly parsed) request. Parser mistakes therefore show up as lost relevance.
 */
export function relevantSet(g: GoldenRequest, suppliers: Supplier[], today: string): Set<string> {
  const truthReq: SourcingRequest = {
    id: g.id, text: g.text, naics: [], keywords: "", certsAnyOf: g.expect.certsAnyOf, deliverToState: g.expect.deliverToState,
    valueUsd: g.expect.valueUsd, neededBy: g.expect.neededBy ?? today, location: null,
  };
  return new Set(suppliers.filter((s) => s._truth === g.truth && eligibility(s, truthReq) === null).map((s) => s.id));
}

const dcg = (rels: number[]) => rels.reduce((s, r, i) => s + r / Math.log2(i + 2), 0);

export interface RequestEval {
  id: string;
  relevant: number;
  precisionAt5: number;
  recallAt10: number;
  ndcgAt10: number;
  violations: number;          // results that break a hard rule of the expected request
  firstTimeInTop5: boolean;
  firstTimeEligible: boolean;  // a relevant first-time supplier existed
  parseCorrect: { certs: boolean; state: boolean; value: boolean; date: boolean };
}

export interface MatchEvalReport {
  requests: RequestEval[];
  meanPrecisionAt5: number;          // over requests with at least one qualified supplier
  gaps: string[];                    // requests with no qualified supplier: a sourcing gap, not a ranking failure
  meanRecallAt10: number;
  meanNdcgAt10: number;
  violations: number;
  fairExposure: number;        // share of requests with an eligible first-time supplier that show one in the top 5
  parserAccuracy: number;      // share of extracted fields that match the analyst's extraction
  gates: Array<{ label: string; value: number; threshold: number; pass: boolean }>;
  pass: boolean;
}

const sameSet = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x));

export async function evaluateMatching(matcher: Matcher, parser: RequestParser, golden: GoldenRequest[], suppliers: Supplier[], today: string, fairExposure = true): Promise<MatchEvalReport> {
  const out: RequestEval[] = [];
  for (const g of golden) {
    const req = await parser.parse(g.id, g.text, today);
    const rel = relevantSet(g, suppliers, today);
    const { matches } = matcher.match(req, { limit: 10, fairExposure });
    const ids = matches.map((m) => m.supplier.id);
    const gains = ids.map((id) => (rel.has(id) ? 1 : 0));
    const ideal = Array.from({ length: Math.min(10, rel.size) }, () => 1);
    const truthReq: SourcingRequest = { ...req, certsAnyOf: g.expect.certsAnyOf, deliverToState: g.expect.deliverToState, valueUsd: g.expect.valueUsd, neededBy: g.expect.neededBy ?? today };
    out.push({
      id: g.id,
      relevant: rel.size,
      precisionAt5: ids.slice(0, 5).filter((id) => rel.has(id)).length / Math.min(5, Math.max(1, Math.min(rel.size, 5))),
      recallAt10: rel.size ? ids.filter((id) => rel.has(id)).length / Math.min(10, rel.size) : 1,
      ndcgAt10: ideal.length ? dcg(gains) / dcg(ideal) : 1,
      violations: matches.filter((m) => eligibility(m.supplier, truthReq) !== null).length,
      firstTimeInTop5: matches.slice(0, 5).some((m) => m.firstTime && rel.has(m.supplier.id)),
      firstTimeEligible: suppliers.some((s) => rel.has(s.id) && s.pastAwards === 0),
      parseCorrect: {
        certs: sameSet(req.certsAnyOf, g.expect.certsAnyOf),
        state: req.deliverToState === g.expect.deliverToState,
        value: req.valueUsd === g.expect.valueUsd,
        date: req.neededBy === (g.expect.neededBy ?? today),
      },
    });
  }
  const scored = out.filter((r) => r.relevant > 0);
  const mean = (f: (r: RequestEval) => number) => scored.reduce((s, r) => s + f(r), 0) / Math.max(1, scored.length);
  const withNewcomer = out.filter((r) => r.firstTimeEligible);
  const fair = withNewcomer.length ? withNewcomer.filter((r) => r.firstTimeInTop5).length / withNewcomer.length : 1;
  const fields = out.flatMap((r) => Object.values(r.parseCorrect));
  const report = {
    requests: out,
    meanPrecisionAt5: mean((r) => r.precisionAt5),
    gaps: out.filter((r) => r.relevant === 0).map((r) => r.id),
    meanRecallAt10: mean((r) => r.recallAt10),
    meanNdcgAt10: mean((r) => r.ndcgAt10),
    violations: out.reduce((s, r) => s + r.violations, 0),
    fairExposure: fair,
    parserAccuracy: fields.filter(Boolean).length / Math.max(1, fields.length),
  };
  const gates = [
    { label: "Hard-rule violations in results", value: report.violations, threshold: 0, pass: report.violations === 0 },
    { label: "Mean precision@5", value: report.meanPrecisionAt5, threshold: 0.7, pass: report.meanPrecisionAt5 >= 0.7 },
    { label: "Mean nDCG@10", value: report.meanNdcgAt10, threshold: 0.7, pass: report.meanNdcgAt10 >= 0.7 },
    { label: "Fair exposure (first-time supplier in top 5 when one qualifies)", value: report.fairExposure, threshold: 0.8, pass: report.fairExposure >= 0.8 },
    { label: "Request parser field accuracy", value: report.parserAccuracy, threshold: 0.9, pass: report.parserAccuracy >= 0.9 },
  ];
  return { ...report, gates, pass: gates.every((g) => g.pass) };
}
