import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Printer, FileDown, Trash2, PlusCircle, FileText, Check, Sparkles } from 'lucide-react';
import katex from 'katex';
import { SolverResult } from '../../solvers/types';
import { KatexBlock } from './KatexBlock';

export interface AcademicMeta {
  university: string;
  faculty: string;
  course: string;
  instructor: string;
  studentName: string;
  studentId: string;
  date: string;
}

interface AcademicPaperProps {
  meta: AcademicMeta;
  onMetaChange: (next: AcademicMeta) => void;
  currentResult: SolverResult;
  packet: SolverResult[];
  onAddToPacket: () => void;
  onLoadSamplePacket?: () => void;
  onRemoveFromPacket: (id: string) => void;
  onClearPacket: () => void;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderLatexHtml(latex: string): string {
  try {
    return katex.renderToString(latex, { displayMode: true, throwOnError: false, strict: false });
  } catch {
    return escapeHtml(latex);
  }
}

function buildStandaloneHtml(meta: AcademicMeta, items: SolverResult[], crestDataUrl?: string): string {
  const questionsHtml = items
    .map((item, idx) => {
      const givenHtml = item.givenSummary
        .map((g) => `<li>${escapeHtml(g)}</li>`)
        .join('');

      const stepsHtml = item.steps
        .map((st) => {
          const latexBlock = st.latex ? `<div class="math">${renderLatexHtml(st.latex)}</div>` : '';
          const codeBlock = st.code ? `<pre class="code-box">${escapeHtml(st.code)}</pre>` : '';
          const tableBlock = st.table
            ? `<table class="data-table"><thead><tr>${st.table.headers
                .map((h) => `<th>${escapeHtml(h)}</th>`)
                .join('')}</tr></thead><tbody>${st.table.rows
                .map((r) => `<tr>${r.map((c) => `<td>${escapeHtml(c)}</td>`).join('')}</tr>`)
                .join('')}</tbody></table>`
            : '';

          return `<div class="step">
            <h4>${escapeHtml(st.heading)}</h4>
            <p>${escapeHtml(st.explanation)}</p>
            ${latexBlock}
            ${codeBlock}
            ${tableBlock}
          </div>`;
        })
        .join('');

      const finalLatex = item.finalAnswerLatex
        ? `<div class="math">${renderLatexHtml(item.finalAnswerLatex)}</div>`
        : `<p><strong>${escapeHtml(item.finalAnswerText)}</strong></p>`;

      return `<section class="question-block">
        <div class="q-header">
          <span class="q-badge">Problem ${idx + 1} · ${escapeHtml(item.sheetRef)}</span>
          <span class="q-cat">${escapeHtml(item.categoryLabel)}</span>
        </div>
        <h3>${escapeHtml(item.problemTitle)}</h3>
        <div class="given-box"><strong>Given:</strong><ul>${givenHtml}</ul></div>
        ${stepsHtml}
        <div class="final-box">
          <div class="final-label">Final Answer — ${escapeHtml(item.finalAnswerTitle)}</div>
          ${finalLatex}
        </div>
      </section>`;
    })
    .join('\n');

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<title>${escapeHtml(meta.course)} — ${escapeHtml(meta.studentName)}</title>
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.css" />
<style>
  @page { size: A4 portrait; margin: 10mm 12mm 12mm 12mm; }
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Inter, sans-serif; color: #111827; background: #fff; margin: 0; padding: 16px; line-height: 1.45; }
  @media print { body { padding: 0; } }
  .paper { max-width: 210mm; margin: 0 auto; }
  .letterhead { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #111827; padding-bottom: 10px; margin-bottom: 12px; }
  .lh-left h1 { margin: 0; font-size: 15.5pt; letter-spacing: -0.02em; }
  .lh-left p { margin: 2px 0; font-size: 9.5pt; color: #374151; }
  .meta-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 5px 16px; background: #f8fafc; border: 1px solid #e5e7eb; border-radius: 8px; padding: 8px 12px; font-size: 9pt; margin-bottom: 12px; }
  .question-block { border: 1px solid #d1d5db; border-radius: 10px; padding: 12px 14px; margin-bottom: 14px; break-inside: auto; }
  .q-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 5px; font-size: 8.5pt; color: #4b5563; break-after: avoid; }
  .q-badge { font-weight: 700; color: #0071e3; text-transform: uppercase; letter-spacing: 0.04em; }
  .question-block h3 { margin: 0 0 8px 0; font-size: 11pt; break-after: avoid; }
  .given-box { background: #f9fafb; border-left: 3px solid #0071e3; padding: 8px 12px; font-size: 9.5pt; margin-bottom: 12px; }
  .given-box ul { margin: 4px 0 0 16px; padding: 0; }
  .step { margin-bottom: 12px; break-inside: avoid; }
  .step h4 { margin: 0 0 4px 0; font-size: 10pt; color: #111827; }
  .step p { margin: 0 0 6px 0; font-size: 9.5pt; color: #374151; }
  .code-box { background: #f3f4f6; border: 1px solid #e5e7eb; border-radius: 6px; padding: 8px 10px; font-family: "JetBrains Mono", Consolas, monospace; font-size: 9pt; overflow-x: auto; }
  .data-table { width: 100%; border-collapse: collapse; font-size: 8.8pt; margin-top: 6px; }
  .data-table th, .data-table td { border: 1px solid #d1d5db; padding: 5px 8px; text-align: left; font-family: "JetBrains Mono", Consolas, monospace; }
  .data-table th { background: #f3f4f6; font-family: inherit; font-weight: 600; }
  .final-box { margin-top: 12px; border: 1.5px solid #111827; background: #f8fafc; border-radius: 8px; padding: 10px 14px; break-inside: avoid; }
  .final-label { font-size: 8.5pt; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: #0071e3; margin-bottom: 4px; }
  .footer { border-top: 1px solid #e5e7eb; padding-top: 8px; margin-top: 18px; display: flex; justify-content: space-between; font-size: 8.5pt; color: #6b7280; }
</style>
</head>
<body>
  <div class="paper">
    <header class="letterhead">
      <div style="display:flex;align-items:center;gap:14px;">
        ${crestDataUrl ? `<img src="${crestDataUrl}" alt="University Crest" style="width:54px;height:54px;object-fit:contain;" />` : ''}
        <div class="lh-left">
          <h1>${escapeHtml(meta.university)}</h1>
          <p>${escapeHtml(meta.faculty)} · ${escapeHtml(meta.course)}</p>
        </div>
      </div>
      <div style="text-align:right;font-size:9pt;color:#4b5563;">
        <div><strong>Instructor:</strong> ${escapeHtml(meta.instructor)}</div>
        <div><strong>Date:</strong> ${escapeHtml(meta.date)}</div>
      </div>
    </header>
    <div class="meta-grid">
      <div><strong>Students:</strong> ${escapeHtml(meta.studentName)}</div>
      <div><strong>Student IDs:</strong> ${escapeHtml(meta.studentId || '—')}</div>
      <div><strong>Course Code:</strong> ${escapeHtml(meta.course)}</div>
      <div><strong>Solutions Included:</strong> ${items.length} Problem(s)</div>
    </div>
    ${questionsHtml}
    <footer class="footer">
      <span>Generated by Park86 Studio — Intel 8086 Academic Suite</span>
      <span>${escapeHtml(meta.university)} · ${escapeHtml(meta.course)}</span>
    </footer>
  </div>
</body>
</html>`;
}

export const AcademicPaper: React.FC<AcademicPaperProps> = ({
  meta,
  onMetaChange,
  currentResult,
  packet,
  onAddToPacket,
  onLoadSamplePacket,
  onRemoveFromPacket,
  onClearPacket,
}) => {
  const [justAdded, setJustAdded] = useState(false);
  const itemsToRender = packet.length > 0 ? packet : [currentResult];

  const handleAddClick = () => {
    onAddToPacket();
    setJustAdded(true);
    window.setTimeout(() => setJustAdded(false), 1400);
  };

  const handlePrintPdf = () => {
    window.print();
  };

  const handleDownloadHtml = async () => {
    // Embed Park86 emblem inline as Base64 so the standalone .html sheet works completely offline
    let crestDataUrl: string | undefined;
    try {
      const resp = await fetch('/park86-icon.png');
      if (resp.ok) {
        const blob = await resp.blob();
        crestDataUrl = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : '');
          reader.readAsDataURL(blob);
        });
      }
    } catch {
      crestDataUrl = undefined;
    }

    const html = buildStandaloneHtml(meta, itemsToRender, crestDataUrl);
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `8086_Solutions_${meta.studentName.replace(/\s+/g, '_') || 'Park86'}.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="academic-paper-wrap flex flex-col gap-4">
      {/* Action Bar & Editable Letterhead Controls (Hidden in Print) */}
      <div className="no-print surface-card p-4 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-[14px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7] flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#0071E3]" />
              A4 Solution Sheet &amp; Vector PDF Builder
            </h3>
            <p className="text-[11.5px] text-[#6E6E73] dark:text-[#A1A1AA]">
              {packet.length > 0
                ? `Packet contains ${packet.length} queued problem(s). Ready for A4 vector PDF export.`
                : 'Showing live preview of active problem. Click "Add to PDF Packet" to bundle multiple questions.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onLoadSamplePacket && (
              <button
                type="button"
                onClick={onLoadSamplePacket}
                title="Load a ready-to-export multi-problem sample packet (Protected-Mode + Stack Trace)"
                className="min-h-[40px] px-3 rounded-xl bg-[#FDE08D]/20 hover:bg-[#FDE08D]/35 text-[#92400E] dark:text-[#FDE08D] border border-dashed border-[#FDE08D]/50 text-[12.5px] font-bold flex items-center gap-1.5 transition-colors"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Sample Packet
              </button>
            )}

            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={handleAddClick}
              className={`min-h-[40px] px-3.5 rounded-xl border border-dashed text-[12.5px] font-bold flex items-center gap-1.5 transition-all ${
                justAdded
                  ? 'bg-[#7BE3B5] text-[#13161D] border-[#7BE3B5] shadow-sm'
                  : 'bg-[#7BE3B5]/16 hover:bg-[#7BE3B5]/26 text-[#146C2E] dark:text-[#7BE3B5] border-[#7BE3B5]/45'
              }`}
            >
              {justAdded ? <Check className="w-4 h-4" /> : <PlusCircle className="w-4 h-4" />}
              {justAdded ? 'Added!' : 'Add to PDF Packet'}
            </motion.button>

            <button
              type="button"
              onClick={handlePrintPdf}
              className="min-h-[40px] px-4 rounded-xl bg-[#0071E3] hover:bg-[#0077ED] text-white text-[12.5px] font-bold flex items-center gap-1.5 shadow-sm transition-colors"
            >
              <Printer className="w-4 h-4" />
              Export A4 PDF
            </button>

            <button
              type="button"
              onClick={handleDownloadHtml}
              className="min-h-[40px] px-3 rounded-xl bg-black/[0.05] dark:bg-white/[0.08] hover:bg-black/[0.09] dark:hover:bg-white/[0.12] text-[#1D1D1F] dark:text-[#F4F1E8] text-[12px] font-bold flex items-center gap-1.5 transition-colors"
            >
              <FileDown className="w-4 h-4" />
              .HTML Sheet
            </button>
          </div>
        </div>

        {/* Editable Institution & Student Metadata */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-black/[0.06] dark:border-white/[0.07]">
          <label className="text-[11px] font-medium text-[#6E6E73] dark:text-[#A1A1AA]">
            University / Institution
            <input
              type="text"
              value={meta.university}
              onChange={(e) => onMetaChange({ ...meta, university: e.target.value })}
              className="mt-1 w-full h-9 px-2.5 rounded-lg bg-[#F5F5F7] dark:bg-[#0D0E12] border border-black/[0.08] dark:border-white/[0.09] text-[12.5px] text-[#1D1D1F] dark:text-[#F5F5F7] focus:outline-none focus:ring-2 focus:ring-[#0071E3]"
            />
          </label>
          <label className="text-[11px] font-medium text-[#6E6E73] dark:text-[#A1A1AA]">
            Course / Subject
            <input
              type="text"
              value={meta.course}
              onChange={(e) => onMetaChange({ ...meta, course: e.target.value })}
              className="mt-1 w-full h-9 px-2.5 rounded-lg bg-[#F5F5F7] dark:bg-[#0D0E12] border border-black/[0.08] dark:border-white/[0.09] text-[12.5px] text-[#1D1D1F] dark:text-[#F5F5F7] focus:outline-none focus:ring-2 focus:ring-[#0071E3]"
            />
          </label>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <label className="text-[11px] font-medium text-[#6E6E73] dark:text-[#A1A1AA]">
            Student Name(s)
            <input
              type="text"
              value={meta.studentName}
              onChange={(e) => onMetaChange({ ...meta, studentName: e.target.value })}
              className="mt-1 w-full h-9 px-2.5 rounded-lg bg-[#F5F5F7] dark:bg-[#0D0E12] border border-black/[0.08] dark:border-white/[0.09] text-[12.5px] text-[#1D1D1F] dark:text-[#F5F5F7] focus:outline-none focus:ring-2 focus:ring-[#0071E3]"
            />
          </label>
          <label className="text-[11px] font-medium text-[#6E6E73] dark:text-[#A1A1AA]">
            Student ID(s)
            <input
              type="text"
              placeholder="e.g. 202600123"
              value={meta.studentId}
              onChange={(e) => onMetaChange({ ...meta, studentId: e.target.value })}
              className="mt-1 w-full h-9 px-2.5 rounded-lg bg-[#F5F5F7] dark:bg-[#0D0E12] border border-black/[0.08] dark:border-white/[0.09] text-[12.5px] text-[#1D1D1F] dark:text-[#F5F5F7] focus:outline-none focus:ring-2 focus:ring-[#0071E3]"
            />
          </label>
          <label className="text-[11px] font-medium text-[#6E6E73] dark:text-[#A1A1AA]">
            Instructor / Date
            <input
              type="text"
              value={meta.instructor}
              onChange={(e) => onMetaChange({ ...meta, instructor: e.target.value })}
              className="mt-1 w-full h-9 px-2.5 rounded-lg bg-[#F5F5F7] dark:bg-[#0D0E12] border border-black/[0.08] dark:border-white/[0.09] text-[12.5px] text-[#1D1D1F] dark:text-[#F5F5F7] focus:outline-none focus:ring-2 focus:ring-[#0071E3]"
            />
          </label>
        </div>

        {/* Packet Queue Pills */}
        {packet.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-black/[0.06] dark:border-white/[0.07]">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#6E6E73] dark:text-[#A1A1AA]">
              PDF Packet ({packet.length}):
            </span>
            {packet.map((item, idx) => (
              <span
                key={item.id}
                className="inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-1 rounded-full bg-[#0071E3]/10 text-[#0071E3] text-[11.5px] font-medium"
              >
                <span>
                  #{idx + 1} {item.sheetRef}
                </span>
                <button
                  type="button"
                  onClick={() => onRemoveFromPacket(item.id)}
                  aria-label={`Remove ${item.sheetRef}`}
                  className="w-4 h-4 rounded-full hover:bg-[#0071E3]/20 flex items-center justify-center text-[11px]"
                >
                  ×
                </button>
              </span>
            ))}
            <button
              type="button"
              onClick={onClearPacket}
              className="ml-auto text-[11px] text-[#FF3B30] hover:underline flex items-center gap-1"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear Packet
            </button>
          </div>
        )}
      </div>

      {/* Live A4 Academic Paper Surface (Pure White Print-Ready WYSIWYG Sheet — Formal Academic Typography) */}
      <article
        style={{ fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Inter, Roboto, sans-serif", letterSpacing: 'normal' }}
        className="academic-print-root bg-white text-[#111827] rounded-2xl border border-black/[0.09] shadow-apple-lg p-6 sm:p-8"
      >
        {/* University Letterhead */}
        <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 pb-4 border-b-2 border-[#111827]">
          <div className="flex items-center gap-3.5">
            <img
              src="/logo.svg"
              alt="Park86 Studio Emblem"
              className="w-14 h-14 object-contain shrink-0"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).style.display = 'none';
              }}
            />
            <div>
              <h1 className="text-[18px] sm:text-[20px] font-bold tracking-tight text-[#111827]">
                {meta.university}
              </h1>
              <p className="text-[12.5px] font-medium text-[#374151]">{meta.faculty}</p>
              <p className="text-[11.5px] text-[#0071E3] font-semibold mt-0.5">{meta.course}</p>
            </div>
          </div>
          <div className="text-right text-[11.5px] text-[#374151] leading-relaxed shrink-0">
            <div>
              <span className="font-semibold text-[#111827]">Instructor:</span> {meta.instructor}
            </div>
            <div>
              <span className="font-semibold text-[#111827]">Date:</span> {meta.date}
            </div>
          </div>
        </header>

        {/* Student Metadata Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 my-4 px-3.5 py-2.5 rounded-xl bg-[#F8FAFC] border border-[#E5E7EB] text-[11.5px]">
          <div>
            <span className="text-[#6B7280] block text-[10px] uppercase font-semibold">Students</span>
            <strong className="text-[#111827]">{meta.studentName}</strong>
          </div>
          <div>
            <span className="text-[#6B7280] block text-[10px] uppercase font-semibold">Student IDs</span>
            <strong className="font-mono text-[#111827]">{meta.studentId || '—'}</strong>
          </div>
          <div>
            <span className="text-[#6B7280] block text-[10px] uppercase font-semibold">Submission</span>
            <strong className="text-[#111827]">
              {packet.length > 0 ? `Packet (${packet.length} Qs)` : 'Single Solution'}
            </strong>
          </div>
          <div>
            <span className="text-[#6B7280] block text-[10px] uppercase font-semibold">Standard</span>
            <strong className="text-[#111827]">Intel 8086 / x86</strong>
          </div>
        </div>

        {/* Rendered Problem Blocks (Instant Zero-Lag Rendering) */}
        <div className="space-y-6">
          {itemsToRender.map((item, idx) => (
            <section
              key={item.id}
              className="academic-question-block rounded-xl border border-[#D1D5DB] p-4 sm:p-5 bg-white"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 mb-3 border-b border-[#E5E7EB]">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#0071E3]">
                  Problem {idx + 1} · {item.sheetRef}
                </span>
                <span className="text-[11px] font-medium text-[#4B5563]">
                  {item.categoryLabel}
                </span>
              </div>

              <h2 className="text-[14.5px] font-bold text-[#111827] mb-3">{item.problemTitle}</h2>

              {/* Given Box */}
              <div className="rounded-lg bg-[#F9FAFB] border-l-[3px] border-[#0071E3] px-3.5 py-2.5 mb-4 text-[12px]">
                <div className="font-semibold text-[#111827] mb-1">Given Parameters:</div>
                <ul className="list-disc list-inside space-y-0.5 text-[#374151]">
                  {item.givenSummary.map((line, i) => (
                    <li key={i}>{line}</li>
                  ))}
                </ul>
              </div>

              {/* Step-by-step Blocks */}
              <div className="space-y-4">
                {item.steps.map((step, sIdx) => (
                  <div key={sIdx} className="academic-step-card">
                    <h3 className="text-[12.5px] font-bold text-[#111827] mb-1">{step.heading}</h3>
                    <p className="text-[12px] text-[#374151] leading-relaxed mb-1.5">
                      {step.explanation}
                    </p>
                    {step.latex && (
                      <div className="my-2 px-3 py-2 rounded-lg bg-[#F8FAFC] border border-[#E5E7EB] overflow-x-auto">
                        <KatexBlock latex={step.latex} />
                      </div>
                    )}
                    {step.code && (
                      <pre className="my-2 px-3 py-2.5 rounded-lg bg-[#F3F4F6] border border-[#E5E7EB] font-mono text-[11.5px] text-[#111827] overflow-x-auto whitespace-pre">
                        {step.code}
                      </pre>
                    )}
                    {step.table && (
                      <div className="my-2 overflow-x-auto">
                        <table className="w-full border-collapse text-[11.5px]">
                          <thead>
                            <tr className="bg-[#F3F4F6]">
                              {step.table.headers.map((h, hi) => (
                                <th
                                  key={hi}
                                  className="border border-[#D1D5DB] px-2.5 py-1.5 text-left font-semibold text-[#111827]"
                                >
                                  {h}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {step.table.rows.map((row, ri) => (
                              <tr key={ri} className="even:bg-[#FAFAFB]">
                                {row.map((cell, ci) => (
                                  <td
                                    key={ci}
                                    className="border border-[#D1D5DB] px-2.5 py-1.5 font-mono text-[11px] text-[#1F2937]"
                                  >
                                    {cell}
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {/* Boxed Final Answer */}
              <div className="academic-final-box mt-4 rounded-xl border-2 border-[#111827] bg-[#F8FAFC] px-4 py-3 overflow-x-auto">
                <div className="text-[10.5px] font-bold uppercase tracking-wider text-[#0071E3] mb-1">
                  Final Answer — {item.finalAnswerTitle}
                </div>
                {item.finalAnswerLatex ? (
                  <KatexBlock latex={item.finalAnswerLatex} />
                ) : (
                  <p className="font-mono text-[12.5px] font-bold text-[#111827]">
                    {item.finalAnswerText}
                  </p>
                )}
              </div>
            </section>
          ))}
        </div>

        {/* Academic Print Footer */}
        <footer className="academic-page-footer mt-6 pt-3 border-t border-[#E5E7EB] flex items-center justify-between text-[10.5px] text-[#6B7280]">
          <span>Park86 Studio · Intel 8086 Academic Solution Sheet</span>
          <span>
            {meta.university} · {meta.course}
          </span>
        </footer>
      </article>
    </div>
  );
};

