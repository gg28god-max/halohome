"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  CircleHelp,
  Footprints,
  Hand,
  Keyboard,
  Map as MapIcon,
  Minus,
  MousePointerClick,
  X,
} from "lucide-react";
import { ROOM_MAP, RoomId, ViewId } from "@/lib/rooms";
import {
  ExploreLevel,
  explorePose,
  onExploreInteraction,
  sendExploreCommand,
} from "@/lib/explore";

/* ──────────────────────────────────────────────────────────────────────────
 * Mini floor plan — top-down plan of the loft (North / -Z up, +X right).
 * SVG user units are metres, so world (x, z) maps 1:1 to (x, y).
 * ────────────────────────────────────────────────────────────────────────── */

const PLAN_VIEWBOX = "-5.05 -4.95 10.1 9.95";

const NORTH_WINDOWS: Array<[number, number]> = [
  [-3.8, -2.6],
  [-0.8, 0.4],
  [2.2, 3.8],
];
const EAST_WINDOWS: Array<[number, number]> = [
  [-3.4, -2.2],
  [-0.4, 0.8],
  [2.6, 4.0],
];

const GROUND_LABELS: Array<{ room: RoomId; x: number; z: number; label: string }> = [
  { room: "studio", x: -2.2, z: -2.75, label: "Living" },
  { room: "kitchen", x: 3.0, z: -2.75, label: "Kitchen" },
  { room: "entry", x: 3.25, z: 3.35, label: "Entry" },
  { room: "bathroom", x: -2.45, z: 3.25, label: "Bath" },
];

interface MiniFloorPlanProps {
  activeRoom: RoomId | null;
  onSelectView: (view: ViewId) => void;
}

