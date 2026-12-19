import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  MapPin,
  ShieldCheck,
  Flag,
  Repeat,
  Layers,
  Cpu,
  Sparkles,
  BookOpen,
  Network,
  Calculator,
} from 'lucide-react';
import { SolverCategoryId, SolverResult } from '../../solvers/types';
import {
  REAL_MODE_PRESETS,
  RealModeInput,
  solveRealMode,
} from '../../solvers/realModeSolver';
import {
  PROTECTED_MODE_PRESETS,
  ProtectedModeInput,
  solveProtectedMode,
} from '../../solvers/protectedModeSolver';
import {
  AluOperation,
  FLAGS_OVERFLOW_PRESETS,
  FlagsOverflowInput,
  solveFlagsOverflow,
} from '../../solvers/flagsOverflowSolver';
import {
  SHIFT_ROTATE_PRESETS,
  ShiftRotateInput,
  ShiftRotateOp,
  solveShiftRotate,
} from '../../solvers/shiftRotateSolver';
import {
  STACK_TRACE_PRESETS,
  StackTraceInput,
  solveStackTrace,
} from '../../solvers/stackTraceSolver';
import {
  DECODER_PRESETS,
  DecoderInput,
  solveDecoder,
} from '../../solvers/decoderSolver';
import { AcademicMeta, AcademicPaper } from './AcademicPaper';
import { SystemLogicView } from './SystemLogicView';
import { ProgramGuideView } from './ProgramGuideView';
import { ChalkSparkle, ChalkUnderline } from '../ChalkAccents';

type AcademicSubTab = 'solver' | 'architecture' | 'guide';

interface SolverWorkspaceProps {
  packet: SolverResult[];
  onAddToPacket: (result: SolverResult) => void;
  onAddManyToPacket?: (results: SolverResult[]) => void;
  onRemoveFromPacket: (id: string) => void;
  onClearPacket: () => void;
}

const CATEGORIES: Array<{
  id: SolverCategoryId;
  label: string;
  sheets: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { id: 'realMode', label: 'Real-Mode Addressing', sheets: 'Segment:Offset → 20-Bit PA', icon: MapPin },
  { id: 'protectedMode', label: 'Protected-Mode G=0/1', sheets: 'Selector & Descriptor Range', icon: ShieldCheck },
  { id: 'flagsOverflow', label: 'Flags & Signed Overflow', sheets: 'CF, PF, AF, ZF, SF, OF', icon: Flag },
  { id: 'shiftRotate', label: 'Shift & Rotate Tracer', sheets: 'SHL, SHR, SAR, ROL, ROR', icon: Repeat },
  { id: 'stackTrace', label: 'Stack PUSH/POP & SP', sheets: 'LIFO SS:SP Memory Trace', icon: Layers },
  { id: 'decoder', label: '74ALS138 & Memory Lines', sheets: '3-to-8 Decoder & Bus Width', icon: Cpu },
];

