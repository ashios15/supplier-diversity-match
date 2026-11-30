import type { CertType, Exclusion, Match, SourcingRequest, Supplier } from "./types";
import { CAPABILITIES } from "./types";
import { tokenize } from "./text";

/** Great-circle distance in miles. */
export function miles(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const R = 3958.8, rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad, dLon = (b.lon - a.lon) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

const daysBetween = (a: string, b: string) => (Date.parse(b) - Date.parse(a)) / 86400000;

/** Certifications that are verified and still valid on the date the work starts. */
export function validCerts(s: Supplier, onDate: string): CertType[] {
  return s.certifications.filter((c) => c.status === "verified" && c.expires >= onDate).map((c) => c.type);
}

/**
 * Hard eligibility rules. These are policy, so they're explicit and every exclusion carries a reason a buyer or a
 * supplier can read: no black-box rejections.
 */
export function eligibility(s: Supplier, r: SourcingRequest): string | null {
  if (s.status !== "active") return `Supplier status is "${s.status.replace("_", " ")}" (only active suppliers can be engaged)`;
  const certs = validCerts(s, r.neededBy);
  if (certs.length === 0) return "No verified diversity certification valid on the start date";
  if (r.certsAnyOf.length && !certs.some((c) => r.certsAnyOf.includes(c))) return `Needs one of ${r.certsAnyOf.join(", ")}; has ${certs.join(", ")}`;
  if (r.deliverToState && !s.servesStates.includes("NATIONWIDE") && !s.servesStates.includes(r.deliverToState)) return `Doesn't serve ${r.deliverToState}`;
  if (s.annualCapacityUsd < r.valueUsd) return `Capacity $${Math.round(s.annualCapacityUsd / 1000)}k is below the $${Math.round(r.valueUsd / 1000)}k need`;
  return null;
}

export interface Weights { relevance: number; proximity: number; capacity: number; performance: number }
export const DEFAULT_WEIGHTS: Weights = { relevance: 0.6, proximity: 0.15, capacity: 0.1, performance: 0.15 };

/** BM25 over capability statements, plus a boost when the supplier's NAICS matches the request. */
class StatementIndex {
  private df = new Map<string, number>();
  private docs: Map<string, { tf: Map<string, number>; len: number }>;
  private avg: number;
  constructor(suppliers: Supplier[]) {
    this.docs = new Map(suppliers.map((s) => {
      const toks = tokenize(`${s.capability} ${s.naics.map((n) => labelForNaics(n)).join(" ")}`);
      const tf = new Map<string, number>();
      for (const t of toks) tf.set(t, (tf.get(t) ?? 0) + 1);
      for (const t of tf.keys()) this.df.set(t, (this.df.get(t) ?? 0) + 1);
      return [s.id, { tf, len: toks.length }];
    }));
    this.avg = [...this.docs.values()].reduce((a, d) => a + d.len, 0) / Math.max(1, this.docs.size);
  }
  score(id: string, query: string): number {
    const d = this.docs.get(id);
    if (!d) return 0;
    const N = this.docs.size;
    let s = 0;
    for (const t of new Set(tokenize(query))) {
      const f = d.tf.get(t);
      if (!f) continue;
      const df = this.df.get(t) ?? 0;
      s += Math.log(1 + (N - df + 0.5) / (df + 0.5)) * ((f * 2.2) / (f + 1.2 * (0.25 + (0.75 * d.len) / this.avg)));
    }
    return s;
  }
}

const labelForNaics = (code: string) => Object.values(CAPABILITIES).find((c) => c.naics === code)?.label ?? "";

export interface MatchResult { matches: Match[]; excluded: Exclusion[]; /** eligible suppliers whose capability fits the request at all */ relevant: number }

export class Matcher {
  private index: StatementIndex;
  constructor(private suppliers: Supplier[], private weights: Weights = DEFAULT_WEIGHTS) {
    this.index = new StatementIndex(suppliers);
  }

  match(r: SourcingRequest, opts: { limit?: number; fairExposure?: boolean } = {}): MatchResult {
    const { limit = 10, fairExposure = true } = opts;
    const excluded: Exclusion[] = [];
    const eligible: Supplier[] = [];
    for (const s of this.suppliers) {
      const why = eligibility(s, r);
      if (why) excluded.push({ supplier: s, reason: why }); else eligible.push(s);
    }

    const raw = eligible.map((s) => ({ s, rel: this.index.score(s.id, `${r.keywords} ${r.text}`) + (r.naics.some((n) => s.naics.includes(n)) ? 3 : 0) }));
    const maxRel = Math.max(1e-9, ...raw.map((x) => x.rel));

    const scored: Match[] = raw
      .filter((x) => x.rel > 0)
      .map(({ s, rel }) => {
        const relevance = rel / maxRel;
        const dist = r.location ? miles(r.location, s) : null;
        const proximity = dist === null ? 0.5 : Math.max(0, 1 - dist / 1500);
        const capacity = Math.min(1, Math.log10(Math.max(1, s.annualCapacityUsd / Math.max(1, r.valueUsd))) / 1 + 0.4);
        const performance = s.performance === null ? 0.6 : (s.performance - 1) / 4;    // newcomers get a neutral score
        const breakdown = { relevance, proximity, capacity, performance };
        const w = this.weights;
        const score = w.relevance * relevance + w.proximity * proximity + w.capacity * capacity + w.performance * performance;

        const certs = validCerts(s, r.neededBy);
        const reasons = [
          `Capability match ${Math.round(relevance * 100)}%${r.naics.some((n) => s.naics.includes(n)) ? " (NAICS match)" : ""}`,
          `Certified ${certs.join(", ")}`,
          dist === null ? "Location not considered" : `${Math.round(dist)} miles away (${s.city}, ${s.state})`,
          s.performance === null ? "No past engagements yet" : `Past performance ${s.performance}/5 over ${s.pastAwards} engagement(s)`,
        ];
        const warnings = s.certifications
          .filter((c) => c.status === "verified" && c.expires >= r.neededBy && daysBetween(r.neededBy, c.expires) < 120)
          .map((c) => `${c.type} certification expires ${c.expires}, within 4 months of the start date: request renewal evidence`);
        return { supplier: s, score, breakdown, reasons, warnings, firstTime: s.pastAwards === 0 };
      })
      .sort((a, b) => b.score - a.score);

    return { matches: fairExposure ? fairRerank(scored, limit) : scored.slice(0, limit), excluded, relevant: scored.length };
  }
}

/**
 * Fair-exposure re-rank: if qualified first-time suppliers exist, make sure at least one appears in the top 5 when
 * its score is within 15% of the 5th result. Supplier diversity programs exist partly to widen the supplier base;
 * a pure score ranking keeps rewarding incumbents because only incumbents have performance history.
 */
export function fairRerank(sorted: Match[], limit: number, window = 5, tolerance = 0.15): Match[] {
  const top = sorted.slice(0, limit);
  if (top.slice(0, window).some((m) => m.firstTime) || top.length < window) return top;
  const cutoff = top[window - 1]!.score * (1 - tolerance);
  const idx = sorted.findIndex((m, i) => i >= window && m.firstTime && m.score >= cutoff);
  if (idx < 0) return top;
  const promoted = { ...sorted[idx]!, reasons: [...sorted[idx]!.reasons, "Promoted for fair exposure: qualified first-time supplier within 15% of the top 5"] };
  const rest = sorted.filter((_, i) => i !== idx);
  return [...rest.slice(0, window - 1), promoted, ...rest.slice(window - 1)].slice(0, limit);
}
