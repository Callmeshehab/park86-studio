// Solver 3: 8-Bit / 16-Bit Flags & Signed Overflow (CF, PF, AF, ZF, SF, OF)

import { SolverResult, cleanHex, toHex, toBin, groupNibbles } from './types';

export type AluOperation = 'ADD' | 'SUB' | 'AND' | 'OR' | 'XOR' | 'CMP';

export interface FlagsOverflowInput {
  operandA: string;
  operandB: string;
  operation: AluOperation;
  bitWidth: 8 | 16;
  inputMode: 'hex' | 'signed';
  sheetRef?: string;
}

export interface FlagsOverflowPreset {
  id: string;
  label: string;
  sheetRef: string;
  input: FlagsOverflowInput;
}

export const FLAGS_OVERFLOW_PRESETS: FlagsOverflowPreset[] = [
  {
    id: 's3q10',
    label: 'Example 1 — ADD 7Fh + 01h (Signed Overflow)',
    sheetRef: 'ALU Flags — Example 1',
    input: {
      operandA: '7F',
      operandB: '01',
      operation: 'ADD',
      bitWidth: 8,
      inputMode: 'hex',
      sheetRef: 'ALU Flags — Example 1',
    },
  },
  {
    id: 's3q11',
    label: 'Example 2 — ADD +96 + +70 (Signed 8-Bit)',
    sheetRef: 'ALU Flags — Example 2',
    input: {
      operandA: '96',
      operandB: '70',
      operation: 'ADD',
      bitWidth: 8,
      inputMode: 'signed',
      sheetRef: 'ALU Flags — Example 2',
    },
  },
  {
    id: 's5q3',
    label: 'Example 3 — SUB 34h - 5Ah (Borrow & Flags)',
    sheetRef: 'ALU Flags — Example 3',
    input: {
      operandA: '34',
      operandB: '5A',
      operation: 'SUB',
      bitWidth: 8,
      inputMode: 'hex',
      sheetRef: 'ALU Flags — Example 3',
    },
  },
];

function parseOperandValue(raw: string, mode: 'hex' | 'signed', bits: 8 | 16): number {
  const mask = bits === 8 ? 0xff : 0xffff;
  if (mode === 'signed') {
    const dec = parseInt(raw.trim(), 10);
    if (Number.isNaN(dec)) return 0;
    return dec & mask;
  }
  return cleanHex(raw, 0) & mask;
}

function toSigned(val: number, bits: 8 | 16): number {
  const signBit = 1 << (bits - 1);
  const mask = (1 << bits) - 1;
  const v = val & mask;
  return (v & signBit) !== 0 ? v - (1 << bits) : v;
}

function calcParity(lowByte: number): number {
  let ones = 0;
  for (let i = 0; i < 8; i++) ones += (lowByte >> i) & 1;
  return ones % 2 === 0 ? 1 : 0;
}

