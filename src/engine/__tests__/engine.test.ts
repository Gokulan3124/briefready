import { describe, expect, it } from 'vitest';
import {
  TO_BE_CONFIRMED,
  analyzeRequest,
  segmentText,
  validateAllEvidence,
  validateEvidence,
} from '../analyze';
import type { Item } from '../types';
import { SAMPLE_REQUESTS } from '../../data/samples';

describe('segmentText', () => {
  it('preserves exact character offsets into the original string', () => {
    const input = '  Build a modern website.  Next sentence; with a clause.\nNew line here! ';
    const segments = segmentText(input);
    expect(segments.length).toBe(3);
    for (const seg of segments) {
      expect(input.slice(seg.start, seg.end)).toBe(seg.text);
      for (const clause of seg.clauses) {
        expect(input.slice(clause.start, clause.end)).toBe(clause.text);
      }
    }
  });

  it('keeps decimal numbers and Rs. abbreviations intact without splitting', () => {
    const input = 'Budget is Rs. 25,000 and version 2.5 is required.';
    const segments = segmentText(input);
    expect(segments).toHaveLength(1);
    expect(segments[0].text).toBe(input);
  });
});

describe('Acceptance Test: "Build a modern website quickly."', () => {
  const input = 'Build a modern website quickly.';
  const result = analyzeRequest(input);

  it('confirms a website is to be built with an exact source quote', () => {
    const website = result.items.find(
      (i) => i.category === 'deliverables' && i.status === 'confirmed' && i.title === 'Website',
    );
    expect(website).toBeDefined();
    expect(website?.quote).toBe('Build a modern website');
    expect(input.slice(website!.start!, website!.end!)).toBe(website?.quote);
  });

  it('flags "modern" (design style) and "quickly" (deadline) as Unclear', () => {
    const modern = result.items.find(
      (i) => i.status === 'unclear' && i.quote?.toLowerCase() === 'modern',
    );
    const quickly = result.items.find(
      (i) => i.status === 'unclear' && i.quote?.toLowerCase() === 'quickly',
    );
    expect(modern).toBeDefined();
    expect(modern?.decisionKey).toBe('design_branding');
    expect(quickly).toBeDefined();
    expect(quickly?.decisionKey).toBe('deadline');
  });

  it('marks pages, features, content provider, audience, budget, and definition of done as Missing', () => {
    const missingKeys = result.decisions
      .filter((d) => d.status === 'missing')
      .map((d) => d.key);
    expect(missingKeys).toEqual(
      expect.arrayContaining([
        'pages_scope',
        'key_features',
        'content_provider',
        'target_audience',
        'budget',
        'definition_of_done',
      ]),
    );
    // Missing items must carry no quotes
    const missingItems = result.items.filter((i) => i.status === 'missing');
    for (const item of missingItems) {
      expect(item.quote).toBeUndefined();
      expect(item.start).toBeUndefined();
      expect(item.end).toBeUndefined();
    }
  });

  it('sets unresolved Brief sections to exact "To be confirmed" and prioritizes scope questions first', () => {
    const byKey = new Map(result.brief.map((b) => [b.key, b]));
    expect(byKey.get('deliverables')?.content).toContain('Website');
    expect(byKey.get('projectSummary')?.content).toBe(TO_BE_CONFIRMED);
    expect(byKey.get('features')?.content).toBe(TO_BE_CONFIRMED);
    expect(byKey.get('constraints')?.content).toBe(TO_BE_CONFIRMED);
    expect(byKey.get('timeline')?.content).toBe(TO_BE_CONFIRMED);
    expect(byKey.get('responsibilities')?.content).toBe(TO_BE_CONFIRMED);

    expect(result.questions.length).toBeGreaterThanOrEqual(5);
    expect(result.questions[0].priority).toBe('P1');
    expect(result.questions[0].topic.toLowerCase()).toMatch(/pages|scope/);
  });
});

