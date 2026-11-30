import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Matcher, DEFAULT_WEIGHTS, type MatchResult, type Weights } from "../core/match";
import { RuleParser } from "../core/parse";
import { evaluateMatching, type MatchEvalReport } from "../core/evaluate";
import { advance, certAlerts, diverseSpend, onboardingFunnel, STAGES, syntheticPOs, type PipelineItem, type Stage } from "../core/manage";
import { TODAY } from "../core/dates";
import type { SourcingRequest } from "../core/types";
import { CAPABILITIES, CERTS } from "../core/types";
import { REQUESTS } from "../data/requests";
import { SUPPLIERS } from "../data/suppliers";

const parser = new RuleParser();
const BY_ID = new Map(SUPPLIERS.map((s) => [s.id, s]));
const POS = syntheticPOs(SUPPLIERS);

const PIPE_KEY = "sdm.pipeline.v1";
const loadPipe = (): PipelineItem[] => { try { return JSON.parse(localStorage.getItem(PIPE_KEY) ?? "[]") as PipelineItem[]; } catch { return []; } };
const savePipe = (p: PipelineItem[]) => { try { localStorage.setItem(PIPE_KEY, JSON.stringify(p)); } catch { /* in-memory only */ } };

type Tab = "discover" | "pipeline" | "suppliers" | "spend" | "eval";
const pct = (x: number, d = 0) => `${(x * 100).toFixed(d)}%`;
const usd = (x: number) => x.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

export function App() {
  const [tab, setTab] = useState<Tab>("discover");
  const [pipeline, setPipeline] = useState<PipelineItem[]>(loadPipe);
  const move = (requestId: string, supplierId: string, stage: Stage) => {
    const next = advance(pipeline, requestId, supplierId, stage);
    setPipeline(next); savePipe(next);
  };
  return (
    <div className="shell">
      <header className="top">
        <div className="brand">
          <span className="logo" aria-hidden>◎</span>
          <div><strong>Diverse Supplier Match</strong><span className="muted small">Prototype · {SUPPLIERS.length} made-up suppliers · today is {TODAY}</span></div>
        </div>
        <nav aria-label="Sections">
          {([["discover", "1. Find suppliers"], ["pipeline", "2. Shortlist"], ["suppliers", "Certifications"], ["spend", "Diverse spend"], ["eval", "Quality check"]] as const).map(([k, l]) => (
            <button key={k} className={tab === k ? "tab on" : "tab"} aria-current={tab === k ? "page" : undefined} onClick={() => setTab(k)}>{l}</button>
          ))}
        </nav>
      </header>
      <main>
        {tab === "discover" && <Discover pipeline={pipeline} onShortlist={(r, s) => move(r, s, "shortlisted")} />}
        {tab === "pipeline" && <Pipeline items={pipeline} onMove={move} />}
        {tab === "suppliers" && <Suppliers />}
        {tab === "spend" && <Spend />}
        {tab === "eval" && <Evaluation />}
      </main>
    </div>
  );
}

const FACTOR: Record<keyof Weights, { label: string; hint: string }> = {
  relevance: { label: "Does this kind of work", hint: "how well their capability statement and NAICS code fit your request" },
  proximity: { label: "Close to the site", hint: "distance from the delivery location" },
  capacity: { label: "Big enough", hint: "annual capacity compared with the contract value" },
  performance: { label: "Track record", hint: "past ratings; first-time suppliers get a neutral 0.6, not zero" },
};

function Legend() {
  return (
    <div className="legend-bar" role="note">
      <ol className="legend-steps">
        <li><span className="dot input" /> <strong>1. Your request</strong> <span className="muted">what the buyer typed</span></li>
        <li><span className="dot ai" /> <strong>2. AI reads it</strong> <span className="muted">turns the sentence into criteria</span></li>
        <li><span className="dot rules" /> <strong>3. Rules check</strong> <span className="muted">fixed eligibility rules, no AI</span></li>
        <li><span className="dot review" /> <strong>4. You decide</strong> <span className="muted">who goes on the shortlist</span></li>
      </ol>
      <p className="small legend-mode">The AI only reads the request. Who is eligible and how they rank come from fixed rules and a formula you can see, so every result can be explained and audited. All suppliers are <strong>synthetic</strong>.</p>
    </div>
  );
}

