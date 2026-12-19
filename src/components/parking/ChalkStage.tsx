import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence, useSpring } from 'framer-motion';
import { Pip86Agent } from './Pip86Agent';

export interface BayTransition {
  index: number;
  type: 'enter' | 'exit';
  seq: number;
}

interface ChalkStageProps {
  bays: boolean[];
  gateOpen: boolean;
  stepperPhase: number;
  trafficByte: number;
  fanOn: boolean;
  temperature: number;
  clockHz: number;
  fullFlag: boolean;
  emergencyFlag: boolean;
  transition: BayTransition | null;
  onBayTap: (index: number) => void;
}

// Bay center coordinates inside the 860x440 chalkboard stage
const BAY_LAYOUT = [
  { id: 'P01', x: 224, y: 24, cx: 292, cy: 92, row: 'top' as const },
  { id: 'P02', x: 378, y: 24, cx: 446, cy: 92, row: 'top' as const },
  { id: 'P03', x: 532, y: 24, cx: 600, cy: 92, row: 'top' as const },
  { id: 'P04', x: 686, y: 24, cx: 754, cy: 92, row: 'top' as const },
  { id: 'P05', x: 224, y: 288, cx: 292, cy: 356, row: 'bottom' as const },
  { id: 'P06', x: 378, y: 288, cx: 446, cy: 356, row: 'bottom' as const },
  { id: 'P07', x: 532, y: 288, cx: 600, cy: 356, row: 'bottom' as const },
  { id: 'P08', x: 686, y: 288, cx: 754, cy: 356, row: 'bottom' as const },
];

// Curated French Pastel Chalk Colors harmonized with logo.svg
const CHALK_CAR_COLORS = [
  { accent: '#7CC4FA', wheel: '#FF8B7B', wash: 'rgba(124,196,250,0.22)' }, // Sky
  { accent: '#7BE3B5', wheel: '#FDE08D', wash: 'rgba(123,227,181,0.22)' }, // Mint
  { accent: '#FF8B7B', wheel: '#7CC4FA', wash: 'rgba(255,139,123,0.22)' }, // Coral
  { accent: '#FDE08D', wheel: '#7BE3B5', wash: 'rgba(253,224,141,0.22)' }, // Butter
  { accent: '#C4B5FD', wheel: '#7CC4FA', wash: 'rgba(196,181,253,0.22)' }, // Lavender
  { accent: '#FDBA74', wheel: '#7BE3B5', wash: 'rgba(253,186,116,0.22)' }, // Peach
  { accent: '#67E8F9', wheel: '#FF8B7B', wash: 'rgba(103,232,249,0.22)' }, // Ice
  { accent: '#F9A8D4', wheel: '#FDE08D', wash: 'rgba(249,168,212,0.22)' }, // Rose
];

// ============================================================================
// Hand-Drawn Pastel Chalk Coupe (Matches logo.svg) with Fast Sketch Draw
// Centered at (0, 0), approx 104x56
// ============================================================================
interface ChalkCarProps {
  accent: string;
  wheelColor: string;
  wash: string;
  animateDraw?: boolean;
  drawDuration?: number;
  facingLeft?: boolean;
}

