// Readiness Signal: rendering. Pure string templates (no DOM access) so the escaping rules
// can be tested in Node. Every data-derived string goes through esc(); every href through
// model.safeHref (https:, our own mailto:, or an in-page #id; anything else renders as text).

import * as M from './model.js';
import { trackerMain, itemTracking, itemTrackBlock, itemTrackLine, trackerMetrics } from './tracker.js';

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ESC[c]);

/** An attribute-safe href, or '' when the value is not an allowed link. */
export const href = (h) => esc(M.safeHref(h));

/** data-mech lets the stylesheet set the mechanism hue (--m-*) on this element and its contents. */
const mechAttr = (mechKey) => ` data-mech="${esc(mechKey)}"`;

const mechTag = (mechKey, cls = 'mech') => `<span class="${cls}"${mechAttr(mechKey)}><span class="mech-label">${esc(M.mechOf(mechKey).label)}</span></span>`;

// The logo, from the owner's brand set (2026-10-06): a baseline that rises through the bar, the
// part above it in the brand green, drawn in a 284 x 94 box. favicon.svg is the same mark on navy.
const BRAND_MARK = '<svg class="brand-mark" viewBox="0 0 284 94" aria-hidden="true" focusable="false"><path class="bm-base" d="M0 68H96V44H122V94H0zM162 44H188V68H284V94H162z"></path><path class="bm-cap" d="M96 0H188V44H162V26H122V44H96z"></path></svg>';

// The masthead's chatter as level bars (owner, 2026-10-06: the line read as a heart monitor).
// Traffic rises from the masthead's foot, mostly well under a dashed bar laid on the nav row's top
// rule (y 22 of 66), and only the bursts that cross it light up above it, as in the logo. One
// period is 80 bars at a 6px pitch (480px), their heights a fixed seeded draw on a slow swell with
// three bursts (one stops short of the bar); <use> tiles the period to cover any width and the
// stylesheet scrolls one period at a time.
const BARS = (() => {
  let seed = 20261006;
  const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const burst = { 13: 24, 14: 38, 15: 55, 16: 42, 17: 26, 42: 21, 43: 30, 44: 37, 45: 27, 46: 17, 60: 22, 61: 34, 62: 52, 63: 40, 64: 23 };
  let d = '';
  for (let i = 0; i < 80; i++) {
    const h = burst[i] ?? Math.round(7 + 5 * Math.sin((i / 80) * Math.PI * 6) + rnd() * 9);
    d += `M${i * 6 + 2} 66V${66 - h}`;
  }
  return d;
})();
const barTiles = [0, 480, 960, 1440, 1920].map((x) => `<use href="#mw-bars"${x ? ` x="${x}"` : ''}></use>`).join('');
const MAST_WAVE = `<div class="mast-wave" aria-hidden="true"><svg focusable="false"><defs><path id="mw-bars" d="${BARS}"></path><clipPath id="mw-above"><rect x="-10000" y="0" width="20000" height="22"></rect></clipPath></defs><line class="mw-bar" x1="0" y1="22" x2="100%" y2="22"></line><g class="mw-chatter"><g class="mw-dim">${barTiles}</g><g class="mw-hot" clip-path="url(#mw-above)">${barTiles}</g></g></svg></div>`;

/** Decorative "quiet signal" for empty states: a flat line with one soft blip. */
const QUIET = '<svg class="quiet-sig" viewBox="0 0 104 22" aria-hidden="true" focusable="false"><path class="q-line" d="M2 16H38M66 16H102"/><path class="q-blip" d="M38 16C44 16 46 6 52 6S60 16 66 16"/><circle class="q-dot" cx="52" cy="6" r="2.25"/></svg>';

const navAttrs = (page, preset = '', v = '') => ` data-act="nav" data-page="${page}"${preset ? ` data-preset="${preset}"` : ''}${v ? ` data-v="${esc(v)}"` : ''}`;

// ---------------------------------------------------------------------------------------
// Masthead and footer

const NAV = [['dashboard', 'Dashboard'], ['report', 'Report'], ['tracker', 'Risk Tracker'], ['watch', 'Regulatory Watch'], ['archive', 'Archive'], ['about', 'About']];

function masthead(st) {
  const { ui } = st;
  const nav = ui.printMode ? '' : `
    <nav class="nav" aria-label="Primary">${NAV.map(([k, l]) => {
    const on = ui.page === k || (k === 'archive' && ui.page === 'dropped');
    return `<a href="#${k}"${navAttrs(k)}${on ? ' class="on" aria-current="page"' : ''}>${l}</a>`;
  }).join('')}</nav>`;
  return `<header class="mast" data-k="mast">
  ${ui.printMode ? '' : '<a class="skip" href="#main" data-act="skip" data-k="skip">Skip to content</a>'}
  <div class="mast-in">
    ${ui.printMode ? '' : MAST_WAVE}
    <div class="mast-top">
      <a class="brand" href="#dashboard"${navAttrs('dashboard')}>${BRAND_MARK}<span class="brand-name">Readiness Signal</span><span class="brand-tag">Amplify the signal. Reduce the risk.</span></a>
      ${mastStatus(st)}
    </div>${nav}
  </div>
</header>`;
}

/**
 * One quiet line (owner change 2026-10-06, replacing "Last edition" and "Last checked"): when the
 * data last changed and when the next scheduled update is due. Nothing is guessed while loading;
 * on paper it is the full time of the data alone.
 */
function mastStatus(st) {
  const { ui, data, now, error, loading } = st;
  if (loading) return '<p class="mast-status" data-k="mast-status">&nbsp;</p>';
  const s = M.mastheadStatus(error ? null : data, now);
  const v = (x) => `<span class="ms-v">${esc(x)}</span>`;
  if (ui.printMode) return s.updatedFull ? `<p class="mast-status" data-k="mast-status">Updated ${v(s.updatedFull)}</p>` : '';
  const next = v(`${s.next} ET`);
  return `<p class="mast-status" data-k="mast-status">${s.updated ? `Updated ${v(s.updated)}<span class="ms-sep" aria-hidden="true"> · </span>Next ${next}` : `Next update ${next}`}</p>`;
}

const FOOTER = 'Public sources only: headlines and leads are referenced, never republished. Nothing here describes any institution’s control position; validation questions and issue language are generic starting points.';

// The site-wide Terms and Privacy pages sit one level up, at the domain root.
const LEGAL = '<nav class="foot-legal" aria-label="Site policies"><a href="../terms.html" data-print="emergingtechrisk.com/terms.html">Terms</a><a href="../privacy.html" data-print="emergingtechrisk.com/privacy.html">Privacy</a></nav>';

const footer = () => `<footer class="foot" data-k="foot">${FOOTER}${LEGAL}</footer>`;

// ---------------------------------------------------------------------------------------
// Messages (loading, load failure)

function message(page, title, body) {
  return `<main id="main" tabindex="-1" class="main" data-k="main-${page}-msg">
  <div class="card notice" role="status">
    <p class="notice-t">${title}</p>
    ${body ? `<p class="notice-b">${body}</p>` : ''}
  </div>
</main>`;
}

const loadingMain = (page) => `<main id="main" tabindex="-1" class="main" data-k="main-${page}-loading"><p class="loading">Loading the archive…</p></main>`;

const errorMain = (page) => message(page, 'The archive could not be loaded.',
  'The page itself is fine, but the published data did not arrive or could not be read. Reload to try again.');

// ---------------------------------------------------------------------------------------
// Dashboard (owner change 2026-10-06): the brief, then the panels behind it. Charts use the one
// navy ink; what an item asks is carried by labels and the mechanism tag, never by hue alone.

const cardHead = (id, title, sub) => `<header class="card-head">
      <h2 class="h-19" id="${id}">${esc(title)}</h2>${sub ? `<span class="sub-13">${esc(sub)}</span>` : ''}
    </header>`;

/** Tooltip text for an item mark: date, what it asks, and the claim. */
const itemTip = (it) => `${M.fmtDate(it.date)} · ${M.mechOf(it.mechanism).label}\n${it.claim}`;

/** On phones the domain grid keeps its last six months. */
const OLD_MONTHS = 6;
const oldCls = (k, n) => (k < n - OLD_MONTHS ? ' old' : '');

/** Month labels under a month-aligned chart: a short name, and the year where it starts or turns. */
function monthAxis(months, cls) {
  return `<div class="mx ${cls}" aria-hidden="true">${months.map((m) => `<span class="mx-m">${esc(m.label)}${m.year ? `<span class="mx-y">${esc(m.year)}</span>` : ''}</span>`).join('')}</div>`;
}

