import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { BayTransition } from './ChalkStage';

type AgentMode =
  | 'watch_gate'
  | 'operate_gate'
  | 'inspect_bay'
  | 'inspect_fan'
  | 'inspect_signal'
  | 'guard_full'
  | 'emergency'
  | 'yielding';

type InspectSubPhase = 'idle' | 'thinking' | 'writing';

interface Point {
  x: number;
  y: number;
}

interface ChalkTrail {
  id: number;
  d: string;
  durationSec: number;
}

interface QueuedWalk {
  target: Point;
  mode: AgentMode;
  note: string;
  look: 'forward' | 'up' | 'down';
  doNotebookInspect: boolean;
  holdMs: number;
  speedPxPerSec: number;
}

interface Pip86AgentProps {
  bays: boolean[];
  gateOpen: boolean;
  fanOn: boolean;
  temperature: number;
  fullFlag: boolean;
  emergencyFlag: boolean;
  transition: BayTransition | null;
  carInLane: boolean;
}

// ============================================================================
// SAFE COLLISION-FREE PEDESTRIAN SIDEWALKS & LANDMARKS
// - Top bay cars occupy y = 66..118; bay bottom edge = 152
// - Driving cars in central lane occupy y = 196..248
// - Bottom bay top edge = 288; bottom bay cars occupy y = 330..382
//
// UPPER SIDEWALK: y = 186 (Pip-86 body spans y = 142..186 -> clear of BOTH top cars & lane cars!)
// LOWER SIDEWALK: y = 294 (Pip-86 body spans y = 250..294 -> clear of BOTH lane cars & bottom cars!)
// ============================================================================
const UPPER_SIDEWALK_Y = 186;
const LOWER_SIDEWALK_Y = 294;

const BAY_INSPECT_POINTS: Point[] = [
  { x: 292, y: UPPER_SIDEWALK_Y }, // P01
  { x: 446, y: UPPER_SIDEWALK_Y }, // P02
  { x: 600, y: UPPER_SIDEWALK_Y }, // P03
  { x: 754, y: UPPER_SIDEWALK_Y }, // P04
  { x: 292, y: LOWER_SIDEWALK_Y }, // P05
  { x: 446, y: LOWER_SIDEWALK_Y }, // P06
  { x: 600, y: LOWER_SIDEWALK_Y }, // P07
  { x: 754, y: LOWER_SIDEWALK_Y }, // P08
];

// All landmarks strictly clear of Traffic Light (x:26..80), Gate Arm (x:151, y:170..286), and Gate Box (x:128..174, y:282..350)
const LANDMARKS = {
  watchPost: { x: 112, y: 156 },     // Clean open space between Traffic Light & Bay P01
  signalPost: { x: 108, y: 126 },    // Inspecting Traffic Signal 04h without overlapping it
  gateConsole: { x: 96, y: 344 },    // Clean open space to the left of Gate Machine pedestal
  fanZone: { x: 176, y: 126 },       // Under cooling waves, clear of P01 & Gate
  fullGuard: { x: 114, y: 186 },     // Guarding entry from safe upper curb (never hit by cars!)
};

function crossesRoadway(from: Point, to: Point): boolean {
  const fromTop = from.y < 221;
  const toTop = to.y < 221;
  return fromTop !== toTop;
}

