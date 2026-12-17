# BriefReady Architecture

## 1. Engine Pipeline (`src/engine/`)

All extraction, validation, decision tracking, reply matching, and reconciliation logic runs as pure, deterministic TypeScript functions with zero React or DOM dependencies.

```
Raw Client Request (<= 5,000 chars)
  |
  v
[1] segmenter.ts          -> Sentences & clauses with exact (start, end) offsets
  |
  v
[2] extractor.ts          -> Deliverables, features, clause-scoped negations,
  |                          constraints (tech/budget/pages), dates, responsibilities,
  |                          vague wording, and two-quote contradictions
  v
[3] validator.ts          -> EVIDENCE LOCK Pass 1:
  |                          verifies sourceText.slice(start, end) === quote
  v
[4] decisions.ts          -> Evaluates 11 core decisions (Confirmed / Unclear / Missing)
  |
  v
[5] validator.ts          -> EVIDENCE LOCK Pass 2:
  |                          strips quotes on Missing items, validates combined items
  v
[6] briefBuilder.ts       -> Builds Brief (Confirmed only, else "To be confirmed")
    & questions.ts           Builds Checklist + Prioritised Questions (P1 -> P2 -> P3)
```

### Multi-Source Client Reply Pipeline (`src/engine/replies.ts`)
1. Client pastes a reply (`Reply 1`, `Reply 2`, ...) up to 5,000 characters.
2. `analyseClientReply()` runs `analyzeRequest(reply.text)` and evaluates direct decision evidence.
3. Every confirmed candidate quote is validated against `sourcesMap[reply.id]` (Evidence Lock).
4. Matches are classified into **Proposed Changes**:
   - **Conflict** (`kind: 'conflict'`): Reply contradicts an already-`Confirmed` item (different deadline, budget, page count, platform/tech, or excluded vs requested feature/deliverable). Quotes **both** phrases and lets the user choose `Keep existing` or `Use client reply`.
   - **Resolve** (`kind: 'resolve'`): Clarifies an `Unclear` item or answers a `Missing` decision (by `decisionKey`).
   - **Confirm** (`kind: 'confirm'`): Adds a newly confirmed item from the reply.
5. Nothing in the Brief, Checklist, or Questions changes until the user clicks **Approve** (or **Approve all** / conflict resolution).
6. Upon approval, `applyProposalResolution()` regenerates the Brief while preserving any user-edited (`source: 'user'`) sections, ticks resolved decision checklist items (`Resolved by reply`), marks answered questions (`Answered`), and appends an immutable `VersionEntry` snapshot.

### Edit & Re-analyse Reconciliation (`src/engine/reconcile.ts`)
- `reconcileReanalysis()` re-runs `analyzeRequest(newText)` while preserving:
  - User-edited Brief sections (`source: 'user'`) — if the underlying extracted content changed, sets `sourceChanged: true` and stores `previousExtractedContent` so the user can choose `"Use new extracted text"`.
  - User-added/edited Checklist items and checked ticks (matched by `id`, `decisionKey`, or normalised text).
  - User-added/edited Questions and custom priorities.
- Computes `ReanalysisDiff` (`added`, `removed`, `statusChanged`) across items and decisions.

---

## 2. Data Model (`src/engine/types.ts`)

- **`Item`**: `{ id, category, status, title, quote?, start?, end?, secondaryQuote?, secondaryStart?, secondaryEnd?, reason, source: 'request' | 'user' | 'reply' | 'ai', sourceId?, secondarySourceId?, evidenceFlag?, decisionKey?, isExclusion?, priority? }`
- **`DecisionItem`**: `{ key, label, status, reason, quote?, start?, end?, source?, sourceId?, priority }`
- **`ClientReply`**: `{ id, label, text, createdAt }`
- **`ProposedChange`**: `{ id, replyId, kind: 'resolve' | 'confirm' | 'conflict', targetItemId?, decisionKey?, category, title, oldStatus, newStatus, quote, start, end, existingQuote?, existingStart?, existingEnd?, existingSourceId?, reason, extractedItem, resolution }`
- **`AiSuggestion`**: `{ id, category, title, status, quote, start, end, reason, sourceId, decisionKey?, resolution: 'pending' | 'accepted' | 'dismissed' }`
- **`VersionEntry`**: `{ id, timestamp, eventType, summary, replyId?, snapshot: { stats, items, decisions, brief, checklist, questions } }`
- **`BriefSection`**: `{ key, label, content, source: 'request' | 'user', hasConfirmedData, sourceChanged?, previousExtractedContent? }`
- **`ChecklistItem`**: `{ id, text, checked, kind, status, source, quote?, decisionKey?, resolvedByReply?, replyQuote? }`
- **`QuestionItem`**: `{ id, priority, topic, question, reason, source, relatedItemId?, decisionKey?, quote?, answered?, answerQuote?, answerReplyId? }`

---

## 3. Serverless Function & Security Decisions (`api/extract.ts`)

- **Opt-in only**: The client only calls `POST /api/extract` after the user clicks **Improve with AI** and grants explicit one-time consent (`localStorage` key `briefready_ai_consent_v1`).
- **Environment variables**: `AI_API_KEY` (required on server; never exposed to client or committed), `AI_MODEL` (defaults to `gemini-2.5-flash`), optional `AI_API_URL` for OpenAI-compatible providers.
- **Input validation**: Rejects non-`POST` (`405`), missing/empty text (`400`), or text exceeding 5,000 characters (`400`).
- **Rate limiting**: Simple per-IP sliding window (`10` requests per `60s`, returning `429`).
- **Timeout, Schema & Speed**: `25,000 ms` `AbortController` upstream timeout (`maxDuration: 30` in `vercel.json`), Gemini `responseSchema` + `responseMimeType: 'application/json'`, lowest thinking budget (`thinkingBudget: 0` for `gemini-2.5-flash`, `thinkingLevel: 'minimal'` for `gemini-3*`), and `maxOutputTokens: 2048`. Server and client parse fenced/prose-wrapped/bare-array JSON and alternate keys (`items`, `suggestions`, `results`, `findings`), handle blocked/empty candidates (`422`), and log only safe metadata (model, length, finish/block reasons, keys, raw/parsed counts—never request text, quotes, or secrets). Client `fetchAiExtractionWithRetry()` retries once automatically on `504` timeout or `AI_BAD_FORMAT`, runs whitespace/curly-quote/case-tolerant Evidence Lock mapped back to exact original offsets, deduplicates only by same category + same/overlapping quote span, and displays pipeline diagnostic counts.
- **Zero text logging**: Neither request bodies nor client texts are logged on the server.
- **Prompt-injection defence & recall**: Wraps client text inside `<UNTRUSTED_CLIENT_TEXT>...</UNTRUSTED_CLIENT_TEXT>` and passes rule-found items (`title` and `quote` only) inside `<ALREADY_FOUND_BY_RULES>...</ALREADY_FOUND_BY_RULES>` alongside two worked examples so the model skips duplicates and actively extracts missed deliverables, features, constraints, dates, and responsibilities.
- **Client-side Evidence Lock gate**: Even after server JSON validation, `processAiResponse()` checks `sourceText.indexOf(quote)` for every AI item; hallucinated/non-verbatim quotes are discarded and reported (`"N AI suggestions rejected: not found in the text"`). Accepted items become `Confirmed` with `source: 'ai'` only after explicit user acceptance.
