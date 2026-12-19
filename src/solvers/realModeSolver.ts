// Solver 1: Real-Mode Addressing & 8086 Segmentation

import { SolverResult, cleanHex, toHex } from './types';

export interface RealModeInput {
  segmentHex: string;
  offsetExpr: string;
  pairLabel: string;
  sheetRef?: string;
}

export interface RealModePreset {
  id: string;
  label: string;
  sheetRef: string;
  input: RealModeInput;
}

export const REAL_MODE_PRESETS: RealModePreset[] = [
  {
    id: 's3q3',
    label: 'Example 1 — CS:IP = 24F6:634A',
    sheetRef: 'Real-Mode — Example 1',
    input: {
      segmentHex: '24F6',
      offsetExpr: '634A',
      pairLabel: 'CS:IP',
      sheetRef: 'Real-Mode — Example 1',
    },
  },
  {
    id: 's3q4',
    label: 'Example 2 — SS:SP = 3500:FFFE',
    sheetRef: 'Real-Mode — Example 2',
    input: {
      segmentHex: '3500',
      offsetExpr: 'FFFE',
      pairLabel: 'SS:SP',
      sheetRef: 'Real-Mode — Example 2',
    },
  },
  {
    id: 's4q12',
    label: 'Example 3 — DS:[BX+DI] = 1000:[0200+0045]',
    sheetRef: 'Real-Mode — Example 3',
    input: {
      segmentHex: '1000',
      offsetExpr: '0200 + 0045',
      pairLabel: 'DS:[BX+DI]',
      sheetRef: 'Real-Mode — Example 3',
    },
  },
];

function evaluateHexExpression(expr: string): { terms: number[]; total: number } {
  const parts = expr
    .split('+')
    .map((p) => p.trim())
    .filter(Boolean);
  const terms = parts.map((p) => cleanHex(p, 0) & 0xffff);
  const sum = terms.reduce((acc, v) => acc + v, 0) & 0xffff;
  return { terms: terms.length ? terms : [0], total: sum };
}

export function solveRealMode(input: RealModeInput): SolverResult {
  const seg = cleanHex(input.segmentHex, 0) & 0xffff;
  const { terms, total: offset } = evaluateHexExpression(input.offsetExpr);
  const segHex = toHex(seg, 4);
  const offsetHex = toHex(offset, 4);
  const shiftedSeg = seg * 16; // Seg * 10H (left shift 4 bits)
  const shiftedHex = toHex(shiftedSeg, 5);
  const physical = (shiftedSeg + offset) & 0xfffff;
  const physicalHex = toHex(physical, 5);

  const lowerBound = shiftedSeg & 0xfffff;
  const upperBound = (shiftedSeg + 0xffff) & 0xfffff;
  const lowerHex = toHex(lowerBound, 5);
  const upperHex = toHex(upperBound, 5);

  const effectiveOffsetStep =
    terms.length > 1
      ? `Effective Offset = ${terms.map((t) => `${toHex(t, 4)}H`).join(' + ')} = ${offsetHex}H`
      : `Effective Offset = ${offsetHex}H`;

  return {
    id: `real-${segHex}-${offsetHex}-${Date.now()}`,
    categoryId: 'realMode',
    categoryLabel: 'Real-Mode Addressing & Segmentation',
    sheetRef: input.sheetRef || 'Real-Mode Addressing',
    problemTitle: `Compute Physical Address & 64 KB Segment Boundaries for ${input.pairLabel}`,
    givenSummary: [
      `Register Pair: ${input.pairLabel}`,
      `Segment Register = ${segHex}H`,
      `Offset Expression = ${input.offsetExpr.toUpperCase()} (${effectiveOffsetStep})`,
    ],
    steps: [
      {
        heading: 'Step 1 — State the 8086 Real-Mode Physical Address Formula',
        explanation:
          'In 8086 Real Mode, the 20-bit Physical Address (PA) is formed by shifting the 16-bit Segment address left by 4 bits (multiplying by 10H) and adding the 16-bit Effective Offset.',
        latex: `\\text{PA} = (\\text{Segment} \\times 10\\text{H}) + \\text{Offset}`,
      },
      {
        heading: 'Step 2 — Shift Segment Address Left by 4 Bits (Append 0H)',
        explanation: `Appending one hexadecimal zero (0H) to ${segHex}H yields the 20-bit base address of the segment.`,
        latex: `${segHex}\\text{H} \\times 10\\text{H} = ${shiftedHex}\\text{H}`,
      },
      {
        heading: 'Step 3 — Add the 16-Bit Effective Offset',
        explanation:
          terms.length > 1
            ? `First sum the index/base terms (${terms.map((t) => `${toHex(t, 4)}H`).join(' + ')} = ${offsetHex}H), then add to ${shiftedHex}H.`
            : `Add offset ${offsetHex}H to the shifted segment base ${shiftedHex}H.`,
        latex: `\\text{PA} = ${shiftedHex}\\text{H} + ${offsetHex}\\text{H} = ${physicalHex}\\text{H}`,
      },
      {
        heading: 'Step 4 — Determine Logical Address & 64 KB Segment Range',
        explanation:
          'Each 8086 real-mode segment spans exactly 64 KB (offsets 0000H through FFFFH).',
        table: {
          headers: ['Quantity', 'Formula', 'Hexadecimal Value'],
          rows: [
            ['Logical Address', 'Segment : Offset', `${segHex}H : ${offsetHex}H`],
            ['Segment Lower Boundary (Start)', 'Segment × 10H + 0000H', `${lowerHex}H`],
            ['Segment Upper Boundary (End)', 'Segment × 10H + FFFFH', `${upperHex}H`],
            ['20-Bit Physical Address (PA)', 'Segment × 10H + Offset', `${physicalHex}H`],
          ],
        },
      },
    ],
    finalAnswerTitle: 'Physical Address & Segment Boundaries',
    finalAnswerLatex: `\\text{PA} = \\mathbf{${physicalHex}\\text{H}}, \\quad \\text{Logical} = ${segHex}:${offsetHex}\\text{H}, \\quad \\text{Range} = [${lowerHex}\\text{H},\\; ${upperHex}\\text{H}]`,
    finalAnswerText: `PA = ${physicalHex}H | Logical = ${segHex}:${offsetHex}H | Segment Range = ${lowerHex}H to ${upperHex}H`,
  };
}

