import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Layers, Activity, Radio, Cpu } from 'lucide-react';
import { CpuSnapshot } from '../../engine/cpu8086';
import { EngineMode } from '../TopBar';
import { Mascot86 } from '../Mascot86';

interface CpuStackPanelProps {
  snapshot: CpuSnapshot;
  engineMode?: EngineMode;
  livePorts?: Record<number, number>;
  emuProgramActive?: boolean;
  bridgeIoFile?: string;
}

function hex4(v: number): string {
  return (v & 0xffff).toString(16).toUpperCase().padStart(4, '0');
}

function hex2(v: number): string {
  return (v & 0xff).toString(16).toUpperCase().padStart(2, '0');
}

const FLAG_META = [
  { key: 'CF' as const, name: 'Carry' },
  { key: 'PF' as const, name: 'Parity' },
  { key: 'AF' as const, name: 'Aux Carry' },
  { key: 'ZF' as const, name: 'Zero' },
  { key: 'SF' as const, name: 'Sign' },
  { key: 'OF' as const, name: 'Overflow' },
];

const LIVE_BUS_PORTS = [
  { port: 4, hex: '04h', name: 'Traffic Lights', reg: 'AL' },
  { port: 7, hex: '07h', name: 'Stepper Motor', reg: 'BL' },
  { port: 125, hex: '7Dh', name: 'Thermometer IN', reg: 'AL' },
  { port: 127, hex: '7Fh', name: 'Heater Control', reg: 'AL' },
  { port: 130, hex: '82h', name: 'Status / Fan', reg: 'DL' },
  { port: 131, hex: '83h', name: 'Dashboard Pulse', reg: 'AL' },
  { port: 199, hex: 'C7h', name: '7-Segment Low', reg: 'SI (Lo)' },
  { port: 200, hex: 'C8h', name: '7-Segment High', reg: 'SI (Hi)' },
];

