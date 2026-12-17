import { useEffect, useMemo, useState } from 'react';
import { Header } from './components/Header';
import { InputScreen } from './components/InputScreen';
import { ReviewScreen } from './components/ReviewScreen';
import { processAiResponse } from './engine/aiExtractor';
import { analyzeRequest, findExactQuoteOffsets } from './engine/analyze';
import { reconcileReanalysis } from './engine/reconcile';
import {
  analyseClientReply,
  createVersionEntry,
  createVersionSnapshot,
  recomputeStateFromResolutions,
} from './engine/replies';
import type {
  AiSuggestion,
  AnalysisResult,
  BriefSection,
  BriefSectionKey,
  ChecklistItem,
  ClientReply,
  DecisionItem,
  Item,
  Priority,
  ProposalResolution,
  ProposedChange,
  QuestionItem,
  ReanalysisDiff,
  VersionEntry,
} from './engine/types';
import {
  clearDraft,
  loadAiConsent,
  loadDraft,
  loadThemePreference,
  saveAiConsent,
  saveDraft,
  saveThemePreference,
  type ReviewTabId,
} from './utils/storage';

function getInitialTheme(): 'light' | 'dark' {
  const saved = loadThemePreference();
  if (saved) return saved;
  if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
    return 'dark';
  }
  return 'light';
}

