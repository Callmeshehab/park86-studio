// Solver 2: Protected-Mode Selector & Descriptor Analysis

import { SolverResult, cleanHex, toHex, toBin, groupNibbles } from './types';

export interface ProtectedModeInput {
  selectorHex: string;
  baseHex: string;
  limitHex: string;
  sheetRef?: string;
}

export interface ProtectedModePreset {
  id: string;
  label: string;
  sheetRef: string;
  input: ProtectedModeInput;
}

export const PROTECTED_MODE_PRESETS: ProtectedModePreset[] = [
  {
    id: 's3q13',
    label: 'Example 1 — Selector 002Bh (Base 01000000h)',
    sheetRef: 'Protected-Mode — Example 1',
    input: {
      selectorHex: '002B',
      baseHex: '01000000',
      limitHex: '00FFF',
      sheetRef: 'Protected-Mode — Example 1',
    },
  },
  {
    id: 's3q16',
    label: 'Example 2 — Selector 0014h (LDT, G=0 & G=1)',
    sheetRef: 'Protected-Mode — Example 2',
    input: {
      selectorHex: '0014',
      baseHex: '00280000',
      limitHex: '00010',
      sheetRef: 'Protected-Mode — Example 2',
    },
  },
  {
    id: 's3q17',
    label: 'Example 3 — Selector 0031h (Base 10000000h)',
    sheetRef: 'Protected-Mode — Example 3',
    input: {
      selectorHex: '0031',
      baseHex: '10000000',
      limitHex: '001FF',
      sheetRef: 'Protected-Mode — Example 3',
    },
  },
];

export function solveProtectedMode(input: ProtectedModeInput): SolverResult {
  const selector = cleanHex(input.selectorHex, 0) & 0xffff;
  const base = cleanHex(input.baseHex, 0) >>> 0;
  const limit = cleanHex(input.limitHex, 0) & 0xfffff; // 20-bit limit

  const selHex = toHex(selector, 4);
  const selBin = toBin(selector, 16);
  const indexVal = (selector >>> 3) & 0x1fff;
  const tiBit = (selector >>> 2) & 1;
  const rplVal = selector & 0x3;

  const baseHex = toHex(base, 8);
  const limitHex = toHex(limit, 5);

  // G = 0 (Byte Granularity): End = Base + Limit
  const endG0 = (base + limit) >>> 0;
  const endG0Hex = toHex(endG0, 8);
  const sizeG0Bytes = limit + 1;

  // G = 1 (4 KB Page Granularity): End = Base + (Limit * 4096) + FFFh
  const scaledLimit = (limit * 4096) + 0xfff;
  const endG1 = (base + scaledLimit) >>> 0;
  const endG1Hex = toHex(endG1, 8);
  const sizeG1KB = (limit + 1) * 4;

  const rplDescriptions = [
    'Ring 0 (Highest / Kernel Privilege)',
    'Ring 1 (OS Services)',
    'Ring 2 (Device Drivers)',
    'Ring 3 (Lowest / User Application)',
  ];

  return {
    id: `prot-${selHex}-${baseHex}-${Date.now()}`,
    categoryId: 'protectedMode',
    categoryLabel: 'Protected-Mode Selector & Descriptor',
    sheetRef: input.sheetRef || 'Protected-Mode Segmentation',
    problemTitle: `Decode 16-Bit Selector ${selHex}H & Compute Segment Range (G = 0 and G = 1)`,
    givenSummary: [
      `16-Bit Selector = ${selHex}H`,
      `Descriptor Base Address = ${baseHex}H`,
      `Descriptor 20-Bit Limit = ${limitHex}H`,
    ],
    steps: [
      {
        heading: 'Step 1 — Convert Selector to 16-Bit Binary & Extract Fields',
        explanation:
          'A Protected-Mode Selector consists of Bits 15–3 (Descriptor Index), Bit 2 (TI: Table Indicator), and Bits 1–0 (RPL: Requested Privilege Level).',
        latex: `${selHex}\\text{H} = (${groupNibbles(selBin)})_2`,
        table: {
          headers: ['Field', 'Bit Positions', 'Binary', 'Decoded Meaning'],
          rows: [
            ['Descriptor Index', 'Bits 15–3 (13 bits)', toBin(indexVal, 13), `Descriptor #${indexVal} (${toHex(indexVal, 4)}H)`],
            ['TI (Table Indicator)', 'Bit 2', `${tiBit}`, tiBit === 0 ? '0 → Global Descriptor Table (GDT)' : '1 → Local Descriptor Table (LDT)'],
            ['RPL (Privilege Level)', 'Bits 1–0', toBin(rplVal, 2), rplDescriptions[rplVal]],
          ],
        },
      },
      {
        heading: 'Step 2 — Case A: Granularity Bit G = 0 (1-Byte Granularity)',
        explanation:
          'When G = 0, the 20-bit Limit specifies the exact segment offset in bytes (1 B to 1 MB).',
        latex: `\\begin{aligned}
\\text{Start Address} &= \\text{Base} = ${baseHex}\\text{H} \\\\
\\text{End Address} &= \\text{Base} + \\text{Limit} = ${baseHex}\\text{H} + ${limitHex}\\text{H} = \\mathbf{${endG0Hex}\\text{H}} \\\\
\\text{Segment Length} &= ${limitHex}\\text{H} + 1 = ${sizeG0Bytes.toLocaleString()}\\text{ Bytes}
\\end{aligned}`,
      },
      {
        heading: 'Step 3 — Case B: Granularity Bit G = 1 (4 KB Page Granularity)',
        explanation:
          'When G = 1, the 20-bit Limit is multiplied by 4 KB (1000H) and FFFH is appended to the lower 12 bits (scaling up to 4 GB).',
        latex: `\\begin{aligned}
\\text{Start Address} &= \\text{Base} = ${baseHex}\\text{H} \\\\
\\text{End Address} &= \\text{Base} + (\\text{Limit} \\times 4096) + \\text{FFFH} \\\\
&= ${baseHex}\\text{H} + ${toHex(scaledLimit, 8)}\\text{H} = \\mathbf{${endG1Hex}\\text{H}} \\\\
\\text{Segment Length} &= (${limit + 1}) \\times 4\\text{ KB} = ${sizeG1KB.toLocaleString()}\\text{ KB}
\\end{aligned}`,
      },
    ],
    finalAnswerTitle: 'Selector Decode & Memory Ranges (G = 0 vs G = 1)',
    finalAnswerLatex: `\\text{Desc } \\#${indexVal}\\;(${tiBit === 0 ? '\\text{GDT}' : '\\text{LDT}'},\\;\\text{RPL}=${rplVal}) \\;\\Big|\\; G=0: [${baseHex}\\text{H},\\;${endG0Hex}\\text{H}] \\;\\Big|\\; G=1: [${baseHex}\\text{H},\\;${endG1Hex}\\text{H}]`,
    finalAnswerText: `Descriptor #${indexVal} (${tiBit === 0 ? 'GDT' : 'LDT'}, RPL=${rplVal}) | G=0: ${baseHex}H–${endG0Hex}H | G=1: ${baseHex}H–${endG1Hex}H`,
  };
}

