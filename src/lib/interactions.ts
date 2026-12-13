import type { SmartHomeState } from "@/lib/smarthome";

export type PropActionId =
  | "tv"
  | "coffee"
  | "kettle"
  | "lamp_living"
  | "lamp_kitchen"
  | "lamp_mezzanine"
  | "lamp_corner"
  | "lamp_bathroom"
  | "bathroom_door"
  | "entry_lock"
  | "shades_remote"
  | "thermostat"
  | "roomba"
  | "humidifier"
  | "fridge"
  | "range_hood"
  | "smart_stove"
  | "soundbar"
  | "hub_mini"
  | "cat_feeder"
  | "cam_living"
  | "cam_entry"
  | "cam_kitchen";

export interface InteractivePropInfo {
  action: PropActionId;
  label: string;
  hint: string;
}

export interface DeviceFocusCamera {
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
}

/**
 * Calibrated interior close-up camera views for every smart device in the loft.
 * All camera positions stay safely inside wall bounds (X[-4.4, 4.4], Z[-4.2, 4.2]).
 */
export const DEVICE_FOCUS_PRESETS: Record<PropActionId, DeviceFocusCamera> = {
  tv: {
    position: [-2.65, 1.32, -2.62],
    target: [-4.5, 1.3, -2.62],
    fov: 44,
  },
  soundbar: {
    position: [-3.42, 0.86, -2.617],
    target: [-4.54, 0.78, -2.617],
    fov: 44,
  },
  hub_mini: {
    position: [-3.62, 0.66, -1.72],
    target: [-4.28, 0.52, -1.82],
    fov: 42,
  },
  lamp_corner: {
    position: [-2.75, 1.42, -2.7],
    target: [-4.28, 1.38, -4.0],
    fov: 46,
  },
  lamp_living: {
    position: [-1.45, 2.35, -1.45],
    target: [-3.27, 2.75, -2.73],
    fov: 48,
  },
  lamp_kitchen: {
    position: [1.45, 2.15, 1.85],
    target: [2.9, 2.45, 0.26],
    fov: 48,
  },
  lamp_mezzanine: {
    position: [-1.25, 4.05, -0.35],
    target: [-1.75, 4.05, 1.45],
    fov: 46,
  },
  lamp_bathroom: {
    position: [-3.55, 1.65, 2.45],
    target: [-3.45, 1.85, 4.35],
    fov: 52,
  },
  coffee: {
    position: [2.28, 1.28, -2.95],
    target: [2.26, 1.04, -4.05],
    fov: 44,
  },
  kettle: {
    position: [2.55, 1.36, -1.35],
    target: [1.61, 1.08, -1.89],
    fov: 44,
  },
  bathroom_door: {
    position: [-2.15, 1.42, 0.05],
    target: [-3.55, 1.22, 1.62],
    fov: 48,
  },
  entry_lock: {
    position: [2.76, 1.02, 3.86],
    target: [2.725, 0.98, 4.59],
    fov: 40,
  },
  shades_remote: {
    position: [-2.2, 1.36, -3.42],
    target: [-2.2, 1.32, -4.28],
    fov: 42,
  },
  thermostat: {
    position: [3.78, 1.46, -0.88],
    target: [4.56, 1.44, -0.88],
    fov: 42,
  },
  roomba: {
    position: [-2.35, 0.76, -2.85],
    target: [-2.98, 0.16, -4.05],
    fov: 46,
  },
  humidifier: {
    position: [-0.38, 3.84, 0.42],
    target: [-0.58, 3.56, 1.44],
    fov: 44,
  },
  fridge: {
    position: [2.35, 1.32, -1.62],
    target: [4.05, 1.24, -1.69],
    fov: 46,
  },
  range_hood: {
    position: [3.24, 1.56, -2.45],
    target: [3.24, 1.66, -3.95],
    fov: 46,
  },
  smart_stove: {
    position: [3.24, 1.26, -2.52],
    target: [3.24, 0.78, -3.9],
    fov: 46,
  },
  cat_feeder: {
    position: [1.92, 0.56, -0.42],
    target: [1.72, 0.2, -1.32],
    fov: 42,
  },
  cam_living: {
    position: [-3.58, 2.34, 0.58],
    target: [-4.44, 2.46, 1.45],
    fov: 42,
  },
  cam_entry: {
    position: [0.88, 2.52, 3.65],
    target: [0.62, 2.74, 4.54],
    fov: 42,
  },
  cam_kitchen: {
    position: [1.58, 2.34, -0.22],
    target: [1.26, 2.46, -1.1],
    fov: 42,
  },
};