export const SolverWorkspace: React.FC<SolverWorkspaceProps> = React.memo(({
  packet,
  onAddToPacket,
  onAddManyToPacket,
  onRemoveFromPacket,
  onClearPacket,
}) => {
  const [subTab, setSubTab] = useState<AcademicSubTab>('solver');
  const [category, setCategory] = useState<SolverCategoryId>('protectedMode');

  const [realInput, setRealInput] = useState<RealModeInput>(REAL_MODE_PRESETS[0].input);
  const [protInput, setProtInput] = useState<ProtectedModeInput>(PROTECTED_MODE_PRESETS[1].input);
  const [flagsInput, setFlagsInput] = useState<FlagsOverflowInput>(FLAGS_OVERFLOW_PRESETS[0].input);
  const [shiftInput, setShiftInput] = useState<ShiftRotateInput>(SHIFT_ROTATE_PRESETS[0].input);
  const [stackInput, setStackInput] = useState<StackTraceInput>(STACK_TRACE_PRESETS[0].input);
  const [decoderInput, setDecoderInput] = useState<DecoderInput>(DECODER_PRESETS[0].input);

  const [meta, setMeta] = useState<AcademicMeta>({
    university: 'University / Institution Name',
    faculty: 'Department of Computer Engineering',
    course: 'Microprocessor Architecture & Assembly (x86 / 8086)',
    instructor: 'Course Instructor',
    studentName: 'Student Name',
    studentId: '',
    date: new Date().toISOString().slice(0, 10),
  });

  const currentResult: SolverResult = useMemo(() => {
    switch (category) {
      case 'realMode':
        return solveRealMode(realInput);
      case 'protectedMode':
        return solveProtectedMode(protInput);
      case 'flagsOverflow':
        return solveFlagsOverflow(flagsInput);
      case 'shiftRotate':
        return solveShiftRotate(shiftInput);
      case 'stackTrace':
        return solveStackTrace(stackInput);
      case 'decoder':
        return solveDecoder(decoderInput);
    }
  }, [category, realInput, protInput, flagsInput, shiftInput, stackInput, decoderInput]);

  const handleLoadSamplePacket = () => {
    const q1 = solveProtectedMode(PROTECTED_MODE_PRESETS[1].input); // Protected-Mode Example
    const q2 = solveStackTrace(STACK_TRACE_PRESETS[0].input); // Stack PUSH/POP Example
    if (onAddManyToPacket) {
      onAddManyToPacket([
        { ...q1, id: `def-s3q16-${Date.now()}` },
        { ...q2, id: `def-s4q16-${Date.now() + 1}` },
      ]);
    } else {
      onAddToPacket({ ...q1, id: `def-s3q16-${Date.now()}` });
      onAddToPacket({ ...q2, id: `def-s4q16-${Date.now() + 1}` });
    }
  };

  const inputClass =
    'mt-1 w-full h-10 px-3 rounded-xl bg-[#F5F5F7] dark:bg-[#0D0E12] border border-black/[0.08] dark:border-white/[0.09] font-mono text-[13px] text-[#1D1D1F] dark:text-[#F5F5F7] focus:outline-none focus:ring-2 focus:ring-[#0071E3]';

  return (
    <div className="print-container-reset max-w-[1600px] mx-auto px-3 sm:px-5 lg:px-6 py-4 sm:py-5 space-y-4 sm:space-y-5">
      {/* Executive 3-Tab Sub-Navigation (Responsive Mobile Stack / iPad & Desktop Pill, Hidden in Print) */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div className="grid grid-cols-1 sm:inline-flex w-full sm:w-auto items-center p-1 rounded-2xl bg-black/[0.05] dark:bg-white/[0.06] border border-dashed border-[#1B1F27]/15 dark:border-[#F4F1E8]/15 gap-1 sm:gap-0">
          {(
            [
              { id: 'solver', label: '8086 Problem Solver & PDF', icon: Calculator },
              { id: 'architecture', label: 'System Architecture & Logic', icon: Network },
              { id: 'guide', label: 'Quick-Start & User Guide', icon: BookOpen },
            ] as const
          ).map((tab) => {
            const active = subTab === tab.id;
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSubTab(tab.id)}
                className={`relative z-10 h-10 px-4 rounded-xl font-chalk-title text-[13.5px] font-bold flex items-center gap-2 transition-colors ${
                  active
                    ? 'text-[#1D1D1F] dark:text-[#F4F1E8]'
                    : 'text-[#6E6E73] dark:text-[#B4B0A4] hover:text-[#1D1D1F] dark:hover:text-[#F4F1E8]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="academic-subtab-pill"
                    transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                    className="absolute inset-0 rounded-xl bg-white dark:bg-[#232836] shadow-sm border border-black/[0.06] dark:border-white/[0.08] -z-10"
                  />
                )}
                <Icon className="w-4 h-4 shrink-0 text-[#7CC4FA]" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <span className="hidden xl:inline-block font-chalk-data text-[12px] text-[#6E6E73] dark:text-[#B4B0A4]">
          Intel 8086 Interactive Engineering Problem Suite
        </span>
      </div>

      {subTab === 'architecture' ? (
        <SystemLogicView />
      ) : subTab === 'guide' ? (
        <ProgramGuideView />
      ) : (
        <div className="print-container-reset grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left Column: 6-Category Selector + Inputs + 1-Click Practice Examples (Hidden in Print) */}
          <aside className="no-print min-w-0 lg:col-span-5 space-y-4">
        {/* Category Selector Grid */}
        <div className="surface-card p-4">
          <div className="flex items-center justify-between mb-1">
            <div className="font-chalk-display text-[15px] text-[#1D1D1F] dark:text-[#F4F1E8] flex items-center gap-1.5">
              <span>8086 Microprocessor Problem Modules</span>
              <ChalkSparkle color="#FF8B7B" className="w-3.5 h-3.5" />
            </div>
          </div>
          <ChalkUnderline color="#7CC4FA" className="w-36 h-2 mb-3" />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {CATEGORIES.map((cat) => {
              const active = category === cat.id;
              const Icon = cat.icon;
              return (
                <motion.button
                  key={cat.id}
                  type="button"
                  whileHover={{ y: -1.5 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={() => setCategory(cat.id)}
                  className={`min-h-[56px] px-3 py-2 rounded-xl text-left border transition-all flex items-start gap-2.5 ${
                    active
                      ? 'bg-gradient-to-br from-[#0A84FF] to-[#0071E3] text-white border-[#0071E3] shadow-md'
                      : 'bg-[#F5F5F7]/80 dark:bg-[#0C0E14] border-black/[0.06] dark:border-white/[0.07] text-[#1D1D1F] dark:text-[#F5F5F7] hover:border-[#0071E3]/50'
                  }`}
                >
                  <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${active ? 'text-white' : 'text-[#0071E3]'}`} />
                  <div className="leading-tight min-w-0">
                    <div className="font-chalk-title text-[13.5px] font-bold truncate">{cat.label}</div>
                    <div
                      className={`text-[10.5px] mt-0.5 truncate ${
                        active ? 'text-white/85' : 'text-[#6E6E73] dark:text-[#A1A1AA]'
                      }`}
                    >
                      {cat.sheets}
                    </div>
                  </div>
                </motion.button>
              );
            })}
          </div>
        </div>

        {/* Active Module Form & 1-Click Practice Examples (Instant Zero-Lag Switch) */}
        <div key={category} className="surface-card p-4 space-y-4">
          {/* 1. Real Mode */}
          {category === 'realMode' && (
            <>
              <div>
                <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#0071E3] mb-2">
                  <Sparkles className="w-3.5 h-3.5" />
                  1-Click Practice Examples
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {REAL_MODE_PRESETS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setRealInput(p.input)}
                      className="px-2.5 py-1.5 rounded-lg bg-[#0071E3]/10 hover:bg-[#0071E3]/20 text-[#0071E3] text-[11.5px] font-medium transition-colors"
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="text-[12px] font-medium text-[#6E6E73] dark:text-[#A1A1AA]">
                  Segment (Hex)
                  <input
                    type="text"
                    value={realInput.segmentHex}
                    onChange={(e) => setRealInput({ ...realInput, segmentHex: e.target.value })}
                    className={inputClass}
                  />
                </label>
                <label className="text-[12px] font-medium text-[#6E6E73] dark:text-[#A1A1AA]">
                  Offset or Sum (Hex, e.g. 0200 + 0045)
                  <input
                    type="text"
                    value={realInput.offsetExpr}
                    onChange={(e) => setRealInput({ ...realInput, offsetExpr: e.target.value })}
                    className={inputClass}
                  />
                </label>
                <label className="sm:col-span-2 text-[12px] font-medium text-[#6E6E73] dark:text-[#A1A1AA]">
                  Register Pair Label
                  <input
                    type="text"
                    value={realInput.pairLabel}
                    onChange={(e) => setRealInput({ ...realInput, pairLabel: e.target.value })}
                    className={inputClass}
                  />
                </label>
              </div>
            </>
          )}

          {/* 2. Protected Mode */}
          {category === 'protectedMode' && (
            <>
              <div>
                <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#0071E3] mb-2">
                  <Sparkles className="w-3.5 h-3.5" />
                  1-Click Practice Examples
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {PROTECTED_MODE_PRESETS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setProtInput(p.input)}
                      className="px-2.5 py-1.5 rounded-lg bg-[#0071E3]/10 hover:bg-[#0071E3]/20 text-[#0071E3] text-[11.5px] font-medium transition-colors"
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="text-[12px] font-medium text-[#6E6E73] dark:text-[#A1A1AA]">
                  16-Bit Selector (Hex)
                  <input
                    type="text"
                    value={protInput.selectorHex}
                    onChange={(e) => setProtInput({ ...protInput, selectorHex: e.target.value })}
                    className={inputClass}
                  />
                </label>
                <label className="text-[12px] font-medium text-[#6E6E73] dark:text-[#A1A1AA]">
                  Descriptor Base (Hex)
                  <input
                    type="text"
                    value={protInput.baseHex}
                    onChange={(e) => setProtInput({ ...protInput, baseHex: e.target.value })}
                    className={inputClass}
                  />
                </label>
                <label className="text-[12px] font-medium text-[#6E6E73] dark:text-[#A1A1AA]">
                  20-Bit Limit (Hex)
                  <input
                    type="text"
                    value={protInput.limitHex}
                    onChange={(e) => setProtInput({ ...protInput, limitHex: e.target.value })}
                    className={inputClass}
                  />
                </label>
              </div>
            </>
          )}

          {/* 3. Flags & Overflow */}
          {category === 'flagsOverflow' && (
            <>
              <div>
                <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#0071E3] mb-2">
                  <Sparkles className="w-3.5 h-3.5" />
                  1-Click Practice Examples
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {FLAGS_OVERFLOW_PRESETS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setFlagsInput(p.input)}
                      className="px-2.5 py-1.5 rounded-lg bg-[#0071E3]/10 hover:bg-[#0071E3]/20 text-[#0071E3] text-[11.5px] font-medium transition-colors"
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label className="text-[12px] font-medium text-[#6E6E73] dark:text-[#A1A1AA]">
                  Operation
                  <select
                    value={flagsInput.operation}
                    onChange={(e) =>
                      setFlagsInput({ ...flagsInput, operation: e.target.value as AluOperation })
                    }
                    className={inputClass}
                  >
                    {(['ADD', 'SUB', 'CMP', 'AND', 'OR', 'XOR'] as AluOperation[]).map((op) => (
                      <option key={op} value={op}>
                        {op}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-[12px] font-medium text-[#6E6E73] dark:text-[#A1A1AA]">
                  Input Mode &amp; Width
                  <div className="mt-1 flex gap-1.5">
                    <select
                      value={flagsInput.inputMode}
                      onChange={(e) =>
                        setFlagsInput({
                          ...flagsInput,
                          inputMode: e.target.value as 'hex' | 'signed',
                        })
                      }
                      className="flex-1 h-10 px-2 rounded-xl bg-[#F5F5F7] dark:bg-[#0D0E12] border border-black/[0.08] dark:border-white/[0.09] text-[12px]"
                    >
                      <option value="hex">Hex</option>
                      <option value="signed">Signed Dec</option>
                    </select>
                    <select
                      value={flagsInput.bitWidth}
                      onChange={(e) =>
                        setFlagsInput({ ...flagsInput, bitWidth: Number(e.target.value) as 8 | 16 })
                      }
                      className="w-20 h-10 px-2 rounded-xl bg-[#F5F5F7] dark:bg-[#0D0E12] border border-black/[0.08] dark:border-white/[0.09] text-[12px]"
                    >
                      <option value={8}>8-bit</option>
                      <option value={16}>16-bit</option>
                    </select>
                  </div>
                </label>
                <label className="text-[12px] font-medium text-[#6E6E73] dark:text-[#A1A1AA]">
                  Operand A ({flagsInput.inputMode === 'hex' ? 'Hex' : 'Signed Decimal'})
                  <input
                    type="text"
                    value={flagsInput.operandA}
                    onChange={(e) => setFlagsInput({ ...flagsInput, operandA: e.target.value })}
                    className={inputClass}
                  />
                </label>
                <label className="text-[12px] font-medium text-[#6E6E73] dark:text-[#A1A1AA]">
                  Operand B ({flagsInput.inputMode === 'hex' ? 'Hex' : 'Signed Decimal'})
                  <input
                    type="text"
                    value={flagsInput.operandB}
                    onChange={(e) => setFlagsInput({ ...flagsInput, operandB: e.target.value })}
                    className={inputClass}
                  />
                </label>
              </div>
            </>
          )}

          {/* 4. Shift & Rotate */}
          {category === 'shiftRotate' && (
            <>
              <div>
                <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#0071E3] mb-2">
                  <Sparkles className="w-3.5 h-3.5" />
                  1-Click Practice Examples
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {SHIFT_ROTATE_PRESETS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setShiftInput(p.input)}
                      className="px-2.5 py-1.5 rounded-lg bg-[#0071E3]/10 hover:bg-[#0071E3]/20 text-[#0071E3] text-[11.5px] font-medium transition-colors"
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label className="text-[12px] font-medium text-[#6E6E73] dark:text-[#A1A1AA]">
                  Initial Value (Hex)
                  <input
                    type="text"
                    value={shiftInput.valueHex}
                    onChange={(e) => setShiftInput({ ...shiftInput, valueHex: e.target.value })}
                    className={inputClass}
                  />
                </label>
                <label className="text-[12px] font-medium text-[#6E6E73] dark:text-[#A1A1AA]">
                  Instruction
                  <select
                    value={shiftInput.instruction}
                    onChange={(e) =>
                      setShiftInput({
                        ...shiftInput,
                        instruction: e.target.value as ShiftRotateOp,
                      })
                    }
                    className={inputClass}
                  >
                    {(['SHL', 'SHR', 'SAR', 'ROL', 'ROR', 'NOT', 'NEG'] as ShiftRotateOp[]).map(
                      (op) => (
                        <option key={op} value={op}>
                          {op}
                        </option>
                      ),
                    )}
                  </select>
                </label>
                <label className="text-[12px] font-medium text-[#6E6E73] dark:text-[#A1A1AA]">
                  Shift Count (1–7)
                  <input
                    type="number"
                    min={1}
                    max={7}
                    value={shiftInput.count}
                    onChange={(e) =>
                      setShiftInput({ ...shiftInput, count: Number(e.target.value) })
                    }
                    className={inputClass}
                  />
                </label>
                <label className="text-[12px] font-medium text-[#6E6E73] dark:text-[#A1A1AA]">
                  Register Width
                  <select
                    value={shiftInput.bitWidth}
                    onChange={(e) =>
                      setShiftInput({
                        ...shiftInput,
                        bitWidth: Number(e.target.value) as 8 | 16,
                      })
                    }
                    className={inputClass}
                  >
                    <option value={8}>8-Bit (AL)</option>
                    <option value={16}>16-Bit (AX)</option>
                  </select>
                </label>
              </div>
            </>
          )}

          {/* 5. Stack PUSH/POP */}
          {category === 'stackTrace' && (
            <>
              <div>
                <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#0071E3] mb-2">
                  <Sparkles className="w-3.5 h-3.5" />
                  1-Click Practice Examples
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {STACK_TRACE_PRESETS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setStackInput(p.input)}
                      className="px-2.5 py-1.5 rounded-lg bg-[#0071E3]/10 hover:bg-[#0071E3]/20 text-[#0071E3] text-[11.5px] font-medium transition-colors"
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                <label className="text-[11.5px] font-medium text-[#6E6E73] dark:text-[#A1A1AA]">
                  SS (Hex)
                  <input
                    type="text"
                    value={stackInput.initialSS}
                    onChange={(e) => setStackInput({ ...stackInput, initialSS: e.target.value })}
                    className={inputClass}
                  />
                </label>
                <label className="text-[11.5px] font-medium text-[#6E6E73] dark:text-[#A1A1AA]">
                  Initial SP
                  <input
                    type="text"
                    value={stackInput.initialSP}
                    onChange={(e) => setStackInput({ ...stackInput, initialSP: e.target.value })}
                    className={inputClass}
                  />
                </label>
                <label className="text-[11.5px] font-medium text-[#6E6E73] dark:text-[#A1A1AA]">
                  Initial AX
                  <input
                    type="text"
                    value={stackInput.initialAX}
                    onChange={(e) => setStackInput({ ...stackInput, initialAX: e.target.value })}
                    className={inputClass}
                  />
                </label>
                <label className="text-[11.5px] font-medium text-[#6E6E73] dark:text-[#A1A1AA]">
                  Initial BX
                  <input
                    type="text"
                    value={stackInput.initialBX}
                    onChange={(e) => setStackInput({ ...stackInput, initialBX: e.target.value })}
                    className={inputClass}
                  />
                </label>
                <label className="text-[11.5px] font-medium text-[#6E6E73] dark:text-[#A1A1AA]">
                  Initial CX
                  <input
                    type="text"
                    value={stackInput.initialCX}
                    onChange={(e) => setStackInput({ ...stackInput, initialCX: e.target.value })}
                    className={inputClass}
                  />
                </label>
                <label className="text-[11.5px] font-medium text-[#6E6E73] dark:text-[#A1A1AA]">
                  Initial DX
                  <input
                    type="text"
                    value={stackInput.initialDX}
                    onChange={(e) => setStackInput({ ...stackInput, initialDX: e.target.value })}
                    className={inputClass}
                  />
                </label>
              </div>
              <label className="block text-[12px] font-medium text-[#6E6E73] dark:text-[#A1A1AA]">
                Instruction Sequence (MOV / PUSH / POP)
                <textarea
                  rows={5}
                  value={stackInput.instructions}
                  onChange={(e) => setStackInput({ ...stackInput, instructions: e.target.value })}
                  className="mt-1 w-full p-3 rounded-xl bg-[#F5F5F7] dark:bg-[#0D0E12] border border-black/[0.08] dark:border-white/[0.09] font-mono text-[12.5px] text-[#1D1D1F] dark:text-[#F5F5F7] focus:outline-none focus:ring-2 focus:ring-[#0071E3]"
                />
              </label>
            </>
          )}

          {/* 6. Memory & 8-Bit I/O Decoder */}
          {category === 'decoder' && (
            <>
              <div>
                <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#0071E3] mb-2">
                  <Sparkles className="w-3.5 h-3.5" />
                  1-Click Practice Examples
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {DECODER_PRESETS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setDecoderInput(p.input)}
                      className="px-2.5 py-1.5 rounded-lg bg-[#0071E3]/10 hover:bg-[#0071E3]/20 text-[#0071E3] text-[11.5px] font-medium transition-colors"
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="text-[12px] font-medium text-[#6E6E73] dark:text-[#A1A1AA]">
                  8-Bit I/O Port (Hex, e.g. 22, AB, C7)
                  <input
                    type="text"
                    value={decoderInput.portHex}
                    onChange={(e) => setDecoderInput({ ...decoderInput, portHex: e.target.value })}
                    className={inputClass}
                  />
                </label>
                <label className="text-[12px] font-medium text-[#6E6E73] dark:text-[#A1A1AA]">
                  Memory Size (KB)
                  <select
                    value={decoderInput.memorySizeKB}
                    onChange={(e) =>
                      setDecoderInput({ ...decoderInput, memorySizeKB: Number(e.target.value) })
                    }
                    className={inputClass}
                  >
                    {[1, 2, 4, 8, 16, 32, 64, 128, 256, 512, 1024].map((kb) => (
                      <option key={kb} value={kb}>
                        {kb} KB {kb === 1024 ? '(1 MB)' : ''}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </>
          )}
        </div>
      </aside>

      {/* Right Column: Live A4 Academic Solution Paper & PDF Studio */}
      <main className="print-container-reset min-w-0 lg:col-span-7">
        <AcademicPaper
          meta={meta}
          onMetaChange={setMeta}
          currentResult={currentResult}
          packet={packet}
          onAddToPacket={() => onAddToPacket({ ...currentResult, id: `${currentResult.id}-${Math.random().toString(36).slice(2, 6)}` })}
          onLoadSamplePacket={handleLoadSamplePacket}
          onRemoveFromPacket={onRemoveFromPacket}
          onClearPacket={onClearPacket}
        />
      </main>
        </div>
      )}
    </div>
  );
});

