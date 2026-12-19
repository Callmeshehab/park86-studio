import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Flame,
  ShieldAlert,
  Fan,
  Radio,
  ExternalLink,
} from 'lucide-react';
import { BridgeStatus } from '../../engine/bridgeClient';
import { EngineMode } from '../TopBar';
import { BayTransition, ChalkStage } from './ChalkStage';
import { ChalkCurvedArrow, ChalkUnderline } from '../ChalkAccents';
import { Mascot86 } from '../Mascot86';

interface ParkingStageProps {
  ports: Record<number, number>;
  bays: boolean[];
  gateOpen: boolean;
  stepperPhase: number;
  temperature: number;
  engineMode: EngineMode;
  bridgeStatus: BridgeStatus;
  bridgeDetail?: string;
  bridgeIoFile?: string;
  bridgeEmuPath?: string;
  emuProgramActive?: boolean;
  transition: BayTransition | null;
  clockHz: number;
  isRunning: boolean;
  onBayTap: (index: number) => void;
  onCarEntry: () => void;
  onCarExit: () => void;
  onTemperatureChange: (temp: number) => void;
  onHeatSpike: () => void;
  onEmergency: () => void;
  onLaunchEmu8086: () => void;
}

function hex2(n: number): string {
  return (n & 0xff).toString(16).toUpperCase().padStart(2, '0');
}

// ============================================================================
// Smart Physics-Driven Fan & CPU-Clock-Synced Airflow Wave Strip
// - Fan angular velocity accelerates & coasts smoothly based on BOTH clockHz & temperature
// - Airflow chalk wave frequency, flow speed, and amplitude respond live to CPU Clock (1-30Hz)
// ============================================================================
interface SmartThermalVisualProps {
  fanOn: boolean;
  temperature: number;
  clockHz: number;
  cpuActive: boolean;
  heaterByte: number;
}

