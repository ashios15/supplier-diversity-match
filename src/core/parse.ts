import type { CertType, SourcingRequest } from "./types";
import { CAPABILITIES } from "./types";
import { METROS } from "../data/suppliers";

/** Turns a buyer's free-text need into structured criteria. A parser interface lets Claude replace the rules. */
export interface RequestParser {
  parse(id: string, text: string, today: string): Promise<SourcingRequest>;
}

const CERT_WORDS: Array<[RegExp, CertType[]]> = [
  [/\bminority[- ]owned|\bmbe\b/i, ["MBE"]],
  [/\bwom[ae]n[- ]owned|\bwbe\b/i, ["WBE"]],
  [/\bservice[- ]disabled|\bsdvosb\b/i, ["SDVOSB"]],
  [/\bveteran[- ]owned|\bvbe\b/i, ["VBE", "SDVOSB"]],
  [/\bhubzone\b/i, ["HUBZone"]],
  [/\b8\(a\)|\b8a\b/i, ["8a"]],
  [/\blgbt\w*[- ]owned|\blgbtbe\b/i, ["LGBTBE"]],
  [/\bdisability[- ]owned|\bdobe\b/i, ["DOBE"]],
];

const CAPABILITY_WORDS: Array<[RegExp, keyof typeof CAPABILITIES]> = [
  [/\b(software|it services?|cloud|help ?desk|cyber|developers?|web app|data engineering|dashboards?)\b/i, "it"],
  [/\b(janitorial|cleaning|custodial|porter|sanitation)\b/i, "facilities"],
  [/\b(staffing|temp(orary)? (labor|workers|staff)|recruit|staff augmentation)\b/i, "staffing"],
  [/\b(marketing|printing|print|signage|promotional|branding|creative)\b/i, "marketing"],
  [/\b(trucking|freight|logistics|shipping|delivery|3pl|warehous)/i, "logistics"],
  [/\b(electrical|electrician|wiring|lighting retrofit|ev charg)/i, "electrical"],
  [/\b(office supplies|paper products|breakroom supplies|ppe|consumables)\b/i, "supplies"],
  [/\b(machining|machined|cnc|fabrication|precision parts)\b/i, "machining"],
  [/\b(consulting|consultants?|change management|pmo|process redesign)\b/i, "consulting"],
  [/\b(catering|boxed lunch|food service|event food)\b/i, "catering"],
];

const STATES: Record<string, string> = {
  "north carolina": "NC", "south carolina": "SC", georgia: "GA", texas: "TX", illinois: "IL", "new jersey": "NJ",
  "new york": "NY", michigan: "MI", ohio: "OH", arizona: "AZ", virginia: "VA", pennsylvania: "PA", tennessee: "TN",
};

export function parseMoney(text: string): number | null {
  const m = text.match(/\$\s?(\d+(?:[.,]\d+)?)\s*(k|m|million|thousand)?/i);
  if (!m) return null;
  const n = Number(m[1]!.replace(/,/g, ""));
  const unit = (m[2] ?? "").toLowerCase();
  return unit.startsWith("m") ? n * 1_000_000 : unit === "k" || unit === "thousand" ? n * 1000 : n;
}

export class RuleParser implements RequestParser {
  async parse(id: string, text: string, today: string): Promise<SourcingRequest> {
    const certs = new Set<CertType>();
    for (const [re, types] of CERT_WORDS) if (re.test(text)) types.forEach((t) => certs.add(t));
    if (/\bservice[- ]disabled/i.test(text)) certs.delete("VBE");

    const naics = CAPABILITY_WORDS.filter(([re]) => re.test(text)).map(([, k]) => CAPABILITIES[k].naics);

    let state: string | null = null;
    for (const [name, abbr] of Object.entries(STATES)) if (new RegExp(`\\b${name}\\b`, "i").test(text)) state = abbr;
    const abbr = text.match(/\b(?:in|to|for)\s+([A-Z]{2})\b/);
    if (!state && abbr && Object.values(STATES).includes(abbr[1]!)) state = abbr[1]!;
    const metro = METROS.find((m) => new RegExp(`\\b${m.city}\\b`, "i").test(text));
    if (!state && metro) state = metro.state;

    const iso = text.match(/\b(20\d\d-\d\d-\d\d)\b/)?.[1];
    return {
      id, text,
      naics: [...new Set(naics)],
      keywords: text,
      certsAnyOf: [...certs],
      deliverToState: state,
      valueUsd: parseMoney(text) ?? 0,
      neededBy: iso ?? today,
      location: metro ? { lat: metro.lat, lon: metro.lon } : null,
    };
  }
}
