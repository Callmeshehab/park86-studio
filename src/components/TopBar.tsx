import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Cpu,
  GraduationCap,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { BridgeStatus } from '../engine/bridgeClient';

// Minimalist hand-drawn atelier Sound icon (harmonized with chalkboard identity)
const ChalkSoundIcon: React.FC<{ muted: boolean }> = ({ muted }) => (
  <svg viewBox="0 0 24 24" className="w-[18px] h-[18px] overflow-visible" fill="none" aria-hidden="true">
    {/* Minimalist acoustic cone */}
    <path
      d="M 4.5 9.8 L 8.2 9.8 L 12.6 6.2 C 13.1 5.8 13.6 6.1 13.6 6.7 L 13.6 17.3 C 13.6 17.9 13.1 18.2 12.6 17.8 L 8.2 14.2 L 4.5 14.2 C 3.9 14.2 3.5 13.8 3.5 13.2 L 3.5 10.8 C 3.5 10.2 3.9 9.8 4.5 9.8 Z"
      stroke="currentColor"
      strokeWidth="1.55"
      strokeLinecap="round"
      strokeLinejoin="round"
      opacity={muted ? 0.45 : 0.92}
    />
    {muted ? (
      <motion.path
        key="mute-slash"
        initial={{ scale: 0.75, opacity: 0 }}
        animate={{ scale: 1, opacity: 0.88 }}
        transition={{ duration: 0.2 }}
        d="M 16.2 9.4 L 20.6 14.6 M 20.6 9.4 L 16.2 14.6"
        stroke="#FF8B7B"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    ) : (
      <>
        <motion.path
          key="wave-inner"
          initial={{ opacity: 0, x: -1.5 }}
          animate={{ opacity: 0.85, x: 0 }}
          transition={{ duration: 0.22 }}
          d="M 16.4 9.3 C 17.6 10.6 17.6 13.4 16.4 14.7"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <motion.path
          key="wave-outer"
          initial={{ opacity: 0, x: -2 }}
          animate={{ opacity: 0.9, x: 0 }}
          transition={{ duration: 0.26, delay: 0.04 }}
          d="M 19.1 7.2 C 21.1 9.6 21.1 14.4 19.1 16.8"
          stroke="#7CC4FA"
          strokeWidth="1.45"
          strokeLinecap="round"
        />
      </>
    )}
  </svg>
);