// Route strictly along safe sidewalks (y=186 or y=294) & clean perpendicular crosswalks (x>=202)
function buildSafeSidewalkRoute(from: Point, to: Point): {
  d: string;
  sample: (t: number) => Point;
  length: number;
} {
  const pts: Point[] = [from];
  const fromSideY = from.y < 221 ? UPPER_SIDEWALK_Y : LOWER_SIDEWALK_Y;
  const toSideY = to.y < 221 ? UPPER_SIDEWALK_Y : LOWER_SIDEWALK_Y;

  // Step onto nearest sidewalk first if far from it
  if (Math.abs(from.y - fromSideY) > 16 && Math.hypot(to.x - from.x, to.y - from.y) > 45) {
    // Avoid stepping through gate arm at x=151 if crossing x
    const safeX = from.x < 145 && to.x > 160 ? 114 : from.x;
    pts.push({ x: safeX, y: fromSideY });
  }

  // If crossing from upper half to lower half (or vice versa), cross cleanly at an open crosswalk
  // either at x=104 (left of gate box) or at target X (>= 215 inside the bay aisle)
  if (fromSideY !== toSideY) {
    const crossX = from.x < 170 && to.x < 170 ? 104 : Math.max(216, Math.min(760, to.x));
    if (Math.abs(pts[pts.length - 1].x - crossX) > 12) {
      pts.push({ x: crossX, y: fromSideY });
    }
    pts.push({ x: crossX, y: toSideY });
  }

  // Walk along destination sidewalk to target X
  const lastBeforeEnd = pts[pts.length - 1];
  if (Math.abs(lastBeforeEnd.x - to.x) > 14 && Math.abs(lastBeforeEnd.y - to.y) > 14) {
    pts.push({ x: to.x, y: toSideY });
  }

  pts.push(to);

  // Deduplicate very close consecutive points
  const cleanPts: Point[] = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const prev = cleanPts[cleanPts.length - 1];
    if (Math.hypot(pts[i].x - prev.x, pts[i].y - prev.y) > 6) {
      cleanPts.push(pts[i]);
    }
  }

  const segLengths: number[] = [];
  let totalLength = 0;
  for (let i = 0; i < cleanPts.length - 1; i++) {
    const seg = Math.hypot(cleanPts[i + 1].x - cleanPts[i].x, cleanPts[i + 1].y - cleanPts[i].y);
    segLengths.push(seg);
    totalLength += seg;
  }

  // Build rounded corner SVG path
  let d = `M ${cleanPts[0].x.toFixed(1)} ${cleanPts[0].y.toFixed(1)}`;
  if (cleanPts.length === 2) {
    d += ` L ${cleanPts[1].x.toFixed(1)} ${cleanPts[1].y.toFixed(1)}`;
  } else {
    for (let i = 1; i < cleanPts.length - 1; i++) {
      const xc = (cleanPts[i].x + cleanPts[i + 1].x) / 2;
      const yc = (cleanPts[i].y + cleanPts[i + 1].y) / 2;
      d += ` Q ${cleanPts[i].x.toFixed(1)} ${cleanPts[i].y.toFixed(1)}, ${xc.toFixed(1)} ${yc.toFixed(1)}`;
    }
    const end = cleanPts[cleanPts.length - 1];
    d += ` T ${end.x.toFixed(1)} ${end.y.toFixed(1)}`;
  }

  const sample = (t: number): Point => {
    if (totalLength < 0.001) return to;
    const targetDist = t * totalLength;
    let acc = 0;
    for (let i = 0; i < segLengths.length; i++) {
      const seg = segLengths[i];
      if (acc + seg >= targetDist || i === segLengths.length - 1) {
        const localT = seg > 0 ? Math.max(0, Math.min(1, (targetDist - acc) / seg)) : 1;
        return {
          x: cleanPts[i].x + (cleanPts[i + 1].x - cleanPts[i].x) * localT,
          y: cleanPts[i].y + (cleanPts[i + 1].y - cleanPts[i].y) * localT,
        };
      }
      acc += seg;
    }
    return to;
  };

  return { d, sample, length: totalLength };
}

function easeInOutSine(t: number): number {
  return -(Math.cos(Math.PI * t) - 1) / 2;
}

