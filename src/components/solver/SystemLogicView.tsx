import React from 'react';
import { Cpu, Layers, ShieldCheck, Thermometer, ArrowRight } from 'lucide-react';
import { ChalkUnderline } from '../ChalkAccents';

const PORT_TABLE = [
  { port: '4 (04h)', dir: 'OUT', device: 'traffic_lights.exe', protocol: 'Bit 0 = Red (Full) · Bit 1 = Yellow (Warn/Emg) · Bit 2 = Green (Open)' },
  { port: '7 (07h)', dir: 'OUT', device: 'stepper_motor.exe', protocol: '4-bit coil phase (0001b → 0010b → 0100b → 1000b) rotated via ROL BL, 1' },
  { port: '125 (7Dh)', dir: 'IN', device: 'thermometer.exe', protocol: 'Signed 8-bit ambient garage temperature in °C (compared against 40°C)' },
  { port: '127 (7Fh)', dir: 'OUT', device: 'thermometer.exe Heater', protocol: 'Explicitly kept 00h (Heater OFF; Exhaust Cooling Fan mapped to Port 82h)' },
  { port: '130 (82h)', dir: 'OUT', device: 'Dashboard Status Reg', protocol: 'Bit 0 = Fan ON · Bit 1 = Heat Alert · Bit 2 = FULL Banner · Bit 3 = Emergency' },
  { port: '131 (83h)', dir: 'IN / OUT', device: 'Dashboard Touch Inputs', protocol: 'Bit 0 = Entry · Bit 1 = Exit · Bit 2 = Emergency (CPU writes 00h to ack)' },
  { port: '199–200 (C7h–C8h)', dir: 'OUT AX', device: 'led_display.exe (7-Seg)', protocol: '16-bit signed integer (0..8 free spots) stored Little-Endian [C7h]=LO, [C8h]=HI' },
];

const EXECUTION_STAGES = [
  {
    step: '01',
    title: 'Boot & Safe Register Allocation',
    code: 'ORG 100h · MOV SI, 8 · MOV BL, 01h · OUT 199, AX · INT 21h',
    detail:
      'Free parking spots (0..8) are stored in SI rather than AX so 8-bit port reads (IN AL, 125 / IN AL, 131) never clobber the spot counter. Heater Port 7Fh is forced to 00h and boot banner prints via DOS INT 21h/09h.',
  },
  {
    step: '02',
    title: 'Closed-Loop Thermal Fan Evaluation',
    code: 'IN AL, 125 · CMP AL, 40 · JGE HEAT_DETECTED',
    detail:
      'Reads ambient garage temperature from Port 7Dh. If Temp ≥ 40°C, sets DL = 03h (Bit 0 = Exhaust Fan ON, Bit 1 = Heat Alert); otherwise clears DL = 00h.',
  },
  {
    step: '03',
    title: 'Capacity Check & Traffic Signal Control',
    code: 'CMP SI, 0 · JE GARAGE_FULL · OUT 4, AL · OUT 130, AL',
    detail:
      'When SI > 0, drives Green Light (04h) on Port 04h. When SI == 0, sets Bit 2 (FULL) in DL and switches Traffic Signal to Red (01h). Mirrors status byte to Port 82h and free spots to Port C7h.',
  },
  {
    step: '04',
    title: 'Two-Way Handshake Input Polling',
    code: 'IN AL, 131 · TEST AL, 01h/02h/04h · OUT 131, 0',
    detail:
      'Polls Port 83h for Dashboard Entry (Bit 0), Exit (Bit 1), or Emergency (Bit 2). Updates SI safely within [0..8], calls the gate subroutine, then writes 00h back to Port 83h as a clean hardware acknowledge.',
  },
  {
    step: '05',
    title: 'Stack-Protected Stepper Motor Subroutine',
    code: 'CALL ACTUATE_GATE · PUSH CX · ROL BL, 1 · LOOP · POP CX · RET',
    detail:
      'Preserves CX on the SS:SP stack, drives 4 consecutive coil pulses (A→B→C→D) to Port 07h using bit rotation (ROL BL, 1), then restores CX and returns to MAIN_LOOP.',
  },
];

