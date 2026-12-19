// Solver 6: Memory & 8-Bit I/O Port Address Decoding (Memory Bus Sizing, I/O & Memory Decoding — 74ALS138)

import { SolverResult, cleanHex, toHex, toBin } from './types';

export interface DecoderInput {
  portHex: string;
  memorySizeKB: number;
  sheetRef?: string;
}

export interface DecoderPreset {
  id: string;
  label: string;
  sheetRef: string;
  input: DecoderInput;
}

export const DECODER_PRESETS: DecoderPreset[] = [
  {
    id: 'lec10_22h',
    label: '74ALS138 Decoding — 8-Bit Port 22H & 32 KB RAM',
    sheetRef: '74ALS138 Decoding & Memory Bus Sizing',
    input: { portHex: '22', memorySizeKB: 32, sheetRef: '74ALS138 Decoding / Memory Bus Sizing' },
  },
  {
    id: 'lec10_abh',
    label: '74ALS138 Decoding — 8-Bit Port ABH & 64 KB EPROM',
    sheetRef: '74ALS138 Decoding — 74ALS138 Decoding',
    input: { portHex: 'AB', memorySizeKB: 64, sheetRef: '74ALS138 Decoding' },
  },
  {
    id: 'park86_c7h',
    label: 'Park86 Port C7H (7-Segment) & 1024 KB (1 MB) 8086 Space',
    sheetRef: 'Park86 Hardware / Memory Bus Sizing',
    input: { portHex: 'C7', memorySizeKB: 1024, sheetRef: 'Park86 & Memory Bus Sizing' },
  },
  {
    id: 'park86_82h',
    label: 'Park86 Port 82H (Exhaust Fan Reg) & 2 KB SRAM',
    sheetRef: 'Park86 74ALS138 Decoding Proof',
    input: { portHex: '82', memorySizeKB: 2, sheetRef: '74ALS138 Decoding / Park86' },
  },
];