const ChalkCar: React.FC<ChalkCarProps> = ({
  accent,
  wheelColor,
  wash,
  animateDraw = false,
  drawDuration = 1.35,
  facingLeft = false,
}) => {
  const drawInitial = animateDraw ? { strokeDashoffset: 1, opacity: 0.45 } : { strokeDashoffset: 0, opacity: 1 };
  const drawAnimate = { strokeDashoffset: 0, opacity: 1 };
  const T = drawDuration;

  return (
    <g transform={facingLeft ? 'scale(-1, 1)' : undefined} filter="url(#car-chalk)">
      {/* 4. Soft chalk smudge fill fades in smoothly as the car arrives at its spot */}
      <motion.path
        d="M -38 8 C -28 -10, 4 -15, 30 -4 C 42 1, 46 8, 42 12 C 26 15, -24 14, -38 8 Z"
        fill={wash}
        initial={animateDraw ? { opacity: 0 } : { opacity: 1 }}
        animate={{ opacity: 1 }}
        transition={{ duration: animateDraw ? T * 0.35 : 0, delay: animateDraw ? T * 0.62 : 0 }}
      />

      {/* 1. Primary Creamy White Chalk Silhouette — draws progressively along the first 60% of the drive */}
      <motion.path
        d="M -44 12 C -46 6, -42 -2, -33 -6 C -22 -11, -11 -22, 6 -22 C 21 -22, 31 -14, 38 -8 C 47 -6, 54 -1, 54 6 C 54 12, 49 15, 41 14"
        pathLength={1}
        strokeDasharray="1"
        stroke="#F6F3EB"
        strokeWidth="4.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
        initial={drawInitial}
        animate={drawAnimate}
        transition={{ duration: animateDraw ? T * 0.62 : 0, ease: 'easeInOut' }}
      />

      {/* 2. Cabin Window Chalk Loop — sketches itself while cruising down the lane */}
      <motion.path
        d="M -21 -5 C -12 -15, 0 -17, 13 -15 C 21 -14, 26 -10, 30 -6 C 14 -4, -8 -4, -21 -5"
        pathLength={1}
        strokeDasharray="1"
        stroke={accent}
        strokeWidth="3.1"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
        initial={drawInitial}
        animate={drawAnimate}
        transition={{ duration: animateDraw ? T * 0.48 : 0, delay: animateDraw ? T * 0.24 : 0, ease: 'easeInOut' }}
      />

      {/* Quick Hand-Sketched Window Reflection Hatch */}
      <motion.path
        d="M 2 -13 L -2 -7 M 8 -13 L 4 -7"
        pathLength={1}
        strokeDasharray="1"
        stroke={accent}
        strokeWidth="1.6"
        strokeLinecap="round"
        opacity="0.7"
        initial={drawInitial}
        animate={drawAnimate}
        transition={{ duration: animateDraw ? T * 0.24 : 0, delay: animateDraw ? T * 0.54 : 0 }}
      />

      {/* 3. Chassis Sill Between Wheels */}
      <motion.path
        d="M -14 14 L 18 14"
        pathLength={1}
        strokeDasharray="1"
        stroke="#F6F3EB"
        strokeWidth="3.8"
        strokeLinecap="round"
        initial={drawInitial}
        animate={drawAnimate}
        transition={{ duration: animateDraw ? T * 0.3 : 0, delay: animateDraw ? T * 0.44 : 0 }}
      />

      {/* Rear Loose Hand-Drawn Wheel */}
      <motion.path
        d="M -25 4 C -19 4, -15 8, -16 14 C -16 19, -20 23, -26 22 C -32 22, -35 18, -35 12 C -34 7, -30 4, -24 4"
        pathLength={1}
        strokeDasharray="1"
        stroke="#F6F3EB"
        strokeWidth="3.8"
        strokeLinecap="round"
        fill="#191D25"
        initial={drawInitial}
        animate={drawAnimate}
        transition={{ duration: animateDraw ? T * 0.36 : 0, delay: animateDraw ? T * 0.5 : 0, ease: 'easeOut' }}
      />
      <motion.circle
        cx="-25"
        cy="13"
        r="3.4"
        fill={accent}
        initial={animateDraw ? { scale: 0, opacity: 0 } : { scale: 1, opacity: 1 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.18, delay: animateDraw ? T * 0.78 : 0 }}
      />

      {/* Front Loose Hand-Drawn Wheel */}
      <motion.path
        d="M 30 4 C 36 4, 40 8, 39 14 C 39 19, 35 23, 29 22 C 23 22, 20 18, 20 12 C 21 7, 25 4, 31 4"
        pathLength={1}
        strokeDasharray="1"
        stroke="#F6F3EB"
        strokeWidth="3.8"
        strokeLinecap="round"
        fill="#191D25"
        initial={drawInitial}
        animate={drawAnimate}
        transition={{ duration: animateDraw ? T * 0.36 : 0, delay: animateDraw ? T * 0.58 : 0, ease: 'easeOut' }}
      />
      <motion.circle
        cx="30"
        cy="13"
        r="3.4"
        fill={wheelColor}
        initial={animateDraw ? { scale: 0, opacity: 0 } : { scale: 1, opacity: 1 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.18, delay: animateDraw ? T * 0.84 : 0 }}
      />

      {/* Warm Butter-Yellow Headlight Dab — finishes right as the car parks */}
      <motion.circle
        cx="48"
        cy="5"
        r="2.6"
        fill="#FDE08D"
        initial={animateDraw ? { scale: 0, opacity: 0 } : { scale: 1, opacity: 1 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.18, delay: animateDraw ? T * 0.88 : 0 }}
      />

      {/* Pastel Chalk Ground Shadow Underline — final finishing stroke right at stop (100%) */}
      <motion.path
        d="M -40 27 C -10 24.5, 20 24.5, 48 27"
        pathLength={1}
        strokeDasharray="1"
        stroke={accent}
        strokeWidth="2.8"
        strokeLinecap="round"
        opacity="0.72"
        initial={drawInitial}
        animate={drawAnimate}
        transition={{ duration: animateDraw ? T * 0.32 : 0, delay: animateDraw ? T * 0.68 : 0, ease: 'easeOut' }}
      />
    </g>
  );
};

function getBayTravelSec(index: number): number {
  const col = index % 4; // 0..3 from closest bay (P01/P05) to farthest bay (P04/P08)
  return 1.15 + col * 0.16; // 1.15s, 1.31s, 1.47s, 1.63s
}

