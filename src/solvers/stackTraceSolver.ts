// Solver 5: 8086 Stack (PUSH / POP) & SP Little-Endian Tracer

import { SolverResult, cleanHex, toHex } from './types';

export interface StackTraceInput {
  initialSS: string;
  initialSP: string;
  initialAX: string;
  initialBX: string;
  initialCX: string;
  initialDX: string;
  instructions: string;
  sheetRef?: string;
}

export interface StackTracePreset {
  id: string;
  label: string;
  sheetRef: string;
  input: StackTraceInput;
}

export const STACK_TRACE_PRESETS: StackTracePreset[] = [
  {
    id: 's4q16',
    label: 'Example 1 — PUSH / POP Register Swap Trace',
    sheetRef: 'Stack Trace — Example 1',
    input: {
      initialSS: '2000',
      initialSP: '0100',
      initialAX: '1234',
      initialBX: '5678',
      initialCX: '9ABC',
      initialDX: '0000',
      instructions: `PUSH AX
PUSH BX
MOV AX, 0F0Fh
POP CX
POP DX`,
      sheetRef: 'Stack Trace — Example 1',
    },
  },
  {
    id: 'gate_proc',
    label: 'Park86 ACTUATE_GATE — Context Preservation',
    sheetRef: 'Park86 Subroutine Trace',
    input: {
      initialSS: '0700',
      initialSP: 'FFFE',
      initialAX: '0008',
      initialBX: '0001',
      initialCX: '0010',
      initialDX: '0003',
      instructions: `PUSH CX
MOV CX, 0004h
PUSH AX
MOV AX, 0007h
POP AX
POP CX`,
      sheetRef: 'Smart Parking Stack Trace',
    },
  },
];