export function MiniFloorPlan({ activeRoom, onSelectView }: MiniFloorPlanProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const markerRef = useRef<SVGGElement>(null);
  const [level, setLevel] = useState<ExploreLevel>(explorePose.level);
  const [collapsed, setCollapsed] = useState(false);
  const levelRef = useRef(level);

  // Live "you are here" marker — DOM attribute updates only, no re-render per frame
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const g = markerRef.current;
      if (g) {
        const deg = (-explorePose.yaw * 180) / Math.PI;
        g.setAttribute(
          "transform",
          `translate(${explorePose.x.toFixed(3)} ${explorePose.z.toFixed(3)}) rotate(${deg.toFixed(1)})`
        );
      }
      if (explorePose.level !== levelRef.current) {
        levelRef.current = explorePose.level;
        setLevel(explorePose.level);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [collapsed]);

  const handlePlanClick = (e: React.MouseEvent<SVGSVGElement>) => {
    const svg = svgRef.current;
    if (!svg) return;
    const ctm = svg.getScreenCTM();
    if (!ctm) return;
    const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse());
    const x = Math.max(-4.4, Math.min(4.4, pt.x));
    const z = Math.max(-4.2, Math.min(4.3, pt.y));
    sendExploreCommand({ type: "walkToPlan", x, z });
  };

  const upper = level === "upper";

  if (collapsed) {
    return (
      <button
        type="button"
        onClick={() => setCollapsed(false)}
        className="spatial-matte spatial-pill-btn pointer-events-auto flex h-10 items-center gap-2 rounded-full px-3.5 text-xs font-medium text-white/80 hover:bg-white/14 hover:text-white"
        aria-label="Show floor plan"
      >
        <MapIcon className="h-4 w-4" aria-hidden="true" />
        Floor plan
      </button>
    );
  }

  return (
    <section
      aria-label="Loft floor plan"
      className="spatial-matte pointer-events-auto w-[196px] rounded-2xl p-2.5 sm:w-[212px]"
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <div
          role="group"
          aria-label="Floor level"
          className="flex items-center rounded-full bg-black/25 p-0.5 text-[10.5px] font-medium"
        >
          <button
            type="button"
            onClick={() => sendExploreCommand({ type: "stairs", dir: "down" })}
            aria-pressed={!upper}
            className={`spatial-pill-btn rounded-full px-2.5 py-1 ${
              !upper ? "bg-white/20 text-white" : "text-white/60 hover:text-white"
            }`}
            title={upper ? "Walk downstairs" : "You are on the ground floor"}
          >
            Ground
          </button>
          <button
            type="button"
            onClick={() => sendExploreCommand({ type: "stairs", dir: "up" })}
            aria-pressed={upper}
            className={`spatial-pill-btn rounded-full px-2.5 py-1 ${
              upper ? "bg-white/20 text-white" : "text-white/60 hover:text-white"
            }`}
            title={upper ? "You are on the mezzanine" : "Walk upstairs"}
          >
            Mezzanine
          </button>
        </div>
        <button
          type="button"
          onClick={() => setCollapsed(true)}
          className="spatial-pill-btn flex h-6 w-6 items-center justify-center rounded-full text-white/55 hover:bg-white/12 hover:text-white"
          aria-label="Minimize floor plan"
        >
          <Minus className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      <svg
        ref={svgRef}
        viewBox={PLAN_VIEWBOX}
        className="block aspect-square w-full cursor-crosshair select-none"
        onClick={handlePlanClick}
        role="img"
        aria-label="Click the plan to walk there"
      >
        <defs>
          <radialGradient id="planCone" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="scale(2.1)">
            <stop offset="0" stopColor="#ffd2a6" stopOpacity="0.65" />
            <stop offset="1" stopColor="#ffd2a6" stopOpacity="0" />
          </radialGradient>
          <pattern id="planStairs" width="0.3" height="0.3" patternUnits="userSpaceOnUse">
            <rect width="0.3" height="0.3" fill="rgba(255,255,255,0.05)" />
            <line x1="0" y1="0" x2="0.3" y2="0" stroke="rgba(255,255,255,0.35)" strokeWidth="0.03" />
          </pattern>
          <pattern id="planStairsV" width="0.3" height="0.3" patternUnits="userSpaceOnUse">
            <rect width="0.3" height="0.3" fill="rgba(255,255,255,0.05)" />
            <line x1="0" y1="0" x2="0" y2="0.3" stroke="rgba(255,255,255,0.35)" strokeWidth="0.03" />
          </pattern>
        </defs>

        {/* Floor */}
        <rect x="-4.8" y="-4.6" width="9.6" height="9.2" rx="0.12" fill="rgba(160,120,90,0.16)" />

        {/* Ground-floor rooms (dimmed while upstairs) */}
        <g opacity={upper ? 0.35 : 1}>
          <rect x="1.42" y="-4.36" width="3.21" height="3.18" fill="rgba(140,150,165,0.16)" />
          <rect x="-4.66" y="1.78" width="4.52" height="2.84" fill="rgba(120,140,170,0.16)" />
          {/* Bathroom walls with door gap */}
          <path d="M-4.66 1.72 H-4.01 M-3.08 1.72 H-0.08 V4.62" stroke="rgba(255,255,255,0.55)" strokeWidth="0.09" fill="none" />
          {/* Furniture silhouettes */}
          <rect x="2.54" y="-0.93" width="0.79" height="3.08" rx="0.05" fill="rgba(255,255,255,0.14)" />
          <rect x="-0.81" y="-4.18" width="1.23" height="2.6" rx="0.12" fill="rgba(255,255,255,0.12)" />
          <rect x="-2.57" y="-4.09" width="1.67" height="2.52" rx="0.05" fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="0.04" />
          <rect x="-4.62" y="-3.3" width="0.12" height="1.4" fill="rgba(255,255,255,0.4)" />
          {/* Stairs */}
          <rect x="1.08" y="3.37" width="0.9" height="1.04" fill="url(#planStairsV)" />
          <rect x="0.0" y="3.22" width="1.08" height="1.4" fill="rgba(255,255,255,0.08)" />
          <rect x="0.02" y="-0.27" width="1.04" height="3.32" fill="url(#planStairs)" />
        </g>

        {/* Mezzanine deck */}
        <path
          d="M-4.66 -1.32 H1.24 V4.62 H-4.66 Z"
          fill={upper ? "rgba(185,140,100,0.32)" : "none"}
          stroke={upper ? "rgba(255,226,196,0.75)" : "rgba(255,226,196,0.4)"}
          strokeWidth="0.06"
          strokeDasharray={upper ? undefined : "0.22 0.16"}
        />
        {upper && (
          <>
            <rect x="-0.05" y="-0.3" width="1.15" height="2.0" fill="rgba(20,20,24,0.65)" />
            <rect x="-2.74" y="-0.74" width="2.03" height="2.35" rx="0.1" fill="rgba(255,255,255,0.2)" />
          </>
        )}

        {/* Exterior walls + windows */}
        <rect x="-4.8" y="-4.6" width="9.6" height="9.2" rx="0.12" fill="none" stroke="rgba(255,255,255,0.7)" strokeWidth="0.12" />
        {NORTH_WINDOWS.map(([a, b]) => (
          <line key={`n${a}`} x1={a} y1="-4.6" x2={b} y2="-4.6" stroke="#bfe0ff" strokeWidth="0.16" strokeOpacity="0.85" />
        ))}
        {EAST_WINDOWS.map(([a, b]) => (
          <line key={`e${a}`} x1="4.8" y1={a} x2="4.8" y2={b} stroke="#bfe0ff" strokeWidth="0.16" strokeOpacity="0.85" />
        ))}
        {/* Entry door */}
        <line x1="2.64" y1="4.6" x2="3.56" y2="4.6" stroke="#ffb57a" strokeWidth="0.18" />

        {/* Room labels — click to fly there */}
        {!upper &&
          GROUND_LABELS.map((l) => {
            const active = activeRoom === l.room;
            return (
              <g
                key={l.room}
                className="cursor-pointer"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectView(l.room);
                }}
                role="button"
                aria-label={`Go to ${ROOM_MAP[l.room].name}`}
              >
                <rect
                  x={l.x - 1.05}
                  y={l.z - 0.36}
                  width="2.1"
                  height="0.72"
                  rx="0.36"
                  fill={active ? "rgba(255,255,255,0.85)" : "rgba(10,12,16,0.55)"}
                  stroke="rgba(255,255,255,0.25)"
                  strokeWidth="0.03"
                />
                <text
                  x={l.x}
                  y={l.z + 0.17}
                  textAnchor="middle"
                  fontSize="0.46"
                  fontWeight="600"
                  fill={active ? "#14161b" : "rgba(255,255,255,0.9)"}
                >
                  {l.label}
                </text>
              </g>
            );
          })}
        {upper && (
          <g
            className="cursor-pointer"
            onClick={(e) => {
              e.stopPropagation();
              onSelectView("mezzanine");
            }}
            role="button"
            aria-label="Go to Mezzanine"
          >
            <rect x="-3.25" y="2.35" width="2.6" height="0.72" rx="0.36" fill="rgba(255,255,255,0.85)" />
            <text x="-1.95" y="2.88" textAnchor="middle" fontSize="0.46" fontWeight="600" fill="#14161b">
              Mezzanine
            </text>
          </g>
        )}

        {/* You are here */}
        <g ref={markerRef} pointerEvents="none">
          <path d="M0 0 L-1.05 -1.85 A2.1 2.1 0 0 1 1.05 -1.85 Z" fill="url(#planCone)" />
          <circle r="0.36" fill="rgba(255,159,84,0.28)" />
          <circle r="0.2" fill="#ffaa62" stroke="#fff" strokeWidth="0.07" />
        </g>
      </svg>

      <p className="mt-1.5 text-center text-[10px] text-white/45">
        Click the plan to walk there
      </p>
    </section>
  );
}

