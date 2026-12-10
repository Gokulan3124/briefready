import { useEffect, useMemo, useState } from 'react';
import { Header } from './components/Header';
import { InputScreen } from './components/InputScreen';
import { ReviewScreen } from './components/ReviewScreen';
import { analyzeRequest } from './engine/analyze';
import type {
  AnalysisResult,
  BriefSection,
  BriefSectionKey,
  ChecklistItem,
  QuestionItem,
} from './engine/types';
import {
  clearDraft,
  loadDraft,
  loadThemePreference,
  saveDraft,
  saveThemePreference,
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

  const [theme, setTheme] = useState<'light' | 'dark'>(getInitialTheme);
  const [inputText, setInputText] = useState<string>(initialDraft?.inputText ?? '');
  const [hasAnalyzed, setHasAnalyzed] = useState<boolean>(
    Boolean(initialDraft?.hasAnalyzed && initialDraft.inputText.trim().length > 0),
  );

  const [analysis, setAnalysis] = useState<AnalysisResult | null>(() => {
    if (initialDraft?.hasAnalyzed && initialDraft.inputText.trim().length > 0) {
      return analyzeRequest(initialDraft.inputText);
    }
    return null;
  });

  const [brief, setBrief] = useState<BriefSection[]>(() => {
    if (initialDraft?.hasAnalyzed && initialDraft.brief.length > 0) {
      return initialDraft.brief;
    }
    return analysis?.brief ?? [];
  });

  const [checklist, setChecklist] = useState<ChecklistItem[]>(() => {
    if (initialDraft?.hasAnalyzed && initialDraft.checklist.length > 0) {
      return initialDraft.checklist;
    }
    return analysis?.checklist ?? [];
  });

  const [questions, setQuestions] = useState<QuestionItem[]>(() => {
    if (initialDraft?.hasAnalyzed && initialDraft.questions.length > 0) {
      return initialDraft.questions;
    }
    return analysis?.questions ?? [];
  });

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
      brief,
      checklist,
      questions,
    });
  }, [inputText, hasAnalyzed, brief, checklist, questions]);

  const handleAnalyze = () => {
    const result = analyzeRequest(inputText);
    setAnalysis(result);
    setBrief(result.brief);
    setChecklist(result.checklist);
    setQuestions(result.questions);
    setHasAnalyzed(true);
  };

  const handleStartOver = () => {
    clearDraft();
    setInputText('');
    setHasAnalyzed(false);
    setAnalysis(null);
    setBrief([]);
    setChecklist([]);
    setQuestions([]);
  };

  const handleChangeBriefSection = (
    key: BriefSectionKey,
    content: string,
    source: 'request' | 'user',
  ) => {
    setBrief((prev) =>
      prev.map((sec) => (sec.key === key ? { ...sec, content, source } : sec)),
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

  const handleEditQuestion = (id: string, question: string) => {
    setQuestions((prev) =>
      prev.map((q) => (q.id === id ? { ...q, question, source: 'user' } : q)),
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

  const handleAddQuestion = (questionText: string) => {
    const newQ: QuestionItem = {
      id: `user-q-${Date.now()}`,
      priority: 'P1',
      topic: 'Custom question',
      question: questionText,
      reason: 'Added manually during brief review.',
      source: 'user',
    };
    setQuestions((prev) => [newQ, ...prev]);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <Header
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
        canStartOver={hasAnalyzed || inputText.length > 0}
        onStartOver={handleStartOver}
      />

      <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        {!hasAnalyzed || !analysis ? (
          <InputScreen
            text={inputText}
            onChangeText={setInputText}
            onAnalyze={handleAnalyze}
          />
        ) : (
          <ReviewScreen
            analysis={analysis}
            brief={brief}
            checklist={checklist}
            questions={questions}
            onChangeBriefSection={handleChangeBriefSection}
            onToggleChecklist={handleToggleChecklist}
            onEditChecklist={handleEditChecklist}
            onAddChecklist={handleAddChecklist}
            onDeleteChecklist={handleDeleteChecklist}
            onEditQuestion={handleEditQuestion}
            onMoveQuestion={handleMoveQuestion}
            onDeleteQuestion={handleDeleteQuestion}
            onAddQuestion={handleAddQuestion}
          />
        )}
      </main>
    </div>
  );
}