export function solveStackTrace(input: StackTraceInput): SolverResult {
  const ss = cleanHex(input.initialSS, 0x2000) & 0xffff;
  let sp = cleanHex(input.initialSP, 0x0100) & 0xffff;
  const regs: Record<string, number> = {
    AX: cleanHex(input.initialAX, 0) & 0xffff,
    BX: cleanHex(input.initialBX, 0) & 0xffff,
    CX: cleanHex(input.initialCX, 0) & 0xffff,
    DX: cleanHex(input.initialDX, 0) & 0xffff,
  };

  const stackMem = new Map<number, number>();
  const traceRows: string[][] = [
    [
      'Initial',
      `${toHex(sp, 4)}H`,
      `${toHex(regs.AX, 4)}H`,
      `${toHex(regs.BX, 4)}H`,
      `${toHex(regs.CX, 4)}H`,
      `${toHex(regs.DX, 4)}H`,
      'Initial state before execution',
    ],
  ];

  const lines = input.instructions
    .split(/\r?\n/)
    .map((l) => l.split(';')[0].trim())
    .filter(Boolean);

  const pushedSlots: number[] = [];

  for (const rawLine of lines) {
    const upper = rawLine.toUpperCase();
    const pushMatch = upper.match(/^PUSH\s+(AX|BX|CX|DX)$/);
    const popMatch = upper.match(/^POP\s+(AX|BX|CX|DX)$/);
    const movRegMatch = upper.match(/^MOV\s+(AX|BX|CX|DX)\s*,\s*(AX|BX|CX|DX)$/);
    const movImmMatch = upper.match(/^MOV\s+(AX|BX|CX|DX)\s*,\s*([0-9A-F]+H?|0X[0-9A-F]+)$/);

    let note = '';

    if (pushMatch) {
      const r = pushMatch[1];
      const val = regs[r];
      const hi = (val >> 8) & 0xff;
      const lo = val & 0xff;
      sp = (sp - 2) & 0xffff;
      stackMem.set(sp, lo);
      stackMem.set((sp + 1) & 0xffff, hi);
      pushedSlots.push(sp);
      note = `SP ← SP−2 (${toHex(sp, 4)}H); [${toHex((sp + 1) & 0xffff, 4)}H]=${toHex(hi, 2)}H (HI), [${toHex(sp, 4)}H]=${toHex(lo, 2)}H (LO)`;
    } else if (popMatch) {
      const r = popMatch[1];
      const lo = stackMem.get(sp) ?? 0;
      const hi = stackMem.get((sp + 1) & 0xffff) ?? 0;
      const val = (hi << 8) | lo;
      const oldSp = sp;
      regs[r] = val;
      sp = (sp + 2) & 0xffff;
      note = `${r} ← [${toHex(oldSp + 1, 4)}H:${toHex(oldSp, 4)}H] = ${toHex(val, 4)}H; SP ← SP+2 (${toHex(sp, 4)}H)`;
    } else if (movRegMatch) {
      const [, dst, src] = movRegMatch;
      regs[dst] = regs[src];
      note = `${dst} ← ${src} (${toHex(regs[dst], 4)}H)`;
    } else if (movImmMatch) {
      const [, dst, immStr] = movImmMatch;
      regs[dst] = cleanHex(immStr, 0) & 0xffff;
      note = `${dst} ← ${toHex(regs[dst], 4)}H`;
    } else {
      note = 'Skipped unsupported instruction (use MOV, PUSH, POP with AX/BX/CX/DX)';
    }

    traceRows.push([
      rawLine,
      `${toHex(sp, 4)}H`,
      `${toHex(regs.AX, 4)}H`,
      `${toHex(regs.BX, 4)}H`,
      `${toHex(regs.CX, 4)}H`,
      `${toHex(regs.DX, 4)}H`,
      note,
    ]);
  }

  // Build Little-Endian byte map of touched stack addresses (highest address down to lowest)
  const touchedAddrs = Array.from(stackMem.keys()).sort((a, b) => b - a);
  const memRows: string[][] =
    touchedAddrs.length > 0
      ? touchedAddrs.map((addr) => {
          const byteVal = stackMem.get(addr) ?? 0;
          const phys = ((ss * 16) + addr) & 0xfffff;
          const isTop = addr === sp;
          return [
            `${toHex(ss, 4)}:${toHex(addr, 4)}H`,
            `${toHex(phys, 5)}H`,
            `${toHex(byteVal, 2)}H`,
            isTop ? '← Current SP (Top of Stack)' : addr < sp ? 'Popped (below SP)' : 'Active Stack Byte',
          ];
        })
      : [['—', '—', '—', 'No stack writes executed']];

  const finalPhysSP = ((ss * 16) + sp) & 0xfffff;

  return {
    id: `stack-${toHex(sp, 4)}-${Date.now()}`,
    categoryId: 'stackTrace',
    categoryLabel: '8086 Stack (PUSH/POP) & SP Tracer',
    sheetRef: input.sheetRef || '8086 Stack (LIFO / SS:SP)',
    problemTitle: `Trace Stack Pointer (SP), Registers & Little-Endian Stack Memory`,
    givenSummary: [
      `SS = ${toHex(ss, 4)}H, Initial SP = ${toHex(cleanHex(input.initialSP, 0x0100) & 0xffff, 4)}H`,
      `Initial Registers: AX=${toHex(cleanHex(input.initialAX, 0) & 0xffff, 4)}H, BX=${toHex(cleanHex(input.initialBX, 0) & 0xffff, 4)}H, CX=${toHex(cleanHex(input.initialCX, 0) & 0xffff, 4)}H, DX=${toHex(cleanHex(input.initialDX, 0) & 0xffff, 4)}H`,
    ],
    steps: [
      {
        heading: 'Step 1 — 8086 Stack Mechanics (LIFO & Little-Endian)',
        explanation:
          'The 8086 stack grows downward toward lower memory addresses. PUSH decrements SP by 2 then stores High Byte at [SP+1] and Low Byte at [SP]. POP reads Low Byte from [SP] and High Byte from [SP+1], then increments SP by 2.',
        latex: `\\text{PUSH}:\\; \\text{SP} \\leftarrow \\text{SP} - 2,\\; [\\text{SP}+1] = \\text{High},\\; [\\text{SP}] = \\text{Low} \\quad | \\quad \\text{POP}:\\; \\text{Read word},\\; \\text{SP} \\leftarrow \\text{SP} + 2`,
      },
      {
        heading: 'Step 2 — Instruction-by-Instruction Execution Trace',
        explanation: 'Track SP and all four general-purpose registers after each instruction.',
        table: {
          headers: ['Instruction', 'SP', 'AX', 'BX', 'CX', 'DX', 'Stack / Bus Action'],
          rows: traceRows,
        },
      },
      {
        heading: 'Step 3 — Stack Memory Layout (Little-Endian Byte Placement)',
        explanation: 'Physical addresses computed via PA = (SS × 10H) + Offset.',
        table: {
          headers: ['Logical (SS:Offset)', 'Physical Address', 'Byte Value', 'Status'],
          rows: memRows,
        },
      },
    ],
    finalAnswerTitle: 'Final Stack Pointer & Register State',
    finalAnswerLatex: `\\text{SP} = \\mathbf{${toHex(sp, 4)}\\text{H}} \\;(\\text{PA} = ${toHex(finalPhysSP, 5)}\\text{H}), \\quad \\text{AX}=${toHex(regs.AX, 4)}\\text{H},\\;\\text{BX}=${toHex(regs.BX, 4)}\\text{H},\\;\\text{CX}=${toHex(regs.CX, 4)}\\text{H},\\;\\text{DX}=${toHex(regs.DX, 4)}\\text{H}`,
    finalAnswerText: `Final SP = ${toHex(sp, 4)}H (PA = ${toHex(finalPhysSP, 5)}H) | AX=${toHex(regs.AX, 4)}H, BX=${toHex(regs.BX, 4)}H, CX=${toHex(regs.CX, 4)}H, DX=${toHex(regs.DX, 4)}H`,
  };
}

