// Solver 4: Shift, Rotate, NOT & NEG Bitwise Tracer

import { SolverResult, cleanHex, toHex, toBin, groupNibbles } from './types';

export type ShiftRotateOp = 'SHL' | 'SHR' | 'SAR' | 'ROL' | 'ROR' | 'NOT' | 'NEG';

export interface ShiftRotateInput {
  valueHex: string;
  bitWidth: 8 | 16;
  instruction: ShiftRotateOp;
  count: number;
  sheetRef?: string;
}

export interface ShiftRotatePreset {
  id: string;
  label: string;
  sheetRef: string;
  input: ShiftRotateInput;
}

export const SHIFT_ROTATE_PRESETS: ShiftRotatePreset[] = [
  {
    id: 's5q4a',
    label: 'Example 1 — SHL 9Ah, 2 (8-Bit)',
    sheetRef: 'Bitwise Ops — Example 1',
    input: { valueHex: '9A', bitWidth: 8, instruction: 'SHL', count: 2, sheetRef: 'Bitwise Ops — Example 1' },
  },
  {
    id: 's5q4b',
    label: 'Example 2 — SAR D6h, 3 (Arithmetic Right)',
    sheetRef: 'Bitwise Ops — Example 2',
    input: { valueHex: 'D6', bitWidth: 8, instruction: 'SAR', count: 3, sheetRef: 'Bitwise Ops — Example 2' },
  },
  {
    id: 's5q4c',
    label: 'Example 3 — ROL B4h, 3 (Rotate Left)',
    sheetRef: 'Bitwise Ops — Example 3',
    input: { valueHex: 'B4', bitWidth: 8, instruction: 'ROL', count: 3, sheetRef: 'Bitwise Ops — Example 3' },
  },
  {
    id: 'lec6',
    label: 'Example 4 — ROR 1234h, 4 (16-Bit Rotate Right)',
    sheetRef: 'Bitwise Ops — Example 4',
    input: { valueHex: '1234', bitWidth: 16, instruction: 'ROR', count: 4, sheetRef: 'Bitwise Ops — Example 4' },
  },
];

const OP_DESCRIPTIONS: Record<ShiftRotateOp, string> = {
  SHL: 'Shift Logical Left: MSB moves into CF; 0 is shifted into LSB (multiplies unsigned by 2 per shift).',
  SHR: 'Shift Logical Right: LSB moves into CF; 0 is shifted into MSB (divides unsigned by 2 per shift).',
  SAR: 'Shift Arithmetic Right: LSB moves into CF; original MSB (sign bit) is preserved at MSB (signed division by 2).',
  ROL: 'Rotate Left: MSB wraps around into LSB and is simultaneously copied into CF.',
  ROR: 'Rotate Right: LSB wraps around into MSB and is simultaneously copied into CF.',
  NOT: "One's Complement: Inverts every bit (0 ↔ 1). Flags are unaffected.",
  NEG: "Two's Complement Negation: Computes 0 − Operand (invert all bits and add 1). CF = 1 unless operand is 0.",
};

