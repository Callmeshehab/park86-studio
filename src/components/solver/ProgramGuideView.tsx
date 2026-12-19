import React from 'react';
import {
  BookOpen,
  Terminal,
  Play,
  Sliders,
  Printer,
  Cpu,
} from 'lucide-react';
import { ChalkUnderline } from '../ChalkAccents';

const GUIDE_CARDS = [
  {
    icon: Play,
    color: '#7CC4FA',
    title: '1. Interactive Chalkboard Garage (Virtual 8086)',
    items: [
      'Click or tap any parking bay (P01–P08) to pulse Port 83h — the built-in 8086 CPU updates SI, rotates Stepper Motor coils on Port 07h via ROL BL, 1, and lifts the barrier gate.',
      'Watch Pip-86 autonomously monitor signals, yield to moving vehicles, inspect parked bays with his engineering notebook, and leave subtle chalk tracks.',
      'Use the dock buttons (Car Entry, Car Exit, Heat 52°C, Emergency) for instant hardware-accurate demonstrations.',
    ],
  },
  {
    icon: Sliders,
    color: '#FDE08D',
    title: '2. Clock Speed, Thermal Fan & IDE Stepping',
    items: [
      'Adjust the CPU Clock slider (1–30 Hz) in the 8086 IDE tab: both the airflow chalk wave frequency and the exhaust fan RPM react dynamically in real time.',
      'Drag the Temperature slider ≥ 40°C (Port 7Dh) to trigger Port 82h cooling fan output while keeping Heater Port 7Fh safely OFF.',
      'Pause and click Step to trace individual 8086 instructions, watch registers flash in CPU & Stack, and observe PUSH CX / POP CX during CALL ACTUATE_GATE.',
    ],
  },
  {
    icon: Terminal,
    color: '#7BE3B5',
    title: '3. Live Windows emu8086 Bridge (Auto-Discovery, Zero Setup)',
    items: [
      'Zero external Python packages required — bridge/bridge.py uses pure Python 3 standard library and auto-discovers emu8086.exe across Windows Registry, PATH, and all drives.',
      'Run python bridge/bridge.py (or open via launcher/launch_park86.pyw), then click "Run in emu8086" to save asm/smart_parking.asm and launch emu8086.exe automatically.',
      'Inside emu8086, click Emulate → Run (set step delay = 0 ms). Every Car Entry, Exit, Stepper coil, and Thermometer reading syncs two-way at 50 Hz via Win32 shared I/O.',
    ],
  },
  {
    icon: Printer,
    color: '#FF8B7B',
    title: '4. Step-by-Step 8086 Problem Solver & A4 PDF Export',
    items: [
      'Explore all 6 microprocessor calculation modules (Real-Mode, Protected-Mode G=0/1, ALU Flags, Shift/Rotate, Stack PUSH/POP, and 74ALS138 / Memory Bus Decoding).',
      'Customize the University, Course, Instructor, and Student header fields, and click "Add to PDF Packet" to bundle multiple solved problems into one sheet.',
      'Click "Export A4 PDF" (choose Save as PDF, A4, Portrait, Background Graphics ON) or export a standalone offline .HTML solution sheet.',
    ],
  },
];

export const ProgramGuideView: React.FC = () => {
  return (
    <div className="space-y-5">
      <div className="surface-card p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-[#7CC4FA]" />
            <h2 className="font-chalk-display text-[18px] text-[#1D1D1F] dark:text-[#F4F1E8]">
              Park86 Studio Quick-Start &amp; User Guide
            </h2>
          </div>
          <ChalkUnderline color="#7BE3B5" className="w-48 h-2 mt-0.5" />
          <p className="font-chalk-title text-[13.5px] text-[#6E6E73] dark:text-[#B4B0A4] mt-1">
            Everything you need to simulate Intel 8086 Assembly, bridge with Windows emu8086.exe, and export LaTeX-formatted A4 problem sheets.
          </p>
        </div>

        <div className="rounded-xl px-3.5 py-2 bg-[#13161E] border border-dashed border-[#F4F1E8]/20 font-mono text-[11px] text-[#7BE3B5] space-y-0.5">
          <div className="text-[#B4B0A4] font-chalk-title text-[11.5px]">Zero-Dependency emu8086 Bridge:</div>
          <div>python bridge/bridge.py</div>
          <div className="text-[#7CC4FA]">Click &quot;Run in emu8086&quot; → Emulate → Run</div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {GUIDE_CARDS.map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.title} className="surface-card p-4 space-y-2.5">
              <div className="flex items-center gap-2.5">
                <div
                  className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border border-dashed"
                  style={{
                    backgroundColor: `${card.color}1F`,
                    borderColor: `${card.color}66`,
                    color: card.color,
                  }}
                >
                  <Icon className="w-4 h-4" />
                </div>
                <h3 className="font-chalk-title text-[15px] font-bold text-[#1D1D1F] dark:text-[#F4F1E8]">
                  {card.title}
                </h3>
              </div>
              <ul className="space-y-1.5 pl-1">
                {card.items.map((line, i) => (
                  <li
                    key={i}
                    className="flex items-start gap-2 font-chalk-title text-[13.5px] leading-snug text-[#52525B] dark:text-[#D4D0C4]"
                  >
                    <span className="mt-1.5 w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: card.color }} />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>

      <div className="surface-card p-4 sm:p-5 flex items-start gap-3">
        <Cpu className="w-5 h-5 text-[#7CC4FA] shrink-0 mt-0.5" />
        <div className="space-y-1">
          <h3 className="font-chalk-title text-[15px] font-bold text-[#1D1D1F] dark:text-[#F4F1E8]">
            Customize &amp; Extend for Your Own 8086 Labs
          </h3>
          <p className="font-chalk-title text-[13px] leading-relaxed text-[#52525B] dark:text-[#B4B0A4]">
            Edit any assembly program directly inside the built-in 8086 IDE, map custom virtual devices onto Ports 00h–FFh, or fork Park86 Studio on GitHub to build new microprocessor lab modules with live 74ALS138 address decoding.
          </p>
        </div>
      </div>
    </div>
  );
};
