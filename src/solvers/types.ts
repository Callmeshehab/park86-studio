export type SolverCategoryId =
  | 'realMode'
  | 'protectedMode'
  | 'flagsOverflow'
  | 'shiftRotate'
  | 'stackTrace'
  | 'decoder';

export interface SolverTable {
  headers: string[];
  rows: string[][];
}

export interface SolverStep {
  heading: string;
  explanation: string;
  latex?: string;
  code?: string;
  table?: SolverTable;
}

export interface SolverResult {
  id: string;
  categoryId: SolverCategoryId;
  categoryLabel: string;
  sheetRef: string;
  problemTitle: string;
  givenSummary: string[];
  steps: SolverStep[];
  finalAnswerTitle: string;
  finalAnswerLatex?: string;
  finalAnswerText: string;
}

export function cleanHex(input: string, fallback = 0): number {
  const s = input.trim().replace(/^0x/i, '').replace(/h$/i, '').replace(/\s+/g, '');
  if (!s) return fallback;
  const parsed = parseInt(s, 16);
  return Number.isNaN(parsed) ? fallback : parsed;
}

export function toHex(val: number, digits: number): string {
  const mask = digits >= 8 ? 0xffffffff : (1 << (digits * 4)) - 1;
  return ((val >>> 0) & mask).toString(16).toUpperCase().padStart(digits, '0');
}

export function toBin(val: number, bits: number): string {
  let out = '';
  for (let i = bits - 1; i >= 0; i--) {
    out += (val >>> i) & 1 ? '1' : '0';
  }
  return out;
}

export function groupNibbles(bin: string): string {
  return bin.replace(/(.{4})(?=.)/g, '$1 ');
}

