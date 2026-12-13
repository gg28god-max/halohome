"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Bath,
  BedDouble,
  Blinds,
  Bot,
  Coffee,
  Compass,
  DoorClosed,
  DoorOpen,
  Droplets,
  Eye,
  EyeOff,
  Flame,
  Gauge,
  Leaf,
  LightbulbOff,
  Lock,
  LockOpen,
  Minus,
  Moon,
  Plus,
  Power,
  SlidersHorizontal,
  Snowflake,
  Sofa,
  Sparkles,
  Sun,
  Sunset,
  Thermometer,
  Tv,
  Zap,
} from "lucide-react";
import {
  MOODS,
  MoodId,
  QualityTier,
  ROOM_MAP,
  ROOMS,
  RoomId,
  ViewId,
} from "@/lib/rooms";
import {
  getDeviceCardData,
  InteractivePropInfo,
  PropActionId,
} from "@/lib/interactions";
import {
  ClimateMode,
  HomeTelemetry,
  SMART_SCENES,
  SmartHomeState,
  SmartSceneId,
} from "@/lib/smarthome";
import {
  ExploreHelpButton,
  ExploreHint,
  MiniFloorPlan,
  useExploreHint,
} from "@/components/ExploreUI";

export interface SpatialHUDProps {
  activeView: ViewId;
  /** Room the visitor has walked into (explore mode), if any. */
  exploreZone?: RoomId | null;
  focusedDevice: PropActionId | null;
  onSelectView: (view: ViewId) => void;
  onExitDeviceFocus: () => void;
  onTriggerFocusedAction: () => void;
  home: SmartHomeState;
  telemetry: HomeTelemetry;
  onSelectMood: (mood: MoodId) => void;
  onSelectScene: (scene: SmartSceneId) => void;
  onAdjustTemp: (delta: number) => void;
  onSetClimateMode: (mode: ClimateMode) => void;
  onToggleEntryLock: () => void;
  onToggleBathroomDoor: () => void;
  onToggleTvPower: () => void;
  onToggleRoomba: () => void;
  onToggleHumidifier: () => void;
  onSetShadesClosed: (pct: number) => void;
  onAllLightsOff: () => void;
  quality: QualityTier;
  onSelectQuality: (q: QualityTier) => void;
  idleDrift: boolean;
  onToggleIdleDrift: () => void;
  onResetCamera: () => void;
  hoveredProp: InteractivePropInfo | null;
  propToast: string | null;
}

