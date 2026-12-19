import React, { useMemo, useRef } from 'react';
import {
  Play,
  Pause,
  StepForward,
  RotateCcw,
  Wrench,
  ExternalLink,
  Download,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import { ASSEMBLY_PRESETS } from '../../engine/presets';
import { AssemblyDiagnostic } from '../../engine/assembler8086';

interface AssemblyIDEProps {
  code: string;
  onCodeChange: (next: string) => void;
  presetId: string;
  onSelectPreset: (id: string) => void;
  onAssemble: () => void;
  onLaunchEmu8086: () => void;
  isRunning: boolean;
  onToggleRun: () => void;
  onStep: () => void;
  onReset: () => void;
  clockHz: number;
  onClockHzChange: (hz: number) => void;
  activeLine: number | null;
  diagnostics: AssemblyDiagnostic[];
  instructionCount: number;
  syncMessage: string | null;
  bridgeConnected: boolean;
}

const MNEMONIC_REGEX =
  /\b(MOV|XCHG|LEA|PUSH|POP|IN|OUT|ADD|ADC|SUB|SBB|INC|DEC|CMP|MUL|IMUL|DIV|NEG|AND|OR|XOR|NOT|TEST|SHL|SAL|SHR|SAR|ROL|ROR|RCL|RCR|JMP|JE|JZ|JNE|JNZ|JG|JA|JGE|JAE|JL|JB|JLE|JBE|JS|JNS|JO|JNO|LOOP|CALL|RET|NOP|HLT|INT|ORG|EQU|DB|DW|PROC|ENDP|END)\b/gi;
const REG_REGEX = /\b(AX|BX|CX|DX|AL|AH|BL|BH|CL|CH|DL|DH|SI|DI|BP|SP|CS|DS|SS|ES)\b/gi;

function highlightAsmLine(line: string): React.ReactNode {
  const commentIdx = line.indexOf(';');
  const codePart = commentIdx >= 0 ? line.slice(0, commentIdx) : line;
  const commentPart = commentIdx >= 0 ? line.slice(commentIdx) : '';

  if (codePart.trim().startsWith('#')) {
    return <span className="text-[#AF52DE] dark:text-[#C084FC] font-medium">{line}</span>;
  }

  // Tokenize code part cleanly
  const tokens = codePart.split(/(\s+|,|'[^']*'|"[^"]*")/g);

  return (
    <>
      {tokens.map((tok, idx) => {
        if (!tok) return null;
        if (tok.startsWith("'") || tok.startsWith('"')) {
          return (
            <span key={idx} className="text-[#1D7A36] dark:text-[#6EE78F]">
              {tok}
            </span>
          );
        }
        if (/^[A-Za-z_][\w]*:$/.test(tok)) {
          return (
            <span key={idx} className="text-[#FF9F0A] font-semibold">
              {tok}
            </span>
          );
        }
        if (MNEMONIC_REGEX.test(tok)) {
          MNEMONIC_REGEX.lastIndex = 0;
          return (
            <span key={idx} className="text-[#0071E3] dark:text-[#60A5FA] font-semibold">
              {tok}
            </span>
          );
        }
        if (REG_REGEX.test(tok)) {
          REG_REGEX.lastIndex = 0;
          return (
            <span key={idx} className="text-[#C81E1E] dark:text-[#F87171] font-medium">
              {tok}
            </span>
          );
        }
        if (/^(0x[0-9a-f]+|[0-9][0-9a-f]*h|[01_]+b|[0-9]+)$/i.test(tok)) {
          return (
            <span key={idx} className="text-[#9333EA] dark:text-[#D8B4FE]">
              {tok}
            </span>
          );
        }
        return <span key={idx}>{tok}</span>;
      })}
      {commentPart && (
        <span className="text-[#8E8E93] dark:text-[#71717A] italic">{commentPart}</span>
      )}
    </>
  );
}

export const AssemblyIDE: React.FC<AssemblyIDEProps> = React.memo(({
  code,
  onCodeChange,
  presetId,
  onSelectPreset,
  onAssemble,
  onLaunchEmu8086,
  isRunning,
  onToggleRun,
  onStep,
  onReset,
  clockHz,
  onClockHzChange,
  activeLine,
  diagnostics,
  instructionCount,
  syncMessage,
  bridgeConnected,
}) => {
  // Memoize syntax highlighting so 20Hz CPU ticks NEVER re-run 158 regex passes per frame!
  const highlightedLines = useMemo(
    () => code.split('\n').map((line) => highlightAsmLine(line)),
    [code],
  );
  const errorLineSet = useMemo(
    () => new Set(diagnostics.map((d) => d.lineNumber)),
    [diagnostics],
  );
  const clockPct = Math.round(((clockHz - 1) / 29) * 100);
  const preRef = useRef<HTMLDivElement>(null);

  const handleDownloadAsm = () => {
    const preset = ASSEMBLY_PRESETS.find((p) => p.id === presetId);
    const filename = preset?.filename || 'smart_parking.asm';
    const blob = new Blob([code], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleScroll = (e: React.UIEvent<HTMLTextAreaElement>) => {
    if (preRef.current) {
      preRef.current.scrollTop = e.currentTarget.scrollTop;
      preRef.current.scrollLeft = e.currentTarget.scrollLeft;
    }
  };

  return (
    <div className="flex flex-col gap-3 h-full">
      {/* Execution Transport Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-[#F5F3EC] dark:bg-[#13161E] border border-dashed border-[#1B1F27]/15 dark:border-[#F6F3EB]/16">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onToggleRun}
            className={`h-9 px-3 rounded-lg font-chalk-title text-[13px] font-bold flex items-center gap-1.5 transition-colors ${
              isRunning
                ? 'bg-[#FDE08D] text-[#191D26]'
                : 'bg-[#7CC4FA] hover:bg-[#93D0FB] text-[#13161D]'
            }`}
          >
            {isRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {isRunning ? 'Pause' : 'Run'}
          </button>

          <button
            type="button"
            onClick={onStep}
            title="Execute Single 8086 Instruction"
            className="h-9 px-2.5 rounded-lg bg-white dark:bg-[#1C212C] border border-dashed border-black/15 dark:border-[#F6F3EB]/20 font-chalk-title text-[12.5px] font-bold flex items-center gap-1 hover:bg-black/[0.03] dark:hover:bg-white/[0.06]"
          >
            <StepForward className="w-3.5 h-3.5" />
            Step
          </button>

          <button
            type="button"
            onClick={onReset}
            title="Reset 8086 CPU & Registers"
            className="h-9 w-9 rounded-lg bg-white dark:bg-[#1A1B20] border border-black/[0.08] dark:border-white/[0.08] flex items-center justify-center hover:bg-black/[0.03] dark:hover:bg-white/[0.06]"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Sleek Custom Studio Clock Speed Control */}
        <div className="flex items-center gap-2.5 flex-1 sm:flex-initial justify-end min-w-[175px]">
          <span className="font-chalk-title text-[12px] font-bold text-[#6E6E73] dark:text-[#B4B0A4] shrink-0">
            Clock
          </span>
          <input
            type="range"
            min={1}
            max={30}
            value={clockHz}
            aria-label="Virtual 8086 Clock Frequency"
            onChange={(e) => onClockHzChange(Number(e.target.value))}
            className="clock-slider flex-1 sm:w-24 max-w-[150px]"
            style={{
              background: `linear-gradient(to right, #7BE3B5 0%, #7CC4FA ${clockPct}%, rgba(148,163,184,0.22) ${clockPct}%, rgba(148,163,184,0.22) 100%)`,
            }}
          />
          <span className="font-chalk-data text-[12px] font-bold px-2 py-0.5 rounded-md bg-black/[0.05] dark:bg-white/[0.08] text-[#1D1D1F] dark:text-[#F4F1E8] min-w-[44px] text-center shrink-0">
            {clockHz}Hz
          </span>
        </div>
      </div>

      {/* Preset Selector & File Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <select
          value={presetId}
          aria-label="Select 8086 Assembly Preset"
          onChange={(e) => onSelectPreset(e.target.value)}
          className="h-9 px-2.5 rounded-lg bg-white dark:bg-[#1A1B20] border border-black/[0.08] dark:border-white/[0.09] text-[12px] font-mono font-medium text-[#1D1D1F] dark:text-[#F5F5F7] focus:outline-none focus:ring-2 focus:ring-[#0071E3]"
        >
          {ASSEMBLY_PRESETS.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onAssemble}
            className="h-9 px-2.5 rounded-lg bg-[#7BE3B5]/20 hover:bg-[#7BE3B5]/30 text-[#146C2E] dark:text-[#7BE3B5] border border-dashed border-[#7BE3B5]/45 font-chalk-title text-[12.5px] font-bold flex items-center gap-1.5 transition-colors"
          >
            <Wrench className="w-3.5 h-3.5" />
            Assemble
          </button>

          <button
            type="button"
            onClick={onLaunchEmu8086}
            title={
              bridgeConnected
                ? 'Save code & open directly in auto-detected emu8086.exe'
                : 'Connect live bridge & launch auto-detected emu8086.exe with this code'
            }
            className="h-9 px-2.5 rounded-lg bg-[#7CC4FA]/15 hover:bg-[#7CC4FA]/25 text-[#0071E3] dark:text-[#7CC4FA] border border-dashed border-[#7CC4FA]/40 font-chalk-title text-[12.5px] font-bold flex items-center gap-1.5 transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Run in emu8086</span>
            <span className="sm:hidden">emu8086</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadAsm}
            title="Download .asm source"
            className="h-9 w-9 rounded-lg bg-white dark:bg-[#1A1B20] border border-black/[0.08] dark:border-white/[0.09] flex items-center justify-center hover:bg-black/[0.03] dark:hover:bg-white/[0.06]"
          >
            <Download className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Dual-Layer Syntax-Highlighted Editor */}
      <div className="relative flex-1 min-h-[260px] sm:min-h-[340px] max-h-[470px] rounded-xl overflow-hidden border border-black/[0.08] dark:border-white/[0.08] bg-[#FAFAFC] dark:bg-[#0C0D10] font-mono text-[12px] leading-[21px]">
        {/* Highlighted Underlay */}
        <div
          ref={preRef}
          aria-hidden="true"
          className="absolute inset-0 overflow-hidden pointer-events-none py-2.5"
        >
          {highlightedLines.map((rendered, i) => {
            const lineNum = i + 1;
            const isExec = activeLine === lineNum;
            const hasErr = errorLineSet.has(lineNum);
            return (
              <div
                key={i}
                className={`flex whitespace-pre px-2 ${
                  hasErr
                    ? 'bg-[#FF3B30]/15'
                    : isExec
                    ? 'bg-[#0071E3]/15 dark:bg-[#0071E3]/25'
                    : ''
                }`}
              >
                <span
                  className={`w-8 pr-2.5 text-right select-none shrink-0 text-[11px] ${
                    isExec
                      ? 'text-[#0071E3] font-bold'
                      : hasErr
                      ? 'text-[#FF3B30] font-bold'
                      : 'text-[#9CA3AF] dark:text-[#52525B]'
                  }`}
                >
                  {lineNum}
                </span>
                <span className="flex-1">{rendered || ' '}</span>
              </div>
            );
          })}
        </div>

        {/* Interactive Transparent Textarea Overlay */}
        <textarea
          value={code}
          onChange={(e) => onCodeChange(e.target.value)}
          onScroll={handleScroll}
          spellCheck={false}
          autoCapitalize="off"
          autoComplete="off"
          autoCorrect="off"
          aria-label="8086 Assembly Code Editor"
          className="absolute inset-0 w-full h-full resize-none bg-transparent text-transparent caret-[#0071E3] font-mono text-[12px] leading-[21px] py-2.5 pl-[40px] pr-3 whitespace-pre overflow-auto focus:outline-none selection:bg-[#0071E3]/25"
        />
      </div>

      {/* Diagnostics / Status Footer */}
      {diagnostics.length > 0 ? (
        <div className="rounded-xl bg-[#FF8B7B]/15 border border-dashed border-[#FF8B7B]/45 p-2.5 text-[12px] text-[#C81E1E] dark:text-[#FF8B7B] space-y-1 max-h-28 overflow-auto">
          {diagnostics.map((d, i) => (
            <div key={i} className="flex items-start gap-1.5 font-mono">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>
                Line {d.lineNumber}: {d.message}
              </span>
            </div>
          ))}
        </div>
      ) : (
        <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#7BE3B5]/14 border border-dashed border-[#7BE3B5]/35 font-chalk-title text-[12.5px] text-[#146C2E] dark:text-[#7BE3B5]">
          <div className="flex items-center gap-1.5 font-bold">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            <span>Assembled cleanly · {instructionCount} instructions</span>
          </div>
          {syncMessage && <span className="font-mono text-[10.5px] truncate">{syncMessage}</span>}
        </div>
      )}
    </div>
  );
});

