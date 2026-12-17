import { jsPDF } from 'jspdf';
import { TO_BE_CONFIRMED } from '../engine/briefBuilder';
import type {
  BriefSection,
  ChecklistItem,
  ClientReply,
  Item,
  ProposedChange,
  QuestionItem,
} from '../engine/types';
import { validateAllEvidence } from '../engine/validator';

export interface ExportPackageInput {
  originalText: string;
  items: Item[];
  brief: BriefSection[];
  checklist: ChecklistItem[];
  questions: QuestionItem[];
  replies?: ClientReply[];
  proposals?: ProposedChange[];
  date?: Date;
}

export function getExportDateString(date: Date = new Date()): string {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function getExportFileName(ext: 'md' | 'pdf', date: Date = new Date()): string {
  return `briefready-brief-${getExportDateString(date)}.${ext}`;
}

function buildSourcesMap(originalText: string, replies: ClientReply[] = []): Record<string, string> {
  const map: Record<string, string> = { request: originalText };
  for (const r of replies) {
    map[r.id] = r.text;
  }
  return map;
}

/**
 * Builds the complete evidence-verified Markdown export package.
 * Unresolved brief sections and open items explicitly state "To be confirmed",
 * and any item failing the Evidence Lock is excluded from quoted evidence.
 */
export function buildMarkdownPackage(input: ExportPackageInput): string {
  const {
    originalText,
    items,
    brief,
    checklist,
    questions,
    replies = [],
    proposals = [],
    date = new Date(),
  } = input;

  const sourcesMap = buildSourcesMap(originalText, replies);
  const verifiedItems = validateAllEvidence(items, originalText, sourcesMap).filter(
    (it) => !it.evidenceFlag,
  );

  const lines: string[] = [
    `# BriefReady Project Brief (${getExportDateString(date)})`,
    '',
    '> "Nothing is confirmed unless the client actually said it."',
    '',
    '## Original Request (Quoted)',
    '',
    ...originalText
      .split(/\r?\n/)
      .map((line) => `> ${line}`),
    '',
    '## Draft Brief',
    '',
  ];

  for (const sec of brief) {
    const tag = sec.source === 'user' ? ' [Added by you]' : '';
    const body = sec.content.trim() || TO_BE_CONFIRMED;
    lines.push(`### ${sec.label}${tag}`);
    lines.push(body);
    lines.push('');
  }

  lines.push('## Open Items (To be confirmed)');
  lines.push('');
  const unresolved = verifiedItems.filter((it) => it.status === 'unclear' || it.status === 'missing');
  if (unresolved.length === 0) {
    lines.push('None — all tracked items confirmed.');
  } else {
    for (const it of unresolved) {
      if (it.quote) {
        lines.push(`- **${it.title}** ("${it.quote}") — ${TO_BE_CONFIRMED}. ${it.reason}`);
      } else {
        lines.push(`- **${it.title}** — ${TO_BE_CONFIRMED}. ${it.reason}`);
      }
    }
  }
  lines.push('');

  lines.push('## Checklist');
  lines.push('');
  if (checklist.length === 0) {
    lines.push('- [ ] No checklist items.');
  } else {
    for (const chk of checklist) {
      const box = chk.checked ? '[x]' : '[ ]';
      const tags: string[] = [];
      if (chk.source === 'user') tags.push('Added by you');
      if (chk.resolvedByReply) tags.push('Resolved by reply');
      const suffix = tags.length > 0 ? ` (${tags.join(', ')})` : '';
      lines.push(`- ${box} ${chk.text}${suffix}`);
    }
  }
  lines.push('');

  lines.push('## Client Questions');
  lines.push('');
  if (questions.length === 0) {
    lines.push('No open client questions.');
  } else {
    questions.forEach((q, idx) => {
      const sendFirst = idx < 5 ? ' [Send first]' : '';
      const statusTag = q.answered ? ' [Answered]' : '';
      const userTag = q.source === 'user' ? ' [Added by you]' : '';
      lines.push(`${idx + 1}. **[${q.priority}]${sendFirst}${statusTag}${userTag}** ${q.question}`);
      if (q.answered && q.answerQuote) {
        lines.push(`   - Answer quote: "${q.answerQuote}"`);
      }
    });
  }
  lines.push('');

  if (replies.length > 0 || proposals.length > 0) {
    lines.push('## Client Replies & Resolved Changes');
    lines.push('');
    for (const r of replies) {
      lines.push(`### ${r.label} (${r.createdAt})`);
      for (const line of r.text.split(/\r?\n/)) {
        lines.push(`> ${line}`);
      }
      lines.push('');
    }
    const resolvedProposals = proposals.filter((p) => p.resolution !== 'pending');
    if (resolvedProposals.length > 0) {
      lines.push('### Proposal Decisions');
      for (const p of resolvedProposals) {
        const verifiedQuote =
          sourcesMap[p.replyId]?.slice(p.start, p.end) === p.quote ? `"${p.quote}"` : '(quote unverified)';
        lines.push(`- **${p.title}** — Resolution: \`${p.resolution}\` (${verifiedQuote})`);
      }
      lines.push('');
    }
  }

  return lines.join('\n').trim() + '\n';
}

/**
 * Generates a clean multi-page PDF document in the browser using jsPDF,
 * containing the exact same evidence-verified package content.
 */
export function buildPdfDocument(input: ExportPackageInput): jsPDF {
  const markdown = buildMarkdownPackage(input);
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 44;
  const maxWidth = pageWidth - margin * 2;
  let y = margin;

  const ensureSpace = (lineHeight: number) => {
    if (y + lineHeight > pageHeight - margin) {
      doc.addPage();
      y = margin;
    }
  };

  for (const rawLine of markdown.split('\n')) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      y += 8;
      continue;
    }

    if (trimmed.startsWith('# ')) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(16);
      const wrapped = doc.splitTextToSize(trimmed.slice(2), maxWidth) as string[];
      for (const w of wrapped) {
        ensureSpace(22);
        doc.text(w, margin, y);
        y += 20;
      }
      y += 4;
    } else if (trimmed.startsWith('## ')) {
      y += 4;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(13);
      const wrapped = doc.splitTextToSize(trimmed.slice(3), maxWidth) as string[];
      for (const w of wrapped) {
        ensureSpace(18);
        doc.text(w, margin, y);
        y += 17;
      }
      y += 2;
    } else if (trimmed.startsWith('### ')) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      const wrapped = doc.splitTextToSize(trimmed.slice(4), maxWidth) as string[];
      for (const w of wrapped) {
        ensureSpace(15);
        doc.text(w, margin, y);
        y += 14;
      }
    } else {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
      const cleanLine = trimmed.replace(/\*\*/g, '').replace(/`/g, '');
      const wrapped = doc.splitTextToSize(cleanLine, maxWidth) as string[];
      for (const w of wrapped) {
        ensureSpace(14);
        doc.text(w, margin, y);
        y += 13;
      }
    }
  }

  return doc;
}

export function triggerTextDownload(filename: string, content: string, mimeType = 'text/markdown;charset=utf-8'): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
