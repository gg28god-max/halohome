"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  CircleHelp,
  Footprints,
  Hand,
  Keyboard,
  MousePointerClick,
  X,
} from "lucide-react";
import { onExploreInteraction } from "@/lib/explore";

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
