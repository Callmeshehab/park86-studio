// Park86 Studio — Cycle-Accurate Virtual Intel 8086 CPU Core
// Supports Registers, Flags, Stack (SS:SP), 64KB RAM, I/O Ports (0..65535), and INT 21h

import { AssembledProgram, ParsedOperand, parseNumberLiteral } from './assembler8086';

export interface CpuFlags {
  CF: number; // Carry Flag (bit 0)
  PF: number; // Parity Flag (bit 2)
  AF: number; // Auxiliary Carry Flag (bit 4)
  ZF: number; // Zero Flag (bit 6)
  SF: number; // Sign Flag (bit 7)
  OF: number; // Overflow Flag (bit 11)
}

export interface StackEntry {
  sp: number;
  value: number;
  lowByte: number;
  highByte: number;
  label?: string;
}

export interface PortBusEvent {
  id: number;
  timestamp: string;
  direction: 'IN' | 'OUT';
  port: number;
  value: number;
  width: 8 | 16;
  device: string;
}

export interface DosLogEntry {
  id: number;
  timestamp: string;
  kind: 'dos' | 'io' | 'system';
  message: string;
}

export interface CpuSnapshot {
  regs: {
    AX: number;
    BX: number;
    CX: number;
    DX: number;
    SI: number;
    DI: number;
    BP: number;
    SP: number;
    IP: number;
    CS: number;
    DS: number;
    SS: number;
    ES: number;
  };
  flags: CpuFlags;
  pcIndex: number;
  activeLine: number | null;
  halted: boolean;
  cycles: number;
  stackEntries: StackEntry[];
  ports: Record<number, number>;
  lastIoEvent: PortBusEvent | null;
  lastInstruction: string;
}

export const WATCHED_PORTS = [4, 7, 125, 127, 130, 131, 199, 200] as const;

export function getPortDeviceName(port: number): string {
  switch (port) {
    case 4:
      return 'Traffic Lights (04h)';
    case 7:
      return 'Stepper Motor (07h)';
    case 125:
      return 'Thermometer IN (7Dh)';
    case 127:
      return 'Heater Control (7Fh)';
    case 130:
      return 'Status / Fan Reg (82h)';
    case 131:
      return 'Dashboard Inputs (83h)';
    case 199:
      return '7-Segment Low (C7h)';
    case 200:
      return '7-Segment High (C8h)';
    default:
      return `Port ${port.toString(16).toUpperCase().padStart(2, '0')}h`;
  }
}

function calcParity(lowByte: number): number {
  let v = lowByte & 0xff;
  let ones = 0;
  for (let i = 0; i < 8; i++) {
    ones += (v >> i) & 1;
  }
  return ones % 2 === 0 ? 1 : 0;
}

