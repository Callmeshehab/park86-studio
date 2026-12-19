import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Code2, Cpu, CircuitBoard } from 'lucide-react';
import { TopBar, WorkspaceTab, EngineMode } from './components/TopBar';
import { ParkingStage } from './components/parking/ParkingStage';
import { BayTransition } from './components/parking/ChalkStage';
import { AssemblyIDE } from './components/parking/AssemblyIDE';
import { CpuStackPanel } from './components/parking/CpuStackPanel';
import { Decoder74138 } from './components/parking/Decoder74138';
import { DosConsole } from './components/parking/DosConsole';
import { SolverWorkspace } from './components/solver/SolverWorkspace';
import { ASSEMBLY_PRESETS, SMART_PARKING_ASM } from './engine/presets';
import { assemble8086, AssemblyDiagnostic } from './engine/assembler8086';
import {
  CpuSnapshot,
  DosLogEntry,
  Virtual8086CPU,
  getPortDeviceName,
} from './engine/cpu8086';
import { BridgeStatus, Emu8086BridgeClient } from './engine/bridgeClient';
import { SolverResult } from './solvers/types';
import { audioEngine } from './utils/audio';

type InspectorTab = 'ide' | 'cpu' | 'decoder';

function hex2(v: number): string {
  return (v & 0xff).toString(16).toUpperCase().padStart(2, '0');
}