describe('Sample requests (b, c, d)', () => {
  it('extracts detailed pages, deadline, budget, tech, and responsibilities from Sample B', () => {
    const sampleB = SAMPLE_REQUESTS.find((s) => s.id === 'detailed')!;
    const result = analyzeRequest(sampleB.text);

    expect(result.items.some((i) => i.category === 'constraints' && i.status === 'confirmed' && i.title.includes('WordPress'))).toBe(true);
    expect(result.items.some((i) => i.category === 'constraints' && i.status === 'confirmed' && i.title.includes('₹60,000'))).toBe(true);
    expect(result.items.some((i) => i.category === 'dates' && i.status === 'confirmed' && i.quote?.includes('15 Dec 2026'))).toBe(true);
    expect(result.items.some((i) => i.category === 'responsibilities' && i.status === 'confirmed')).toBe(true);
    expect(result.decisions.find((d) => d.key === 'budget')?.status).toBe('confirmed');
    expect(result.decisions.find((d) => d.key === 'deadline')?.status).toBe('confirmed');
    expect(result.decisions.find((d) => d.key === 'pages_scope')?.status).toBe('confirmed');
  });

  it('handles casual WhatsApp-style Sample C with mixed confirmed & unclear items', () => {
    const sampleC = SAMPLE_REQUESTS.find((s) => s.id === 'whatsapp')!;
    const result = analyzeRequest(sampleC.text);

    expect(result.items.some((i) => i.status === 'confirmed' && i.title.includes('Rs 25,000'))).toBe(true);
    expect(result.items.some((i) => i.status === 'unclear' && i.quote?.toLowerCase() === 'asap')).toBe(true);
    expect(result.items.some((i) => i.status === 'unclear' && i.quote?.toLowerCase() === 'next friday')).toBe(true);
    expect(result.items.some((i) => i.status === 'unclear' && i.quote?.toLowerCase() === 'clean')).toBe(true);
  });

  it('detects negations and contradictions in Sample D, quoting both conflicting phrases', () => {
    const sampleD = SAMPLE_REQUESTS.find((s) => s.id === 'negation-contradiction')!;
    const result = analyzeRequest(sampleD.text);

    const noLogin = result.items.find(
      (i) => i.category === 'features' && i.status === 'confirmed' && i.isExclusion && i.title.startsWith('Not required: Login'),
    );
    const noPayments = result.items.find(
      (i) => i.category === 'features' && i.status === 'confirmed' && i.isExclusion && i.title.startsWith('Not required: Payments'),
    );
    expect(noLogin).toBeDefined();
    expect(noPayments).toBeDefined();

    const contradiction = result.items.find(
      (i) => i.category === 'open_decisions' && i.status === 'unclear' && i.title.toLowerCase().includes('contradiction'),
    );
    expect(contradiction).toBeDefined();
    expect(contradiction?.quote?.toLowerCase()).toBe('one page');
    expect(contradiction?.secondaryQuote?.toLowerCase()).toContain('blog and shop');
    expect(sampleD.text.slice(contradiction!.start!, contradiction!.end!)).toBe(contradiction?.quote);
    expect(sampleD.text.slice(contradiction!.secondaryStart!, contradiction!.secondaryEnd!)).toBe(contradiction?.secondaryQuote);
  });
});

describe('Negations & exclusions', () => {
  it('marks "don\'t need payments" as a confirmed exclusion and does not list payments as required', () => {
    const text = "Build a website with a contact form. We don't need payments.";
    const result = analyzeRequest(text);

    const paymentItems = result.items.filter((i) => i.category === 'features' && i.title.includes('Payments'));
    expect(paymentItems).toHaveLength(1);
    expect(paymentItems[0].title).toBe('Not required: Payments / Checkout');
    expect(paymentItems[0].isExclusion).toBe(true);
    expect(paymentItems[0].status).toBe('confirmed');
  });

  it('flags a feature contradiction when excluded in one clause and requested in another', () => {
    const text = 'No login needed for visitors. Also add user login for members.';
    const result = analyzeRequest(text);

    const contradiction = result.items.find(
      (i) => i.category === 'open_decisions' && i.title.includes('Contradiction') && i.title.includes('Login'),
    );
    expect(contradiction).toBeDefined();
    expect(contradiction?.status).toBe('unclear');
    expect(contradiction?.quote).toBeTruthy();
    expect(contradiction?.secondaryQuote).toBeTruthy();
  });
});

describe('Dates & timeline rules', () => {
  it('treats explicit dates and durations as Confirmed and relative/vague dates as Unclear', () => {
    const confirmedText = 'Deliver the landing page by 15 Dec in 2 weeks.';
    const resConfirmed = analyzeRequest(confirmedText);
    const dateItems = resConfirmed.items.filter((i) => i.category === 'dates');
    expect(dateItems.length).toBe(2);
    expect(dateItems.every((d) => d.status === 'confirmed')).toBe(true);

    const unclearText = 'Need a mobile app by end of month, ideally next Friday, ASAP.';
    const resUnclear = analyzeRequest(unclearText);
    const unclearDates = resUnclear.items.filter((i) => i.category === 'dates');
    expect(unclearDates.length).toBeGreaterThanOrEqual(3);
    expect(unclearDates.every((d) => d.status === 'unclear')).toBe(true);
  });
});