export default function SpatialHUD({
  activeView,
  exploreZone = null,
  focusedDevice,
  onSelectView,
  onExitDeviceFocus,
  onTriggerFocusedAction,
  home,
  telemetry,
  onSelectMood,
  onSelectScene,
  onAdjustTemp,
  onSetClimateMode,
  onToggleEntryLock,
  onToggleBathroomDoor,
  onToggleTvPower,
  onToggleRoomba,
  onToggleHumidifier,
  onSetShadesClosed,
  onAllLightsOff,
  quality,
  onSelectQuality,
  idleDrift,
  onToggleIdleDrift,
  onResetCamera,
  hoveredProp,
  propToast,
}: SpatialHUDProps) {
  const [zenMode, setZenMode] = useState(false);
  const [scenesMenuOpen, setScenesMenuOpen] = useState(false);
  const [displayMenuOpen, setDisplayMenuOpen] = useState(false);

  const scenesPopoverRef = useRef<HTMLDivElement>(null);
  const displayPopoverRef = useRef<HTMLDivElement>(null);

  // Close popovers on outside click
  useEffect(() => {
    function handlePointerDown(e: PointerEvent) {
      if (
        scenesMenuOpen &&
        scenesPopoverRef.current &&
        !scenesPopoverRef.current.contains(e.target as Node)
      ) {
        setScenesMenuOpen(false);
      }
      if (
        displayMenuOpen &&
        displayPopoverRef.current &&
        !displayPopoverRef.current.contains(e.target as Node)
      ) {
        setDisplayMenuOpen(false);
      }
    }
    window.addEventListener("pointerdown", handlePointerDown);
    return () => window.removeEventListener("pointerdown", handlePointerDown);
  }, [scenesMenuOpen, displayMenuOpen]);

  // Keyboard shortcuts
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.key === "Escape") {
        if (focusedDevice) {
          onExitDeviceFocus();
        } else {
          setScenesMenuOpen(false);
          setDisplayMenuOpen(false);
        }
        return;
      }

      if (e.key === "1") {
        onSelectView("studio");
      } else if (e.key === "2") {
        onSelectView("kitchen");
      } else if (e.key === "3") {
        onSelectView("mezzanine");
      } else if (e.key === "4") {
        onSelectView("entry");
      } else if (e.key === "5") {
        onSelectView("bathroom");
      } else if (e.key.toLowerCase() === "h") {
        setZenMode((z) => !z);
      } else if (e.key.toLowerCase() === "r") {
        onResetCamera();
      } else if (e.key.toLowerCase() === "m") {
        const idx = MOODS.findIndex((m) => m.id === home.mood);
        const next = MOODS[(idx + 1) % MOODS.length];
        onSelectMood(next.id);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [focusedDevice, home.mood, onExitDeviceFocus, onResetCamera, onSelectMood, onSelectView]);

  const hint = useExploreHint();
  // The HUD follows the room you walked into, not only the last tab clicked
  const displayView: ViewId =
    activeView !== "overview" && exploreZone ? exploreZone : activeView;
  const currentRoom = ROOM_MAP[displayView];
  const exploreUiVisible = activeView !== "overview" && !focusedDevice;
  const focusedDeviceData = focusedDevice
    ? getDeviceCardData(focusedDevice, home)
    : null;
  const activeSceneMeta = SMART_SCENES.find((s) => s.id === home.activeScene);

  const roomIcon = (id: RoomId) => {
    switch (id) {
      case "studio":
        return <Sofa className="h-3.5 w-3.5" aria-hidden="true" />;
      case "kitchen":
        return <Coffee className="h-3.5 w-3.5" aria-hidden="true" />;
      case "mezzanine":
        return <BedDouble className="h-3.5 w-3.5" aria-hidden="true" />;
      case "entry":
        return <DoorClosed className="h-3.5 w-3.5" aria-hidden="true" />;
      case "bathroom":
        return <Bath className="h-3.5 w-3.5" aria-hidden="true" />;
    }
  };

  const moodIcon = (id: MoodId) => {
    switch (id) {
      case "day":
        return <Sun className="h-3.5 w-3.5" aria-hidden="true" />;
      case "golden":
        return <Sunset className="h-3.5 w-3.5" aria-hidden="true" />;
      case "night":
        return <Moon className="h-3.5 w-3.5" aria-hidden="true" />;
    }
  };

  if (zenMode) {
    return (
      <div className="pointer-events-none fixed inset-0 z-20 flex items-start justify-end gap-2 p-5">
        {focusedDevice && (
          <button
            type="button"
            onClick={onExitDeviceFocus}
            className="spatial-matte spatial-pill-btn pointer-events-auto flex items-center gap-2 rounded-full px-3.5 py-2 text-xs font-medium text-white/90 hover:bg-white/15 hover:text-white"
            aria-label={`Back to ${currentRoom.name}`}
            title="Exit device focus (Esc)"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to {currentRoom.name}</span>
          </button>
        )}
        <button
          type="button"
          onClick={() => setZenMode(false)}
          className="spatial-matte spatial-pill-btn pointer-events-auto flex items-center gap-2 rounded-full px-3.5 py-2 text-xs font-medium text-white/85 hover:bg-white/15 hover:text-white"
          aria-label="Show HaloHome HUD"
          title="Show HUD (H)"
        >
          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Show HUD</span>
        </button>
      </div>
    );
  }

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-4 sm:p-6">
      {/* TOP BAR */}
      <header className="flex items-start justify-between gap-4">
        {/* Top-Left: HaloHome Brand & Active Room / Scene Badge */}
        <div className="flex flex-col gap-2">
          <div className="spatial-matte pointer-events-auto flex items-center gap-3 rounded-full px-4 py-2">
            <div className="flex items-center gap-2">
              <span
                className="h-2 w-2 rounded-full bg-emerald-300/90 shadow-[0_0_10px_rgba(110,231,183,0.75)]"
                aria-hidden="true"
              />
              <span className="text-xs font-semibold tracking-wide text-white/95">
                HaloHome
              </span>
            </div>
            <span className="h-3.5 w-px bg-white/15" aria-hidden="true" />
            <div className="flex items-baseline gap-2">
              <span className="text-xs font-medium text-white/90">
                {currentRoom.name}
              </span>
              <span className="hidden text-[11px] text-white/55 md:inline">
                {activeSceneMeta
                  ? `${activeSceneMeta.label} Scene · ${telemetry.activeDevices} active`
                  : `${telemetry.activeDevices} active devices`}
              </span>
            </div>
          </div>
        </div>

        {/* Top-Right: Live Telemetry & Scenes Pill + Display + Recenter + Zen */}
        <div className="flex items-center gap-2">
          {/* HaloHome Live Telemetry & Scenes Control */}
          <div ref={scenesPopoverRef} className="relative pointer-events-auto">
            <div className="spatial-matte flex items-center gap-1 rounded-full p-1 pl-3.5">
              {/* Live Indoor Temp */}
              <div
                className="flex items-center gap-1 pr-2 font-mono text-xs text-white/90 tabular-nums"
                title="Indoor Climate"
              >
                <Thermometer
                  className="h-3.5 w-3.5 text-amber-200/80"
                  aria-hidden="true"
                />
                <span>{home.climate.targetTemp}°F</span>
              </div>

              <span className="h-3.5 w-px bg-white/15" aria-hidden="true" />

              {/* Live Wattage */}
              <div
                className="flex items-center gap-1 px-2 font-mono text-xs text-white/85 tabular-nums"
                title="Live Loft Power Draw"
              >
                <Zap
                  className="h-3.5 w-3.5 text-sky-200/80"
                  aria-hidden="true"
                />
                <span>{telemetry.totalWatts}W</span>
              </div>

              {/* Front Entry Smart Lock Quick Toggle */}
              <button
                type="button"
                onClick={onToggleEntryLock}
                className={`spatial-pill-btn flex h-7 w-7 items-center justify-center rounded-full ${
                  home.security.entryLocked
                    ? "bg-emerald-400/15 text-emerald-200 hover:bg-emerald-400/25"
                    : "bg-amber-400/20 text-amber-200 hover:bg-amber-400/30"
                }`}
                aria-label={
                  home.security.entryLocked
                    ? "Unlock front entry door"
                    : "Lock front entry door"
                }
                title={
                  home.security.entryLocked
                    ? "Entry Locked (click to unlock)"
                    : "Entry Unlocked (click to lock)"
                }
              >
                {home.security.entryLocked ? (
                  <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <LockOpen className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>

              {/* Smart Scenes & Home Controls Popover Toggle */}
              <button
                type="button"
                onClick={() => {
                  setScenesMenuOpen((o) => !o);
                  setDisplayMenuOpen(false);
                }}
                className={`spatial-pill-btn flex h-7 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium ${
                  scenesMenuOpen
                    ? "bg-white/22 text-white"
                    : "bg-white/12 text-white/90 hover:bg-white/20"
                }`}
                aria-label="Open HaloHome scenes and quick controls"
                aria-expanded={scenesMenuOpen}
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Scenes</span>
                <SlidersHorizontal
                  className="h-3 w-3 opacity-70"
                  aria-hidden="true"
                />
              </button>
            </div>

            {scenesMenuOpen && (
              <div className="spatial-matte-panel absolute top-full right-0 mt-2.5 w-80 rounded-2xl p-4">
                <div className="mb-2.5 flex items-center justify-between">
                  <span className="text-[11px] font-medium tracking-wider text-white/55 uppercase">
                    Automation Scenes
                  </span>
                  <span className="font-mono text-[10px] text-white/50">
                    {telemetry.activeDevices} devices · {telemetry.totalWatts}W
                  </span>
                </div>

                {/* 6 One-Tap Smart Scenes */}
                <div className="grid grid-cols-3 gap-1.5">
                  {SMART_SCENES.map((scene) => {
                    const active = scene.id === home.activeScene;
                    return (
                      <button
                        key={scene.id}
                        type="button"
                        onClick={() => onSelectScene(scene.id)}
                        className={`spatial-pill-btn rounded-xl px-2.5 py-2 text-left text-xs font-medium ${
                          active
                            ? "bg-white/22 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.22)]"
                            : "bg-white/6 text-white/75 hover:bg-white/14 hover:text-white"
                        }`}
                        title={scene.tagline}
                      >
                        {scene.label}
                      </button>
                    );
                  })}
                </div>

                {/* Climate Strip */}
                <div className="mt-3.5 border-t border-white/10 pt-3">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-[11px] font-medium tracking-wider text-white/55 uppercase">
                      Climate · {home.climate.humidity}% RH
                    </span>
                    <div className="flex items-center gap-1">
                      {(
                        [
                          { id: "eco", icon: Leaf, label: "Eco" },
                          { id: "cool", icon: Snowflake, label: "Cool" },
                          { id: "heat", icon: Flame, label: "Heat" },
                        ] as const
                      ).map((m) => {
                        const Icon = m.icon;
                        const active = home.climate.mode === m.id;
                        return (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => onSetClimateMode(m.id)}
                            className={`spatial-pill-btn flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium ${
                              active
                                ? "bg-white/22 text-white"
                                : "bg-white/6 text-white/60 hover:bg-white/14 hover:text-white"
                            }`}
                          >
                            <Icon className="h-2.5 w-2.5" aria-hidden="true" />
                            <span>{m.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex items-center justify-between rounded-xl bg-white/6 px-3 py-2">
                    <button
                      type="button"
                      onClick={() => onAdjustTemp(-1)}
                      className="spatial-pill-btn flex h-7 w-7 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20"
                      aria-label="Decrease target temperature"
                    >
                      <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <div className="text-center">
                      <div className="font-mono text-lg font-medium text-white tabular-nums">
                        {home.climate.targetTemp}°F
                      </div>
                      <div className="text-[10px] text-white/45">
                        Target Temperature
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onAdjustTemp(1)}
                      className="spatial-pill-btn flex h-7 w-7 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20"
                      aria-label="Increase target temperature"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {/* Motorized Window Shades Control */}
                <div className="mt-3.5 border-t border-white/10 pt-3">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-[11px] font-medium tracking-wider text-white/55 uppercase">
                      <Blinds className="h-3.5 w-3.5 text-amber-200/80" aria-hidden="true" />
                      <span>Window Shades</span>
                    </span>
                    <span className="font-mono text-[10px] text-white/75 tabular-nums">
                      {home.shadesClosed === 0
                        ? "Open · 0%"
                        : home.shadesClosed === 100
                          ? "Closed · 100%"
                          : `${home.shadesClosed}% closed`}
                    </span>
                  </div>

                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={home.shadesClosed}
                    onChange={(e) =>
                      onSetShadesClosed(parseInt(e.target.value, 10))
                    }
                    className="matte-slider w-full"
                    aria-label="Motorized window shades position"
                  />

                  <div className="mt-2 grid grid-cols-3 gap-1.5">
                    {[
                      { label: "Open", val: 0 },
                      { label: "50%", val: 50 },
                      { label: "Closed", val: 100 },
                    ].map((opt) => (
                      <button
                        key={opt.label}
                        type="button"
                        onClick={() => onSetShadesClosed(opt.val)}
                        className={`spatial-pill-btn rounded-lg py-1 text-[10px] font-medium ${
                          home.shadesClosed === opt.val
                            ? "bg-white/22 text-white"
                            : "bg-white/6 text-white/65 hover:bg-white/14 hover:text-white"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Quick Home Toggles */}
                <div className="mt-3.5 grid grid-cols-2 gap-1.5 border-t border-white/10 pt-3">
                  <button
                    type="button"
                    onClick={onToggleTvPower}
                    className={`spatial-pill-btn flex items-center justify-between rounded-xl px-3 py-2 text-xs font-medium ${
                      home.tvPower
                        ? "bg-white/16 text-white"
                        : "bg-white/5 text-white/60 hover:bg-white/12 hover:text-white"
                    }`}
                  >
                    <span className="flex items-center gap-1.5">
                      <Tv className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>OLED TV</span>
                    </span>
                    <Power className="h-3 w-3 opacity-70" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    onClick={onToggleBathroomDoor}
                    className={`spatial-pill-btn flex items-center justify-between rounded-xl px-3 py-2 text-xs font-medium ${
                      home.security.bathroomDoorOpen
                        ? "bg-white/16 text-white"
                        : "bg-white/5 text-white/60 hover:bg-white/12 hover:text-white"
                    }`}
                  >
                    <span className="flex items-center gap-1.5">
                      <DoorOpen className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Bath Door</span>
                    </span>
                    <span className="text-[10px] opacity-70">
                      {home.security.bathroomDoorOpen ? "Open" : "Shut"}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={onToggleEntryLock}
                    className={`spatial-pill-btn flex items-center justify-between rounded-xl px-3 py-2 text-xs font-medium ${
                      home.security.entryLocked
                        ? "bg-emerald-400/14 text-emerald-100"
                        : "bg-amber-400/18 text-amber-100"
                    }`}
                  >
                    <span className="flex items-center gap-1.5">
                      {home.security.entryLocked ? (
                        <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <LockOpen className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      <span>Entry</span>
                    </span>
                    <span className="text-[10px] opacity-80">
                      {home.security.entryLocked ? "Locked" : "Open"}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={onAllLightsOff}
                    className="spatial-pill-btn flex items-center justify-between rounded-xl bg-white/5 px-3 py-2 text-xs font-medium text-white/75 hover:bg-white/14 hover:text-white"
                  >
                    <span className="flex items-center gap-1.5">
                      <LightbulbOff className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Lights Off</span>
                    </span>
                    <span className="text-[10px] opacity-60">All</span>
                  </button>
                  <button
                    type="button"
                    onClick={onToggleRoomba}
                    className={`spatial-pill-btn col-span-2 flex items-center justify-between rounded-xl px-3 py-2 text-xs font-medium ${
                      home.appliances.robotVacuum
                        ? "bg-amber-400/20 text-amber-100"
                        : "bg-white/5 text-white/75 hover:bg-white/14 hover:text-white"
                    }`}
                  >
                    <span className="flex items-center gap-1.5">
                      <Bot className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Halo Bot S9 Vacuum</span>
                    </span>
                    <span className="text-[10px] opacity-80">
                      {home.appliances.robotVacuum ? "Cleaning · 45W" : "Docked · 100%"}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={onToggleHumidifier}
                    className={`spatial-pill-btn col-span-2 flex items-center justify-between rounded-xl px-3 py-2 text-xs font-medium ${
                      home.appliances.humidifier
                        ? "bg-sky-400/20 text-sky-100"
                        : "bg-white/5 text-white/75 hover:bg-white/14 hover:text-white"
                    }`}
                  >
                    <span className="flex items-center gap-1.5">
                      <Droplets className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Halo Mist Humidifier</span>
                    </span>
                    <span className="text-[10px] opacity-80">
                      {home.appliances.humidifier
                        ? `Misting · ${home.climate.humidity}% RH`
                        : "Standby · 1W"}
                    </span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Display & Performance Quality Popover */}
          <div ref={displayPopoverRef} className="relative pointer-events-auto">
            <button
              type="button"
              onClick={() => {
                setDisplayMenuOpen((o) => !o);
                setScenesMenuOpen(false);
              }}
              className={`spatial-matte spatial-pill-btn flex h-9 w-9 items-center justify-center rounded-full ${
                displayMenuOpen
                  ? "bg-white/22 text-white"
                  : "text-white/75 hover:bg-white/14 hover:text-white"
              }`}
              aria-label="Graphics quality and camera drift settings"
              aria-expanded={displayMenuOpen}
              title="Display & Quality"
            >
              <Gauge className="h-4 w-4" aria-hidden="true" />
            </button>

            {displayMenuOpen && (
              <div className="spatial-matte-panel absolute top-full right-0 mt-2.5 w-64 rounded-2xl p-4">
                <div className="mb-2 text-[11px] font-medium tracking-wider text-white/55 uppercase">
                  Render Quality
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: "perf", label: "Perf" },
                      { id: "balanced", label: "Balanced" },
                      { id: "high", label: "High" },
                    ] as Array<{ id: QualityTier; label: string }>
                  ).map((tier) => {
                    const active = tier.id === quality;
                    return (
                      <button
                        key={tier.id}
                        type="button"
                        onClick={() => onSelectQuality(tier.id)}
                        className={`spatial-pill-btn rounded-xl px-2 py-1.5 text-[11px] font-medium ${
                          active
                            ? "bg-white/20 text-white"
                            : "bg-white/6 text-white/70 hover:bg-white/12 hover:text-white"
                        }`}
                      >
                        {tier.label}
                      </button>
                    );
                  })}
                </div>
                <p className="mt-2 text-[11px] text-white/45">
                  {quality === "perf"
                    ? "1× resolution, shadows & AO off for max FPS."
                    : quality === "high"
                      ? "Retina 2× DPR, 2048px shadows & denoised N8AO."
                      : "1.5× DPR, 2048px shadows & fast N8AO (recommended)."}
                </p>

                <div className="mt-3.5 flex items-center justify-between border-t border-white/10 pt-3">
                  <div>
                    <div className="text-xs font-medium text-white/90">
                      Idle Camera Drift
                    </div>
                    <div className="text-[10px] text-white/50">
                      Gentle breathing motion
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={idleDrift}
                    onClick={onToggleIdleDrift}
                    className={`spatial-pill-btn relative h-6 w-10 rounded-full p-0.5 ${
                      idleDrift ? "bg-emerald-300/60" : "bg-white/14"
                    }`}
                  >
                    <span
                      className={`block h-5 w-5 rounded-full bg-white shadow transition-transform duration-200 ${
                        idleDrift ? "translate-x-4" : "translate-x-0"
                      }`}
                    />
                  </button>
                </div>
              </div>
            )}
          </div>

          <ExploreHelpButton onClick={hint.show} />

          {/* Recenter Camera */}
          <button
            type="button"
            onClick={onResetCamera}
            className="spatial-matte spatial-pill-btn pointer-events-auto flex h-9 w-9 items-center justify-center rounded-full text-white/75 hover:bg-white/14 hover:text-white"
            aria-label="Recenter room camera"
            title="Recenter camera (R)"
          >
            <Compass className="h-4 w-4" aria-hidden="true" />
          </button>

          {/* Zen Mode Toggle */}
          <button
            type="button"
            onClick={() => setZenMode(true)}
            className="spatial-matte spatial-pill-btn pointer-events-auto flex h-9 w-9 items-center justify-center rounded-full text-white/75 hover:bg-white/14 hover:text-white"
            aria-label="Hide HUD for Zen mode"
            title="Zen mode (H)"
          >
            <EyeOff className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* BOTTOM SPATIAL DOCK */}
      <footer className="relative flex flex-col items-center justify-end gap-2.5">
        {/* Floating Device Focus Control Bar when zoomed into a smart device */}
        {focusedDevice && focusedDeviceData && (
          <div
            role="region"
            aria-label={`${focusedDeviceData.title} focus controls`}
            className="spatial-matte pointer-events-auto flex flex-wrap items-center justify-center gap-2 rounded-full border border-[#ffaa62]/30 px-2 py-1.5 shadow-[0_12px_36px_rgba(0,0,0,0.45)]"
          >
            {/* Primary Exit Button */}
            <button
              type="button"
              onClick={onExitDeviceFocus}
              className="spatial-pill-btn flex items-center gap-1.5 rounded-full bg-white/12 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/22"
              aria-label={`Back to ${currentRoom.name}`}
              title="Exit close-up view (Esc)"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Back to {currentRoom.name}</span>
              <kbd className="ml-0.5 hidden rounded bg-white/12 px-1.5 py-0.5 font-mono text-[10px] text-white/65 sm:inline">
                Esc
              </kbd>
            </button>

            <span
              className="hidden h-4 w-px bg-white/15 sm:block"
              aria-hidden="true"
            />

            {/* Live Device Status Readout */}
            <div className="flex items-center gap-2 px-1.5 text-xs">
              <span
                className={`h-2 w-2 shrink-0 rounded-full ${
                  focusedDeviceData.active
                    ? "bg-emerald-300 shadow-[0_0_8px_rgba(110,231,183,0.85)]"
                    : "bg-white/30"
                }`}
                aria-hidden="true"
              />
              <span className="font-semibold text-white/95">
                {focusedDeviceData.title}
              </span>
              <span className="hidden text-white/35 sm:inline">·</span>
              <span className="hidden text-white/70 sm:inline">
                {focusedDeviceData.status}
              </span>
              <span className="rounded-full bg-white/8 px-2 py-0.5 font-mono text-[11px] text-white/85 tabular-nums">
                {focusedDeviceData.metric}
              </span>
            </div>

            {/* Direct Tactile Action Button */}
            <button
              type="button"
              onClick={onTriggerFocusedAction}
              className="spatial-pill-btn flex items-center gap-1.5 rounded-full border border-[#ffaa62]/45 bg-[#ff9f54]/22 px-3.5 py-1.5 text-xs font-semibold text-[#ffd7b3] hover:bg-[#ff9f54]/34 hover:text-white"
              aria-label={`${focusedDeviceData.title}: ${focusedDeviceData.shortAction}`}
            >
              <span>{focusedDeviceData.shortAction}</span>
            </button>
          </div>
        )}

        {/* Whisper-quiet Clear Matte pill for 3D prop hover / click confirmation */}
        {!focusedDevice && (propToast || hoveredProp) && (
          <div
            role="status"
            aria-live="polite"
            className="spatial-matte pointer-events-none flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs text-white/90"
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                propToast
                  ? "bg-emerald-300 shadow-[0_0_8px_rgba(110,231,183,0.75)]"
                  : "bg-amber-200/90"
              }`}
              aria-hidden="true"
            />
            {propToast ? (
              <span className="font-medium">{propToast}</span>
            ) : hoveredProp ? (
              <>
                <span className="font-medium text-white">
                  {hoveredProp.label}
                </span>
                <span className="text-white/40">·</span>
                <span className="text-white/65">{hoveredProp.hint}</span>
              </>
            ) : null}
          </div>
        )}

        <nav
          aria-label="HaloHome controls"
          className="spatial-matte pointer-events-auto flex flex-wrap items-center justify-center gap-1.5 rounded-full p-1.5"
        >
          {/* Room Segmented Switcher */}
          <div
            className="flex items-center gap-1"
            role="tablist"
            aria-label="Loft rooms"
          >
            {ROOMS.map((room) => {
              const active = room.id === displayView;
              return (
                <button
                  key={room.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onSelectView(room.id as RoomId)}
                  className={`spatial-pill-btn flex items-center gap-1.5 rounded-full px-3 py-2 text-xs font-medium ${
                    active
                      ? "bg-white/20 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.22)]"
                      : "text-white/70 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  {roomIcon(room.id as RoomId)}
                  <span>{room.name}</span>
                  <kbd className="hidden rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] text-white/55 md:inline">
                    {room.keyHint}
                  </kbd>
                </button>
              );
            })}
          </div>

          <span
            className="mx-1 hidden h-5 w-px bg-white/15 sm:block"
            aria-hidden="true"
          />

          {/* Time-of-Day Lighting Mood Selector */}
          <div
            className="flex items-center gap-0.5"
            role="group"
            aria-label="Time of day lighting"
          >
            {MOODS.map((m) => {
              const active = m.id === home.mood;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onSelectMood(m.id)}
                  className={`spatial-pill-btn flex items-center gap-1.5 rounded-full px-2.5 py-2 text-xs font-medium ${
                    active
                      ? "bg-white/20 text-white"
                      : "text-white/65 hover:bg-white/10 hover:text-white"
                  }`}
                  aria-label={`${m.label} lighting`}
                  title={`${m.label} lighting (M)`}
                >
                  {moodIcon(m.id)}
                  <span className="hidden lg:inline">{m.label}</span>
                </button>
              );
            })}
          </div>
        </nav>

        {/* Bottom-Right Subtle Spatial Hint */}
        <div className="pointer-events-none absolute right-0 bottom-1 hidden text-[11px] text-white/45 2xl:block">
          {focusedDevice
            ? "Click device to toggle · Drag to orbit · Click background or Esc to exit"
            : activeView === "overview"
              ? "Drag to orbit · Click a room pin to enter"
              : "Scroll to walk · Drag to look · Click floor to go · WASD · 1–5 rooms"}
        </div>
      </footer>

      {/* Explore navigation: mini floor plan (bottom-left) + first-visit tips */}
      {exploreUiVisible && (
        <div className="pointer-events-none fixed bottom-[6.5rem] left-4 z-20 sm:left-6 2xl:bottom-6">
          <MiniFloorPlan
            activeRoom={displayView === "overview" ? null : (displayView as RoomId)}
            onSelectView={onSelectView}
          />
        </div>
      )}
      {exploreUiVisible && hint.open && (
        <div className="pointer-events-none fixed bottom-[6.5rem] left-1/2 z-30 w-[min(92vw,640px)] -translate-x-1/2 sm:bottom-24">
          <ExploreHint onDismiss={hint.dismiss} />
        </div>
      )}
    </div>
  );
}
