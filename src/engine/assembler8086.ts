// Park86 Studio — 8086 Assembly Lexer, Parser & Diagnostics Engine

export type OperandKind = 'reg8' | 'reg16' | 'seg' | 'imm' | 'label' | 'mem';

export interface ParsedOperand {
  raw: string;
  kind: OperandKind;
  reg?: string;
  imm?: number;
  label?: string;
  memExpr?: string;
  sizeHint?: 8 | 16;
  isOffset?: boolean;
}

export interface AssembledInstruction {
  address: number; // IP offset (e.g. 0x0100 + index*2)
  lineNumber: number; // 1-based source line
  source: string;
  mnemonic: string;
  operands: ParsedOperand[];
}

export interface AssemblyDiagnostic {
  lineNumber: number;
  message: string;
  severity: 'error' | 'warning';
}

export interface AssembledProgram {
  ok: boolean;
  instructions: AssembledInstruction[];
  labels: Record<string, number>; // label -> instruction index
  dataSymbols: Record<string, number>; // label -> memory address
  constants: Record<string, number>; // EQU name -> numeric value
  memory: Uint8Array; // 64KB flat segment memory (DS = CS)
  entryIndex: number;
  org: number;
  diagnostics: AssemblyDiagnostic[];
  devices: string[];
}

export const REG8 = new Set(['AL', 'AH', 'BL', 'BH', 'CL', 'CH', 'DL', 'DH']);
export const REG16 = new Set(['AX', 'BX', 'CX', 'DX', 'SI', 'DI', 'BP', 'SP']);
export const SEG_REGS = new Set(['CS', 'DS', 'SS', 'ES']);

const VALID_MNEMONICS = new Set([
  'MOV', 'XCHG', 'LEA', 'PUSH', 'POP', 'IN', 'OUT',
  'ADD', 'ADC', 'SUB', 'SBB', 'INC', 'DEC', 'CMP', 'MUL', 'IMUL', 'DIV', 'NEG',
  'AND', 'OR', 'XOR', 'NOT', 'TEST', 'SHL', 'SAL', 'SHR', 'SAR', 'ROL', 'ROR', 'RCL', 'RCR',
  'JMP', 'JE', 'JZ', 'JNE', 'JNZ', 'JG', 'JNLE', 'JA', 'JNBE', 'JGE', 'JNL', 'JAE', 'JNB', 'JNC',
  'JL', 'JNGE', 'JB', 'JNAE', 'JC', 'JLE', 'JNG', 'JBE', 'JNA', 'JS', 'JNS', 'JO', 'JNO', 'JP', 'JPE', 'JNP', 'JPO',
  'LOOP', 'CALL', 'RET', 'NOP', 'HLT', 'INT', 'CLC', 'STC', 'CMC',
]);

function stripComment(line: string): string {
  let inSingle = false;
  let inDouble = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === "'" && !inDouble) inSingle = !inSingle;
    else if (ch === '"' && !inSingle) inDouble = !inDouble;
    else if (ch === ';' && !inSingle && !inDouble) {
      return line.slice(0, i);
    }
  }
  return line;
}

function splitOperands(text: string): string[] {
  const result: string[] = [];
  let current = '';
  let inSingle = false;
  let inDouble = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === "'" && !inDouble) {
      inSingle = !inSingle;
      current += ch;
    } else if (ch === '"' && !inSingle) {
      inDouble = !inDouble;
      current += ch;
    } else if (ch === ',' && !inSingle && !inDouble) {
      if (current.trim()) result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  if (current.trim()) result.push(current.trim());
  return result;
}

export function parseNumberLiteral(token: string): number | null {
  const cleaned = token.trim().replace(/_/g, '');
  if (!cleaned) return null;

  // Character literal: 'A'
  if (/^'.'$/.test(cleaned) || /^"."$/.test(cleaned)) {
    return cleaned.charCodeAt(1);
  }

  let sign = 1;
  let body = cleaned;
  if (body.startsWith('-')) {
    sign = -1;
    body = body.slice(1).trim();
  } else if (body.startsWith('+')) {
    body = body.slice(1).trim();
  }

  if (/^0x[0-9a-fA-F]+$/i.test(body)) {
    return sign * parseInt(body.slice(2), 16);
  }
  if (/^[0-9][0-9a-fA-F]*[hH]$/.test(body)) {
    return sign * parseInt(body.slice(0, -1), 16);
  }
  if (/^[01]+[bB]$/.test(body)) {
    return sign * parseInt(body.slice(0, -1), 2);
  }
  if (/^[0-9]+[dD]?$/.test(body)) {
    return sign * parseInt(body.replace(/[dD]$/, ''), 10);
  }
  return null;
}