export function solveFlagsOverflow(input: FlagsOverflowInput): SolverResult {
  const bits = input.bitWidth;
  const digits = bits === 8 ? 2 : 4;
  const mask = bits === 8 ? 0xff : 0xffff;
  const signBit = 1 << (bits - 1);

  const a = parseOperandValue(input.operandA, input.inputMode, bits);
  const b = parseOperandValue(input.operandB, input.inputMode, bits);
  const signedA = toSigned(a, bits);
  const signedB = toSigned(b, bits);

  let res = 0;
  let CF = 0;
  let AF = 0;
  let OF = 0;
  let carryInMsb = 0;
  let carryOutMsb = 0;
  let trueSignedResult = 0;
  let isArithmetic = false;

  if (input.operation === 'ADD') {
    isArithmetic = true;
    const full = a + b;
    res = full & mask;
    CF = full > mask ? 1 : 0;
    AF = ((a & 0xf) + (b & 0xf)) > 0xf ? 1 : 0;
    const lowerMask = (1 << (bits - 1)) - 1;
    carryInMsb = ((a & lowerMask) + (b & lowerMask)) > lowerMask ? 1 : 0;
    carryOutMsb = CF;
    OF = carryInMsb ^ carryOutMsb;
    trueSignedResult = signedA + signedB;
  } else if (input.operation === 'SUB' || input.operation === 'CMP') {
    isArithmetic = true;
    const full = a - b;
    res = full & mask;
    CF = full < 0 ? 1 : 0;
    AF = ((a & 0xf) - (b & 0xf)) < 0 ? 1 : 0;
    // In 2's complement subtraction A + (~B + 1):
    const invB = (~b) & mask;
    const lowerMask = (1 << (bits - 1)) - 1;
    carryInMsb = ((a & lowerMask) + (invB & lowerMask) + 1) > lowerMask ? 1 : 0;
    carryOutMsb = (a + invB + 1) > mask ? 1 : 0;
    OF = carryInMsb ^ carryOutMsb;
    trueSignedResult = signedA - signedB;
  } else {
    if (input.operation === 'AND') res = a & b;
    else if (input.operation === 'OR') res = a | b;
    else res = a ^ b;
    CF = 0;
    OF = 0;
    AF = 0;
  }

  const ZF = res === 0 ? 1 : 0;
  const SF = (res & signBit) !== 0 ? 1 : 0;
  const PF = calcParity(res & 0xff);
  const signedRes = toSigned(res, bits);

  const minSigned = -(1 << (bits - 1));
  const maxSigned = (1 << (bits - 1)) - 1;
  const outOfRange = isArithmetic && (trueSignedResult < minSigned || trueSignedResult > maxSigned);

  const aHex = toHex(a, digits);
  const bHex = toHex(b, digits);
  const resHex = toHex(res, digits);
  const aBin = groupNibbles(toBin(a, bits));
  const bBin = groupNibbles(toBin(b, bits));
  const resBin = groupNibbles(toBin(res, bits));

  const opSymbol =
    input.operation === 'ADD'
      ? '+'
      : input.operation === 'SUB' || input.operation === 'CMP'
      ? '-'
      : input.operation;

  return {
    id: `flags-${input.operation}-${aHex}-${bHex}-${Date.now()}`,
    categoryId: 'flagsOverflow',
    categoryLabel: `${bits}-Bit Flags & Signed Overflow`,
    sheetRef: input.sheetRef || '8086 ALU Flags & Overflow',
    problemTitle: `Evaluate ${input.operation} (${aHex}H, ${bHex}H) — 8086 Flags & Overflow Proof`,
    givenSummary: [
      `Operation: ${input.operation} (${bits}-bit)`,
      `Operand A = ${aHex}H = (${aBin})₂ (Signed: ${signedA >= 0 ? `+${signedA}` : signedA})`,
      `Operand B = ${bHex}H = (${bBin})₂ (Signed: ${signedB >= 0 ? `+${signedB}` : signedB})`,
    ],
    steps: [
      {
        heading: `Step 1 — Convert Operands to ${bits}-Bit Two's Complement Binary`,
        explanation:
          input.operation === 'SUB' || input.operation === 'CMP'
            ? `Subtraction A − B is computed inside the 8086 ALU as A + (2's complement of B) = ${aHex}H + ${toHex(((-b) & mask), digits)}H.`
            : `Represent both operands in ${bits}-bit binary form before executing ${input.operation}.`,
        code: `  A = ${aBin}  (${aHex}H / ${signedA})\n${opSymbol.padEnd(3)} B = ${bBin}  (${bHex}H / ${signedB})\n${'-'.repeat(bits + 16)}\nRes = ${resBin}  (${resHex}H / signed ${signedRes})`,
      },
      {
        heading: 'Step 2 — Evaluate All Six 8086 Status Flags',
        explanation:
          input.operation === 'CMP'
            ? 'CMP performs A − B solely to update the FLAGS register without modifying Operand A.'
            : 'Inspect carry out, lower-nibble carry, parity of low 8 bits, zero condition, sign bit (MSB), and signed overflow.',
        table: {
          headers: ['Flag', 'Value', 'Condition / Justification'],
          rows: [
            ['CF (Carry)', `${CF}`, isArithmetic ? (CF ? 'Unsigned carry / borrow occurred out of MSB' : 'No unsigned carry or borrow out of MSB') : 'Cleared to 0 by logical instruction'],
            ['PF (Parity)', `${PF}`, PF ? 'Low 8 bits contain an EVEN number of 1s' : 'Low 8 bits contain an ODD number of 1s'],
            ['AF (Aux Carry)', `${AF}`, isArithmetic ? (AF ? 'Carry / borrow occurred between Bit 3 and Bit 4' : 'No carry / borrow between Bit 3 and Bit 4') : 'Undefined / 0 for logical ops'],
            ['ZF (Zero)', `${ZF}`, ZF ? 'Result equals 0' : `Result (${resHex}H) is non-zero`],
            ['SF (Sign)', `${SF}`, SF ? `MSB = 1 (Negative in 2's complement: ${signedRes})` : `MSB = 0 (Non-negative: +${signedRes})`],
            ['OF (Overflow)', `${OF}`, isArithmetic ? `C_in(MSB) ⊕ C_out(MSB) = ${carryInMsb} ⊕ ${carryOutMsb} = ${OF}` : 'Cleared to 0 by logical instruction'],
          ],
        },
      },
      {
        heading: 'Step 3 — Formal Proof of Signed Overflow',
        explanation: isArithmetic
          ? `The valid ${bits}-bit signed integer range is [${minSigned}, +${maxSigned}]. The exact algebraic signed result is (${signedA}) ${opSymbol} (${signedB}) = ${trueSignedResult}.`
          : 'Bitwise logical operations (AND, OR, XOR) always clear OF = 0 and CF = 0.',
        latex: isArithmetic
          ? `\\text{OF} = C_{\\text{in}}(\\text{MSB}) \\oplus C_{\\text{out}}(\\text{MSB}) = ${carryInMsb} \\oplus ${carryOutMsb} = ${OF} \\;\\Longrightarrow\\; ${
              outOfRange
                ? `\\text{OVERFLOW OCCURRED } (${trueSignedResult} \\notin [${minSigned}, +${maxSigned}])`
                : `\\text{NO OVERFLOW } (${trueSignedResult} \\in [${minSigned}, +${maxSigned}])`
            }`
          : `\\text{OF} = 0, \\quad \\text{CF} = 0`,
      },
    ],
    finalAnswerTitle: 'Result & Status Flags Summary',
    finalAnswerLatex: `\\text{Result} = \\mathbf{${resHex}\\text{H}}\\;( ${signedRes} ), \\quad \\text{CF}=${CF},\\;\\text{PF}=${PF},\\;\\text{AF}=${AF},\\;\\text{ZF}=${ZF},\\;\\text{SF}=${SF},\\;\\text{OF}=${OF}`,
    finalAnswerText: `Result = ${resHex}H | CF=${CF} PF=${PF} AF=${AF} ZF=${ZF} SF=${SF} OF=${OF} | ${OF ? 'Signed Overflow OCCURRED' : 'No Signed Overflow'}`,
  };
}