export interface DeviceCardData {
  eyebrow: string;
  title: string;
  status: string;
  metric: string;
  active: boolean;
  pct?: number;
  cta: string;
  shortAction: string;
}

export function getDeviceCardData(
  action: PropActionId,
  home: SmartHomeState
): DeviceCardData {
  switch (action) {
    case "tv":
      return {
        eyebrow: "MEDIA · LIVING STUDIO",
        title: "Smart OLED TV",
        status: !home.tvPower
          ? "Off · Black Screen"
          : home.tvMode === "cinema"
            ? "Cinema OS"
            : "Home Dashboard",
        metric: home.tvPower ? "95W" : "0W",
        active: home.tvPower,
        cta: !home.tvPower
          ? "Click to power on"
          : home.tvMode === "dashboard"
            ? "Click → Cinema OS"
            : "Click → Turn Off TV",
        shortAction: !home.tvPower
          ? "Power On"
          : home.tvMode === "dashboard"
            ? "Cinema OS"
            : "Turn Off TV",
      };
    case "lamp_corner":
      return {
        eyebrow: "SMART LIGHTING · CORNER",
        title: "Linen Floor Lamp",
        status: home.lights.corner > 0 ? "Warm 2700K" : "Off",
        metric: `${home.lights.corner}% · ${Math.round((home.lights.corner / 100) * 14)}W`,
        active: home.lights.corner > 0,
        pct: home.lights.corner,
        cta: home.lights.corner > 0 ? "Click to turn off" : "Click to turn on",
        shortAction: home.lights.corner > 0 ? "Turn Off" : "Turn On",
      };
    case "lamp_living":
      return {
        eyebrow: "SMART LIGHTING · LIVING",
        title: "Living Pendants",
        status: home.lights.living > 0 ? "Active" : "Off",
        metric: `${home.lights.living}% · ${Math.round((home.lights.living / 100) * 36)}W`,
        active: home.lights.living > 0,
        pct: home.lights.living,
        cta: home.lights.living > 0 ? "Click to dim off" : "Click to illuminate",
        shortAction: home.lights.living > 0 ? "Dim Off" : "Illuminate",
      };
    case "lamp_kitchen":
      return {
        eyebrow: "SMART LIGHTING · KITCHEN",
        title: "Kitchen Edison Cluster",
        status: home.lights.kitchen > 0 ? "Warm Tungsten" : "Off",
        metric: `${home.lights.kitchen}% · ${Math.round((home.lights.kitchen / 100) * 44)}W`,
        active: home.lights.kitchen > 0,
        pct: home.lights.kitchen,
        cta: home.lights.kitchen > 0 ? "Click to turn off" : "Click to turn on",
        shortAction: home.lights.kitchen > 0 ? "Turn Off" : "Turn On",
      };
    case "lamp_mezzanine":
      return {
        eyebrow: "SMART LIGHTING · MEZZANINE",
        title: "Mezzanine Sconces",
        status: home.lights.mezzanine > 0 ? "Soft Glow" : "Off",
        metric: `${home.lights.mezzanine}% · ${Math.round((home.lights.mezzanine / 100) * 28)}W`,
        active: home.lights.mezzanine > 0,
        pct: home.lights.mezzanine,
        cta: home.lights.mezzanine > 0 ? "Click to turn off" : "Click to turn on",
        shortAction: home.lights.mezzanine > 0 ? "Turn Off" : "Turn On",
      };
    case "lamp_bathroom":
      return {
        eyebrow: "SMART LIGHTING · BATHROOM",
        title: "Bathroom Ceiling Light",
        status: home.lights.bathroom > 0 ? "Warm Vanity" : "Off",
        metric: `${home.lights.bathroom}% · ${Math.round((home.lights.bathroom / 100) * 16)}W`,
        active: home.lights.bathroom > 0,
        pct: home.lights.bathroom,
        cta: home.lights.bathroom > 0 ? "Click to turn off" : "Click to turn on",
        shortAction: home.lights.bathroom > 0 ? "Turn Off" : "Turn On",
      };
    case "coffee":
      return {
        eyebrow: "APPLIANCE · KITCHEN",
        title: "Smart Coffee Maker",
        status: home.appliances.coffeeBrewing ? "Brewing" : "Ready · Idle",
        metric: home.appliances.coffeeBrewing ? "680W" : "0W",
        active: home.appliances.coffeeBrewing,
        cta: home.appliances.coffeeBrewing ? "Click to stop brew" : "Click to start brew",
        shortAction: home.appliances.coffeeBrewing ? "Stop Brew" : "Start Brew",
      };
    case "kettle":
      return {
        eyebrow: "APPLIANCE · KITCHEN",
        title: "Smart Electric Kettle",
        status: home.appliances.kettleReady ? "205°F Pour-Over" : "Standby",
        metric: home.appliances.kettleReady ? "120W" : "0W",
        active: home.appliances.kettleReady,
        cta: home.appliances.kettleReady ? "Click to turn off" : "Click → Heat 205°F",
        shortAction: home.appliances.kettleReady ? "Turn Off" : "Heat 205°F",
      };
    case "bathroom_door":
      return {
        eyebrow: "DOOR SENSOR · LIVING",
        title: "Bathroom Door",
        status: home.security.bathroomDoorOpen ? "Open · 85°" : "Closed",
        metric: home.security.bathroomDoorOpen ? "Unlatched" : "Sealed",
        active: home.security.bathroomDoorOpen,
        cta: home.security.bathroomDoorOpen ? "Click to close door" : "Click to open door",
        shortAction: home.security.bathroomDoorOpen ? "Close Door" : "Open Door",
      };
    case "entry_lock":
      return {
        eyebrow: "SECURITY · ENTRY",
        title: "Front Entry Smart Lock",
        status: home.security.entryLocked ? "Secured" : "Unlocked",
        metric: home.security.entryLocked ? "Deadbolt" : "Open",
        active: home.security.entryLocked,
        cta: home.security.entryLocked ? "Click to unlock" : "Click to lock",
        shortAction: home.security.entryLocked ? "Unlock Door" : "Lock Door",
      };
    case "shades_remote":
      return {
        eyebrow: "SHADING · 6 WINDOWS",
        title: "Motorized Roller Shades",
        status:
          home.shadesClosed === 0
            ? "Open · Full Light"
            : home.shadesClosed === 100
              ? "Closed · Blackout"
              : "Partially Shaded",
        metric: `${home.shadesClosed}% closed`,
        active: home.shadesClosed > 0,
        pct: home.shadesClosed,
        cta:
          home.shadesClosed < 25
            ? "Click → Roll to 50%"
            : home.shadesClosed < 80
              ? "Click → Close 100%"
              : "Click → Open 0%",
        shortAction:
          home.shadesClosed < 25
            ? "Roll to 50%"
            : home.shadesClosed < 80
              ? "Close 100%"
              : "Open 0%",
      };
    case "thermostat": {
      const m = home.climate.mode;
      const w = m === "eco" ? 28 : m === "cool" ? 185 : 210;
      return {
        eyebrow: "CLIMATE · KITCHEN BAR",
        title: "Halo Smart Thermostat",
        status: `${m === "heat" ? "Heating" : m === "cool" ? "Cooling" : "Eco Mode"} · ${home.climate.humidity}% RH`,
        metric: `${home.climate.targetTemp}°F · ${w}W`,
        active: true,
        pct: Math.round(((home.climate.targetTemp - 64) / 14) * 100),
        cta:
          m === "eco"
            ? "Click → Cool (68°F)"
            : m === "cool"
              ? "Click → Heat (73°F)"
              : "Click → Eco (71°F)",
        shortAction:
          m === "eco"
            ? "Cool (68°F)"
            : m === "cool"
              ? "Heat (73°F)"
              : "Eco (71°F)",
      };
    }
    case "roomba":
      return {
        eyebrow: "ROBOT CLEANER · LIVING",
        title: "Halo Bot S9 Vacuum",
        status: home.appliances.robotVacuum
          ? "Cleaning · Wood Floor"
          : "Docked · 100% Charged",
        metric: home.appliances.robotVacuum ? "45W · Active" : "4W · Ready",
        active: home.appliances.robotVacuum,
        pct: home.appliances.robotVacuum ? 84 : 100,
        cta: home.appliances.robotVacuum
          ? "Click → Return to Dock"
          : "Click → Start Cleaning",
        shortAction: home.appliances.robotVacuum
          ? "Return to Dock"
          : "Start Cleaning",
      };
    case "humidifier":
      return {
        eyebrow: "CLIMATE · MEZZANINE",
        title: "Halo Mist Humidifier",
        status: home.appliances.humidifier
          ? `Misting · ${home.climate.humidity}% RH`
          : `Standby · ${home.climate.humidity}% RH`,
        metric: home.appliances.humidifier ? "24W · Cool Mist" : "1W · Off",
        active: home.appliances.humidifier,
        pct: 88,
        cta: home.appliances.humidifier
          ? "Click → Stop Mist"
          : "Click → Start Mist",
        shortAction: home.appliances.humidifier ? "Stop Mist" : "Start Mist",
      };
    case "fridge":
      return {
        eyebrow: "APPLIANCE · KITCHEN BAR",
        title: "HaloHub Smart Fridge",
        status: home.appliances.fridgePowerCool
          ? "Power Cool · 34°F / -2°F"
          : "Eco Cool · 37°F / 0°F",
        metric: home.appliances.fridgePowerCool ? "42W · Boost" : "18W · Eco",
        active: true,
        pct: 92,
        cta: home.appliances.fridgePowerCool
          ? "Click → Eco Cool (37°F)"
          : "Click → Power Cool (34°F)",
        shortAction: home.appliances.fridgePowerCool
          ? "Eco Cool (37°F)"
          : "Power Cool (34°F)",
      };
    case "range_hood": {
      const sp = home.appliances.hoodSpeed;
      return {
        eyebrow: "EXHAUST · KITCHEN BAR",
        title: "Smart Range Hood",
        status:
          sp === 0
            ? "Standby · Task LED Off"
            : sp === 1
              ? "Low Fan · Task LED On"
              : "Boost Exhaust · Max",
        metric: sp === 2 ? "95W · Boost" : sp === 1 ? "45W · Low" : "0W · Off",
        active: sp > 0,
        pct: sp === 2 ? 100 : sp === 1 ? 50 : 0,
        cta:
          sp === 0
            ? "Click → Low Fan"
            : sp === 1
              ? "Click → Boost Exhaust"
              : "Click → Turn Off",
        shortAction:
          sp === 0 ? "Low Fan" : sp === 1 ? "Boost Exhaust" : "Turn Off",
      };
    }
    case "smart_stove": {
      const sm = home.appliances.stoveMode;
      return {
        eyebrow: "COOKING · KITCHEN BAR",
        title: "Induction Range & Oven",
        status:
          sm === "off"
            ? "Cool Surface · Standby"
            : sm === "simmer"
              ? "Induction Simmer · Lvl 4"
              : "Convection Bake · 375°F",
        metric: sm === "bake" ? "1450W" : sm === "simmer" ? "950W" : "0W",
        active: sm !== "off",
        pct: sm === "bake" ? 100 : sm === "simmer" ? 55 : 0,
        cta:
          sm === "off"
            ? "Click → Induction Simmer"
            : sm === "simmer"
              ? "Click → Bake 375°F"
              : "Click → Turn Off",
        shortAction:
          sm === "off"
            ? "Simmer Lvl 4"
            : sm === "simmer"
              ? "Bake 375°F"
              : "Turn Off",
      };
    }
    case "soundbar":
      return {
        eyebrow: "DOLBY ATMOS · LIVING STUDIO",
        title: "Halo Arc Soundbar",
        status: home.appliances.soundbarOn
          ? "Spatial Atmos · Active"
          : "Standby · Muted",
        metric: home.appliances.soundbarOn ? "28W · eARC" : "3W · Idle",
        active: home.appliances.soundbarOn,
        pct: home.appliances.soundbarOn ? 72 : 0,
        cta: home.appliances.soundbarOn
          ? "Click → Standby"
          : "Click → Dolby Atmos On",
        shortAction: home.appliances.soundbarOn ? "Standby" : "Dolby Atmos On",
      };
    case "hub_mini": {
      const sceneLabel = !home.activeScene
        ? "Custom"
        : home.activeScene.charAt(0).toUpperCase() + home.activeScene.slice(1);
      return {
        eyebrow: "TABLETOP HUB · AIR QUALITY",
        title: "Halo Hub Mini",
        status: `Scene: ${sceneLabel} · AQI 12 Pure`,
        metric: `${home.climate.targetTemp}°F · 5W`,
        active: true,
        pct: 94,
        cta: "Click → Cycle Smart Scene",
        shortAction: "Next Scene",
      };
    }
    case "cat_feeder": {
      const disp = home.appliances.catFeederDispensing;
      const meals = home.appliances.catFeederMeals;
      return {
        eyebrow: "SMART PET · KITCHEN BAR",
        title: "Halo Pet Feeder Pro",
        status: disp
          ? "Dispensing +25g Portion"
          : `${meals}/3 Meals Today · 85% Full`,
        metric: disp ? "12W · Motor" : "2W · Ready",
        active: true,
        pct: 85,
        cta: disp ? "Dispensing…" : "Click → Dispense 25g Meal",
        shortAction: disp ? "Dispensing…" : "Dispense Meal",
      };
    }
    case "cam_living": {
      const armed = home.security.camLiving;
      return {
        eyebrow: "SECURITY 4K · LIVING PILLAR",
        title: "Halo Cam Pro · Living",
        status: armed ? "Recording · AI Motion" : "Privacy Mode · Tilted Down",
        metric: armed ? "4W · 4K HDR" : "1W · Sleep",
        active: armed,
        cta: armed ? "Click → Privacy Mode" : "Click → Arm Camera",
        shortAction: armed ? "Privacy Mode" : "Arm Camera",
      };
    }
    case "cam_entry": {
      const armed = home.security.camEntry;
      return {
        eyebrow: "SECURITY 4K · ENTRY WALL",
        title: "Halo Cam Pro · Entry",
        status: armed ? "Recording · Door Watch" : "Privacy Mode · Tilted Down",
        metric: armed ? "4W · 4K HDR" : "1W · Sleep",
        active: armed,
        cta: armed ? "Click → Privacy Mode" : "Click → Arm Camera",
        shortAction: armed ? "Privacy Mode" : "Arm Camera",
      };
    }
    case "cam_kitchen": {
      const armed = home.security.camKitchen;
      return {
        eyebrow: "SECURITY 4K · STEEL PILLAR",
        title: "Halo Cam Pro · Kitchen",
        status: armed ? "Recording · Pan Sweep" : "Privacy Mode · Tilted Down",
        metric: armed ? "4W · 4K HDR" : "1W · Sleep",
        active: armed,
        cta: armed ? "Click → Privacy Mode" : "Click → Arm Camera",
        shortAction: armed ? "Privacy Mode" : "Arm Camera",
      };
    }
  }
}

