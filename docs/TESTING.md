# BriefReady Testing & QA Guide

## Running Automated Tests

```bash
npm test
```

Watch mode during development:
```bash
npm run test:watch
```

Production type-check + build check:
```bash
npm run build
```

## Automated Test Suite Summary

- **Total test files**: `4`
- **Total automated tests**: `45` (all passing via Vitest)

| File | Tests | Coverage |
|---|---|---|
| `src/engine/__tests__/engine.test.ts` | 20 | `segmentText` offsets, `"Build a modern website quickly."` acceptance test, Samples B/C/D, negations, contradictions, dates, vague terms, tampered-quote Evidence Lock rejection, empty & 5,000+ char inputs, `P1->P2->P3` ordering, zero-details non-project text |
| `src/engine/__tests__/round3.test.ts` | 19 | Client reply matching & approval, `SAMPLE_CLIENT_REPLY` resolve & conflict verification, conflict detection, reversible proposal/conflict decisions, multi-source Evidence Lock, immutable version snapshots, AI response validation (bare arrays, fenced JSON, prose-wrapped JSON, `suggestions`/`results`/`findings`, alternate quote/reason keys, empty list, blocked/empty candidates, hallucinated quote rejection, whitespace/curly-quote/case normalization mapped back to exact original offsets, span-based duplicate filtering, Coimbatore bakery recall, full pipeline diagnostic summary, safe server logs), mocked `/api/extract` (`responseSchema`, `thinkingBudget: 0`, `maxOutputTokens: 2048`, missing key `503`, prompt injection, API down `502`, 25s timeout `504`, automatic retry-once on timeout & bad format, length `400`, rate limit `429`), edit & re-analyse reconciliation, Markdown & PDF exports, corrupted/old `localStorage` drafts, emoji/Unicode safety |
| `src/components/__tests__/ReviewScreen.test.tsx` | 4 | Zero-details banner visibility, preserved Missing list, tablist accessibility attributes, AI 30-second loading banner & disabled button state |
| `src/components/__tests__/ErrorBoundary.test.tsx` | 2 | Normal child rendering and friendly error recovery UI |

---

## Manual Test Matrix

| Journey | Steps | Expected Result | Verified |
|---|---|---|---|
| Empty, whitespace, 1-word, emoji-only | Submit `""`, `"     "`, `"hello"`, `"🚀 ✨ 🔥"`, then clear back to `""` | Inline `role="alert"` validation; clearing input clears stale error; no native alerts | Pass (`375x812` & desktop) |
| Non-English & pasted HTML | Submit Tamil/Hindi/Arabic or `<script>alert(1)</script><b>Build a website</b>` | No XSS or crash; non-English shows `"No project details were found..."` notice; HTML escaped as text | Pass |
| Acceptance test (Sample A) | Load Sample A (`"Build a modern website quickly."`) -> `Analyse request` | Website Confirmed (`"Build a modern website"`), `"modern"` & `"quickly"` Unclear, missing decisions listed, `"To be confirmed"` brief, scope questions first | Pass |
| Sample B + `Try sample reply` + Conflicts | Load Sample B -> `Analyse request` -> `Add client reply` -> `Try sample reply` -> `Analyse reply` | No false `Logo` deliverable; `Contact` page captured; `local patients` confirmed; duplicate reply blocked; conflicts & proposals switch cleanly both ways (`Keep existing` ↔ `Use reply`, `Approve` ↔ `Reject`) | Pass |
| Edit & Re-analyse after replies | Approve reply -> `Edit request` -> change `"5-page"` to `"6-page"` -> `Re-analyse` | Approved reply items & user edits preserved with zero duplicates; `What changed` summary shown; pending proposals refreshed | Pass |
| Refresh persistence across tabs | Switch to `Brief`, reload browser | Restores directly onto `Brief` tab with edits, replies, and history intact | Pass |
| Opt-in AI extraction | Click `Improve with AI` -> review consent box -> allow (static preview vs mocked `/api/extract`) | Without server key/endpoint shows friendly HTTP 404/503 alert leaving rules intact; valid responses gate through Evidence Lock | Pass (mocked API + static preview) |
| Exports (Copy, `.md`, `.pdf`) | Click `Copy brief`, `Download brief (.md)`, `Download brief (.pdf)` | Clipboard shows `Copied`; Step 4 marks complete; `.md` and `.pdf` download as `briefready-brief-YYYY-MM-DD.*` with WinAnsi-safe `INR` / Unicode rendering | Pass |
| Keyboard & responsive layout | `Tab` skip link, `ArrowRight` on tablist, dark mode, `375x812`, `1366x768`, `1920x1080` | Skip link focuses `#main-content`; `ArrowRight` switches tabs; all standalone tap targets `>= 40px`; `0` horizontal overflow; `0` console errors | Pass |
| Start over reset | Click `Start over` -> `Yes, start over` -> reload | Clears input, replies, proposals, history, and AI suggestions cleanly | Pass |

