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
- **Total automated tests**: `36` (all passing via Vitest)

| File | Tests | Coverage |
|---|---|---|
| `src/engine/__tests__/engine.test.ts` | 20 | `segmentText` offsets, `"Build a modern website quickly."` acceptance test, Samples B/C/D, negations, contradictions, dates, vague terms, tampered-quote Evidence Lock rejection, empty & 5,000+ char inputs, `P1->P2->P3` ordering, zero-details non-project text |
| `src/engine/__tests__/round3.test.ts` | 12 | Client reply matching & approval, `SAMPLE_CLIENT_REPLY` resolve & conflict verification, conflict detection (deadline/budget/pages/platform/feature negation), multi-source Evidence Lock, immutable version snapshots, AI response validation & hallucination rejection, mocked `/api/extract` (valid, missing key `503`, prompt injection, API down `502`, timeout `504`, length `400`, rate limit `429`), edit & re-analyse reconciliation (`Source changed`), Markdown & PDF exports (unverified quote stripping), storage corruption, emoji/Unicode safety |
| `src/components/__tests__/ReviewScreen.test.tsx` | 2 | Zero-details banner visibility and preserved Missing list |
| `src/components/__tests__/ErrorBoundary.test.tsx` | 2 | Normal child rendering and friendly error recovery UI |

---

## Manual Test Matrix

| Journey | Steps | Expected Result | Verified |
|---|---|---|---|
| Empty & short validation | Click `Analyse request` with empty input or `"hi"` | Inline `role="alert"` message, focus moves to textarea, no native alert | Pass |
| Acceptance test (Sample A) | Load Sample A (`"Build a modern website quickly."`) -> `Analyse request` | Website Confirmed (`"Build a modern website"`), `"modern"` & `"quickly"` Unclear, missing decisions listed, unresolved Brief sections say `"To be confirmed"`, scope questions first | Pass |
| Negation & contradiction (Sample D) | Load Sample D -> `Analyse request` | `Not required: Login`, `Not required: Payments`, and contradiction `"one page"` vs `"blog and shop pages"` quoting both | Pass |
| Non-project text notice | Paste `"Hello! Hope your week is going well."` -> `Analyse request` | Notice `"No project details were found..."` shown at top; 11 Missing items preserved below | Pass |
| Client reply loop & conflicts | Add `Reply 1` with budget/deadline or conflicting platform -> review in `Changes` tab | Proposals queued; nothing changes until Approve / Keep existing / Use client reply; Brief, Checklist (`Resolved by reply`), Questions (`Answered`), and History update cleanly | Verified in Vitest + UI build |
| Edit & Re-analyse | Edit Brief section -> click `Edit request` -> change text -> `Re-analyse` | User edit preserved, `Source changed` + `Use new extracted text` offered when underlying text changed, `What changed` summary displayed | Verified in Vitest + UI build |
| Opt-in AI extraction | Click `Improve with AI` -> review consent box -> allow (with/without `/api/extract` key) | Without key/offline shows friendly error leaving rules results untouched; valid responses gate through Evidence Lock | Verified with mocked `/api/extract` |
| Exports (Copy, `.md`, `.pdf`) | Click `Copy brief`, `Download brief (.md)`, `Download brief (.pdf)` | Clipboard shows `Copied`; `.md` and `.pdf` files generated client-side as `briefready-brief-YYYY-MM-DD.*` | Verified in Vitest + build |
| Responsive layout | Inspect at `1366x768`, `1920x1080`, and `375x812` mobile | `header > div` and `main` aligned (`1152px` centred), `0` horizontal overflow, stacked layout on mobile | Pass |

---

## Bugs Found & Fixed During Development

1. **Nested highlight click retention (`OriginalPanel.tsx`)**: When clicking `"modern"` inside `"Build a modern website"` while `Website` was selected, selection stayed on `Website`. Fixed by sorting covering spans to prefer `unclear` / tightest inner span on click.
2. **Negation trailing word (`extractor.ts`)**: `"No login needed"` captured `"No login"` instead of `"No login needed"`. Fixed prefix negation expansion to include trailing `needed` / `required`.
3. **Header vs Main container mismatch (`Header.tsx`, `InputScreen.tsx`, `ReviewScreen.tsx`)**: Input used `max-w-4xl` while Header used `max-w-7xl`, causing asymmetric margins on wide screens. Unified both `<Header>` and `<main>` on `mx-auto w-full max-w-6xl`.
4. **Reconciliation diff collapsing multiple features (`reconcile.ts`)**: `itemSignature` grouped items by `decisionKey`, collapsing multiple newly added features (`booking` and `analytics`) into a single diff entry and missing decision-level status transitions (`unclear -> confirmed`). Fixed signature to use category + normalized title for extracted items and added explicit `decisions` status diffing.
