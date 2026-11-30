import { describe, expect, it } from "vitest";
import { eligibility, fairRerank, Matcher, miles, validCerts } from "../src/core/match";
import { parseMoney, RuleParser } from "../src/core/parse";
import { evaluateMatching } from "../src/core/evaluate";
import { advance, certAlerts, diverseSpend, onboardingFunnel, syntheticPOs } from "../src/core/manage";
import { TODAY } from "../src/core/dates";
import type { Match, SourcingRequest, Supplier } from "../src/core/types";
import { REQUESTS } from "../src/data/requests";
import { generateSuppliers, SUPPLIERS } from "../src/data/suppliers";

const supplier = (over: Partial<Supplier> = {}): Supplier => ({
  id: "S-T", name: "Test Co", city: "Raleigh", state: "NC", lat: 35.78, lon: -78.64, servesStates: ["NC"], naics: ["561720"],
  capability: "Commercial janitorial services", annualCapacityUsd: 1_000_000, employees: 20, performance: 4.5, pastAwards: 2, status: "active",
  certifications: [{ type: "MBE", body: "NMSDC", number: "N-1", expires: "2028-01-01", status: "verified" }], _truth: "facilities", ...over,
});
const request = (over: Partial<SourcingRequest> = {}): SourcingRequest => ({
  id: "R", text: "janitorial", naics: ["561720"], keywords: "janitorial cleaning", certsAnyOf: ["MBE"], deliverToState: "NC",
  valueUsd: 200_000, neededBy: "2027-01-01", location: { lat: 35.78, lon: -78.64 }, ...over,
});

describe("directory", () => {
  it("is deterministic and realistic enough to test against", () => {
    expect(generateSuppliers(50)).toEqual(generateSuppliers(50));
    expect(SUPPLIERS.length).toBe(600);
    expect(SUPPLIERS.some((s) => s.certifications.some((c) => c.expires < TODAY))).toBe(true);   // some expired
    expect(SUPPLIERS.some((s) => s.certifications.some((c) => c.status === "pending"))).toBe(true);
  });
});

describe("eligibility", () => {
  it("accepts a qualified supplier and explains every exclusion", () => {
    expect(eligibility(supplier(), request())).toBeNull();
    expect(eligibility(supplier({ status: "applied" }), request())).toMatch(/status/);
    expect(eligibility(supplier(), request({ certsAnyOf: ["WBE"] }))).toMatch(/Needs one of WBE/);
    expect(eligibility(supplier(), request({ deliverToState: "TX" }))).toMatch(/serve TX/);
    expect(eligibility(supplier({ annualCapacityUsd: 100_000 }), request())).toMatch(/Capacity/);
  });

  it("only counts certifications that are verified and valid on the start date", () => {
    const s = supplier({ certifications: [
      { type: "MBE", body: "NMSDC", number: "1", expires: "2026-12-31", status: "verified" },
      { type: "WBE", body: "WBENC", number: "2", expires: "2029-01-01", status: "pending" },
    ] });
    expect(validCerts(s, "2026-12-01")).toEqual(["MBE"]);
    expect(validCerts(s, "2027-02-01")).toEqual([]);
    expect(eligibility(s, request({ neededBy: "2027-02-01" }))).toMatch(/No verified/);
  });

  it("treats nationwide suppliers as serving every state", () => {
    expect(eligibility(supplier({ servesStates: ["NATIONWIDE"] }), request({ deliverToState: "AZ" }))).toBeNull();
  });
});