export const CpuStackPanel: React.FC<CpuStackPanelProps> = ({
  snapshot,
  engineMode = 'virtual',
  livePorts,
  emuProgramActive = true,
  bridgeIoFile,
}) => {
  const prevRegsRef = useRef(snapshot.regs);
  const [changedKeys, setChangedKeys] = useState<Set<string>>(new Set());

  useEffect(() => {
    const prev = prevRegsRef.current;
    const diff = new Set<string>();
    (Object.keys(snapshot.regs) as Array<keyof typeof snapshot.regs>).forEach((k) => {
      if (prev[k] !== snapshot.regs[k]) {
        diff.add(k);
      }
    });
    prevRegsRef.current = snapshot.regs;
    if (diff.size > 0) {
      setChangedKeys(diff);
      const t = window.setTimeout(() => setChangedKeys(new Set()), 420);
      return () => window.clearTimeout(t);
    }
  }, [snapshot.regs]);

  // In Live emu8086 Bridge Mode, display exact real-time emu8086.io hardware bus values
  // instead of stale frozen Virtual 8086 CPU registers!
  if (engineMode === 'bridge') {
    const p = livePorts || {};
    const segVal = ((p[200] ?? 0) << 8) | (p[199] ?? 0);
    const stepperByte = p[7] ?? 0;
    const coilPhase = stepperByte & 0x0f;
    const statusByte = p[130] ?? 0;
    const tempByte = p[125] ?? 0;
    const trafficByte = p[4] ?? 0;

    return (
      <div className="flex flex-col gap-3.5">
        {/* Live emu8086 Bus Status Banner */}
        <div
          className={`flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl border ${
            emuProgramActive
              ? 'bg-[#7BE3B5]/12 border-[#7BE3B5]/35 text-[#146C2E] dark:text-[#7BE3B5]'
              : 'bg-[#FDE08D]/14 border-[#FDE08D]/40 text-[#9A5B00] dark:text-[#FDE08D]'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <Radio className="w-4 h-4 shrink-0" />
            <span className="font-chalk-title text-[13px] font-bold truncate">
              {emuProgramActive
                ? 'Live emu8086.io Mirror (50 Hz)'
                : 'emu8086 Paused — Press ▶ Run in emu8086'}
            </span>
          </div>
          <span className="font-mono text-[10.5px] px-2 py-0.5 rounded-md bg-black/5 dark:bg-white/10 shrink-0">
            {bridgeIoFile || 'emu8086.io'}
          </span>
        </div>

        {/* Derived Hardware-Synced Registers */}
        <div>
          <div className="font-chalk-title text-[13px] font-bold text-[#6E6E73] dark:text-[#B4B0A4] mb-2">
            Live Hardware-Mirrored Registers (from emu8086.io)
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            {[
              {
                name: 'SI',
                role: 'Free Spots (Port C7h)',
                val: `${hex4(segVal)}h`,
                sub: `${segVal} spots`,
              },
              {
                name: 'BL',
                role: 'Stepper Coil (Port 07h)',
                val: `${hex2(coilPhase)}h`,
                sub: (stepperByte & 0x80) !== 0 ? 'READY (bit7=1)' : `raw ${hex2(stepperByte)}h`,
              },
              {
                name: 'DL',
                role: 'Status / Fan (Port 82h)',
                val: `${hex2(statusByte)}h`,
                sub: `Fan:${statusByte & 1} Full:${(statusByte >> 2) & 1} Emg:${(statusByte >> 3) & 1}`,
              },
              {
                name: 'AL',
                role: 'Thermo / Signal (7Dh / 04h)',
                val: `${hex2(tempByte)}h`,
                sub: `${tempByte}°C · 04h=${hex2(trafficByte)}h`,
              },
            ].map((item) => (
              <div
                key={item.name}
                className="rounded-xl p-2.5 border border-dashed border-black/[0.1] dark:border-[#F4F1E8]/[0.14] bg-[#FAFAFC] dark:bg-[#101219]"
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="font-mono text-[12px] font-bold text-[#0071E3] dark:text-[#7CC4FA]">
                    {item.name}
                  </span>
                  <span className="text-[10px] text-[#6E6E73] dark:text-[#A1A1AA] truncate ml-1">
                    {item.role}
                  </span>
                </div>
                <div className="font-chalk-data text-[20px] font-bold tracking-wider text-[#1D1D1F] dark:text-[#F4F1E8]">
                  {item.val}
                </div>
                <div className="mt-1 font-mono text-[10.5px] text-[#6E6E73] dark:text-[#B4B0A4]">
                  {item.sub}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Complete 8-Port Raw Bus Table */}
        <div>
          <div className="font-chalk-title text-[13px] font-bold text-[#6E6E73] dark:text-[#B4B0A4] mb-2">
            Exact Byte Map in emu8086.io
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {LIVE_BUS_PORTS.map((row) => {
              const v = p[row.port] ?? 0;
              return (
                <div
                  key={row.port}
                  className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-[#F5F5F7]/80 dark:bg-[#0C0E14] border border-black/[0.06] dark:border-white/[0.07] font-mono text-[11px]"
                >
                  <span className="text-[#6E6E73] dark:text-[#A1A1AA] truncate">
                    <strong className="text-[#1D1D1F] dark:text-[#F4F1E8]">{row.hex}</strong> {row.name}
                  </span>
                  <span className="font-bold text-[#0071E3] dark:text-[#7CC4FA] ml-2 shrink-0">
                    {hex2(v)}h
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Helpful Technical Note */}
        <div className="rounded-xl p-3 border border-dashed border-black/[0.1] dark:border-[#F4F1E8]/[0.14] bg-[#F5F3EC]/70 dark:bg-[#13161E] flex items-start gap-2.5 text-[12px] font-chalk-title text-[#52525B] dark:text-[#B4B0A4]">
          <Cpu className="w-4 h-4 text-[#7CC4FA] shrink-0 mt-0.5" />
          <div className="leading-snug">
            <strong className="text-[#1D1D1F] dark:text-[#F4F1E8]">Why AX/CX/IP aren&apos;t shown here in Live mode:</strong>{' '}
            emu8086.exe only exports I/O ports via <code className="font-mono text-[11px]">emu8086.io</code>; internal registers (AX, CX, SP, IP) update directly inside the emu8086 debugger window. Switch to{' '}
            <strong>Virtual 8086</strong> anytime to inspect every register &amp; stack PUSH/POP inside Park86.
          </div>
        </div>
      </div>
    );
  }

  const gpPairs: Array<{ name: 'AX' | 'BX' | 'CX' | 'DX'; hi: string; lo: string; role: string }> = [
    { name: 'AX', hi: 'AH', lo: 'AL', role: 'Accumulator / I/O' },
    { name: 'BX', hi: 'BH', lo: 'BL', role: 'Base / Stepper Coil' },
    { name: 'CX', hi: 'CH', lo: 'CL', role: 'Loop Counter' },
    { name: 'DX', hi: 'DH', lo: 'DL', role: 'Data / Fan Status' },
  ];

  const pointerRegs: Array<{ name: 'SI' | 'DI' | 'SP' | 'IP'; role: string }> = [
    { name: 'SI', role: 'Free Spots' },
    { name: 'DI', role: 'Dest Index' },
    { name: 'SP', role: 'Stack Ptr' },
    { name: 'IP', role: 'Instr Ptr' },
  ];

  return (
    <div className="flex flex-col gap-3.5">
      {/* Live Execution Pipeline Banner */}
      <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-gradient-to-r from-[#0071E3]/10 to-transparent dark:from-[#0071E3]/18 border border-[#0071E3]/25">
        <div className="flex items-center gap-2 min-w-0">
          <span className="relative flex h-2.5 w-2.5 shrink-0">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#0071E3] opacity-60" />
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#0071E3]" />
          </span>
          <Activity className="w-3.5 h-3.5 text-[#0071E3] shrink-0" />
          <span className="font-mono text-[12px] font-bold text-[#1D1D1F] dark:text-[#F5F5F7] truncate">
            {snapshot.lastInstruction}
          </span>
        </div>
        <span className="font-mono text-[11px] px-2 py-0.5 rounded-md bg-white/80 dark:bg-black/30 text-[#6E6E73] dark:text-[#A1A1AA] shrink-0">
          {snapshot.cycles} cyc
        </span>
      </div>

      {/* General Purpose 16-bit & 8-bit Split Registers */}
      <div>
        <div className="font-chalk-title text-[13px] font-bold text-[#6E6E73] dark:text-[#A1A1AA] mb-2">
          General-Purpose Registers (16-Bit / 8-Bit)
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          {gpPairs.map((reg) => {
            const val = snapshot.regs[reg.name];
            const hi = (val >> 8) & 0xff;
            const lo = val & 0xff;
            const changed = changedKeys.has(reg.name);
            return (
              <motion.div
                key={reg.name}
                animate={
                  changed
                    ? {
                        scale: [1, 1.025, 1],
                        borderColor: 'rgba(0, 113, 227, 0.85)',
                        boxShadow: '0 0 18px rgba(0, 113, 227, 0.22)',
                      }
                    : {
                        scale: 1,
                        borderColor: 'rgba(128, 128, 128, 0.14)',
                        boxShadow: '0 0 0 rgba(0, 0, 0, 0)',
                      }
                }
                transition={{ duration: 0.32 }}
                className="rounded-xl p-2.5 border bg-[#FAFAFC] dark:bg-[#101219]"
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="font-mono text-[12px] font-bold text-[#0071E3]">{reg.name}</span>
                  <span className="text-[10px] text-[#6E6E73] dark:text-[#A1A1AA] truncate ml-1">
                    {reg.role}
                  </span>
                </div>
                <div className="font-chalk-data text-[19px] font-bold tracking-wider text-[#1D1D1F] dark:text-[#F4F1E8]">
                  {hex4(val)}h
                </div>
                <div className="mt-1.5 flex items-center gap-1.5 font-mono text-[10px]">
                  <span className="flex-1 px-1.5 py-0.5 rounded-md bg-black/[0.04] dark:bg-white/[0.06] text-[#6E6E73] dark:text-[#A1A1AA] flex justify-between">
                    <span>{reg.hi}</span>
                    <strong className="text-[#1D1D1F] dark:text-[#F5F5F7]">{hex2(hi)}</strong>
                  </span>
                  <span className="flex-1 px-1.5 py-0.5 rounded-md bg-black/[0.04] dark:bg-white/[0.06] text-[#6E6E73] dark:text-[#A1A1AA] flex justify-between">
                    <span>{reg.lo}</span>
                    <strong className="text-[#1D1D1F] dark:text-[#F5F5F7]">{hex2(lo)}</strong>
                  </span>
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>

      {/* Index & Pointer Registers */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {pointerRegs.map((reg) => {
          const val = snapshot.regs[reg.name];
          const changed = changedKeys.has(reg.name);
          return (
            <motion.div
              key={reg.name}
              animate={
                changed
                  ? { scale: [1, 1.05, 1], borderColor: 'rgba(0, 113, 227, 0.8)' }
                  : { scale: 1, borderColor: 'rgba(128, 128, 128, 0.14)' }
              }
              transition={{ duration: 0.28 }}
              className="rounded-xl p-2 border bg-[#F5F5F7]/80 dark:bg-[#0C0E14] text-center"
            >
              <div className="font-mono text-[10.5px] font-bold text-[#0071E3]">{reg.name}</div>
              <div className="font-mono text-[13.5px] font-bold text-[#1D1D1F] dark:text-[#F5F5F7] mt-0.5">
                {hex4(val)}
              </div>
              <div className="text-[9.5px] text-[#6E6E73] dark:text-[#A1A1AA] truncate">{reg.role}</div>
            </motion.div>
          );
        })}
      </div>

      {/* Animated Status Flags Register */}
      <div>
        <div className="font-chalk-title text-[13px] font-bold text-[#6E6E73] dark:text-[#A1A1AA] mb-2">
          8086 Status Flags (FLAGS)
        </div>
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
          {FLAG_META.map((f) => {
            const active = snapshot.flags[f.key] === 1;
            return (
              <motion.div
                key={f.key}
                title={`${f.name} Flag (${f.key})`}
                animate={{
                  scale: active ? 1.04 : 1,
                }}
                transition={{ type: 'spring', stiffness: 400, damping: 22 }}
                className={`rounded-xl py-2 px-1 text-center border transition-colors ${
                  active
                    ? 'bg-[#0071E3] border-[#0071E3] text-white shadow-[0_4px_12px_rgba(0,113,227,0.35)]'
                    : 'bg-[#F5F5F7]/80 dark:bg-[#0C0E14] border-black/[0.06] dark:border-white/[0.07] text-[#6E6E73] dark:text-[#A1A1AA]'
                }`}
              >
                <div className="font-mono text-[10px] font-bold">{f.key}</div>
                <div className="font-mono text-[15px] font-extrabold mt-0.5">
                  {snapshot.flags[f.key]}
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>

      {/* Animated Live Stack Inspector (SS:SP) */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <span className="flex items-center gap-1.5 font-chalk-title text-[13px] font-bold text-[#6E6E73] dark:text-[#A1A1AA]">
            <Layers className="w-3.5 h-3.5 text-[#0071E3]" />
            Live Stack Memory (SS:SP)
          </span>
          <span className="font-mono text-[11px] px-2 py-0.5 rounded-md bg-[#0071E3]/10 text-[#0071E3] font-bold">
            {hex4(snapshot.regs.SS)}:{hex4(snapshot.regs.SP)}
          </span>
        </div>

        <div className="rounded-xl border border-dashed border-black/[0.12] dark:border-[#F4F1E8]/[0.16] bg-[#FAFAFC] dark:bg-[#13161E] overflow-hidden min-h-[82px]">
          {snapshot.stackEntries.length === 0 ? (
            <div className="px-4 py-4 flex items-center justify-center gap-3 text-[13px] font-chalk-title text-[#6E6E73] dark:text-[#B4B0A4]">
              <Mascot86 pose="guide" size={42} className="text-[#1D1D1F] dark:text-[#F4F1E8]" />
              <div className="text-left leading-snug">
                <div>
                  Stack empty (<span className="font-chalk-data font-bold text-[#7CC4FA]">SP = FFFEh</span>).
                </div>
                <div className="text-[12px] opacity-85">
                  Single-step into <code className="font-mono text-[11px]">CALL ACTUATE_GATE</code> to watch{' '}
                  <code className="font-mono text-[11px]">PUSH CX</code>.
                </div>
              </div>
            </div>
          ) : (
            <div className="divide-y divide-black/[0.06] dark:divide-white/[0.06]">
              <AnimatePresence initial={false}>
                {snapshot.stackEntries.map((entry, idx) => (
                  <motion.div
                    key={entry.sp}
                    initial={{ opacity: 0, x: -16 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 16 }}
                    transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                    className={`px-3 py-2 flex items-center justify-between gap-2 font-mono text-[11.5px] ${
                      idx === 0 ? 'bg-[#0071E3]/10' : ''
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      {idx === 0 && (
                        <span className="px-1.5 py-0.5 rounded bg-[#0071E3] text-white text-[9.5px] font-bold">
                          SP →
                        </span>
                      )}
                      <span className="text-[#6E6E73] dark:text-[#A1A1AA]">{hex4(entry.sp)}h</span>
                      {entry.label && (
                        <span className="text-[10.5px] text-[#0071E3] font-semibold">
                          {entry.label}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] text-[#6E6E73] dark:text-[#A1A1AA]">
                        HI:{hex2(entry.highByte)} LO:{hex2(entry.lowByte)}
                      </span>
                      <span className="font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
                        {hex4(entry.value)}h
                      </span>
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