export default function App() {
  const initialDraft = useMemo(() => loadDraft(), []);
  const initialHasAnalyzed = Boolean(
    initialDraft?.hasAnalyzed && initialDraft.inputText.trim().length > 0,
  );
  const initialAnalysis = useMemo(() => {
    if (initialHasAnalyzed && initialDraft) {
      return analyzeRequest(initialDraft.inputText);
    }
    return null;
  }, [initialDraft, initialHasAnalyzed]);

  const [theme, setTheme] = useState<'light' | 'dark'>(getInitialTheme);
  const [inputText, setInputText] = useState<string>(initialDraft?.inputText ?? '');
  const [hasAnalyzed, setHasAnalyzed] = useState<boolean>(initialHasAnalyzed);
  const [activeTab, setActiveTab] = useState<ReviewTabId>(initialDraft?.activeTab ?? 'review');
  const [activeSourceId, setActiveSourceId] = useState<string>(
    initialDraft?.activeSourceId ?? 'request',
  );
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(initialAnalysis);

  const [items, setItems] = useState<Item[]>(() => {
    if (initialHasAnalyzed && initialDraft?.items && initialDraft.items.length > 0) {
      return initialDraft.items;
    }
    return initialAnalysis?.items ?? [];
  });

  const [decisions, setDecisions] = useState<DecisionItem[]>(() => {
    if (initialHasAnalyzed && initialDraft?.decisions && initialDraft.decisions.length > 0) {
      return initialDraft.decisions;
    }
    return initialAnalysis?.decisions ?? [];
  });

  const [brief, setBrief] = useState<BriefSection[]>(() => {
    if (initialHasAnalyzed && initialDraft?.brief && initialDraft.brief.length > 0) {
      return initialDraft.brief;
    }
    return initialAnalysis?.brief ?? [];
  });

  const [checklist, setChecklist] = useState<ChecklistItem[]>(() => {
    if (initialHasAnalyzed && initialDraft?.checklist && initialDraft.checklist.length > 0) {
      return initialDraft.checklist;
    }
    return initialAnalysis?.checklist ?? [];
  });

  const [questions, setQuestions] = useState<QuestionItem[]>(() => {
    if (initialHasAnalyzed && initialDraft?.questions && initialDraft.questions.length > 0) {
      return initialDraft.questions;
    }
    return initialAnalysis?.questions ?? [];
  });

  const [replies, setReplies] = useState<ClientReply[]>(() => initialDraft?.replies ?? []);
  const [proposals, setProposals] = useState<ProposedChange[]>(() => initialDraft?.proposals ?? []);
  const [versions, setVersions] = useState<VersionEntry[]>(() => {
    if (initialDraft?.versions && initialDraft.versions.length > 0) {
      return initialDraft.versions;
    }
    if (initialAnalysis) {
      return [
        createVersionEntry({
          id: 'ver-initial',
          eventType: 'initial',
          summary: 'Initial client request analysed',
          snapshot: createVersionSnapshot(initialAnalysis),
        }),
      ];
    }
    return [];
  });

  const [aiSuggestions, setAiSuggestions] = useState<AiSuggestion[]>(
    () => initialDraft?.aiSuggestions ?? [],
  );
  const [aiConsent, setAiConsent] = useState<boolean>(() => loadAiConsent());
  const [aiLoading, setAiLoading] = useState<boolean>(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiRejectedCount, setAiRejectedCount] = useState<number | null>(null);
  const [reanalysisDiff, setReanalysisDiff] = useState<ReanalysisDiff | null>(null);
  const [completedExport, setCompletedExport] = useState<boolean>(false);

  const sourcesMap = useMemo(() => {
    const map: Record<string, string> = { request: analysis?.originalText ?? inputText };
    for (const r of replies) {
      map[r.id] = r.text;
    }
    return map;
  }, [analysis?.originalText, inputText, replies]);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    saveThemePreference(theme);
  }, [theme]);

  useEffect(() => {
    saveDraft({
      inputText,
      hasAnalyzed,
      activeTab,
      activeSourceId,
      items,
      decisions,
      brief,
      checklist,
      questions,
      replies,
      proposals,
      versions,
      aiSuggestions,
    });
  }, [
    inputText,
    hasAnalyzed,
    activeTab,
    activeSourceId,
    items,
    decisions,
    brief,
    checklist,
    questions,
    replies,
    proposals,
    versions,
    aiSuggestions,
  ]);

  const appendVersion = (
    eventType: VersionEntry['eventType'],
    summary: string,
    snapParams: {
      items: Item[];
      decisions: DecisionItem[];
      brief: BriefSection[];
      checklist: ChecklistItem[];
      questions: QuestionItem[];
    },
    replyId?: string,
  ) => {
    const entry = createVersionEntry({
      id: `ver-${Date.now()}-${versions.length + 1}`,
      eventType,
      summary,
      replyId,
      snapshot: createVersionSnapshot(snapParams),
    });
    setVersions((prev) => [...prev, entry]);
  };

  const handleAnalyze = () => {
    const result = analyzeRequest(inputText);
    setAnalysis(result);
    setItems(result.items);
    setDecisions(result.decisions);
    setBrief(result.brief);
    setChecklist(result.checklist);
    setQuestions(result.questions);
    setReplies([]);
    setProposals([]);
    setAiSuggestions([]);
    setAiError(null);
    setAiRejectedCount(null);
    setReanalysisDiff(null);
    setCompletedExport(false);
    setActiveTab('review');
    setActiveSourceId('request');
    setHasAnalyzed(true);
    setVersions([
      createVersionEntry({
        id: `ver-${Date.now()}-1`,
        eventType: 'initial',
        summary: 'Initial client request analysed',
        snapshot: createVersionSnapshot(result),
      }),
    ]);
  };

  const handleStartOver = () => {
    clearDraft();
    setInputText('');
    setHasAnalyzed(false);
    setAnalysis(null);
    setItems([]);
    setDecisions([]);
    setBrief([]);
    setChecklist([]);
    setQuestions([]);
    setReplies([]);
    setProposals([]);
    setVersions([]);
    setAiSuggestions([]);
    setAiError(null);
    setAiRejectedCount(null);
    setReanalysisDiff(null);
    setCompletedExport(false);
    setActiveTab('review');
    setActiveSourceId('request');
  };

  const handleChangeBriefSection = (
    key: BriefSectionKey,
    content: string,
    source: 'request' | 'user',
  ) => {
    setBrief((prev) =>
      prev.map((sec) =>
        sec.key === key
          ? {
              ...sec,
              content,
              source,
              sourceChanged: source === 'request' ? false : sec.sourceChanged,
            }
          : sec,
      ),
    );
  };

  const handleAcceptNewExtracted = (key: BriefSectionKey) => {
    setBrief((prev) =>
      prev.map((sec) => {
        if (sec.key !== key || sec.previousExtractedContent === undefined) return sec;
        return {
          ...sec,
          content: sec.previousExtractedContent,
          source: 'request',
          sourceChanged: false,
          previousExtractedContent: undefined,
        };
      }),
    );
  };

  const handleToggleChecklist = (id: string) => {
    setChecklist((prev) =>
      prev.map((item) => (item.id === id ? { ...item, checked: !item.checked } : item)),
    );
  };

  const handleEditChecklist = (id: string, text: string) => {
    setChecklist((prev) =>
      prev.map((item) => (item.id === id ? { ...item, text, source: 'user' } : item)),
    );
  };

  const handleAddChecklist = (text: string) => {
    const newItem: ChecklistItem = {
      id: `user-chk-${Date.now()}`,
      text,
      checked: false,
      kind: 'custom',
      status: 'confirmed',
      source: 'user',
    };
    setChecklist((prev) => [...prev, newItem]);
  };

  const handleDeleteChecklist = (id: string) => {
    setChecklist((prev) => prev.filter((item) => item.id !== id));
  };

  const handleRestoreChecklist = (item: ChecklistItem, index: number) => {
    setChecklist((prev) => {
      if (prev.some((c) => c.id === item.id)) return prev;
      const copy = [...prev];
      copy.splice(Math.min(index, copy.length), 0, item);
      return copy;
    });
  };

  const handleEditQuestion = (id: string, question: string) => {
    setQuestions((prev) =>
      prev.map((q) => (q.id === id ? { ...q, question, source: 'user' } : q)),
    );
  };

  const handleChangeQuestionPriority = (id: string, priority: Priority) => {
    setQuestions((prev) =>
      prev.map((q) => (q.id === id ? { ...q, priority } : q)),
    );
  };

  const handleMoveQuestion = (index: number, direction: -1 | 1) => {
    setQuestions((prev) => {
      const target = index + direction;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(index, 1);
      copy.splice(target, 0, moved);
      return copy;
    });
  };

  const handleDeleteQuestion = (id: string) => {
    setQuestions((prev) => prev.filter((q) => q.id !== id));
  };

  const handleAddQuestion = (questionText: string, priority: Priority = 'P1') => {
    const newQ: QuestionItem = {
      id: `user-q-${Date.now()}`,
      priority,
      topic: 'Custom question',
      question: questionText,
      reason: 'Added manually during brief review.',
      source: 'user',
    };
    setQuestions((prev) => [newQ, ...prev]);
  };

  const handleRestoreQuestion = (question: QuestionItem, index: number) => {
    setQuestions((prev) => {
      if (prev.some((q) => q.id === question.id)) return prev;
      const copy = [...prev];
      copy.splice(Math.min(index, copy.length), 0, question);
      return copy;
    });
  };

  const handleAddReply = (replyText: string) => {
    const replyNumber = replies.length + 1;
    const newReply: ClientReply = {
      id: `reply-${Date.now()}-${replyNumber}`,
      label: `Reply ${replyNumber}`,
      text: replyText,
      createdAt: new Date().toISOString(),
    };
    const nextReplies = [...replies, newReply];
    const { proposals: newProposals } = analyseClientReply(
      newReply,
      items,
      decisions,
      sourcesMap,
    );

    setReplies(nextReplies);
    setProposals((prev) => [...prev, ...newProposals]);
    appendVersion(
      'reply_added',
      `${newReply.label} added (${newProposals.length} proposal${newProposals.length === 1 ? '' : 's'} queued)`,
      { items, decisions, brief, checklist, questions },
      newReply.id,
    );
  };

  const handleResolveProposal = (proposalId: string, resolution: ProposalResolution) => {
    if (!analysis) return;
    const target = proposals.find((p) => p.id === proposalId);
    if (!target || target.resolution === resolution) return;

    const nextProposals = proposals.map((p) =>
      p.id === proposalId ? { ...p, resolution } : p,
    );

    const updated = recomputeStateFromResolutions({
      baseAnalysis: analysis,
      proposals: nextProposals,
      aiSuggestions,
      currentBrief: brief,
      currentChecklist: checklist,
      currentQuestions: questions,
      sourcesMap,
    });

    setProposals(nextProposals);
    setItems(updated.items);
    setDecisions(updated.decisions);
    setBrief(updated.brief);
    setChecklist(updated.checklist);
    setQuestions(updated.questions);

    const eventType =
      target.kind === 'conflict'
        ? 'conflict_resolved'
        : resolution === 'rejected'
          ? 'proposal_rejected'
          : 'proposal_approved';
    appendVersion(
      eventType,
      `${target.title} (${resolution.replace('_', ' ')})`,
      updated,
      target.replyId,
    );
  };

  const handleApproveAllProposals = () => {
    if (!analysis) return;
    const pendingNonConflict = proposals.filter(
      (p) => p.resolution === 'pending' && p.kind !== 'conflict',
    );
    if (pendingNonConflict.length === 0) return;

    const approvedIds = new Set(pendingNonConflict.map((p) => p.id));
    const nextProposals = proposals.map((p) =>
      approvedIds.has(p.id) ? { ...p, resolution: 'approved' as const } : p,
    );

    const updated = recomputeStateFromResolutions({
      baseAnalysis: analysis,
      proposals: nextProposals,
      aiSuggestions,
      currentBrief: brief,
      currentChecklist: checklist,
      currentQuestions: questions,
      sourcesMap,
    });

    setProposals(nextProposals);
    setItems(updated.items);
    setDecisions(updated.decisions);
    setBrief(updated.brief);
    setChecklist(updated.checklist);
    setQuestions(updated.questions);

    appendVersion(
      'proposal_approved',
      `Approved ${pendingNonConflict.length} reply proposal${pendingNonConflict.length === 1 ? '' : 's'}`,
      updated,
    );
  };

  const handleGrantAiConsent = () => {
    setAiConsent(true);
    saveAiConsent(true);
  };

  const handleRunAiExtraction = async () => {
    if (aiLoading) return;
    const textToSend = analysis?.originalText ?? inputText;
    if (!textToSend.trim()) return;

    setAiLoading(true);
    setAiError(null);

    try {
      const resp = await fetch('/api/extract', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: textToSend }),
      });

      const payload = (await resp.json().catch(() => null)) as
        | { error?: string; items?: unknown[] }
        | null;

      if (!resp.ok) {
        setAiError(
          payload?.error ??
            `AI extraction failed (HTTP ${resp.status}). Rules-based analysis remains active.`,
        );
        return;
      }

      if (!payload || !Array.isArray(payload.items)) {
        setAiError('AI endpoint returned malformed JSON. Rules-based results were kept untouched.');
        return;
      }

      const processed = processAiResponse(payload, textToSend, 'request', items);
      setAiRejectedCount(processed.rejectedCount);
      setAiSuggestions((prev) => {
        const existingIds = new Set(prev.map((p) => p.id));
        const fresh = processed.suggestions.filter((s) => !existingIds.has(s.id));
        return [...prev, ...fresh];
      });
    } catch {
      setAiError(
        'Could not reach /api/extract (network error or offline). Rules-based extraction remains active.',
      );
    } finally {
      setAiLoading(false);
    }
  };

  const handleAcceptAiSuggestion = (suggestionId: string) => {
    if (!analysis) return;
    const sug = aiSuggestions.find((s) => s.id === suggestionId);
    if (!sug || sug.resolution === 'accepted') return;

    const nextAi = aiSuggestions.map((s) =>
      s.id === suggestionId ? { ...s, resolution: 'accepted' as const } : s,
    );
    const updated = recomputeStateFromResolutions({
      baseAnalysis: analysis,
      proposals,
      aiSuggestions: nextAi,
      currentBrief: brief,
      currentChecklist: checklist,
      currentQuestions: questions,
      sourcesMap,
    });

    setAiSuggestions(nextAi);
    setItems(updated.items);
    setDecisions(updated.decisions);
    setBrief(updated.brief);
    setChecklist(updated.checklist);
    setQuestions(updated.questions);

    appendVersion('ai_accepted', `Accepted AI suggestion: ${sug.title}`, updated);
  };

  const handleDismissAiSuggestion = (suggestionId: string) => {
    setAiSuggestions((prev) =>
      prev.map((s) => (s.id === suggestionId ? { ...s, resolution: 'dismissed' } : s)),
    );
  };

  const handleReanalyseRequest = (newText: string) => {
    if (!analysis) return;
    const reconciled = reconcileReanalysis({
      newText,
      previousAnalysis: analysis,
      previousBrief: brief,
      previousChecklist: checklist,
      previousQuestions: questions,
    });

    // Re-validate accepted/pending AI suggestions against the edited request text
    const validAiSuggestions = aiSuggestions
      .map((sug) => {
        if (sug.sourceId !== 'request') return sug;
        const span = findExactQuoteOffsets(sug.quote, newText);
        if (!span) return null;
        return { ...sug, start: span.start, end: span.end };
      })
      .filter((s): s is AiSuggestion => s !== null);

    const nextSourcesMap = { ...sourcesMap, request: newText };

    // Refresh proposals against the re-analysed base request while preserving prior user resolutions
    const prevResolutionBySig = new Map(
      proposals.map((p) => [`${p.replyId}::${p.decisionKey ?? p.category}::${p.quote}`, p.resolution]),
    );
    const refreshedProposals: ProposedChange[] = [];
    for (const r of replies) {
      const { proposals: replyProps } = analyseClientReply(
        r,
        reconciled.analysis.items,
        reconciled.analysis.decisions,
        nextSourcesMap,
      );
      for (const rp of replyProps) {
        const sig = `${rp.replyId}::${rp.decisionKey ?? rp.category}::${rp.quote}`;
        const prevRes = prevResolutionBySig.get(sig);
        refreshedProposals.push(prevRes ? { ...rp, resolution: prevRes } : rp);
      }
    }

    const merged = recomputeStateFromResolutions({
      baseAnalysis: reconciled.analysis,
      proposals: refreshedProposals,
      aiSuggestions: validAiSuggestions,
      currentBrief: reconciled.brief,
      currentChecklist: reconciled.checklist,
      currentQuestions: reconciled.questions,
      sourcesMap: nextSourcesMap,
    });

    setInputText(newText);
    setAnalysis(reconciled.analysis);
    setProposals(refreshedProposals);
    setAiSuggestions(validAiSuggestions);
    setItems(merged.items);
    setDecisions(merged.decisions);
    setBrief(merged.brief);
    setChecklist(merged.checklist);
    setQuestions(merged.questions);
    setReanalysisDiff(reconciled.diff);

    appendVersion('reanalysed', 'Original request edited and re-analysed', merged);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <Header
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
        canStartOver={hasAnalyzed || inputText.length > 0}
        onStartOver={handleStartOver}
      />

      <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-6xl px-4 py-6 focus:outline-none sm:px-6 sm:py-8">
        {!hasAnalyzed || !analysis ? (
          <InputScreen
            text={inputText}
            onChangeText={setInputText}
            onAnalyze={handleAnalyze}
          />
        ) : (
          <ReviewScreen
            analysis={analysis}
            items={items}
            activeTab={activeTab}
            onChangeTab={setActiveTab}
            activeSourceId={activeSourceId}
            onChangeSourceId={setActiveSourceId}
            brief={brief}
            checklist={checklist}
            questions={questions}
            replies={replies}
            proposals={proposals}
            versions={versions}
            aiSuggestions={aiSuggestions}
            aiConsent={aiConsent}
            aiLoading={aiLoading}
            aiError={aiError}
            aiRejectedCount={aiRejectedCount}
            reanalysisDiff={reanalysisDiff}
            completedExport={completedExport}
            onExportUsed={() => setCompletedExport(true)}
            onDismissDiff={() => setReanalysisDiff(null)}
            onGrantAiConsent={handleGrantAiConsent}
            onRunAiExtraction={handleRunAiExtraction}
            onChangeBriefSection={handleChangeBriefSection}
            onAcceptNewExtracted={handleAcceptNewExtracted}
            onToggleChecklist={handleToggleChecklist}
            onEditChecklist={handleEditChecklist}
            onAddChecklist={handleAddChecklist}
            onDeleteChecklist={handleDeleteChecklist}
            onRestoreChecklist={handleRestoreChecklist}
            onEditQuestion={handleEditQuestion}
            onChangeQuestionPriority={handleChangeQuestionPriority}
            onMoveQuestion={handleMoveQuestion}
            onDeleteQuestion={handleDeleteQuestion}
            onAddQuestion={handleAddQuestion}
            onRestoreQuestion={handleRestoreQuestion}
            onAddReply={handleAddReply}
            onResolveProposal={handleResolveProposal}
            onApproveAllProposals={handleApproveAllProposals}
            onAcceptAiSuggestion={handleAcceptAiSuggestion}
            onDismissAiSuggestion={handleDismissAiSuggestion}
            onReanalyseRequest={handleReanalyseRequest}
          />
        )}
      </main>
    </div>
  );
}
