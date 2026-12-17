import { useState } from 'react';
import { Check, Copy, Download, FileDown, RotateCcw } from 'lucide-react';
import type {
  BriefSection,
  BriefSectionKey,
  ChecklistItem,
  ClientReply,
  Item,
  ProposedChange,
  QuestionItem,
} from '../engine/types';
import { TO_BE_CONFIRMED } from '../engine/briefBuilder';
import { formatBriefForCopy } from '../utils/formatters';
import { copyToClipboard } from '../utils/clipboard';
import {
  buildMarkdownPackage,
  buildPdfDocument,
  getExportFileName,
  triggerTextDownload,
} from '../utils/exporters';
import { StatusBadge } from './StatusBadge';

interface BriefTabProps {
  originalText: string;
  items: Item[];
  sections: BriefSection[];
  extractedSections: BriefSection[];
  checklist: ChecklistItem[];
  questions: QuestionItem[];
  replies: ClientReply[];
  proposals: ProposedChange[];
  onChangeSection: (key: BriefSectionKey, content: string, source: 'request' | 'user') => void;
  onAcceptNewExtracted: (key: BriefSectionKey) => void;
  onExportUsed?: () => void;
}

export function BriefTab({
  originalText,
  items,
  sections,
  extractedSections,
  checklist,
  questions,
  replies,
  proposals,
  onChangeSection,
  onAcceptNewExtracted,
  onExportUsed,
}: BriefTabProps) {
  const [copied, setCopied] = useState(false);
  const [exportStatus, setExportStatus] = useState<string | null>(null);
  const [exportingPdf, setExportingPdf] = useState(false);

  const handleCopy = async () => {
    const ok = await copyToClipboard(formatBriefForCopy(sections));
    if (ok) {
      setCopied(true);
      onExportUsed?.();
      window.setTimeout(() => setCopied(false), 2500);
    }
  };

  const handleDownloadMd = () => {
    const md = buildMarkdownPackage({
      originalText,
      items,
      brief: sections,
      checklist,
      questions,
      replies,
      proposals,
    });
    const file = getExportFileName('md');
    triggerTextDownload(file, md);
    onExportUsed?.();
    setExportStatus(`Downloaded ${file}`);
    window.setTimeout(() => setExportStatus(null), 3000);
  };

  const handleDownloadPdf = () => {
    if (exportingPdf) return;
    setExportingPdf(true);
    try {
      const doc = buildPdfDocument({
        originalText,
        items,
        brief: sections,
        checklist,
        questions,
        replies,
        proposals,
      });
      const file = getExportFileName('pdf');
      doc.save(file);
      onExportUsed?.();
      setExportStatus(`Downloaded ${file}`);
      window.setTimeout(() => setExportStatus(null), 3000);
    } finally {
      setExportingPdf(false);
    }
  };

  const handleResetSection = (key: BriefSectionKey) => {
    const original = extractedSections.find((s) => s.key === key);
    if (original) {
      onChangeSection(key, original.content, 'request');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-800 dark:bg-slate-900/60">
        <p className="text-xs text-slate-600 dark:text-slate-300">
          Pre-filled <strong>only</strong> from confirmed quotes. Unresolved fields say{' '}
          <code className="rounded bg-slate-200/80 px-1 py-0.5 text-[11px] dark:bg-slate-800">
            {TO_BE_CONFIRMED}
          </code>
          . Edits are labelled <strong>Added by you</strong>.
        </p>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Copy brief</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleDownloadMd}
            className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Download brief (.md)</span>
          </button>

          <button
            type="button"
            disabled={exportingPdf}
            onClick={handleDownloadPdf}
            className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <FileDown className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{exportingPdf ? 'Building PDF...' : 'Download brief (.pdf)'}</span>
          </button>
        </div>
      </div>

      {exportStatus && (
        <div
          role="status"
          className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200"
        >
          {exportStatus}
        </div>
      )}

      <div className="space-y-3">
        {sections.map((section) => {
          const isUnresolved = section.source === 'request' && section.content === TO_BE_CONFIRMED;
          const rows = Math.min(8, Math.max(2, section.content.split('\n').length));

          return (
            <div
              key={section.key}
              className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor={`brief-${section.key}`}
                  className="text-sm font-semibold text-slate-900 dark:text-white"
                >
                  {section.label}
                </label>

                <div className="flex flex-wrap items-center gap-2">
                  {section.source === 'user' ? (
                    <>
                      <StatusBadge status="user" />
                      {section.sourceChanged && (
                        <>
                          <StatusBadge status="unclear" labelOverride="Source changed" />
                          <button
                            type="button"
                            onClick={() => onAcceptNewExtracted(section.key)}
                            className="min-h-10 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100 focus-visible:outline-2 focus-visible:outline-amber-600 dark:border-amber-700 dark:bg-amber-950/50 dark:text-amber-200"
                          >
                            Use new extracted text
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => handleResetSection(section.key)}
                        className="inline-flex min-h-10 items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-sky-600 dark:text-slate-300 dark:hover:bg-slate-800"
                        title="Restore extracted text"
                      >
                        <RotateCcw className="h-3 w-3" aria-hidden="true" />
                        <span>Reset</span>
                      </button>
                    </>
                  ) : isUnresolved ? (
                    <StatusBadge status="missing" labelOverride="To be confirmed" />
                  ) : section.key === 'openItems' ? (
                    <StatusBadge
                      status={section.hasConfirmedData ? 'confirmed' : 'unclear'}
                      labelOverride={section.hasConfirmedData ? 'Resolved' : 'Open'}
                    />
                  ) : (
                    <StatusBadge status="confirmed" labelOverride="Client confirmed" />
                  )}
                </div>
              </div>

              <textarea
                id={`brief-${section.key}`}
                value={section.content}
                rows={rows}
                onChange={(e) => onChangeSection(section.key, e.target.value, 'user')}
                className={`w-full resize-y rounded-lg border p-2.5 text-sm leading-relaxed focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/25 dark:focus:border-sky-400 ${
                  isUnresolved
                    ? 'border-amber-200 bg-amber-50/40 italic text-slate-700 dark:border-amber-900/60 dark:bg-amber-950/20 dark:text-slate-300'
                    : 'border-slate-200 bg-slate-50/60 text-slate-800 dark:border-slate-700 dark:bg-slate-950/60 dark:text-slate-100'
                }`}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}