export const ChalkStage: React.FC<ChalkStageProps> = ({
  bays,
  gateOpen,
  stepperPhase,
  trafficByte,
  fanOn,
  temperature,
  clockHz,
  fullFlag,
  emergencyFlag,
  transition,
  onBayTap,
}) => {
  const [activeTransit, setActiveTransit] = useState<BayTransition | null>(null);
  const [transitGateOpen, setTransitGateOpen] = useState<boolean>(false);
  const [hoveredBay, setHoveredBay] = useState<number | null>(null);
  const suppressTrailingGateUntilRef = useRef<number>(0);

  useEffect(() => {
    if (!transition) return;
    const travelMs = Math.round(getBayTravelSec(transition.index) * 1000);
    setActiveTransit(transition);
    // Ignore any trailing Port 07h pulses from this same ACTUATE_GATE call so the gate NEVER double-opens
    suppressTrailingGateUntilRef.current = Date.now() + travelMs + 900;

    const timers: number[] = [];

    if (transition.type === 'enter') {
      // Open gate immediately as car approaches, close IMMEDIATELY once car clears x=151!
      setTransitGateOpen(true);
      const clearMs = Math.round(travelMs * 0.36);
      timers.push(
        window.setTimeout(() => {
          setTransitGateOpen(false);
        }, clearMs),
      );
    } else {
      // On exit, open right before car reaches gate and shut immediately as it exits!
      const openMs = Math.round(travelMs * 0.42);
      const closeMs = Math.round(travelMs * 0.88);
      timers.push(
        window.setTimeout(() => setTransitGateOpen(true), openMs),
        window.setTimeout(() => setTransitGateOpen(false), closeMs),
      );
    }

    timers.push(
      window.setTimeout(() => {
        setActiveTransit((curr) => (curr && curr.seq === transition.seq ? null : curr));
      }, travelMs + 60),
    );

    return () => {
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, [transition]);

  const redOn = (trafficByte & 0x01) !== 0;
  const yellowOn = (trafficByte & 0x02) !== 0;
  const greenOn = (trafficByte & 0x04) !== 0;

  // Live-bound bay indices for sparse, truthful technical annotations
  const firstOccupiedIdx = bays.findIndex(Boolean);
  const firstAvailableIdx = bays.findIndex((b) => !b);
  const signalStateNote = redOn
    ? 'red · full'
    : yellowOn
    ? 'yellow · alert'
    : greenOn
    ? 'green · open'
    : 'standby';

  const coils = [
    { name: 'A', mask: 0x01 },
    { name: 'B', mask: 0x02 },
    { name: 'C', mask: 0x04 },
    { name: 'D', mask: 0x08 },
  ];

  // During a car transit (and shortly after while trailing ACTUATE_GATE pulses settle),
  // ONLY transitGateOpen controls the arm — eliminating any second phantom open!
  // Standalone Emergency / stepper_test triggers open cleanly outside car transits.
  const allowStandaloneGate =
    activeTransit === null && Date.now() > suppressTrailingGateUntilRef.current;
  const visualGateOpen = activeTransit !== null ? transitGateOpen : allowStandaloneGate && gateOpen;

  // Native SVG attribute `transform="rotate(deg 151 286)"` driven at 60fps via Framer spring —
  // 100% welded to the blue pivot bolt (151, 286) with zero CSS transform-origin interference!
  const gateArmRef = useRef<SVGGElement>(null);
  const gateAngleSpring = useSpring(0, { stiffness: 260, damping: 24, mass: 0.9 });

  useEffect(() => {
    const unsubscribe = gateAngleSpring.on('change', (deg) => {
      if (gateArmRef.current) {
        gateArmRef.current.setAttribute('transform', `rotate(${deg.toFixed(2)} 151 286)`);
      }
    });
    return () => unsubscribe();
  }, [gateAngleSpring]);

  useEffect(() => {
    gateAngleSpring.set(visualGateOpen ? -84 : 0);
  }, [visualGateOpen, gateAngleSpring]);

  return (
    <div className="chalkboard-surface rounded-2xl p-2.5 sm:p-3.5 overflow-hidden select-none">
      <svg
        viewBox="0 0 860 440"
        className="w-full h-auto block"
        role="img"
        aria-label="Interactive Chalkboard Smart Parking Stage"
      >
        <defs>
          {/* Local Chalk Filter for Cars (wide local bounds -75..+75 so cars NEVER clip!) */}
          <filter
            id="car-chalk"
            filterUnits="userSpaceOnUse"
            x="-75"
            y="-45"
            width="150"
            height="95"
          >
            <feTurbulence type="fractalNoise" baseFrequency="0.09" numOctaves="2" seed="11" result="noise" />
            <feDisplacementMap in="SourceGraphic" in2="noise" scale="1.9" xChannelSelector="R" yChannelSelector="G" />
          </filter>

          {/* Local Chalk Filter for Rotating Barrier Gate Arm (centered at pivot 0,0) */}
          <filter
            id="gate-chalk"
            filterUnits="userSpaceOnUse"
            x="-28"
            y="-145"
            width="56"
            height="165"
          >
            <feTurbulence type="fractalNoise" baseFrequency="0.09" numOctaves="2" seed="19" result="noise" />
            <feDisplacementMap in="SourceGraphic" in2="noise" scale="1.8" xChannelSelector="R" yChannelSelector="G" />
          </filter>

          {/* Authentic Dry Pastel Chalk Texture Filter for root-coordinate stage elements */}
          <filter
            id="stage-chalk"
            filterUnits="userSpaceOnUse"
            x="-20"
            y="-20"
            width="900"
            height="480"
          >
            <feTurbulence type="fractalNoise" baseFrequency="0.09" numOctaves="2" seed="7" result="noise" />
            <feDisplacementMap in="SourceGraphic" in2="noise" scale="2.1" xChannelSelector="R" yChannelSelector="G" />
          </filter>

          {/* Soft Chalk Dust Overlay Pattern */}
          <pattern id="chalk-specks" width="48" height="48" patternUnits="userSpaceOnUse">
            <circle cx="8" cy="14" r="0.6" fill="#FFFFFF" fillOpacity="0.06" />
            <circle cx="31" cy="7" r="0.5" fill="#FFFFFF" fillOpacity="0.05" />
            <circle cx="22" cy="36" r="0.7" fill="#FFFFFF" fillOpacity="0.045" />
            <circle cx="42" cy="29" r="0.5" fill="#FFFFFF" fillOpacity="0.055" />
          </pattern>
        </defs>

        {/* Subtle Chalk Dust Texture across Slate Board */}
        <rect width="860" height="440" rx="14" fill="url(#chalk-specks)" />

        {/* Architectural Chalkboard Corner Registration Marks & Delicate Margin Doodles */}
        <g filter="url(#stage-chalk)" opacity="0.34" stroke="#F6F3EB" strokeWidth="1.8" strokeLinecap="round" fill="none">
          {/* Top-left & Top-right corner ticks */}
          <path d="M 14 28 L 14 14 L 28 14" />
          <path d="M 832 14 L 846 14 L 846 28" />
          {/* Bottom-left & Bottom-right corner ticks */}
          <path d="M 14 412 L 14 426 L 28 426" />
          <path d="M 832 426 L 846 426 L 846 412" />
        </g>

        {/* Subtle Artistic Chalk Sparkles & Tiny Doodle Marks in Quiet Margins */}
        <g filter="url(#stage-chalk)" fill="none" strokeLinecap="round">
          {/* Top-right delicate butter-yellow chalk star */}
          <path
            d="M 836 38 L 836 48 M 831 43 L 841 43 M 833 40 L 839 46 M 839 40 L 833 46"
            stroke="#FDE08D"
            strokeWidth="1.7"
            opacity="0.65"
          />
          {/* Bottom-left tiny coral chalk star */}
          <path
            d="M 32 394 L 32 404 M 27 399 L 37 399"
            stroke="#FF8B7B"
            strokeWidth="1.8"
            opacity="0.55"
          />
          {/* Tiny playful chalk squiggle accent near bottom-left */}
          <path
            d="M 22 414 Q 30 409, 38 414 T 54 414"
            stroke="#7BE3B5"
            strokeWidth="1.8"
            opacity="0.45"
          />
          {/* Tiny chalk dotted arch in far right aisle end */}
          <path
            d="M 834 198 C 844 210, 844 232, 834 244"
            stroke="#7CC4FA"
            strokeWidth="1.8"
            strokeDasharray="3 5"
            opacity="0.48"
          />
        </g>

        {/* ================================================================
            1. ARCHITECTURAL CHALK ROADWAY & CENTRAL DRIVING AISLE
           ================================================================ */}
        <g filter="url(#stage-chalk)">
          {/* Upper & Lower Aisle Boundary Chalk Lines */}
          <path
            d="M 16 168 L 832 168"
            stroke="#F6F3EB"
            strokeWidth="2.2"
            strokeOpacity="0.22"
            strokeDasharray="10 8"
            strokeLinecap="round"
          />
          <path
            d="M 16 274 L 832 274"
            stroke="#F6F3EB"
            strokeWidth="2.2"
            strokeOpacity="0.22"
            strokeDasharray="10 8"
            strokeLinecap="round"
          />

          {/* Central Driving Lane Soft Mint Chalk Centerline */}
          <path
            d="M 22 221 L 818 221"
            stroke={fullFlag ? '#FF8B7B' : '#7BE3B5'}
            strokeWidth="2.4"
            strokeOpacity="0.32"
            strokeDasharray="16 14"
            strokeLinecap="round"
          />

          {/* Subtle Hand-Drawn Direction Chevron on Entry Lane */}
          <path
            d="M 88 214 L 97 221 L 88 228"
            stroke="#7CC4FA"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeOpacity="0.55"
            fill="none"
          />
          <path
            d="M 103 214 L 112 221 L 103 228"
            stroke="#7BE3B5"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeOpacity="0.55"
            fill="none"
          />
        </g>

        {/* Hand-Lettered Chalk Label & Playful Curved Arrow for Entry Lane */}
        <g filter="url(#stage-chalk)">
          <text
            x="30"
            y="204"
            fontFamily="'Patrick Hand', cursive"
            fontSize="13"
            fontWeight="600"
            fill="#FDE08D"
            fillOpacity="0.82"
          >
            entry direction
          </text>
          <text
            x="40"
            y="258"
            fontFamily="'Kalam', 'Patrick Hand', cursive"
            fontSize="11.5"
            fill="#F4F1E8"
            fillOpacity="0.56"
          >
            detection zone
          </text>
          {/* Playful curved chalk arrow pointing toward the barrier */}
          <path
            d="M 36 236 C 56 244, 82 243, 108 232"
            stroke="#7CC4FA"
            strokeWidth="1.8"
            strokeLinecap="round"
            fill="none"
            opacity="0.55"
          />
          <path
            d="M 101 229 L 110 231.5 L 103 238"
            stroke="#7CC4FA"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
            opacity="0.55"
          />
        </g>

        {/* Minimal Engineering Dimension Indicators on Bay P01 (2.5m x 5.0m Notebook Drafting Ticks) */}
        <g filter="url(#stage-chalk)" opacity="0.46">
          {/* Width dimension above P01 */}
          <path d="M 230 14 L 354 14 M 230 10 L 230 18 M 354 10 L 354 18" stroke="#F4F1E8" strokeWidth="1.1" strokeLinecap="round" />
          <text
            x="292"
            y="12"
            textAnchor="middle"
            fontFamily="'Kalam', cursive"
            fontSize="10"
            fill="#F4F1E8"
          >
            2.5m
          </text>
          {/* Depth dimension along left of P01 */}
          <path d="M 213 30 L 213 146 M 209 30 L 217 30 M 209 146 L 217 146" stroke="#F4F1E8" strokeWidth="1.1" strokeLinecap="round" />
          <text
            x="208"
            y="92"
            textAnchor="middle"
            fontFamily="'Kalam', cursive"
            fontSize="9.5"
            fill="#F4F1E8"
            transform="rotate(-90 208 92)"
          >
            5.0m
          </text>
        </g>

        {/* Live-Bound Technical Annotation: First Occupied Bay ("vehicle detected") */}
        <AnimatePresence>
          {firstOccupiedIdx !== -1 && !activeTransit && (() => {
            const b = BAY_LAYOUT[firstOccupiedIdx];
            const isTop = b.row === 'top';
            const textY = isTop ? 196 : 254;
            const arrowD = isTop
              ? `M ${b.cx - 8} ${textY - 10} C ${b.cx - 14} 174, ${b.cx - 6} 162, ${b.cx} 150`
              : `M ${b.cx - 8} ${textY + 6} C ${b.cx - 14} 272, ${b.cx - 6} 280, ${b.cx} 290`;
            return (
              <motion.g
                key={`ann-occ-${firstOccupiedIdx}`}
                initial={{ opacity: 0 }}
                animate={{ opacity: 0.85 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.28 }}
                filter="url(#stage-chalk)"
                style={{ pointerEvents: 'none' }}
              >
                <path d={arrowD} stroke="#FF8B7B" strokeWidth="1.5" strokeLinecap="round" fill="none" />
                <text
                  x={b.cx}
                  y={textY}
                  textAnchor="middle"
                  fontFamily="'Patrick Hand', cursive"
                  fontSize="13.5"
                  fill="#FF8B7B"
                >
                  vehicle detected ({b.id})
                </text>
              </motion.g>
            );
          })()}
        </AnimatePresence>

        {/* Live-Bound Technical Annotation: First Available Bay ("available space") when partially occupied */}
        <AnimatePresence>
          {firstAvailableIdx !== -1 && firstOccupiedIdx !== -1 && !activeTransit && (() => {
            const b = BAY_LAYOUT[firstAvailableIdx];
            // Avoid overlapping text if same column as occupied callout
            if (b.cx === BAY_LAYOUT[firstOccupiedIdx].cx) return null;
            const isTop = b.row === 'top';
            const textY = isTop ? 196 : 254;
            const arrowD = isTop
              ? `M ${b.cx} ${textY - 10} C ${b.cx + 8} 174, ${b.cx + 4} 162, ${b.cx} 150`
              : `M ${b.cx} ${textY + 6} C ${b.cx + 8} 272, ${b.cx + 4} 280, ${b.cx} 290`;
            return (
              <motion.g
                key={`ann-free-${firstAvailableIdx}`}
                initial={{ opacity: 0 }}
                animate={{ opacity: 0.82 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.28 }}
                filter="url(#stage-chalk)"
                style={{ pointerEvents: 'none' }}
              >
                <path d={arrowD} stroke="#7BE3B5" strokeWidth="1.5" strokeLinecap="round" fill="none" />
                <text
                  x={b.cx}
                  y={textY}
                  textAnchor="middle"
                  fontFamily="'Patrick Hand', cursive"
                  fontSize="13.5"
                  fill="#7BE3B5"
                >
                  available space
                </text>
              </motion.g>
            );
          })()}
        </AnimatePresence>

        {/* Playful Hand-Drawn "tap any spot!" Hint when Garage is Empty */}
        <AnimatePresence>
          {bays.every((b) => !b) && !activeTransit && (
            <motion.g
              key="tap-hint"
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.78 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.3 }}
              filter="url(#stage-chalk)"
            >
              <text
                x="455"
                y="211"
                textAnchor="middle"
                fontFamily="'Patrick Hand', cursive"
                fontSize="16"
                fill="#FDE08D"
              >
                available spaces · tap any bay to guide a vehicle in
              </text>
              {/* Little hand-drawn curved pointer arrow up toward P02 */}
              <path
                d="M 304 202 C 292 188, 292 174, 300 160"
                stroke="#FDE08D"
                strokeWidth="1.7"
                strokeLinecap="round"
                fill="none"
              />
              <path
                d="M 294 165 L 301 158 L 304 168"
                stroke="#FDE08D"
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
              />
            </motion.g>
          )}
        </AnimatePresence>

        {/* Hand-Drawn Circled Coral "FULL!" Doodle when all 8 bays are occupied */}
        <AnimatePresence>
          {fullFlag && (
            <motion.g
              key="full-doodle"
              initial={{ opacity: 0, scale: 0.85 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.85 }}
              filter="url(#stage-chalk)"
            >
              <ellipse
                cx="490"
                cy="221"
                rx="54"
                ry="18"
                fill="rgba(255,139,123,0.12)"
                stroke="#FF8B7B"
                strokeWidth="2.4"
                strokeDasharray="6 4"
                transform="rotate(-2 490 221)"
              />
              <text
                x="490"
                y="227"
                textAnchor="middle"
                fontFamily="'Architects Daughter', 'Caveat', cursive"
                fontSize="16"
                fontWeight="700"
                fill="#FF8B7B"
              >
                FULL!
              </text>
            </motion.g>
          )}
        </AnimatePresence>

        {/* ================================================================
            2. HAND-DRAWN CHALK TRAFFIC SIGNAL (Port 04h) — Top-Left
           ================================================================ */}
        <g transform="translate(26, 26)">
          <g filter="url(#stage-chalk)">
            {/* Chalk Housing Box */}
            <rect
              x="8"
              y="6"
              width="48"
              height="108"
              rx="14"
              fill="#151820"
              stroke="#F6F3EB"
              strokeWidth="3.2"
              strokeOpacity="0.82"
            />
            {/* Support Pole */}
            <path d="M 32 114 L 32 134" stroke="#F6F3EB" strokeWidth="4" strokeLinecap="round" strokeOpacity="0.7" />
            <path d="M 20 134 L 44 134" stroke="#F6F3EB" strokeWidth="3.2" strokeLinecap="round" strokeOpacity="0.55" />

            {/* Red Chalk Lens (Bit 0) */}
            <circle
              cx="32"
              cy="28"
              r="11.5"
              fill={redOn ? '#FF8B7B' : 'rgba(255,139,123,0.12)'}
              stroke="#FF8B7B"
              strokeWidth="2.4"
              strokeOpacity={redOn ? 1 : 0.4}
            />
            {redOn && (
              <motion.g
                initial={{ opacity: 0, scale: 0.85 }}
                animate={{ opacity: 0.95, scale: 1 }}
                transition={{ duration: 0.2 }}
              >
                <path
                  d="M 63 22 L 72 19 M 64 28 L 74 28 M 63 34 L 72 37"
                  stroke="#FF8B7B"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                />
              </motion.g>
            )}

            {/* Butter-Yellow Chalk Lens (Bit 1) */}
            <circle
              cx="32"
              cy="60"
              r="11.5"
              fill={yellowOn ? '#FDE08D' : 'rgba(253,224,141,0.12)'}
              stroke="#FDE08D"
              strokeWidth="2.4"
              strokeOpacity={yellowOn ? 1 : 0.4}
            />
            {yellowOn && (
              <motion.g
                initial={{ opacity: 0, scale: 0.85 }}
                animate={{ opacity: 0.95, scale: 1 }}
                transition={{ duration: 0.2 }}
              >
                <path
                  d="M 63 54 L 72 51 M 64 60 L 74 60 M 63 66 L 72 69"
                  stroke="#FDE08D"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                />
              </motion.g>
            )}

            {/* Mint-Green Chalk Lens (Bit 2) */}
            <circle
              cx="32"
              cy="92"
              r="11.5"
              fill={greenOn ? '#7BE3B5' : 'rgba(123,227,181,0.12)'}
              stroke="#7BE3B5"
              strokeWidth="2.4"
              strokeOpacity={greenOn ? 1 : 0.4}
            />
            {greenOn && (
              <motion.g
                initial={{ opacity: 0, scale: 0.85 }}
                animate={{ opacity: 0.95, scale: 1 }}
                transition={{ duration: 0.2 }}
              >
                <path
                  d="M 63 86 L 72 83 M 64 92 L 74 92 M 63 98 L 72 101"
                  stroke="#7BE3B5"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                />
              </motion.g>
            )}
          </g>

          <text
            x="32"
            y="148"
            textAnchor="middle"
            fontFamily="'Kalam', 'Patrick Hand', cursive"
            fontSize="11"
            fontWeight="700"
            fill="#F4F1E8"
            fillOpacity="0.72"
          >
            {signalStateNote} · 04h
          </text>
        </g>

        {/* ================================================================
            3. HAND-DRAWN CHALK BARRIER GATE MACHINE (Port 07h) — Left Lane
           ================================================================ */}
        <g>
          {/* Upper Catch Post across the road */}
          <g filter="url(#stage-chalk)">
            <rect
              x="145"
              y="151"
              width="12"
              height="16"
              rx="4"
              fill="#1E232E"
              stroke="#F6F3EB"
              strokeWidth="2.4"
              strokeOpacity="0.7"
            />
            <circle cx="151" cy="159" r="3" fill={visualGateOpen ? '#7BE3B5' : '#FF8B7B'} />
          </g>

          {/* Animated Chalk Boom Arm: Pure native SVG rotate(deg 151 286) — permanently welded to blue pivot bolt! */}
          <g ref={gateArmRef} transform="rotate(0 151 286)">
            <g filter="url(#stage-chalk)">
              {/* Main Creamy-White Chalk Barrier Arm (from pivot 151,286 up to catch post 151,170) */}
              <rect x="146" y="170" width="10" height="116" rx="5" fill="#F6F3EB" />
              {/* Hand-Drawn Coral-Red Reflective Stripes on Arm */}
              <rect x="146" y="242" width="10" height="16" fill="#FF8B7B" />
              <rect x="146" y="210" width="10" height="16" fill="#FF8B7B" />
              <rect x="146" y="178" width="10" height="16" fill="#FF8B7B" />
            </g>
          </g>

          {/* Subtle Chalk Motion Arc matching the exact -84 deg swing around (151, 286) */}
          <AnimatePresence>
            {visualGateOpen && (
              <motion.path
                key="gate-arc"
                d="M 142 182 A 104 104 0 0 0 54 268"
                stroke="#FDE08D"
                strokeWidth="2"
                strokeDasharray="5 6"
                strokeLinecap="round"
                fill="none"
                filter="url(#stage-chalk)"
                initial={{ strokeDashoffset: 110, opacity: 0 }}
                animate={{ strokeDashoffset: 0, opacity: 0.6 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.28 }}
              />
            )}
          </AnimatePresence>

          {/* Motorized Gate Machine Pedestal */}
          <g filter="url(#stage-chalk)">
            <rect
              x="128"
              y="282"
              width="46"
              height="68"
              rx="10"
              fill="#171B24"
              stroke="#F6F3EB"
              strokeWidth="3.2"
              strokeOpacity="0.88"
            />
            {/* Ticket / RFID Reader Slot */}
            <rect
              x="138"
              y="302"
              width="26"
              height="10"
              rx="3"
              fill="none"
              stroke="#7CC4FA"
              strokeWidth="2.2"
            />
            {/* Status LED on Gate Housing */}
            <circle
              cx="151"
              cy="327"
              r="5.5"
              fill={visualGateOpen ? '#7BE3B5' : '#FF8B7B'}
            />
            {/* Pivot Bolt */}
            <circle cx="151" cy="286" r="6.5" fill="#7CC4FA" stroke="#F6F3EB" strokeWidth="2.2" />
          </g>

          {/* 4 Live Stepper Motor Coil Indicators (A B C D) under Gate Machine */}
          <g transform="translate(107, 362)">
            {coils.map((c, idx) => {
              const active = (stepperPhase & c.mask) !== 0;
              return (
                <g key={c.name} transform={`translate(${idx * 23}, 0)`}>
                  <rect
                    x="0"
                    y="0"
                    width="19"
                    height="19"
                    rx="5"
                    fill={active ? '#7CC4FA' : 'rgba(255,255,255,0.06)'}
                    stroke={active ? '#7CC4FA' : 'rgba(246,243,235,0.22)'}
                    strokeWidth="1.2"
                  />
                  <text
                    x="9.5"
                    y="13"
                    textAnchor="middle"
                    fontFamily="JetBrains Mono, monospace"
                    fontSize="10"
                    fontWeight="800"
                    fill={active ? '#14171D' : '#A1A1AA'}
                  >
                    {c.name}
                  </text>
                </g>
              );
            })}
            <text
              x="44"
              y="35"
              textAnchor="middle"
              fontFamily="'Kalam', 'Patrick Hand', cursive"
              fontSize="11"
              fontWeight="700"
              fill="#F4F1E8"
              fillOpacity="0.72"
            >
              barrier · 07h (ROL)
            </text>
          </g>
        </g>

        {/* Subtle Chalk Thermal Airflow Waves in Top-Center Corner when Exhaust Fan Active */}
        <AnimatePresence>
          {fanOn && (
            <motion.g
              key="fan-wind"
              initial={{ opacity: 0 }}
              animate={{ opacity: [0.35, 0.85, 0.35] }}
              exit={{ opacity: 0 }}
              transition={{
                repeat: Infinity,
                duration: Math.max(0.45, 2.1 - (clockHz / 30) * 1.45),
                ease: 'easeInOut',
              }}
              filter="url(#stage-chalk)"
            >
              <path
                d="M 118 52 C 134 44, 152 44, 168 52"
                stroke="#7CC4FA"
                strokeWidth="2.4"
                strokeLinecap="round"
                fill="none"
              />
              <path
                d="M 124 65 C 142 58, 160 58, 178 65"
                stroke="#7BE3B5"
                strokeWidth="2.2"
                strokeLinecap="round"
                fill="none"
              />
              <text
                x="148"
                y="88"
                textAnchor="middle"
                fontFamily="'Architects Daughter', 'Caveat', cursive"
                fontSize="12.5"
                fontWeight="700"
                fill="#7CC4FA"
              >
                cooling! 40°C+
              </text>
            </motion.g>
          )}
        </AnimatePresence>

        {/* ================================================================
            4. EIGHT INTERACTIVE CHALK PARKING BAYS (P01 - P08)
           ================================================================ */}
        {BAY_LAYOUT.map((bay, idx) => {
          const occupied = bays[idx];
          const isHovered = hoveredBay === idx;
          const color = CHALK_CAR_COLORS[idx % CHALK_CAR_COLORS.length];

          // Hide static parked car ONLY while that exact bay's car is currently driving in or out
          const hideStaticDuringTransit =
            activeTransit !== null && activeTransit.index === idx;
          const showStaticCar = occupied && !hideStaticDuringTransit;

          return (
            <g
              key={bay.id}
              role="button"
              tabIndex={0}
              aria-label={`Parking Bay ${bay.id} — ${occupied ? 'Occupied, click to exit' : 'Free, click to park'}`}
              onClick={() => onBayTap(idx)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onBayTap(idx);
                }
              }}
              onMouseEnter={() => setHoveredBay(idx)}
              onMouseLeave={() => setHoveredBay(null)}
              className="cursor-pointer focus:outline-none"
            >
              {/* Soft Hover Highlight Glow */}
              <rect
                x={bay.x}
                y={bay.y}
                width="136"
                height="128"
                rx="14"
                fill={
                  isHovered
                    ? 'rgba(124, 196, 250, 0.09)'
                    : occupied
                    ? 'rgba(255, 255, 255, 0.025)'
                    : 'rgba(255, 255, 255, 0.01)'
                }
                style={{ transition: 'fill 180ms ease' }}
              />

              {/* Hand-Drawn Chalk Bay U-Bracket Lines (Open toward Central Lane) */}
              <g filter="url(#stage-chalk)">
                {bay.row === 'top' ? (
                  <path
                    d={`M ${bay.x + 6} ${bay.y + 124} L ${bay.x + 6} ${bay.y + 12} Q ${bay.x + 6} ${bay.y + 4} ${bay.x + 14} ${bay.y + 4} L ${bay.x + 122} ${bay.y + 4} Q ${bay.x + 130} ${bay.y + 4} ${bay.x + 130} ${bay.y + 12} L ${bay.x + 130} ${bay.y + 124}`}
                    stroke={isHovered ? '#7CC4FA' : occupied ? '#F6F3EB' : '#F6F3EB'}
                    strokeOpacity={isHovered ? 0.85 : occupied ? 0.42 : 0.25}
                    strokeWidth={isHovered ? 3 : 2.3}
                    strokeDasharray={occupied ? undefined : '8 6'}
                    strokeLinecap="round"
                    fill="none"
                  />
                ) : (
                  <path
                    d={`M ${bay.x + 6} ${bay.y + 4} L ${bay.x + 6} ${bay.y + 116} Q ${bay.x + 6} ${bay.y + 124} ${bay.x + 14} ${bay.y + 124} L ${bay.x + 122} ${bay.y + 124} Q ${bay.x + 130} ${bay.y + 124} ${bay.x + 130} ${bay.y + 116} L ${bay.x + 130} ${bay.y + 4}`}
                    stroke={isHovered ? '#7CC4FA' : '#F6F3EB'}
                    strokeOpacity={isHovered ? 0.85 : occupied ? 0.42 : 0.25}
                    strokeWidth={isHovered ? 3 : 2.3}
                    strokeDasharray={occupied ? undefined : '8 6'}
                    strokeLinecap="round"
                    fill="none"
                  />
                )}
              </g>

              {/* Hand-Drawn Isometric / Perspective Construction Lines & Ground-Plane Depth */}
              <g filter="url(#stage-chalk)" opacity="0.22" stroke="#F4F1E8" fill="none" strokeLinecap="round">
                {bay.row === 'top' ? (
                  <>
                    {/* Subtle isometric inner ground-plane trapezoid & wheel-stop curb */}
                    <path d={`M ${bay.x + 16} ${bay.y + 18} L ${bay.x + 120} ${bay.y + 18}`} strokeWidth="1.2" strokeDasharray="3 4" />
                    <path d={`M ${bay.x + 16} ${bay.y + 18} L ${bay.x + 8} ${bay.y + 122} M ${bay.x + 120} ${bay.y + 18} L ${bay.x + 128} ${bay.y + 122}`} strokeWidth="0.95" />
                    {/* Drafting corner crosshair ticks */}
                    <path d={`M ${bay.x + 12} ${bay.y + 18} L ${bay.x + 20} ${bay.y + 18} M ${bay.x + 16} ${bay.y + 14} L ${bay.x + 16} ${bay.y + 22}`} strokeWidth="1" />
                  </>
                ) : (
                  <>
                    <path d={`M ${bay.x + 16} ${bay.y + 110} L ${bay.x + 120} ${bay.y + 110}`} strokeWidth="1.2" strokeDasharray="3 4" />
                    <path d={`M ${bay.x + 16} ${bay.y + 110} L ${bay.x + 8} ${bay.y + 6} M ${bay.x + 120} ${bay.y + 110} L ${bay.x + 128} ${bay.y + 6}`} strokeWidth="0.95" />
                    <path d={`M ${bay.x + 12} ${bay.y + 110} L ${bay.x + 20} ${bay.y + 110} M ${bay.x + 16} ${bay.y + 106} L ${bay.x + 16} ${bay.y + 114}`} strokeWidth="1" />
                  </>
                )}
              </g>

              {/* Miniature Ultrasonic Sensor Marker at Rear Curb of Each Bay */}
              <g filter="url(#stage-chalk)">
                <circle
                  cx={bay.cx}
                  cy={bay.row === 'top' ? bay.y + 12 : bay.y + 116}
                  r="2.6"
                  fill={occupied ? '#FF8B7B' : '#7CC4FA'}
                  fillOpacity={occupied ? 0.92 : 0.45}
                />
                {occupied && (
                  <path
                    d={
                      bay.row === 'top'
                        ? `M ${bay.cx - 8} ${bay.y + 19} Q ${bay.cx} ${bay.y + 24}, ${bay.cx + 8} ${bay.y + 19}`
                        : `M ${bay.cx - 8} ${bay.y + 109} Q ${bay.cx} ${bay.y + 104}, ${bay.cx + 8} ${bay.y + 109}`
                    }
                    stroke="#FF8B7B"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    fill="none"
                    opacity="0.7"
                  />
                )}
              </g>

              {/* Bay Header Tag (Kalam) & Live Mint/Coral Status Dot */}
              <text
                x={bay.x + 18}
                y={bay.row === 'top' ? bay.y + 26 : bay.y + 115}
                fontFamily="'Kalam', 'Patrick Hand', cursive"
                fontSize="14"
                fontWeight="700"
                fill="#F4F1E8"
                fillOpacity={occupied ? 0.94 : 0.68}
              >
                {bay.id}
              </text>
              <circle
                cx={bay.x + 116}
                cy={bay.row === 'top' ? bay.y + 20 : bay.y + 110}
                r="4.5"
                fill={occupied ? '#FF8B7B' : '#7BE3B5'}
              />

              {/* Subtle Empty Bay Hand-Lettered Chalk "P" Hint when Free */}
              {!occupied && !hideStaticDuringTransit && (
                <text
                  x={bay.cx}
                  y={bay.cy + 7}
                  textAnchor="middle"
                  fontFamily="'Patrick Hand', cursive"
                  fontSize={isHovered ? '17' : '21'}
                  fill={isHovered ? '#7CC4FA' : '#F4F1E8'}
                  fillOpacity={isHovered ? 0.82 : 0.2}
                  style={{ transition: 'fill-opacity 180ms ease' }}
                >
                  {isHovered ? 'park here!' : 'P'}
                </text>
              )}

              {/* Parked Hand-Drawn Chalk Car */}
              {showStaticCar && (
                <g transform={`translate(${bay.cx}, ${bay.cy})`}>
                  <ChalkCar
                    accent={color.accent}
                    wheelColor={color.wheel}
                    wash={color.wash}
                    animateDraw={false}
                  />
                </g>
              )}
            </g>
          );
        })}

        {/* ================================================================
            5. ICONIC TRANSIT LAYER — CAR SKETCHES ITSELF, PASSES THROUGH
               THE OPEN BARRIER GATE, AND DRIVES INTO / OUT OF ITS BAY!
           ================================================================ */}
        <AnimatePresence>
          {activeTransit && (() => {
            const bay = BAY_LAYOUT[activeTransit.index];
            const color = CHALK_CAR_COLORS[activeTransit.index % CHALK_CAR_COLORS.length];
            const isEnter = activeTransit.type === 'enter';
            const travelSec = getBayTravelSec(activeTransit.index);

            // Motion trail polyline path between gate entrance and exact bay
            const trailD = isEnter
              ? `M 42 221 L ${bay.cx} 221 L ${bay.cx} ${bay.cy}`
              : `M ${bay.cx} ${bay.cy} L ${bay.cx} 221 L 42 221`;

            return (
              <g key={`transit-${activeTransit.seq}`} style={{ pointerEvents: 'none' }}>
                {/* Animated Pastel Chalk Path Trail showing exact route through gate */}
                <motion.path
                  d={trailD}
                  stroke={color.accent}
                  strokeWidth="3"
                  strokeDasharray="7 8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  fill="none"
                  filter="url(#stage-chalk)"
                  initial={{ strokeDashoffset: 320, opacity: 0.8 }}
                  animate={{ strokeDashoffset: 0, opacity: [0.8, 0.65, 0] }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: travelSec, ease: 'easeInOut' }}
                />

                {/* The Hand-Drawn Chalk Car: Sketches itself gradually along the entire journey to its spot! */}
                <motion.g
                  initial={
                    isEnter
                      ? { x: 42, y: 221, opacity: 0.95, scale: 0.94 }
                      : { x: bay.cx, y: bay.cy, opacity: 1, scale: 1 }
                  }
                  animate={
                    isEnter
                      ? {
                          x: [42, 182, bay.cx, bay.cx],
                          y: [221, 221, 221, bay.cy],
                          opacity: [1, 1, 1, 1],
                          scale: [0.95, 1, 1, 1],
                        }
                      : {
                          x: [bay.cx, bay.cx, 155, 28],
                          y: [bay.cy, 221, 221, 221],
                          opacity: [1, 1, 1, 0],
                          scale: [1, 1, 0.98, 0.9],
                        }
                  }
                  transition={{
                    duration: travelSec,
                    times: [0, 0.28, 0.72, 1],
                    ease: [0.22, 1, 0.36, 1],
                  }}
                >
                  <ChalkCar
                    accent={color.accent}
                    wheelColor={color.wheel}
                    wash={color.wash}
                    animateDraw={isEnter}
                    drawDuration={travelSec}
                    facingLeft={!isEnter}
                  />
                </motion.g>
              </g>
            );
          })()}
        </AnimatePresence>

        {/* ================================================================
            6. AUTONOMOUS & REACTIVE PIP-86 CHALKBOARD ENGINEER AGENT
               Watches traffic signals & gate, guides cars, patrols bays &
               fan, leaving an elegant fading chalk trail behind his steps!
           ================================================================ */}
        <Pip86Agent
          bays={bays}
          gateOpen={visualGateOpen}
          fanOn={fanOn}
          temperature={temperature}
          fullFlag={fullFlag}
          emergencyFlag={emergencyFlag}
          transition={transition}
          carInLane={activeTransit !== null}
        />

        {/* Subtle Emergency Chalk Pulse Frame when Emergency Override Active */}
        {emergencyFlag && (
          <motion.rect
            x="4"
            y="4"
            width="852"
            height="432"
            rx="14"
            fill="none"
            stroke="#FF8B7B"
            strokeWidth="3"
            strokeDasharray="12 8"
            animate={{ opacity: [0.3, 0.9, 0.3] }}
            transition={{ repeat: Infinity, duration: 1.1 }}
          />
        )}
      </svg>
    </div>
  );
};