// Minimalist hand-drawn atelier Celestial Theme icon (Sun in Dark Mode / Crescent+Star in Light Mode)
const ChalkThemeIcon: React.FC<{ darkMode: boolean }> = ({ darkMode }) => (
  <AnimatePresence mode="wait" initial={false}>
    {darkMode ? (
      <motion.svg
        key="atelier-sun"
        viewBox="0 0 24 24"
        className="w-[18px] h-[18px] overflow-visible"
        fill="none"
        aria-hidden="true"
        initial={{ rotate: -35, scale: 0.8, opacity: 0 }}
        animate={{ rotate: 0, scale: 1, opacity: 1 }}
        exit={{ rotate: 35, scale: 0.8, opacity: 0 }}
        transition={{ type: 'spring', stiffness: 320, damping: 22 }}
      >
        {/* Soft warm chalk core ring */}
        <circle
          cx="12"
          cy="12"
          r="3.8"
          stroke="#F4F1E8"
          strokeWidth="1.55"
        />
        {/* Delicate alternating minimal rays */}
        <path
          d="M 12 3.2 L 12 5.4 M 12 18.6 L 12 20.8 M 3.2 12 L 5.4 12 M 18.6 12 L 20.8 12"
          stroke="#FDE08D"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <path
          d="M 6.1 6.1 L 7.5 7.5 M 16.5 16.5 L 17.9 17.9 M 17.9 6.1 L 16.5 7.5 M 7.5 16.5 L 6.1 17.9"
          stroke="#FDE08D"
          strokeWidth="1.35"
          strokeLinecap="round"
          opacity="0.72"
        />
      </motion.svg>
    ) : (
      <motion.svg
        key="atelier-moon"
        viewBox="0 0 24 24"
        className="w-[18px] h-[18px] overflow-visible"
        fill="none"
        aria-hidden="true"
        initial={{ rotate: 35, scale: 0.8, opacity: 0 }}
        animate={{ rotate: 0, scale: 1, opacity: 1 }}
        exit={{ rotate: -35, scale: 0.8, opacity: 0 }}
        transition={{ type: 'spring', stiffness: 320, damping: 22 }}
      >
        {/* Minimalist hand-sketched crescent */}
        <path
          d="M 18.2 14.3 A 6.8 6.8 0 1 1 9.7 5.8 A 5.4 5.4 0 0 0 18.2 14.3 Z"
          stroke="currentColor"
          strokeWidth="1.55"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Tiny 4-point chalk sparkle star */}
        <path
          d="M 18.2 5.2 L 18.2 8.4 M 16.6 6.8 L 19.8 6.8"
          stroke="#0071E3"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
      </motion.svg>
    )}
  </AnimatePresence>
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
    <header className="no-print sticky top-0 z-40 frosted-header bg-[#F6F4EE]/90 dark:bg-[#12151C]/90 border-b border-dashed border-[#1B1F27]/15 dark:border-[#F6F3EB]/15">
      <div className="max-w-[1600px] mx-auto px-4 sm:px-6 h-16 grid grid-cols-[1fr_auto_1fr] items-center gap-3">
        {/* Column 1: Brand Identity */}
        <div className="flex items-center gap-3 min-w-0 justify-self-start">
          <motion.img
            src="/logo.svg"
            alt="Park86 Studio"
            whileHover={{ scale: 1.06 }}
            transition={{ type: 'spring', stiffness: 380, damping: 24 }}
            className="w-10 h-10 object-contain shrink-0 drop-shadow-sm select-none"
          />
          <div className="leading-tight truncate">
            <div className="flex items-center gap-2">
              <span className="font-chalk-display tracking-wide text-[18px] text-[#1D1D1F] dark:text-[#F4F1E8]">
                Park86 Studio
              </span>
              <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-chalk-data font-bold tracking-wide bg-black/[0.05] dark:bg-white/[0.08] text-[#6E6E73] dark:text-[#B4B0A4]">
                Intel 8086
              </span>
            </div>
            <p className="hidden md:block font-chalk-title text-[12.5px] text-[#6E6E73] dark:text-[#B4B0A4] truncate -mt-0.5">
              Interactive 8086 Co-Simulator & Solver
            </p>
          </div>
        </div>

        {/* Column 2: Center Segmented Workspace Switcher (Pixel-Locked Center!) */}
        <nav
          aria-label="Workspace"
          className="relative justify-self-center flex items-center p-1 rounded-full bg-black/[0.05] dark:bg-white/[0.07] border border-black/[0.05] dark:border-white/[0.06]"
        >
          {(
            [
              { id: 'parking', label: 'Smart Parking 8086', shortLabel: 'Parking', icon: Cpu },
              { id: 'solver', label: '8086 Solver & PDF', shortLabel: 'Solver', icon: GraduationCap },
            ] as const
          ).map((item) => {
            const active = workspace === item.id;
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onWorkspaceChange(item.id)}
                className={`relative z-10 flex items-center gap-1.5 px-3.5 sm:px-4 h-9 rounded-full font-chalk-title text-[13.5px] font-bold transition-colors whitespace-nowrap ${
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

        {/* Column 3: Right Controls (Aligned End, Zero Effect on Center Pill) */}
        <div className="flex items-center gap-2 justify-self-end">
          {workspace === 'parking' && (
            <div
              className="hidden lg:flex items-center p-1 rounded-full bg-black/[0.05] dark:bg-white/[0.07] border border-black/[0.05] dark:border-white/[0.06]"
              title={
                engineMode === 'bridge' && bridgeIoFile
                  ? `Live emu8086 Bridge (${bridgeIoFile})`
                  : 'Switch between Built-in Virtual 8086 CPU and Live emu8086 Bridge'
              }
            >
              <button
                type="button"
                onClick={() => onEngineModeChange('virtual')}
                className={`px-3 h-8 rounded-full font-chalk-title text-[12.5px] font-bold transition-all ${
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
                className={`flex items-center gap-1.5 px-3 h-8 rounded-full font-chalk-title text-[12.5px] font-bold transition-all ${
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

          {/* Compact mobile/tablet engine badge */}
          {workspace === 'parking' && (
            <button
              type="button"
              onClick={() => onEngineModeChange(engineMode === 'virtual' ? 'bridge' : 'virtual')}
              className="lg:hidden flex items-center justify-center w-11 h-11 rounded-full bg-white dark:bg-[#141417] border border-black/[0.07] dark:border-white/[0.08] text-[#1D1D1F] dark:text-[#F5F5F7]"
              title={engineMode === 'virtual' ? 'Switch to Live emu8086 Bridge' : 'Switch to Virtual 8086'}
            >
              {engineMode === 'bridge' && bridgeStatus === 'connected' ? (
                <Wifi className="w-4 h-4 text-[#34C759]" />
              ) : engineMode === 'bridge' ? (
                <WifiOff className="w-4 h-4 text-[#FF9F0A]" />
              ) : (
                <Cpu className="w-4 h-4 text-[#0071E3]" />
              )}
            </button>
          )}

          {/* Refined Unified Minimalist Atelier Capsule (Audio + Theme) */}
          <div className="flex items-center p-1 rounded-full bg-black/[0.045] dark:bg-[#191D26]/90 border border-dashed border-[#1B1F27]/15 dark:border-[#F4F1E8]/16">
            <motion.button
              type="button"
              whileHover={{ scale: 1.06 }}
              whileTap={{ scale: 0.93 }}
              onClick={onToggleMuted}
              aria-label={muted ? 'Unmute audio feedback' : 'Mute audio feedback'}
              title={muted ? 'Unmute audio feedback' : 'Mute audio feedback'}
              className="flex items-center justify-center w-8 h-8 rounded-full text-[#1D1D1F] dark:text-[#F4F1E8] hover:bg-white/80 dark:hover:bg-white/[0.08] transition-colors"
            >
              <ChalkSoundIcon muted={muted} />
            </motion.button>

            <span
              aria-hidden="true"
              className="w-[1px] h-3.5 mx-0.5 bg-[#1B1F27]/12 dark:bg-[#F4F1E8]/14"
            />

            <motion.button
              type="button"
              whileHover={{ scale: 1.06 }}
              whileTap={{ scale: 0.93 }}
              onClick={onToggleDarkMode}
              aria-label={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              title={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              className="flex items-center justify-center w-8 h-8 rounded-full text-[#1D1D1F] dark:text-[#F4F1E8] hover:bg-white/80 dark:hover:bg-white/[0.08] transition-colors"
            >
              <ChalkThemeIcon darkMode={darkMode} />
            </motion.button>
          </div>
        </div>
      </div>
    </header>
  );
};

