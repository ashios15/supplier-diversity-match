/** Certification types used in US supplier diversity programs, with the body that usually certifies them. */
export const CERTS = {
  MBE: { label: "Minority-owned (MBE)", body: "NMSDC" },
  WBE: { label: "Women-owned (WBE)", body: "WBENC" },
  VBE: { label: "Veteran-owned (VBE)", body: "NaVOBA" },
  SDVOSB: { label: "Service-disabled veteran-owned (SDVOSB)", body: "SBA VetCert" },
  HUBZone: { label: "HUBZone small business", body: "SBA" },
  "8a": { label: "SBA 8(a) program", body: "SBA" },
  LGBTBE: { label: "LGBTQ+-owned (LGBTBE)", body: "NGLCC" },
  DOBE: { label: "Disability-owned (DOBE)", body: "Disability:IN" },
} as const;
export type CertType = keyof typeof CERTS;

export const CAPABILITIES = {
  it: { label: "IT services & software", naics: "541512" },
  facilities: { label: "Facilities & janitorial", naics: "561720" },
  staffing: { label: "Staffing", naics: "561320" },
  marketing: { label: "Marketing & print", naics: "541810" },
  logistics: { label: "Logistics & trucking", naics: "484110" },
  electrical: { label: "Electrical construction", naics: "238210" },
  supplies: { label: "Office & janitorial supplies", naics: "424120" },
  machining: { label: "Precision machining", naics: "332710" },
  consulting: { label: "Management consulting", naics: "541611" },
  catering: { label: "Catering & events", naics: "722320" },
} as const;
export type CapabilityKey = keyof typeof CAPABILITIES;

export interface Certification {
  type: CertType;
  body: string;
  number: string;
  expires: string;                       // ISO date
  status: "verified" | "pending" | "rejected";
}

export type SupplierStatus = "applied" | "documents_submitted" | "active" | "suspended";

export interface Supplier {
  id: string;
  name: string;
  city: string;
  state: string;
  lat: number;
  lon: number;
  servesStates: string[];                // where they deliver
  naics: string[];
  capability: string;                    // free-text capability statement, as a supplier would write it
  certifications: Certification[];
  annualCapacityUsd: number;             // largest engagement they can take on per year
  employees: number;
  performance: number | null;            // 1–5 from past engagements, null if never engaged
  pastAwards: number;                    // engagements won with this buyer
  status: SupplierStatus;
  /** Ground truth for evaluation only (the generator's intended capability). Never shown or used by the engine. */
  _truth: CapabilityKey;
}

/** A buyer's sourcing need, structured. Free text is parsed into this by a parser (rules or Claude). */
export interface SourcingRequest {
  id: string;
  text: string;                          // what the buyer typed
  naics: string[];                       // preferred NAICS codes (soft)
  keywords: string;                      // used for relevance
  certsAnyOf: CertType[];                // empty = any diverse certification
  deliverToState: string | null;
  valueUsd: number;                      // expected annual value
  neededBy: string;                      // ISO date the work starts
  location: { lat: number; lon: number } | null;
}

export interface ScoreBreakdown {
  relevance: number;    // 0–1 text + NAICS
  proximity: number;    // 0–1
  capacity: number;     // 0–1 headroom over the request value
  performance: number;  // 0–1 (neutral 0.6 for never-engaged suppliers, so newcomers aren't punished)
}

export interface Match {
  supplier: Supplier;
  score: number;
  breakdown: ScoreBreakdown;
  reasons: string[];
  warnings: string[];   // e.g. certification expiring before work starts
  firstTime: boolean;   // never awarded by this buyer
}

export interface Exclusion { supplier: Supplier; reason: string }
