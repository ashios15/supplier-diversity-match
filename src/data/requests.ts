import type { CapabilityKey, CertType } from "../core/types";

/**
 * Golden buyer requests, written the way category buyers phrase sourcing needs. `expect` holds what a careful
 * analyst would extract; `truth` is the capability the buyer actually needs, used to judge relevance.
 */
export interface GoldenRequest {
  id: string;
  text: string;
  truth: CapabilityKey;
  expect: { certsAnyOf: CertType[]; deliverToState: string | null; valueUsd: number; neededBy: string | null };
}

export const REQUESTS: GoldenRequest[] = [
  { id: "R-01", truth: "facilities", text: "Need a minority-owned janitorial company for our Raleigh campus, about $250k a year, starting 2027-02-01.",
    expect: { certsAnyOf: ["MBE"], deliverToState: "NC", valueUsd: 250000, neededBy: "2027-02-01" } },
  { id: "R-02", truth: "it", text: "Looking for a women-owned IT services firm for help desk and endpoint support in Texas, $1.2M annual.",
    expect: { certsAnyOf: ["WBE"], deliverToState: "TX", valueUsd: 1200000, neededBy: null } },
  { id: "R-03", truth: "logistics", text: "Veteran-owned trucking partner for regional freight out of Atlanta, roughly $400k.",
    expect: { certsAnyOf: ["VBE", "SDVOSB"], deliverToState: "GA", valueUsd: 400000, neededBy: null } },
  { id: "R-04", truth: "catering", text: "Diverse-owned caterer for quarterly employee events in Chicago, $60k per year.",
    expect: { certsAnyOf: [], deliverToState: "IL", valueUsd: 60000, neededBy: null } },
  { id: "R-05", truth: "machining", text: "CNC machining supplier for precision aerospace parts, any diversity certification, Detroit area, $800k.",
    expect: { certsAnyOf: [], deliverToState: "MI", valueUsd: 800000, neededBy: null } },
  { id: "R-06", truth: "marketing", text: "Women-owned or LGBTQ-owned agency for printing and signage for a product launch in New Jersey, $150k.",
    expect: { certsAnyOf: ["WBE", "LGBTBE"], deliverToState: "NJ", valueUsd: 150000, neededBy: null } },
  { id: "R-07", truth: "staffing", text: "Temporary labor for our Houston warehouse peak season from a minority-owned staffing firm, $500k, start 2027-09-15.",
    expect: { certsAnyOf: ["MBE"], deliverToState: "TX", valueUsd: 500000, neededBy: "2027-09-15" } },
  { id: "R-08", truth: "electrical", text: "Electrical contractor for lighting retrofits and EV charger installation in Phoenix, HUBZone or 8(a) preferred, $300k.",
    expect: { certsAnyOf: ["HUBZone", "8a"], deliverToState: "AZ", valueUsd: 300000, neededBy: null } },
  { id: "R-09", truth: "supplies", text: "Office supplies and breakroom supplies distributor, diverse-owned, delivering to Charlotte, $90k.",
    expect: { certsAnyOf: [], deliverToState: "NC", valueUsd: 90000, neededBy: null } },
  { id: "R-10", truth: "consulting", text: "Change management consultants for an ERP rollout, service-disabled veteran-owned, Dallas, $200k.",
    expect: { certsAnyOf: ["SDVOSB"], deliverToState: "TX", valueUsd: 200000, neededBy: null } },
  { id: "R-11", truth: "it", text: "Data engineering and dashboards partner, minority-owned, for our Newark office, $350k.",
    expect: { certsAnyOf: ["MBE"], deliverToState: "NJ", valueUsd: 350000, neededBy: null } },
  { id: "R-12", truth: "facilities", text: "Disability-owned or veteran-owned cleaning and day porter services for Atlanta offices, $120k.",
    expect: { certsAnyOf: ["DOBE", "VBE", "SDVOSB"], deliverToState: "GA", valueUsd: 120000, neededBy: null } },
  { id: "R-13", truth: "logistics", text: "Last-mile delivery and warehousing in Illinois, women-owned, $700k, starting 2027-04-01.",
    expect: { certsAnyOf: ["WBE"], deliverToState: "IL", valueUsd: 700000, neededBy: "2027-04-01" } },
  { id: "R-14", truth: "staffing", text: "IT staff augmentation, any certified diverse supplier, nationwide is fine, $1M.",
    expect: { certsAnyOf: [], deliverToState: null, valueUsd: 1000000, neededBy: null } },
];