/** A reading's figure, its "of" set small: "13 of 14". */
const briefFig = (f) => `<span class="brief-fig">${esc(f).replace(' of ', '<span class="brief-of"> of </span>')}</span> `;

/**
 * The brief: readings side by side (the dashboard's, and the report's for its window). A reading
 * with a figure shows it large, its text reading on from it; one without is a plain sentence.
 */
function briefCard(brief, title = 'At a glance', id = 'brief-h') {
  const cells = brief.map((b) => `<div class="brief-cell" data-k="brief-${esc(b.key)}">
        <span class="kicker">${esc(b.kicker)}</span>
        <p class="brief-t${b.figure ? ' has-fig' : ''}">${b.figure ? briefFig(b.figure) : ''}${esc(b.text)}</p>
        ${b.sub ? `<p class="brief-s">${esc(b.sub)}</p>` : ''}
      </div>`).join('');
  return `<section class="card brief" aria-labelledby="${id}">
    <h2 class="sr-only" id="${id}">${esc(title)}</h2>
    <div class="brief-grid n${brief.length}">${cells}</div>
  </section>`;
}

/** One square of a unit chart, linking to its item: filled asks for action, open is awareness only. */
const unitSquare = (it, cls = '') => `<a class="u${M.asksForAction(it) ? '' : ' aw'}${cls}" href="${href(`#${it.id}`)}" tabindex="-1" data-tip="${esc(itemTip(it))}"></a>`;

const unitLegend = (extra = '') => `<div class="lg-row" aria-hidden="true"><span class="lg"><span class="u"></span>Asks for action</span><span class="lg"><span class="u aw"></span>Awareness only</span>${extra}</div>`;

function latestCard(d) {
  const rows = d.latest.map((it, i) => `<button type="button" class="lt${i ? ' ruled' : ''}" data-act="reveal" data-id="${esc(it.id)}">
        <span class="lt-meta">${mechTag(it.mechanism)}<span class="lt-when">${esc(M.fmtDate(it.date))}</span></span>
        <span class="lt-claim">${esc(it.claim)}</span>
      </button>`).join('');
  return `<section class="card dcard d-latest" aria-labelledby="lt-h">
    ${cardHead('lt-h', 'Latest additions', 'The five newest items.')}
    ${rows || `<div class="dash-none">${QUIET}<p>Nothing published yet. Runs at 06:00, 10:00, 14:00 and 18:00 ET publish only what clears the bar; a silent run is a result.</p></div>`}
  </section>`;
}

function additionsCard(d) {
  const cols = d.additions.map((a) => `<div class="uc-col">${a.items.map((it) => unitSquare(it)).join('')}</div>`).join('');
  const rows = d.additions.map((a) => `<tr><th scope="row">${esc(a.name)}</th><td>${a.items.length}</td><td>${a.action}</td></tr>`).join('');
  const secs = d.sections.map((s) => `<span class="secs-i"><span class="badge badge-22 badge-${s.mark}" aria-hidden="true">${s.n}</span><span class="secs-t">${esc(s.title)}</span><span class="secs-n">${s.count}</span></span>`).join('');
  return `<section class="card dcard d-adds" aria-labelledby="add-h">
    ${cardHead('add-h', 'Additions by month', 'One square per item: filled where it asks for action, open where it resolves as awareness only.')}
    <div class="dcard-body">
      <div class="uc" aria-hidden="true">
        <div class="uc-cols">${cols}</div>
        ${monthAxis(d.months, 'uc-axis')}
      </div>
      ${unitLegend()}
      <table class="sr-only"><caption>Items added by month</caption><thead><tr><th scope="col">Month</th><th scope="col">Items</th><th scope="col">Ask for action</th></tr></thead><tbody>${rows}</tbody></table>
      ${d.beforeChart ? `<p class="dcard-note">${M.plural(d.beforeChart, 'earlier item')} not charted.</p>` : ''}
    </div>
    <div class="secs"><span class="kicker">By section, all time</span><div class="secs-list">${secs}</div></div>
  </section>`;
}

/**
 * A thread's timeline: its developments (`dots`, each { item, x, current? }) on a month axis of
 * `n` equal months, joined from first to latest. The current development, if any, is haloed.
 */
function threadLine(dots, n) {
  // Stretched to the card's width (preserveAspectRatio none), so every stroke is non-scaling and
  // each dot is a zero-length line with round caps: it stays round at any width.
  const NS = 'vector-effect="non-scaling-stroke"';
  const X = (x) => (x * 1000).toFixed(1);
  const seg = (cls, x, y1 = 11.99, y2 = 12.01) => `<line class="${cls}" x1="${x}" y1="${y1}" x2="${x}" y2="${y2}" ${NS}/>`;
  const grid = Array.from({ length: n - 1 }, (_, k) => seg('th-grid', X((k + 1) / n), 2, 22)).join('');
  const xs = dots.map((p) => p.x);
  const span = xs.length > 1 ? `<line class="th-span" x1="${X(Math.min(...xs))}" y1="12" x2="${X(Math.max(...xs))}" y2="12" ${NS}/>` : '';
  const marks = dots.map((p) => {
    const x = X(p.x);
    const hole = M.asksForAction(p.item) ? '' : seg('th-hole', x);
    return `<a href="${href(`#${p.item.id}`)}" tabindex="-1" data-tip="${esc(itemTip(p.item))}">${p.current ? seg('th-halo', x) : ''}${seg('th-hit', x)}${seg('th-ring', x)}${seg('th-dot', x)}${hole}</a>`;
  }).join('');
  return `<svg class="th-svg" viewBox="0 0 1000 24" preserveAspectRatio="none" aria-hidden="true" focusable="false">${grid}${span}${marks}</svg>`;
}

function threadsCard(d) {
  const n = d.months.length;
  const list = d.threads.map((t) => `<div class="th">
        <div class="th-top">
          <span class="th-n"><span class="th-num">${t.n}</span> developments</span>
          <span class="th-meta">${esc(`${M.fmtDate(t.first.date)} to ${M.fmtDate(t.latest.date)}${t.recent ? ` · ${t.recent} in the last 30 days` : ''}${t.domains.length ? ` · ${t.domains.join(', ')}` : ''}`)}</span>
        </div>
        ${threadLine(t.dots, n)}
        <button type="button" class="th-latest" data-act="reveal" data-id="${esc(t.latest.id)}">
          <span class="th-latest-k">Latest${mechTag(t.latest.mechanism)}</span>
          <span class="th-claim">${esc(t.latest.claim)}</span>
        </button>
      </div>`).join('');
  const more = d.threadCount > d.threads.length ? `<p class="dcard-note">${M.plural(d.threadCount - d.threads.length, 'more thread')} in the archive.</p>` : '';
  return `<section class="card dcard d-threads" aria-labelledby="th-h">
    ${cardHead('th-h', 'Developing threads', 'Stories that later items have materially updated, most recently active first. Filled dots ask for action.')}
    ${list ? `<div class="th-list">${list}</div>${monthAxis(d.months, 'th-axis')}${more}` : `<div class="dash-none">${QUIET}<p>No developing thread yet. A thread forms when an item materially updates an earlier one.</p></div>`}
  </section>`;
}

function asksCard(d) {
  const rows = d.asks.map((it, i) => `<button type="button" class="ask${i ? ' ruled' : ''}" data-act="reveal" data-id="${esc(it.id)}">
        <span class="ask-meta">${mechTag(it.mechanism)}<span class="ask-when">${esc(M.fmtDate(it.date))}</span></span>
        <span class="ask-q">${esc(it.validation_question)}</span>
        <span class="ask-c">${esc(it.claim)}</span>
      </button>`).join('');
  return `<section class="card dcard d-asks" aria-labelledby="ask-h">
    ${cardHead('ask-h', 'Questions to put to owners', 'The newest items that ask for action. Each question is paste-ready.')}
    ${rows || `<div class="dash-none">${QUIET}<p>No item asks for action yet. Every item so far resolves as awareness only.</p></div>`}
    ${d.asksTotal > d.asks.length ? `<footer class="dcard-foot">${M.plural(d.asksTotal, 'item')} in the archive ask for action. <a class="small-link" href="#archive"${navAttrs('archive')}>Browse the archive</a></footer>` : ''}
  </section>`;
}

