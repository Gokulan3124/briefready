import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Sparkles, AlertCircle, ArrowRight } from 'lucide-react';
import { SAMPLE_REQUESTS } from '../data/samples';
import { StepIndicator } from './StepIndicator';

export const MAX_REQUEST_CHARS = 5000;
const MIN_REQUEST_CHARS = 10;

interface InputScreenProps {
  text: string;
  onChangeText: (value: string) => void;
  onAnalyze: () => void;
}

export function InputScreen({ text, onChangeText, onAnalyze }: InputScreenProps) {
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [sampleMenuOpen, setSampleMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setSampleMenuOpen(false);
      }
    }
    function handleEscape(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setSampleMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  const handleTextChange = (val: string) => {
    const clipped = val.slice(0, MAX_REQUEST_CHARS);
    onChangeText(clipped);
    if (errorMsg && (clipped.trim().length === 0 || clipped.trim().length >= MIN_REQUEST_CHARS)) {
      setErrorMsg(null);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (trimmed.length === 0) {
      setErrorMsg('Please paste a client message or email above, or pick one of the samples to try.');
      textareaRef.current?.focus();
      return;
    }
    if (trimmed.length < MIN_REQUEST_CHARS || trimmed.split(/\s+/).length < 2) {
      setErrorMsg(
        `That looks too short to analyse (${trimmed.length} chars). Paste a full sentence or pick a sample request.`,
      );
      textareaRef.current?.focus();
      return;
    }
    setErrorMsg(null);
    onAnalyze();
  };

  const handleSelectSample = (sampleText: string) => {
    onChangeText(sampleText.slice(0, MAX_REQUEST_CHARS));
    setErrorMsg(null);
    setSampleMenuOpen(false);
  };

  const remaining = MAX_REQUEST_CHARS - text.length;

  return (
    <section aria-labelledby="input-heading" className="w-full py-2 sm:py-4">
      <StepIndicator currentStep={1} />
      <div className="mb-6 space-y-2">
        <h1
          id="input-heading"
          className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white"
        >
          Turn messy client requests into an evidence-locked brief
        </h1>
        <p className="text-sm text-slate-600 sm:text-base dark:text-slate-300">
          Paste one client email or chat message below — BriefReady extracts what is{' '}
          <strong className="font-semibold text-slate-800 dark:text-slate-100">Confirmed</strong>,
          flags{' '}
          <strong className="font-semibold text-slate-800 dark:text-slate-100">Unclear</strong> or{' '}
          <strong className="font-semibold text-slate-800 dark:text-slate-100">Missing</strong>{' '}
          decisions, and drafts your brief, checklist, and client questions.
        </p>
        <p className="text-xs font-medium text-sky-800 dark:text-sky-300">
          Quick start: No login needed — click <strong>Try a sample</strong>, then{' '}
          <strong>Analyse request</strong>, then try <strong>Add client reply</strong>,{' '}
          <strong>Improve with AI</strong> (opt-in), and <strong>Download brief</strong>.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6 dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <label
            htmlFor="client-request-input"
            className="text-sm font-semibold text-slate-800 dark:text-slate-200"
          >
            Client project request
          </label>

          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setSampleMenuOpen((o) => !o)}
              aria-expanded={sampleMenuOpen}
              aria-haspopup="menu"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Sparkles className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" aria-hidden="true" />
              <span>Try a sample</span>
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            </button>

            {sampleMenuOpen && (
              <div
                role="menu"
                aria-label="Sample client requests"
                className="absolute right-0 z-20 mt-2 w-[min(20rem,calc(100vw-4.5rem))] rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg dark:border-slate-700 dark:bg-slate-800"
              >
                {SAMPLE_REQUESTS.map((sample) => (
                  <button
                    key={sample.id}
                    type="button"
                    role="menuitem"
                    onClick={() => handleSelectSample(sample.text)}
                    className="w-full rounded-lg px-3 py-2 text-left transition hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-sky-600 dark:hover:bg-slate-700"
                  >
                    <div className="text-xs font-semibold text-slate-900 dark:text-white">
                      {sample.label}
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      {sample.shortDesc}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <textarea
          ref={textareaRef}
          id="client-request-input"
          value={text}
          onChange={(e) => handleTextChange(e.target.value)}
          maxLength={MAX_REQUEST_CHARS}
          rows={9}
          placeholder="Paste the client's WhatsApp message, Slack thread, or email here... (e.g. Build a modern website quickly.)"
          className="w-full resize-y rounded-xl border border-slate-300 bg-slate-50/70 p-3.5 text-sm leading-relaxed text-slate-900 placeholder:text-slate-500 focus:border-sky-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/30 dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus:border-sky-400 dark:focus:bg-slate-950"
        />

        {errorMsg && (
          <div
            role="alert"
            className="mt-3 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800 dark:border-rose-800/70 dark:bg-rose-950/50 dark:text-rose-200"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-slate-600 dark:text-slate-300">
            <span className={remaining < 200 ? 'font-semibold text-amber-600 dark:text-amber-300' : ''}>
              {text.length.toLocaleString()} / {MAX_REQUEST_CHARS.toLocaleString()} characters
            </span>
            <span className="mx-2 text-slate-300 dark:text-slate-600">|</span>
            <span>Rules run locally in your browser; AI is opt-in</span>
          </div>

          <button
            type="submit"
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
          >
            <span>Analyse request</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </form>
    </section>
  );
}