const SmartThermalHeader: React.FC<SmartThermalVisualProps> = ({
  fanOn,
  temperature,
  clockHz,
  cpuActive,
  heaterByte,
}) => {
  const fanIconRef = useRef<HTMLDivElement>(null);
  const wavePath1Ref = useRef<SVGPathElement>(null);
  const wavePath2Ref = useRef<SVGPathElement>(null);
  const [liveRpm, setLiveRpm] = useState<number>(0);

  const stateRef = useRef({
    fanOn,
    temperature,
    clockHz,
    cpuActive,
  });
  stateRef.current = { fanOn, temperature, clockHz, cpuActive };

  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();
    let angle = 0;
    let velocity = 0; // deg/sec
    let wavePhase = 0;
    let lastRpmSync = 0;

    const buildWaveD = (phase: number, freqCycles: number, amp: number, yCenter: number): string => {
      const steps = 22;
      const width = 76;
      let d = '';
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const x = 3 + u * width;
        // Soft taper at edges so the hand-drawn chalk wave ends gracefully
        const envelope = Math.sin(u * Math.PI);
        const y = yCenter + Math.sin(u * Math.PI * 2 * freqCycles - phase) * amp * (0.45 + 0.55 * envelope);
        d += i === 0 ? `M ${x.toFixed(1)} ${y.toFixed(1)}` : ` L ${x.toFixed(1)} ${y.toFixed(1)}`;
      }
      return d;
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const s = stateRef.current;
      const clockNorm = Math.max(0, Math.min(1, (s.clockHz - 1) / 29)); // 0 at 1Hz -> 1 at 30Hz
      const tempOver = Math.max(0, Math.min(1, (s.temperature - 40) / 25)); // 0 at 40C -> 1 at 65C

      // Smart target fan speed: combines CPU Clock Hz & thermal load smoothly
      const targetVel =
        s.fanOn && s.cpuActive
          ? (130 + clockNorm * 340) * (0.82 + tempOver * 0.78)
          : 0;

      // Smooth mechanical inertia (spins up smoothly, coasts down gently when turned off)
      const accelRate = targetVel > velocity ? 4.2 : 2.6;
      velocity += (targetVel - velocity) * Math.min(1, dt * accelRate);
      if (velocity < 1 && targetVel === 0) velocity = 0;

      angle = (angle + velocity * dt) % 360;
      if (fanIconRef.current) {
        fanIconRef.current.style.transform = `rotate(${angle.toFixed(1)}deg)`;
      }

      // Dynamic CPU-Clock-Synced Airflow Chalk Wave
      const flowSpeed = s.cpuActive
        ? (2.2 + clockNorm * 11.5) * (s.fanOn ? 1.35 + tempOver * 0.45 : 0.65)
        : 0.25;
      wavePhase = (wavePhase + flowSpeed * dt) % (Math.PI * 200);

      // Wave cycles & amplitude respond directly to CPU clock speed & fan state
      const cycles = 1.4 + clockNorm * 2.4; // 1.4 gentle waves at 1Hz -> 3.8 brisk waves at 30Hz
      const amp = !s.cpuActive
        ? 0.45
        : s.fanOn
        ? 3.2 + clockNorm * 2.4 + tempOver * 1.4
        : 1.1 + clockNorm * 1.6;

      if (wavePath1Ref.current) {
        wavePath1Ref.current.setAttribute('d', buildWaveD(wavePhase, cycles, amp, 11));
      }
      if (wavePath2Ref.current) {
        wavePath2Ref.current.setAttribute(
          'd',
          buildWaveD(wavePhase * 1.18 + 1.4, cycles * 0.85, amp * 0.65, 17.5),
        );
      }

      // Sync numeric RPM readout cleanly ~8 times/sec
      if (now - lastRpmSync > 125) {
        lastRpmSync = now;
        const rpm = Math.round(velocity * 5.2);
        setLiveRpm((prev) => (Math.abs(prev - rpm) >= 15 || rpm === 0 ? rpm : prev));
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  const waveColor = !cpuActive
    ? '#8E8E93'
    : fanOn
    ? temperature >= 54
      ? '#FF8B7B'
      : '#7CC4FA'
    : '#7BE3B5';

  return (
    <div className="flex items-center justify-between gap-2">
      <div className="flex items-center gap-2.5 min-w-0">
        <div
          className={`w-9 h-9 rounded-xl flex items-center justify-center border transition-colors shrink-0 ${
            fanOn && cpuActive
              ? 'bg-[#7CC4FA]/18 border-[#7CC4FA]/45 text-[#0071E3] dark:text-[#7CC4FA]'
              : 'bg-[#F6F5F1] dark:bg-[#1C2029] border-black/[0.06] dark:border-white/[0.08] text-[#8E8E93]'
          }`}
        >
          <div ref={fanIconRef} className="will-change-transform flex items-center justify-center">
            <Fan className="w-5 h-5" />
          </div>
        </div>

        <div className="leading-tight min-w-0">
          <div className="flex items-baseline gap-1.5">
            <span
              className={`font-chalk-data text-[20px] font-bold ${
                temperature >= 40
                  ? 'text-[#C81E1E] dark:text-[#FF8B7B]'
                  : 'text-[#1D1D1F] dark:text-[#F4F1E8]'
              }`}
            >
              {temperature}°C
            </span>
            <span className="font-chalk-data text-[11.5px] text-[#6E6E73] dark:text-[#B4B0A4]">
              7Dh={hex2(temperature)}h
            </span>
          </div>
          <div className="font-chalk-title text-[12px] text-[#6E6E73] dark:text-[#B4B0A4] flex items-center gap-1.5 truncate">
            <span>
              {!cpuActive
                ? 'clock paused'
                : fanOn
                ? `fan · ${liveRpm} RPM`
                : 'fan standby (≥40°C)'}
            </span>
            <span className="font-chalk-data text-[10.5px] opacity-80">
              · 7Fh:{heaterByte === 0 ? 'OFF' : 'ON'}
            </span>
          </div>
        </div>
      </div>

      {/* Live CPU-Clock-Synced Chalk Airflow Wave */}
      <div className="flex flex-col items-end shrink-0" title={`Airflow synced to CPU Clock (${clockHz} Hz)`}>
        <svg viewBox="0 0 82 22" className="w-16 h-5 overflow-visible" aria-hidden="true">
          <path
            ref={wavePath1Ref}
            d="M 3 11 L 79 11"
            stroke={waveColor}
            strokeWidth="2.1"
            strokeLinecap="round"
            fill="none"
            opacity={cpuActive ? 0.92 : 0.4}
          />
          <path
            ref={wavePath2Ref}
            d="M 3 17.5 L 79 17.5"
            stroke={waveColor}
            strokeWidth="1.35"
            strokeDasharray="4 4"
            strokeLinecap="round"
            fill="none"
            opacity={fanOn && cpuActive ? 0.6 : 0.16}
          />
        </svg>
        <span className="font-chalk-data text-[9.5px] text-[#6E6E73] dark:text-[#B4B0A4] -mt-0.5">
          {cpuActive ? `${clockHz}Hz flow` : 'halted'}
        </span>
      </div>
    </div>
  );
};

export const ParkingStage: React.FC<ParkingStageProps> = ({
  ports,
  bays,
  gateOpen,
  stepperPhase,
  temperature,
  engineMode,
  bridgeStatus,
  bridgeDetail,
  bridgeIoFile,
  bridgeEmuPath,
  emuProgramActive = true,
  transition,
  clockHz,
  isRunning,
  onBayTap,
  onCarEntry,
  onCarExit,
  onTemperatureChange,
  onHeatSpike,
  onEmergency,
  onLaunchEmu8086,
}) => {
  const trafficByte = ports[4] ?? 0;
  const statusByte = ports[130] ?? 0;
  const fanOn = (statusByte & 0x01) !== 0;
  const heatAlert = (statusByte & 0x02) !== 0;
  const fullFlag = (statusByte & 0x04) !== 0;
  const emergencyFlag = (statusByte & 0x08) !== 0;

  const segLo = ports[199] ?? 0;
  const segHi = ports[200] ?? 0;
  const rawSigned16 = ((segHi << 8) | segLo) << 16 >> 16;
  const bridgeStandby = engineMode === 'bridge' && !emuProgramActive;
  const displayValue = Math.max(-99, Math.min(999, rawSigned16));
  const formattedCounter = bridgeStandby
    ? '--'
    : displayValue < 0
    ? `-${Math.abs(displayValue).toString().padStart(2, '0')}`
    : displayValue.toString().padStart(2, '0');

  const heaterByte = ports[127] ?? 0;
  const displayTemp = engineMode === 'bridge' ? (ports[125] ?? 0) : temperature;
  const occupiedCount = bays.filter(Boolean).length;
  const cpuActive = engineMode === 'bridge' ? bridgeStatus === 'connected' && emuProgramActive : isRunning;

  let bannerText = 'WELCOME · SPOTS AVAILABLE';
  let bannerTone: 'emerald' | 'amber' | 'crimson' = 'emerald';
  if (engineMode === 'bridge' && !emuProgramActive) {
    bannerText = 'WAITING FOR EMU8086 · PRESS RUN';
    bannerTone = 'amber';
  } else if (emergencyFlag) {
    bannerText = 'EMERGENCY OVERRIDE · GATE OPEN';
    bannerTone = 'crimson';
  } else if (fullFlag) {
    bannerText = 'PARKING FULL · GATE LOCKED';
    bannerTone = 'crimson';
  } else if (heatAlert || fanOn) {
    bannerText = 'HIGH TEMP · EXHAUST FAN ACTIVE';
    bannerTone = 'amber';
  }

  const toneText = {
    emerald: 'text-[#15803D] dark:text-[#7BE3B5]',
    amber: 'text-[#B45309] dark:text-[#FDE08D]',
    crimson: 'text-[#C81E1E] dark:text-[#FF8B7B]',
  }[bannerTone];

  return (
    <div className="flex flex-col gap-3.5">
      {/* Optional Live emu8086 Bridge Banner */}
      <AnimatePresence>
        {engineMode === 'bridge' && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className={`px-4 py-2 rounded-2xl border flex flex-wrap items-center justify-between gap-2 text-[12px] ${
              bridgeStatus === 'connected' && emuProgramActive
                ? 'bg-[#7BE3B5]/15 border-[#7BE3B5]/40 text-[#146C2E] dark:text-[#7BE3B5]'
                : bridgeStatus === 'connected'
                ? 'bg-[#7CC4FA]/15 border-[#7CC4FA]/40 text-[#005BB5] dark:text-[#7CC4FA]'
                : 'bg-[#FDE08D]/20 border-[#FDE08D]/45 text-[#9A5B00] dark:text-[#FDE08D]'
            }`}
          >
            <div className="flex flex-col gap-0.5 min-w-0">
              <div className="flex items-center gap-2 font-medium">
                <Radio className="w-4 h-4 shrink-0" />
                <span className="truncate">
                  {bridgeStatus === 'connected' && emuProgramActive
                    ? `Live Sync Active (50Hz) · ${bridgeIoFile || 'emu8086.io'}`
                    : bridgeStatus === 'connected'
                    ? `Bridge Ready · Auto-Detected: ${bridgeEmuPath || 'emu8086.exe'}`
                    : bridgeDetail || 'Bridge offline — open Park86 Studio via its desktop icon or run python bridge/bridge.py'}
                </span>
              </div>
              <span className="text-[11px] opacity-85 pl-6">
                {bridgeStatus === 'connected' && emuProgramActive
                  ? 'Two-way sync live — Car Entry, Exit, Bays, Temp & Emergency mirror instantly with emu8086!'
                  : bridgeStatus === 'connected'
                  ? 'Click "Open in emu8086" → inside emu8086 press Emulate → Run (set step delay = 0 ms for instant response)'
                  : 'Zero packages needed (pure Python). Restart via Park86 Studio shortcut to auto-start bridge.'}
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto">
              {bridgeStatus === 'connected' ? (
                <button
                  type="button"
                  onClick={onLaunchEmu8086}
                  className="w-full sm:w-auto justify-center h-8 px-3 rounded-lg bg-[#146C2E] hover:bg-[#115E27] dark:bg-[#7BE3B5] dark:hover:bg-[#95EAC5] text-white dark:text-[#13161D] font-chalk-title text-[12.5px] font-bold flex items-center gap-1.5 shadow-sm transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Open in emu8086
                </button>
              ) : (
                <code className="font-mono text-[11px] px-2 py-0.5 rounded-md bg-black/5 dark:bg-white/10">
                  python bridge/bridge.py
                </code>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 1. Calm Unified Telemetry Header Strip (Mobile & iPad Responsive Row with Expressive Pip-86 Mascot) */}
      <div className="surface-card px-3 sm:px-4 py-2.5 flex items-center justify-between gap-2.5 sm:gap-3">
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          <Mascot86
            pose={emergencyFlag || fullFlag || heatAlert ? 'alert' : 'ready'}
            size={40}
            className="text-[#1D1D1F] dark:text-[#F4F1E8] shrink-0"
          />
          <div className="min-w-0">
            <AnimatePresence mode="wait">
              <motion.div
                key={bannerText}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.18 }}
                className={`font-chalk-display text-[13px] sm:text-[15.5px] tracking-wide leading-snug ${toneText}`}
              >
                {bannerText}
              </motion.div>
            </AnimatePresence>
            <ChalkUnderline
              color={
                bannerTone === 'emerald'
                  ? '#7BE3B5'
                  : bannerTone === 'amber'
                  ? '#FDE08D'
                  : '#FF8B7B'
              }
              className="w-28 h-2 -mt-0.5"
            />
            <div className="flex items-center gap-2 mt-0.5 text-[12px] font-chalk-data text-[#6E6E73] dark:text-[#B4B0A4]">
              <span>Port 82h = {hex2(statusByte)}h</span>
              <span>·</span>
              <span>{occupiedCount}/8 parked</span>
              {fanOn && (
                <span className="px-1.5 rounded bg-[#7CC4FA]/20 text-[#0071E3] dark:text-[#7CC4FA] font-bold text-[10.5px]">
                  FAN
                </span>
              )}
              {fullFlag && (
                <span className="px-1.5 rounded bg-[#FF8B7B]/20 text-[#C81E1E] dark:text-[#FF8B7B] font-bold text-[10.5px]">
                  FULL
                </span>
              )}
              {emergencyFlag && (
                <span className="px-1.5 rounded bg-[#FF8B7B]/25 text-[#C81E1E] dark:text-[#FF8B7B] font-bold text-[10.5px]">
                  EMG
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Right: Authentic Mini Chalkboard Plaque Counter (Port C7h — Zero Neon, Kalam Chalk Digits) */}
        <div className="flex items-center gap-2.5 shrink-0">
          <div className="hidden sm:block text-right leading-snug text-[#6E6E73] dark:text-[#B4B0A4]">
            <div className="font-chalk-title text-[13px] font-bold text-[#1D1D1F] dark:text-[#F4F1E8]">
              free spots · C7h
            </div>
            <div className="font-chalk-data text-[11px]">
              LO:{hex2(segLo)} · HI:{hex2(segHi)}
            </div>
          </div>
          <ChalkCurvedArrow color="#7CC4FA" className="hidden md:block w-7 h-5 shrink-0 opacity-80" />

          <div
            title={`Port C7h (16-bit Little-Endian): ${formattedCounter} free spots`}
            className="relative rounded-xl px-3.5 py-1.5 min-w-[74px] flex flex-col items-center justify-center overflow-hidden select-none"
            style={{
              background: 'radial-gradient(circle at 35% 30%, #262B36 0%, #191D26 70%, #13161D 100%)',
              border: '1.5px dashed rgba(244, 241, 232, 0.28)',
              boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.06), 0 4px 12px rgba(0,0,0,0.28)',
            }}
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 opacity-25"
              style={{
                backgroundImage: 'radial-gradient(rgba(244,241,232,0.25) 0.7px, transparent 0.7px)',
                backgroundSize: '9px 9px',
              }}
            />

            <AnimatePresence mode="wait">
              <motion.div
                key={formattedCounter}
                initial={{ opacity: 0, scale: 0.92 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.92 }}
                transition={{ duration: 0.18 }}
                className="relative z-10 flex items-baseline justify-center gap-0.5 leading-none"
              >
                {formattedCounter.split('').map((digit, dIdx) => {
                  const tilt = dIdx === 0 ? -4 : dIdx === 1 ? 3 : -2;
                  const yShift = dIdx === 0 ? -1.5 : dIdx === 1 ? 2 : -0.5;
                  return (
                    <span
                      key={dIdx}
                      className="inline-block font-chalk-data text-[27px] font-bold tracking-normal"
                      style={{
                        color: bridgeStandby
                          ? '#B4B0A4'
                          : displayValue === 0
                          ? '#FF8B7B'
                          : '#F4F1E8',
                        transform: `translateY(${yShift}px) rotate(${tilt}deg)`,
                      }}
                    >
                      {digit}
                    </span>
                  );
                })}
              </motion.div>
            </AnimatePresence>

            <svg viewBox="0 0 56 6" className="w-11 h-1.5 mt-0.5 relative z-10" aria-hidden="true">
              <path
                d="M 3 4 C 18 1.5, 38 2, 53 3.5"
                stroke={bridgeStandby ? '#FDE08D' : displayValue === 0 ? '#FF8B7B' : '#7BE3B5'}
                strokeWidth="2"
                strokeLinecap="round"
                fill="none"
                opacity="0.85"
              />
            </svg>
          </div>
        </div>
      </div>

      {/* 2. Hero Unified Chalkboard Smart Parking Stage */}
      <ChalkStage
        bays={bays}
        gateOpen={gateOpen}
        stepperPhase={stepperPhase}
        trafficByte={trafficByte}
        fanOn={fanOn}
        temperature={temperature}
        clockHz={clockHz}
        fullFlag={fullFlag}
        emergencyFlag={emergencyFlag}
        transition={transition}
        onBayTap={onBayTap}
      />

      {/* 3. Calm Unified Bottom Control & Thermal Row */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
        {/* Smart Physics-Driven Thermal & Exhaust Fan Control */}
        <div className="md:col-span-5 surface-card px-4 py-3 flex flex-col justify-between gap-2.5">
          <SmartThermalHeader
            fanOn={fanOn}
            temperature={displayTemp}
            clockHz={clockHz}
            cpuActive={cpuActive}
            heaterByte={heaterByte}
          />

          <input
            type="range"
            min={15}
            max={65}
            step={1}
            value={Math.max(15, Math.min(65, displayTemp || temperature))}
            aria-label="Ambient Garage Temperature (Port 7Dh)"
            onChange={(e) => onTemperatureChange(Number(e.target.value))}
            className="apple-slider w-full"
            style={{
              background: 'linear-gradient(to right, #7BE3B5 0%, #FDE08D 52%, #FF8B7B 100%)',
            }}
          />
        </div>

        {/* Clean 4-Action Tactile Dock Harmonized with Logo Pastel Palette */}
        <div className="md:col-span-7 surface-card p-2.5 grid grid-cols-2 sm:grid-cols-4 gap-2">
          <motion.button
            type="button"
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.97 }}
            onClick={onCarEntry}
            className="min-h-[46px] px-2.5 rounded-xl bg-[#1B1F27] hover:bg-[#252B36] dark:bg-[#7CC4FA] dark:hover:bg-[#93D0FB] text-[#F6F3EB] dark:text-[#13161D] font-chalk-title font-bold text-[13px] whitespace-nowrap flex items-center justify-center gap-1.5 shadow-sm transition-colors"
          >
            <ArrowDownToLine className="w-3.5 h-3.5 shrink-0" />
            <span>Car Entry</span>
          </motion.button>

          <motion.button
            type="button"
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.97 }}
            onClick={onCarExit}
            className="min-h-[46px] px-2.5 rounded-xl bg-[#7BE3B5]/20 hover:bg-[#7BE3B5]/30 text-[#146C2E] dark:text-[#7BE3B5] border border-[#7BE3B5]/40 font-chalk-title font-bold text-[13px] whitespace-nowrap flex items-center justify-center gap-1.5 transition-colors"
          >
            <ArrowUpFromLine className="w-3.5 h-3.5 shrink-0" />
            <span>Car Exit</span>
          </motion.button>

          <motion.button
            type="button"
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.97 }}
            onClick={onHeatSpike}
            className="min-h-[46px] px-2.5 rounded-xl bg-[#FDE08D]/25 hover:bg-[#FDE08D]/40 text-[#92400E] dark:text-[#FDE08D] border border-[#FDE08D]/50 font-chalk-title font-bold text-[13px] whitespace-nowrap flex items-center justify-center gap-1.5 transition-colors"
          >
            <Flame className="w-3.5 h-3.5 shrink-0" />
            <span>{temperature >= 40 ? 'Cool 26°C' : 'Heat 52°C'}</span>
          </motion.button>

          <motion.button
            type="button"
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.97 }}
            onClick={onEmergency}
            className="min-h-[46px] px-2.5 rounded-xl bg-[#FF8B7B]/18 hover:bg-[#FF8B7B]/28 text-[#B91C1C] dark:text-[#FF8B7B] border border-[#FF8B7B]/40 font-chalk-title font-bold text-[13px] whitespace-nowrap flex items-center justify-center gap-1.5 transition-colors"
          >
            <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
            <span>Emergency</span>
          </motion.button>
        </div>
      </div>
    </div>
  );
};