export const SystemLogicView: React.FC = () => {
  return (
    <div className="space-y-5">
      {/* 1. Hand-Drawn Chalk Hardware Architecture Block Diagram */}
      <div className="surface-card p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-chalk-display text-[18px] text-[#1D1D1F] dark:text-[#F4F1E8]">
              Park86 8086 Hardware &amp; I/O Bus Architecture
            </h2>
            <ChalkUnderline color="#7CC4FA" className="w-40 h-2 mt-0.5" />
          </div>
          <span className="font-chalk-data text-[12px] px-3 py-1 rounded-full bg-[#7BE3B5]/15 border border-dashed border-[#7BE3B5]/40 text-[#146C2E] dark:text-[#7BE3B5]">
            Shared by Virtual 8086 &amp; C:\emu8086
          </span>
        </div>

        <div className="chalkboard-surface rounded-2xl p-3 overflow-x-auto">
          <svg
            viewBox="0 0 920 260"
            className="w-full min-w-[680px] h-auto block"
            role="img"
            aria-label="Park86 8086 System Architecture Chalk Diagram"
          >
            <defs>
              <filter id="arch-chalk" filterUnits="userSpaceOnUse" x="-10" y="-10" width="940" height="280">
                <feTurbulence type="fractalNoise" baseFrequency="0.08" numOctaves="2" seed="9" result="n" />
                <feDisplacementMap in="SourceGraphic" in2="n" scale="1.4" xChannelSelector="R" yChannelSelector="G" />
              </filter>
            </defs>

            {/* Block 1: Intel 8086 CPU */}
            <g filter="url(#arch-chalk)">
              <rect x="20" y="54" width="186" height="150" rx="14" fill="#171B24" stroke="#7CC4FA" strokeWidth="2.4" strokeDasharray="6 4" />
            </g>
            <text x="113" y="88" textAnchor="middle" fontFamily="'Chalkduster', 'Fredericka the Great', cursive" fontSize="16" fill="#7CC4FA">
              Intel 8086
            </text>
            <text x="113" y="110" textAnchor="middle" fontFamily="'Patrick Hand', cursive" fontSize="13" fill="#F4F1E8">
              smart_parking.asm
            </text>
            <text x="113" y="136" textAnchor="middle" fontFamily="'Kalam', cursive" fontSize="11.5" fill="#B4B0A4">
              SI = Free Spots (0..8)
            </text>
            <text x="113" y="156" textAnchor="middle" fontFamily="'Kalam', cursive" fontSize="11.5" fill="#B4B0A4">
              BL = Stepper Phase
            </text>
            <text x="113" y="176" textAnchor="middle" fontFamily="'Kalam', cursive" fontSize="11.5" fill="#7BE3B5">
              SS:SP Stack + INT 21h
            </text>

            {/* Bus Arrow 1: CPU -> 74ALS138 */}
            <g filter="url(#arch-chalk)">
              <path d="M 208 112 L 284 112 M 276 106 L 286 112 L 276 118" stroke="#FDE08D" strokeWidth="2.2" strokeLinecap="round" fill="none" />
              <path d="M 284 148 L 208 148 M 216 142 L 206 148 L 216 154" stroke="#7CC4FA" strokeWidth="2.2" strokeLinecap="round" fill="none" />
            </g>
            <text x="246" y="102" textAnchor="middle" fontFamily="'Kalam', cursive" fontSize="11" fill="#FDE08D">
              A7–A0 Addr
            </text>
            <text x="246" y="168" textAnchor="middle" fontFamily="'Kalam', cursive" fontSize="11" fill="#7CC4FA">
              D7–D0 Data
            </text>

            {/* Block 2: 74ALS138 Address Decoder */}
            <g filter="url(#arch-chalk)">
              <rect x="288" y="64" width="166" height="130" rx="14" fill="#171B24" stroke="#FDE08D" strokeWidth="2.4" strokeDasharray="6 4" />
            </g>
            <text x="371" y="96" textAnchor="middle" fontFamily="'Chalkduster', 'Fredericka the Great', cursive" fontSize="15.5" fill="#FDE08D">
              74ALS138
            </text>
            <text x="371" y="118" textAnchor="middle" fontFamily="'Patrick Hand', cursive" fontSize="13" fill="#F4F1E8">
              3-to-8 I/O Decoder
            </text>
            <text x="371" y="144" textAnchor="middle" fontFamily="'Kalam', cursive" fontSize="11.5" fill="#7CC4FA">
              CBA = A5 A4 A3
            </text>
            <text x="371" y="166" textAnchor="middle" fontFamily="'Kalam', cursive" fontSize="11.5" fill="#7BE3B5">
              Active-Low Y0&apos;–Y7&apos;
            </text>

            {/* Bus Arrow 2: Decoder -> emu8086.io Shared Port File */}
            <g filter="url(#arch-chalk)">
              <path d="M 456 129 L 522 129 M 514 123 L 524 129 L 514 135" stroke="#7BE3B5" strokeWidth="2.3" strokeLinecap="round" fill="none" />
            </g>
            <text x="490" y="117" textAnchor="middle" fontFamily="'Kalam', cursive" fontSize="11" fill="#7BE3B5">
              CS&apos; / I/O
            </text>

            {/* Block 3: emu8086.io / Bridge */}
            <g filter="url(#arch-chalk)">
              <rect x="526" y="72" width="144" height="114" rx="14" fill="#171B24" stroke="#7BE3B5" strokeWidth="2.4" strokeDasharray="6 4" />
            </g>
            <text x="598" y="106" textAnchor="middle" fontFamily="'Patrick Hand', cursive" fontSize="15.5" fontWeight="700" fill="#7BE3B5">
              emu8086.io
            </text>
            <text x="598" y="128" textAnchor="middle" fontFamily="'Kalam', cursive" fontSize="11.5" fill="#F4F1E8">
              64 KB Port Map
            </text>
            <text x="598" y="150" textAnchor="middle" fontFamily="'Kalam', cursive" fontSize="11" fill="#B4B0A4">
              ws://localhost:8086
            </text>
            <text x="598" y="168" textAnchor="middle" fontFamily="'Kalam', cursive" fontSize="11" fill="#7CC4FA">
              25 Hz Live Sync
            </text>

            {/* Fan-out lines to Right Peripherals */}
            {[
              { y: 34, label: '04h · Traffic Signal (R/Y/G)', col: '#7BE3B5' },
              { y: 80, label: '07h · Stepper Barrier Gate', col: '#7CC4FA' },
              { y: 126, label: '7Dh · Temp IN → 82h Fan', col: '#FDE08D' },
              { y: 172, label: '83h · Touch Entry/Exit/Emg', col: '#FF8B7B' },
              { y: 218, label: 'C7h · 7-Seg Free Counter', col: '#F4F1E8' },
            ].map((item) => (
              <g key={item.label}>
                <path
                  d={`M 672 129 C 698 129, 698 ${item.y}, 724 ${item.y}`}
                  stroke={item.col}
                  strokeWidth="1.7"
                  strokeOpacity="0.7"
                  fill="none"
                  filter="url(#arch-chalk)"
                />
                <rect
                  x="726"
                  y={item.y - 16}
                  width="178"
                  height="32"
                  rx="8"
                  fill="#171B24"
                  stroke={item.col}
                  strokeWidth="1.4"
                  strokeDasharray="4 3"
                />
                <text
                  x="815"
                  y={item.y + 4}
                  textAnchor="middle"
                  fontFamily="'Patrick Hand', cursive"
                  fontSize="12.5"
                  fill={item.col}
                >
                  {item.label}
                </text>
              </g>
            ))}
          </svg>
        </div>
      </div>

      {/* 2. Step-by-Step Assembly Control Flow Explanation */}
      <div className="surface-card p-4 sm:p-5 space-y-3.5">
        <div className="flex items-center gap-2">
          <Cpu className="w-5 h-5 text-[#7CC4FA]" />
          <h3 className="font-chalk-display text-[16.5px] text-[#1D1D1F] dark:text-[#F4F1E8]">
            Smart Parking Assembly Control Loop Logic
          </h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {EXECUTION_STAGES.map((st) => (
            <div
              key={st.step}
              className="rounded-xl p-3.5 bg-[#F6F4EE]/70 dark:bg-[#13161E] border border-dashed border-[#1B1F27]/15 dark:border-[#F4F1E8]/15 space-y-1.5"
            >
              <div className="flex items-center justify-between">
                <span className="font-chalk-data text-[12px] font-bold px-2 py-0.5 rounded-md bg-[#7CC4FA]/18 text-[#0071E3] dark:text-[#7CC4FA]">
                  Stage {st.step}
                </span>
                <ArrowRight className="w-3.5 h-3.5 opacity-45" />
              </div>
              <h4 className="font-chalk-title text-[14.5px] font-bold text-[#1D1D1F] dark:text-[#F4F1E8]">
                {st.title}
              </h4>
              <div className="font-mono text-[10.5px] px-2 py-1 rounded bg-black/[0.04] dark:bg-white/[0.06] text-[#0071E3] dark:text-[#7BE3B5] break-words">
                {st.code}
              </div>
              <p className="font-chalk-title text-[13px] leading-snug text-[#52525B] dark:text-[#B4B0A4]">
                {st.detail}
              </p>
            </div>
          ))}

          {/* Engineering Key Insight Card */}
          <div className="rounded-xl p-3.5 bg-[#FDE08D]/14 border border-dashed border-[#FDE08D]/45 space-y-1.5">
            <div className="flex items-center gap-1.5 text-[#92400E] dark:text-[#FDE08D] font-chalk-title font-bold text-[14px]">
              <Thermometer className="w-4 h-4 shrink-0" />
              <span>Why Heater (7Fh) is OFF &amp; Fan is 82h?</span>
            </div>
            <p className="font-chalk-title text-[13px] leading-snug text-[#52525B] dark:text-[#D4D0C4]">
              In <code className="font-mono text-[11px]">emu8086</code>, <code className="font-mono text-[11px]">thermometer.exe</code> Port 7Fh controls a <strong>heater</strong> (which raises temperature). A smart parking garage needs an <strong>exhaust cooling fan</strong> when Temp ≥ 40°C — so our BIOS forces <code className="font-mono text-[11px]">OUT 127, 0</code> and drives the cooling fan cleanly via Bit 0 of <code className="font-mono text-[11px]">Port 82h</code>.
            </p>
          </div>
        </div>
      </div>

      {/* 3. Verified Unified I/O Port Map Table */}
      <div className="surface-card p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Layers className="w-5 h-5 text-[#7BE3B5]" />
            <h3 className="font-chalk-display text-[16px] text-[#1D1D1F] dark:text-[#F4F1E8]">
              Verified Unified I/O Port Map
            </h3>
          </div>
          <span className="flex items-center gap-1 font-chalk-title text-[12px] text-[#146C2E] dark:text-[#7BE3B5]">
            <ShieldCheck className="w-4 h-4" />
            100% emu8086 Compatible
          </span>
        </div>

        <div className="overflow-x-auto rounded-xl border border-dashed border-[#1B1F27]/15 dark:border-[#F4F1E8]/16">
          <table className="w-full text-left text-[12.5px]">
            <thead className="bg-[#F5F3EC] dark:bg-[#13161E] border-b border-dashed border-[#1B1F27]/12 dark:border-[#F4F1E8]/12">
              <tr>
                <th className="py-2 px-3 font-chalk-title font-bold">Port (Dec / Hex)</th>
                <th className="py-2 px-3 font-chalk-title font-bold">Direction</th>
                <th className="py-2 px-3 font-chalk-title font-bold">Device / Target</th>
                <th className="py-2 px-3 font-chalk-title font-bold">Bit-Level Protocol</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-dashed divide-black/[0.06] dark:divide-white/[0.06]">
              {PORT_TABLE.map((row) => (
                <tr key={row.port} className="hover:bg-black/[0.02] dark:hover:bg-white/[0.03]">
                  <td className="py-2 px-3 font-chalk-data font-bold text-[#0071E3] dark:text-[#7CC4FA] whitespace-nowrap">
                    {row.port}
                  </td>
                  <td className="py-2 px-3 font-mono text-[11px] font-bold">{row.dir}</td>
                  <td className="py-2 px-3 font-mono text-[11.5px] whitespace-nowrap">{row.device}</td>
                  <td className="py-2 px-3 font-chalk-title text-[13px] text-[#52525B] dark:text-[#D4D0C4]">
                    {row.protocol}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