function nowTimeStr(): string {
  return new Date().toLocaleTimeString([], {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export default function App() {
  const [workspace, setWorkspace] = useState<WorkspaceTab>('parking');
  const [engineMode, setEngineMode] = useState<EngineMode>('virtual');
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('ide');
  const [darkMode, setDarkMode] = useState<boolean>(true);
  const [muted, setMuted] = useState<boolean>(false);

  // IDE & Assembler State
  const [presetId, setPresetId] = useState<string>('smart_parking');
  const [code, setCode] = useState<string>(SMART_PARKING_ASM);
  const [diagnostics, setDiagnostics] = useState<AssemblyDiagnostic[]>([]);
  const [instructionCount, setInstructionCount] = useState<number>(0);
  const [isRunning, setIsRunning] = useState<boolean>(true);
  const [clockHz, setClockHz] = useState<number>(20);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);

  // Virtual 8086 CPU & Bridge State
  const cpuRef = useRef<Virtual8086CPU>(new Virtual8086CPU());
  const bridgeRef = useRef<Emu8086BridgeClient | null>(null);
  const [snapshot, setSnapshot] = useState<CpuSnapshot>(() => cpuRef.current.getSnapshot());
  const [bridgeStatus, setBridgeStatus] = useState<BridgeStatus>('disconnected');
  const [bridgeDetail, setBridgeDetail] = useState<string | undefined>();
  const [bridgeIoFile, setBridgeIoFile] = useState<string | undefined>();
  const [bridgeEmuPath, setBridgeEmuPath] = useState<string | undefined>();
  const [bridgePorts, setBridgePorts] = useState<Record<number, number>>({
    4: 0x04,
    7: 0x01,
    125: 26,
    127: 0,
    130: 0,
    131: 0,
    199: 8,
    200: 0,
  });

  // Parking Stage Hardware State
  const [bays, setBays] = useState<boolean[]>(Array(8).fill(false));
  const [bayTransition, setBayTransition] = useState<BayTransition | null>(null);
  const [temperature, setTemperature] = useState<number>(26);
  const [gateOpen, setGateOpen] = useState<boolean>(false);
  const [stepperPhase, setStepperPhase] = useState<number>(0x01);
  const [logs, setLogs] = useState<DosLogEntry[]>([]);

  // Solver PDF Packet
  const [packet, setPacket] = useState<SolverResult[]>([]);

  const gateTimerRef = useRef<number | null>(null);
  const pendingBayRef = useRef<{ index: number; action: 'enter' | 'exit' } | null>(null);
  const pendingLaunchCodeRef = useRef<string | null>(null);
  const prevFreeSpotsRef = useRef<number>(8);
  const prevStepperBridgeRef = useRef<number>(0x01);
  const transitSeqRef = useRef<number>(1);
  const logSeqRef = useRef<number>(1000);

  const appendLog = useCallback((kind: DosLogEntry['kind'], message: string) => {
    setLogs((prev) => [
      { id: logSeqRef.current++, timestamp: nowTimeStr(), kind, message },
      ...prev.slice(0, 59),
    ]);
  }, []);

  const triggerGatePulse = useCallback((phaseByte: number) => {
    const low4 = phaseByte & 0x0f;
    setStepperPhase(low4 || 0x01);
    setGateOpen(true);
    const phaseIdx = low4 === 1 ? 0 : low4 === 2 ? 1 : low4 === 4 ? 2 : 3;
    audioEngine.playStepperPulse(phaseIdx);
    if (gateTimerRef.current !== null) {
      window.clearTimeout(gateTimerRef.current);
    }
    gateTimerRef.current = window.setTimeout(() => {
      setGateOpen(false);
    }, 480);
  }, []);

  // Sync dark mode class, native browser theme-color (iOS Safari/Chrome status bar), and overscroll background
  useEffect(() => {
    const bgHex = darkMode ? '#12151C' : '#F6F4EE';
    document.documentElement.classList.toggle('dark', darkMode);
    document.documentElement.style.backgroundColor = bgHex;
    document.documentElement.style.colorScheme = darkMode ? 'dark' : 'light';
    document.body.style.backgroundColor = bgHex;

    let metaTheme = document.querySelector('meta[name="theme-color"]') as HTMLMetaElement | null;
    if (!metaTheme) {
      metaTheme = document.createElement('meta');
      metaTheme.name = 'theme-color';
      document.head.appendChild(metaTheme);
    }
    metaTheme.setAttribute('content', bgHex);
  }, [darkMode]);

  // Sync mute state
  useEffect(() => {
    audioEngine.muted = muted;
  }, [muted]);

  // Assemble and load program into Virtual 8086 CPU
  const compileAndLoad = useCallback(
    (source: string, autoStart = true) => {
      const assembled = assemble8086(source);
      setDiagnostics(assembled.diagnostics);
      setInstructionCount(assembled.instructions.length);
      if (assembled.ok) {
        const cpu = cpuRef.current;
        cpu.onPortWrite = (port, value, width) => {
          if (port === 7) {
            triggerGatePulse(value);
          } else if (port === 130) {
            if ((value & 0x08) !== 0) audioEngine.playAlert('emergency');
            else if ((value & 0x02) !== 0 && (cpu.readPortByte(130) & 0x02) === 0) {
              audioEngine.playAlert('thermal');
            }
          }
          if (port === 4 || port === 7 || port === 130 || port === 199) {
            // Keep bus log crisp by logging major peripheral changes
            if (port === 7) {
              appendLog('io', `OUT 07h (${getPortDeviceName(7)}) <- ${hex2(value)}h`);
            }
          }
          void width;
        };
        cpu.onDosLog = (entry) => {
          setLogs((prev) => [entry, ...prev.slice(0, 59)]);
        };
        cpu.loadProgram(assembled);
        cpu.writeExternalPort(125, temperature);
        // Execute initial setup instructions cleanly so 7-seg & green light appear immediately
        for (let i = 0; i < 12 && !cpu.halted; i++) {
          cpu.step();
        }
        setSnapshot(cpu.getSnapshot());
        setBays(Array(8).fill(false));
        prevFreeSpotsRef.current = 8;
        setIsRunning(autoStart);
        appendLog('system', `Assembled ${assembled.instructions.length} instructions (ORG ${assembled.org.toString(16).toUpperCase()}h).`);
      } else {
        setIsRunning(false);
        appendLog('system', `Assembly failed with ${assembled.diagnostics.length} error(s).`);
      }
    },
    [appendLog, temperature, triggerGatePulse],
  );

  // Initial boot assembly
  useEffect(() => {
    compileAndLoad(SMART_PARKING_ASM, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Virtual 8086 Execution Clock
  // - Pauses automatically on Academic Studio tab for 120fps switching
  // - On touch/mobile devices, executes full CPU steps while throttling idle React snapshot commits
  //   (still commits instantaneously whenever ANY I/O port writes!) for silky smooth mobile scrolling
  useEffect(() => {
    if (workspace !== 'parking' || engineMode !== 'virtual' || !isRunning) return;
    const isTouchDevice =
      typeof window !== 'undefined' &&
      (window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 1024);
    const intervalMs = Math.max(isTouchDevice ? 80 : 33, Math.round(1000 / Math.max(1, clockHz)));
    const stepsPerTick = clockHz <= 6 ? 1 : clockHz <= 15 ? 3 : isTouchDevice ? 8 : 6;
    let tickCounter = 0;

    const timer = window.setInterval(() => {
      const cpu = cpuRef.current;
      if (cpu.halted) {
        setIsRunning(false);
        setSnapshot(cpu.getSnapshot());
        return;
      }
      let portChanged = false;
      for (let i = 0; i < stepsPerTick; i++) {
        if (!cpu.step()) break;
        if (cpu.lastIoEvent?.direction === 'OUT') {
          portChanged = true;
          if (cpu.lastIoEvent.port === 7) break;
        }
      }
      tickCounter++;
      // Always commit immediately on any hardware OUT event or when inspecting CPU/Decoder;
      // on mobile idle IDE view, throttle visual line highlight commits to ~4Hz to keep scrolling 120fps
      if (!isTouchDevice || portChanged || inspectorTab !== 'ide' || tickCounter % 3 === 0) {
        setSnapshot(cpu.getSnapshot());
      }
    }, intervalMs);

    return () => window.clearInterval(timer);
  }, [workspace, engineMode, isRunning, clockHz, inspectorTab]);

  // Live emu8086 WebSocket Bridge lifecycle
  useEffect(() => {
    if (engineMode !== 'bridge') {
      bridgeRef.current?.disconnect();
      bridgeRef.current = null;
      return;
    }

    const client = new Emu8086BridgeClient({
      onStatus: (status, detail) => {
        setBridgeStatus(status);
        setBridgeDetail(detail);
        if (status === 'connected') {
          appendLog('system', 'Connected to Live emu8086 Bridge (ws://localhost:8086).');
          if (pendingLaunchCodeRef.current !== null) {
            const queued = pendingLaunchCodeRef.current;
            pendingLaunchCodeRef.current = null;
            client.launchEmu8086(queued);
          }
        }
      },
      onPorts: (incoming, ioFile, emuExePath) => {
        setBridgePorts(incoming);
        if (ioFile) setBridgeIoFile(ioFile);
        if (emuExePath) setBridgeEmuPath(emuExePath);
        if (incoming[125] !== undefined && incoming[125] > 0) {
          setTemperature(incoming[125]);
        }
        const coilBits = (incoming[7] ?? 0) & 0x0f;
        if (coilBits !== 0 && coilBits !== prevStepperBridgeRef.current) {
          prevStepperBridgeRef.current = coilBits;
          triggerGatePulse(coilBits);
        }
      },
      onSyncOk: (savedPath) => {
        setSyncMessage(`Synced → ${savedPath}`);
        appendLog('system', `Synced Assembly source to ${savedPath}`);
        window.setTimeout(() => setSyncMessage(null), 4000);
      },
      onLaunchOk: (savedPath, exePath) => {
        if (exePath) setBridgeEmuPath(exePath);
        setSyncMessage('Opened in emu8086 — press Emulate → Run (step delay = 0 ms)');
        appendLog('system', `Launched ${exePath || 'emu8086.exe'} with ${savedPath}. Click Emulate → Run (step delay = 0 ms)!`);
        window.setTimeout(() => setSyncMessage(null), 7000);
      },
      onLaunchError: (msg) => {
        setSyncMessage(msg);
        appendLog('system', `emu8086 launch error: ${msg}`);
        window.setTimeout(() => setSyncMessage(null), 5000);
      },
    });
    bridgeRef.current = client;
    client.connect();

    return () => {
      client.disconnect();
      bridgeRef.current = null;
    };
  }, [engineMode, appendLog, triggerGatePulse]);

  // Active ports from whichever engine is running
  const activePorts = engineMode === 'bridge' ? bridgePorts : snapshot.ports;
  // Detect whether smart_parking.asm is actively running inside emu8086 (vs zeroed emu8086.io before clicking Run)
  const emuProgramActive =
    engineMode !== 'bridge' ||
    (bridgePorts[4] ?? 0) !== 0 ||
    (bridgePorts[199] ?? 0) > 0 ||
    (bridgePorts[130] ?? 0) !== 0;

  // Keep 8-Bay visual occupancy synchronized with real Port C7h (7-Segment Free Spots)
  useEffect(() => {
    if (presetId !== 'smart_parking' && engineMode === 'virtual') return;
    if (engineMode === 'virtual' && snapshot.cycles < 12) return;
    if (engineMode === 'bridge' && !emuProgramActive) {
      // emu8086 hasn't started executing yet (emu8086.io is zeroed) — keep bays clean instead of fake 8/8 FULL
      setBays((prev) => (prev.some(Boolean) ? Array(8).fill(false) : prev));
      prevFreeSpotsRef.current = 8;
      return;
    }
    const lo = activePorts[199] ?? 8;
    const hi = activePorts[200] ?? 0;
    const freeSpots = Math.max(0, Math.min(8, ((hi << 8) | lo) << 16 >> 16));
    const targetOccupied = 8 - freeSpots;

    if (freeSpots !== prevFreeSpotsRef.current) {
      const entering = freeSpots < prevFreeSpotsRef.current;
      prevFreeSpotsRef.current = freeSpots;
      audioEngine.playChime(entering ? 'entry' : 'exit');
    }

    setBays((prev) => {
      const currentOcc = prev.filter(Boolean).length;
      if (currentOcc === targetOccupied) return prev;
      const next = [...prev];
      const pending = pendingBayRef.current;

      if (targetOccupied > currentOcc) {
        let chosenIdx = -1;
        if (pending && pending.action === 'enter' && !next[pending.index]) {
          chosenIdx = pending.index;
          next[chosenIdx] = true;
          pendingBayRef.current = null;
        }
        while (next.filter(Boolean).length < targetOccupied) {
          const emptyIdx = next.findIndex((b) => !b);
          if (emptyIdx === -1) break;
          if (chosenIdx === -1) chosenIdx = emptyIdx;
          next[emptyIdx] = true;
        }
        if (chosenIdx !== -1) {
          setBayTransition({ index: chosenIdx, type: 'enter', seq: transitSeqRef.current++ });
        }
      } else {
        let chosenIdx = -1;
        if (pending && pending.action === 'exit' && next[pending.index]) {
          chosenIdx = pending.index;
          next[chosenIdx] = false;
          pendingBayRef.current = null;
        }
        while (next.filter(Boolean).length > targetOccupied) {
          let occIdx = -1;
          for (let i = next.length - 1; i >= 0; i--) {
            if (next[i]) {
              occIdx = i;
              break;
            }
          }
          if (occIdx === -1) break;
          if (chosenIdx === -1) chosenIdx = occIdx;
          next[occIdx] = false;
        }
        if (chosenIdx !== -1) {
          setBayTransition({ index: chosenIdx, type: 'exit', seq: transitSeqRef.current++ });
        }
      }
      return next;
    });
  }, [activePorts, presetId, engineMode, emuProgramActive]);

  // Write input port helper (works seamlessly in Virtual & Live Bridge modes)
  const writeInputPort = useCallback(
    (port: number, value: number) => {
      if (engineMode === 'bridge') {
        bridgeRef.current?.writePort(port, value);
        if (bridgeStatus === 'connected' && !emuProgramActive && port === 131) {
          appendLog('system', 'emu8086 is not running yet — press Emulate → Run (step delay = 0 ms) inside emu8086.');
        }
      } else {
        cpuRef.current.writeExternalPort(port, value);
        if (!isRunning) {
          // Run enough cycles to process the interactive input even if paused
          for (let i = 0; i < 35; i++) {
            cpuRef.current.step();
          }
          setSnapshot(cpuRef.current.getSnapshot());
        }
      }
    },
    [engineMode, isRunning, bridgeStatus, emuProgramActive, appendLog],
  );

  const handleCarEntry = () => {
    audioEngine.playClick();
    if (bays.every(Boolean)) {
      audioEngine.playAlert('full');
    }
    appendLog('io', 'Dashboard -> Port 83h = 01h (Car Entry Pulse)');
    writeInputPort(131, 0x01);
  };

  const handleCarExit = () => {
    audioEngine.playClick();
    appendLog('io', 'Dashboard -> Port 83h = 02h (Car Exit Pulse)');
    writeInputPort(131, 0x02);
  };

  const handleBayTap = (index: number) => {
    const occupied = bays[index];
    pendingBayRef.current = { index, action: occupied ? 'exit' : 'enter' };
    if (occupied) {
      handleCarExit();
    } else {
      handleCarEntry();
    }
  };

  const handleTemperatureChange = (nextTemp: number) => {
    setTemperature(nextTemp);
    writeInputPort(125, nextTemp);
  };

  const handleHeatSpike = () => {
    const nextTemp = temperature >= 40 ? 26 : 52;
    if (nextTemp >= 40) audioEngine.playAlert('thermal');
    else audioEngine.playClick();
    appendLog('io', `Thermometer -> Port 7Dh = ${hex2(nextTemp)}h (${nextTemp}°C)`);
    handleTemperatureChange(nextTemp);
  };

  const handleEmergency = () => {
    audioEngine.playAlert('emergency');
    appendLog('io', 'Dashboard -> Port 83h = 04h (Emergency Override)');
    writeInputPort(131, 0x04);
  };

  const handleSelectPreset = (id: string) => {
    const found = ASSEMBLY_PRESETS.find((p) => p.id === id);
    if (!found) return;
    setPresetId(id);
    setCode(found.code);
    compileAndLoad(found.code, true);
  };

  const handleStep = () => {
    setIsRunning(false);
    cpuRef.current.step();
    setSnapshot(cpuRef.current.getSnapshot());
  };

  const handleReset = () => {
    cpuRef.current.reset(true);
    for (let i = 0; i < 10 && !cpuRef.current.halted; i++) {
      cpuRef.current.step();
    }
    setSnapshot(cpuRef.current.getSnapshot());
    setBays(Array(8).fill(false));
    prevFreeSpotsRef.current = 8;
    appendLog('system', 'CPU Reset — Registers, Flags, Stack & Ports re-initialized.');
  };

  const handleLaunchEmu8086 = () => {
    if (engineMode !== 'bridge') {
      pendingLaunchCodeRef.current = code;
      setSyncMessage('Auto-detecting emu8086 & connecting bridge...');
      setEngineMode('bridge');
      return;
    }
    if (bridgeRef.current?.launchEmu8086(code)) {
      setSyncMessage('Opening asm/smart_parking.asm in emu8086...');
    } else {
      setSyncMessage('Bridge offline — open via Park86 Studio icon or run python bridge/bridge.py');
      window.setTimeout(() => setSyncMessage(null), 4500);
    }
  };

  const handleAddToPacket = useCallback((res: SolverResult) => {
    setPacket((prev) => [...prev, res]);
  }, []);

  const handleAddManyToPacket = useCallback((items: SolverResult[]) => {
    setPacket((prev) => [...prev, ...items]);
  }, []);

  const handleRemoveFromPacket = useCallback((id: string) => {
    setPacket((prev) => prev.filter((p) => p.id !== id));
  }, []);

  const handleClearPacket = useCallback(() => {
    setPacket([]);
  }, []);

  return (
    <div className="min-h-screen overflow-x-hidden flex flex-col park-canvas text-[#1D1D1F] dark:text-[#F5F5F7] transition-colors">
      <TopBar
        workspace={workspace}
        onWorkspaceChange={setWorkspace}
        engineMode={engineMode}
        onEngineModeChange={setEngineMode}
        bridgeStatus={bridgeStatus}
        bridgeIoFile={bridgeIoFile}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode((d) => !d)}
        muted={muted}
        onToggleMuted={() => setMuted((m) => !m)}
        packetCount={packet.length}
      />

      {workspace === 'parking' ? (
        <motion.main
          key="workspace-parking"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.14 }}
          className="flex-1 max-w-[1600px] w-full mx-auto px-3 sm:px-5 lg:px-6 py-3.5 sm:py-5 space-y-4"
        >
            {/* 60% Stage / 40% Pro Studio Inspector Split */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
              {/* Left/Center 60% Interactive Parking Stage */}
              <section className="min-w-0 xl:col-span-7 flex flex-col gap-4">
                <ParkingStage
                  ports={activePorts}
                  bays={bays}
                  gateOpen={gateOpen}
                  stepperPhase={stepperPhase}
                  temperature={temperature}
                  engineMode={engineMode}
                  bridgeStatus={bridgeStatus}
                  bridgeDetail={bridgeDetail}
                  bridgeIoFile={bridgeIoFile}
                  bridgeEmuPath={bridgeEmuPath}
                  emuProgramActive={emuProgramActive}
                  transition={bayTransition}
                  clockHz={clockHz}
                  isRunning={isRunning}
                  onBayTap={handleBayTap}
                  onCarEntry={handleCarEntry}
                  onCarExit={handleCarExit}
                  onTemperatureChange={handleTemperatureChange}
                  onHeatSpike={handleHeatSpike}
                  onEmergency={handleEmergency}
                  onLaunchEmu8086={handleLaunchEmu8086}
                />

                <DosConsole logs={logs} onClear={() => setLogs([])} />
              </section>

              {/* Right 40% Pro Studio Inspector (3 Tabs) */}
              <aside className="min-w-0 xl:col-span-5 surface-card p-3 sm:p-4 flex flex-col gap-3.5">
                {/* Segmented Tab Bar */}
                <div className="relative grid grid-cols-3 p-1 rounded-xl bg-black/[0.05] dark:bg-white/[0.06] border border-black/[0.05] dark:border-white/[0.06]">
                  {(
                    [
                      { id: 'ide', label: '8086 IDE', icon: Code2 },
                      { id: 'cpu', label: 'CPU & Stack', icon: Cpu },
                      { id: 'decoder', label: '74ALS138 & I/O', icon: CircuitBoard },
                    ] as const
                  ).map((tab) => {
                    const active = inspectorTab === tab.id;
                    const Icon = tab.icon;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setInspectorTab(tab.id)}
                        className={`relative z-10 h-9 rounded-lg font-chalk-title text-[13px] font-bold flex items-center justify-center gap-1.5 transition-colors ${
                          active
                            ? 'text-[#1D1D1F] dark:text-white'
                            : 'text-[#6E6E73] dark:text-[#A1A1AA] hover:text-[#1D1D1F] dark:hover:text-white'
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="inspector-pill"
                            transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                            className="absolute inset-0 rounded-lg bg-white dark:bg-[#232630] shadow-sm border border-black/[0.06] dark:border-white/[0.08] -z-10"
                          />
                        )}
                        <Icon className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{tab.label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Active Inspector View with Smooth Animated Transitions */}
                <div className="min-h-[420px] xl:min-h-[540px]">
                  <AnimatePresence mode="wait">
                    {inspectorTab === 'ide' && (
                      <motion.div
                        key="tab-ide"
                        initial={{ opacity: 0, x: -8 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: 8 }}
                        transition={{ duration: 0.18 }}
                        className="h-full"
                      >
                        <AssemblyIDE
                          code={code}
                          onCodeChange={setCode}
                          presetId={presetId}
                          onSelectPreset={handleSelectPreset}
                          onAssemble={() => compileAndLoad(code, true)}
                          onLaunchEmu8086={handleLaunchEmu8086}
                          isRunning={isRunning}
                          onToggleRun={() => setIsRunning((r) => !r)}
                          onStep={handleStep}
                          onReset={handleReset}
                          clockHz={clockHz}
                          onClockHzChange={setClockHz}
                          activeLine={snapshot.activeLine}
                          diagnostics={diagnostics}
                          instructionCount={instructionCount}
                          syncMessage={syncMessage}
                          bridgeConnected={bridgeStatus === 'connected'}
                        />
                      </motion.div>
                    )}

                    {inspectorTab === 'cpu' && (
                      <motion.div
                        key="tab-cpu"
                        initial={{ opacity: 0, x: -8 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: 8 }}
                        transition={{ duration: 0.18 }}
                      >
                        <CpuStackPanel
                          snapshot={snapshot}
                          engineMode={engineMode}
                          livePorts={bridgePorts}
                          emuProgramActive={emuProgramActive}
                          bridgeIoFile={bridgeIoFile}
                        />
                      </motion.div>
                    )}

                    {inspectorTab === 'decoder' && (
                      <motion.div
                        key="tab-decoder"
                        initial={{ opacity: 0, x: -8 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: 8 }}
                        transition={{ duration: 0.18 }}
                      >
                        <Decoder74138 ports={activePorts} lastIoEvent={snapshot.lastIoEvent} />
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </aside>
            </div>
        </motion.main>
      ) : (
        <motion.div
          key="workspace-solver"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.14 }}
          className="print-container-reset flex-1"
        >
          <SolverWorkspace
            packet={packet}
            onAddToPacket={handleAddToPacket}
            onAddManyToPacket={handleAddManyToPacket}
            onRemoveFromPacket={handleRemoveFromPacket}
            onClearPacket={handleClearPacket}
          />
        </motion.div>
      )}

      {/* Clean Open-Source Footer (Hidden in Print) */}
      <footer className="no-print border-t border-dashed border-[#1B1F27]/12 dark:border-[#F4F1E8]/12 py-3 px-4 sm:px-6 text-center font-chalk-title text-[12.5px] text-[#6E6E73] dark:text-[#B4B0A4]">
        <div className="max-w-[1600px] mx-auto flex flex-wrap items-center justify-between gap-2">
          <span>
            Park86 Studio · Open-Source Intel 8086 Hardware Co-Simulator &amp; Problem Solver
          </span>
          <span className="font-chalk-data text-[12px]">
            Chalkboard Engineering Edition · MIT License
          </span>
        </div>
      </footer>
    </div>
  );
}