export function solveDecoder(input: DecoderInput): SolverResult {
  const port = cleanHex(input.portHex, 0x22) & 0xff;
  const portHex = toHex(port, 2);
  const binStr = toBin(port, 8);
  const bits = binStr.split('').map(Number); // [A7, A6, A5, A4, A3, A2, A1, A0]

  // Standard 74ALS138 mapping: C = A5, B = A4, A = A3 (or blocks of 8 ports)
  const a7 = bits[0];
  const a6 = bits[1];
  const selC = bits[2]; // A5
  const selB = bits[3]; // A4
  const selA = bits[4]; // A3
  const a2 = bits[5];
  const a1 = bits[6];
  const a0 = bits[7];
  const yIndex = (selC << 2) | (selB << 1) | selA;

  // Memory size -> Address lines: n = log2(KB * 1024)
  const kb = Math.max(1, Number(input.memorySizeKB) || 32);
  const totalBytes = kb * 1024;
  const addrLines = Math.round(Math.log2(totalBytes));
  const exactPowerOf2 = Math.pow(2, addrLines) === totalBytes;
  const exactLinesDisplay = exactPowerOf2 ? `${addrLines}` : Math.log2(totalBytes).toFixed(2);
  const maxOffset = Math.pow(2, Math.ceil(Math.log2(totalBytes))) - 1;
  const maxOffsetHex = toHex(maxOffset, Math.ceil(Math.ceil(Math.log2(totalBytes)) / 4));
  const remainingDecoderLines = Math.max(0, 20 - Math.ceil(Math.log2(totalBytes)));

  return {
    id: `dec-${portHex}-${kb}-${Date.now()}`,
    categoryId: 'decoder',
    categoryLabel: 'Memory & 8-Bit I/O Address Decoding',
    sheetRef: input.sheetRef || 'I/O & Memory Address Decoding',
    problemTitle: `Decode 8-Bit I/O Port ${portHex}H (74ALS138) & Calculate Address Lines for ${kb} KB Memory`,
    givenSummary: [
      `Target 8-Bit I/O Port Address = ${portHex}H (${port} decimal)`,
      `Memory Device Capacity = ${kb} KB (${totalBytes.toLocaleString()} Bytes)`,
    ],
    steps: [
      {
        heading: `Step 1 — Expand Port ${portHex}H onto 8-Bit Address Bus (A7–A0)`,
        explanation:
          'Express the 8-bit I/O port in binary to inspect the high decode bits (A7–A6), the 74ALS138 select inputs (A5–A3), and the internal port bits (A2–A0).',
        table: {
          headers: ['A7', 'A6', 'A5 (C)', 'A4 (B)', 'A3 (A)', 'A2', 'A1', 'A0'],
          rows: [[`${a7}`, `${a6}`, `${selC}`, `${selB}`, `${selA}`, `${a2}`, `${a1}`, `${a0}`]],
        },
      },
      {
        heading: 'Step 2 — 74ALS138 3-to-8 Decoder Select Pins & Active-Low Output',
        explanation:
          'The 3-bit select word CBA = A5 A4 A3 determines which single active-low output pin (Y0′–Y7′) goes LOW (0) when enables G1=1, G2A′=0, G2B′=0 are satisfied.',
        latex: `\\text{CBA} = (A_5 A_4 A_3)_2 = (${selC}${selB}${selA})_2 = ${yIndex}_{10} \\;\\Longrightarrow\\; \\overline{Y_{${yIndex}}} = 0\\;(\\text{ACTIVE LOW})`,
        table: {
          headers: ['74ALS138 Signal', 'Connected Bus Line / Condition', 'Logic State'],
          rows: [
            ['Select C, B, A', 'A5, A4, A3', `${selC}, ${selB}, ${selA} (Decimal ${yIndex})`],
            ['Enable G1 (Active-HIGH)', 'VCC (+5V) / Decoded High Group', '1 (Enabled)'],
            ["Enable G2A' (Active-LOW)", "IOR' / IOW' (I/O Strobe)", '0 (Enabled)'],
            ["Enable G2B' (Active-LOW)", `Address Match (A7=${a7}, A6=${a6})`, '0 (Enabled)'],
            ['Active Output Pin', `Y${yIndex}' (All other Y' outputs = 1)`, `Y${yIndex}' = 0 (LOW)`],
          ],
        },
      },
      {
        heading: `Step 3 — Memory Address Line Calculation (${kb} KB — Memory Bus Sizing / Memory Addressing)`,
        explanation:
          'The number of internal address lines required by a memory chip is log₂(Total Bytes). In the 20-bit 8086 address space (A19–A0), the remaining upper address lines feed the chip-select decoder.',
        latex: `\\begin{aligned}
\\text{Total Bytes} &= ${kb} \\times 1024 = ${totalBytes.toLocaleString()}\\text{ Bytes} \\\\
n &= \\log_2(${totalBytes.toLocaleString()}) = \\mathbf{${exactLinesDisplay}\\text{ address lines}} \\quad (A_0 \\text{ to } A_{${Math.ceil(Math.log2(totalBytes)) - 1}}) \\\\
\\text{Internal Offset Range} &= 0000\\text{H} \\text{ to } ${maxOffsetHex}\\text{H} \\quad (\\text{Decoder uses } ${remainingDecoderLines}\\text{ upper lines})
\\end{aligned}`,
      },
    ],
    finalAnswerTitle: '74ALS138 Output & Memory Address Lines',
    finalAnswerLatex: `\\text{Port } ${portHex}\\text{H}: \\; \\text{CBA}=${selC}${selB}${selA}_2 \\Rightarrow \\mathbf{\\overline{Y_{${yIndex}}} = 0} \\quad \\Big| \\quad ${kb}\\text{ KB} \\Rightarrow \\mathbf{${exactLinesDisplay}\\text{ Address Lines } (A_0\\text{–}A_{${Math.ceil(Math.log2(totalBytes)) - 1}})}`,
    finalAnswerText: `Port ${portHex}H -> CBA=${selC}${selB}${selA}b -> Active Output Y${yIndex}'=0 | ${kb} KB Memory -> ${exactLinesDisplay} Address Lines (A0–A${Math.ceil(Math.log2(totalBytes)) - 1})`,
  };
}

