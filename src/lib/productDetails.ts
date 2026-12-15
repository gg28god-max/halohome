/**
 * Product page content: features, specs, finishes and the live state shown on
 * the device card. Written per device type, with per-product overrides.
 *
 * All of it is placeholder copy until real product data is provided.
 */
import type { CategoryId, Product } from "@/lib/catalog";

export interface Feature {
  title: string;
  body: string;
}

export interface ProductDetails {
  /** Short live readout for the device card, e.g. "On · 2700K · 80%" */
  state: string;
  /** Finish or size options shown as chips */
  variants: string[];
  features: Feature[];
  specs: [label: string, value: string][];
}

const COMMON_SPECS: [string, string][] = [
  ["Works with", "Halo Hub, Halo app"],
  ["Warranty", "2 years"],
];

const BY_CATEGORY: Record<CategoryId, ProductDetails> = {
  lighting: {
    state: "On · 2700K · 80%",
    variants: ["Warm white", "Tunable white"],
    features: [
      { title: "Follows the day", body: "Cool and bright in the morning, candle warm by the evening, all on its own." },
      { title: "Dims to almost nothing", body: "Smooth from 1% to 100%, so it can light a late walk to the kitchen." },
      { title: "Part of every scene", body: "Morning, Cinema and Goodnight set it for you, with no switch to find." },
    ],
    specs: [
      ["Brightness", "Up to 1,100 lm"],
      ["Colour temperature", "2200K – 6500K"],
      ["Connection", "Thread, Wi-Fi"],
      ["Power", "Mains, 12 W"],
    ],
  },
  sound: {
    state: "Playing · Vol 42",
    variants: ["Charcoal", "Stone"],
    features: [
      { title: "Fills the room", body: "Sound that comes from above and around you, from one slim bar." },
      { title: "Clear voices", body: "Dialogue is lifted so you can watch late at a low volume." },
      { title: "Plays with the TV", body: "Turns on with the TV and lowers the lights when a film starts." },
    ],
    specs: [
      ["Channels", "5.1.2"],
      ["Connection", "HDMI eARC, Wi-Fi, Bluetooth"],
      ["Size", "110 × 7 × 12 cm"],
    ],
  },
  entertainment: {
    state: "On · Home dashboard",
    variants: ['55"', '65"', '77"'],
    features: [
      { title: "Picture with depth", body: "True blacks and bright highlights, even in a sunny room." },
      { title: "A home dashboard", body: "When nothing is playing, it shows the weather, energy use and who's home." },
      { title: "One remote for the loft", body: "Run any scene from the sofa." },
    ],
    specs: [
      ["Panel", "OLED, 4K, 120 Hz"],
      ["Connection", "4 × HDMI 2.1, Wi-Fi 6"],
    ],
  },
  hubs: {
    state: "Online · Air good",
    variants: ["Charcoal", "Cream"],
    features: [
      { title: "One brain for the home", body: "Connects every Halo device so scenes run even when the internet is down." },
      { title: "Knows the air", body: "Tracks temperature, humidity and air quality and tells the thermostat." },
      { title: "A screen when you want one", body: "Shows the time, the active scene and a few big buttons." },
    ],
    specs: [
      ["Sensors", "Temperature, humidity, VOC"],
      ["Connection", "Thread border router, Wi-Fi, Bluetooth"],
    ],
  },
  kitchen: {
    state: "Ready · Scheduled 07:00",
    variants: ["Black steel", "Brushed steel"],
    features: [
      { title: "Ready when you are", body: "Starts on a schedule or with the Morning scene." },
      { title: "Tells you when it's done", body: "A quiet note on your phone instead of a loud beep." },
      { title: "Safe by default", body: "Switches itself off if it's left on too long." },
    ],
    specs: [["Connection", "Wi-Fi"]],
  },
  pets: {
    state: "Next meal · 18:00",
    variants: ["Stone"],
    features: [
      { title: "Meals on time", body: "Portions served on a schedule, even when you're late home." },
      { title: "See they ate", body: "A note on your phone after every meal." },
      { title: "Keeps food fresh", body: "A sealed bowl and a desiccant pack keep kibble crisp." },
    ],
    specs: [
      ["Capacity", "4 L"],
      ["Connection", "Wi-Fi"],
      ["Power", "Mains, with battery backup"],
    ],
  },
  climate: {
    state: "Heating · 21° → 22°",
    variants: ["Charcoal", "Cream"],
    features: [
      { title: "Learns your week", body: "Builds a schedule from how you set it, then runs it for you." },
      { title: "Knows when you're out", body: "Eases off when the loft is empty, and warms up before you're back." },
      { title: "Tracks every degree", body: "See what heating costs you each day in the Halo app." },
    ],
    specs: [["Connection", "Thread, Wi-Fi"]],
  },
  cleaning: {
    state: "Docked · 100%",
    variants: ["Black"],
    features: [
      { title: "Cleans while you're out", body: "Starts when the last person leaves, docks before you're home." },
      { title: "Maps every room", body: "Knows the loft room by room, so you can send it to one spot." },
      { title: "Empties itself", body: "The dock holds weeks of dust." },
    ],
    specs: [
      ["Run time", "Up to 180 min"],
      ["Connection", "Wi-Fi"],
    ],
  },
  shading: {
    state: "Open · 60%",
    variants: ["Linen", "Blackout"],
    features: [
      { title: "Follows the sun", body: "Lowers in the afternoon glare and opens for the sunset." },
      { title: "Wakes you gently", body: "Opens slowly with the Morning scene." },
      { title: "Silent motor", body: "Quiet enough to run while someone is asleep." },
    ],
    specs: [
      ["Fabric", "Linen weave or blackout"],
      ["Power", "Rechargeable, about 6 months a charge"],
      ["Connection", "Thread"],
    ],
  },
  security: {
    state: "Locked · Armed",
    variants: ["Black", "Brushed nickel"],
    features: [
      { title: "Locks behind you", body: "Locks itself when the Away scene starts." },
      { title: "Know who's home", body: "A note when the door opens, with who it was." },
      { title: "Works offline", body: "Keeps working through the hub even without internet." },
    ],
    specs: [
      ["Power", "Battery, about 12 months"],
      ["Connection", "Thread, Bluetooth"],
    ],
  },
};

const OVERRIDES: Partial<Record<string, Partial<ProductDetails>>> = {
  "halo-door-sensor": { state: "Closed", variants: ["White"] },
  "halo-cam-pro": {
    state: "Recording · Living",
    variants: ["Single", "Pack of 3"],
    features: [
      { title: "Sees in the dark", body: "Clear night vision across the whole room." },
      { title: "Only alerts what matters", body: "Tells a person from the cat or a passing car." },
      { title: "Privacy when you're home", body: "The lens closes when the Home scene is on." },
    ],
  },
  "front-entry-smart-lock": { state: "Locked" },
  "halohub-smart-fridge": { state: "3°C · Door closed", variants: ["Black steel"] },
  "smart-electric-kettle": { state: "Keeping warm · 80°C", variants: ["Matte black", "Cream"] },
  "smart-coffee-maker": { state: "Brewing · 2 cups" },
  "halo-mist-humidifier": { state: "On · 45% humidity", variants: ["Cream"] },
  "linen-floor-lamp": { variants: ["Natural linen", "Charcoal linen"] },
};

export function getDetails(product: Product): ProductDetails {
  const base = BY_CATEGORY[product.category];
  const own = OVERRIDES[product.slug] ?? {};
  return {
    ...base,
    ...own,
    specs: [...(own.specs ?? base.specs), ...COMMON_SPECS],
  };
}
