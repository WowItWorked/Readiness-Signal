# Readiness Signal — build contract

This file is the single contract the site, the pipeline and the tests are built against.
Where it is silent, the owner's brief governs; where the brief is silent, the approved
design (`.design-handoff/project/Readiness Signal.dc.html`, local only, never committed)
governs. **Where the design and the brief disagree on behaviour, the brief wins.**

## 1. What this is

A static, stateless, publicly hosted technology-risk triage archive. A filter, not a feed.
Four scheduled runs a day surface only items clearing a deliberately high materiality bar,
each tagged with exactly one mechanism saying what it wants from the reader. Runs are silent
when nothing clears. Items are append-only; editions never overwrite.

### Hard constraints (binding everywhere)

1. **Fully static.** No backend, no database, no server-side send, no auth, no
   `localStorage`/`sessionStorage`/IndexedDB/cookies. UI state lives in memory and the URL hash.
2. **Public sources only.** No paywalled or licensed content. For paywalled publications,
   headline and lead-level reference only — never fetch, quote or paraphrase body text.
3. **Nothing attributable to any specific financial institution's position.** No generated
   text may state, imply or hint at any institution's internal control, exposure, risk or
   remediation position. Validation questions, candidate issue statements and awareness
   rationales are generic to any risk professional at any institution. No first-person
   voice (`we`, `our`, `us`, `I`, `my`) anywhere in generated text. Claims may report what
   public sources say happened to, or was said publicly by, an organisation. **Launch
   setting (stricter):** no financial institution is named in any generated field, claims
   included; a category form is used ("a large US bank", "a G-SIB chief executive").
   Knob `claims_may_name_institutions` in `pipeline/thresholds.json` (launch `false`).
   **One exception (owner decision 2026-11-19):** the Tracker demo page (§7.6) shows control and
   remediation responses for a fictional institution, labelled as a demo with example data. It never names
   or describes a real institution, and it changes no generated field.
4. **Desktop and mobile.** Every page works from 320 px to 1600 px wide, touch and mouse.
5. **No monospace type** anywhere (owner preference). Use the sans with tabular numerals.

## 2. Hosting

- Repo `WowItWorked/Readiness-Signal`, GitHub Pages **deploy from branch `main`, folder `/docs`**.
- Served as a project sub-site of the user site (CNAME `emergingtechrisk.com`):
  `https://emergingtechrisk.com/Readiness-Signal/`. **All URLs in the site are relative**
  (`data/archive.json`, `assets/app.js`) so it works under any base path. The one exception is
  the permalink that leaves the page (email, Copy link, print): it is always the absolute live
  URL, `SITE_URL` in `docs/assets/model.js`. No CNAME file in this repo. `docs/.nojekyll` present.
- No build step. Plain ES modules, no framework, no runtime CDN scripts. Google Fonts families only, self-hosted in `docs/assets/fonts/`
  (IBM Plex Sans 400/500/600; Source Serif 4 opsz 8..60, 400/500/600, italic 400).

## 3. Data model

### 3.1 `docs/data/archive.json`

```json
{ "schema_version": 1, "items": [ /* Item, in append order (oldest first) */ ] }
```

### 3.2 Item

| field | type | rule |
|---|---|---|
| `id` | string | `RS-YYMMDD-HHMM-NN`; date/time = edition slot in ET; `NN` = 01.. within the edition. Unique, immutable. Used as permalink anchor. |
| `timestamp` | string | ISO 8601 with ET offset, e.g. `2026-10-02T14:00:00-04:00`. Live items: the edition slot time (not the actual run time). |
| `section` | enum | `executive_visibility` \| `capability_shift` \| `regulatory_trajectory` |
| `claim` | string | One line, ~12 words (hard limits 6–22), an assertion of fact, not a headline teaser. |
| `domains` | enum[] | 1–7 unique of `cyber`, `fraud`, `ai`, `data`, `resilience`, `third_party`, `risk_quantification`. Primary domains first. |
| `source_class` | enum | Class of the primary source: `news` \| `regulator` \| `standards_body` \| `industry_trade` \| `vendor_threat_research` \| `research_analysis` |
| `mechanism` | enum | Exactly one: `candidate_issue` \| `kri_kpi` \| `awareness_only` (owner decision 2026-10-21: `praf_coverage` retired, FILTER.md §6.3) |
| `interpretation` | object[] | Cross-domain implication, one entry per affected domain: `{ "domain": <domain enum>, "text": string ≤ 60 words }`. Must cover every tagged domain; may add others. Unique domains. Order: tagged domains first. |
| `validation_question` | string \| null | Short, paste-ready, ends with `?`, ≤ 40 words. **Null iff `awareness_only`.** |
| `candidate_issue_statement` | string \| null | Conditional, phrased as a control weakness with consequence: begins `Where …` or `If …`, weakness clause then consequence clause, ≤ 70 words. **Null iff `awareness_only`.** |
| `awareness_rationale` | string \| null | **Present iff `awareness_only`** (owner decision). Why no control, metric or framework action follows — institution-neutral, ≤ 70 words. |
| `sources` | object[] | ≥ 1, unique URLs: `{ "publication": string, "url": https string, "headline"?: string ≤ 200, "published"?: "YYYY-MM-DD", "source_class"?: <class enum> }`. Required keys are the brief's `{publication, url}`; the optional keys are headline-level reference only. A source's class defaults to the item's `source_class`. First source = primary. |
| `backfilled` | boolean | Default `false`. `true` only for items from the separate historical backfill pass. |
| `update_of` | string \| null | Optional. Id of an earlier item this one materially updates (owner decision on dedup: a resurfacing story is dropped unless there is a material update, which becomes a new item linked here). |

