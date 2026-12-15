"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { MoodId, QualityTier, RoomId, ViewId } from "@/lib/rooms";
import {
  AudioMix,
  DEFAULT_AUDIO_MIX,
  soundscapeEngine,
} from "@/lib/soundscape";
import { DEVICE_FOCUS_PRESETS, InteractivePropInfo, PropActionId } from "@/lib/interactions";
import {
  ClimateMode,
  computeTelemetry,
  DEFAULT_SMART_HOME,
  SMART_SCENES,
  SmartHomeState,
  SmartSceneId,
  StoveMode,
} from "@/lib/smarthome";
import { loadPersistedState, savePersistedState } from "@/lib/storage";
import SpatialHUD from "@/components/SpatialHUD";

const LoftScene = dynamic(() => import("@/components/LoftScene"), {
  ssr: false,
  loading: () => (
    <div className="flex h-dvh w-screen items-center justify-center bg-[#111318]">
      <div className="spatial-matte rounded-full px-5 py-2.5 text-xs font-medium tracking-wider text-white/75 uppercase">
        Initializing HaloHome…
      </div>
    </div>
  ),
});

export default function FocusRoomApp() {
  const [hydrated, setHydrated] = useState(false);
  const [activeView, setActiveView] = useState<ViewId>("studio");
  const [lastRoom, setLastRoom] = useState<RoomId>("studio");
  const [quality, setQuality] = useState<QualityTier>("balanced");
  const [idleDrift, setIdleDrift] = useState(false);
  const [resetCounter, setResetCounter] = useState(0);
  const [focusedDevice, setFocusedDevice] = useState<PropActionId | null>(null);
  // Room the visitor has walked into (explore mode); drives HUD highlight only
  const [exploreZone, setExploreZone] = useState<RoomId | null>(null);

  // Core HaloHome smart-home state
  const [home, setHome] = useState<SmartHomeState>(DEFAULT_SMART_HOME);

  // 4-channel layered ambient audio state
  const [audioMix, setAudioMix] = useState<AudioMix>({ ...DEFAULT_AUDIO_MIX });
  const [audioMuted, setAudioMuted] = useState(false);

  // Diegetic 3D prop hover with dual-source tracking (3D mesh + HTML beacon)
  // so crossing between sub-meshes or between a 3D object and its HTML beacon never flickers or drops hover.
  const [hoveredProp, setHoveredProp] = useState<InteractivePropInfo | null>(
    null
  );
  const [propToast, setPropToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const hoverClearTimerRef = useRef<number | null>(null);
  const feederTimerRef = useRef<number | null>(null);
  const meshHoverRef = useRef<InteractivePropInfo | null>(null);
  const beaconHoverRef = useRef<InteractivePropInfo | null>(null);

  const handlePropHover = useCallback(
    (info: InteractivePropInfo | null, source: "mesh" | "beacon" = "mesh") => {
      if (source === "beacon") {
        beaconHoverRef.current = info;
      } else {
        meshHoverRef.current = info;
      }

      if (hoverClearTimerRef.current !== null) {
        window.clearTimeout(hoverClearTimerRef.current);
        hoverClearTimerRef.current = null;
      }

      const active = beaconHoverRef.current ?? meshHoverRef.current;
      if (active) {
        setHoveredProp((prev) =>
          prev && prev.action === active.action && prev.hint === active.hint
            ? prev
            : active
        );
      } else {
        hoverClearTimerRef.current = window.setTimeout(() => {
          if (!beaconHoverRef.current && !meshHoverRef.current) {
            setHoveredProp(null);
          }
          hoverClearTimerRef.current = null;
        }, 90);
      }
    },
    []
  );

  const telemetry = useMemo(() => computeTelemetry(home), [home]);

  const showToast = useCallback((msg: string) => {
    setPropToast(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setPropToast(null);
      toastTimerRef.current = null;
    }, 2400);
  }, []);

  // Hydrate saved state from localStorage
  useEffect(() => {
    const saved = loadPersistedState();
    // Deep links from the storefront: /loft?room=kitchen or /loft?device=soundbar
    const params = new URLSearchParams(window.location.search);
    const linkedRoom = params.get("room") as RoomId | null;
    const startRoom: RoomId =
      linkedRoom && ["studio", "kitchen", "mezzanine", "entry", "bathroom"].includes(linkedRoom)
        ? linkedRoom
        : saved.room;
    setActiveView(startRoom);
    setLastRoom(startRoom);
    const linkedDevice = params.get("device");
    if (linkedDevice && linkedDevice in DEVICE_FOCUS_PRESETS) {
      setFocusedDevice(linkedDevice as PropActionId);
    }
    setQuality(saved.quality);
    setIdleDrift(saved.idleDrift);
    setHome(saved.home);

    const hasSavedAudio = Object.values(saved.audioMix).some((v) => v > 0.01);
    setAudioMix(saved.audioMix);
    if (hasSavedAudio) {
      setAudioMuted(true);
    }
    setHydrated(true);
  }, []);

  // Persist state changes
  useEffect(() => {
    if (!hydrated) return;
    savePersistedState({
      room: lastRoom,
      quality,
      idleDrift,
      audioMix,
      home,
    });
  }, [hydrated, lastRoom, quality, idleDrift, audioMix, home]);

  // Sync layered audio engine
  useEffect(() => {
    soundscapeEngine.setMix(audioMix);
  }, [audioMix]);

  useEffect(() => {
    soundscapeEngine.setMuted(audioMuted);
  }, [audioMuted]);

  useEffect(() => {
    return () => {
      soundscapeEngine.dispose();
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      if (hoverClearTimerRef.current !== null) {
        window.clearTimeout(hoverClearTimerRef.current);
      }
      if (feederTimerRef.current !== null) {
        window.clearTimeout(feederTimerRef.current);
      }
    };
  }, []);

  // Smart Home actions
  const handleSelectScene = useCallback(
    (sceneId: SmartSceneId) => {
      const preset = SMART_SCENES.find((s) => s.id === sceneId);
      if (!preset) return;
      setHome((prev) => ({
        ...prev,
        ...preset.patch,
        activeScene: sceneId,
        lights: preset.patch.lights
          ? { ...prev.lights, ...preset.patch.lights }
          : prev.lights,
        climate: preset.patch.climate
          ? { ...prev.climate, ...preset.patch.climate }
          : prev.climate,
        security: preset.patch.security
          ? { ...prev.security, ...preset.patch.security }
          : prev.security,
        appliances: preset.patch.appliances
          ? { ...prev.appliances, ...preset.patch.appliances }
          : prev.appliances,
      }));
      showToast(`Scene · ${preset.label} Activated`);
    },
    [showToast]
  );

  const handleSelectMood = useCallback((mood: MoodId) => {
    setHome((prev) => ({ ...prev, mood, activeScene: null }));
  }, []);

  const handleAdjustTemp = useCallback((delta: number) => {
    setHome((prev) => ({
      ...prev,
      activeScene: null,
      climate: {
        ...prev.climate,
        targetTemp: Math.max(64, Math.min(78, prev.climate.targetTemp + delta)),
      },
    }));
  }, []);

  const handleSetClimateMode = useCallback((mode: ClimateMode) => {
    setHome((prev) => ({
      ...prev,
      activeScene: null,
      climate: { ...prev.climate, mode },
    }));
  }, []);

  const handleToggleEntryLock = useCallback(() => {
    setHome((prev) => {
      const next = !prev.security.entryLocked;
      showToast(`Front Entry · ${next ? "Locked" : "Unlocked"}`);
      return {
        ...prev,
        activeScene: null,
        security: { ...prev.security, entryLocked: next },
      };
    });
  }, [showToast]);

  const handleToggleBathroomDoor = useCallback(() => {
    setHome((prev) => {
      const next = !prev.security.bathroomDoorOpen;
      showToast(`Bathroom Door · ${next ? "Opened" : "Closed"}`);
      return {
        ...prev,
        activeScene: null,
        security: { ...prev.security, bathroomDoorOpen: next },
      };
    });
  }, [showToast]);

  const handleToggleTvPower = useCallback(() => {
    setHome((prev) => {
      const next = !prev.tvPower;
      showToast(`Smart OLED TV · ${next ? "On" : "Standby"}`);
      return { ...prev, activeScene: null, tvPower: next };
    });
  }, [showToast]);

  const handleToggleRoomba = useCallback(() => {
    setHome((prev) => {
      const next = !prev.appliances.robotVacuum;
      showToast(
        next
          ? "Halo Bot S9 · Cleaning Living Studio (+45W)"
          : "Halo Bot S9 · Returning to Dock"
      );
      return {
        ...prev,
        activeScene: null,
        appliances: { ...prev.appliances, robotVacuum: next },
      };
    });
  }, [showToast]);

  const handleToggleHumidifier = useCallback(() => {
    setHome((prev) => {
      const next = !prev.appliances.humidifier;
      const nextRh = next
        ? Math.min(58, prev.climate.humidity + 8)
        : Math.max(38, prev.climate.humidity - 8);
      showToast(
        next
          ? `Halo Mist Humidifier · Misting (${nextRh}% RH · +24W)`
          : `Halo Mist Humidifier · Standby (${nextRh}% RH)`
      );
      return {
        ...prev,
        activeScene: null,
        climate: { ...prev.climate, humidity: nextRh },
        appliances: { ...prev.appliances, humidifier: next },
      };
    });
  }, [showToast]);

  const handleSetShadesClosed = useCallback((pct: number) => {
    const clamped = Math.max(0, Math.min(100, Math.round(pct)));
    setHome((prev) => ({
      ...prev,
      activeScene: null,
      shadesClosed: clamped,
    }));
  }, []);

  const handleCycleShades = useCallback(() => {
    setHome((prev) => {
      const next =
        prev.shadesClosed < 25 ? 50 : prev.shadesClosed < 80 ? 100 : 0;
      const label =
        next === 0 ? "Open (0%)" : next === 50 ? "Half (50%)" : "Closed (100%)";
      showToast(`Motorized Shades · ${label}`);
      return {
        ...prev,
        activeScene: null,
        shadesClosed: next,
      };
    });
  }, [showToast]);

  const handleAllLightsOff = useCallback(() => {
    setHome((prev) => ({
      ...prev,
      activeScene: null,
      lights: {
        living: 0,
        kitchen: 0,
        mezzanine: 0,
        corner: 0,
        bathroom: 0,
        tvBias: 0,
      },
    }));
    showToast("All Loft Lights · Off");
  }, [showToast]);

  // Executes the actual smart device toggle/cycle state change
  const executePropAction = useCallback(
    (action: PropActionId) => {
      switch (action) {
        case "coffee":
          setHome((prev) => {
            const next = !prev.appliances.coffeeBrewing;
            showToast(
              next
                ? "Smart Coffee Maker · Brewing (+680W)"
                : "Smart Coffee Maker · Idle"
            );
            return {
              ...prev,
              activeScene: null,
              appliances: { ...prev.appliances, coffeeBrewing: next },
            };
          });
          break;
        case "kettle":
          setHome((prev) => {
            const next = !prev.appliances.kettleReady;
            showToast(
              next
                ? "Smart Electric Kettle · 205°F Ready (+120W)"
                : "Smart Electric Kettle · Standby"
            );
            return {
              ...prev,
              activeScene: null,
              appliances: { ...prev.appliances, kettleReady: next },
            };
          });
          break;
        case "lamp_living":
          setHome((prev) => {
            const next = prev.lights.living > 0 ? 0 : 85;
            showToast(`Living Pendants · ${next > 0 ? `${next}%` : "Off"}`);
            return {
              ...prev,
              activeScene: null,
              lights: { ...prev.lights, living: next },
            };
          });
          break;
        case "lamp_kitchen":
          setHome((prev) => {
            const next = prev.lights.kitchen > 0 ? 0 : 90;
            showToast(`Kitchen Pendants · ${next > 0 ? `${next}%` : "Off"}`);
            return {
              ...prev,
              activeScene: null,
              lights: { ...prev.lights, kitchen: next },
            };
          });
          break;
        case "lamp_mezzanine":
          setHome((prev) => {
            const next = prev.lights.mezzanine > 0 ? 0 : 75;
            showToast(`Mezzanine Sconces · ${next > 0 ? `${next}%` : "Off"}`);
            return {
              ...prev,
              activeScene: null,
              lights: { ...prev.lights, mezzanine: next },
            };
          });
          break;
        case "lamp_corner":
          setHome((prev) => {
            const next = prev.lights.corner > 0 ? 0 : 90;
            showToast(`Corner Floor Lamp · ${next > 0 ? `${next}%` : "Off"}`);
            return {
              ...prev,
              activeScene: null,
              lights: { ...prev.lights, corner: next },
            };
          });
          break;
        case "lamp_bathroom":
          setHome((prev) => {
            const next = prev.lights.bathroom > 0 ? 0 : 85;
            showToast(`Bathroom Light · ${next > 0 ? `${next}%` : "Off"}`);
            return {
              ...prev,
              activeScene: null,
              lights: { ...prev.lights, bathroom: next },
            };
          });
          break;
        case "bathroom_door":
          handleToggleBathroomDoor();
          break;
        case "entry_lock":
          handleToggleEntryLock();
          break;
        case "cam_living":
          setHome((prev) => {
            const next = !prev.security.camLiving;
            showToast(
              next
                ? "Halo Cam Living · Armed 4K Recording (+4W)"
                : "Halo Cam Living · Privacy Mode (Lens Down)"
            );
            return {
              ...prev,
              activeScene: null,
              security: { ...prev.security, camLiving: next },
            };
          });
          break;
        case "cam_entry":
          setHome((prev) => {
            const next = !prev.security.camEntry;
            showToast(
              next
                ? "Halo Cam Entry · Armed 4K Recording (+4W)"
                : "Halo Cam Entry · Privacy Mode (Lens Down)"
            );
            return {
              ...prev,
              activeScene: null,
              security: { ...prev.security, camEntry: next },
            };
          });
          break;
        case "cam_kitchen":
          setHome((prev) => {
            const next = !prev.security.camKitchen;
            showToast(
              next
                ? "Halo Cam Kitchen · Armed 4K Recording (+4W)"
                : "Halo Cam Kitchen · Privacy Mode (Lens Down)"
            );
            return {
              ...prev,
              activeScene: null,
              security: { ...prev.security, camKitchen: next },
            };
          });
          break;
        case "shades_remote":
          handleCycleShades();
          break;
        case "thermostat":
          setHome((prev) => {
            const order: ClimateMode[] = ["eco", "cool", "heat"];
            const nextMode =
              order[(order.indexOf(prev.climate.mode) + 1) % order.length];
            const nextTemp =
              nextMode === "cool" ? 68 : nextMode === "heat" ? 73 : 71;
            const modeLabel =
              nextMode === "eco"
                ? "Eco"
                : nextMode === "cool"
                  ? "Cool"
                  : "Heat";
            showToast(`Smart Thermostat · ${modeLabel} (${nextTemp}°F)`);
            return {
              ...prev,
              activeScene: null,
              climate: {
                ...prev.climate,
                mode: nextMode,
                targetTemp: nextTemp,
              },
            };
          });
          break;
        case "roomba":
          handleToggleRoomba();
          break;
        case "humidifier":
          handleToggleHumidifier();
          break;
        case "fridge":
          setHome((prev) => {
            const next = !prev.appliances.fridgePowerCool;
            showToast(
              next
                ? "HaloHub Smart Fridge · Power Cool 34°F (+42W)"
                : "HaloHub Smart Fridge · Eco Cool 37°F (18W)"
            );
            return {
              ...prev,
              activeScene: null,
              appliances: { ...prev.appliances, fridgePowerCool: next },
            };
          });
          break;
        case "range_hood":
          setHome((prev) => {
            const next = ((prev.appliances.hoodSpeed + 1) % 3) as 0 | 1 | 2;
            const label =
              next === 0
                ? "Off"
                : next === 1
                  ? "Low Fan + Task LED (+45W)"
                  : "Boost Exhaust + Task LED (+95W)";
            showToast(`Smart Range Hood · ${label}`);
            return {
              ...prev,
              activeScene: null,
              appliances: { ...prev.appliances, hoodSpeed: next },
            };
          });
          break;
        case "smart_stove":
          setHome((prev) => {
            const order: StoveMode[] = ["off", "simmer", "bake"];
            const next =
              order[(order.indexOf(prev.appliances.stoveMode) + 1) % order.length];
            const label =
              next === "off"
                ? "Off · Cool Surface"
                : next === "simmer"
                  ? "Induction Simmer (+950W)"
                  : "Convection Bake 375°F (+1450W)";
            showToast(`Induction Range & Oven · ${label}`);
            return {
              ...prev,
              activeScene: null,
              appliances: { ...prev.appliances, stoveMode: next },
            };
          });
          break;
        case "soundbar":
          setHome((prev) => {
            const next = !prev.appliances.soundbarOn;
            showToast(
              next
                ? "Halo Arc Soundbar · Dolby Atmos On (+28W)"
                : "Halo Arc Soundbar · Standby (3W)"
            );
            return {
              ...prev,
              activeScene: null,
              appliances: { ...prev.appliances, soundbarOn: next },
            };
          });
          break;
        case "hub_mini": {
          const cycle: SmartSceneId[] = [
            "morning",
            "work",
            "cinema",
            "hosting",
            "goodnight",
          ];
          const curIdx = home.activeScene ? cycle.indexOf(home.activeScene) : -1;
          const nextScene = cycle[(curIdx + 1) % cycle.length];
          handleSelectScene(nextScene);
          break;
        }
        case "cat_feeder": {
          if (feederTimerRef.current !== null) {
            window.clearTimeout(feederTimerRef.current);
          }
          setHome((prev) => {
            const nextMeals =
              prev.appliances.catFeederMeals >= 4
                ? 1
                : prev.appliances.catFeederMeals + 1;
            showToast(
              `Halo Pet Feeder · Dispensing 25g Portion (${nextMeals}/3 · +12W)`
            );
            return {
              ...prev,
              activeScene: null,
              appliances: {
                ...prev.appliances,
                catFeederDispensing: true,
                catFeederMeals: nextMeals,
              },
            };
          });
          feederTimerRef.current = window.setTimeout(() => {
            setHome((prev) => ({
              ...prev,
              appliances: {
                ...prev.appliances,
                catFeederDispensing: false,
              },
            }));
            feederTimerRef.current = null;
          }, 3000);
          break;
        }
        case "tv":
          setHome((prev) => {
            if (!prev.tvPower) {
              showToast("Smart OLED TV · Home Dashboard");
              return {
                ...prev,
                activeScene: null,
                tvPower: true,
                tvMode: "dashboard",
              };
            }
            if (prev.tvMode === "dashboard") {
              showToast("Smart OLED TV · Cinema OS");
              return { ...prev, activeScene: null, tvMode: "cinema" };
            }
            showToast("Smart OLED TV · Off");
            return { ...prev, activeScene: null, tvPower: false };
          });
          break;
      }
    },
    [
      handleCycleShades,
      handleSelectScene,
      handleToggleBathroomDoor,
      handleToggleEntryLock,
      handleToggleHumidifier,
      handleToggleRoomba,
      home.activeScene,
      showToast,
    ]
  );

  // First click on any smart device smoothly zooms in to inspect it;
  // clicking again while focused (or using the Focus Bar button) operates it up close.
  const handlePropAction = useCallback(
    (action: PropActionId) => {
      if (focusedDevice !== action) {
        setFocusedDevice(action);
        meshHoverRef.current = null;
        beaconHoverRef.current = null;
        setHoveredProp(null);
        return;
      }
      executePropAction(action);
    },
    [focusedDevice, executePropAction]
  );

  const handleTriggerFocusedAction = useCallback(() => {
    if (focusedDevice) {
      executePropAction(focusedDevice);
    }
  }, [focusedDevice, executePropAction]);

  const handleExitDeviceFocus = useCallback(() => {
    setFocusedDevice(null);
    meshHoverRef.current = null;
    beaconHoverRef.current = null;
    setHoveredProp(null);
    setResetCounter((c) => c + 1);
  }, []);

  const handleSelectView = useCallback((view: ViewId) => {
    setFocusedDevice(null);
    setExploreZone(null);
    setActiveView(view);
    if (view !== "overview") {
      setLastRoom(view);
    }
    setResetCounter((c) => c + 1);
  }, []);

  const handleSelectRoom = useCallback((room: RoomId) => {
    setFocusedDevice(null);
    setExploreZone(null);
    setActiveView(room);
    setLastRoom(room);
    setResetCounter((c) => c + 1);
  }, []);

  const handleResetCamera = useCallback(() => {
    setFocusedDevice(null);
    // Recenter on the room the visitor walked into, not the last tab clicked
    if (exploreZone) {
      setActiveView(exploreZone);
      setLastRoom(exploreZone);
    }
    setResetCounter((c) => c + 1);
  }, [exploreZone]);

  const handleZoneChange = useCallback((zone: RoomId | null) => {
    setExploreZone(zone);
    if (zone) setLastRoom(zone);
  }, []);

  return (
    <main
      data-mood={home.mood}
      className="relative h-dvh w-screen overflow-hidden bg-[#111318]"
    >
      <LoftScene
        activeView={activeView}
        focusedDevice={focusedDevice}
        home={home}
        telemetry={telemetry}
        hoveredProp={hoveredProp}
        quality={quality}
        idleDrift={idleDrift}
        resetCounter={resetCounter}
        onSelectRoom={handleSelectRoom}
        onPropHover={handlePropHover}
        onPropAction={handlePropAction}
        onExitDeviceFocus={handleExitDeviceFocus}
        onZoneChange={handleZoneChange}
      />
      <SpatialHUD
        exploreZone={exploreZone}
        activeView={activeView}
        focusedDevice={focusedDevice}
        onSelectView={handleSelectView}
        onExitDeviceFocus={handleExitDeviceFocus}
        onTriggerFocusedAction={handleTriggerFocusedAction}
        home={home}
        telemetry={telemetry}
        onSelectMood={handleSelectMood}
        onSelectScene={handleSelectScene}
        onAdjustTemp={handleAdjustTemp}
        onSetClimateMode={handleSetClimateMode}
        onToggleEntryLock={handleToggleEntryLock}
        onToggleBathroomDoor={handleToggleBathroomDoor}
        onToggleTvPower={handleToggleTvPower}
        onToggleRoomba={handleToggleRoomba}
        onToggleHumidifier={handleToggleHumidifier}
        onSetShadesClosed={handleSetShadesClosed}
        onAllLightsOff={handleAllLightsOff}
        quality={quality}
        onSelectQuality={setQuality}
        idleDrift={idleDrift}
        onToggleIdleDrift={() => setIdleDrift((d) => !d)}
        onResetCamera={handleResetCamera}
        hoveredProp={hoveredProp}
        propToast={propToast}
      />
    </main>
  );
}