function regulatoryCard(d) {
  const rows = d.regulatory.map((r) => `<li><button type="button" class="reg" data-act="reveal" data-id="${esc(r.item.id)}">
        <span class="reg-when">${esc(M.fmtDate(r.item.date))}</span>
        <span class="reg-t">${r.issuer ? `<span class="reg-who">${esc(r.issuer)}</span>` : ''}<span class="reg-c">${esc(r.item.claim)}</span></span>
      </button></li>`).join('');
  return `<section class="card dcard d-reg" aria-labelledby="reg-h">
    ${cardHead('reg-h', 'Regulatory direction', 'What regulators have issued and where regulators and executives are heading, newest first.')}
    ${rows ? `<ol class="reg-list">${rows}</ol>` : `<div class="dash-none">${QUIET}<p>No regulatory or executive signal has cleared the bar yet.</p></div>`}
    ${d.regulatoryTotal > d.regulatory.length ? `<footer class="dcard-foot"><a class="small-link" href="#archive"${navAttrs('archive', 'section', 'regulatory_trajectory')}>All ${d.regulatoryTotal} in the archive</a></footer>` : ''}
  </section>`;
}

const SLOT_STATE = {
  published: 'Published an edition', silent: 'Ran, silent', failed: 'Failed', missed: 'Did not run',
  due: 'Due now', later: 'Not yet due', off: 'Before runs began',
};

function barCard(d) {
  const b = d.bar;
  const step = (v, l) => `<div class="fn"><span class="fn-v">${esc(Number(v).toLocaleString('en-US'))}</span><span class="fn-l">${l}</span></div>`;
  const grid = b.grid.map((g) => `<tr><th scope="row"><span aria-hidden="true">${esc(g.label)}</span><span class="sr-only">${esc(g.name)}</span></th>${g.slots.map((s) => `<td><span class="slot slot-${s.state}" aria-hidden="true"></span><span class="sr-only">${SLOT_STATE[s.state]}</span></td>`).join('')}</tr>`).join('');
  const reading = d.brief.find((x) => x.key === 'bar');
  return `<section class="card dcard d-bar" aria-labelledby="bar-h">
    ${cardHead('bar-h', `The bar, last ${b.days} days`, 'From the run log: what the scheduled runs read, what got through, and whether each slot ran.')}
    <div class="dcard-body bar-body">
      <div class="funnel">${step(b.unseen, 'new headlines read')}${step(b.stage1, 'passed the first screen')}${step(b.tested, 'put to an entry test')}${step(b.cleared, 'cleared the bar')}</div>
      <div class="runs-wrap">
        <table class="runs">
          <caption class="sr-only">Scheduled runs by day and slot (ET)</caption>
          <thead><tr><th scope="col"><span class="sr-only">Day</span></th>${M.SLOT_HOURS.map((h) => `<th scope="col">${String(h).padStart(2, '0')}:00</th>`).join('')}</tr></thead>
          <tbody>${grid}</tbody>
        </table>
        <ul class="runs-key" aria-hidden="true">
          <li><span class="slot slot-published"></span>Published</li><li><span class="slot slot-silent"></span>Silent</li>
          <li><span class="slot slot-failed"></span>Failed</li><li><span class="slot slot-missed"></span>Did not run</li>
        </ul>
      </div>
      ${reading && reading.status ? `<p class="bar-note">${esc(reading.status)}</p>` : ''}
    </div>
  </section>`;
}

/**
 * The dashboard's opening (owner change 2026-10-20, replacing the four-reading brief): what the
 * site is for, the bar an item must clear, and what each item asks, kept short; About has the rest.
 */
function introCard() {
  const tests = M.SECTIONS.map((S) => `<li class="intro-test"><span class="badge badge-22 badge-${S.mark}" aria-hidden="true">${S.n}</span><span><span class="intro-th">${esc(S.title)}:</span> ${esc(INTRO_TESTS[S.key])}</span></li>`).join('');
  const asks = M.MECHANISMS.map((m) => `<li class="intro-ask"${mechAttr(m.key)}>${mechTag(m.key)}<span class="intro-at">${esc(m.short)}</span></li>`).join('');
  return `<section class="card intro" aria-labelledby="intro-h">
    <h2 class="h-19" id="intro-h">What this site is for</h2>
    <p class="intro-p">Public sources on technology risk in financial services, read four times a day. Only what should change what a risk or control owner checks is published; most runs publish nothing.</p>
    <div class="intro-cols">
      <div class="intro-col">
        <h3 class="intro-h3">The thresholds <span class="intro-s">Unknown is not met; borderline is a drop.</span></h3>
        <ul class="intro-list">${tests}</ul>
      </div>
      <div class="intro-col">
        <h3 class="intro-h3">The recommendations <span class="intro-s">One ask per item.</span></h3>
        <ul class="intro-list intro-asks">${asks}</ul>
      </div>
    </div>
  </section>`;
}

/** One short line per entry test for the dashboard's opening. */
const INTRO_TESTS = {
  executive_visibility: 'a material incident a director would ask about.',
  capability_shift: 'a new attack capability or a failed control.',
  regulatory_trajectory: 'what US, UK, EU and Canadian supervisors have issued and where they are heading.',
};

function dashboardMain(st) {
  const d = M.dashboard(st.data, st.now);
  const sm = M.signalMetrics(st.data, st.now);
  return `<main id="main" tabindex="-1" class="main dash" data-k="main-dashboard">
  ${heroCard(d, sm)}
  ${metricsCard(sm, st.trk ? trackerMetrics(st.trk, st.data) : null)}
  ${introCard()}
  <div class="dash-grid">
    ${latestCard(d)}
    ${additionsCard(d)}
    ${threadsCard(d)}
    ${asksCard(d)}
    ${regulatoryCard(d)}
    ${domainsCard(d)}
    ${barCard(d)}
  </div>
  <a class="arch-link" href="#archive"${navAttrs('archive')}>
    <span class="arch-link-t"><span class="arch-link-h">Archive</span><span class="arch-link-s">${esc(d.archLine)}</span></span>
    <span class="arch-link-go">Browse the archive</span>
  </a>
</main>`;
}

// ---------------------------------------------------------------------------------------
// Hero (owner request 2026-11-24): what the site does, shown as the filter at work. Headlines stream
// in from the left; nearly all stop at the bar and fade, and a few cross it in their mechanism's
// hue. CSS animates it (SVG transforms only); under reduced motion a still composition shows.

const HERO_ROWS = [34, 58, 82, 106, 130, 154, 178];
const HERO_DOTS = Array.from({ length: 28 }, (_, i) => ({ y: HERO_ROWS[(i * 5) % HERO_ROWS.length], pass: i % 7 === 3 ? ['candidate_issue', 'kri_kpi', 'awareness_only'][((i / 7) | 0) % 3] : null }));
const HERO_VIZ = `<svg class="hero-viz" viewBox="0 0 480 212" role="img" aria-label="Headlines stream in; most stop at the bar, a few clear it">
  <g class="hv-grid" aria-hidden="true">${HERO_ROWS.map((y) => `<line x1="12" y1="${y}" x2="468" y2="${y}"></line>`).join('')}</g>
  <line class="hv-bar" x1="318" y1="18" x2="318" y2="194"></line>
  <rect class="hv-bar-glow" x="312" y="18" width="12" height="176" rx="6"></rect>
  <text class="hv-label" x="12" y="208">Headlines read</text><text class="hv-label hv-mid" x="318" y="12">The bar</text><text class="hv-label hv-end" x="468" y="208">Published</text>
  <g class="hv-move" aria-hidden="true">${HERO_DOTS.map((d, i) => `<circle class="hv-dot hv-d${i}${d.pass ? ' hv-pass' : ''}" cx="12" cy="${d.y}" r="${d.pass ? 4.5 : 3.2}"${d.pass ? ` data-mech="${d.pass}"` : ''}></circle>`).join('')}</g>
  <g class="hv-still" aria-hidden="true">${HERO_DOTS.map((d, i) => `<circle class="hv-dot${d.pass ? ' hv-pass' : ''}" cx="${d.pass ? 360 + (i % 4) * 26 : 24 + ((i * 37) % 280)}" cy="${d.y}" r="${d.pass ? 4.5 : 3.2}"${d.pass ? ` data-mech="${d.pass}"` : ''}></circle>`).join('')}</g>
</svg>`;

const fmtInt = (n) => Math.round(n).toLocaleString('en-US');