/* ──────────────────────────────────────────────────────────────────────────
 * First-visit hint card
 * ────────────────────────────────────────────────────────────────────────── */

const HINT_KEY = "halohome.exploreHint.v1";

export function useExploreHint() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    try {
      if (!window.localStorage.getItem(HINT_KEY)) setOpen(true);
    } catch {
      setOpen(true);
    }
  }, []);
  const dismiss = () => {
    setOpen(false);
    try {
      window.localStorage.setItem(HINT_KEY, "1");
    } catch {
      /* private mode */
    }
  };
  return { open, show: () => setOpen(true), dismiss };
}

export function ExploreHint({ onDismiss }: { onDismiss: () => void }) {
  const [leaving, setLeaving] = useState(false);
  const dismissRef = useRef(onDismiss);
  dismissRef.current = onDismiss;

  // Fade out shortly after the visitor starts moving, or after a while
  useEffect(() => {
    let t: ReturnType<typeof setTimeout> | undefined;
    const close = (delay: number) => {
      if (t) return;
      t = setTimeout(() => {
        setLeaving(true);
        setTimeout(() => dismissRef.current(), 260);
      }, delay);
    };
    const off = onExploreInteraction(() => close(2600));
    const idle = setTimeout(() => close(0), 16000);
    return () => {
      off();
      clearTimeout(idle);
      if (t) clearTimeout(t);
    };
  }, []);

  const items = [
    { icon: <Footprints className="h-4 w-4" aria-hidden="true" />, title: "Scroll", text: "walk forward / back" },
    { icon: <Hand className="h-4 w-4" aria-hidden="true" />, title: "Drag", text: "look around" },
    { icon: <MousePointerClick className="h-4 w-4" aria-hidden="true" />, title: "Click floor", text: "go there" },
    { icon: <Keyboard className="h-4 w-4" aria-hidden="true" />, title: "WASD / ↑↓←→", text: "move & turn" },
  ];

  return (
    <div
      role="dialog"
      aria-label="How to explore the loft"
      className={`spatial-matte-panel pointer-events-auto relative rounded-2xl px-4 py-3 transition-all duration-300 ${
        leaving ? "translate-y-2 opacity-0" : "translate-y-0 opacity-100"
      }`}
    >
      <button
        type="button"
        onClick={() => {
          setLeaving(true);
          setTimeout(() => dismissRef.current(), 200);
        }}
        className="spatial-pill-btn absolute top-2 right-2 flex h-6 w-6 items-center justify-center rounded-full text-white/55 hover:bg-white/12 hover:text-white"
        aria-label="Dismiss navigation tips"
      >
        <X className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
      <p className="mb-2.5 pr-6 text-[11px] font-semibold tracking-wide text-white/60 uppercase">
        Explore the loft
      </p>
      <ul className="grid grid-cols-2 gap-x-5 gap-y-2.5 sm:grid-cols-4">
        {items.map((it) => (
          <li key={it.title} className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/10 text-[#ffd2a6]">
              {it.icon}
            </span>
            <span className="leading-tight">
              <span className="block text-xs font-semibold text-white">{it.title}</span>
              <span className="block text-[11px] text-white/60">{it.text}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ExploreHelpButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="spatial-matte spatial-pill-btn pointer-events-auto flex h-9 w-9 items-center justify-center rounded-full text-white/75 hover:bg-white/14 hover:text-white"
      aria-label="How to explore"
      title="How to explore"
    >
      <CircleHelp className="h-4 w-4" aria-hidden="true" />
    </button>
  );
}
