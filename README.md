# BriefReady

> **"Nothing is confirmed unless the client actually said it."**

BriefReady turns messy client messages (emails, WhatsApp chats, Slack threads) into an **evidence-locked project brief**, a **deliverables & open-decisions checklist**, and **prioritised follow-up questions** — separating what is **Confirmed** (with exact source quotes) from what is **Unclear** or **Missing**.

- **GitHub Repository**: https://github.com/Gokulan3124/briefready
- **Live Demo (Vercel)**: Deployed from `main` via Vercel (connect `Gokulan3124/briefready` on Vercel and optionally set `AI_API_KEY` for opt-in AI extraction).

---

## Quick test (about 1 minute)

No login or database is needed:

1. Open the app, click **Try a sample** (pick **Sample A** for missing/unclear items, or **Sample B** to also trigger conflicts) and click **Analyse request**.
2. Inspect the split view: click any **Review** card or highlight in **Source text** to verify the Evidence Lock (`Confirmed`, `Unclear`, `Missing`).
3. Click **Add client reply** → **Try sample reply** → **Analyse reply**, then open the **Changes** tab to approve proposals or resolve conflicts (`Keep existing` vs `Use client reply`).
4. Optional: click **Improve with AI** to test the opt-in consent box and Evidence Lock gate (without a server key, rules-based analysis stays untouched with a friendly notice).
5. Open **Brief** → edit any field (`Added by you`) → click **Copy brief**, **Download brief (.md)**, or **Download brief (.pdf)**.

---

## Screenshots

- *Placeholder — Input Screen (`docs/screenshots/input-screen.png`)*
- *Placeholder — Split Review & Evidence Highlights (`docs/screenshots/review-screen.png`)*
- *Placeholder — Client Reply Loop & Conflict Resolution (`docs/screenshots/reply-proposals.png`)*
- *Placeholder — Editable Brief, Checklist & Questions (`docs/screenshots/brief-export.png`)*

---

## Key Features

- **Rule-Based Extraction Engine (Browser-Only Default)**: Deterministic TypeScript engine extracts deliverables, features, negations (`"Not required: ..."`), constraints (tech, budget, page counts), dates (explicit vs relative/urgency), responsibilities, vague wording, and two-quote contradictions.
- **Evidence Lock Across All Sources**: Every `Confirmed` or `Unclear` item carries exact `(start, end)` character offsets verified against its source (`request` or `reply-N`). Mismatches are automatically downgraded and flagged — unverified quotes can never become `Confirmed` or enter exports.
- **Client Reply Loop & Conflict Detection**: Paste follow-up client replies (`Reply 1`, `Reply 2`, ...), review queued proposals (`Approve`, `Reject`, `Approve all`), resolve contradictions (`Keep existing` vs `Use client reply`), and browse an immutable **Version History** timeline with read-only brief snapshots.
- **Opt-In AI Extraction (`/api/extract`)**: Explicit one-time consent sends request text to a Vercel serverless function protected by rate limiting, a 15-second timeout, zero text logging, and prompt-injection delimiters. Client-side Evidence Lock discards any hallucinated AI quote (`"N AI suggestions rejected: not found in the text"`).
- **Edit & Re-analyse with Reconciliation**: Edit the original request and re-analyse without losing user-edited brief sections, checklist ticks, custom items, or questions. Sees a `"What changed"` summary and `"Source changed"` alerts.
- **Copy & File Export**: One-click copy for Brief, Checklist, and polite numbered Questions, plus client-side downloads for `briefready-brief-YYYY-MM-DD.md` and `briefready-brief-YYYY-MM-DD.pdf`.
- **Reliability & Accessibility**: React `ErrorBoundary`, `try/catch`-guarded `localStorage` persistence, undo for deletions, in-page `"Start over"` confirmation, visible step indicator, light/dark theme, and icon + text status badges.

---

## Getting Started

### Prerequisites
- Node.js 20+ and npm 10+

### Clone, Install & Run
```bash
git clone https://github.com/Gokulan3124/briefready.git
cd briefready
npm install
npm run dev
```

### Run Tests & Production Build
```bash
npm test
npm run build
npm run preview
```

### Deploy on Vercel (with Optional `/api/extract`)
1. Push your fork/repo to GitHub (`git push origin main`).
2. Import the repository at https://vercel.com/new (Framework Preset: **Vite**, Build Command: `npm run build`, Output Directory: `dist` — pre-configured in `vercel.json`).
3. *(Optional)* In Vercel **Project Settings → Environment Variables**, add `AI_API_KEY` (and optionally `AI_MODEL`, default `gemini-2.5-flash`) so **Improve with AI** works via `/api/extract`. Leave `AI_API_KEY` unset if you only want deterministic rules-based extraction.