function heroCard(d, sm) {
  const c = sm.cur;
  const oneIn = c.published ? Math.round(c.read / c.published) : null;
  const stat = (value, label, count) => `<div class="hero-stat"><b class="hero-n"${count != null ? ` data-count="${Math.round(count)}"` : ''}>${esc(value)}</b><span>${esc(label)}</span></div>`;
  return `<section class="hero" aria-labelledby="hero-h" data-k="hero">
    <div class="hero-copy">
      <p class="hero-eyebrow">Technology-risk triage · US, UK, EU and Canada</p>
      <h1 class="hero-h" id="hero-h">Thousands of headlines in. Only what changes your controls out.</h1>
      <p class="hero-p">Four runs a day read public sources on cyber, fraud, AI, data, resilience and third-party risk. An item is published only when it clears a deliberately high bar, and each one says what it asks of you. Most runs publish nothing.</p>
      <div class="hero-cta">
        <a class="hero-btn primary" href="#report"${navAttrs('report', 'day')}>Read the latest report</a>
        <a class="hero-btn" href="#tracker"${navAttrs('tracker')}>Open the Risk Tracker</a>
      </div>
      <div class="hero-stats">
        ${stat(fmtInt(c.read), `headlines read in ${sm.days} days`, c.read)}
        ${stat(c.published ? fmtInt(c.published) : '0', `cleared the bar in ${sm.days} days`, c.published)}
        ${stat(oneIn ? `1 in ${fmtInt(oneIn)}` : 'None yet', 'headlines makes it through')}
      </div>
    </div>
    <div class="hero-art">${HERO_VIZ}</div>
  </section>`;
}

// ---------------------------------------------------------------------------------------
// Metrics (owner request 2026-11-24): rates and durations with a trend, not counts. Signal metrics
// come from the runs and the archive; risk-response metrics from the Tracker demo, labelled so.

const pct = (x) => (x == null ? '–' : `${Math.round(x * 100)}%`);
const days1 = (x) => (x == null ? '–' : x < 0.5 ? 'Same day' : `${x < 10 ? Math.round(x * 10) / 10 : Math.round(x)} days`);

function trend(cur, prev, fmt, label) {
  if (cur == null || prev == null) return `<span class="mt-trend">No prior ${label}</span>`;
  const a = fmt(cur), b = fmt(prev);
  if (a === b) return `<span class="mt-trend">Same as the prior ${label}</span>`;
  return `<span class="mt-trend"><span class="mt-arrow" aria-hidden="true">${cur > prev ? '↑' : '↓'}</span> from ${esc(b)} in the prior ${label}</span>`;
}