function nowTimeStr(): string {
  const d = new Date();
  return d.toLocaleTimeString([], { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

export class Virtual8086CPU {
  public regs = {
    AX: 0,
    BX: 0,
    CX: 0,
    DX: 0,
    SI: 0,
    DI: 0,
    BP: 0,
    SP: 0xfffe,
    IP: 0x0100,
    CS: 0x0700,
    DS: 0x0700,
    SS: 0x0700,
    ES: 0x0700,
  };

  public flags: CpuFlags = { CF: 0, PF: 0, AF: 0, ZF: 0, SF: 0, OF: 0 };
  public memory: Uint8Array = new Uint8Array(65536);
  public ioPorts: Uint8Array = new Uint8Array(65536);
  public program: AssembledProgram | null = null;
  public pcIndex: number = 0;
  public halted: boolean = false;
  public cycles: number = 0;
  public lastIoEvent: PortBusEvent | null = null;
  public lastInstruction: string = 'NOP';
  public stackLabels: Map<number, string> = new Map();

  private eventId = 1;
  public onPortWrite?: (port: number, value: number, width: 8 | 16) => void;
  public onDosLog?: (entry: DosLogEntry) => void;

  constructor() {
    this.ioPorts[125] = 26; // Default 26 C ambient garage temperature
  }

  public loadProgram(program: AssembledProgram): void {
    this.program = program;
    this.reset(true);
  }

  public reset(preserveTemperature = true): void {
    const prevTemp = this.ioPorts[125] || 26;
    this.regs = {
      AX: 0,
      BX: 0,
      CX: 0,
      DX: 0,
      SI: 0,
      DI: 0,
      BP: 0,
      SP: 0xfffe,
      IP: this.program?.org ?? 0x0100,
      CS: 0x0700,
      DS: 0x0700,
      SS: 0x0700,
      ES: 0x0700,
    };
    this.flags = { CF: 0, PF: 0, AF: 0, ZF: 0, SF: 0, OF: 0 };
    this.memory = new Uint8Array(65536);
    if (this.program) {
      this.memory.set(this.program.memory);
    }
    this.ioPorts.fill(0);
    this.ioPorts[125] = preserveTemperature ? prevTemp : 26;
    this.pcIndex = this.program?.entryIndex ?? 0;
    this.halted = false;
    this.cycles = 0;
    this.stackLabels.clear();
    this.lastIoEvent = null;
    this.lastInstruction = 'RESET';
    if (this.program && this.program.instructions[this.pcIndex]) {
      this.regs.IP = this.program.instructions[this.pcIndex].address;
    }
  }

  public writeExternalPort(port: number, value: number): void {
    this.ioPorts[port & 0xffff] = value & 0xff;
  }

  public readPortByte(port: number): number {
    return this.ioPorts[port & 0xffff];
  }

  public readPortWord(port: number): number {
    const lo = this.ioPorts[port & 0xffff];
    const hi = this.ioPorts[(port + 1) & 0xffff];
    return lo | (hi << 8);
  }

  public getReg(name: string): number {
    switch (name) {
      case 'AX': return this.regs.AX;
      case 'BX': return this.regs.BX;
      case 'CX': return this.regs.CX;
      case 'DX': return this.regs.DX;
      case 'SI': return this.regs.SI;
      case 'DI': return this.regs.DI;
      case 'BP': return this.regs.BP;
      case 'SP': return this.regs.SP;
      case 'CS': return this.regs.CS;
      case 'DS': return this.regs.DS;
      case 'SS': return this.regs.SS;
      case 'ES': return this.regs.ES;
      case 'AL': return this.regs.AX & 0xff;
      case 'AH': return (this.regs.AX >> 8) & 0xff;
      case 'BL': return this.regs.BX & 0xff;
      case 'BH': return (this.regs.BX >> 8) & 0xff;
      case 'CL': return this.regs.CX & 0xff;
      case 'CH': return (this.regs.CX >> 8) & 0xff;
      case 'DL': return this.regs.DX & 0xff;
      case 'DH': return (this.regs.DX >> 8) & 0xff;
      default: return 0;
    }
  }

  public setReg(name: string, val: number): void {
    const v16 = val & 0xffff;
    const v8 = val & 0xff;
    switch (name) {
      case 'AX': this.regs.AX = v16; break;
      case 'BX': this.regs.BX = v16; break;
      case 'CX': this.regs.CX = v16; break;
      case 'DX': this.regs.DX = v16; break;
      case 'SI': this.regs.SI = v16; break;
      case 'DI': this.regs.DI = v16; break;
      case 'BP': this.regs.BP = v16; break;
      case 'SP': this.regs.SP = v16; break;
      case 'CS': this.regs.CS = v16; break;
      case 'DS': this.regs.DS = v16; break;
      case 'SS': this.regs.SS = v16; break;
      case 'ES': this.regs.ES = v16; break;
      case 'AL': this.regs.AX = (this.regs.AX & 0xff00) | v8; break;
      case 'AH': this.regs.AX = (this.regs.AX & 0x00ff) | (v8 << 8); break;
      case 'BL': this.regs.BX = (this.regs.BX & 0xff00) | v8; break;
      case 'BH': this.regs.BX = (this.regs.BX & 0x00ff) | (v8 << 8); break;
      case 'CL': this.regs.CX = (this.regs.CX & 0xff00) | v8; break;
      case 'CH': this.regs.CX = (this.regs.CX & 0x00ff) | (v8 << 8); break;
      case 'DL': this.regs.DX = (this.regs.DX & 0xff00) | v8; break;
      case 'DH': this.regs.DX = (this.regs.DX & 0x00ff) | (v8 << 8); break;
    }
  }

  private evalMemAddress(expr: string): number {
    const tokens = expr.split('+').map((t) => t.trim());
    let total = 0;
    for (const t of tokens) {
      if (['BX', 'BP', 'SI', 'DI', 'AX', 'CX', 'DX'].includes(t)) {
        total += this.getReg(t);
      } else if (this.program?.dataSymbols[t] !== undefined) {
        total += this.program.dataSymbols[t];
      } else if (this.program?.constants[t] !== undefined) {
        total += this.program.constants[t];
      } else {
        const n = parseNumberLiteral(t);
        if (n !== null) total += n;
      }
    }
    return total & 0xffff;
  }

  private operandWidth(op: ParsedOperand, fallback: 8 | 16 = 16): 8 | 16 {
    if (op.kind === 'reg8') return 8;
    if (op.kind === 'reg16' || op.kind === 'seg') return 16;
    if (op.sizeHint) return op.sizeHint;
    return fallback;
  }

  private readOperand(op: ParsedOperand, width: 8 | 16): number {
    const mask = width === 8 ? 0xff : 0xffff;
    if (op.kind === 'reg8' || op.kind === 'reg16' || op.kind === 'seg') {
      return this.getReg(op.reg!) & mask;
    }
    if (op.kind === 'imm') {
      return (op.imm ?? 0) & mask;
    }
    if (op.kind === 'label') {
      const addr = op.imm ?? 0;
      if (width === 8) return this.memory[addr & 0xffff];
      return this.memory[addr & 0xffff] | (this.memory[(addr + 1) & 0xffff] << 8);
    }
    if (op.kind === 'mem') {
      const addr = this.evalMemAddress(op.memExpr ?? '0');
      if (width === 8) return this.memory[addr];
      return this.memory[addr] | (this.memory[(addr + 1) & 0xffff] << 8);
    }
    return 0;
  }

  private writeOperand(op: ParsedOperand, value: number, width: 8 | 16): void {
    if (op.kind === 'reg8' || op.kind === 'reg16' || op.kind === 'seg') {
      this.setReg(op.reg!, value);
      return;
    }
    if (op.kind === 'mem' || op.kind === 'label') {
      const addr = op.kind === 'mem' ? this.evalMemAddress(op.memExpr ?? '0') : (op.imm ?? 0);
      this.memory[addr & 0xffff] = value & 0xff;
      if (width === 16) {
        this.memory[(addr + 1) & 0xffff] = (value >> 8) & 0xff;
      }
    }
  }

  private pushWord(val: number, label?: string): void {
    this.regs.SP = (this.regs.SP - 2) & 0xffff;
    this.memory[this.regs.SP] = val & 0xff;
    this.memory[(this.regs.SP + 1) & 0xffff] = (val >> 8) & 0xff;
    if (label) {
      this.stackLabels.set(this.regs.SP, label);
    }
  }

  private popWord(): number {
    const lo = this.memory[this.regs.SP];
    const hi = this.memory[(this.regs.SP + 1) & 0xffff];
    this.stackLabels.delete(this.regs.SP);
    this.regs.SP = (this.regs.SP + 2) & 0xffff;
    return lo | (hi << 8);
  }

  private updateSZP(res: number, width: 8 | 16): void {
    const mask = width === 8 ? 0xff : 0xffff;
    const signBit = width === 8 ? 0x80 : 0x8000;
    const masked = res & mask;
    this.flags.ZF = masked === 0 ? 1 : 0;
    this.flags.SF = (masked & signBit) !== 0 ? 1 : 0;
    this.flags.PF = calcParity(masked & 0xff);
  }

  private addWithFlags(a: number, b: number, carryIn: number, width: 8 | 16, setCF = true): number {
    const mask = width === 8 ? 0xff : 0xffff;
    const signBit = width === 8 ? 0x80 : 0x8000;
    const ua = a & mask;
    const ub = b & mask;
    const full = ua + ub + carryIn;
    const res = full & mask;
    if (setCF) this.flags.CF = full > mask ? 1 : 0;
    this.flags.AF = ((ua & 0xf) + (ub & 0xf) + carryIn) > 0xf ? 1 : 0;
    this.flags.OF = (~(ua ^ ub) & (ua ^ res) & signBit) !== 0 ? 1 : 0;
    this.updateSZP(res, width);
    return res;
  }

  private subWithFlags(a: number, b: number, borrowIn: number, width: 8 | 16, setCF = true): number {
    const mask = width === 8 ? 0xff : 0xffff;
    const signBit = width === 8 ? 0x80 : 0x8000;
    const ua = a & mask;
    const ub = b & mask;
    const full = ua - ub - borrowIn;
    const res = full & mask;
    if (setCF) this.flags.CF = full < 0 ? 1 : 0;
    this.flags.AF = ((ua & 0xf) - (ub & 0xf) - borrowIn) < 0 ? 1 : 0;
    this.flags.OF = ((ua ^ ub) & (ua ^ res) & signBit) !== 0 ? 1 : 0;
    this.updateSZP(res, width);
    return res;
  }

  private emitLog(kind: DosLogEntry['kind'], message: string): void {
    this.onDosLog?.({
      id: this.eventId++,
      timestamp: nowTimeStr(),
      kind,
      message,
    });
  }

  private resolveJumpTarget(op: ParsedOperand): number | null {
    if (!this.program) return null;
    if (op.kind === 'label' && op.label && this.program.labels[op.label] !== undefined) {
      return this.program.labels[op.label];
    }
    return null;
  }

  public step(): boolean {
    if (!this.program || this.halted) return false;
    if (this.pcIndex < 0 || this.pcIndex >= this.program.instructions.length) {
      this.halted = true;
      return false;
    }

    const instr = this.program.instructions[this.pcIndex];
    this.regs.IP = instr.address;
    this.lastInstruction = instr.source;
    this.cycles++;

    const op = instr.mnemonic;
    const [o1, o2] = instr.operands;
    let nextPc = this.pcIndex + 1;

    const inferWidth = (): 8 | 16 => {
      if (o1 && (o1.kind === 'reg8' || o1.sizeHint === 8)) return 8;
      if (o2 && (o2.kind === 'reg8' || o2.sizeHint === 8)) return 8;
      if (o1 && (o1.kind === 'reg16' || o1.kind === 'seg' || o1.sizeHint === 16)) return 16;
      if (o2 && (o2.kind === 'reg16' || o2.kind === 'seg' || o2.sizeHint === 16)) return 16;
      return 16;
    };

    switch (op) {
      case 'NOP':
        break;
      case 'HLT':
        this.halted = true;
        break;
      case 'CLC':
        this.flags.CF = 0;
        break;
      case 'STC':
        this.flags.CF = 1;
        break;
      case 'CMC':
        this.flags.CF = this.flags.CF ? 0 : 1;
        break;

      case 'MOV': {
        const w = inferWidth();
        const val = this.readOperand(o2, w);
        this.writeOperand(o1, val, w);
        break;
      }
      case 'XCHG': {
        const w = inferWidth();
        const v1 = this.readOperand(o1, w);
        const v2 = this.readOperand(o2, w);
        this.writeOperand(o1, v2, w);
        this.writeOperand(o2, v1, w);
        break;
      }
      case 'LEA': {
        let addr = 0;
        if (o2.kind === 'label') addr = o2.imm ?? 0;
        else if (o2.kind === 'mem') addr = this.evalMemAddress(o2.memExpr ?? '0');
        else if (o2.kind === 'imm') addr = o2.imm ?? 0;
        this.writeOperand(o1, addr, 16);
        break;
      }
      case 'PUSH': {
        const val = this.readOperand(o1, 16);
        this.pushWord(val, o1.raw.toUpperCase());
        break;
      }
      case 'POP': {
        const val = this.popWord();
        this.writeOperand(o1, val, 16);
        break;
      }

      case 'IN': {
        const w = this.operandWidth(o1, 8);
        const port = o2.kind === 'reg16' ? this.getReg(o2.reg!) : (o2.imm ?? 0) & 0xffff;
        const val = w === 8 ? this.readPortByte(port) : this.readPortWord(port);
        this.writeOperand(o1, val, w);
        this.lastIoEvent = {
          id: this.eventId++,
          timestamp: nowTimeStr(),
          direction: 'IN',
          port,
          value: val,
          width: w,
          device: getPortDeviceName(port),
        };
        break;
      }
      case 'OUT': {
        const w = this.operandWidth(o2, 8);
        const port = o1.kind === 'reg16' ? this.getReg(o1.reg!) : (o1.imm ?? 0) & 0xffff;
        const val = this.readOperand(o2, w);
        this.ioPorts[port & 0xffff] = val & 0xff;
        if (w === 16) {
          this.ioPorts[(port + 1) & 0xffff] = (val >> 8) & 0xff;
        }
        this.lastIoEvent = {
          id: this.eventId++,
          timestamp: nowTimeStr(),
          direction: 'OUT',
          port,
          value: val,
          width: w,
          device: getPortDeviceName(port),
        };
        this.onPortWrite?.(port, val, w);
        break;
      }

      case 'ADD':
      case 'ADC': {
        const w = inferWidth();
        const a = this.readOperand(o1, w);
        const b = this.readOperand(o2, w);
        const res = this.addWithFlags(a, b, op === 'ADC' ? this.flags.CF : 0, w, true);
        this.writeOperand(o1, res, w);
        break;
      }
      case 'SUB':
      case 'SBB': {
        const w = inferWidth();
        const a = this.readOperand(o1, w);
        const b = this.readOperand(o2, w);
        const res = this.subWithFlags(a, b, op === 'SBB' ? this.flags.CF : 0, w, true);
        this.writeOperand(o1, res, w);
        break;
      }
      case 'CMP': {
        const w = inferWidth();
        const a = this.readOperand(o1, w);
        const b = this.readOperand(o2, w);
        this.subWithFlags(a, b, 0, w, true);
        break;
      }
      case 'INC': {
        const w = this.operandWidth(o1, 16);
        const a = this.readOperand(o1, w);
        const res = this.addWithFlags(a, 1, 0, w, false);
        this.writeOperand(o1, res, w);
        break;
      }
      case 'DEC': {
        const w = this.operandWidth(o1, 16);
        const a = this.readOperand(o1, w);
        const res = this.subWithFlags(a, 1, 0, w, false);
        this.writeOperand(o1, res, w);
        break;
      }
      case 'NEG': {
        const w = this.operandWidth(o1, 16);
        const a = this.readOperand(o1, w);
        const res = this.subWithFlags(0, a, 0, w, true);
        this.flags.CF = a === 0 ? 0 : 1;
        this.writeOperand(o1, res, w);
        break;
      }
      case 'MUL':
      case 'IMUL': {
        const w = this.operandWidth(o1, 8);
        if (w === 8) {
          const a = this.getReg('AL');
          const b = this.readOperand(o1, 8);
          const prod = op === 'IMUL'
            ? ((a << 24) >> 24) * ((b << 24) >> 24)
            : a * b;
          this.regs.AX = prod & 0xffff;
          const high = (this.regs.AX >> 8) & 0xff;
          this.flags.CF = high !== 0 ? 1 : 0;
          this.flags.OF = this.flags.CF;
        } else {
          const a = this.regs.AX;
          const b = this.readOperand(o1, 16);
          const prod = op === 'IMUL'
            ? ((a << 16) >> 16) * ((b << 16) >> 16)
            : a * b;
          this.regs.AX = prod & 0xffff;
          this.regs.DX = (prod >>> 16) & 0xffff;
          this.flags.CF = this.regs.DX !== 0 ? 1 : 0;
          this.flags.OF = this.flags.CF;
        }
        break;
      }
      case 'DIV': {
        const w = this.operandWidth(o1, 8);
        const divisor = this.readOperand(o1, w);
        if (divisor !== 0) {
          if (w === 8) {
            const dividend = this.regs.AX;
            const q = Math.floor(dividend / divisor) & 0xff;
            const r = (dividend % divisor) & 0xff;
            this.setReg('AL', q);
            this.setReg('AH', r);
          } else {
            const dividend = (this.regs.DX * 65536) + this.regs.AX;
            const q = Math.floor(dividend / divisor) & 0xffff;
            const r = (dividend % divisor) & 0xffff;
            this.regs.AX = q;
            this.regs.DX = r;
          }
        }
        break;
      }

      case 'AND':
      case 'OR':
      case 'XOR':
      case 'TEST': {
        const w = inferWidth();
        const a = this.readOperand(o1, w);
        const b = this.readOperand(o2, w);
        let res = 0;
        if (op === 'AND' || op === 'TEST') res = a & b;
        else if (op === 'OR') res = a | b;
        else res = a ^ b;
        this.flags.CF = 0;
        this.flags.OF = 0;
        this.updateSZP(res, w);
        if (op !== 'TEST') this.writeOperand(o1, res, w);
        break;
      }
      case 'NOT': {
        const w = this.operandWidth(o1, 16);
        const a = this.readOperand(o1, w);
        const mask = w === 8 ? 0xff : 0xffff;
        this.writeOperand(o1, (~a) & mask, w);
        break;
      }

      case 'SHL':
      case 'SAL':
      case 'SHR':
      case 'SAR':
      case 'ROL':
      case 'ROR':
      case 'RCL':
      case 'RCR': {
        const w = this.operandWidth(o1, 8);
        const bits = w;
        const mask = w === 8 ? 0xff : 0xffff;
        const msb = 1 << (bits - 1);
        let val = this.readOperand(o1, w);
        const count = (this.readOperand(o2, 8)) & 0x1f;
        let cf = this.flags.CF;
        for (let c = 0; c < count; c++) {
          if (op === 'SHL' || op === 'SAL') {
            cf = (val & msb) ? 1 : 0;
            val = (val << 1) & mask;
          } else if (op === 'SHR') {
            cf = val & 1;
            val = val >>> 1;
          } else if (op === 'SAR') {
            cf = val & 1;
            const sign = val & msb;
            val = (val >>> 1) | sign;
          } else if (op === 'ROL') {
            cf = (val & msb) ? 1 : 0;
            val = ((val << 1) | cf) & mask;
          } else if (op === 'ROR') {
            cf = val & 1;
            val = (val >>> 1) | (cf ? msb : 0);
          } else if (op === 'RCL') {
            const nextCf = (val & msb) ? 1 : 0;
            val = ((val << 1) | cf) & mask;
            cf = nextCf;
          } else if (op === 'RCR') {
            const nextCf = val & 1;
            val = (val >>> 1) | (cf ? msb : 0);
            cf = nextCf;
          }
        }
        if (count > 0) {
          this.flags.CF = cf;
          if (op === 'SHL' || op === 'SAL' || op === 'SHR' || op === 'SAR') {
            this.updateSZP(val, w);
          }
        }
        this.writeOperand(o1, val, w);
        break;
      }

      case 'JMP': {
        const target = this.resolveJumpTarget(o1);
        if (target !== null) nextPc = target;
        break;
      }
      case 'JE':
      case 'JZ':
        if (this.flags.ZF === 1) nextPc = this.resolveJumpTarget(o1) ?? nextPc;
        break;
      case 'JNE':
      case 'JNZ':
        if (this.flags.ZF === 0) nextPc = this.resolveJumpTarget(o1) ?? nextPc;
        break;
      case 'JG':
      case 'JNLE':
        if (this.flags.ZF === 0 && this.flags.SF === this.flags.OF) nextPc = this.resolveJumpTarget(o1) ?? nextPc;
        break;
      case 'JGE':
      case 'JNL':
        if (this.flags.SF === this.flags.OF) nextPc = this.resolveJumpTarget(o1) ?? nextPc;
        break;
      case 'JL':
      case 'JNGE':
        if (this.flags.SF !== this.flags.OF) nextPc = this.resolveJumpTarget(o1) ?? nextPc;
        break;
      case 'JLE':
      case 'JNG':
        if (this.flags.ZF === 1 || this.flags.SF !== this.flags.OF) nextPc = this.resolveJumpTarget(o1) ?? nextPc;
        break;
      case 'JA':
      case 'JNBE':
        if (this.flags.CF === 0 && this.flags.ZF === 0) nextPc = this.resolveJumpTarget(o1) ?? nextPc;
        break;
      case 'JAE':
      case 'JNB':
      case 'JNC':
        if (this.flags.CF === 0) nextPc = this.resolveJumpTarget(o1) ?? nextPc;
        break;
      case 'JB':
      case 'JNAE':
      case 'JC':
        if (this.flags.CF === 1) nextPc = this.resolveJumpTarget(o1) ?? nextPc;
        break;
      case 'JBE':
      case 'JNA':
        if (this.flags.CF === 1 || this.flags.ZF === 1) nextPc = this.resolveJumpTarget(o1) ?? nextPc;
        break;
      case 'JS':
        if (this.flags.SF === 1) nextPc = this.resolveJumpTarget(o1) ?? nextPc;
        break;
      case 'JNS':
        if (this.flags.SF === 0) nextPc = this.resolveJumpTarget(o1) ?? nextPc;
        break;
      case 'JO':
        if (this.flags.OF === 1) nextPc = this.resolveJumpTarget(o1) ?? nextPc;
        break;
      case 'JNO':
        if (this.flags.OF === 0) nextPc = this.resolveJumpTarget(o1) ?? nextPc;
        break;
      case 'JP':
      case 'JPE':
        if (this.flags.PF === 1) nextPc = this.resolveJumpTarget(o1) ?? nextPc;
        break;
      case 'JNP':
      case 'JPO':
        if (this.flags.PF === 0) nextPc = this.resolveJumpTarget(o1) ?? nextPc;
        break;

      case 'LOOP': {
        this.regs.CX = (this.regs.CX - 1) & 0xffff;
        if (this.regs.CX !== 0) {
          nextPc = this.resolveJumpTarget(o1) ?? nextPc;
        }
        break;
      }

      case 'CALL': {
        const target = this.resolveJumpTarget(o1);
        if (target !== null) {
          this.pushWord(nextPc, `RET->${o1.raw}`);
          nextPc = target;
        }
        break;
      }
      case 'RET': {
        if (this.regs.SP <= 0xfffc) {
          nextPc = this.popWord();
        } else {
          this.halted = true;
        }
        break;
      }

      case 'INT': {
        const intNum = (o1.imm ?? 0) & 0xff;
        if (intNum === 0x20) {
          this.halted = true;
          this.emitLog('dos', 'INT 20h — Program terminated normally.');
        } else if (intNum === 0x21) {
          const ah = (this.regs.AX >> 8) & 0xff;
          if (ah === 0x02) {
            const ch = String.fromCharCode(this.regs.DX & 0xff);
            this.emitLog('dos', `INT 21h/02h -> '${ch}'`);
          } else if (ah === 0x09) {
            let ptr = this.regs.DX & 0xffff;
            let str = '';
            for (let k = 0; k < 160; k++) {
              const byte = this.memory[(ptr + k) & 0xffff];
              if (byte === 0x24 || byte === 0x00) break; // '$' terminator
              str += String.fromCharCode(byte);
            }
            this.emitLog('dos', str || '(empty string)');
          } else if (ah === 0x4c) {
            this.halted = true;
            this.emitLog('dos', `INT 21h/4Ch — Exit code ${(this.regs.AX & 0xff).toString(16).toUpperCase()}h`);
          }
        }
        break;
      }
    }

    this.pcIndex = nextPc;
    if (this.program.instructions[this.pcIndex]) {
      this.regs.IP = this.program.instructions[this.pcIndex].address;
    }
    return true;
  }

  public getSnapshot(): CpuSnapshot {
    const stackEntries: StackEntry[] = [];
    let sp = this.regs.SP;
    while (sp < 0xfffe && stackEntries.length < 10) {
      const lo = this.memory[sp];
      const hi = this.memory[(sp + 1) & 0xffff];
      stackEntries.push({
        sp,
        value: lo | (hi << 8),
        lowByte: lo,
        highByte: hi,
        label: this.stackLabels.get(sp),
      });
      sp = (sp + 2) & 0xffff;
    }

    const ports: Record<number, number> = {};
    for (const p of WATCHED_PORTS) {
      ports[p] = this.ioPorts[p];
    }

    const activeInstr = this.program?.instructions[this.pcIndex];

    return {
      regs: { ...this.regs },
      flags: { ...this.flags },
      pcIndex: this.pcIndex,
      activeLine: activeInstr ? activeInstr.lineNumber : null,
      halted: this.halted,
      cycles: this.cycles,
      stackEntries,
      ports,
      lastIoEvent: this.lastIoEvent,
      lastInstruction: this.lastInstruction,
    };
  }
}