---

## Bugs Found & Fixed

| Bug Found | How Found | Fix | Commit |
|---|---|---|---|
| Nested highlight `"modern"` stayed locked on outer `"Build a modern website"` | Hostile browser click check | Sort covering slices to prefer `unclear` / tightest inner span | `4cc6168` |
| `"No login needed"` captured `"No login"` | Hostile browser check on Sample D | Expand prefix negation to include trailing `needed` / `required` | `4cc6168` |
| Header & main container width mismatch on wide screens | Visual inspection at `1366px` / `1920px` | Unify `<Header>` and `<main>` on `mx-auto w-full max-w-6xl` | `9e1bb9b` |
| Re-analyse diff collapsed multiple features & skipped decision transitions | Round 3 unit test | Key extracted items by category + normalized title and diff `decisions` | `70f3616` |
| `jsPDF` Helvetica garbled `₹50,000` (`¹50,000`), emoji (`Ø=Þ€`), and Tamil/Hindi/Arabic | Node PDF stream audit | Sanitize WinAnsi symbols (`₹` -> `INR `) and use browser `<canvas>` rendering for non-WinAnsi scripts/emojis | `dc6e22d` |
| Reloading reset active Review tab; corrupted array entries in `localStorage` lacked element checks | Hostile browser reload & storage audit | Persist `activeTab` & `activeSourceId` and deep-sanitize every array in `loadDraft()` | `e1e64b2` |
| Proposals/conflicts were irreversible; duplicate replies & double-clicks weren't guarded; repeated label in title | Hostile browser QA pass | Added `recomputeStateFromResolutions()`, reversible switch/reject/re-approve buttons, duplicate reply check, and 0-match notice | `1429505` |
| Edit & Re-analyse wiped approved reply items and desynced Checklist/Questions | Hostile browser QA pass | Recompute merged state from re-analysed base + active proposals & valid AI suggestions | `ea07d57` |
| Sample B emitted false `Logo` deliverable, dropped `Contact` after Oxford comma, missed `local patients`, and duplicated `Booking` | Hostile browser inspection of Sample B | Skip `existing logo`, fix Oxford-comma separator, expand audience/colour patterns, deduplicate positive features, add `FAQ section` | `39d76de` |
| Tap targets `< 40px` on `375px` mobile; stale short-input error; unlabelled priority `<select>`; no tablist `Arrow` nav or skip link; low dark contrast | Hostile mobile & keyboard audit | Enforce `min-h-10` buttons, clear stale error on empty, add `aria-label` + skip link + `ArrowLeft`/`Right` nav, brighten dark text, complete Step 4 on export | `c02c3d9` |
| Sample dropdown slightly left of card border at `375px`; pending conflict quote stayed stale after Edit & Re-analyse | Post-fix mobile & re-analyse re-check | Constrain menu width to `calc(100vw-4.5rem)` and refresh `proposals` against re-analysed base text | `502f6f4` |