Generated-text fields: `claim`, `interpretation[].text`, `validation_question`,
`candidate_issue_statement`, `awareness_rationale`.

### 3.3 `docs/data/runs.json`

Every scheduled run appends exactly one record, whether it published or was silent. This is
the per-run calibration log (mechanism distribution) and the site's source of truth for
edition counts. A silent run is logged but is **not** an edition.

```json
{ "schema_version": 1, "runs": [ {
  "run_id": "2026-10-02-1400",
  "slot": "2026-10-02T14:00:00-04:00",
  "started_at": "2026-10-02T14:03:12-04:00",
  "finished_at": "2026-10-02T14:21:40-04:00",
  "status": "published | silent | failed",
  "items": ["RS-261002-1400-01"],
  "threshold_level": "high",
  "funnel": { "sources_ok": 0, "sources_failed": 0, "fetched": 0, "in_window": 0, "unseen": 0,
              "stage1_pass": 0, "stage2_pass": 0, "dedup_dropped": 0, "published": 0 },
  "stage2_by_section": { "executive_visibility": {"tested": 0, "passed": 0},
                         "capability_shift": {"tested": 0, "passed": 0},
                         "regulatory_trajectory": {"tested": 0, "passed": 0} },
  "mechanism_distribution": { "candidate_issue": 0, "kri_kpi": 0, "praf_coverage": 0, "awareness_only": 0 },
  /* praf_coverage: a retired count, always 0 from 2026-10-21 (FILTER.md §6.3); kept because runs.json is append-only */
  "notes": "≤ 280 chars, optional"
} ] }
```

### 3.3a `docs/data/dropped.json` (owner request 2026-10-21)

The Dropped page's data: in-domain stories the filter judged and dropped, with the logged reason, for
audit. Derived, never hand-edited: `node pipeline/scripts/dropped.mjs` (`pipeline/lib/dropped.mjs`)
rebuilds it whole from the live run logs and the backfill audit logs after every publish (RUNBOOK
step 13, BACKFILL.md §6). Left out: off-domain, marketing, stale, round-up, advocacy and same-story
drops, backfill out-of-window and out-of-section drops, and any story whose URL is a source of a
published item. Cluster members fold into their lead (`more_sources`). One row per story URL: a
backfill judgment replaces a live one, and a later row an earlier one. A headline that names a
financial institution (`institutions.mjs`) is withheld (`headline: null`, `headline_withheld: true`).

```json
{ "schema_version": 1, "note": "…",
  "codes": { "CS_ROUTINE_VULN": { "label": "vulnerability without an exception",
    "test": "More than a routine vulnerability", "explain": "one plain-English sentence" } },
  "items": [ { "id": "c-…", "date": "2026-10-14", "section": "capability_shift | … | null",
    "code": "CS_ROUTINE_VULN", "reason": "the logged reason line", "publication": "…",
    "headline": "… | null", "headline_withheld": true, "url": "https://…", "more_sources": 2,
    "judged": "live | backfill", "run": "2026-10-14-0600 | 2026-10-14", "rejudged": true,
    "near": "Near-miss: only “Novelty” failed; …", "alt": "Also tested as Executive Visibility: failed “…”." } ] }
```

`headline_withheld`, `more_sources`, `rejudged`, `near` and `alt` appear only when they say something.
Plain English (owner request 2026-10-21): each code carries the plain name of the test it fails and a
one-sentence explanation (`pipeline/lib/dropped.mjs` CODE_EXPLAIN, ELEMENT_NAMES); `near` and `alt` restate
a reason line's `NEAR …` and `[alt …]` markers in words. Global watch records (`RT_GLOBAL_WATCH`) are
never listed here: they have their own page (§3.3b).

### 3.3b `docs/data/watch.json` (owner decision 2026-10-21)

The Regulatory Watch page's data (FILTER.md §4.4.6 calls it the Global watch): regulatory signals from the jurisdictions FILTER.md §4.4.6 lists (the G20
members outside the US, UK, EU and Canada, plus Singapore and Hong Kong) that held every Regulatory &
Executive Trajectory element and were recorded as `RT_GLOBAL_WATCH`. They are never archive items.
Derived, never hand-edited: `node pipeline/scripts/watch.mjs` (`pipeline/lib/watch.mjs`) rebuilds it
whole from the logs after every publish (RUNBOOK step 13, BACKFILL.md §6), with the same folding as
dropped.json: cluster members fold into their lead, a later judgment of a URL replaces or removes an
earlier one, and a headline naming a financial institution is withheld. The jurisdiction and signal
come from the reason line (`<jurisdiction>: <signal>`, FILTER.md §8.4).

```json
{ "schema_version": 1, "note": "…", "jurisdictions": ["Japan", "Singapore"],
  "items": [ { "id": "c-…", "date": "2026-10-14", "jurisdiction": "Singapore",
    "signal": "MAS; R3 … → …; R4 …", "publication": "…", "headline": "… | null",
    "headline_withheld": true, "url": "https://…", "more_sources": 1,
    "judged": "live | backfill", "run": "2026-10-14-0600 | 2026-10-14" } ] }
```

`jurisdictions` lists, in FILTER.md's order, those with at least one item.

### 3.4 Pipeline state and logs (committed, outside `/docs`)