export function solveShiftRotate(input: ShiftRotateInput): SolverResult {
  const bits = input.bitWidth;
  const digits = bits === 8 ? 2 : 4;
  const mask = bits === 8 ? 0xff : 0xffff;
  const msbMask = 1 << (bits - 1);

  const initial = cleanHex(input.valueHex, 0) & mask;
  const count = Math.max(1, Math.min(7, Math.floor(input.count || 1)));
  const op = input.instruction;

  const traceRows: string[][] = [
    ['Initial (0)', groupNibbles(toBin(initial, bits)), `${toHex(initial, digits)}H`, '—'],
  ];

  let val = initial;
  let cf = 0;

  if (op === 'NOT') {
    val = (~initial) & mask;
    traceRows.push([
      'NOT',
      groupNibbles(toBin(val, bits)),
      `${toHex(val, digits)}H`,
      'Unchanged',
    ]);
  } else if (op === 'NEG') {
    const inv = (~initial) & mask;
    val = (inv + 1) & mask;
    cf = initial === 0 ? 0 : 1;
    traceRows.push([
      "1's Comp",
      groupNibbles(toBin(inv, bits)),
      `${toHex(inv, digits)}H`,
      '—',
    ]);
    traceRows.push([
      '+ 1 (NEG)',
      groupNibbles(toBin(val, bits)),
      `${toHex(val, digits)}H`,
      `${cf}`,
    ]);
  } else {
    for (let step = 1; step <= count; step++) {
      if (op === 'SHL') {
        cf = (val & msbMask) ? 1 : 0;
        val = (val << 1) & mask;
      } else if (op === 'SHR') {
        cf = val & 1;
        val = val >>> 1;
      } else if (op === 'SAR') {
        cf = val & 1;
        const sign = val & msbMask;
        val = (val >>> 1) | sign;
      } else if (op === 'ROL') {
        cf = (val & msbMask) ? 1 : 0;
        val = ((val << 1) | cf) & mask;
      } else if (op === 'ROR') {
        cf = val & 1;
        val = (val >>> 1) | (cf ? msbMask : 0);
      }
      traceRows.push([
        `Step ${step}`,
        groupNibbles(toBin(val, bits)),
        `${toHex(val, digits)}H`,
        `${cf}`,
      ]);
    }
  }

  const finalHex = toHex(val, digits);
  const finalBin = groupNibbles(toBin(val, bits));
  const initHex = toHex(initial, digits);
  const zf = val === 0 ? 1 : 0;
  const sf = (val & msbMask) ? 1 : 0;

  const isUnary = op === 'NOT' || op === 'NEG';

  return {
    id: `shift-${op}-${initHex}-${count}-${Date.now()}`,
    categoryId: 'shiftRotate',
    categoryLabel: 'Shift & Rotate Bit-Level Tracer',
    sheetRef: input.sheetRef || 'Shift & Rotate Bitwise Operations',
    problemTitle: isUnary
      ? `Execute ${op} ${initHex}H (${bits}-Bit)`
      : `Trace ${op} ${initHex}H, ${count} (${bits}-Bit)`,
    givenSummary: [
      `Initial Value = ${initHex}H = (${groupNibbles(toBin(initial, bits))})₂`,
      `Instruction: ${isUnary ? op : `${op} reg, ${count}`}`,
      `Register Width: ${bits}-bit`,
    ],
    steps: [
      {
        heading: `Step 1 — Operation Rule for ${op}`,
        explanation: OP_DESCRIPTIONS[op],
      },
      {
        heading: 'Step 2 — Bit-by-Bit Iteration Trace Table',
        explanation: isUnary
          ? `Apply ${op} across all ${bits} bits of ${initHex}H.`
          : `Track the binary state, hexadecimal value, and Carry Flag (CF) after each of the ${count} bit shifts.`,
        table: {
          headers: ['Iteration', `${bits}-Bit Binary`, 'Hex', 'CF'],
          rows: traceRows,
        },
      },
      {
        heading: 'Step 3 — Final Register & Flag State',
        explanation:
          op === 'NOT'
            ? 'NOT does not modify any status flags in the 8086 FLAGS register.'
            : `After completing ${op}, verify the resulting value and flags.`,
        latex:
          op === 'NOT'
            ? `\\text{Result} = ${finalHex}\\text{H} = (${finalBin})_2 \\quad (\\text{Flags unchanged})`
            : `\\text{Result} = ${finalHex}\\text{H} = (${finalBin})_2, \\quad \\text{CF} = ${cf}, \\; \\text{ZF} = ${zf}, \\; \\text{SF} = ${sf}`,
      },
    ],
    finalAnswerTitle: `Final Value After ${isUnary ? op : `${op} by ${count}`}`,
    finalAnswerLatex: `\\mathbf{${finalHex}\\text{H}} \\; (${finalBin})_2${op === 'NOT' ? '' : `, \\quad \\text{CF} = ${cf}`}`,
    finalAnswerText: `${finalHex}H (${finalBin}b)${op === 'NOT' ? ' — Flags Unchanged' : ` | CF = ${cf}, ZF = ${zf}, SF = ${sf}`}`,
  };
}

