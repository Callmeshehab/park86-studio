import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Terminal, Trash2 } from 'lucide-react';
import { DosLogEntry } from '../../engine/cpu8086';

interface DosConsoleProps {
  logs: DosLogEntry[];
  onClear: () => void;
}

export const DosConsole: React.FC<DosConsoleProps> = ({ logs, onClear }) => {
  return (
    <div className="surface-card overflow-hidden">
      <div className="px-3 sm:px-4 py-2.5 border-b border-black/[0.06] dark:border-white/[0.07] flex items-center justify-between gap-2 bg-[#FAFAFC] dark:bg-[#11131A]">
        <div className="flex items-center gap-2 min-w-0">
          {/* macOS-style terminal dots */}
          <div className="hidden sm:flex items-center gap-1.5 mr-1">
            <span className="w-2.5 h-2.5 rounded-full bg-[#FF5F57]" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#FEBC2E]" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#28C840]" />
          </div>
          <Terminal className="w-4 h-4 text-[#0071E3] shrink-0" />
          <span className="font-chalk-title text-[13.5px] sm:text-[14px] font-bold text-[#1D1D1F] dark:text-[#F5F5F7] truncate">
            DOS Console &amp; I/O Bus Monitor
          </span>
          <span className="hidden sm:inline font-mono text-[10.5px] px-2 py-0.5 rounded-md bg-black/[0.04] dark:bg-white/[0.06] text-[#6E6E73] dark:text-[#A1A1AA] shrink-0">
            INT 21h · emu8086.io
          </span>
        </div>
        <button
          type="button"
          onClick={onClear}
          className="text-[11px] font-medium text-[#6E6E73] hover:text-[#1D1D1F] dark:hover:text-white flex items-center gap-1 px-2.5 py-1 rounded-lg hover:bg-black/[0.05] dark:hover:bg-white/[0.07] transition-colors"
        >
          <Trash2 className="w-3.5 h-3.5" />
          Clear
        </button>
      </div>

      <div className="h-24 overflow-y-auto px-4 py-2.5 bg-[#14171D] font-mono text-[11px] leading-relaxed space-y-1">
        {logs.length === 0 ? (
          <div className="text-white/45 flex items-center gap-1">
            <span>C:\PARK86&gt; Waiting for 8086 INT 21h or I/O bus activity...</span>
            <span className="inline-block w-2 h-3.5 bg-[#34C759] animate-pulse" />
          </div>
        ) : (
          <AnimatePresence initial={false}>
            {logs.map((entry) => (
              <motion.div
                key={entry.id}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.18 }}
                className="flex items-start gap-2.5"
              >
                <span className="text-white/35 shrink-0">[{entry.timestamp}]</span>
                <span
                  className={`px-1.5 py-0.2 rounded text-[10px] font-bold shrink-0 ${
                    entry.kind === 'dos'
                      ? 'bg-[#34C759]/20 text-[#6EE78F]'
                      : entry.kind === 'io'
                      ? 'bg-[#0071E3]/25 text-[#60A5FA]'
                      : 'bg-[#FF9F0A]/20 text-[#FFD07A]'
                  }`}
                >
                  {entry.kind === 'dos' ? 'INT21' : entry.kind === 'io' ? 'I/O' : 'SYS'}
                </span>
                <span className="text-white/90 min-w-0 break-words">{entry.message}</span>
              </motion.div>
            ))}
          </AnimatePresence>
        )}
      </div>
    </div>
  );
};