- `pipeline/state/seen.json` — `{ "schema_version": 1, "urls": { "<normalised url>": { "first_seen": ISO, "run_id": str, "verdict": "published|dropped|duplicate", "item_id": str|null } } }`. Pruned to 120 days. Stops the same candidate being re-judged every run. Written only by `publish.mjs` (judged survivors and item sources; candidates dropped as `GL_NOT_JUDGED` are not recorded, so they are re-collected next run).
- `pipeline/logs/YYYY/MM/<run_id>.jsonl` — one JSON line per stage-1 survivor with its stage-2
  verdict, reason code, one-line reason and dedup outcome. Calibration review reads these.
- `pipeline/work/<run_id>/` — scratch, git-ignored.

## 4. Edition slots and time

- Slots: **06:00, 10:00, 14:00, 18:00 America/New_York** (brief; the design's 06:30/11:00/15:30/20:00 is superseded).
- A run's slot = the latest slot at or before its start time (ET, DST-aware). If a run record
  for that slot already exists, the run exits without doing anything (idempotent).
- All site times display in ET regardless of viewer timezone, e.g. `Fri 2 Oct 2026, 14:00 ET`.

## 5. Pipeline (executed by a scheduled Claude routine; see `pipeline/RUNBOOK.md`)

Cloud routine, cron `CRON_TZ=America/New_York 5 6,10,14,18 * * *` (minute 5, so a scheduler
that fires a few seconds early still lands in the intended slot; the edition timestamp is the
slot time), checks out the repo, follows `pipeline/RUNBOOK.md` (binding) and
`pipeline/FILTER.md` (binding selection standard). Tunable launch thresholds live in
`pipeline/thresholds.json`; every rule the standard adds beyond the brief's literal text is
listed in FILTER.md §11 with its knob. Deterministic work is done by zero-dependency Node ≥ 20
scripts; judgment by the agent. Every script documents its flags with `--help`; the RUNBOOK
is authoritative for the exact sequence. Additional scripts beyond the table:
`add-manual.mjs` (registers entries read from `page` sources, and with `--extra` public
primary sources found by search), `selfcheck.mjs` (publish's checks plus FILTER §7 style
rules, run before the dry run). `fetch.mjs` exits 3 when fewer than half of sources respond.

| step | who | command / artefact |
|---|---|---|
| 0 slot | script | `node pipeline/scripts/slot.mjs [--now ISO]` → stdout JSON `{slot, run_id, already_run, previous_run}` |
| 1 fetch | script | `node pipeline/scripts/fetch.mjs --run <run_id> [--since ISO] [--now ISO]` → `work/<run_id>/candidates.json`, `fetch-report.json`. Window default: previous run's `started_at` − 6 h, floor now − 72 h. Marks `seen`. |
| 2 stage 1 | script | `node pipeline/scripts/prefilter.mjs --run <run_id>` → `work/<run_id>/stage1.json`. Domain relevance across the seven domains via a lexicon (`pipeline/lib/lexicon.mjs`). Cheap, recall-oriented, kills most volume; also drops `seen` and principally-marketing items. |
| 3 dedup hints | script | `node pipeline/scripts/dedup-hints.mjs --run <run_id>` → `work/<run_id>/dedup-hints.json`: for each survivor, likely matches among archive items from the last 21 days and among other survivors (clusters). |
| 4 stage 2 + 3 + writing | agent | Applies `FILTER.md`: per-section threshold, dedup confirmation, mechanism tagging, field writing. Writes `work/<run_id>/decisions.json`. |
| 5 publish | script | `node pipeline/scripts/publish.mjs --run <run_id> [--dry-run]` validates `decisions.json` (schema + lint, §6), assigns ids/timestamps, appends items to `docs/data/archive.json`, appends the run record to `docs/data/runs.json`, writes the jsonl log, updates `seen.json`, then (a real run, default paths) rebuilds and stages `docs/data/dropped.json` and `docs/data/watch.json` by running `dropped.mjs` and `watch.mjs`, and prints `git_add`, the exact staging line for the commit. Never modifies an existing item. Non-zero exit with a readable error list on any violation. `--status failed --reason "…"` records a failed run with no items. |
| 6 commit | agent | Subject = `commit_message` printed by publish: `edition: YYYY-MM-DD HH:MM ET (+N items)` or `run: YYYY-MM-DD HH:MM ET (silent)` / `(failed)`; push to `main` (rebase-retry; on a conflict in `docs/data`, reset to `origin/main` and re-publish from the same `decisions.json` unless the slot is already recorded). |

`decisions.json`:

```json
{
  "run_id": "2026-10-02-1400",
  "threshold_level": "high",
  "judgments": [ { "candidate_id": "c-…", "section_tested": "capability_shift|…|null",
                   "verdict": "pass|drop", "reason_code": "CS_ASSUMPTION_INVALIDATED", "reason": "one line",
                   "dedup": "new|cluster_merged|same_story_dropped|material_update", "match_id": "RS-…|c-…|null",
                   "draft_index": 0 } ],
  "items": [ { /* Item without id/timestamp/backfilled */ "candidate_ids": ["c-…"] } ],
  "notes": "optional"
}
```

Every stage-1 survivor gets exactly one judgment. Reason codes are the closed list in
`FILTER.md` §8.2, which the scripts parse at runtime (the `CS_ASSUMPTION_INVALIDATED` above is
illustrative only). Funnel counts: `stage2_pass` counts stories (pass judgments that are not
cluster members); `dedup_dropped` counts same-story drops plus cluster members.
Failure mode: if fewer than half of sources respond, record a `failed` run and publish nothing.

Backfill is a **separate job**. The brief's own backfill rules were truncated and never supplied; on
2026-10-04 the owner instructed the build to follow best practice, recorded as the binding procedure
in `pipeline/BACKFILL.md`: the live selection standard applied as of each development's date, one
month and the owner-named sections per pass, every source URL checked live, and writes only through
`node pipeline/scripts/backfill.mjs` (`collect`, `add`, `verify-urls`, `publish`). Backfilled items
carry `backfilled: true`, create no run records, and never count as editions. The live routine never
runs the backfill. No fetcher in the pipeline impersonates a browser or works around an access wall:
every request carries the honest `ReadinessSignal/1.0` user agent, and a walled page is simply not
collected or not verified.

## 6. Validation and lint (`pipeline/lib/validate.mjs`, used by publish, validate and CI)

Schema: §3. Lint applies at full severity to items being published; items already in the
archive are checked for schema, with lint findings reported as warnings (so a later lint rule
never blocks a run over an older item). `validate.mjs --against-git-ref <ref>` treats lint as
an error for items added since `<ref>`. The baseline rules below are extended by the
mechanically checkable FILTER.md §7 writing rules (see `pipeline/lib/validate.mjs`).
Lint (errors unless marked warn):
- No first-person in generated-text fields: case-insensitive `\b(we|our|ours|ourselves|my|me)\b`;
  case-sensitive `\bI\b`, `\bus\b`, `\bUs\b` (uppercase `US` is the country and allowed).
- `validation_question`, `candidate_issue_statement`, `awareness_rationale` must not name a
  specific financial institution (checked against `pipeline/lib/institutions.mjs`; heuristic).
- `claim`: single line, 6–22 words (warn outside 8–16).
- Verbatim guard: no run of ≥ 8 consecutive words in any generated-text field may match a source
  headline or lead captured in `candidates.json` (publish-time only).
- Null/present rules for `validation_question`, `candidate_issue_statement`, `awareness_rationale` by mechanism.
- `candidate_issue_statement` starts with `Where ` or `If ` and contains a comma.
- Sources: https, unique, non-empty publication.
- `update_of`, if set, must reference an existing earlier item.
- Append-only: `node pipeline/scripts/validate.mjs --against-git-ref <ref>` fails if any item present
  at `<ref>` is missing or changed, or any run record at `<ref>` is missing or changed.

## 7. Site (`/docs`) — the v2 design's layout and behaviour, with the §7.5 visual refresh

Files: `docs/index.html`, `docs/assets/app.css`, `docs/assets/model.js` (pure logic, no DOM,
importable by Node tests), `docs/assets/view.js` (rendering + escaping), `docs/assets/app.js`
(entry: load data, hash routing, events), `docs/assets/tracker.js` (the Tracker demo, §7.6: its logic
and rendering, DOM-free), `docs/favicon.svg`, `docs/.nojekyll`.

### 7.1 Field mapping from the design

| design | this build |
|---|---|
| sections 1/2/3 | `executive_visibility`/`capability_shift`/`regulatory_trajectory`; titles "Executive Visibility", "Capability & Control Shift", "Regulatory & Executive Trajectory" |
| mech `issue/kri/aware` | `candidate_issue/kri_kpi/awareness_only`; labels "Candidate issue", "KRI / KPI", "Awareness only" (the design's fourth mechanism was retired by the owner on 2026-10-21 and appears nowhere on the site) (the design's four-square rail was dropped on the owner's request, 2026-10-06: the tag shows the label alone) |
| `read` `[[domain,text]]` | `interpretation[] {domain,text}` |
| `q` | `validation_question` |
| `issue` | `candidate_issue_statement` |
| `why` (awareness) | `awareness_rationale` |
| `ifAsked`, "If asked" box | **removed** (stated one institution's position) |
| `owner`, "Paste-ready · for {owner}" | **removed** → "Paste-ready" |
| `src.pub/title/cls/date` | `publication` / `headline` (fallback: publication) / `source_class` (fallback item's) / `published` (fallback: omit) |
| `classes` (filter, collapsed meta) | union of item `source_class` and per-source classes, item's first |
| `ed` / edition | `timestamp` |
| hard-coded NOW / LATEST | NOW = the later of the browser clock and the newest pipeline write (so a viewer whose clock runs behind still sees the latest edition); latest edition = latest `published` run in runs.json (fallback: latest non-backfilled item timestamp) |
| `editionsIn()` from SLOTS | runs in runs.json whose `slot` is in range; silent = `status: silent`. Copy says **runs**, not editions, where silent runs are counted ("from 4 of 5 runs, 1 silent", "The entry test was applied in 5 runs"), because a silent run is not an edition (§3.3); failed runs are listed separately. An empty section says "Nothing cleared the bar" only when a run in range actually applied the test; otherwise "Nothing published in the …" with the reason. |

Domain labels: Cyber, Fraud, AI, Data, Resilience, Third party, Risk quantification.
Source class labels: News, Regulator, Standards body, Industry/trade, Vendor/threat research, Research & analysis.

### 7.2 Behaviour (brief wins over design)

- Pages via hash: `#dashboard` (default), `#report`, `#archive`, `#watch`, `#dropped`, `#tracker` (§7.6), `#about`, `#<item id>` (reveal:
  ≤ 24 h → report day, ≤ 7 d → week, ≤ 30 d → month, else archive all-time; clears filters that would hide it; expands; scrolls).
  The age carries one hour of slack, so an item at a window edge is still inside the window when it renders. If the
  chosen view still does not show the item, the all-time archive with every filter and the search cleared, for that
  page load only. A permalink opened from outside the page jumps straight to the item (no smooth scroll) and holds it
  in view while fonts and layout settle: until the reader scrolls, taps, clicks or types, or 3 s after the page is visible.
- Report (24 h / 7 d / 30 d; Section, Domain, Source filters with counts; expand/collapse all;
  export collapsed/expanded via print), Archive (All / month / custom range; search over claim, domains,
  publications, headlines; grouped by month), About — all exactly as designed, with the copy changes below.
  Owner change 2026-10-06 (the dashboard's design carried over; the design's mechanism-count strip is gone):
  the Report opens with a brief of its window, the dashboard's readings for the selected 24 h / 7 d / 30 d:
  **Arrived** (items and what they ask, against the window before), **Concentrating** (leading domain, then the
  next three), **Building** (items that continue threads, the longest thread's length) and **The bar** (the
  window's runs, as on the dashboard). Item readings follow the filters; the bar covers every run in the
  window. An empty window shows Arrived and The bar only. The Archive opens with a month navigator: the
  dashboard's unit chart over every item (at most 12 months), squares outside the current selection faded,
  each month's label a button that picks that month (or all time again once picked). Item rows in a thread
  show "Thread · N"; an expanded item in a thread shows the thread's timeline on its own month axis (this
  development haloed) and steps to the earlier and later developments.
- Dashboard (owner change 2026-10-06, replacing the design's 7-day counts, which said little with so few items):
  analysis, not counts, all computed in `model.js` from `archive.json` and `runs.json` (never at build time).
  0. (Owner request 2026-11-24.) A **hero** opens the dashboard and carries the page's one `h1`: an eyebrow, the
     headline "Thousands of headlines in. Only what changes your controls out.", the site's purpose in one
     paragraph, links to the latest report and the Risk Tracker, and three figures for the last 30 days
     (headlines read, items cleared, one in N headlines makes it through) that count up once per page load.
     Beside it, an animated picture of the filter: headlines stream in, nearly all stop at a dashed bar and
     fade, and a few cross it in their mechanism's hue. CSS animates it with transforms and opacity only;
     under `prefers-reduced-motion` a still composition shows and nothing counts up. Then a **Metrics** card:
     rates and durations for the last 30 days against the 30 before (`model.signalMetrics`). Signal: items
     published per week over 12 weeks (sparkline), selectivity (headlines read per item published), run
     reliability (completed runs over scheduled slots since the first run), the silent-run share, time to
     signal (median days from a live item's earliest source date to its edition), and the share of items
     that ask for action. Risk response, labelled Demo (`tracker.trackerMetrics`, §7.6): acknowledged share,
     control coverage, open issues with those rated high or critical, open steps on schedule, mean days to
     close, and risk acceptances expiring within 90 days. Dashboard panels rise in once, in order.
  1. (Owner change 2026-10-20: the dashboard now opens with "What this site is for": the site's purpose in
     one paragraph, the three entry tests in one line each with "unknown counts as not met; borderline counts
     as a drop", and the four mechanism asks, linking to About. The four readings below are no longer shown on
     the dashboard; `model.js` still computes them, the Report's brief uses them, and the bar panel uses the
     bar reading.) Formerly a brief of four readings in plain sentences: **Building** (the update thread with the most developments in
     the last 90 days: size, start, last 30 days), **Concentrating** (the domain on the most items
     from the last 90 days against the 90 days before; domains with nothing in 90 days), **Asking** (how many of
     the last 90 days' items ask for action, by mechanism, against the 90 days before) and **The bar** (the last 7
     ET calendar days of runs: new headlines read, first-screen passes, items cleared; scheduled slots missed or
     failed). No reading points at an item: the newest items are listed directly below it (owner change
     2026-10-06, on the Report's brief too). 2. Latest additions (five newest items, live or backfilled). 3. Additions by month: a unit chart,
     one square per item, filled where it asks for action, open where it resolves as awareness only; section
     totals beneath. 4. Developing threads: items joined by `update_of` into stories (2+ items), each a timeline
     on a shared month axis with its latest item. 5. Questions to put to owners: the newest actionable items'
     validation questions. 6. Regulatory direction: the newest section 3 items with their primary source.
     7. Where the signal concentrates: items per domain per month as sized dots, with the last 90 days against
     the 90 before. 8. The bar, last 7 days: the run-log funnel and each scheduled slot (published, silent, failed,
     did not run). A slot counts as missed only an hour after its time and only from the first recorded run on.
  Charts use the one navy ink; what an item asks is carried by fill, labels and the mechanism tag, never by hue
  alone; sizes mean volume, never severity. Chart marks are pointer shortcuts (tooltips, click to open); every
  chart has a table or list equivalent for keyboard and screen-reader users. Months span at most 12; phones show
  the domain grid's last six months.
- Mechanism "asks" text: Candidate issue — "Send the validation question to the owner. If the answer is no or
  unknown, raise the candidate issue." KRI / KPI — "Confirm an indicator exists, is measured, and reaches
  someone who acts on it. If not, the issue language applies." Awareness only —
  "Nothing to action. This is a complete resolution: know it, in case you are asked."
- Awareness-only items render the "Why this resolves as awareness only" panel from `awareness_rationale`, styled
  as a resolution (same weight as the validation question panel, never greyed or de-emphasised). No "If asked".
- Validation question panel footer: "Paste-ready". Copy buttons for question, issue language, permalink (the
  absolute live URL, `https://emergingtechrisk.com/Readiness-Signal/#<id>`).
- "Email this item" (owner change 2026-10-05): a real `<a href="mailto:…">`, no script handler, outside the row
  that expands the item, so following it never toggles the item. No server send. Subject
  `Readiness Signal: <claim>`. Plain-text body, CRLF lines: the claim; `Mechanism: <label>` and
  `Domains: <labels>`; the interpretation (read-across texts in domain order) cut to its first two sentences;
  then "Full item, validation question, candidate issue statement and sources:" ("Full item, awareness
  rationale and sources:" for awareness-only items, which have neither) and the item's absolute permalink on the
  live site. Encoded with `encodeURIComponent` (plus `!'()*`): spaces `%20`, never `+`; line breaks
  `%0D%0A`; typographic punctuation goes out as ASCII. The whole mailto URL stays under 1,800 characters: if
  the full body would not, the interpretation is dropped, never the link.
- `backfilled: true` items: no visible marker (owner change 2026-10-20: the "Backfilled" label, tooltip
  mention and footer note were removed). Backfilled items still never count as editions.
- `update_of`: expanded view shows "Update to: <earlier claim>" linking to `#<earlier id>`.
- Masthead status (owner change 2026-10-06, replacing the 2026-10-05 "Last edition" and "Last checked"
  stamps, which read as noise): one line, "Updated Fri 14:21 · Next 18:00 ET", in ET. "Updated" =
  `finished_at` of the latest run that completed, published or silent, read from `runs.json` at page load and
  never set when the site is built, so it moves on its own as runs are pushed (weekday and time within six
  days, else day and month); a failed run leaves it. "Next" = the next slot after now, with its weekday when
  it falls on a later ET day. Before the first completed run, or when the data cannot load, the line is the
  schedule alone ("Next update 18:00 ET"); nothing is guessed while loading; on paper the line is "Updated"
  with the full date, and no schedule. The dashboard has no separate "As of".
- Empty states everywhere (empty archive on day one must look intentional): the masthead shows the schedule
  alone ("Next update 06:00 ET").
- Data load failure: a plain message in the main column; never a blank page.
- Footer (replaces "Illustrative content…"): "Public sources only: headlines and leads are referenced, never
  republished. Nothing here describes any institution's control position; validation questions and issue
  language are generic starting points." Below it, links to the site-wide Terms and Privacy pages, relative to
  the sub-path (`../terms.html`, `../privacy.html`), with tap targets of at least 44px; print shows their addresses.
- No storage APIs. Print styles for export. Keyboard: item rows toggle on Enter/Space; popovers close on
  Escape and outside click; visible focus.
- Section entry tests (report headers): 1 "Could a director or executive credibly ask 'what are we doing about
  this?' unprompted?" 2 "Has adversary capability changed, or has a control failed somewhere in a way that
  invalidates an assumption others rely on?" 3 "Is this a signal of where regulators or executives are heading, or guidance a regulator has issued on technology risk — a speech, testimony, consultation or supervisory direction in the US, UK, EU or Canada, guidance, priorities or a decision an authority itself issues, a public statement by a leading bank executive, or a newly issued formal rule or exam notice? Reminders and re-publications that change nothing do not count." (Owner decision 2026-10-03: new formal rules and exam notices are in scope in this section; the
  brief had excluded formal rules and exam notices as "covered elsewhere". Owner calibration 2026-11-19, FILTER.md version 6: guidance, priorities and decisions an authority itself issues pass on their technology-risk topic. Owner decision 2026-10-21:
  Canada joins the US, UK and EU as a core jurisdiction, FILTER.md §4.4.6.)

- Dropped (owner request 2026-10-21; a section of the Archive since the owner's request of 2026-11-19): for audit.
  The Archive shows two section links under its title, Published (`#archive`) and Dropped (`#dropped`); Dropped has
  no entry in the primary nav, where Archive stays the current page, and its tab title is
  "Dropped · Archive · Readiness Signal". The Report shows no section links. It loads
  `docs/data/dropped.json` the first time it opens (never with the other data). An intro says these are
  in-domain stories the filter judged and dropped, kept for audit, nothing published or recommended, and
  what is left out. Filters: section (All, the three sections, Evidence gates) and month (newest first, with
  counts; the newest month by default). Each row: date, section, outlet, extra sources; the headline linking
  to the source in a new tab (or "Headline withheld: it names a financial institution." and the outlet);
  "Failed: <test>" with the plain-English explanation; the near-miss and other-section notes where present;
  the logged reason as "Filter notes"; how it was judged (live run or backfill pass, re-judged) and the code. Links are emitted only for plain https URLs.
- Regulatory Watch (owner decision 2026-10-21; named Global watch until the owner renamed it on 2026-11-19, and still
  FILTER.md §4.4.6's Global watch): a nav page after Archive, at `#watch`, titled
  "Regulatory Watch · Readiness Signal". It loads
  `docs/data/watch.json` the first time it opens. An intro says the signals come from the other G20
  jurisdictions, Singapore and Hong Kong, passed the same tests as a core one, bind none of the site's
  readers and are never published as items. Filters: jurisdiction (shown once there are two or more)
  and month (newest first, with counts; the newest by default). Each row: date, jurisdiction, outlet,
  extra sources; the headline linking to the source in a new tab (or withheld, as on Dropped); the
  signal; how it was judged. No mechanism, question or issue language. Links only for plain https URLs.
- Regulatory Watch as one list (owner request 2026-11-19, replacing the layout in the bullet above): the page
  lists every published item that is regulatory, meaning its section is `regulatory_trajectory` or its
  `source_class` is `regulator` or `standards_body`, together with the Global watch signals, newest first under
  month headings. It is written to be read at an executive level: one line per item with the day, the claim
  (linking to the item, `#<item id>`; a watch signal links to its source in a new tab), the jurisdiction, the
  issuing authority, the topics (domain labels) and one tag: "Asks for action", "Awareness only" or, for a
  watch signal, "Watch only". The title line counts the items, those that ask for action and those in the last
  30 days. Three filters, each a row of buttons with counts that respect the other two: Jurisdiction (All,
  United States, United Kingdom, European Union, Canada, International, Other; empty ones hidden), Topic (All and
  the seven domains) and Action (All, Asks for action, Awareness only). The jurisdiction is derived on the site
  from the primary source's publication name, then the other sources, then the claim (`regJurisdiction` in
  `docs/assets/model.js`); a watch signal sits under Other and shows its own jurisdiction's name. The list renders
  from the archive at once; `docs/data/watch.json` still loads the first time the page opens and its signals join
  when it arrives. Nothing here changes what is published.
- Primary nav order (owner request 2026-11-19): Dashboard, Report, Risk Tracker, Regulatory Watch, Archive, About.

### 7.3 About page copy (institution-neutral rewrite of the design)

- Lead: "Readiness Signal is a triage digest for technology risk professionals. It reads widely so you don't
  have to, and publishes only what changes what you should check, measure, cover, or be ready to answer."
- No "Why it exists" section (owner change 2026-10-05: removed).
- Three entry tests: as §7.2, with the design's layout. Section 3 adds "Most candidates fail this test, so the
  section is often empty."
- Every item says what it wants: design copy, three mechanisms (the fourth retired 2026-10-21).
- How an item is built: design copy, "a validation question you can paste to a program owner", plus (owner
  change 2026-10-06) a sentence on threads. Then "How the charts read": a key to the unit squares (filled asks
  for action, open is awareness only, same weight), thread timelines, the run slots, and dot sizes ("Counts and
  sizes mean volume, never severity"). Section titles carry the brief's short accent.
- What it is not: "It is not a risk rating. Nothing here is red, amber or green; the green mark is emphasis only
  and never means safe. Colours mark what an item asks of you, never how serious it is." / "It is not a threat
  feed or a news service, and it says nothing about any
  institution's control position. The validation question is where that record starts, inside your own
  organisation."
- Where things live: design copy, except (owner change 2026-10-06) Dashboard: "A brief of what is building,
  where the signal concentrates and what the archive asks, with the threads, trends and run log behind it.";
  Report: "The last 24 hours, week or month: a brief of the window, then its items by the three sections.
  Filter, expand and export."; Archive: "Everything ever published, charted and listed by month, with search
  and a custom date range. Nothing is replaced."

### 7.4 Layout breakpoints

The design switches on the root width: narrow `< 640`, wide `≥ 980`, else medium. Implement with CSS media
queries at those widths reproducing every `L.*` value in the design (`lineCols/lineAreas`, `bodyCols/bodyAreas`,
`dashLine/dashAreas`, `boardCols`, `mixCols`, paddings, popover placement, search width, about columns).

### 7.5 Visual refresh (owner request, 2026-10-03)

The owner asked for "more personality, more color, and rounded edges". Layout, breakpoints, behaviour and copy
stay as above; the visual layer changes:

- Rounded surfaces (cards 16 px, panels 12 px, controls 10 px, chips and filter buttons as pills) with soft
  shadows in place of hard rules; a navy-to-indigo masthead gradient (its faint dot texture was dropped with
  the masthead's other noise, owner change 2026-10-06).
- The logo, from the owner's brand set (2026-10-06): the mark, a baseline that rises through a bar with the
  part above the bar in the brand green (white below it on the navy masthead), beside the wordmark "Readiness
  Signal" in Source Serif 4 Bold, with the tagline "Amplify the signal. Reduce the risk." under the wordmark in
  Urbanist. Both faces load only the letters the logo uses. The favicon is the set's site icon: the same mark
  on a navy square.
- The masthead's nav row carries the chatter as level bars (owner request 2026-10-06, replacing a line wave
  that read as a heart monitor): low traffic rises from the masthead's foot and scrolls slowly and
  continuously under a dashed bar laid on the nav row's top rule, and only the bursts that cross the bar light
  up above it, in the brand green, as in the logo. It carries no label, and it stays in the page's content
  column: it ends where the cards below end and starts over their right-hand column (owner, 2026-10-06), never
  nearer the nav links than 440 px. The owner chose continuous motion with
  no pause control (2026-10-06), accepting that this falls short of WCAG 2.2.2; under
  `prefers-reduced-motion` the bars are still, and under 640 px and in print they are left out.
- Each mechanism has a categorical hue used on its tag, board column, mix strip and expanded panels:
  Candidate issue deep teal, KRI / KPI cyan, Awareness only blue-indigo (kept clearly apart from the brand indigo). Hues stay outside red,
  amber and green so colour never reads as severity or safety; awareness only carries the same weight as the
  others. The brand green remains emphasis only: the logo's cap, the masthead bars' crossings, the active nav
  mark and link-hover underlines.
- Text meets WCAG AA on every background; animation respects `prefers-reduced-motion`; no monospace.

### 7.6 Tracker demo (owner decisions 2026-11-19)

The owner asked for a tracker for demonstrations, simulated rather than built out, then renamed it "Tracker"
and asked for fuller filters and enough fields to track the disposition of new issues in full. It is the one
place the site shows control and remediation positions, and only for a fictional institution (§1, constraint 3).

- **Page and nav:** `#tracker`, nav label "Risk Tracker" (owner request 2026-11-19; "Tracker" before), titled "Risk Tracker · Readiness Signal", with the same page heading. The page opens with a
  "Demo" label and says it is a simulation with a fictional institution (`DEMO_ORG`, "Example Bank") and
  fictional owners, that the items are real and every response is example data, and that nothing is saved or
  sent.
- **Owners:** one role per domain (Head of Cyber Risk, Head of Fraud Risk, Head of AI and Model Risk, Head of
  Data Risk, Head of Operational Resilience, Head of Third-Party Risk, Head of Risk Quantification). Roles only;
  no person is named.
- **Notifications:** every `interpretation[]` entry of every archive item notifies that domain's owner, newest
  first, dated by the item. Unread ones are marked new. A notification can show the message its owner would have
  received; nothing is sent.
- **Filters** (on the notification register, for all owners or one): search (claim, read-across, issue ID,
  title); domain; notified within (any time, 24 hours, 7 days, 30 days, or a from–to date range); status (new,
  awaiting decision, issue open, has overdue steps, risk accepted, issue closed, covered); disposition (or none
  recorded); what the item asks; rating (or not rated). A clear-filters control shows how many are active.
- **Acknowledgement:** whether a control manages the risk: yes, partly, no or not applicable, with a control
  reference or note. The answer suggests a disposition; the owner decides.
- **Disposition record:** disposition (under assessment; issue raised, remediation required; risk accepted;
  mitigated by an existing control; not applicable; duplicate of an existing issue), the institution's own risk
  rating (low, moderate, high, critical: a label, never a colour), issue ID, title, accountable owner, control
  owner, date identified, gap and root cause, and notes. An issue adds target and revised target dates; a
  duplicate, the existing issue ID; a risk acceptance, approver, expiry date and rationale.
- **Closing a gap:** for an issue, or a partial or missing control, the page recommends steps: first what the
  item asks (its validation question and issue language, or the indicator check), then a generic playbook for
  the domain. The owner adds them, or their own steps, to a remediation plan. Each step has a status (not
  started, in progress, done), an owner and a due date; unfinished steps past their date are overdue. An issue
  adds validation and closure: validated by, validation date, date closed and closure evidence. An issue is
  closed when it has a closed date or all its steps are done.
- **Activity:** every decision, status change, step change and committed edit is logged with its time (ET),
  newest first.
- **Overview** (all owners): per owner, new notifications, open issues, steps done and overdue steps; totals for
  new notifications, open issues, overdue steps, accepted risks and closed issues.
- **State:** memory only (constraint 1 holds). The demo is seeded the same way on every load: per domain the
  two newest notifications are unread; of the older action items, the first has an open issue with a three-step
  plan (one step overdue), the second a closed and validated issue, the third an accepted risk; other action
  items are mitigated and awareness-only items not applicable. "Reset demo" restores the seed and keeps the view.
- **Visual:** states are told apart by label and form (solid, outline, dashed), never by red, amber or green
  (§7.5).
- **On items** (owner request 2026-11-24): once an item's read-across is tracked, its collapsed row shows
  "Tracked · N issues open", "Tracked · awaiting decision" or "Tracked · dispositioned", and the expanded
  item shows "Disposition by the analyst", labelled Demo and Example Bank: per domain, the owner, the state,
  the control answer, disposition, rating, issue ID, target or closed date, acceptance expiry and steps done,
  with "Open in Tracker". On screen only: never in print or export, never in email. The demo is seeded
  once the archive loads, so items show it before the Tracker page is opened.
- **Constraints:** the Tracker reads the archive and never writes it; it adds nothing to any item, run record or
  log. The playbook and recommendation text are generic and institution-neutral, with no first person.

## 8. Tests and tooling

- `npm test` → `node --test` over `tests/**/*.test.mjs` (model logic, pipeline libs/scripts with fixtures).
- `npm run serve` → `node scripts/serve.mjs` serves `/docs` at `http://localhost:8148/Readiness-Signal/`
  (sub-path emulation). `--fixtures` substitutes `tests/fixtures/archive.json` and `runs.json` for
  `data/*.json` **in the server only** — no fixture-loading code exists in the site.
- `npm run validate` → `node pipeline/scripts/validate.mjs`.
- `npm run calibration` → `node pipeline/scripts/calibration.mjs` (funnel, pass rates by section,
  mechanism distribution with a warning when `candidate_issue` exceeds 40 % of items, reason-code tallies).
- CI (Node 20 and 22): `npm test`, `npm run validate`, append-only check against the pre-push commit
  (`github.event.before`, or the PR base; falls back to `HEAD^`). The workflow is **parked** at
  `ci/github-actions-ci.yml` because the credential that pushed the repo lacked GitHub's `workflow` scope;
  to enable it, move it to `.github/workflows/ci.yml` and push with a credential that has that scope.
- Fixtures in `tests/fixtures/` are fictional, clearly marked, never deployed.
