import React from 'react';
import { motion } from 'framer-motion';
import {
  Cpu,
  GraduationCap,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { BridgeStatus } from '../engine/bridgeClient';

// Luxury Minimal Kinetic Acoustic Waveform Bars (Teenage Engineering / Apple studio aesthetic)
const AcousticBarsIcon: React.FC<{ muted: boolean }> = ({ muted }) => {
  const bars = [
    { x: 3.5, activeY: 7.5, activeH: 5, delay: 0 },
    { x: 7.8, activeY: 4, activeH: 12, delay: 0.06 },
    { x: 12.1, activeY: 6, activeH: 8, delay: 0.12, accent: true },
    { x: 16.4, activeY: 3.2, activeH: 13.6, delay: 0.04 },
  ];

  return (
    <svg viewBox="0 0 22 20" className="w-[17px] h-[17px] overflow-visible" fill="none" aria-hidden="true">
      {bars.map((bar, idx) => {
        const y = muted ? 9 : bar.activeY;
        const h = muted ? 2 : bar.activeH;
        const fillColor = muted
          ? 'currentColor'
          : bar.accent
          ? '#7BE3B5'
          : 'currentColor';
        return (
          <motion.rect
            key={idx}
            x={bar.x}
            width="2"
            rx="1"
            fill={fillColor}
            initial={false}
            animate={{
              y,
              height: h,
              opacity: muted ? 0.34 : bar.accent ? 0.95 : 0.88,
            }}
            transition={{
              type: 'spring',
              stiffness: 380,
              damping: 26,
              delay: bar.delay,
            }}
          />
        );
      })}
    </svg>
  );
};

// Luxury Geometric Half-Eclipse Contrast Dial (Linear / Apple appearance toggle)
const EclipseThemeIcon: React.FC<{ darkMode: boolean }> = ({ darkMode }) => (
  <motion.svg
    viewBox="0 0 20 20"
    className="w-[16px] h-[16px]"
    fill="none"
    aria-hidden="true"
    initial={false}
    animate={{ rotate: darkMode ? 0 : 180 }}
    transition={{ type: 'spring', stiffness: 300, damping: 24 }}
  >
    {/* Precision outer ring */}
    <circle
      cx="10"
      cy="10"
      r="7.2"
      stroke="currentColor"
      strokeWidth="1.5"
      opacity="0.9"
    />
    {/* Smooth half-filled eclipse hemisphere */}
    <path
      d="M 10 2.8 A 7.2 7.2 0 0 0 10 17.2 Z"
      fill={darkMode ? '#FDE08D' : 'currentColor'}
      fillOpacity={darkMode ? '0.9' : '0.88'}
    />
  </motion.svg>
);

export type WorkspaceTab = 'parking' | 'solver';
export type EngineMode = 'virtual' | 'bridge';

interface TopBarProps {
  workspace: WorkspaceTab;
  onWorkspaceChange: (tab: WorkspaceTab) => void;
  engineMode: EngineMode;
  onEngineModeChange: (mode: EngineMode) => void;
  bridgeStatus: BridgeStatus;
  bridgeIoFile?: string;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  muted: boolean;
  onToggleMuted: () => void;
  packetCount: number;
}

export const TopBar: React.FC<TopBarProps> = ({
  workspace,
  onWorkspaceChange,
  engineMode,
  onEngineModeChange,
  bridgeStatus,
  bridgeIoFile,
  darkMode,
  onToggleDarkMode,
  muted,
  onToggleMuted,
  packetCount,
}) => {
  return (
    <header className="no-print sticky top-0 z-40 pt-[env(safe-area-inset-top)] frosted-header bg-[#F6F4EE]/92 dark:bg-[#12151C]/92 border-b border-dashed border-[#1B1F27]/15 dark:border-[#F6F3EB]/15">
      <div className="max-w-[1600px] mx-auto px-3 sm:px-5 lg:px-6 py-2.5 md:py-0 md:h-16 flex flex-wrap md:grid md:grid-cols-[1fr_auto_1fr] items-center justify-between gap-x-2.5 gap-y-2">
        {/* Column 1: Brand Identity */}
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 justify-self-start">
          <motion.img
            src="/logo.svg"
            alt="Park86 Studio"
            whileHover={{ scale: 1.06 }}
            transition={{ type: 'spring', stiffness: 380, damping: 24 }}
            className="w-9 h-9 sm:w-10 sm:h-10 object-contain shrink-0 drop-shadow-sm select-none"
          />
          <div className="leading-tight min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-chalk-display tracking-wide text-[16.5px] sm:text-[18px] text-[#1D1D1F] dark:text-[#F4F1E8] truncate">
                Park86 Studio
              </span>
              <span className="hidden xl:inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-chalk-data font-bold tracking-wide bg-black/[0.05] dark:bg-white/[0.08] text-[#6E6E73] dark:text-[#B4B0A4]">
                Intel 8086
              </span>
            </div>
            <p className="hidden lg:block font-chalk-title text-[12.5px] text-[#6E6E73] dark:text-[#B4B0A4] truncate -mt-0.5">
              Interactive 8086 Co-Simulator & Solver
            </p>
          </div>
        </div>

        {/* Column 2: Center Segmented Workspace Switcher (Full-width row 2 on Mobile, Pixel-Locked Center on iPad/Desktop!) */}
        <nav
          aria-label="Workspace"
          className="order-3 md:order-none w-full md:w-auto relative justify-self-center grid grid-cols-2 md:flex items-center p-1 rounded-full bg-black/[0.05] dark:bg-white/[0.07] border border-black/[0.06] dark:border-white/[0.07]"
        >
          {(
            [
              { id: 'parking', label: 'Smart Parking 8086', shortLabel: 'Smart Parking', icon: Cpu },
              { id: 'solver', label: '8086 Solver & PDF', shortLabel: 'Solver & PDF', icon: GraduationCap },
            ] as const
          ).map((item) => {
            const active = workspace === item.id;
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onWorkspaceChange(item.id)}
                className={`relative z-10 flex items-center justify-center gap-1.5 px-3 sm:px-4 h-9 rounded-full font-chalk-title text-[13px] sm:text-[13.5px] font-bold transition-colors whitespace-nowrap ${
                  active
                    ? 'text-[#1D1D1F] dark:text-white'
                    : 'text-[#6E6E73] dark:text-[#A1A1AA] hover:text-[#1D1D1F] dark:hover:text-white'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="workspace-pill"
                    transition={{ type: 'spring', stiffness: 360, damping: 30 }}
                    className="absolute inset-0 rounded-full bg-white dark:bg-[#232329] shadow-sm border border-black/[0.06] dark:border-white/[0.08] -z-10"
                  />
                )}
                <Icon className="w-4 h-4 shrink-0" />
                <span className="hidden sm:inline">{item.label}</span>
                <span className="sm:hidden">{item.shortLabel}</span>
                {item.id === 'solver' && packetCount > 0 && (
                  <span className="ml-0.5 inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold bg-[#0071E3] text-white">
                    {packetCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Column 3: Right Controls (Engine Switcher + Luxury Acoustic/Eclipse Capsule) */}
        <div className="flex items-center gap-2 justify-self-end">
          {workspace === 'parking' && (
            <div
              className="hidden lg:flex items-center p-1 rounded-full bg-black/[0.05] dark:bg-white/[0.07] border border-black/[0.06] dark:border-white/[0.07]"
              title={
                engineMode === 'bridge' && bridgeIoFile
                  ? `Live emu8086 Bridge (${bridgeIoFile})`
                  : 'Switch between Built-in Virtual 8086 CPU and Live emu8086 Bridge'
              }
            >
              <button
                type="button"
                onClick={() => onEngineModeChange('virtual')}
                className={`px-3 h-8 rounded-full font-chalk-title text-[12.5px] font-bold transition-all whitespace-nowrap ${
                  engineMode === 'virtual'
                    ? 'bg-white dark:bg-[#232836] text-[#0071E3] dark:text-[#7CC4FA] shadow-sm'
                    : 'text-[#6E6E73] dark:text-[#A1A1AA] hover:text-[#1D1D1F] dark:hover:text-white'
                }`}
              >
                Virtual 8086
              </button>
              <button
                type="button"
                onClick={() => onEngineModeChange('bridge')}
                className={`flex items-center gap-1.5 px-3 h-8 rounded-full font-chalk-title text-[12.5px] font-bold transition-all whitespace-nowrap ${
                  engineMode === 'bridge'
                    ? 'bg-white dark:bg-[#232836] text-[#1D1D1F] dark:text-[#F6F3EB] shadow-sm'
                    : 'text-[#6E6E73] dark:text-[#A1A1AA] hover:text-[#1D1D1F] dark:hover:text-white'
                }`}
              >
                {engineMode === 'bridge' && bridgeStatus === 'connected' ? (
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#34C759] opacity-75" />
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-[#34C759]" />
                  </span>
                ) : engineMode === 'bridge' && bridgeStatus === 'connecting' ? (
                  <span className="h-2 w-2 rounded-full bg-[#FF9F0A] animate-pulse" />
                ) : (
                  <Wifi className="w-3.5 h-3.5 opacity-70" />
                )}
                Live emu8086
              </button>
            </div>
          )}

          {/* Compact mobile/iPad engine toggle pill */}
          {workspace === 'parking' && (
            <button
              type="button"
              onClick={() => onEngineModeChange(engineMode === 'virtual' ? 'bridge' : 'virtual')}
              className="lg:hidden flex items-center gap-1.5 px-2.5 h-9 rounded-full bg-white/85 dark:bg-[#1A1E28]/90 border border-black/[0.09] dark:border-white/[0.11] text-[#1D1D1F] dark:text-[#F4F1E8] font-chalk-title text-[12px] font-bold shadow-sm"
              title={engineMode === 'virtual' ? 'Switch to Live emu8086 Bridge' : 'Switch to Virtual 8086'}
            >
              {engineMode === 'bridge' && bridgeStatus === 'connected' ? (
                <Wifi className="w-3.5 h-3.5 text-[#34C759]" />
              ) : engineMode === 'bridge' ? (
                <WifiOff className="w-3.5 h-3.5 text-[#FF9F0A]" />
              ) : (
                <Cpu className="w-3.5 h-3.5 text-[#0071E3] dark:text-[#7CC4FA]" />
              )}
              <span className="hidden sm:inline">
                {engineMode === 'virtual' ? 'Virtual' : 'Live'}
              </span>
            </button>
          )}

          {/* Luxury Minimalist Studio Capsule: Kinetic Acoustic Bars + Geometric Eclipse Contrast Dial */}
          <div className="flex items-center p-[3px] rounded-full bg-white/85 dark:bg-[#1A1E28]/90 border border-black/[0.09] dark:border-white/[0.11] shadow-[0_1px_2px_rgba(0,0,0,0.06),inset_0_1px_0_rgba(255,255,255,0.06)]">
            <motion.button
              type="button"
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.92 }}
              onClick={onToggleMuted}
              aria-label={muted ? 'Unmute audio feedback' : 'Mute audio feedback'}
              title={muted ? 'Sound: Off (Click to enable)' : 'Sound: On (Click to mute)'}
              className="flex items-center justify-center w-8 h-8 rounded-full text-[#1D1D1F] dark:text-[#F4F1E8] hover:bg-black/[0.05] dark:hover:bg-white/[0.07] transition-colors"
            >
              <AcousticBarsIcon muted={muted} />
            </motion.button>

            <span
              aria-hidden="true"
              className="w-[1px] h-3.5 mx-0.5 bg-black/[0.08] dark:bg-white/[0.1]"
            />

            <motion.button
              type="button"
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.92 }}
              onClick={onToggleDarkMode}
              aria-label={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              title={darkMode ? 'Theme: Chalkboard Dark (Click for Light)' : 'Theme: Warm Paper Light (Click for Dark)'}
              className="flex items-center justify-center w-8 h-8 rounded-full text-[#1D1D1F] dark:text-[#F4F1E8] hover:bg-black/[0.05] dark:hover:bg-white/[0.07] transition-colors"
            >
              <EclipseThemeIcon darkMode={darkMode} />
            </motion.button>
          </div>
        </div>
      </div>
    </header>
  );
};