---

## Environment Variables (Optional AI Extraction)

Copy `.env.example` to `.env` (for Vercel dev / server environments — **never commit `.env`**):

| Variable | Required | Default | Description |
|---|---|---|---|
| `AI_API_KEY` | Optional | *(unset)* | API key for Gemini or OpenAI-compatible provider used by `/api/extract`. Without it, BriefReady runs 100% locally with deterministic rules and shows a friendly notice if AI is clicked. |
| `AI_MODEL` | Optional | `gemini-2.5-flash` | Model ID used by `/api/extract`. |
| `AI_API_URL` | Optional | *(auto)* | Custom OpenAI-compatible chat completions endpoint URL (if not using Gemini). |

---

## Architecture Diagram

```
+------------------------------------------------------------------------+
|                         Browser SPA (React 19)                         |
|                                                                        |
|  InputScreen ---> analyzeRequest(text)                                 |
|                     |                                                  |
|                     +--> segmenter.ts (sentences/clauses w/ offsets)   |
|                     +--> extractor.ts (rules, negations, conflicts)    |
|                     +--> validator.ts (EVIDENCE LOCK: slice === quote) |
|                     +--> decisions.ts (11-point decision status)       |
|                     +--> briefBuilder.ts & questions.ts                |
|                                                                        |
|  ReviewScreen                                                          |
|   +-- Left: OriginalPanel (Request / Reply tabs, Edit & Re-analyse)    |
|   +-- Right: Review | Changes (Replies & AI) | Brief | Checklist |     |
|              Questions | History (Version Snapshots)                   |
|   +-- Exports: Copy (Brief/Checklist/Questions) + .md & .pdf downloads |
+------------------------------------------------------------------------+
                                | (Opt-in with consent)
                                v
+------------------------------------------------------------------------+
|                 Vercel Serverless Function (/api/extract)              |
|  - 5,000 char validation, 10 req/min/IP rate limit, 15s timeout        |
|  - Zero request logging, <UNTRUSTED_CLIENT_TEXT> injection guard       |
|  - Returns JSON -> Client Evidence Lock discards non-verbatim quotes   |
+------------------------------------------------------------------------+
```

For full data-model and security details, see [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and [docs/TESTING.md](docs/TESTING.md).

---

## How the Evidence Lock Works

1. Every rule-extracted item, reply proposal, and AI suggestion must carry a verbatim `quote` and exact `(start, end)` character offsets into its source (`originalText` or a specific `reply.text`).
2. `validateEvidence()` checks `sourceText.slice(start, end) === quote` (and `secondaryQuote` for two-phrase contradictions).
3. Any rule item failing validation is downgraded to `Unclear` and flagged; any AI suggestion whose quote is not found verbatim via `indexOf` is **discarded** before reaching the UI.
4. Before generating `.md` or `.pdf` exports, `buildMarkdownPackage()` re-runs `validateAllEvidence()` and excludes unverified items.

---

## AI and Tools Disclosure

- **Coding Agent**: Built with the **Antigravity AI coding agent** (Gemini).
- **Opt-In Runtime AI Extraction**: `/api/extract` supports Google Gemini (`gemini-2.5-flash` default) or OpenAI-compatible models via `AI_API_KEY` / `AI_MODEL` / `AI_API_URL`, strictly behind user consent and the client-side Evidence Lock.
- **Libraries**:
  - `react` & `react-dom` (19.3.1)
  - `typescript` (5.9.3)
  - `vite` (7.3.8)
  - `tailwindcss` & `@tailwindcss/vite` (4.3.5)
  - `lucide-react` (0.511.0)
  - `jspdf` (client-side PDF generation)
  - `vitest` (3.2.7)

---

## Known Limitations

- **English-focused extraction rules**: Regex/dictionaries target English client requests (plus `₹`, `Rs`, `INR`, `USD`, `$`, `€`, `£` currency formats).
- **In-memory serverless rate limit**: `/api/extract` rate limiting is per serverless instance; multi-region traffic across cold starts does not share rate buckets without an external store.
- **Browser-local persistence**: Drafts, replies, and version history live in `localStorage` on the current browser with no cloud sync.
- **Single-span overlapping quote note**: In `"Build a modern website quickly."`, the confirmed `Website` quote (`"Build a modern website"`) spans `"modern"`, while `"modern"` is independently flagged as `Unclear` (with `OriginalPanel` prioritizing the `Unclear` highlight on the overlapping `"modern"` token).

---

## Roadmap

- Multi-language rule packs (Spanish, French, Hindi transliterated client chats)
- Custom workspace dictionary editor (add agency-specific deliverables/platforms)
- Side-by-side diff view between two version snapshots
- Optional team share links via encrypted URL fragments (zero backend)
