import type { CapabilityKey, Certification, CertType, Supplier, SupplierStatus } from "../core/types";
import { CAPABILITIES, CERTS } from "../core/types";

/**
 * Synthetic supplier directory. Company names, numbers and statements are generated; any resemblance to a real
 * business is accidental. Seeded, so every run produces the same directory.
 */
function mulberry32(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const METROS = [
  { city: "Raleigh", state: "NC", lat: 35.78, lon: -78.64, region: ["NC", "SC", "VA"] },
  { city: "Charlotte", state: "NC", lat: 35.23, lon: -80.84, region: ["NC", "SC", "GA"] },
  { city: "Atlanta", state: "GA", lat: 33.75, lon: -84.39, region: ["GA", "AL", "TN", "SC"] },
  { city: "Houston", state: "TX", lat: 29.76, lon: -95.37, region: ["TX", "LA"] },
  { city: "Dallas", state: "TX", lat: 32.78, lon: -96.8, region: ["TX", "OK"] },
  { city: "Chicago", state: "IL", lat: 41.88, lon: -87.63, region: ["IL", "IN", "WI"] },
  { city: "Newark", state: "NJ", lat: 40.74, lon: -74.17, region: ["NJ", "NY", "PA"] },
  { city: "Detroit", state: "MI", lat: 42.33, lon: -83.05, region: ["MI", "OH"] },
  { city: "Phoenix", state: "AZ", lat: 33.45, lon: -112.07, region: ["AZ", "NM", "NV"] },
] as const;

/** How suppliers describe each capability. Several phrasings per capability so matching can't rely on one keyword. */
const STATEMENTS: Record<CapabilityKey, string[]> = {
  it: [
    "Custom software development, cloud migration and application support for enterprise clients.",
    "Managed IT services: help desk, network administration, endpoint management and cybersecurity monitoring.",
    "Data engineering, BI dashboards and web application development in modern frameworks.",
  ],
  facilities: [
    "Commercial janitorial and custodial services for offices, warehouses and campuses.",
    "Facility maintenance, deep cleaning, floor care and day porter services.",
    "Green-certified cleaning, sanitation and building upkeep for corporate sites.",
  ],
  staffing: [
    "Temporary and contract-to-hire staffing for administrative, warehouse and light industrial roles.",
    "IT and professional staff augmentation with vetted recruiters and fast placement.",
    "Workforce solutions: payrolling, temp labor and seasonal hiring programs.",
  ],
  marketing: [
    "Brand strategy, digital marketing campaigns, creative design and video production.",
    "Commercial printing, promotional products, signage and direct mail.",
    "Multicultural marketing, social media management and event branding.",
  ],
  logistics: [
    "Regional trucking, LTL and full truckload freight with real-time tracking.",
    "Last-mile delivery, warehousing and third-party logistics (3PL) services.",
    "Freight brokerage, expedited shipping and fleet transportation.",
  ],
  electrical: [
    "Commercial electrical contracting: installation, wiring, lighting retrofits and panel upgrades.",
    "Low-voltage cabling, data center electrical work and EV charger installation.",
    "Licensed electricians for tenant build-outs, maintenance and emergency repairs.",
  ],
  supplies: [
    "Distributor of office supplies, paper products, breakroom and janitorial supplies.",
    "Wholesale cleaning chemicals, PPE, paper towels and facility consumables.",
    "Office products and furniture procurement with next-day delivery.",
  ],
  machining: [
    "CNC machining, precision turned parts and prototype fabrication for aerospace and automotive.",
    "Precision metal components, milling, grinding and ISO 9001 quality inspection.",
    "Contract manufacturing of machined parts, assemblies and tooling.",
  ],
  consulting: [
    "Management consulting: operations improvement, change management and program management.",
    "Strategy, process redesign and supplier diversity program consulting.",
    "Project management office (PMO) support, business analysis and training.",
  ],
  catering: [
    "Corporate catering, boxed lunches and event food service.",
    "Full-service catering for conferences, galas and employee events.",
    "Cafeteria management, breakroom food service and meal programs.",
  ],
};

const NAME_A = ["Summit", "Blue Ridge", "Keystone", "Magnolia", "Harbor", "Pioneer", "Cardinal", "Evergreen", "Liberty", "Sunrise", "Riverbend", "Ironwood", "Northstar", "Crescent", "Granite"];
const NAME_B: Record<CapabilityKey, string[]> = {
  it: ["Tech Solutions", "Digital", "Systems", "Data Labs"], facilities: ["Facility Services", "Cleaning Co.", "Building Care"],
  staffing: ["Staffing", "Workforce Group", "Talent Partners"], marketing: ["Creative", "Media & Print", "Marketing Group"],
  logistics: ["Logistics", "Freight", "Transport"], electrical: ["Electric", "Electrical Contractors", "Power Systems"],
  supplies: ["Supply Co.", "Distribution", "Office Products"], machining: ["Precision", "Machine Works", "Manufacturing"],
  consulting: ["Consulting", "Advisory", "Partners"], catering: ["Catering", "Kitchen & Events", "Food Service"],
};

const CERT_POOL: CertType[] = ["MBE", "MBE", "MBE", "WBE", "WBE", "VBE", "SDVOSB", "HUBZone", "8a", "LGBTBE", "DOBE"];

export function generateSuppliers(n = 600, seed = 42, today = "2026-11-30"): Supplier[] {
  const rand = mulberry32(seed);
  const pick = <T,>(xs: readonly T[]): T => xs[Math.floor(rand() * xs.length)]!;
  const caps = Object.keys(CAPABILITIES) as CapabilityKey[];
  const base = Date.parse(today);
  const out: Supplier[] = [];
  for (let i = 0; i < n; i++) {
    const cap = caps[i % caps.length]!;
    const metro = pick(METROS);
    const certCount = rand() < 0.25 ? 2 : 1;
    const certs: Certification[] = [];
    while (certs.length < certCount) {
      const type = pick(CERT_POOL);
      if (certs.some((c) => c.type === type)) continue;
      // Expiry between 4 months ago and 30 months out: some expired, some expiring soon, most valid.
      const days = Math.round(-120 + rand() * 1020);
      const r = rand();
      certs.push({
        type, body: CERTS[type].body, number: `${CERTS[type].body.replace(/\W/g, "").slice(0, 4).toUpperCase()}-${100000 + Math.floor(rand() * 899999)}`,
        expires: new Date(base + days * 86400000).toISOString().slice(0, 10),
        status: r < 0.82 ? "verified" : r < 0.95 ? "pending" : "rejected",
      });
    }
    const employees = Math.round(5 + rand() * rand() * 400);
    const engaged = rand() < 0.55;
    const statusRoll = rand();
    const status: SupplierStatus = statusRoll < 0.8 ? "active" : statusRoll < 0.9 ? "documents_submitted" : statusRoll < 0.96 ? "applied" : "suspended";
    // Some suppliers also list an adjacent capability, as real capability statements do.
    const extra = rand() < 0.3 ? pick(STATEMENTS[pick(caps)]) : "";
    const statement = pick(STATEMENTS[cap]) + (extra ? ` Also offers ${extra.charAt(0).toLowerCase()}${extra.slice(1)}` : "");
    out.push({
      id: `S-${String(i + 1).padStart(3, "0")}`,
      name: `${pick(NAME_A)} ${pick(NAME_B[cap])}${rand() < 0.4 ? " LLC" : " Inc."}`,
      city: metro.city, state: metro.state,
      lat: metro.lat + (rand() - 0.5) * 0.4, lon: metro.lon + (rand() - 0.5) * 0.4,
      servesStates: rand() < 0.15 ? ["NATIONWIDE"] : [...metro.region],
      naics: [CAPABILITIES[cap].naics],
      capability: statement,
      certifications: certs,
      annualCapacityUsd: Math.round((employees * (40000 + rand() * 80000)) / 1000) * 1000,
      employees,
      performance: engaged ? Math.round((3 + rand() * 2) * 10) / 10 : null,
      pastAwards: engaged ? 1 + Math.floor(rand() * 6) : 0,
      status,
      _truth: cap,
    });
  }
  return out;
}

export const SUPPLIERS = generateSuppliers();