describe('Vague terms detection', () => {
  it('flags vague words like minimal, user-friendly, similar to, and etc. with reasons', () => {
    const text = 'We want a minimal, user-friendly dashboard similar to Linear, with charts etc.';
    const result = analyzeRequest(text);
    const vagueQuotes = result.items
      .filter((i) => i.category === 'vague' && i.status === 'unclear')
      .map((i) => i.quote?.toLowerCase());

    expect(vagueQuotes).toContain('minimal');
    expect(vagueQuotes).toContain('user-friendly');
    expect(vagueQuotes.some((q) => q?.includes('similar to'))).toBe(true);
    expect(vagueQuotes.some((q) => q?.startsWith('etc'))).toBe(true);
  });
});

describe('Evidence Lock validator', () => {
  it('downgrades a Confirmed item with a tampered quote to Unclear and flags it', () => {
    const original = 'Build a landing page in React.';
    const tampered: Item = {
      id: 'fake-1',
      category: 'deliverables',
      status: 'confirmed',
      title: 'Landing page',
      quote: 'Build a mobile app', // Tampered quote!
      start: 0,
      end: 18,
      reason: 'Extracted deliverable.',
      source: 'request',
    };

    const validated = validateEvidence(tampered, original);
    expect(validated.status).toBe('unclear');
    expect(validated.evidenceFlag).toBe(true);
    expect(validated.reason).toContain('Evidence lock warning');
  });

  it('downgrades a Confirmed item with wrong offsets or missing offsets to Unclear', () => {
    const original = 'Need a blog by 15 Dec.';
    const badOffset: Item = {
      id: 'bad-off',
      category: 'dates',
      status: 'confirmed',
      title: 'Target date',
      quote: '15 Dec',
      start: 0,
      end: 6,
      reason: 'Explicit date.',
      source: 'request',
    };

    const validated = validateEvidence(badOffset, original);
    expect(validated.status).toBe('unclear');
    expect(validated.evidenceFlag).toBe(true);
  });

  it('guarantees every quoted item produced by analyzeRequest passes exact slice verification', () => {
    for (const sample of SAMPLE_REQUESTS) {
      const res = analyzeRequest(sample.text);
      const revalidated = validateAllEvidence(res.items, sample.text);
      for (const item of revalidated) {
        expect(item.evidenceFlag).not.toBe(true);
        if (item.quote !== undefined) {
          expect(sample.text.slice(item.start!, item.end!)).toBe(item.quote);
        }
        if (item.secondaryQuote !== undefined) {
          expect(sample.text.slice(item.secondaryStart!, item.secondaryEnd!)).toBe(item.secondaryQuote);
        }
      }
    }
  });
});

describe('Edge cases & determinism', () => {
  it('handles empty input without throwing and marks all tracked decisions Missing', () => {
    const res = analyzeRequest('   ');
    expect(res.stats.confirmed).toBe(0);
    expect(res.stats.missing).toBe(11);
    expect(res.questions.length).toBe(11);
    expect(res.brief.find((b) => b.key === 'deliverables')?.content).toBe(TO_BE_CONFIRMED);
  });

  it('handles very long input (5,000+ chars) cleanly and deterministically', () => {
    const repeated = 'We need a web app with search, analytics, and contact form in Next.js. '.repeat(80);
    expect(repeated.length).toBeGreaterThan(5000);

    const run1 = analyzeRequest(repeated);
    const run2 = analyzeRequest(repeated);
    expect(run1).toEqual(run2);
    expect(run1.items.every((i) => !i.evidenceFlag)).toBe(true);
  });

  it('orders questions strictly P1 (scope) -> P2 (deadline/budget/content) -> P3 (design/tech/revisions)', () => {
    const res = analyzeRequest('Build a website.');
    const priorities = res.questions.map((q) => q.priority);
    const rank = { P1: 1, P2: 2, P3: 3 };
    for (let i = 1; i < priorities.length; i++) {
      expect(rank[priorities[i]]).toBeGreaterThanOrEqual(rank[priorities[i - 1]]);
    }
  });

  it('produces zero Confirmed and zero Unclear items for non-project text while keeping Missing decisions', () => {
    const res = analyzeRequest('Hello, hope you are doing well today. Let us catch up on Monday.');
    expect(res.stats.confirmed).toBe(0);
    expect(res.stats.unclear).toBe(0);
    expect(res.stats.missing).toBe(11);
    expect(res.items.every((item) => item.status === 'missing')).toBe(true);
  });
});