function LaneHead({ n, title, sub, tag, kind }: { n: number; title: string; sub: string; tag: string; kind: "input" | "ai" | "rules" | "review" }) {
  return (
    <header className="lane-head">
      <span className={`step ${kind}`}>{n}</span>
      <div><h3>{title}</h3><p className="muted small">{sub}</p></div>
      <span className={`tag ${kind}`}>{tag}</span>
    </header>
  );
}

function groupReasons(excluded: MatchResult["excluded"]) {
  const acc: Record<string, number> = {};
  for (const e of excluded) {
    const k = e.reason.startsWith("Capacity") ? "Too small for the contract value"
      : e.reason.startsWith("Needs one of") ? "Doesn't hold the certification you asked for"
      : e.reason.startsWith("Doesn't serve") ? "Doesn't deliver to that state"
      : e.reason.startsWith("No verified") ? "No verified certification valid on the start date"
      : e.reason.startsWith("Supplier status") ? "Not an active supplier yet (still onboarding or suspended)" : e.reason;
    acc[k] = (acc[k] ?? 0) + 1;
  }
  return Object.entries(acc).sort((a, b) => b[1] - a[1]);
}

function Discover({ pipeline, onShortlist }: { pipeline: PipelineItem[]; onShortlist: (requestId: string, supplierId: string) => void }) {
  const [text, setText] = useState(REQUESTS[0]!.text);
  const [requestId, setRequestId] = useState(REQUESTS[0]!.id);
  const [req, setReq] = useState<SourcingRequest | null>(null);
  const [weights, setWeights] = useState<Weights>(DEFAULT_WEIGHTS);
  const [fair, setFair] = useState(true);
  const matcher = useMemo(() => new Matcher(SUPPLIERS, weights), [weights]);
  useEffect(() => { parser.parse(requestId, text, TODAY).then(setReq); }, [text, requestId]);
  const result: MatchResult | null = useMemo(() => (req ? matcher.match(req, { limit: 10, fairExposure: fair }) : null), [req, matcher, fair]);
  const shortlisted = new Set(pipeline.filter((p) => p.requestId === requestId).map((p) => p.supplierId));
  const qualified = result ? SUPPLIERS.length - result.excluded.length : 0;
  const naicsFit = (sup: { naics: string[] }) => !req || req.naics.length === 0 || req.naics.some((n) => sup.naics.includes(n));
  const wordingOnly = !!result && !!req && req.naics.length > 0 && result.matches.length > 0 && !result.matches.some((m) => naicsFit(m.supplier));

  return (
    <div className="stack">
      <Legend />

      <section className="card lane lane-input">
        <LaneHead n={1} kind="input" tag="Your input" title="What do you need?" sub="Pick an example or write your own, the way a buyer would." />
        <label className="field">Example requests
          <select value={requestId} onChange={(e) => { const r = REQUESTS.find((x) => x.id === e.target.value)!; setRequestId(r.id); setText(r.text); }}>
            {REQUESTS.map((r) => <option key={r.id} value={r.id}>{r.text.slice(0, 80)}{r.text.length > 80 ? "…" : ""}</option>)}
          </select>
        </label>
        <label className="field">Or describe it in your own words
          <textarea rows={2} value={text} onChange={(e) => { setText(e.target.value); setRequestId("R-CUSTOM"); }} />
        </label>
      </section>

      {req && (
        <section className="card lane lane-ai">
          <LaneHead n={2} kind="ai" tag="AI step" title="What the AI understood" sub="Check these. If one is wrong, reword your request: everything below uses exactly these criteria." />
          <dl className="ai-fields">
            <div><dt>Certification needed</dt><dd>{req.certsAnyOf.length ? req.certsAnyOf.map((c) => CERTS[c].label).join(" or ") : "Any verified diversity certification"}</dd></div>
            <div><dt>Deliver to</dt><dd>{req.deliverToState ?? "Anywhere"}</dd></div>
            <div><dt>Contract value per year</dt><dd>{req.valueUsd ? usd(req.valueUsd) : "Not stated"}</dd></div>
            <div><dt>Work starts</dt><dd>{req.neededBy}</dd></div>
            <div><dt>Type of work (NAICS)</dt><dd>{req.naics.length ? req.naics.map((n) => `${n} ${Object.values(CAPABILITIES).find((c) => c.naics === n)?.label ?? ""}`).join(", ") : "From the wording only"}</dd></div>
          </dl>
          <p className="small muted note">In this demo a built-in rule reader does this offline. The Claude reader does the same job and is compared on the Quality check tab's test requests.</p>
        </section>
      )}

      {result && (
        <section className="card lane lane-rules">
          <LaneHead n={3} kind="rules" tag="Rules, no AI" title="Who is eligible" sub="Fixed rules: active, certification verified and valid on the start date, serves the state, big enough." />
          <div className="funnel">
            <div><span className="big">{SUPPLIERS.length}</span><span className="muted small">suppliers in the directory</span></div>
            <span className="arrow" aria-hidden>→</span>
            <div><span className="big bad">{result.excluded.length}</span><span className="muted small">ruled out</span></div>
            <span className="arrow" aria-hidden>→</span>
            <div><span className="big">{qualified}</span><span className="muted small">pass every rule</span></div>
            <span className="arrow" aria-hidden>→</span>
            <div><span className="big good">{result.relevant}</span><span className="muted small">also do this kind of work</span></div>
          </div>
          <details className="why-out">
            <summary>Why were {result.excluded.length} ruled out?</summary>
            <ul className="excluded">{groupReasons(result.excluded).map(([reason, n]) => <li key={reason}><span className="mono">{n}</span> {reason}</li>)}</ul>
          </details>
        </section>
      )}

      {result && (
        <section className="card lane lane-review">
          <LaneHead n={4} kind="review" tag="Your decision" title={!result.matches.length ? "No one qualifies" : wordingOnly ? "Closest by wording only: check before shortlisting" : "Ranked matches: shortlist the ones worth contacting"} sub={`${result.relevant > result.matches.length ? `Top ${result.matches.length} of ${result.relevant}. ` : ""}The score is a visible formula, not an AI opinion. Read why each supplier is here, then decide.`} />
          {result.matches.length === 0 && <div className="gap-card"><strong>Sourcing gap.</strong> No active, certified supplier meets these rules. That's a finding for the supplier-development team (go recruit and certify suppliers), so the app shows nothing rather than weak matches.</div>}
          {wordingOnly && <div className="gap-card"><strong>Likely sourcing gap.</strong> No eligible supplier is registered for the type of work you asked for ({req!.naics.join(", ")}). The suppliers below only share words with your request, so treat them with caution and flag this for supplier development.</div>}
          <div className="stack">
            {result.matches.map((m, i) => {
              const done = shortlisted.has(m.supplier.id);
              return (
                <article key={m.supplier.id} className={done ? "match picked" : "match"}>
                  <div className="row between">
                    <div><span className="rank">{i + 1}</span> <strong>{m.supplier.name}</strong> <span className="muted small">{m.supplier.city}, {m.supplier.state} · {m.supplier.employees} staff</span></div>
                    <div className="row gap0">
                      {!naicsFit(m.supplier) && <span className="pill weak" title="Not registered for the requested NAICS code; matched on wording only">Wording match only</span>}
                      {m.firstTime && <span className="pill new" title="Never worked with this buyer before">New supplier</span>}
                      <span className="score" title="Match score out of 100">{Math.round(m.score * 100)}<small>/100</small></span>
                    </div>
                  </div>
                  <p className="statement">“{m.supplier.capability}” <span className="muted small">(their own description)</span></p>
                  <div className="bars">
                    {(Object.keys(m.breakdown) as Array<keyof Weights>).map((k) => (
                      <div key={k} className="barrow" title={FACTOR[k].hint}><span>{FACTOR[k].label}</span><span className="bar"><span style={{ width: `${m.breakdown[k] * 100}%` }} /></span><span className="mono small">{Math.round(m.breakdown[k] * 100)}</span></div>
                    ))}
                  </div>
                  <ul className="reasons">{m.reasons.map((r) => <li key={r}>{r}</li>)}</ul>
                  {m.warnings.map((w) => <p key={w} className="warn">⚠ {w}</p>)}
                  <div className="row between gap">
                    <span className="certs">{m.supplier.certifications.map((c) => <span key={c.type} className={`pill cert ${c.status}`} title={`${CERTS[c.type].label} · ${c.body} ${c.number}`}>{c.type} {c.status === "verified" ? "✓" : `(${c.status})`} · exp {c.expires}</span>)}</span>
                    <button className={done ? "btn" : "btn primary"} disabled={done} onClick={() => onShortlist(requestId, m.supplier.id)}>{done ? "✓ On shortlist" : "Add to shortlist"}</button>
                  </div>
                </article>
              );
            })}
          </div>
          <details className="weights">
            <summary>How the score is calculated (adjustable)</summary>
            <p className="small muted">Score = the weighted sum of the four bars. Move a slider to see the ranking change.</p>
            {(Object.keys(weights) as Array<keyof Weights>).map((k) => (
              <label key={k} className="slider">{FACTOR[k].label} <input type="range" min={0} max={1} step={0.05} value={weights[k]} onChange={(e) => setWeights({ ...weights, [k]: Number(e.target.value) })} /> <span className="mono">{weights[k].toFixed(2)}</span></label>
            ))}
            <label className="check"><input type="checkbox" checked={fair} onChange={(e) => setFair(e.target.checked)} /> Give a qualified new supplier a place in the top 5 if it's within 15% of the 5th score</label>
          </details>
        </section>
      )}
    </div>
  );
}

function Intro({ children }: { children: ReactNode }) {
  return <p className="intro">{children}</p>;
}

function Pipeline({ items, onMove }: { items: PipelineItem[]; onMove: (r: string, s: string, stage: Stage) => void }) {
  const intro = <Intro>Suppliers you shortlisted on <strong>Find suppliers</strong>. Move each one along as you contact them, get a quote and award or decline. Nothing here is AI: it's your record of what happened.</Intro>;
  if (items.length === 0) return <div className="stack">{intro}<p className="card">Nothing shortlisted yet. Go to <strong>1. Find suppliers</strong> and press "Add to shortlist".</p></div>;
  return (
    <div className="stack">{intro}
    <div className="board">
      {STAGES.map((stage) => (
        <section key={stage} className="column" aria-label={stage}>
          <h3>{stage} <span className="muted">({items.filter((i) => i.stage === stage).length})</span></h3>
          {items.filter((i) => i.stage === stage).map((i) => {
            const s = BY_ID.get(i.supplierId)!;
            const next = STAGES[STAGES.indexOf(stage) + 1];
            return (
              <div key={`${i.requestId}-${i.supplierId}`} className="ticket">
                <strong>{s.name}</strong>
                <span className="muted small">{i.requestId} · {s.certifications.map((c) => c.type).join(", ")}</span>
                <div className="row gap">
                  {next && stage !== "awarded" && <button className="btn small" onClick={() => onMove(i.requestId, i.supplierId, next === "declined" ? "awarded" : next)}>→ {next === "declined" ? "awarded" : next}</button>}
                  {stage !== "declined" && stage !== "awarded" && <button className="btn small ghost" onClick={() => onMove(i.requestId, i.supplierId, "declined")}>Decline</button>}
                </div>
              </div>
            );
          })}
        </section>
      ))}
    </div>
    </div>
  );
}

function Suppliers() {
  const alerts = certAlerts(SUPPLIERS, TODAY);
  const funnel = onboardingFunnel(SUPPLIERS);
  const [filter, setFilter] = useState<string>("all");
  const shown = alerts.filter((a) => filter === "all" || a.kind === filter);
  return (
    <div className="stack">
      <Intro>The supplier-diversity team's to-do list. A supplier only appears in matches while its certification is <strong>verified and in date</strong>, so expired, expiring and unverified certificates need chasing. No AI: these are date and status checks.</Intro>
      <section className="card">
        <h2>Where suppliers are in onboarding</h2>
        <dl className="kpis">
          {(Object.entries(funnel) as Array<[string, number]>).map(([k, v]) => <div key={k}><dt>{k.replace("_", " ")}</dt><dd>{v}</dd></div>)}
        </dl>
      </section>
      <section className="card">
        <div className="row between"><h2>Certificates needing action ({shown.length})</h2>
          <select value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Filter alerts">
            <option value="all">All</option><option value="expired">Expired</option><option value="expiring">Expiring in 90 days</option>
            <option value="pending_verification">Pending verification</option><option value="rejected">Rejected</option>
          </select>
        </div>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Supplier</th><th>Cert</th><th>Status</th><th>Action</th></tr></thead>
            <tbody>
              {shown.slice(0, 60).map((a) => (
                <tr key={`${a.supplierId}-${a.type}`}><td>{a.supplierName} <span className="muted small">{a.supplierId}</span></td><td>{a.type}</td>
                  <td><span className={`pill k-${a.kind}`}>{a.kind.replace("_", " ")}</span></td><td>{a.detail}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function Spend() {
  const [goal, setGoal] = useState(0.15);
  const r = diverseSpend(POS, SUPPLIERS, goal);
  return (
    <div className="stack">
    <Intro>How much of this year's purchasing went to certified diverse suppliers, by category, against the goal. Spend only counts if the certification was valid <strong>on the purchase-order date</strong>, which is what auditors check. Purchase orders are synthetic.</Intro>
    <section className="card">
      <div className="row between">
        <h2>Tier 1 diverse spend, 2026 (synthetic POs)</h2>
        <label className="inline">Goal <input type="number" min={0} max={100} value={Math.round(goal * 100)} onChange={(e) => setGoal(Number(e.target.value) / 100)} />%</label>
      </div>
      <dl className="kpis">
        <div><dt>Total addressable spend</dt><dd>{usd(r.total)}</dd></div>
        <div><dt>Diverse spend</dt><dd>{usd(r.diverse)}</dd></div>
        <div><dt>Share</dt><dd className={r.share >= goal ? "good" : "bad"}>{pct(r.share, 1)}</dd></div>
        <div><dt>Gap to goal</dt><dd>{usd(r.gapUsd)}</dd></div>
      </dl>
      <div className="table-wrap">
        <table>
          <thead><tr><th>Category</th><th>Spend</th><th>Diverse</th><th>Share vs goal</th></tr></thead>
          <tbody>
            {r.rows.sort((a, b) => a.share - b.share).map((row) => (
              <tr key={row.category}><td>{row.label}</td><td>{usd(row.total)}</td><td>{usd(row.diverse)}</td>
                <td><span className="bar wide"><span style={{ width: `${Math.min(100, (row.share / Math.max(goal, 0.01)) * 100)}%` }} className={row.share >= goal ? "ok" : ""} /></span> {pct(row.share, 1)}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="small muted">Spend counts as diverse only if the supplier's certification was verified and valid on the PO date, which is what auditors check. Lowest categories first: that's where sourcing events should target diverse suppliers.</p>
    </section>
    </div>
  );
}

function Evaluation() {
  const [on, setOn] = useState<MatchEvalReport | null>(null);
  const [off, setOff] = useState<MatchEvalReport | null>(null);
  useEffect(() => {
    const m = new Matcher(SUPPLIERS);
    evaluateMatching(m, parser, REQUESTS, SUPPLIERS, TODAY, true).then(setOn);
    evaluateMatching(m, parser, REQUESTS, SUPPLIERS, TODAY, false).then(setOff);
  }, []);
  if (!on || !off) return <p className="muted">Evaluating…</p>;
  return (
    <div className="stack">
      <Intro>Before trusting the matcher, it's tested on {on.requests.length} sample requests with known right answers. <strong>Precision@5</strong>: how many of the top 5 are genuinely right. <strong>nDCG@10</strong>: whether the right ones sit near the top. <strong>Hard-rule violations</strong>: ineligible suppliers that slipped through (must be zero). <strong>Fair exposure</strong>: how often a qualified new supplier makes the top 5.</Intro>
      <section className="card">
        <h2>Release gate: {on.pass ? "pass" : "fail"} on {on.requests.length} golden requests</h2>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Gate</th><th>Fair exposure on</th><th>Off</th><th>Threshold</th></tr></thead>
            <tbody>
              {on.gates.map((g, i) => (
                <tr key={g.label} className={g.pass ? "" : "fail"}><td>{g.pass ? "✓" : "✗"} {g.label}</td>
                  <td>{g.label.startsWith("Hard") ? g.value : pct(g.value, 1)}</td><td>{g.label.startsWith("Hard") ? off.gates[i]!.value : pct(off.gates[i]!.value, 1)}</td>
                  <td>{g.label.startsWith("Hard") ? "= 0" : `≥ ${pct(g.threshold)}`}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="small muted">Sourcing gaps (no qualified supplier): {on.gaps.join(", ") || "none"}. The rule parser was written alongside these requests, so its accuracy here is optimistic; a held-out set and the Claude parser are the next comparison.</p>
      </section>
      <section className="card">
        <h3>Per request</h3>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Request</th><th>Qualified</th><th>P@5</th><th>nDCG@10</th><th>Violations</th><th>Newcomer in top 5</th></tr></thead>
            <tbody>{on.requests.map((q) => (
              <tr key={q.id}><td>{q.id}</td><td>{q.relevant}</td><td>{q.relevant ? pct(q.precisionAt5) : "gap"}</td><td>{q.relevant ? q.ndcgAt10.toFixed(2) : "–"}</td><td>{q.violations}</td><td>{q.firstTimeEligible ? (q.firstTimeInTop5 ? "yes" : "no") : "n/a"}</td></tr>
            ))}</tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