describe("matching", () => {
  it("ranks the relevant supplier first and explains the score", () => {
    const m = new Matcher([supplier(), supplier({ id: "S-2", capability: "CNC machining of aerospace parts", naics: ["332710"], _truth: "machining" })]);
    const { matches } = m.match(request());
    expect(matches[0]!.supplier.id).toBe("S-T");
    expect(matches[0]!.reasons.join(" ")).toMatch(/NAICS match/);
  });

  it("warns when a certification expires soon after the start date", () => {
    const s = supplier({ certifications: [{ type: "MBE", body: "NMSDC", number: "1", expires: "2027-02-15", status: "verified" }] });
    const { matches } = new Matcher([s]).match(request({ neededBy: "2027-01-01" }));
    expect(matches[0]!.warnings[0]).toMatch(/expires 2027-02-15/);
  });

  it("doesn't punish suppliers with no history", () => {
    const veteran = supplier({ id: "A", performance: 3.0, pastAwards: 3 });   // a middling record scores below the neutral prior
    const newcomer = supplier({ id: "B", performance: null, pastAwards: 0 });
    const { matches } = new Matcher([veteran, newcomer]).match(request(), { fairExposure: false });
    const b = matches.find((x) => x.supplier.id === "B")!;
    const a = matches.find((x) => x.supplier.id === "A")!;
    expect(b.breakdown.performance).toBeGreaterThan(a.breakdown.performance);
  });

  it("fair-exposure re-rank promotes a close first-time supplier into the top 5", () => {
    const mk = (id: string, score: number, firstTime: boolean): Match => ({ supplier: supplier({ id }), score, breakdown: { relevance: 1, proximity: 1, capacity: 1, performance: 1 }, reasons: [], warnings: [], firstTime });
    const sorted = [mk("1", 1, false), mk("2", 0.99, false), mk("3", 0.98, false), mk("4", 0.97, false), mk("5", 0.96, false), mk("6", 0.9, true)];
    const out = fairRerank(sorted, 6);
    expect(out.slice(0, 5).map((m) => m.supplier.id)).toContain("6");
    // ... but not when the newcomer is far behind
    const far = [...sorted.slice(0, 5), mk("6", 0.5, true)];
    expect(fairRerank(far, 6).slice(0, 5).map((m) => m.supplier.id)).not.toContain("6");
  });

  it("computes distances", () => {
    expect(miles({ lat: 35.78, lon: -78.64 }, { lat: 35.23, lon: -80.84 })).toBeGreaterThan(120);
    expect(miles({ lat: 35.78, lon: -78.64 }, { lat: 35.23, lon: -80.84 })).toBeLessThan(140);
  });
});

describe("request parsing", () => {
  it("parses money in buyer shorthand", () => {
    expect(parseMoney("about $250k a year")).toBe(250_000);
    expect(parseMoney("$1.2M annual")).toBe(1_200_000);
    expect(parseMoney("no budget yet")).toBeNull();
  });

  it("maps certification phrases, including the service-disabled special case", async () => {
    const p = new RuleParser();
    expect((await p.parse("x", "veteran-owned trucking in Atlanta", TODAY)).certsAnyOf.sort()).toEqual(["SDVOSB", "VBE"]);
    expect((await p.parse("x", "service-disabled veteran-owned consultants", TODAY)).certsAnyOf).toEqual(["SDVOSB"]);
    expect((await p.parse("x", "any diverse supplier", TODAY)).certsAnyOf).toEqual([]);
  });
});

describe("evaluation gate", () => {
  it("passes with zero hard-rule violations and reports sourcing gaps separately", async () => {
    const r = await evaluateMatching(new Matcher(SUPPLIERS), new RuleParser(), REQUESTS, SUPPLIERS, TODAY);
    expect(r.violations).toBe(0);
    expect(r.pass).toBe(true);
    expect(r.gaps.length).toBeLessThan(REQUESTS.length / 2);
  });
});

describe("supplier management", () => {
  it("builds a work queue ordered by urgency", () => {
    const alerts = certAlerts(SUPPLIERS, TODAY);
    expect(alerts.length).toBeGreaterThan(0);
    const firstNonExpired = alerts.findIndex((a) => a.kind !== "expired");
    expect(alerts.slice(firstNonExpired).some((a) => a.kind === "expired")).toBe(false);
  });

  it("tracks the onboarding funnel and the buyer pipeline", () => {
    const f = onboardingFunnel(SUPPLIERS);
    expect(f.active + f.applied + f.documents_submitted + f.suspended).toBe(SUPPLIERS.length);
    let p = advance([], "R-01", "S-001", "shortlisted", 1);
    p = advance(p, "R-01", "S-001", "contacted", 2);
    expect(p).toEqual([{ requestId: "R-01", supplierId: "S-001", stage: "contacted", updatedAt: 2 }]);
  });

  it("counts spend as diverse only when the certification was valid on the PO date", () => {
    const s = supplier({ certifications: [{ type: "WBE", body: "WBENC", number: "1", expires: "2026-06-01", status: "verified" }] });
    const r = diverseSpend([
      { id: "1", supplierId: "S-T", category: "facilities", amountUsd: 100, date: "2026-03-01" },
      { id: "2", supplierId: "S-T", category: "facilities", amountUsd: 100, date: "2026-09-01" },
      { id: "3", supplierId: null, category: "facilities", amountUsd: 200, date: "2026-03-01" },
    ], [s], 0.1);
    expect(r.diverse).toBe(100);
    expect(r.share).toBeCloseTo(0.25);
    expect(syntheticPOs(SUPPLIERS)).toHaveLength(400);
  });
});
