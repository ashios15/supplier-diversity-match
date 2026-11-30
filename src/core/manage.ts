import type { CapabilityKey, Supplier } from "./types";
import { CAPABILITIES } from "./types";

const days = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86400000);

/** Work queue for the supplier diversity team: verifications to do, renewals to chase, expired certifications. */
export interface CertAlert {
  supplierId: string;
  supplierName: string;
  type: string;
  kind: "pending_verification" | "expiring" | "expired" | "rejected";
  detail: string;
  dueInDays: number | null;
}

export function certAlerts(suppliers: Supplier[], today: string, windowDays = 90): CertAlert[] {
  const out: CertAlert[] = [];
  for (const s of suppliers) {
    if (s.status === "suspended") continue;
    for (const c of s.certifications) {
      const d = days(today, c.expires);
      const base = { supplierId: s.id, supplierName: s.name, type: c.type };
      if (c.status === "pending") out.push({ ...base, kind: "pending_verification", detail: `Verify ${c.type} certificate ${c.number} with ${c.body}`, dueInDays: null });
      else if (c.status === "rejected") out.push({ ...base, kind: "rejected", detail: `${c.body} could not confirm ${c.number}; contact supplier`, dueInDays: null });
      else if (d < 0) out.push({ ...base, kind: "expired", detail: `Expired ${-d} days ago: excluded from matching until renewed`, dueInDays: d });
      else if (d <= windowDays) out.push({ ...base, kind: "expiring", detail: `Expires in ${d} days: request renewal evidence`, dueInDays: d });
    }
  }
  const order = { expired: 0, expiring: 1, pending_verification: 2, rejected: 3 };
  return out.sort((a, b) => order[a.kind] - order[b.kind] || (a.dueInDays ?? 999) - (b.dueInDays ?? 999));
}

/** Onboarding funnel: where suppliers are in the lifecycle. */
export function onboardingFunnel(suppliers: Supplier[]): Record<Supplier["status"], number> {
  const f = { applied: 0, documents_submitted: 0, active: 0, suspended: 0 };
  for (const s of suppliers) f[s.status]++;
  return f;
}

/** A buyer's shortlist for one sourcing request moves through these stages. */
export const STAGES = ["shortlisted", "contacted", "quoted", "awarded", "declined"] as const;
export type Stage = (typeof STAGES)[number];

export interface PipelineItem { requestId: string; supplierId: string; stage: Stage; updatedAt: number; note?: string }

export function advance(items: PipelineItem[], requestId: string, supplierId: string, stage: Stage, now = Date.now()): PipelineItem[] {
  const rest = items.filter((i) => !(i.requestId === requestId && i.supplierId === supplierId));
  return [...rest, { requestId, supplierId, stage, updatedAt: now }];
}

/**
 * Diverse spend reporting (Tier 1: spend paid directly to certified diverse suppliers). Synthetic purchase orders
 * stand in for an ERP extract. Spend only counts as diverse if the certification was valid on the PO date.
 */
export interface PurchaseOrder { id: string; supplierId: string | null; category: CapabilityKey; amountUsd: number; date: string }

export function diverseSpend(pos: PurchaseOrder[], suppliers: Supplier[], goalShare: number) {
  const byId = new Map(suppliers.map((s) => [s.id, s]));
  const rows = (Object.keys(CAPABILITIES) as CapabilityKey[]).map((cat) => {
    const inCat = pos.filter((p) => p.category === cat);
    const total = inCat.reduce((s, p) => s + p.amountUsd, 0);
    const diverse = inCat
      .filter((p) => {
        const s = p.supplierId ? byId.get(p.supplierId) : undefined;
        return s?.certifications.some((c) => c.status === "verified" && c.expires >= p.date);
      })
      .reduce((s, p) => s + p.amountUsd, 0);
    return { category: cat, label: CAPABILITIES[cat].label, total, diverse, share: total ? diverse / total : 0 };
  });
  const total = rows.reduce((s, r) => s + r.total, 0);
  const diverse = rows.reduce((s, r) => s + r.diverse, 0);
  return { rows, total, diverse, share: total ? diverse / total : 0, goalShare, gapUsd: Math.max(0, goalShare * total - diverse) };
}

/** Seeded synthetic purchase orders for the reporting view. */
export function syntheticPOs(suppliers: Supplier[], seed = 9, year = 2026): PurchaseOrder[] {
  let x = seed;
  const rand = () => ((x = (x * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
  const cats = Object.keys(CAPABILITIES) as CapabilityKey[];
  const out: PurchaseOrder[] = [];
  for (let i = 0; i < 400; i++) {
    const category = cats[Math.floor(rand() * cats.length)]!;
    const diverseCandidates = suppliers.filter((s) => s._truth === category && s.pastAwards > 0);
    const useDiverse = rand() < 0.14 && diverseCandidates.length > 0;
    const month = 1 + Math.floor(rand() * 11);
    out.push({
      id: `PO-${10000 + i}`,
      supplierId: useDiverse ? diverseCandidates[Math.floor(rand() * diverseCandidates.length)]!.id : null,   // null = non-diverse incumbent
      category,
      amountUsd: Math.round(5000 + rand() * rand() * 250000),
      date: `${year}-${String(month).padStart(2, "0")}-15`,
    });
  }
  return out;
}