export const Pip86Agent: React.FC<Pip86AgentProps> = ({
  bays,
  gateOpen,
  fanOn,
  temperature,
  fullFlag,
  emergencyFlag,
  transition,
  carInLane,
}) => {
  const [pos, setPos] = useState<Point>(LANDMARKS.watchPost);
  const [facingLeft, setFacingLeft] = useState<boolean>(false);
  const [lookDir, setLookDir] = useState<'forward' | 'up' | 'down'>('forward');
  const [isWalking, setIsWalking] = useState<boolean>(false);
  const [mode, setMode] = useState<AgentMode>('watch_gate');
  const [subPhase, setSubPhase] = useState<InspectSubPhase>('idle');
  const [note, setNote] = useState<string>('watching gate');
  const [showCheck, setShowCheck] = useState<boolean>(false);
  const [trails, setTrails] = useState<ChalkTrail[]>([]);
  const [animTime, setAnimTime] = useState<number>(0);

  const posRef = useRef<Point>(LANDMARKS.watchPost);
  const pendingCrossWalkRef = useRef<QueuedWalk | null>(null);
  const subTimersRef = useRef<number[]>([]);
  const walkStateRef = useRef<{
    active: boolean;
    startTime: number;
    durationMs: number;
    sample: (t: number) => Point;
    onArrive?: () => void;
  }>({
    active: false,
    startTime: 0,
    durationMs: 1000,
    sample: () => LANDMARKS.watchPost,
  });

  const trailSeqRef = useRef<number>(1);
  const busyUntilRef = useRef<number>(0);
  const patrolIndexRef = useRef<number>(0);
  const prevFanRef = useRef<boolean>(false);
  const prevFullRef = useRef<boolean>(false);

  const baysRef = useRef<boolean[]>(bays);
  const tempRef = useRef<number>(temperature);
  const fanRef = useRef<boolean>(fanOn);
  const fullRef = useRef<boolean>(fullFlag);
  const emergRef = useRef<boolean>(emergencyFlag);
  const carInLaneRef = useRef<boolean>(carInLane);

  baysRef.current = bays;
  tempRef.current = temperature;
  fanRef.current = fanOn;
  fullRef.current = fullFlag;
  emergRef.current = emergencyFlag;
  carInLaneRef.current = carInLane;

  const clearSubTimers = () => {
    subTimersRef.current.forEach((id) => window.clearTimeout(id));
    subTimersRef.current = [];
  };

  // Run the charming 2-stage Thinking -> Notebook Writing -> Checkmark sequence upon arrival!
  const startThinkAndWriteSequence = (finalLabel: string) => {
    clearSubTimers();
    setSubPhase('thinking');
    setNote('hmm... checking');

    const tWrite = window.setTimeout(() => {
      setSubPhase('writing');
      setNote(`logging ${finalLabel}`);
    }, 1050);

    const tDone = window.setTimeout(() => {
      setSubPhase('idle');
      setNote(`${finalLabel} OK`);
      setShowCheck(true);
      const tHideCheck = window.setTimeout(() => setShowCheck(false), 1500);
      subTimersRef.current.push(tHideCheck);
    }, 2650);

    subTimersRef.current.push(tWrite, tDone);
  };

  // Single unified 60fps procedural animation & locomotion loop
  useEffect(() => {
    let rafId = 0;
    let lastFrame = performance.now();
    const startClock = lastFrame;

    const loop = (now: number) => {
      const minDelta = walkStateRef.current.active ? 15 : 30;
      if (now - lastFrame >= minDelta) {
        lastFrame = now;
        setAnimTime((now - startClock) / 1000);

        const ws = walkStateRef.current;
        if (ws.active) {
          const rawT = Math.min(1, (now - ws.startTime) / ws.durationMs);
          const eased = easeInOutSine(rawT);
          const pt = ws.sample(eased);
          if (Math.abs(pt.x - posRef.current.x) > 0.35) {
            setFacingLeft(pt.x < posRef.current.x);
          }
          posRef.current = pt;
          setPos(pt);

          if (rawT >= 1) {
            ws.active = false;
            setIsWalking(false);
            ws.onArrive?.();
          }
        }
      }
      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
    return () => {
      window.cancelAnimationFrame(rafId);
      clearSubTimers();
    };
  }, []);

  // Execute safe sidewalk walk (or politely yield at the curb if crossing while a car is in the lane!)
  const executeWalk = (req: QueuedWalk) => {
    clearSubTimers();
    setSubPhase('idle');
    setShowCheck(false);

    const start = { ...posRef.current };

    // COLLISION AVOIDANCE: If crossing the driving lane while a car is actively passing, yield safely at the curb!
    if (carInLaneRef.current && crossesRoadway(start, req.target)) {
      pendingCrossWalkRef.current = req;
      walkStateRef.current.active = false;
      setIsWalking(false);
      setMode('yielding');
      setNote('yielding to car...');
      setLookDir(start.y < 221 ? 'down' : 'up');
      busyUntilRef.current = Date.now() + 2600;
      return;
    }

    pendingCrossWalkRef.current = null;
    const { d, sample, length } = buildSafeSidewalkRoute(start, req.target);

    setMode(req.mode);
    setNote(req.note);
    setLookDir(req.look);

    const onArrival = () => {
      if (req.doNotebookInspect) {
        startThinkAndWriteSequence(req.note);
      }
    };

    if (length < 10) {
      walkStateRef.current.active = false;
      setPos(req.target);
      posRef.current = req.target;
      setIsWalking(false);
      busyUntilRef.current = Date.now() + req.holdMs + (req.doNotebookInspect ? 2800 : 0);
      onArrival();
      return;
    }

    const durationMs = Math.max(900, Math.min(4400, Math.round((length / req.speedPxPerSec) * 1000)));
    const durationSec = durationMs / 1000;
    busyUntilRef.current =
      Date.now() + durationMs + req.holdMs + (req.doNotebookInspect ? 2800 : 0);

    // Delicate faint pale dashed chalk trail
    const trailId = trailSeqRef.current++;
    setTrails((prev) => [...prev.slice(-2), { id: trailId, d, durationSec }]);
    window.setTimeout(() => {
      setTrails((prev) => prev.filter((tr) => tr.id !== trailId));
    }, durationMs + 4600);

    setFacingLeft(req.target.x < start.x - 2);
    setIsWalking(true);
    walkStateRef.current = {
      active: true,
      startTime: performance.now(),
      durationMs,
      sample,
      onArrive: onArrival,
    };
  };

  // Resume queued crossing automatically the moment the car clears the lane!
  useEffect(() => {
    if (!carInLane && pendingCrossWalkRef.current) {
      const nextWalk = pendingCrossWalkRef.current;
      pendingCrossWalkRef.current = null;
      const resumeTimer = window.setTimeout(() => {
        executeWalk(nextWalk);
      }, 180);
      return () => window.clearTimeout(resumeTimer);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [carInLane]);

  // 1. REACTIVE: Emergency Override
  useEffect(() => {
    if (!emergencyFlag) return;
    executeWalk({
      target: LANDMARKS.gateConsole,
      mode: 'emergency',
      note: 'emergency bypass!',
      look: 'forward',
      doNotebookInspect: false,
      holdMs: 3200,
      speedPxPerSec: 138,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [emergencyFlag]);

  // 2. SMART REACTIVE: Car Entry / Exit
  // If Pip-86 is ALREADY inside the garage (x >= 195), he goes DIRECTLY to the new car — NO running back to the gate!
  useEffect(() => {
    if (!transition) return;
    const bayId = `P0${transition.index + 1}`;
    const bayPt = BAY_INSPECT_POINTS[transition.index];
    const isTopRow = transition.index < 4;
    const alreadyInsideGarage = posRef.current.x >= 195;

    if (transition.type === 'enter') {
      if (alreadyInsideGarage) {
        // Already inside inspecting another car -> head DIRECTLY to the newly arrived bay!
        const directTimer = window.setTimeout(() => {
          if (emergRef.current) return;
          executeWalk({
            target: bayPt,
            mode: 'inspect_bay',
            note: bayId,
            look: isTopRow ? 'up' : 'down',
            doNotebookInspect: true,
            holdMs: 2400,
            speedPxPerSec: 98,
          });
        }, 450);
        return () => window.clearTimeout(directTimer);
      } else {
        // Already near the gate -> briefly guide the vehicle at the watch post, then walk to inspect it!
        executeWalk({
          target: LANDMARKS.watchPost,
          mode: 'operate_gate',
          note: `guiding ${bayId}`,
          look: 'down',
          doNotebookInspect: false,
          holdMs: 1100,
          speedPxPerSec: 108,
        });
        const inspectTimer = window.setTimeout(() => {
          if (emergRef.current) return;
          executeWalk({
            target: bayPt,
            mode: 'inspect_bay',
            note: bayId,
            look: isTopRow ? 'up' : 'down',
            doNotebookInspect: true,
            holdMs: 2400,
            speedPxPerSec: 96,
          });
        }, 1550);
        return () => window.clearTimeout(inspectTimer);
      }
    } else {
      // On exit: if near gate, wave them out; if inside garage, note the newly freed spot cleanly
      if (!alreadyInsideGarage) {
        executeWalk({
          target: LANDMARKS.watchPost,
          mode: 'operate_gate',
          note: `safe exit ${bayId}`,
          look: 'down',
          doNotebookInspect: false,
          holdMs: 1800,
          speedPxPerSec: 104,
        });
      } else {
        executeWalk({
          target: bayPt,
          mode: 'inspect_bay',
          note: `${bayId} free`,
          look: isTopRow ? 'up' : 'down',
          doNotebookInspect: true,
          holdMs: 2000,
          speedPxPerSec: 96,
        });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [transition]);

  // 3. REACTIVE: Exhaust Fan Activation (>= 40 C) -> Stroll to Thermal Zone & Log Fan Check
  useEffect(() => {
    if (fanOn && !prevFanRef.current) {
      executeWalk({
        target: LANDMARKS.fanZone,
        mode: 'inspect_fan',
        note: `fan ${temperature}°C`,
        look: 'up',
        doNotebookInspect: true,
        holdMs: 2800,
        speedPxPerSec: 98,
      });
    }
    prevFanRef.current = fanOn;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fanOn]);

  // 4. REACTIVE: Garage Full -> Guard safely from Upper Curb
  useEffect(() => {
    if (fullFlag && !prevFullRef.current) {
      executeWalk({
        target: LANDMARKS.fullGuard,
        mode: 'guard_full',
        note: 'lot full · 0/8',
        look: 'forward',
        doNotebookInspect: false,
        holdMs: 3200,
        speedPxPerSec: 102,
      });
    }
    prevFullRef.current = fullFlag;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fullFlag]);

  // 5. CALM AUTONOMOUS PATROL LOOP (Checks bays, traffic light, fan & watch post cleanly)
  useEffect(() => {
    const interval = window.setInterval(() => {
      if (Date.now() < busyUntilRef.current) return;
      if (emergRef.current || pendingCrossWalkRef.current) return;

      const step = patrolIndexRef.current++ % 5;
      const currentBays = baysRef.current;
      const occupiedIndices = currentBays
        .map((occ, idx) => (occ ? idx : -1))
        .filter((idx) => idx >= 0);

      if (fullRef.current && step === 0) {
        executeWalk({
          target: LANDMARKS.fullGuard,
          mode: 'guard_full',
          note: 'all bays full',
          look: 'forward',
          doNotebookInspect: false,
          holdMs: 3200,
          speedPxPerSec: 92,
        });
        return;
      }

      if (fanRef.current && step === 1) {
        executeWalk({
          target: LANDMARKS.fanZone,
          mode: 'inspect_fan',
          note: `fan ${tempRef.current}°C`,
          look: 'up',
          doNotebookInspect: true,
          holdMs: 2600,
          speedPxPerSec: 92,
        });
        return;
      }

      if (step === 0) {
        executeWalk({
          target: LANDMARKS.watchPost,
          mode: 'watch_gate',
          note: 'watching entry',
          look: 'down',
          doNotebookInspect: false,
          holdMs: 3600,
          speedPxPerSec: 92,
        });
      } else if (step === 1 && occupiedIndices.length > 0) {
        const pick = occupiedIndices[patrolIndexRef.current % occupiedIndices.length];
        executeWalk({
          target: BAY_INSPECT_POINTS[pick],
          mode: 'inspect_bay',
          note: `P0${pick + 1}`,
          look: pick < 4 ? 'up' : 'down',
          doNotebookInspect: true,
          holdMs: 2600,
          speedPxPerSec: 92,
        });
      } else if (step === 2) {
        executeWalk({
          target: LANDMARKS.signalPost,
          mode: 'inspect_signal',
          note: 'signal 04h',
          look: 'up',
          doNotebookInspect: true,
          holdMs: 2400,
          speedPxPerSec: 92,
        });
      } else if (step === 3) {
        const targetIdx =
          occupiedIndices.length > 0
            ? occupiedIndices[(patrolIndexRef.current + 1) % occupiedIndices.length]
            : patrolIndexRef.current % 4;
        executeWalk({
          target: BAY_INSPECT_POINTS[targetIdx],
          mode: 'inspect_bay',
          note: `sensor P0${targetIdx + 1}`,
          look: targetIdx < 4 ? 'up' : 'down',
          doNotebookInspect: true,
          holdMs: 2600,
          speedPxPerSec: 92,
        });
      } else {
        executeWalk({
          target: LANDMARKS.fanZone,
          mode: 'inspect_fan',
          note: `temp ${tempRef.current}°C`,
          look: 'up',
          doNotebookInspect: true,
          holdMs: 2400,
          speedPxPerSec: 92,
        });
      }
    }, 5800);

    return () => window.clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ============================================================================
  // PROCEDURAL 60FPS SKELETAL KINEMATICS (Walk, Think, Notebook Writing, Blink)
  // ============================================================================
  const isAlert = mode === 'emergency' || mode === 'guard_full';
  const isThinking = !isWalking && subPhase === 'thinking';
  const isWriting = !isWalking && subPhase === 'writing';
  const isGuiding = !isWalking && (mode === 'operate_gate' || (gateOpen && pos.x < 190));

  // Calm human walking cadence (~1.3 steps/sec)
  const stride = animTime * 8.0;
  const legSwing = isWalking ? Math.sin(stride) * 23 : 0;
  const legLiftL = isWalking ? Math.max(0, -Math.cos(stride)) * 3.0 : 0;
  const legLiftR = isWalking ? Math.max(0, Math.cos(stride)) * 3.0 : 0;

  const walkBobY = isWalking ? -Math.abs(Math.sin(stride)) * 3.2 : Math.sin(animTime * 2.1) * 1.0;
  const bodyTilt = isWalking
    ? 4.2 + Math.sin(stride) * 2.0
    : isWriting
    ? 5.5
    : isThinking
    ? -3.0
    : Math.sin(animTime * 1.5) * 1.0;

  // Expressive head motion: tilts up thoughtfully when thinking, nods gently while writing in notebook!
  const headTilt = isThinking
    ? -7 + Math.sin(animTime * 2.2) * 2.5
    : isWriting
    ? 8 + Math.sin(animTime * 6.5) * 2.5
    : isAlert
    ? Math.sin(animTime * 6.5) * 6.0
    : Math.sin(animTime * 1.3) * 2.0;

  // Natural blinking every ~3.4 seconds
  const blinkCycle = animTime % 3.4;
  const eyeScaleY = blinkCycle > 3.26 ? 0.12 : 1;

  // Pupil tracking: glances up-right when thinking, down at notebook when writing!
  const pupilDx = isThinking
    ? 1.5
    : isWriting
    ? -0.8 + Math.sin(animTime * 11) * 0.7
    : isAlert
    ? Math.sin(animTime * 5) * 1.4
    : isWalking
    ? 1.1
    : Math.sin(animTime * 0.9) * 0.8;
  const pupilDy = isThinking
    ? -1.6
    : isWriting
    ? 1.8
    : lookDir === 'up'
    ? -1.3
    : lookDir === 'down'
    ? 1.3
    : 0;

  // Articulated arm angles
  const leftArmAngle = isWalking
    ? -legSwing * 0.85
    : isAlert
    ? -112 + Math.sin(animTime * 8) * 14
    : isWriting
    ? 24 // Holding open notebook steadily in front
    : isThinking
    ? 16 // Holding closed notebook at side
    : -14 + Math.sin(animTime * 1.9) * 5;

  const rightArmAngle = isWalking
    ? legSwing * 0.85
    : isAlert
    ? 112 - Math.sin(animTime * 8) * 14
    : isThinking
    ? -128 + Math.sin(animTime * 2.4) * 4 // Hand raised thoughtfully to chin!
    : isWriting
    ? -46 + Math.sin(animTime * 12) * 9 // Actively scribbling across notebook pages!
    : isGuiding
    ? -66 + Math.sin(animTime * 5.6) * 22
    : -10 + Math.sin(animTime * 1.7) * 4;

  // Tiny pencil tip horizontal scribble oscillation on notebook page
  const penScribbleX = Math.sin(animTime * 13) * 4.5;
  const penScribbleY = Math.cos(animTime * 6.5) * 2.5;

  const eyeColor = isAlert ? '#FF8B7B' : isThinking || isWriting ? '#FDE08D' : '#7CC4FA';
  const wandColor = isAlert ? '#FF8B7B' : isGuiding ? '#7BE3B5' : '#FDE08D';
  const pingPhase = (animTime * 0.85) % 1;

  return (
    <g style={{ pointerEvents: 'none' }}>
      {/* ================================================================
          1. DELICATE, FAINT, PALE DASHED DRY-CHALK FOOTSTEP TRAIL
         ================================================================ */}
      <AnimatePresence>
        {trails.map((tr) => (
          <g key={tr.id} filter="url(#stage-chalk)">
            <motion.path
              d={tr.d}
              stroke="#E8E5DC"
              strokeWidth="1.45"
              strokeDasharray="4 7 1.5 6"
              strokeLinecap="round"
              fill="none"
              initial={{ opacity: 0 }}
              animate={{ opacity: [0.04, 0.3, 0.2, 0] }}
              exit={{ opacity: 0 }}
              transition={{
                duration: tr.durationSec + 4.4,
                times: [0, 0.16, 0.58, 1],
                ease: 'easeOut',
              }}
            />
          </g>
        ))}
      </AnimatePresence>

      {/* ================================================================
          2. PIP-86 — DETAILED 60FPS SKELETAL CHALKBOARD ENGINEER
         ================================================================ */}
      <g transform={`translate(${pos.x.toFixed(1)}, ${pos.y.toFixed(1)})`}>
        {/* Soft ground contact shadow */}
        <ellipse cx="0" cy="4" rx={isWalking ? 12 : 13.5} ry="3" fill="rgba(0,0,0,0.34)" />

        {/* Subtle Handwritten Status Caption Above Pip-86 */}
        <AnimatePresence mode="wait">
          <motion.g
            key={note}
            initial={{ opacity: 0, y: 3 }}
            animate={{ opacity: 0.9, y: 0 }}
            exit={{ opacity: 0, y: -3 }}
            transition={{ duration: 0.22 }}
          >
            <text
              x="0"
              y="-54"
              textAnchor="middle"
              fontFamily="'Patrick Hand', cursive"
              fontSize="11.5"
              fill={
                isAlert
                  ? '#FF8B7B'
                  : mode === 'yielding'
                  ? '#7CC4FA'
                  : isGuiding
                  ? '#7BE3B5'
                  : '#FDE08D'
              }
            >
              {note}
            </text>
          </motion.g>
        </AnimatePresence>

        {/* Expressive Hand-Drawn Chalk Thought Bubbles when THINKING! */}
        <AnimatePresence>
          {isThinking && (
            <motion.g
              key="thought-bubbles"
              initial={{ opacity: 0, scale: 0.7 }}
              animate={{ opacity: 0.92, scale: 1 }}
              exit={{ opacity: 0, scale: 0.7 }}
              transition={{ duration: 0.25 }}
            >
              <circle cx={facingLeft ? -16 : 16} cy="-38" r="2" fill="#FDE08D" />
              <circle cx={facingLeft ? -21 : 21} cy="-44" r="3" fill="#FDE08D" />
              <ellipse
                cx={facingLeft ? -30 : 30}
                cy="-52"
                rx="10"
                ry="7"
                fill="#191D26"
                stroke="#FDE08D"
                strokeWidth="1.5"
                strokeDasharray="3 2"
              />
              <text
                x={facingLeft ? -30 : 30}
                y="-48.5"
                textAnchor="middle"
                fontFamily="'Kalam', cursive"
                fontSize="10"
                fontWeight="700"
                fill="#FDE08D"
              >
                ...
              </text>
            </motion.g>
          )}
        </AnimatePresence>

        {/* Crisp Checkmark Pop on Inspection Complete */}
        <AnimatePresence>
          {showCheck && (
            <motion.g
              key="check-pop"
              initial={{ opacity: 0, y: 4, scale: 0.7 }}
              animate={{ opacity: 1, y: -5, scale: 1 }}
              exit={{ opacity: 0, y: -11 }}
              transition={{ duration: 0.28 }}
            >
              <path
                d="M 18 -36 L 22 -32 L 29 -42"
                stroke="#7BE3B5"
                strokeWidth="2.3"
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
              />
            </motion.g>
          )}
        </AnimatePresence>

        {/* Articulated Character Rig (feet at 0,0; flips naturally left/right) */}
        <g
          transform={`translate(0, ${walkBobY.toFixed(2)}) scale(${facingLeft ? -0.52 : 0.52}, 0.52) translate(-44, -88)`}
        >
          {/* --- ARTICULATED LEGS --- */}
          <g transform={`rotate(${(-legSwing).toFixed(1)} 36 72) translate(0, ${(-legLiftL).toFixed(1)})`}>
            <path
              d="M 36 72 L 34 84 C 31 85.5, 28 85, 27 83.5"
              stroke="#D8D4C9"
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
          <g transform={`rotate(${legSwing.toFixed(1)} 52 72) translate(0, ${(-legLiftR).toFixed(1)})`}>
            <path
              d="M 52 72 L 54 84 C 57 85.5, 60 85, 61 83.5"
              stroke="#F4F1E8"
              strokeWidth="3.3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>

          {/* --- UPPER BODY TORSO GROUP --- */}
          <g transform={`rotate(${bodyTilt.toFixed(2)} 44 68)`}>
            {/* Left Arm */}
            <g transform={`rotate(${leftArmAngle.toFixed(1)} 25 52)`}>
              <path
                d="M 25 52 C 18 57, 15 62, 16 67"
                stroke="#F4F1E8"
                strokeWidth="3"
                strokeLinecap="round"
              />
            </g>

            {/* Hand-Drawn Poncho / Engineer Coat */}
            <path
              d={`M 24 48 C 20 58, ${17 - (isWalking ? Math.sin(stride) * 2.2 : 0)} 69, 19 75 C 31 78, 57 78, 69 75 C 71 69, ${68 - (isWalking ? Math.sin(stride) * 2.2 : 0)} 58, 63 48 C 55 44, 33 44, 24 48 Z`}
              fill="#232937"
              stroke="#F4F1E8"
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M 22 71 C 34 73.5, 54 73.5, 66 71"
              stroke="#7CC4FA"
              strokeWidth="1.7"
              strokeDasharray="4 4"
              strokeLinecap="round"
              opacity="0.72"
            />
            <circle cx="44" cy="54" r="2.4" fill="#FF8B7B" />
            <circle cx="44" cy="60.5" r="2.4" fill="#FDE08D" />
            <circle cx="44" cy="67" r="2.4" fill="#7BE3B5" />

            {/* OPEN TWO-PAGE ENGINEERING NOTEBOOK HELD IN FRONT WHEN WRITING! */}
            {isWriting && (
              <g transform="translate(26, 56)">
                {/* Left & Right open notebook pages */}
                <path
                  d="M 0 3 Q 10 0, 18 4 L 18 22 Q 10 18, 0 21 Z"
                  fill="#171B24"
                  stroke="#F4F1E8"
                  strokeWidth="1.9"
                  strokeLinejoin="round"
                />
                <path
                  d="M 18 4 Q 26 0, 36 3 L 36 21 Q 26 18, 18 22 Z"
                  fill="#1C212C"
                  stroke="#F4F1E8"
                  strokeWidth="1.9"
                  strokeLinejoin="round"
                />
                {/* Tiny chalk lines already scribbled on left page */}
                <path
                  d="M 4 8 L 13 8.5 M 4 12.5 L 14 13 M 4 17 L 11 17"
                  stroke="#7CC4FA"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                />
                {/* Live scribbling lines appearing on right page */}
                <path
                  d={`M 22 9 L ${(28 + penScribbleX * 0.5).toFixed(1)} 9 M 22 13.5 L ${(29 + penScribbleX * 0.6).toFixed(1)} 13.5`}
                  stroke="#FDE08D"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                />
                {/* Moving Chalk Pencil Tip Scribbling Across Page */}
                <g transform={`translate(${(27 + penScribbleX).toFixed(1)}, ${(12 + penScribbleY).toFixed(1)})`}>
                  <path d="M 0 0 L 12 -10" stroke="#FDE08D" strokeWidth="2.6" strokeLinecap="round" />
                  <circle cx="0" cy="0" r="1.4" fill="#F4F1E8" />
                </g>
              </g>
            )}

            {/* Right Arm & Tool (hidden when notebook pencil takes over front focus, or raised to chin when thinking!) */}
            {!isWriting && (
              <g transform={`rotate(${rightArmAngle.toFixed(1)} 63 52)`}>
                <path
                  d="M 63 52 C 70 57, 74 62, 74 67"
                  stroke="#F4F1E8"
                  strokeWidth="3"
                  strokeLinecap="round"
                />
                {!isThinking && (
                  <g>
                    <path d="M 74 67 L 83 50" stroke="#F4F1E8" strokeWidth="2.5" strokeLinecap="round" />
                    <circle cx="84" cy="48" r="3.8" fill={wandColor} />
                    {(isGuiding || isAlert) && (
                      <path
                        d="M 80 41 L 82 37 M 89 43 L 92 40"
                        stroke={wandColor}
                        strokeWidth="1.6"
                        strokeLinecap="round"
                      />
                    )}
                  </g>
                )}
              </g>
            )}

            {/* --- ARTICULATED HEAD GROUP --- */}
            <g transform={`rotate(${headTilt.toFixed(2)} 44 46)`}>
              <path
                d="M 27 33 C 26 23, 33 17, 44 17 C 55 17, 62 23, 61 34 C 60 43, 53 48, 44 48 C 34 48, 28 43, 27 33 Z"
                fill="#14171F"
                stroke="#F4F1E8"
                strokeWidth="2.8"
              />
              {/* Expressive Blinking & Tracking Eyes */}
              <g transform={`translate(38, 34) scale(1, ${eyeScaleY})`}>
                <ellipse cx="0" cy="0" rx="3.7" ry="4.3" fill={eyeColor} />
                <circle cx={pupilDx.toFixed(1)} cy={pupilDy.toFixed(1)} r="1.25" fill="#14171F" />
              </g>
              <g transform={`translate(50, 34) scale(1, ${eyeScaleY})`}>
                <ellipse cx="0" cy="0" rx="3.7" ry="4.3" fill={eyeColor} />
                <circle cx={pupilDx.toFixed(1)} cy={pupilDy.toFixed(1)} r="1.25" fill="#14171F" />
              </g>

              {isAlert ? (
                <circle cx="44" cy="42" r="2.4" stroke="#F4F1E8" strokeWidth="1.8" />
              ) : isThinking ? (
                <path d="M 41 42 L 47 41" stroke="#F4F1E8" strokeWidth="1.8" strokeLinecap="round" />
              ) : (
                <path
                  d="M 41 41.5 Q 44 44, 47 41.5"
                  stroke="#F4F1E8"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                />
              )}

              {isAlert && (
                <text
                  x="68"
                  y="24"
                  fontFamily="'Kalam', cursive"
                  fontSize="17"
                  fontWeight="700"
                  fill="#FF8B7B"
                >
                  ?!
                </text>
              )}

              {/* Engineer Peaked Cap with 'P' Emblem & Live Scanning Ping */}
              <path
                d="M 24 23 C 28 13, 58 13, 63 22 C 65 24, 68 25, 69 27 C 56 24, 32 24, 21 26 C 22 25, 23 24, 24 23 Z"
                fill="#2B3242"
                stroke="#F4F1E8"
                strokeWidth="2.5"
                strokeLinejoin="round"
              />
              <text
                x="44"
                y="21"
                textAnchor="middle"
                fontFamily="'Patrick Hand', cursive"
                fontSize="9.5"
                fontWeight="700"
                fill="#7BE3B5"
              >
                P
              </text>
              <path d="M 44 13 L 44 7.5" stroke="#7CC4FA" strokeWidth="2" strokeLinecap="round" />
              <circle cx="44" cy="6" r="2.6" fill={wandColor} />

              {(isThinking || isWriting) && (
                <circle
                  cx="44"
                  cy="6"
                  r={(4 + pingPhase * 12).toFixed(1)}
                  stroke="#FDE08D"
                  strokeWidth="1.3"
                  strokeOpacity={((1 - pingPhase) * 0.6).toFixed(2)}
                  fill="none"
                />
              )}
            </g>
          </g>
        </g>
      </g>
    </g>
  );
};
