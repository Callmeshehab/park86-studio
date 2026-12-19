import React, { useState } from 'react';
import { Lock, Radio } from 'lucide-react';
import { WATCHED_PORTS, getPortDeviceName, PortBusEvent } from '../../engine/cpu8086';

interface Decoder74138Props {
  ports: Record<number, number>;
  lastIoEvent: PortBusEvent | null;
}

function hex2(v: number): string {
  return (v & 0xff).toString(16).toUpperCase().padStart(2, '0');
}

function bin8(v: number): string {
  return (v & 0xff).toString(2).padStart(8, '0');
}

export const Decoder74138: React.FC<Decoder74138Props> = ({ ports, lastIoEvent }) => {
  // Default to Stable Pin mode on Port 82h (Status / Exhaust Fan) so display never jitters at 20Hz
  const [liveFollow, setLiveFollow] = useState<boolean>(false);
  const [pinnedPort, setPinnedPort] = useState<number>(0x82);

  const inspectedPort = liveFollow ? (lastIoEvent?.port ?? pinnedPort) : pinnedPort;
  const bits = bin8(inspectedPort).split('').map(Number); // [A7, A6, A5, A4, A3, A2, A1, A0]
  const selC = bits[2]; // A5
  const selB = bits[3]; // A4
  const selA = bits[4]; // A3
  const selectedY = (selC << 2) | (selB << 1) | selA;

  const handleSelectPort = (port: number) => {
    setPinnedPort(port);
    setLiveFollow(false);
  };

  return (
    <div className="flex flex-col gap-3">
      {/* Header + Stable vs Live Bus Toggle */}
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="font-chalk-display text-[15.5px] text-[#1D1D1F] dark:text-[#F4F1E8]">
            74ALS138 3-to-8 I/O Decoder
          </h3>
          <p className="font-chalk-title text-[13px] text-[#6E6E73] dark:text-[#B4B0A4] -mt-0.5">
            Click any port row below to inspect its A7–A0 lines &amp; active-low output
          </p>
        </div>

        <button
          type="button"
          onClick={() => setLiveFollow((v) => !v)}
          title={
            liveFollow
              ? 'Following raw 20Hz CPU bus polling — click to lock steady'
              : 'Locked steady for clear inspection — click to follow raw 20Hz bus'
          }
          className={`shrink-0 h-8 px-2.5 rounded-full border border-dashed font-chalk-title text-[11.5px] font-bold flex items-center gap-1.5 transition-colors ${
            liveFollow
              ? 'bg-[#FDE08D]/20 border-[#FDE08D]/60 text-[#92400E] dark:text-[#FDE08D]'
              : 'bg-[#7BE3B5]/18 border-[#7BE3B5]/50 text-[#146C2E] dark:text-[#7BE3B5]'
          }`}
        >
          {liveFollow ? <Radio className="w-3 h-3 animate-pulse" /> : <Lock className="w-3 h-3" />}
          <span>{liveFollow ? 'Live 20Hz' : 'Stable Lock'}</span>
        </button>
      </div>

      {/* Hand-Drawn Chalk 74ALS138 Complete 3-to-8 Decoder Diagram */}
      <div className="chalkboard-surface rounded-2xl p-2.5 overflow-hidden select-none">
        <svg
          viewBox="0 0 540 318"
          className="w-full h-auto block"
          role="img"
          aria-label={`Hand-drawn chalk 74ALS138 decoder diagram for Port ${hex2(inspectedPort)}h`}
        >
          <defs>
            <filter
              id="dec-chalk"
              filterUnits="userSpaceOnUse"
              x="-20"
              y="-20"
              width="580"
              height="360"
            >
              <feTurbulence type="fractalNoise" baseFrequency="0.09" numOctaves="2" seed="13" result="n" />
              <feDisplacementMap in="SourceGraphic" in2="n" scale="1.6" xChannelSelector="R" yChannelSelector="G" />
            </filter>
          </defs>

          {/* Top Chalk Header: Active Port Name */}
          <text
            x="14"
            y="22"
            fontFamily="'Architects Daughter', 'Caveat', cursive"
            fontSize="13.5"
            fontWeight="700"
            fill="#F6F3EB"
          >
            Port {hex2(inspectedPort)}h ({inspectedPort}) — {getPortDeviceName(inspectedPort).replace(/\s*\([^)]+\)/, '')}
          </text>
          <text
            x="526"
            y="22"
            textAnchor="end"
            fontFamily="'Architects Daughter', 'Caveat', cursive"
            fontSize="13"
            fontWeight="700"
            fill="#7BE3B5"
          >
            Y{selectedY}&apos; = 0 (ACTIVE!)
          </text>

          {/* ==============================================================
              TOP STRIP: A7–A0 Address Bus Bits Drawn in Chalk with Brackets
             ============================================================== */}
          <g transform="translate(14, 34)">
            {bits.map((bit, idx) => {
              const lineNum = 7 - idx;
              const isSelect = lineNum === 5 || lineNum === 4 || lineNum === 3;
              const isEnable = lineNum === 7 || lineNum === 6;
              const bx = idx * 64;
              const strokeCol = isSelect ? '#7CC4FA' : isEnable ? '#FDE08D' : '#F6F3EB';
              return (
                <g key={lineNum} transform={`translate(${bx}, 0)`}>
                  <rect
                    x="0"
                    y="0"
                    width="56"
                    height="38"
                    rx="8"
                    fill={
                      isSelect
                        ? 'rgba(124,196,250,0.14)'
                        : isEnable
                        ? 'rgba(253,224,141,0.1)'
                        : 'rgba(255,255,255,0.03)'
                    }
                    stroke={strokeCol}
                    strokeWidth={isSelect ? '1.8' : '1.3'}
                    strokeOpacity={isSelect ? '0.85' : '0.45'}
                    strokeDasharray="4 3"
                    filter="url(#dec-chalk)"
                  />
                  <text
                    x="28"
                    y="14"
                    textAnchor="middle"
                    fontFamily="'Architects Daughter', 'Caveat', cursive"
                    fontSize="10.5"
                    fill={strokeCol}
                    fillOpacity="0.9"
                  >
                    A{lineNum}
                    {lineNum === 5 ? '(C)' : lineNum === 4 ? '(B)' : lineNum === 3 ? '(A)' : ''}
                  </text>
                  <text
                    x="28"
                    y="31"
                    textAnchor="middle"
                    fontFamily="'Architects Daughter', 'Caveat', cursive"
                    fontSize="16"
                    fontWeight="700"
                    fill="#F6F3EB"
                  >
                    {bit}
                  </text>
                </g>
              );
            })}

            {/* Hand-drawn chalk brackets explaining bit groups */}
            <g filter="url(#dec-chalk)" fill="none" strokeLinecap="round">
              {/* A7-A6 Enable group */}
              <path d="M 6 43 Q 6 49, 60 49 Q 114 49, 114 43" stroke="#FDE08D" strokeWidth="1.5" opacity="0.75" />
              <text x="60" y="61" textAnchor="middle" fontFamily="'Caveat', cursive" fontSize="12.5" fill="#FDE08D">
                enable (high)
              </text>

              {/* A5-A3 Select CBA group */}
              <path d="M 134 43 Q 134 49, 220 49 Q 306 49, 306 43" stroke="#7CC4FA" strokeWidth="1.7" opacity="0.88" />
              <text x="220" y="61" textAnchor="middle" fontFamily="'Caveat', cursive" fontSize="13" fontWeight="700" fill="#7CC4FA">
                select inputs (C, B, A)
              </text>

              {/* A2-A0 Offset group */}
              <path d="M 326 43 Q 326 49, 412 49 Q 498 49, 498 43" stroke="#F6F3EB" strokeWidth="1.4" opacity="0.45" />
              <text x="412" y="61" textAnchor="middle" fontFamily="'Caveat', cursive" fontSize="12.5" fill="#F6F3EB" fillOpacity="0.6">
                local bits
              </text>
            </g>
          </g>

          {/* ==============================================================
              MAIN SCHEMATIC: LEFT PINS + CENTER 74ALS138 IC + RIGHT OUTPUTS
             ============================================================== */}
          {/* Left Select Inputs (A, B, C) with Chalk Annotations */}
          {[
            { pin: 'A', src: 'A3', val: selA, note: 'bit 0 · select', y: 128 },
            { pin: 'B', src: 'A4', val: selB, note: 'bit 1 · select', y: 158 },
            { pin: 'C', src: 'A5', val: selC, note: 'bit 2 · select', y: 188 },
          ].map((item) => (
            <g key={item.pin}>
              <text
                x="14"
                y={item.y - 2}
                fontFamily="'Architects Daughter', 'Caveat', cursive"
                fontSize="12.5"
                fontWeight="700"
                fill="#7CC4FA"
              >
                {item.pin} ← {item.src} = {item.val}
              </text>
              <text
                x="14"
                y={item.y + 11}
                fontFamily="'Caveat', cursive"
                fontSize="11.5"
                fill="#F6F3EB"
                fillOpacity="0.58"
              >
                {item.note}
              </text>
              {/* Hand-drawn chalk wire into IC */}
              <path
                d={`M 118 ${item.y} L 188 ${item.y}`}
                stroke="#7CC4FA"
                strokeWidth={item.val ? '2.4' : '1.6'}
                strokeOpacity={item.val ? '0.95' : '0.45'}
                strokeLinecap="round"
                filter="url(#dec-chalk)"
              />
              <text
                x="196"
                y={item.y + 4}
                fontFamily="'Architects Daughter', cursive"
                fontSize="11.5"
                fontWeight="700"
                fill="#7CC4FA"
              >
                {item.pin}
              </text>
            </g>
          ))}

          {/* Left Enable Inputs (G1, G2A', G2B') with Inversion Bubbles & Chalk Notes */}
          {[
            { pin: 'G1', val: '1', note: 'active HIGH (+5V)', inverted: false, y: 226 },
            { pin: "G2A'", val: '0', note: "active LOW (IOR'/W')", inverted: true, y: 256 },
            { pin: "G2B'", val: '0', note: 'active LOW (A7,A6)', inverted: true, y: 286 },
          ].map((en) => (
            <g key={en.pin}>
              <text
                x="14"
                y={en.y - 2}
                fontFamily="'Architects Daughter', 'Caveat', cursive"
                fontSize="12"
                fontWeight="700"
                fill="#FDE08D"
              >
                {en.pin} = {en.val}
              </text>
              <text
                x="14"
                y={en.y + 11}
                fontFamily="'Caveat', cursive"
                fontSize="11.5"
                fill="#F6F3EB"
                fillOpacity="0.58"
              >
                {en.note}
              </text>
              <path
                d={`M 118 ${en.y} L ${en.inverted ? 181 : 188} ${en.y}`}
                stroke="#FDE08D"
                strokeWidth="1.9"
                strokeOpacity="0.82"
                strokeLinecap="round"
                filter="url(#dec-chalk)"
              />
              {en.inverted && (
                <circle
                  cx="185"
                  cy={en.y}
                  r="3.8"
                  fill="#171B23"
                  stroke="#FDE08D"
                  strokeWidth="1.8"
                  filter="url(#dec-chalk)"
                />
              )}
              <text
                x="196"
                y={en.y + 4}
                fontFamily="'Architects Daughter', cursive"
                fontSize="10.5"
                fontWeight="700"
                fill="#FDE08D"
              >
                {en.pin}
              </text>
            </g>
          ))}

          {/* Center Hand-Drawn Chalk 74ALS138 IC Chip Package (generous inner padding) */}
          <g filter="url(#dec-chalk)">
            <rect
              x="186"
              y="108"
              width="172"
              height="194"
              rx="12"
              fill="#151922"
              stroke="#F6F3EB"
              strokeWidth="2.8"
              strokeOpacity="0.86"
            />
            {/* Semicircular DIP Orientation Notch on top edge */}
            <path
              d="M 258 108 A 14 14 0 0 0 286 108"
              fill="#1B1F28"
              stroke="#F6F3EB"
              strokeWidth="2.4"
              strokeOpacity="0.7"
            />
            {/* Decorative chalk underline under IC title */}
            <path
              d="M 226 188 C 254 184, 282 184, 310 188"
              stroke="#7CC4FA"
              strokeWidth="2"
              strokeLinecap="round"
              opacity="0.75"
            />
          </g>

          <text
            x="268"
            y="152"
            textAnchor="middle"
            fontFamily="'Patrick Hand', cursive"
            fontSize="13.5"
            fill="#F4F1E8"
            fillOpacity="0.72"
          >
            3-to-8 Decoder
          </text>
          <text
            x="268"
            y="180"
            textAnchor="middle"
            fontFamily="'Chalkduster', 'Fredericka the Great', 'Patrick Hand', cursive"
            fontSize="18.5"
            fill="#F4F1E8"
          >
            74ALS138
          </text>

          {/* Live Binary Equation Inside the Chalk Chip */}
          <rect
            x="217"
            y="202"
            width="102"
            height="28"
            rx="8"
            fill="rgba(124,196,250,0.14)"
            stroke="#7CC4FA"
            strokeWidth="1.2"
            strokeDasharray="4 3"
          />
          <text
            x="268"
            y="221"
            textAnchor="middle"
            fontFamily="'Kalam', 'Patrick Hand', cursive"
            fontSize="12.5"
            fontWeight="700"
            fill="#7CC4FA"
          >
            CBA = {selC}
            {selB}
            {selA}₂ ({selectedY})
          </text>

          <text
            x="268"
            y="256"
            textAnchor="middle"
            fontFamily="'Patrick Hand', cursive"
            fontSize="13"
            fill="#F4F1E8"
            fillOpacity="0.72"
          >
            all enables OK ✓
          </text>
          <text
            x="268"
            y="280"
            textAnchor="middle"
            fontFamily="'Kalam', 'Patrick Hand', cursive"
            fontSize="13"
            fontWeight="700"
            fill="#7BE3B5"
          >
            out → Y{selectedY}&apos; = 0
          </text>

          {/* Right Active-Low Outputs Y0' – Y7' with Chalk Bubbles & Active Callout */}
          {[0, 1, 2, 3, 4, 5, 6, 7].map((y) => {
            const py = 120 + y * 24;
            const active = y === selectedY;
            return (
              <g key={y}>
                {/* Internal label on right edge of IC */}
                <text
                  x="352"
                  y={py + 4}
                  textAnchor="end"
                  fontFamily="'Kalam', 'Patrick Hand', cursive"
                  fontSize="10"
                  fontWeight="700"
                  fill={active ? '#7BE3B5' : '#A1A1AA'}
                >
                  Y{y}&apos;
                </text>

                {/* Active-Low Chalk Inversion Bubble */}
                <circle
                  cx="362"
                  cy={py}
                  r="3.8"
                  fill="#171B23"
                  stroke={active ? '#7BE3B5' : '#64748B'}
                  strokeWidth="1.8"
                  filter="url(#dec-chalk)"
                />

                {/* Chalk Wire Extending Out */}
                <path
                  d={`M 366 ${py} L 424 ${py}`}
                  stroke={active ? '#7BE3B5' : '#64748B'}
                  strokeWidth={active ? '2.6' : '1.4'}
                  strokeOpacity={active ? '0.96' : '0.45'}
                  strokeLinecap="round"
                  filter="url(#dec-chalk)"
                />

                {/* Output Logic Value & Active Chalk Note */}
                {active ? (
                  <g>
                    <rect
                      x="428"
                      y={py - 10}
                      width="98"
                      height="20"
                      rx="6"
                      fill="rgba(123,227,181,0.18)"
                      stroke="#7BE3B5"
                      strokeWidth="1.5"
                      strokeDasharray="4 3"
                      filter="url(#dec-chalk)"
                    />
                    <text
                      x="477"
                      y={py + 4}
                      textAnchor="middle"
                      fontFamily="'Architects Daughter', cursive"
                      fontSize="11.5"
                      fontWeight="700"
                      fill="#7BE3B5"
                    >
                      0 · ACTIVE ✦
                    </text>
                  </g>
                ) : (
                  <text
                    x="434"
                    y={py + 4}
                    fontFamily="'Architects Daughter', cursive"
                    fontSize="11.5"
                    fill="#F6F3EB"
                    fillOpacity="0.4"
                  >
                    1 (off)
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>

      {/* Clickable emu8086.io Port Monitor Table */}
      <div className="rounded-xl border border-dashed border-[#1B1F27]/15 dark:border-[#F6F3EB]/16 overflow-x-auto">
        <table className="w-full text-left font-mono text-[11px]">
          <thead className="bg-[#F5F3EC] dark:bg-[#13161E] text-[#6E6E73] dark:text-[#A1A1AA] border-b border-dashed border-[#1B1F27]/12 dark:border-[#F6F3EB]/12">
            <tr>
              <th className="py-1.5 px-2.5 font-chalk-title text-[11.5px]">Port</th>
              <th className="py-1.5 px-2 font-chalk-title text-[11.5px]">Device</th>
              <th className="py-1.5 px-2 font-chalk-title text-[11.5px] text-right">Hex</th>
              <th className="py-1.5 px-2.5 font-chalk-title text-[11.5px] text-right">Binary</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-dashed divide-black/[0.06] dark:divide-white/[0.06]">
            {WATCHED_PORTS.map((port) => {
              const val = ports[port] ?? 0;
              const isSelected = port === inspectedPort;
              return (
                <tr
                  key={port}
                  onClick={() => handleSelectPort(port)}
                  className={`cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-[#7CC4FA]/16 text-[#0071E3] dark:text-[#7CC4FA] font-bold'
                      : 'hover:bg-black/[0.03] dark:hover:bg-white/[0.04]'
                  }`}
                >
                  <td className="py-1.5 px-2.5 whitespace-nowrap">
                    {hex2(port)}h <span className="opacity-60">({port})</span>
                  </td>
                  <td className="py-1.5 px-2 font-sans text-[11px] truncate max-w-[130px]">
                    {getPortDeviceName(port).replace(/\s*\([^)]+\)/, '')}
                  </td>
                  <td className="py-1.5 px-2 text-right">{hex2(val)}h</td>
                  <td className="py-1.5 px-2.5 text-right">{bin8(val)}b</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
