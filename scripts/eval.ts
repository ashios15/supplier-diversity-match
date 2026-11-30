/**
 * Evaluates matching on the golden requests and exits non-zero if a gate fails.
 *   npm run eval                 rule-based request parser
 *   npm run eval:claude          Claude parser (needs credentials; 14 API calls)
 *   npm run eval -- --no-fair    turn off the fair-exposure re-rank, to compare
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { Matcher } from "../src/core/match";
import { RuleParser, type RequestParser } from "../src/core/parse";
import { evaluateMatching } from "../src/core/evaluate";
import { REQUESTS } from "../src/data/requests";
import { SUPPLIERS } from "../src/data/suppliers";
import { TODAY } from "../src/core/dates";

const args = process.argv.slice(2);
const useClaude = args.includes("--parser") && args[args.indexOf("--parser") + 1] === "claude";
const fair = !args.includes("--no-fair");

async function main() {
  let parser: RequestParser = new RuleParser();
  if (useClaude) {
    const { ClaudeParser } = await import("../src/providers/claude");
    parser = new ClaudeParser();
  }
  const r = await evaluateMatching(new Matcher(SUPPLIERS), parser, REQUESTS, SUPPLIERS, TODAY, fair);
  const pct = (x: number) => `${(x * 100).toFixed(1)}%`;
  const lines = [
    `# Matching evaluation (${useClaude ? "Claude" : "rule"} parser, fair exposure ${fair ? "on" : "off"})`, "",
    `**Gate: ${r.pass ? "PASS ✅" : "FAIL ❌"}** on ${r.requests.length} golden requests against ${SUPPLIERS.length} synthetic suppliers.`, "",
    "| Gate | Value | Threshold |", "|---|---|---|",
    ...r.gates.map((g) => `| ${g.pass ? "✅" : "❌"} ${g.label} | ${g.label.startsWith("Hard") ? g.value : pct(g.value)} | ${g.label.startsWith("Hard") ? "= 0" : "≥ " + pct(g.threshold)} |`), "",
    "| Request | Relevant | P@5 | R@10 | nDCG@10 | Violations | Newcomer in top 5 | Parse (certs/state/value/date) |", "|---|---|---|---|---|---|---|---|",
    ...r.requests.map((q) => `| ${q.id} | ${q.relevant} | ${pct(q.precisionAt5)} | ${pct(q.recallAt10)} | ${q.ndcgAt10.toFixed(2)} | ${q.violations} | ${q.firstTimeEligible ? (q.firstTimeInTop5 ? "yes" : "no") : "n/a"} | ${Object.values(q.parseCorrect).map((b) => (b ? "✓" : "✗")).join(" ")} |`),
    "", r.gaps.length ? `Sourcing gaps (no qualified supplier): ${r.gaps.join(", ")}. These feed supplier development and outreach, not ranking fixes.` : "No sourcing gaps.",
    "", "_Synthetic suppliers and requests: numbers demonstrate the evaluation method, not real-world performance._",
  ];
  mkdirSync("reports", { recursive: true });
  writeFileSync(`reports/match-eval${fair ? "" : "-no-fair"}.md`, lines.join("\n") + "\n");
  for (const g of r.gates) console.log(`${g.pass ? "PASS" : "FAIL"}  ${g.label}: ${g.label.startsWith("Hard") ? g.value : pct(g.value)}`);
  console.log(lines.slice(9 + r.gates.length).join("\n"));
  if (!r.pass) process.exit(1);
}
main().catch((e) => { console.error(e); process.exit(1); });