/**
 * Maps KitBash3D Loft mesh names to diegetic HaloHome interactions.
 */
export function matchInteractiveProp(meshName: string): InteractivePropInfo | null {
  if (!meshName) return null;

  if (/CoffeeMaker/i.test(meshName)) {
    return {
      action: "coffee",
      label: "Smart Coffee Maker",
      hint: "Toggle brew cycle",
    };
  }

  if (/ElectricKettle/i.test(meshName)) {
    return {
      action: "kettle",
      label: "Smart Electric Kettle",
      hint: "Toggle 205°F pour-over heat",
    };
  }

  if (/RusticLights|TallCeilingLight[DE]/i.test(meshName)) {
    return {
      action: "lamp_living",
      label: "Living Pendants",
      hint: "Toggle Living Studio lights",
    };
  }

  if (/CableLights|TallCeilingLight[ABC]/i.test(meshName)) {
    return {
      action: "lamp_kitchen",
      label: "Kitchen Pendants",
      hint: "Toggle Kitchen Bar lights",
    };
  }

  if (/SimpleWallLight|TrackLightingBar/i.test(meshName)) {
    return {
      action: "lamp_mezzanine",
      label: "Mezzanine Sconces",
      hint: "Toggle Mezzanine lights",
    };
  }

  if (/CeilingLightA|BldgPartBathLamp/i.test(meshName)) {
    return {
      action: "lamp_bathroom",
      label: "Bathroom Light",
      hint: "Toggle Bathroom lighting",
    };
  }

  if (/RangeHoodA/i.test(meshName)) {
    return {
      action: "range_hood",
      label: "Smart Range Hood",
      hint: "Cycle fan (Off → Low → Boost)",
    };
  }

  if (/StoveA/i.test(meshName)) {
    return {
      action: "smart_stove",
      label: "Induction Range & Oven",
      hint: "Cycle Off → Simmer → Bake 375°F",
    };
  }

  if (/BldgPartDoorEntryA/i.test(meshName)) {
    return {
      action: "entry_lock",
      label: "Front Entry Lock",
      hint: "Lock or unlock front door",
    };
  }

  if (/BldgPartDoorA/i.test(meshName)) {
    return {
      action: "bathroom_door",
      label: "Bathroom Door",
      hint: "Open or close door",
    };
  }

  return null;
}