function sparkline(weeks) {
  const max = Math.max(1, ...weeks.map((w) => w.n));
  const W = 640, H = 64, step = W / (weeks.length - 1);
  const pts = weeks.map((w, k) => [k * step, H - 6 - (w.n / max) * (H - 14)]);
  const line = pts.map(([x, y], k) => `${k ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');
  const last = pts[pts.length - 1];
  return `<svg class="mt-spark" viewBox="-4 0 ${W + 8} ${H}" role="img" aria-label="Items published per week, last 12 weeks: ${weeks.map((w) => w.n).join(', ')}">
      <path class="mt-area" d="${line}L${W} ${H}L0 ${H}Z"></path><path class="mt-line" d="${line}"></path>
      <circle class="mt-end" cx="${last[0].toFixed(1)}" cy="${last[1].toFixed(1)}" r="3.5"></circle>
    </svg>`;
}

function metricsCard(sm, tm) {
  const c = sm.cur, p = sm.prev;
  const per = `${sm.days} days`;
  const oneIn = (w) => (w.published ? w.read / w.published : null);
  const tile = (label, value, foot, def) => `<div class="mt-tile"><span class="mt-k">${esc(label)}</span><b class="mt-v">${esc(value)}</b>${foot}<span class="mt-def">${esc(def)}</span></div>`;
  const signal = [
    tile('Selectivity', c.published ? `1 in ${fmtInt(oneIn(c))}` : 'None cleared', p.published ? trend(oneIn(c), oneIn(p), (x) => `1 in ${fmtInt(x)}`, per) : `<span class="mt-trend">Nothing cleared in the prior ${per}</span>`, 'Headlines read for each item published.'),
    tile('Run reliability', pct(c.reliability), `<span class="mt-trend">${c.failed ? `${c.failed} failed run${c.failed === 1 ? '' : 's'}` : 'No failed runs'}</span>`, 'Scheduled runs that completed.'),
    tile('Silent runs', pct(c.silentShare), trend(c.silentShare, p.silentShare, pct, per), 'Completed runs that published nothing. Silence is a result.'),
    tile('Time to signal', days1(c.lagDays), `<span class="mt-trend">Median of ${c.lagN} live item${c.lagN === 1 ? '' : 's'}</span>`, 'From the source’s publication to the edition.'),
    tile('Asks for action', pct(c.actionShare), trend(c.actionShare, p.actionShare, pct, per), 'Items carrying a candidate issue or an indicator check.'),
  ].join('');
  const response = tm ? [
    tile('Acknowledged', pct(tm.ackRate), `<span class="mt-trend">${fmtInt(tm.notified)} read-across notifications</span>`, 'Notifications with a control answer or disposition.'),
    tile('Control coverage', pct(tm.coverage), '<span class="mt-trend">Of acknowledged notifications</span>', 'Mitigated by a control, or not applicable.'),
    tile('Open issues', String(tm.openIssues), `<span class="mt-trend">${tm.rated.high + tm.rated.critical} rated high or critical</span>`, 'Issues raised and not yet closed.'),
    tile('Steps on schedule', pct(tm.onSchedule), `<span class="mt-trend">${tm.lateSteps} overdue</span>`, 'Open remediation steps not past their due date.'),
    tile('Mean time to close', days1(tm.daysToClose), `<span class="mt-trend">${tm.closedIssues} closed issue${tm.closedIssues === 1 ? '' : 's'}</span>`, 'From identification to validated closure.'),
    tile('Acceptances expiring', String(tm.expiring), `<span class="mt-trend">Within 90 days, of ${tm.acceptances}</span>`, 'Risk acceptances due for review.'),
  ].join('') : '';
  return `<section class="card metrics" aria-labelledby="mt-h" data-k="metrics">
    <header class="card-head"><h2 class="h-19" id="mt-h">Metrics</h2><span class="sub-13">Last ${sm.days} days against the ${sm.days} before</span></header>
    <div class="mt-group">
      <div class="mt-gh"><span class="kicker">Signal</span><span class="mt-gs">How the filter performs, from every scheduled run</span></div>
      <div class="mt-row">
        <div class="mt-tile mt-wide"><span class="mt-k">Items published per week</span>${sparkline(sm.weeks)}<span class="mt-def">Last 12 weeks, live and backfilled; the dot is this week.</span></div>
        ${signal}
      </div>
    </div>
    ${tm ? `<div class="mt-group">
      <div class="mt-gh"><span class="kicker">Risk response</span><span class="trk-demo">Demo</span><span class="mt-gs">How owners respond to read-across in the Risk Tracker, example data</span></div>
      <div class="mt-row r3">${response}</div>
    </div>` : ''}
  </section>`;
}

function domainsCard(d) {
  const { rows } = d.domains;
  const n = d.months.length;
  const head = d.months.map((m, k) => `<th scope="col" class="dm-m${oldCls(k, n)}"><span aria-hidden="true">${esc(m.label)}</span><span class="sr-only">${esc(m.name)}</span></th>`).join('');
  const body = rows.map((r) => `<tr class="${r.recent ? '' : 'dm-quiet'}">
        <th scope="row" class="dm-d">${esc(r.label)}</th>
        ${r.cells.map((c, k) => `<td class="dm-c${oldCls(k, n)}" data-tip="${esc(`${r.label}, ${d.months[k].name}: ${M.plural(c, 'item')}`)}"><span class="dmd s${Math.min(c, 4)}" aria-hidden="true"></span><span class="sr-only">${c}</span></td>`).join('')}
        <td class="dm-r"><span class="dm-n">${r.recent}</span><span class="dm-was">${r.prior} before</span></td>
      </tr>`).join('');
  return `<section class="card dcard d-doms" aria-labelledby="dom-h">
    ${cardHead('dom-h', 'Where the signal concentrates', `Items by domain and month; the last column compares the last ${M.RECENT_DAYS} days with the ${M.RECENT_DAYS} before. Items carry several domains, so rows overlap.`)}
    <div class="dcard-body">
      <table class="dm">
        <caption class="sr-only">Items by domain and month, and in the last ${M.RECENT_DAYS} days against the ${M.RECENT_DAYS} days before</caption>
        <thead><tr><th scope="col" class="dm-d"><span class="sr-only">Domain</span></th>${head}<th scope="col" class="dm-r">${M.RECENT_DAYS} days</th></tr></thead>
        <tbody>${body}</tbody>
      </table>
    </div>
  </section>`;
}

// ---------------------------------------------------------------------------------------
// Filter bar (report, archive)

function filterBar(lm, ui) {
  const btns = lm.filters.map((f) => {
    const open = ui.pop === f.key;
    const pop = !open ? '' : `<div class="pop" role="dialog" aria-label="${esc(f.label)}">
        <div class="pop-opts">${f.opts.map((o) => `<button type="button" class="opt${o.rule ? ' ruled' : ''}${o.sel ? ' sel' : ''}" data-act="pick" data-f="${f.key}" data-v="${esc(o.value)}" aria-pressed="${o.sel}">
            <span class="mark${f.round ? ' round' : ''}" aria-hidden="true"><span></span></span>
            <span class="opt-l">${esc(o.label)}</span>
            <span class="opt-n">${o.n === '' ? '' : o.n}</span>
          </button>`).join('')}</div>
        ${f.custom ? `<div class="pop-range">
          <input type="date" class="date-in" aria-label="From date" data-act="from" data-k="from" value="${esc(ui.from)}" min="${esc(lm.minDate)}" max="${esc(ui.to < lm.maxDate ? ui.to : lm.maxDate)}">
          <span class="pop-range-to">to</span>
          <input type="date" class="date-in" aria-label="To date" data-act="to" data-k="to" value="${esc(ui.to)}" min="${esc(ui.from > lm.minDate ? ui.from : lm.minDate)}" max="${esc(lm.maxDate)}">
        </div>` : ''}
        <div class="pop-foot">
          <button type="button" class="text-btn" data-act="fclear" data-f="${f.key}">${esc(f.clearLabel)}</button>
          <button type="button" class="done-btn" data-act="closepop">Done</button>
        </div>
      </div>`;
    return `<div class="fwrap" data-k="f-${f.key}">
      <button type="button" class="fbtn${f.active ? ' active' : ''}${open ? ' open' : ''}" data-act="pop" data-key="${f.key}" aria-expanded="${open}" aria-haspopup="dialog">
        <span class="fbtn-l">${esc(f.label)}</span><span class="fbtn-v">${esc(f.value)}</span><span class="chev-s" aria-hidden="true"></span>
      </button>${pop}
    </div>`;
  }).join('');

  const exportOpen = ui.pop === 'export';
  return `<section class="fbar" data-k="fbar" aria-label="Filters">
  ${ui.pop ? '<div class="scrim" data-act="closepop" data-k="scrim"></div>' : ''}
  <div class="fbar-in">
    ${btns}
    ${lm.isArch ? `<input type="search" class="search" data-act="q" data-k="search" aria-label="Search the archive" placeholder="Search claims and sources" value="${esc(ui.q)}" autocomplete="off" spellcheck="false">` : ''}
    ${lm.hasActive ? '<button type="button" class="clear-all" data-act="clearall" data-k="clearall">Clear filters</button>' : ''}
    <div class="fbar-right" data-k="fbar-right">
      ${lm.showToggleAll ? `<button type="button" class="toggle-all" data-act="toggleall" data-k="toggleall">${lm.toggleAllLabel}</button>` : ''}
      ${lm.showExport ? `<button type="button" class="export-btn" data-act="pop" data-key="export" data-k="export-btn" aria-expanded="${exportOpen}" aria-haspopup="dialog">Export<span class="chev-s" aria-hidden="true"></span></button>` : ''}
      ${exportOpen && lm.showExport ? `<div class="pop export-pop" role="dialog" aria-label="Export">
        <div class="export-sum"><span class="kicker">Export current selection</span><span class="export-sel">${esc(lm.selSummary)}</span></div>
        <button type="button" class="export-opt" data-act="print" data-mode="collapsed"><span class="export-opt-t">Collapsed summary</span><span class="export-opt-d">One line per item: mechanism, claim, domains, sources.</span></button>
        <button type="button" class="export-opt" data-act="print" data-mode="expanded"><span class="export-opt-t">Fully expanded</span><span class="export-opt-d">Every item with read-across, validation question, issue language and sources.</span></button>
      </div>` : ''}
    </div>
  </div>
</section>`;
}

// ---------------------------------------------------------------------------------------
// Items

/** `what` completes the accessible name ("Copy validation question") without changing the visible label. */
function copyBtn(ui, key, id, kind, label, what) {
  const on = ui.copied === key;
  return `<button type="button" class="copy-btn${on ? ' on' : ''}" data-act="copy" data-id="${esc(id)}" data-kind="${kind}">${on ? '<span class="copy-mark" aria-hidden="true"></span>Copied' : label}<span class="sr-only"> ${what}</span></button>`;
}

export function itemArticle(it, idx, st) {
  const { ui, data, now, showSec } = st;
  const screen = !ui.printMode;
  const open = M.isOpen(it, ui);
  const d = M.itemDetail(it, data);
  const permalink = M.permalinkUrl(it.id);
  const ticks = it.sources.map(() => '<span></span>').join('');
  // The Tracker demo's dispositions for this item (SPEC §7.6): on screen only, never on paper.
  const tracked = screen && st.trk ? itemTracking(st.trk, data, it.id) : [];
  const trackLine = itemTrackLine(tracked);

  const headRow = `<div class="row" role="button" tabindex="0" aria-expanded="${open}" data-act="toggle" data-id="${esc(it.id)}">
      ${mechTag(it.mechanism, 'mech row-mech')}
      <div class="row-claim">${esc(it.claim)}</div>
      <div class="row-meta">
        <div class="chips">${d.domainLabels.map((l) => `<span class="chip">${esc(l)}</span>`).join('')}</div>
        <div class="meta-line">
          ${showSec ? `<span class="meta-sec">${esc(d.secLabel)}</span>` : ''}
          ${d.srcClassLabel ? `<span>${esc(d.srcClassLabel)}</span>` : ''}
          <span class="ticks"><span class="tick-set" aria-hidden="true">${ticks}</span><span class="tick-n">${esc(d.srcCount)}</span></span>
          <span>${esc(M.whenShort(it.date, now))}</span>
          ${d.thread ? `<span class="meta-thr">Thread · ${d.thread.n}</span>` : ''}
          ${trackLine ? `<span class="meta-trk">${esc(trackLine)}</span>` : ''}
        </div>
      </div>
      <div class="row-tog" aria-hidden="true"><span class="chev${open ? ' up' : ''}"></span></div>
    </div>`;

  if (!open) {
    return `<article id="${esc(it.id)}" class="item${idx ? ' ruled' : ''}"${mechAttr(it.mechanism)}>${headRow}</article>`;
  }

  const mail = M.safeHref(M.mailtoHref(it, permalink));
  // SPEC §7.2: "Update to: <earlier claim>" linking to the earlier item.
  const upd = d.updateOf
    ? `<p class="upd">Update to: ${d.updateOf.found
      ? `<a class="upd-link" href="${href(`#${d.updateOf.id}`)}">${esc(d.updateOf.claim)}</a>`
      : `<span class="upd-id">${esc(d.updateOf.id)}</span>`}</p>`
    : '';

  // Design's awareness resolution panel: full weight (same border and background as the
  // validation question panel), its own 8px rhythm and 15.5px rationale.
  const act = d.isAware
    ? `<div class="panel aware">
          <span class="panel-k">Why this resolves as awareness only</span>
          <p class="panel-why">${esc(it.awareness_rationale)}</p>
        </div>`
    : `<div class="panel">
          <div class="panel-h"><span class="panel-k">Validation question</span>${screen ? copyBtn(ui, `${it.id}:q`, it.id, 'q', 'Copy', 'validation question') : ''}</div>
          <p class="panel-q">${esc(it.validation_question)}</p>
          <span class="panel-f">Paste-ready</span>
        </div>
        <div class="panel dashed">
          <div class="panel-h"><span class="panel-k">Conditional candidate issue</span>${screen ? copyBtn(ui, `${it.id}:i`, it.id, 'i', 'Copy', 'issue language') : ''}</div>
          <p class="panel-lead">If the answer is no or unknown, consider this language:</p>
          <p class="panel-issue">“${esc(it.candidate_issue_statement)}”</p>
        </div>`;

  // Owner change 2026-10-06: an item in a thread shows the whole story (the dashboard's timeline,
  // this development haloed) and steps to the developments either side.
  const t = d.thread;
  const step = (x, k) => `<button type="button" class="thr-step" data-act="reveal" data-id="${esc(x.id)}">
          <span class="thr-step-k">${k} · ${esc(M.fmtDate(x.date))}${mechTag(x.mechanism)}</span>
          <span class="thr-step-c">${esc(x.claim)}</span>
        </button>`;
  const thread = t ? `<div class="b-thr">
        <div class="thr-head"><span class="kicker">Thread</span><span class="thr-meta">${esc(`Development ${t.at} of ${t.n} · ${M.fmtDate(t.first.date)} to ${M.fmtDate(t.latest.date)}`)}</span></div>
        <div class="thr-chart">${threadLine(t.dots, t.months.length)}${monthAxis(t.months, 'thr-axis')}</div>
        ${t.prev || t.next ? `<div class="thr-nav">${t.prev ? step(t.prev, 'Earlier') : ''}${t.next ? step(t.next, 'Later') : ''}</div>` : ''}
      </div>` : '';

  const sources = d.sources.map((s) => `<div class="src-row">
          <div class="src-k"><span class="src-pub">${esc(s.pub)}</span><span class="src-cls">${esc(s.cls)}${s.date ? ` · ${esc(s.date)}` : ''}</span></div>
          ${s.href ? `<a class="src-link" href="${esc(s.href)}" target="_blank" rel="noopener noreferrer">${esc(s.title)}</a>` : `<span class="src-link nolink">${esc(s.title)}</span>`}
        </div>`).join('');

  const body = `<div class="body${t ? ' has-thr' : ''}">
      <div class="b-disp">
        <span class="kicker">What it asks of you</span>
        <p class="asks">${esc(d.asks)}</p>
        ${upd}
      </div>
      <div class="b-read">
        <span class="kicker">Cross-domain read-across</span>
        <div class="read-list">${d.read.map((r) => `<div class="read-row"><span class="read-d">${esc(r.label)}</span><span class="read-t">${esc(r.text)}</span></div>`).join('')}</div>
        ${d.noRead ? `<span class="no-read">No material read-across: ${esc(d.noRead)}</span>` : ''}
      </div>
      <div class="b-act">${act}${itemTrackBlock(tracked)}</div>
      ${thread}
      <div class="b-src">
        <div class="src-head"><span class="kicker">Sources · ${d.srcN}</span><span class="corrob">${esc(d.corrob)}</span></div>
        <div class="src-list">${sources}</div>
      </div>
      <div class="b-foot">
        <div class="perma">
          <span class="kicker">Permalink</span>
          <a class="perma-link" href="${href(`#${it.id}`)}">${esc(screen ? it.id : permalink)}</a>
          ${screen ? copyBtn(ui, `${it.id}:l`, it.id, 'l', 'Copy link', 'to this item') : ''}
        </div>
        ${screen && mail ? `<a class="email-btn" href="${esc(mail)}">Email this item</a>` : ''}
      </div>
    </div>`;

  return `<article id="${esc(it.id)}" class="item open${idx ? ' ruled' : ''}"${mechAttr(it.mechanism)}>${headRow}${body}</article>`;
}

// ---------------------------------------------------------------------------------------
// Report / archive

function group(g, st) {
  const items = g.items.map((it, i) => itemArticle(it, i, st)).join('');
  const head = g.kind === 'section'
    ? `<header class="sec-head sec-head-${g.mark}">
        <div class="badge badge-40 badge-${g.mark}" aria-hidden="true">${g.n}</div>
        <div class="sec-head-in">
          <div class="sec-head-t"><h2 class="h-23">${esc(g.title)}</h2><span class="count">${esc(g.countLabel)}</span></div>
          <p class="entry"><span class="entry-k">Entry test</span>${esc(g.test)}</p>
        </div>
      </header>`
    : `<header class="month-head"><h2 class="h-23">${esc(g.title)}</h2><span class="count">${esc(g.countLabel)}</span></header>`;
  let empty = '';
  if (g.empty) {
    const e = g.empty;
    empty = `<div class="empty">
        <div class="empty-l">
          ${QUIET}
          <p class="empty-t">${esc(e.title)}</p>
          <p class="empty-b">${esc(e.body)}</p>
          ${e.hasHidden ? '<button type="button" class="text-btn" data-act="showall">Clear domain and source filters</button>' : ''}
        </div>
        ${e.last ? `<div class="empty-r">
          <span class="kicker">Last published in this section</span>
          <button type="button" class="last-btn" data-act="reveal" data-id="${esc(e.last.item.id)}"${mechAttr(e.last.item.mechanism)}>
            <span class="last-when">${esc(e.last.when)} · <span class="last-mech">${esc(e.last.mech)}</span></span>
            <span class="last-claim">${esc(e.last.item.claim)}</span>
          </button>
        </div>` : ''}
      </div>`;
  }
  const label = g.kind === 'section' ? `${g.title}` : g.title;
  return `<section id="${esc(g.anchor)}" class="card group" aria-label="${esc(label)}">${head}${items ? `<div>${items}</div>` : ''}${empty}</section>`;
}

/**
 * The archive navigator: every item by month, faded where the current selection leaves it out.
 * A month's label picks that month (and picks all time again once it is the selection).
 */
function archiveChartCard(c, ui) {
  const fadedAny = c.columns.some((col) => col.shown < col.items.length);
  const cols = c.columns.map((col) => `<div class="uc-col">${col.items.map((it) => unitSquare(it, c.on.has(it.id) ? '' : ' out')).join('')}</div>`).join('');
  const axis = c.columns.map((col) => {
    const v = `m-${col.key}`;
    const on = ui.archTime === v;
    const note = col.shown < col.items.length ? `, ${col.shown} in your selection` : '';
    return `<button type="button" class="mx-m mx-btn" data-act="pick" data-f="time" data-v="${on ? 'all' : v}" aria-pressed="${on}"${col.items.length ? '' : ' disabled'}>
        <span aria-hidden="true">${esc(col.label)}${col.year ? `<span class="mx-y">${esc(col.year)}</span>` : ''}</span>
        <span class="sr-only">${esc(`${col.name}: ${M.plural(col.items.length, 'item')}${note}`)}</span>
      </button>`;
  }).join('');
  return `<section class="card arch-chart" aria-labelledby="ac-h">
    ${cardHead('ac-h', 'The archive by month', 'One square per item: filled where it asks for action, open where it resolves as awareness only. Choose a month to see only that month.')}
    <div class="dcard-body">
      <div class="uc" aria-hidden="true"><div class="uc-cols">${cols}</div></div>
      <div class="mx uc-axis">${axis}</div>
      ${unitLegend(fadedAny ? '<span class="lg"><span class="u out"></span>Outside your selection</span>' : '')}
      ${c.before ? `<p class="dcard-note">${M.plural(c.before, 'earlier item')} not charted.</p>` : ''}
    </div>
  </section>`;
}

/**
 * The Archive's two sections (owner request 2026-11-19): what was published, and what the filter read and
 * dropped. Dropped keeps its own hash (#dropped) and loads its log only when opened.
 */
const archTabs = (page) => `<nav class="arch-tabs drop-group" aria-label="Archive sections">${[['archive', 'Published'], ['dropped', 'Dropped']].map(([k, l]) => `<a class="drop-btn" href="#${k}"${navAttrs(k)}${page === k ? ' aria-current="page"' : ''}>${l}</a>`).join('')}</nav>`;

function listMain(st) {
  const { ui, data, now } = st;
  const lm = M.listModel(data, ui, now);
  const ctx = { ...st, showSec: lm.isArch };
  let lead = '';
  if (lm.brief) lead = briefCard(lm.brief, `At a glance: ${M.rangeLabel(ui)}`, 'rb-h');
  else if (lm.chart) lead = archiveChartCard(lm.chart, ui);
  let empty = '';
  if (lm.archiveEmpty) {
    empty = `<div class="card notice quiet">${QUIET}<p class="notice-t">Nothing published yet.</p><p class="notice-b">Every item that clears the bar is added here and stays searchable. Nothing is replaced.</p></div>`;
  } else if (lm.listEmpty) {
    empty = `<div class="card notice quiet">${QUIET}<p class="notice-t">Nothing in the archive matches.</p><p class="notice-b">Widen the time range, change the search, or clear the filters.</p></div>`;
  }
  const bar = ui.printMode ? '' : filterBar(lm, ui);
  return `${bar}<main id="main" tabindex="-1" class="main list" data-k="main-${ui.page}">
  ${lm.printMeta ? `<div class="print-meta">${esc(lm.printMeta)}</div>` : ''}
  <div class="summary">
    <div class="title-row start">
      <h1 class="h1">${lm.title}</h1>
      <span class="list-sub">${esc(lm.sub)}</span>
    </div>
    ${ui.page === 'archive' && !ui.printMode ? archTabs('archive') : ''}
    ${lead}
  </div>
  ${empty}
  ${lm.groups.map((g) => group(g, ctx)).join('')}
</main>`;
}

// ---------------------------------------------------------------------------------------
// About (SPEC §7.3)

function aboutMain() {
  const tests = M.SECTIONS.map((S) => `<div class="test-row">
          <span class="badge badge-36 badge-${S.mark}" aria-hidden="true">${S.n}</span>
          <div class="test-t"><span class="test-h">${esc(S.title)}</span><span class="test-b">${esc(S.test)}${S.n === 3 ? ' Most candidates fail this test, so the section is often empty.' : ''}</span></div>
        </div>`).join('');
  const mechs = M.MECHANISMS.map((m) => `<div class="mech-cell"${mechAttr(m.key)}>${mechTag(m.key)}<span class="mech-about">${esc(m.about)}</span></div>`).join('');
  return `<main id="main" tabindex="-1" class="main" data-k="main-about">
  <article class="card about">
    <div class="about-lead">
      <span class="kicker">About</span>
      <h1 class="about-h">A filter, not a feed.</h1>
      <p class="about-p">Readiness Signal is a triage digest for technology risk professionals. It reads widely so you don’t have to, and publishes only what changes what you should check, measure, cover, or be ready to answer.</p>
    </div>

    <div class="about-sec">
      <h2 class="h-19">Three entry tests</h2>
      <div class="tests">${tests}</div>
    </div>

    <div class="about-sec">
      <h2 class="h-19">Every item says what it wants</h2>
      <div class="about-col">
        <p class="prose-p">Each item carries one mechanism tag, named and coloured for what it asks, so the mix of an edition can be read without reading the claims.</p>
        <div class="mech-grid">${mechs}</div>
      </div>
    </div>

    <div class="about-sec">
      <h2 class="h-19">How an item is built</h2>
      <div class="prose">
        <p>Collapsed, an item is one line: the claim, stated as an assertion in about a dozen words; its domains; the class of its sources; and its mechanism.</p>
        <p>Expanded, it adds what the claim implies across the seven domains, a validation question you can paste to a program owner, issue language to use if the answer is no or unknown, and every backing source. Several sources on one item is a signal in itself.</p>
        <p>When a later item materially updates an earlier one, both belong to a thread, and the expanded item shows the whole story with the developments either side.</p>
      </div>
    </div>

    <div class="about-sec">
      <h2 class="h-19">How the charts read</h2>
      <div class="lgd-list">
        <div class="lgd"><span class="lgd-k" aria-hidden="true"><span class="u"></span><span class="u aw"></span></span><span class="lgd-t">One square per item: filled where it asks for action, open where it resolves as awareness only. The two carry the same weight.</span></div>
        <div class="lgd"><span class="lgd-k" aria-hidden="true"><svg class="lgd-thr" viewBox="0 0 64 16" focusable="false"><line class="lgd-line" x1="8" y1="8" x2="56" y2="8"/><circle class="lgd-dot" cx="8" cy="8" r="4.5"/><circle class="lgd-dot aw" cx="32" cy="8" r="4.5"/><circle class="lgd-dot" cx="56" cy="8" r="4.5"/></svg></span><span class="lgd-t">A thread: a story that later items have materially updated, each development a dot on its timeline.</span></div>
        <div class="lgd"><span class="lgd-k" aria-hidden="true"><span class="slot slot-published"></span><span class="slot slot-silent"></span><span class="slot slot-failed"></span><span class="slot slot-missed"></span></span><span class="lgd-t">Each scheduled run: published an edition, ran silent, failed, or did not run.</span></div>
        <div class="lgd"><span class="lgd-k" aria-hidden="true"><span class="dmd s1"></span><span class="dmd s2"></span><span class="dmd s4"></span></span><span class="lgd-t">Dot size counts items. Counts and sizes mean volume, never severity.</span></div>
      </div>
    </div>

    <div class="about-sec">
      <h2 class="h-19">What it is not</h2>
      <div class="prose">
        <p>It is not a risk rating. Nothing here is red, amber or green; the green mark is emphasis only and never means safe. Colours mark what an item asks of you, never how serious it is.</p>
        <p>It is not a threat feed or a news service, and it says nothing about any institution’s control position. The validation question is where that record starts, inside your own organisation.</p>
      </div>
    </div>

    <div class="about-sec">
      <h2 class="h-19">Where things live</h2>
      <div class="lives">
        <a class="live-row" href="#dashboard"${navAttrs('dashboard')}><span class="live-k">Dashboard</span><span class="live-v">What the site is for, the bar and the asks in short, then the newest items, threads, trends and run log.</span></a>
        <a class="live-row" href="#report"${navAttrs('report', 'day')}><span class="live-k">Report</span><span class="live-v">The last 24 hours, week or month: a brief of the window, then its items by the three sections. Filter, expand and export.</span></a>
        <a class="live-row" href="#archive"${navAttrs('archive')}><span class="live-k">Archive</span><span class="live-v">Everything ever published, charted and listed by month, with search and a custom date range. Nothing is replaced.</span></a>
        <a class="live-row" href="#watch"${navAttrs('watch')}><span class="live-k">Regulatory Watch</span><span class="live-v">Regulatory direction from the other G20 jurisdictions, Singapore and Hong Kong, tested to the same bar but never published as items. Context on the wider ecosystem.</span></a>
        <a class="live-row" href="#dropped"${navAttrs('dropped')}><span class="live-k">Dropped</span><span class="live-v">In-domain stories the filter read and set aside, by month and section, each with the reason logged when it was judged. For audit.</span></a>
        <a class="live-row" href="#tracker"${navAttrs('tracker')}><span class="live-k">Risk Tracker</span><span class="live-v">A demo with a fictional institution: each read-across notifies that domain’s risk owner, who records whether a control is in place and the disposition, from issue and remediation plan to risk acceptance or validated closure. Filter by domain, date, status and more. Example data only; nothing is saved.</span></a>
      </div>
    </div>
  </article>
</main>`;
}

// ---------------------------------------------------------------------------------------
// Dropped (owner request 2026-10-21): what the filter read and set aside, with its reason. A section of
// the Archive since the owner's request of 2026-11-19, no longer a nav page of its own.

const DROP_SEC_LABEL = { all: 'All', executive_visibility: 'Executive Visibility', capability_shift: 'Capability & Control Shift', regulatory_trajectory: 'Regulatory & Executive Trajectory', gate: 'Evidence gates' };
const DROP_MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const dropDate = (d) => { const [y, m, day] = d.split('-').map(Number); return `${day} ${DROP_MON[m - 1]} ${y}`; };

function dropRow(r) {
  const sec = M.SECTION_BY_KEY.get(r.section);
  const link = (text) => (r.href ? `<a class="drop-link" href="${esc(r.href)}" target="_blank" rel="noopener noreferrer">${esc(text)}</a>` : `<span>${esc(text)}</span>`);
  const title = r.headline
    ? link(r.headline)
    : `<span class="drop-held">Headline withheld: it names a financial institution.</span> ${link(r.publication || 'Source')}`;
  const judged = r.judged === 'backfill' ? `Backfill pass ${r.run}${r.rejudged ? ', re-judged' : ''}` : `Live run ${r.run}`;
  return `<li class="drop-row" data-k="drop-${esc(r.id)}">
      <div class="meta-line"><span>${esc(dropDate(r.date))}</span><span class="meta-sec">${esc(sec ? sec.title : 'Evidence gate')}</span>${r.headline && r.publication ? `<span>${esc(r.publication)}</span>` : ''}${r.more_sources ? `<span>+${r.more_sources} more source${r.more_sources > 1 ? 's' : ''}</span>` : ''}</div>
      <p class="drop-title">${title}</p>
      <p class="drop-why"><span class="drop-code">${esc(r.test ? `Failed: ${r.test}` : r.label.charAt(0).toUpperCase() + r.label.slice(1))}</span> ${esc(r.explain || '')}</p>
      ${r.near ? `<p class="drop-near">${esc(r.near)}</p>` : ''}
      ${r.alt ? `<p class="drop-alt">${esc(r.alt)}</p>` : ''}
      <p class="drop-notes"><span class="drop-notes-k">Filter notes</span> ${esc(r.reason)}</p>
      <p class="drop-by">${esc(judged)} · ${esc(r.code)}</p>
    </li>`;
}

function droppedMain(st) {
  const intro = `<section class="card drop-intro" aria-labelledby="drop-h">
    <h2 class="h-19" id="drop-h">Dropped: read, tested and set aside</h2>
    <p class="drop-p">In-domain stories the filter judged and dropped, each with a plain-English reason and the filter’s own notes from when it was judged. Kept for audit: nothing here is published or recommended. Off-domain items, marketing, stale reposts, round-ups and stories later published are left out. Where a headline names a financial institution, only the outlet is shown.</p>
  </section>`;
  const head = (sub) => `<div class="title-row start"><h1 class="h1">Archive</h1>${sub ? `<span class="list-sub">${esc(sub)}</span>` : ''}</div>${archTabs('dropped')}`;
  if (st.droppedState === 'error') {
    return `<main id="main" tabindex="-1" class="main" data-k="main-dropped">${head('')}${intro}<p class="loading">The dropped-story log could not be loaded. Reload to try again.</p></main>`;
  }
  if (!st.dropped) {
    return `<main id="main" tabindex="-1" class="main" data-k="main-dropped">${head('')}${intro}<p class="loading">Loading the dropped-story log…</p></main>`;
  }
  const v = M.droppedView(st.dropped, st.ui);
  const secBtns = M.DROP_SECS.map((k) => `<button type="button" class="drop-btn" data-act="dsec" data-v="${k}" aria-pressed="${v.sec === k}"${v.secCount[k] ? '' : ' disabled'}>${esc(DROP_SEC_LABEL[k])} <span class="drop-n">${v.secCount[k]}</span></button>`).join('');
  const monBtns = v.months.map((m) => `<button type="button" class="drop-btn" data-act="dmonth" data-v="${m.key}" aria-pressed="${v.month === m.key}">${esc(m.label)} <span class="drop-n">${m.n}</span></button>`).join('');
  const list = v.rows.length
    ? `<ul class="drop-list">${v.rows.map(dropRow).join('')}</ul>`
    : '<p class="loading">Nothing dropped matches this filter.</p>';
  return `<main id="main" tabindex="-1" class="main" data-k="main-dropped">
  ${head(`${v.total} dropped stories`)}
  ${intro}
  <section class="card drop-card" aria-label="Dropped stories">
    <div class="drop-filters">
      <div class="drop-group" role="group" aria-label="Section">${secBtns}</div>
      <div class="drop-group" role="group" aria-label="Month">${monBtns}</div>
    </div>
    ${list}
  </section>
</main>`;
}

// ---------------------------------------------------------------------------------------
// Regulatory Watch (owner decision 2026-10-21, renamed from Global watch 2026-11-19): regulatory
// direction beyond the core jurisdictions (FILTER.md §4.4.6, the Global watch).

const REG_JUR_LABEL = { all: 'All', US: 'United States', UK: 'United Kingdom', EU: 'European Union', Canada: 'Canada', International: 'International', Other: 'Other' };
const REG_ACT_LABEL = { all: 'All', asks: 'Asks for action', aware: 'Awareness only' };
const regDay = (r) => (r.kind === 'item' ? M.fmtDate(r.date) : dropDate(r.date)).replace(/ \d{4}$/, '');

/** One line per regulatory item: the date, what the authority did, who and where, and whether it asks for action. */
function regRow(r) {
  const published = r.kind === 'item';
  const claim = published
    ? `<a class="reg-claim" href="${href(r.href)}">${esc(r.claim)}</a>`
    : (r.href ? `<a class="reg-claim" href="${esc(r.href)}" target="_blank" rel="noopener noreferrer">${esc(r.claim)}</a>` : `<span class="reg-claim">${esc(r.claim)}</span>`);
  const topics = r.domains.map((d) => M.DOMAIN_BY_KEY.get(d)?.label).filter(Boolean).join(', ');
  const tag = published
    ? `<span class="reg-tag${r.asks ? ' asks' : ''}">${r.asks ? 'Asks for action' : 'Awareness only'}</span>`
    : '<span class="reg-tag watch">Watch only</span>';
  return `<li class="reg-row" data-k="reg-${esc(r.id)}">
      <span class="reg-date">${esc(regDay(r))}</span>
      <div class="reg-main">
        <p class="reg-line">${claim}</p>
        <div class="meta-line"><span class="meta-sec">${esc(r.place || REG_JUR_LABEL[r.jur])}</span>${r.authority ? `<span>${esc(r.authority)}</span>` : ''}${topics ? `<span>${esc(topics)}</span>` : ''}</div>
      </div>
      ${tag}
    </li>`;
}

function watchMain(st) {
  const v = M.regulatoryView(st.data, st.watch, st.ui, st.now);
  const btn = (act, key, label, n, on) => `<button type="button" class="drop-btn" data-act="${act}" data-v="${esc(key)}" aria-pressed="${on}"${n || on ? '' : ' disabled'}>${esc(label)} <span class="drop-n">${n}</span></button>`;
  const jurBtns = M.REG_JURS.filter((k) => k === 'all' || v.jurCount[k] || v.jur === k).map((k) => btn('wjur', k, REG_JUR_LABEL[k], v.jurCount[k], v.jur === k)).join('');
  const topicBtns = v.topics.filter((t) => t.key === 'all' || t.n || v.topic === t.key).map((t) => btn('wtopic', t.key, t.label, t.n, v.topic === t.key)).join('');
  const actBtns = M.REG_ACTS.map((k) => btn('wact', k, REG_ACT_LABEL[k], v.actCount[k], v.act === k)).join('');
  const group = (label, buttons) => `<div class="reg-filter"><span class="reg-filter-k">${label}</span><div class="drop-group" role="group" aria-label="${label}">${buttons}</div></div>`;
  const list = v.groups.length
    ? v.groups.map((g) => `<h2 class="reg-month">${esc(g.label)} <span class="drop-n">${g.rows.length}</span></h2><ul class="reg-list">${g.rows.map(regRow).join('')}</ul>`).join('')
    : `<p class="loading">${v.total ? 'No regulatory item matches these filters.' : 'No regulatory item has been published yet.'}</p>`;
  const note = st.watchState === 'error' ? '<p class="reg-note">Signals from other jurisdictions could not be loaded. Reload to try again.</p>' : '';
  return `<main id="main" tabindex="-1" class="main" data-k="main-watch">
  <div class="title-row start"><h1 class="h1">Regulatory Watch</h1><span class="list-sub">${esc(`${M.plural(v.total, 'regulatory item')} · ${v.asks} ask for action · ${v.recent} in the last 30 days`)}</span></div>
  <section class="card drop-intro" aria-labelledby="watch-h">
    <h2 class="h-19" id="watch-h">Everything from regulators, in one list</h2>
    <p class="drop-p">Every published item that comes from a regulator, supervisor, standard setter or government authority, newest first. Narrow it by jurisdiction, by topic, or to the items that ask for action. Each line opens the full item in the archive. Signals from jurisdictions beyond the US, UK, EU and Canada appear as Watch only: they bind none of the institutions this site is written for, so nothing there is published as an item.</p>
  </section>
  <section class="card drop-card" aria-label="Regulatory items">
    <div class="drop-filters">${group('Jurisdiction', jurBtns)}${group('Topic', topicBtns)}${group('Action', actBtns)}</div>
    ${note}
    ${list}
  </section>
</main>`;
}

// ---------------------------------------------------------------------------------------

/**
 * Whole app body. st = { ui, data, now, error, loading }.
 * `data` may be null while loading or after a failure; About never needs it.
 */
export function renderApp(st) {
  const { ui } = st;
  let main;
  if (ui.page === 'about') main = aboutMain();
  else if (ui.page === 'dropped') main = droppedMain(st);
  else if (st.loading) main = loadingMain(ui.page);
  else if (st.error || !st.data) main = errorMain(ui.page);
  else if (ui.page === 'watch') main = watchMain(st);
  else if (ui.page === 'report' || ui.page === 'archive') main = listMain(st);
  else if (ui.page === 'tracker') main = trackerMain(st);
  else main = dashboardMain(st);
  return `${masthead(st)}${main}${footer()}`;
}

export const PAGE_TITLES = { dashboard: 'Readiness Signal', report: 'Report · Readiness Signal', archive: 'Archive · Readiness Signal', watch: 'Regulatory Watch · Readiness Signal', dropped: 'Dropped · Archive · Readiness Signal', tracker: 'Risk Tracker · Readiness Signal', about: 'About · Readiness Signal' };
