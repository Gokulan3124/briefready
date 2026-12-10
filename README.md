# BriefReady

> **"Nothing is confirmed unless the client actually said it."**

BriefReady is a zero-backend, deterministic single-page web application that turns raw, messy client requests (emails, WhatsApp chats, Slack threads) into an evidence-locked project brief, an interactive deliverables & decision checklist, and prioritised follow-up questions.

## What It Does

1. **Paste & Analyse**: Paste up to 5,000 characters of a client message (or pick one of 4 built-in samples).
2. **Evidence-Locked Review**:
   - **Left panel**: The original request, always visible, with interactive highlighted spans.
   - **Right panel**: Extracted review cards grouped into *Deliverables*, *Features*, *Constraints*, *Dates*, *Responsibilities*, *Vague wording*, and *Open decisions*, each labelled with both an icon and status text (**Confirmed**, **Unclear**, or **Missing**).
   - Clicking a card highlights and scrolls to its exact quote in the original message; clicking any highlight selects its card.
3. **Structured Outputs**:
   - **Brief**: 7 editable sections filled *only* from Confirmed items. Unresolved fields default to `"To be confirmed"`. User edits are labelled **Added by you** and are never presented as client-confirmed.
   - **Checklist**: Confirmed deliverables plus open decisions to settle (tick, edit, add, delete).
   - **Questions**: Prioritised client questions (`P1` scope -> `P2` timeline/budget/content -> `P3` design/tech/revisions), with the top 5 marked **Send first**, plus inline editing, reordering, and deletion.
4. **One-Click Copy & Local Persistence**: Copy the brief, checklist, or polite numbered client message. Drafts and edits persist in `localStorage` (`try/catch` guarded), with an in-page **Start over** confirmation.

## How to Run

### Prerequisites
- Node.js 20+ and npm 10+

### Local Development
```bash
npm install
npm run dev
```

### Run Tests
```bash
npm test
```

### Production Build
```bash
npm run build
npm run preview
```

## Architecture Diagram

```
+-------------------------------------------------------------------+
|                        Browser SPA (React)                        |
|                                                                   |
|  +---------------+        +------------------------------------+  |
|  |  InputScreen  | -----> |  src/engine/analyzeRequest(text)   |  |
|  | (5,000 chars) |        +------------------------------------+  |
|  +---------------+          |                                     |
|                             v                                     |
|  +-------------------------------------------------------------+  |
|  | 1. segmenter.ts    -> Sentences & clauses w/ exact offsets  |  |
|  | 2. extractor.ts    -> Deliverables, features, negations,    |  |
|  |                       constraints, dates, vague terms,      |  |
|  |                       responsibilities & contradictions     |  |
|  | 3. validator.ts    -> EVIDENCE LOCK:                        |  |
|  |                       request.slice(start, end) === quote   |  |
|  | 4. decisions.ts    -> 11-point decision status evaluation   |  |
|  | 5. questions.ts    -> Deterministic P1 -> P2 -> P3 queue    |  |
|  | 6. briefBuilder.ts -> Brief & Checklist ("To be confirmed") |  |
|  +-------------------------------------------------------------+  |
|                             |                                     |
|                             v                                     |
|  +-------------------------------------------------------------+  |
|  | ReviewScreen (Split Layout + LocalStorage Persistence)      |  |
|  |  Left: OriginalPanel       Right: Review | Brief | Check | Q|  |
|  +-------------------------------------------------------------+  |
+-------------------------------------------------------------------+
```

## How the Evidence Lock Works

Every extracted `Confirmed` or `Unclear` item must carry `quote`, `start`, and `end` character offsets pointing directly into the unmodified original request string (`Item` model: `{ id, category, status, title, quote?, start?, end?, reason, source }`).

Before any item reaches the UI or the Brief builder, `validateEvidence()` in `src/engine/validator.ts` verifies:
1. `start` and `end` are valid integers within `[0, originalText.length]` with `start < end`.
2. `originalText.slice(start, end) === quote` (including `secondaryQuote` for two-quote contradictions).
3. `Missing` items carry no quote or offsets.

If any check fails (for example, a tampered quote or mismatched offset), the item is automatically **downgraded to `Unclear`** and flagged with an evidence-lock warning — it can **never** be shown as `Confirmed`.

## Design Decisions

- **Pure, Deterministic Engine (`src/engine/`)**: Zero DOM or React dependencies, zero network calls, zero LLM calls. The same input always produces the exact same output and is fast to unit test in Vitest.
- **Extendable Dictionaries (`src/engine/dictionaries.ts`)**: Deliverables, features, tech stacks, and vague terms live in declarative arrays so new domains can be added without rewriting extraction logic.
- **Clause-Scoped Negation**: Sentences are split into clauses before checking negation prefixes/suffixes (`"no login needed"`, `"don't need payments"`), preventing a negation in one clause from accidentally cancelling a positive feature in the next clause.
- **No Colour-Only Statuses**: Every status badge pairs an icon with explicit text (`Confirmed`, `Unclear`, `Missing`, `Added by you`).

## Known Limitations

- **English-language rules**: Dictionaries and regex patterns target English client requests (plus Indian Rupee `₹` / `Rs` / `INR`, USD `$`, EUR `€`, GBP `£` currency formats).
- **Rule-based nuance**: Idiomatic phrasing, sarcasm, or domain-specific deliverables outside `src/engine/dictionaries.ts` may fall back to Missing/Open decisions rather than being auto-extracted.
- **Browser-local drafts**: Drafts are stored in `localStorage` on the current device/browser only, with no server sync.

## AI and Tools Disclosure

- **Coding Agent**: This project was built with the **Antigravity AI coding agent** (Gemini).
- **Libraries & Tooling**:
  - React 19 & React DOM
  - TypeScript 5
  - Vite 7
  - Tailwind CSS 4 (`@tailwindcss/vite`)
  - Lucide React (icons)
  - Vitest 3 (unit testing)