export function assemble8086(source: string): AssembledProgram {
  const lines = source.split(/\r?\n/);
  const diagnostics: AssemblyDiagnostic[] = [];
  const constants: Record<string, number> = {};
  const dataSymbols: Record<string, number> = {};
  const labels: Record<string, number> = {};
  const devices: string[] = [];
  const memory = new Uint8Array(65536);

  let org = 0x0100;
  let dataPtr = 0x0200; // Place .DATA / DB / DW symbols cleanly in DS memory
  let entryLabel: string | null = null;

  interface RawInstr {
    lineNumber: number;
    source: string;
    mnemonic: string;
    operandTokens: string[];
  }
  const rawInstructions: RawInstr[] = [];

  // Pass 1: Directives, EQU constants, DB/DW data, Labels, Raw instructions
  for (let i = 0; i < lines.length; i++) {
    const lineNumber = i + 1;
    const rawLine = lines[i];

    // Capture #start=device.exe# directives
    const startMatch = rawLine.match(/#start=([^#\s]+)#/i);
    if (startMatch) {
      devices.push(startMatch[1]);
      continue;
    }
    if (/^\s*#.*#\s*$/.test(rawLine)) {
      continue;
    }

    const uncommented = stripComment(rawLine).trim();
    if (!uncommented) continue;

    // Ignore segment/model/name directives cleanly
    const upperFull = uncommented.toUpperCase();
    if (
      upperFull.startsWith('.MODEL') ||
      upperFull.startsWith('.STACK') ||
      upperFull === '.DATA' ||
      upperFull === '.CODE' ||
      upperFull.startsWith('NAME ')
    ) {
      continue;
    }

    // ORG directive
    const orgMatch = uncommented.match(/^ORG\s+(.+)$/i);
    if (orgMatch) {
      const val = parseNumberLiteral(orgMatch[1]);
      if (val !== null) {
        org = val & 0xffff;
      } else {
        diagnostics.push({
          lineNumber,
          message: `Invalid ORG address "${orgMatch[1]}"`,
          severity: 'error',
        });
      }
      continue;
    }

    // END [label]
    const endMatch = uncommented.match(/^END(?:\s+([A-Za-z_][\w]*))?$/i);
    if (endMatch) {
      if (endMatch[1]) {
        entryLabel = endMatch[1].toUpperCase();
      }
      continue;
    }

    // ENDP
    if (/^[A-Za-z_][\w]*\s+ENDP$/i.test(uncommented) || upperFull === 'ENDP') {
      continue;
    }

    // PROC declaration: NAME PROC [NEAR|FAR]
    const procMatch = uncommented.match(/^([A-Za-z_][\w]*)\s+PROC(?:\s+(?:NEAR|FAR))?$/i);
    if (procMatch) {
      labels[procMatch[1].toUpperCase()] = rawInstructions.length;
      continue;
    }

    // EQU constant: NAME EQU VALUE
    const equMatch = uncommented.match(/^([A-Za-z_][\w]*)\s+EQU\s+(.+)$/i);
    if (equMatch) {
      const val = parseNumberLiteral(equMatch[2]);
      if (val !== null) {
        constants[equMatch[1].toUpperCase()] = val;
      } else {
        diagnostics.push({
          lineNumber,
          message: `Invalid EQU constant value "${equMatch[2]}"`,
          severity: 'error',
        });
      }
      continue;
    }

    // Inline '=' constant: NAME = VALUE
    const eqAssignMatch = uncommented.match(/^([A-Za-z_][\w]*)\s*=\s*(.+)$/);
    if (eqAssignMatch) {
      const val = parseNumberLiteral(eqAssignMatch[2]);
      if (val !== null) {
        constants[eqAssignMatch[1].toUpperCase()] = val;
      }
      continue;
    }

    // Data declarations: [LABEL] DB/DW values
    const dataMatch = uncommented.match(/^(?:([A-Za-z_][\w]*):?\s+)?(DB|DW)\s+(.+)$/i);
    if (dataMatch) {
      const sym = dataMatch[1]?.toUpperCase();
      const directive = dataMatch[2].toUpperCase();
      const args = splitOperands(dataMatch[3]);
      if (sym) {
        dataSymbols[sym] = dataPtr;
      }
      for (const arg of args) {
        if ((arg.startsWith("'") && arg.endsWith("'")) || (arg.startsWith('"') && arg.endsWith('"'))) {
          const str = arg.slice(1, -1);
          for (let c = 0; c < str.length; c++) {
            memory[dataPtr & 0xffff] = str.charCodeAt(c) & 0xff;
            dataPtr = (dataPtr + 1) & 0xffff;
          }
        } else {
          const num = parseNumberLiteral(arg) ?? constants[arg.toUpperCase()];
          if (num === undefined || num === null) {
            diagnostics.push({
              lineNumber,
              message: `Invalid ${directive} value "${arg}"`,
              severity: 'error',
            });
          } else if (directive === 'DB') {
            memory[dataPtr & 0xffff] = num & 0xff;
            dataPtr = (dataPtr + 1) & 0xffff;
          } else {
            memory[dataPtr & 0xffff] = num & 0xff;
            memory[(dataPtr + 1) & 0xffff] = (num >> 8) & 0xff;
            dataPtr = (dataPtr + 2) & 0xffff;
          }
        }
      }
      continue;
    }

    // Handle leading label: LABEL: [optional instruction]
    let rest = uncommented;
    const labelPrefix = rest.match(/^([A-Za-z_][\w]*):\s*(.*)$/);
    if (labelPrefix) {
      labels[labelPrefix[1].toUpperCase()] = rawInstructions.length;
      rest = labelPrefix[2].trim();
      if (!rest) continue;
    }

    // Parse instruction mnemonic + operands
    const parts = rest.match(/^([A-Za-z_][\w]*)(?:\s+(.*))?$/);
    if (!parts) {
      diagnostics.push({
        lineNumber,
        message: `Unrecognized syntax: "${rest}"`,
        severity: 'error',
      });
      continue;
    }

    const mnemonic = parts[1].toUpperCase();
    if (!VALID_MNEMONICS.has(mnemonic)) {
      diagnostics.push({
        lineNumber,
        message: `Unknown 8086 instruction "${mnemonic}"`,
        severity: 'error',
      });
      continue;
    }

    const operandTokens = parts[2] ? splitOperands(parts[2]) : [];
    rawInstructions.push({
      lineNumber,
      source: uncommented,
      mnemonic,
      operandTokens,
    });
  }

  // Pass 2: Resolve operands
  const instructions: AssembledInstruction[] = [];

  for (let idx = 0; idx < rawInstructions.length; idx++) {
    const raw = rawInstructions[idx];
    const operands: ParsedOperand[] = [];

    for (const token of raw.operandTokens) {
      const parsed = resolveOperand(token, labels, dataSymbols, constants, raw.lineNumber, diagnostics);
      operands.push(parsed);
    }

    // Basic operand-count sanity checks
    const zeroArg = new Set(['RET', 'NOP', 'HLT', 'CLC', 'STC', 'CMC']);
    const oneArg = new Set([
      'PUSH', 'POP', 'INC', 'DEC', 'MUL', 'IMUL', 'DIV', 'NEG', 'NOT', 'INT', 'CALL', 'LOOP',
      'JMP', 'JE', 'JZ', 'JNE', 'JNZ', 'JG', 'JNLE', 'JA', 'JNBE', 'JGE', 'JNL', 'JAE', 'JNB', 'JNC',
      'JL', 'JNGE', 'JB', 'JNAE', 'JC', 'JLE', 'JNG', 'JBE', 'JNA', 'JS', 'JNS', 'JO', 'JNO', 'JP', 'JPE', 'JNP', 'JPO',
    ]);
    if (zeroArg.has(raw.mnemonic) && operands.length !== 0) {
      diagnostics.push({
        lineNumber: raw.lineNumber,
        message: `${raw.mnemonic} expects 0 operands, got ${operands.length}`,
        severity: 'error',
      });
    } else if (oneArg.has(raw.mnemonic) && operands.length !== 1) {
      diagnostics.push({
        lineNumber: raw.lineNumber,
        message: `${raw.mnemonic} expects 1 operand, got ${operands.length}`,
        severity: 'error',
      });
    } else if (!zeroArg.has(raw.mnemonic) && !oneArg.has(raw.mnemonic) && operands.length !== 2) {
      diagnostics.push({
        lineNumber: raw.lineNumber,
        message: `${raw.mnemonic} expects 2 operands, got ${operands.length}`,
        severity: 'error',
      });
    }

    instructions.push({
      address: (org + idx * 3) & 0xffff,
      lineNumber: raw.lineNumber,
      source: raw.source,
      mnemonic: raw.mnemonic,
      operands,
    });
  }

  let entryIndex = 0;
  if (entryLabel && labels[entryLabel] !== undefined) {
    entryIndex = labels[entryLabel];
  }

  const ok = !diagnostics.some((d) => d.severity === 'error');
  return {
    ok,
    instructions,
    labels,
    dataSymbols,
    constants,
    memory,
    entryIndex,
    org,
    diagnostics,
    devices,
  };
}

function resolveOperand(
  rawToken: string,
  labels: Record<string, number>,
  dataSymbols: Record<string, number>,
  constants: Record<string, number>,
  lineNumber: number,
  diagnostics: AssemblyDiagnostic[],
): ParsedOperand {
  const token = rawToken.trim();
  const upper = token.toUpperCase();

  // OFFSET symbol
  const offsetMatch = token.match(/^OFFSET\s+([A-Za-z_][\w]*)$/i);
  if (offsetMatch) {
    const sym = offsetMatch[1].toUpperCase();
    if (dataSymbols[sym] !== undefined) {
      return { raw: token, kind: 'imm', imm: dataSymbols[sym], isOffset: true };
    }
    if (labels[sym] !== undefined) {
      return { raw: token, kind: 'imm', imm: labels[sym], isOffset: true };
    }
    diagnostics.push({
      lineNumber,
      message: `Undefined symbol "${offsetMatch[1]}" in OFFSET`,
      severity: 'error',
    });
    return { raw: token, kind: 'imm', imm: 0 };
  }

  // Size-hinted memory: BYTE PTR [...] or WORD PTR [...]
  const ptrMatch = token.match(/^(BYTE|WORD)\s+PTR\s+\[(.+)\]$/i);
  if (ptrMatch) {
    return {
      raw: token,
      kind: 'mem',
      memExpr: ptrMatch[2].trim().toUpperCase(),
      sizeHint: ptrMatch[1].toUpperCase() === 'BYTE' ? 8 : 16,
    };
  }

  // Memory indirect: [...]
  if (token.startsWith('[') && token.endsWith(']')) {
    return {
      raw: token,
      kind: 'mem',
      memExpr: token.slice(1, -1).trim().toUpperCase(),
    };
  }

  // Registers
  if (REG8.has(upper)) return { raw: token, kind: 'reg8', reg: upper };
  if (REG16.has(upper)) return { raw: token, kind: 'reg16', reg: upper };
  if (SEG_REGS.has(upper)) return { raw: token, kind: 'seg', reg: upper };

  // Numeric immediate
  const num = parseNumberLiteral(token);
  if (num !== null) {
    return { raw: token, kind: 'imm', imm: num };
  }

  // EQU constant
  if (constants[upper] !== undefined) {
    return { raw: token, kind: 'imm', imm: constants[upper] };
  }

  // Data symbol
  if (dataSymbols[upper] !== undefined) {
    return { raw: token, kind: 'label', label: upper, imm: dataSymbols[upper] };
  }

  // Code label
  if (labels[upper] !== undefined) {
    return { raw: token, kind: 'label', label: upper };
  }

  diagnostics.push({
    lineNumber,
    message: `Undefined symbol or invalid operand "${token}"`,
    severity: 'error',
  });
  return { raw: token, kind: 'imm', imm: 0 };
}

