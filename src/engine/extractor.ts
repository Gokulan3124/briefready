import {
  BUDGET_PATTERN,
  DELIVERABLE_DICTIONARY,
  EXPLICIT_DATE_PATTERN,
  EXPLICIT_DURATION_PATTERN,
  FEATURE_DICTIONARY,
  RELATIVE_DATE_PATTERN,
  TECH_PLATFORM_DICTIONARY,
  URGENCY_DATE_PATTERN,
  VAGUE_BUDGET_PATTERN,
  VAGUE_TERMS_DICTIONARY,
} from './dictionaries';
import type { DecisionKey, Item, TextSegment } from './types';

const NEGATION_PREFIX_RE =
  /(?:^|\b)(?:no|not|never|without|exclude|excluding|skip|don'?t\s+need|do\s+not\s+need|doesn'?t\s+need|does\s+not\s+need|don'?t\s+want|do\s+not\s+want|won'?t\s+need|no\s+need\s+for)\s+(?:any\s+|a\s+|an\s+|the\s+)?$/i;

const NEGATION_SUFFIX_RE =
  /^\s*(?:is\s+|are\s+)?(?:not\s+needed|not\s+required|isn'?t\s+needed|aren'?t\s+needed|won'?t\s+be\s+needed|is\s+not\s+required)\b/i;

const ACTION_PREFIX_RE =
  /(?:^|\b)(?:build|create|develop|design|make|need|want|looking\s+for|require|launch|redesign|set\s+up)\s+(?:a|an|the|our|my|new)?\s*(?:[a-z-]+\s+){0,2}?$/i;

interface SpanMatch {
  start: number;
  end: number;
  quote: string;
}

function overlaps(aStart: number, aEnd: number, bStart: number, bEnd: number): boolean {
  return aStart < bEnd && bStart < aEnd;
}

function checkClauseNegation(
  original: string,
  clauseStart: number,
  clauseEnd: number,
  matchStart: number,
  matchEnd: number,
): { negated: boolean; start: number; end: number } {
  const before = original.slice(clauseStart, matchStart);
  const prefixMatch = NEGATION_PREFIX_RE.exec(before);
  const after = original.slice(matchEnd, clauseEnd);
  const suffixMatch = NEGATION_SUFFIX_RE.exec(after);

  if (!prefixMatch && !suffixMatch) {
    return { negated: false, start: matchStart, end: matchEnd };
  }

  let newStart = matchStart;
  let newEnd = matchEnd;

  if (prefixMatch) {
    const matchedStr = prefixMatch[0];
    const leadingSpace = matchedStr.length - matchedStr.trimStart().length;
    newStart = clauseStart + prefixMatch.index + leadingSpace;
    const trailingWord = /^\s*(?:needed|required)\b/i.exec(after);
    if (trailingWord) {
      newEnd = matchEnd + trailingWord[0].length;
    }
  }
  if (suffixMatch) {
    newEnd = matchEnd + suffixMatch[0].length;
  }

  return { negated: true, start: newStart, end: newEnd };
}

function expandActionPrefix(original: string, clauseStart: number, matchStart: number): number {
  const before = original.slice(clauseStart, matchStart);
  const actionMatch = ACTION_PREFIX_RE.exec(before);
  if (!actionMatch) return matchStart;
  const raw = actionMatch[0];
  const trimLead = raw.length - raw.trimStart().length;
  return clauseStart + actionMatch.index + trimLead;
}

function collectMatches(pattern: RegExp, text: string, baseOffset: number): SpanMatch[] {
  const flags = pattern.flags.includes('g') ? pattern.flags : `${pattern.flags}g`;
  const re = new RegExp(pattern.source, flags);
  const matches: SpanMatch[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    if (m[0].length === 0) {
      re.lastIndex++;
      continue;
    }
    const start = baseOffset + m.index;
    const end = start + m[0].length;
    matches.push({ start, end, quote: m[0] });
  }
  return matches;
}

export function extractItems(original: string, segments: TextSegment[]): Item[] {
  const items: Item[] = [];
  let counter = 0;
  const nextId = (prefix: string) => `${prefix}-${++counter}`;

  const deliverableSpans: Array<{ start: number; end: number; key: string }> = [];
  const featureRecords: Array<{ key: string; label: string; isExclusion: boolean; quote: string; start: number; end: number }> = [];
  const seenPositiveFeatureKeys = new Set<string>();
  const dateSpans: Array<{ start: number; end: number }> = [];

  // 1. Deliverables & Features (clause-scoped for accurate negation)
  for (const seg of segments) {
    for (const clause of seg.clauses) {
      // Deliverables
      for (const entry of DELIVERABLE_DICTIONARY) {
        const matches = collectMatches(entry.pattern, clause.text, clause.start);
        for (const m of matches) {
          // Skip generic "site" or "shop" if covered by a more specific deliverable span
          if (deliverableSpans.some((s) => overlaps(s.start, s.end, m.start, m.end))) {
            continue;
          }

          // Skip "our existing logo" / "already have a logo" so existing client assets aren't treated as a new deliverable
          if (entry.key === 'logo') {
            const preLogo = original.slice(Math.max(clause.start, m.start - 28), m.start);
            if (/\b(?:existing|already\s+have|have\s+(?:our|a|the)|our\s+own|use\s+our)\s+(?:our\s+)?$/i.test(preLogo)) {
              continue;
            }
          }

          const neg = checkClauseNegation(original, clause.start, clause.end, m.start, m.end);
          if (neg.negated) {
            const quote = original.slice(neg.start, neg.end);
            deliverableSpans.push({ start: neg.start, end: neg.end, key: entry.key });
            items.push({
              id: nextId('deliv'),
              category: 'deliverables',
              status: 'confirmed',
              title: `Not required: ${entry.label}`,
              quote,
              start: neg.start,
              end: neg.end,
              reason: `Client explicitly excluded ${entry.label.toLowerCase()}.`,
              source: 'request',
              decisionKey: entry.decisionKey,
              isExclusion: true,
            });
          } else {
            const expandedStart = expandActionPrefix(original, clause.start, m.start);
            const quote = original.slice(expandedStart, m.end);
            deliverableSpans.push({ start: m.start, end: m.end, key: entry.key });
            items.push({
              id: nextId('deliv'),
              category: 'deliverables',
              status: 'confirmed',
              title: entry.label,
              quote,
              start: expandedStart,
              end: m.end,
              reason: `${entry.label} explicitly requested as a deliverable.`,
              source: 'request',
              decisionKey: entry.decisionKey,
            });
          }
        }
      }

      // Features
      const clauseFeatureSpans: Array<{ start: number; end: number }> = [];
      for (const entry of FEATURE_DICTIONARY) {
        const matches = collectMatches(entry.pattern, clause.text, clause.start);
        for (const m of matches) {
          if (clauseFeatureSpans.some((s) => overlaps(s.start, s.end, m.start, m.end))) {
            continue;
          }
          clauseFeatureSpans.push({ start: m.start, end: m.end });

          const neg = checkClauseNegation(original, clause.start, clause.end, m.start, m.end);
          const quote = original.slice(neg.start, neg.end);

          featureRecords.push({
            key: entry.key,
            label: entry.label,
            isExclusion: neg.negated,
            quote,
            start: neg.start,
            end: neg.end,
          });

          if (!neg.negated && seenPositiveFeatureKeys.has(entry.key)) {
            continue;
          }
          if (!neg.negated) {
            seenPositiveFeatureKeys.add(entry.key);
          }

          items.push({
            id: nextId('feat'),
            category: 'features',
            status: 'confirmed',
            title: neg.negated ? `Not required: ${entry.label}` : entry.label,
            quote,
            start: neg.start,
            end: neg.end,
            reason: neg.negated
              ? `Confirmed exclusion: client explicitly stated "${quote}".`
              : `Explicitly requested feature ("${quote}").`,
            source: 'request',
            decisionKey: entry.decisionKey,
            isExclusion: neg.negated,
          });
        }
      }

      // Tech / Platform constraints
      for (const entry of TECH_PLATFORM_DICTIONARY) {
        const matches = collectMatches(entry.pattern, clause.text, clause.start);
        for (const m of matches) {
          const neg = checkClauseNegation(original, clause.start, clause.end, m.start, m.end);
          const quote = original.slice(neg.start, neg.end);
          items.push({
            id: nextId('const'),
            category: 'constraints',
            status: 'confirmed',
            title: neg.negated ? `Not required: ${entry.label}` : `Platform / Tech: ${entry.label}`,
            quote,
            start: neg.start,
            end: neg.end,
            reason: neg.negated
              ? `Client excluded ${entry.label}.`
              : `Client named ${entry.label} explicitly.`,
            source: 'request',
            decisionKey: entry.decisionKey,
            isExclusion: neg.negated,
          });
        }
      }

      // Budgets (explicit vs vague)
      const budgetMatches = collectMatches(BUDGET_PATTERN, clause.text, clause.start);
      for (const m of budgetMatches) {
        items.push({
          id: nextId('const'),
          category: 'constraints',
          status: 'confirmed',
          title: `Budget: ${m.quote}`,
          quote: m.quote,
          start: m.start,
          end: m.end,
          reason: `Explicit budget figure stated ("${m.quote}").`,
          source: 'request',
          decisionKey: 'budget',
        });
      }

      const vagueBudgetMatches = collectMatches(VAGUE_BUDGET_PATTERN, clause.text, clause.start);
      for (const m of vagueBudgetMatches) {
        items.push({
          id: nextId('const'),
          category: 'constraints',
          status: 'unclear',
          title: `Unclear budget: "${m.quote}"`,
          quote: m.quote,
          start: m.start,
          end: m.end,
          reason: 'Mentions budget sentiment without a concrete figure or range.',
          source: 'request',
          decisionKey: 'budget',
          priority: 'P2',
        });
      }

      // Dates: explicit dates -> explicit durations -> relative -> urgency
      const explicitDates = collectMatches(EXPLICIT_DATE_PATTERN, clause.text, clause.start);
      for (const m of explicitDates) {
        dateSpans.push({ start: m.start, end: m.end });
        items.push({
          id: nextId('date'),
          category: 'dates',
          status: 'confirmed',
          title: `Target date: ${m.quote}`,
          quote: m.quote,
          start: m.start,
          end: m.end,
          reason: 'Explicit calendar date provided.',
          source: 'request',
          decisionKey: 'deadline',
        });
      }

      const explicitDurations = collectMatches(EXPLICIT_DURATION_PATTERN, clause.text, clause.start);
      for (const m of explicitDurations) {
        if (dateSpans.some((s) => overlaps(s.start, s.end, m.start, m.end))) continue;
        dateSpans.push({ start: m.start, end: m.end });
        items.push({
          id: nextId('date'),
          category: 'dates',
          status: 'confirmed',
          title: `Duration: ${m.quote}`,
          quote: m.quote,
          start: m.start,
          end: m.end,
          reason: 'Explicit timeframe duration specified.',
          source: 'request',
          decisionKey: 'deadline',
        });
      }

      const relativeDates = collectMatches(RELATIVE_DATE_PATTERN, clause.text, clause.start);
      for (const m of relativeDates) {
        if (dateSpans.some((s) => overlaps(s.start, s.end, m.start, m.end))) continue;
        dateSpans.push({ start: m.start, end: m.end });
        items.push({
          id: nextId('date'),
          category: 'dates',
          status: 'unclear',
          title: `Ambiguous date: "${m.quote}"`,
          quote: m.quote,
          start: m.start,
          end: m.end,
          reason: `Relative date ("${m.quote}") lacks an exact calendar date.`,
          source: 'request',
          decisionKey: 'deadline',
          priority: 'P2',
        });
      }

      const urgencyDates = collectMatches(URGENCY_DATE_PATTERN, clause.text, clause.start);
      for (const m of urgencyDates) {
        if (dateSpans.some((s) => overlaps(s.start, s.end, m.start, m.end))) continue;
        dateSpans.push({ start: m.start, end: m.end });
        items.push({
          id: nextId('date'),
          category: 'dates',
          status: 'unclear',
          title: `Vague deadline: "${m.quote}"`,
          quote: m.quote,
          start: m.start,
          end: m.end,
          reason: `Urgency term ("${m.quote}") does not specify a concrete deadline or duration.`,
          source: 'request',
          decisionKey: 'deadline',
          priority: 'P2',
        });
      }

      // Responsibilities: client content vs provider hosting/work
      const clientProvidesPatterns = [
        /\b(?:i|we|client|our\s+team)\s+(?:will|'ll|can|shall)\s+(?:provide|send|share|supply|upload|give|prepare)\s+(?:all\s+|the\s+|our\s+)?(?:content|copy|text|images?|photos?|pictures?|videos?|assets?|branding|logo|materials?)(?:\s+(?:and|&)\s+(?:content|copy|text|images?|photos?|pictures?|videos?|assets?|branding|logo|materials?))?\b/gi,
        /\b(?:content|copy|text|images?|photos?|assets?|logo|materials?)\s+(?:will\s+be|are\s+being)\s+(?:provided|sent|shared|supplied)\s+by\s+(?:us|me|the\s+client|our\s+team)\b/gi,
        /\b(?:i|we)\s+(?:already\s+)?have\s+(?:all\s+|the\s+|our\s+)?(?:content|copy|text|images?|photos?|logo|branding)\s+ready\b/gi,
      ];
      const respSpans: Array<{ start: number; end: number }> = [];
      for (const pat of clientProvidesPatterns) {
        for (const m of collectMatches(pat, clause.text, clause.start)) {
          if (respSpans.some((s) => overlaps(s.start, s.end, m.start, m.end))) continue;
          respSpans.push({ start: m.start, end: m.end });
          items.push({
            id: nextId('resp'),
            category: 'responsibilities',
            status: 'confirmed',
            title: 'Client provides content / assets',
            quote: m.quote,
            start: m.start,
            end: m.end,
            reason: 'Client confirmed they will supply content or media assets.',
            source: 'request',
            decisionKey: 'content_provider',
          });
        }
      }

      const providerPatterns: Array<{ pattern: RegExp; title: string; decisionKey: DecisionKey; reason: string }> = [
        {
          pattern: /\b(?:(?:you|agency|team|developer)\s+(?:will\s+|should\s+|can\s+|please\s+)?|(?:please|need\s+you\s+to)\s+)(?:handle|manage|set\s+up|take\s+care\s+of|deploy|configure)\s+(?:the\s+)?(?:hosting|domain|deployment|server|hosting\s+and\s+domain|domain\s+and\s+hosting)\b/gi,
          title: 'Provider handles hosting / domain',
          decisionKey: 'technology_hosting',
          reason: 'Client asked provider to manage hosting, domain, or deployment.',
        },
        {
          pattern: /\b(?:(?:you|agency|team|developer)\s+(?:will\s+|should\s+|can\s+|please\s+)?|(?:please|need\s+you\s+to)\s+)(?:write|create|handle|provide)\s+(?:all\s+|the\s+)?(?:content|copy|text|photos?|images?)\b/gi,
          title: 'Provider handles content creation',
          decisionKey: 'content_provider',
          reason: 'Client asked provider to write or supply content.',
        },
      ];
      for (const p of providerPatterns) {
        for (const m of collectMatches(p.pattern, clause.text, clause.start)) {
          if (respSpans.some((s) => overlaps(s.start, s.end, m.start, m.end))) continue;
          respSpans.push({ start: m.start, end: m.end });
          items.push({
            id: nextId('resp'),
            category: 'responsibilities',
            status: 'confirmed',
            title: p.title,
            quote: m.quote,
            start: m.start,
            end: m.end,
            reason: p.reason,
            source: 'request',
            decisionKey: p.decisionKey,
          });
        }
      }

      // Vague wording
      const vagueSpans: Array<{ start: number; end: number }> = [];
      for (const entry of VAGUE_TERMS_DICTIONARY) {
        const matches = collectMatches(entry.pattern, clause.text, clause.start);
        for (const m of matches) {
          if (vagueSpans.some((s) => overlaps(s.start, s.end, m.start, m.end))) continue;
          if (dateSpans.some((s) => overlaps(s.start, s.end, m.start, m.end))) continue;
          vagueSpans.push({ start: m.start, end: m.end });
          items.push({
            id: nextId('vague'),
            category: 'vague',
            status: 'unclear',
            title: `Vague wording: "${m.quote}"`,
            quote: m.quote,
            start: m.start,
            end: m.end,
            reason: entry.reason,
            source: 'request',
            decisionKey: entry.decisionKey,
            priority: entry.priority,
          });
        }
      }
    }

    // 2. Sentence-level page counts & named page lists (preserves Oxford-comma lists)
    const pageCountRe = /\b(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s*[-\s]?\s*pages?\b|\bsingle[\s-]page\b/gi;
    const namedPagesRe =
      /\b(?:(?:home|about(?:\s+us)?|services?|products?|pricing|contact(?:\s+us)?|blog|shop|store|faq|testimonials?|gallery|team|portfolio|careers?)(?:(?:\s*,\s*and\s+|\s*,\s*|\s+and\s+|\s*&\s*|\s*\/\s*)(?:home|about(?:\s+us)?|services?|products?|pricing|contact(?:\s+us)?|blog|shop|store|faq|testimonials?|gallery|team|portfolio|careers?))+)(?:\s+pages?)?\b/gi;
    const singleSectionRe =
      /\b(?:FAQ|pricing|blog|testimonials?|gallery|team|contact)\s+sections?\b/gi;

    const sentencePageSpans: Array<{ start: number; end: number }> = [];
    for (const m of collectMatches(namedPagesRe, seg.text, seg.start)) {
      sentencePageSpans.push({ start: m.start, end: m.end });
      items.push({
        id: nextId('const'),
        category: 'constraints',
        status: 'confirmed',
        title: `Pages specified: ${m.quote}`,
        quote: m.quote,
        start: m.start,
        end: m.end,
        reason: 'Explicit list of pages named in the request.',
        source: 'request',
        decisionKey: 'pages_scope',
      });
    }

    for (const m of collectMatches(pageCountRe, seg.text, seg.start)) {
      if (sentencePageSpans.some((s) => overlaps(s.start, s.end, m.start, m.end))) continue;
      sentencePageSpans.push({ start: m.start, end: m.end });
      items.push({
        id: nextId('const'),
        category: 'constraints',
        status: 'confirmed',
        title: `Page count: ${m.quote}`,
        quote: m.quote,
        start: m.start,
        end: m.end,
        reason: 'Explicit page count constraint stated.',
        source: 'request',
        decisionKey: 'pages_scope',
      });
    }

    for (const m of collectMatches(singleSectionRe, seg.text, seg.start)) {
      if (sentencePageSpans.some((s) => overlaps(s.start, s.end, m.start, m.end))) continue;
      sentencePageSpans.push({ start: m.start, end: m.end });
      items.push({
        id: nextId('const'),
        category: 'constraints',
        status: 'confirmed',
        title: `Section specified: ${m.quote}`,
        quote: m.quote,
        start: m.start,
        end: m.end,
        reason: 'Specific page section explicitly named in the request.',
        source: 'request',
        decisionKey: 'pages_scope',
      });
    }
  }

  // 3. Contradiction detection across the full original request
  detectContradictions(original, featureRecords, items, nextId);

  return items;
}

function detectContradictions(
  original: string,
  featureRecords: Array<{ key: string; label: string; isExclusion: boolean; quote: string; start: number; end: number }>,
  items: Item[],
  nextId: (prefix: string) => string,
): void {
  // Contradiction A: Single page ("one page" / "single page") vs multiple pages / named multi-pages
  const singlePageRe = /\b(?:one[\s-]?page(?:r)?|single[\s-]?page|1[\s-]?page)\b/gi;
  const multiPageRe =
    /\b(?:(?:[2-9]\d*|two|three|four|five|six|seven|eight|nine|ten)\s*[-\s]?\s*pages?|multiple\s+pages|several\s+pages|(?:home|about|services?|products?|pricing|contact|blog|shop|store|faq|portfolio|team)(?:\s*,\s*and\s+|\s*,\s*|\s+and\s+|\s*&\s*)(?:home|about|services?|products?|pricing|contact|blog|shop|store|faq|portfolio|team)(?:\s+pages?)?)\b/gi;

  const singleMatches = collectMatches(singlePageRe, original, 0);
  const multiMatches = collectMatches(multiPageRe, original, 0);

  if (singleMatches.length > 0 && multiMatches.length > 0) {
    const first = singleMatches[0];
    const second = multiMatches[0];
    items.push({
      id: nextId('contra'),
      category: 'open_decisions',
      status: 'unclear',
      title: 'Contradiction: single page vs multiple pages',
      quote: first.quote,
      start: first.start,
      end: first.end,
      secondaryQuote: second.quote,
      secondaryStart: second.start,
      secondaryEnd: second.end,
      reason: `Client mentions "${first.quote}" as well as "${second.quote}". Confirm whether this is a single-page site or multi-page build.`,
      source: 'request',
      decisionKey: 'pages_scope',
      priority: 'P1',
    });
  }

  // Contradiction B: Same feature both excluded and requested
  const byFeature = new Map<string, typeof featureRecords>();
  for (const rec of featureRecords) {
    const list = byFeature.get(rec.key) ?? [];
    list.push(rec);
    byFeature.set(rec.key, list);
  }
  for (const [, recs] of byFeature) {
    const excluded = recs.find((r) => r.isExclusion);
    const included = recs.find((r) => !r.isExclusion);
    if (excluded && included) {
      items.push({
        id: nextId('contra'),
        category: 'open_decisions',
        status: 'unclear',
        title: `Contradiction: ${excluded.label}`,
        quote: excluded.quote,
        start: excluded.start,
        end: excluded.end,
        secondaryQuote: included.quote,
        secondaryStart: included.start,
        secondaryEnd: included.end,
        reason: `Request both excludes ("${excluded.quote}") and asks for ("${included.quote}") ${excluded.label.toLowerCase()}.`,
        source: 'request',
        decisionKey: 'key_features',
        priority: 'P1',
      });
    }
  }

  // Contradiction C: "No rush / whenever" vs explicit urgency ("ASAP", "quickly")
  const noRushRe = /\b(?:no\s+rush|no\s+hurry|whenever|flexible\s+timeline)\b/gi;
  const noRushMatches = collectMatches(noRushRe, original, 0);
  const urgentMatches = collectMatches(URGENCY_DATE_PATTERN, original, 0);
  if (noRushMatches.length > 0 && urgentMatches.length > 0) {
    const first = noRushMatches[0];
    const second = urgentMatches[0];
    items.push({
      id: nextId('contra'),
      category: 'open_decisions',
      status: 'unclear',
      title: 'Contradiction: flexible timing vs urgent deadline',
      quote: first.quote,
      start: first.start,
      end: first.end,
      secondaryQuote: second.quote,
      secondaryStart: second.start,
      secondaryEnd: second.end,
      reason: `Client wrote both "${first.quote}" and "${second.quote}" — timeline expectations conflict.`,
      source: 'request',
      decisionKey: 'deadline',
      priority: 'P2',
    });
  }
}
