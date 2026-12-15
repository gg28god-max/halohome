/**
 * HaloHome storefront catalog — the single list every shop page reads from.
 * Each product points at the device it is shown as in the 3D loft (`loftDevice`),
 * so "Try in loft" can open the loft on that device.
 *
 * Prices and taglines are placeholders until real ones are provided.
 */
import type { PropActionId } from "@/lib/interactions";
import type { RoomId } from "@/lib/rooms";
import type { SmartSceneId } from "@/lib/smarthome";

export type CategoryId =
  | "lighting"
  | "sound"
  | "entertainment"
  | "climate"
  | "kitchen"
  | "security"
  | "cleaning"
  | "shading"
  | "hubs"
  | "pets";

export interface Category {
  id: CategoryId;
  label: string;
}

export const CATEGORIES: Category[] = [
  { id: "lighting", label: "Lighting" },
  { id: "sound", label: "Sound" },
  { id: "entertainment", label: "Entertainment" },
  { id: "climate", label: "Climate" },
  { id: "kitchen", label: "Kitchen" },
  { id: "security", label: "Security" },
  { id: "shading", label: "Shading" },
  { id: "cleaning", label: "Cleaning" },
  { id: "hubs", label: "Hubs" },
  { id: "pets", label: "Pets" },
];

export interface Room {
  slug: string;
  id: RoomId;
  name: string;
  tagline: string;
}

export const ROOMS: Room[] = [
  { slug: "living-studio", id: "studio", name: "Living Studio", tagline: "Light, sound and screen for long evenings." },
  { slug: "kitchen-bar", id: "kitchen", name: "Kitchen Bar", tagline: "Coffee at seven, dinner on the dot." },
  { slug: "mezzanine", id: "mezzanine", name: "Mezzanine", tagline: "A quiet loft bedroom that winds itself down." },
  { slug: "entry", id: "entry", name: "Entry", tagline: "Know who's home and lock up in one tap." },
  { slug: "bathroom", id: "bathroom", name: "Bathroom", tagline: "Soft morning light, no switches to find." },
];

export interface Scene {
  slug: SmartSceneId;
  name: string;
  tagline: string;
  /** Product slugs that make up the scene bundle */
  products: string[];
}

export interface Product {
  slug: string;
  name: string;
  category: CategoryId;
  rooms: RoomId[];
  /** Device id in the 3D loft (see DEVICE_FOCUS_PRESETS) */
  loftDevice: PropActionId;
  /** Price in US dollars — placeholder */
  price: number;
  tagline: string;
}

export const PRODUCTS: Product[] = [
  { slug: "halo-arc-soundbar", name: "Halo Arc Soundbar", category: "sound", rooms: ["studio"], loftDevice: "soundbar", price: 349, tagline: "Room-filling Dolby Atmos in one slim bar." },
  { slug: "smart-oled-tv", name: "Smart OLED TV", category: "entertainment", rooms: ["studio"], loftDevice: "tv", price: 1499, tagline: "Turns into a home dashboard when you're not watching." },
  { slug: "halo-hub-mini", name: "Halo Hub Mini", category: "hubs", rooms: ["studio"], loftDevice: "hub_mini", price: 99, tagline: "The quiet brain of the home, with an air-quality sensor." },
  { slug: "linen-floor-lamp", name: "Linen Floor Lamp", category: "lighting", rooms: ["studio"], loftDevice: "lamp_corner", price: 129, tagline: "Warm reading light that dims with the evening." },
  { slug: "living-pendants", name: "Living Pendants", category: "lighting", rooms: ["studio"], loftDevice: "lamp_living", price: 189, tagline: "Overhead light from bright daylight to candle warm." },
  { slug: "kitchen-edison-cluster", name: "Kitchen Edison Cluster", category: "lighting", rooms: ["kitchen"], loftDevice: "lamp_kitchen", price: 159, tagline: "Filament glow over the bar, set by scene." },
  { slug: "mezzanine-sconces", name: "Mezzanine Sconces", category: "lighting", rooms: ["mezzanine"], loftDevice: "lamp_mezzanine", price: 119, tagline: "Wall light that fades you to sleep." },
  { slug: "bathroom-ceiling-light", name: "Bathroom Ceiling Light", category: "lighting", rooms: ["bathroom"], loftDevice: "lamp_bathroom", price: 89, tagline: "Gentle at night, bright for the morning." },
  { slug: "smart-coffee-maker", name: "Smart Coffee Maker", category: "kitchen", rooms: ["kitchen"], loftDevice: "coffee", price: 229, tagline: "Coffee ready before your alarm stops." },
  { slug: "smart-electric-kettle", name: "Smart Electric Kettle", category: "kitchen", rooms: ["kitchen"], loftDevice: "kettle", price: 89, tagline: "The right temperature for every tea, from your phone." },
  { slug: "halohub-smart-fridge", name: "HaloHub Smart Fridge", category: "kitchen", rooms: ["kitchen"], loftDevice: "fridge", price: 2399, tagline: "Knows what's inside and when to power-cool." },
  { slug: "smart-range-hood", name: "Smart Range Hood", category: "kitchen", rooms: ["kitchen"], loftDevice: "range_hood", price: 549, tagline: "Turns itself up when the stove heats." },
  { slug: "induction-range-oven", name: "Induction Range & Oven", category: "kitchen", rooms: ["kitchen"], loftDevice: "smart_stove", price: 1899, tagline: "Fast, precise heat you can check from the sofa." },
  { slug: "halo-pet-feeder-pro", name: "Halo Pet Feeder Pro", category: "pets", rooms: ["kitchen"], loftDevice: "cat_feeder", price: 149, tagline: "Meals on schedule, even when you're late." },
  { slug: "halo-smart-thermostat", name: "Halo Smart Thermostat", category: "climate", rooms: ["kitchen"], loftDevice: "thermostat", price: 199, tagline: "Learns your evenings in a week." },
  { slug: "halo-mist-humidifier", name: "Halo Mist Humidifier", category: "climate", rooms: ["mezzanine"], loftDevice: "humidifier", price: 129, tagline: "Keeps the air soft while you sleep." },
  { slug: "halo-bot-s9", name: "Halo Bot S9 Vacuum", category: "cleaning", rooms: ["studio"], loftDevice: "roomba", price: 699, tagline: "Cleans while you're out, docks before you're back." },
  { slug: "motorized-roller-shades", name: "Motorized Roller Shades", category: "shading", rooms: ["studio"], loftDevice: "shades_remote", price: 349, tagline: "Six windows, one tap, opens with the sunrise." },
  { slug: "front-entry-smart-lock", name: "Front Entry Smart Lock", category: "security", rooms: ["entry"], loftDevice: "entry_lock", price: 249, tagline: "Locks behind you, opens for the people you trust." },
  { slug: "halo-door-sensor", name: "Halo Door Sensor", category: "security", rooms: ["bathroom"], loftDevice: "bathroom_door", price: 39, tagline: "Know which doors are open, at a glance." },
  { slug: "halo-cam-pro", name: "Halo Cam Pro", category: "security", rooms: ["studio", "entry", "kitchen"], loftDevice: "cam_living", price: 179, tagline: "4K indoor camera with privacy shutter." },
];

export const SCENES: Scene[] = [
  { slug: "morning", name: "Morning", tagline: "Crisp daylight and fresh coffee.", products: ["motorized-roller-shades", "smart-coffee-maker", "living-pendants", "halo-smart-thermostat"] },
  { slug: "work", name: "Work", tagline: "Balanced light and quiet focus.", products: ["living-pendants", "linen-floor-lamp", "halo-hub-mini", "halo-smart-thermostat"] },
  { slug: "cinema", name: "Cinema", tagline: "Lights down, sound up.", products: ["smart-oled-tv", "halo-arc-soundbar", "linen-floor-lamp", "motorized-roller-shades"] },
  { slug: "hosting", name: "Hosting", tagline: "Golden-hour warmth in every room.", products: ["kitchen-edison-cluster", "living-pendants", "halo-arc-soundbar", "smart-coffee-maker"] },
  { slug: "goodnight", name: "Goodnight", tagline: "A slow wind-down and a locked door.", products: ["mezzanine-sconces", "halo-mist-humidifier", "front-entry-smart-lock", "halo-door-sensor"] },
  { slug: "away", name: "Away", tagline: "Everything off, everything watched.", products: ["front-entry-smart-lock", "halo-cam-pro", "halo-bot-s9", "halo-pet-feeder-pro"] },
];

/* ---------- lookups ---------- */

export const getProduct = (slug: string) => PRODUCTS.find((p) => p.slug === slug);
export const getRoom = (slug: string) => ROOMS.find((r) => r.slug === slug);
export const getScene = (slug: string) => SCENES.find((s) => s.slug === slug);
export const getCategory = (id: CategoryId) => CATEGORIES.find((c) => c.id === id)!;
export const roomById = (id: RoomId) => ROOMS.find((r) => r.id === id)!;

export const productsInRoom = (id: RoomId) => PRODUCTS.filter((p) => p.rooms.includes(id));
export const productsInScene = (scene: Scene) =>
  scene.products.map(getProduct).filter((p): p is Product => Boolean(p));
export const scenesWithProduct = (slug: string) => SCENES.filter((s) => s.products.includes(slug));

/* ---------- images (public/images) ---------- */

export interface Img {
  src: string;
  alt: string;
}

/** Close-up captured from the loft's device camera. */
export const productImage = (p: Product): Img => ({
  src: `/images/devices/${p.slug}.webp`,
  alt: `${p.name} in the HaloHome loft`,
});

const ROOM_IMAGES: Record<RoomId, string> = {
  studio: "/images/loft/living-studio.webp",
  kitchen: "/images/loft/kitchen-bar.webp",
  mezzanine: "/images/loft/mezzanine.webp",
  entry: "/images/loft/entry.webp",
  bathroom: "/images/loft/bathroom.webp",
};

export const roomImage = (room: Room): Img => ({
  src: ROOM_IMAGES[room.id],
  alt: `The ${room.name} in the HaloHome loft`,
});

const SCENE_IMAGES: Record<SmartSceneId, string> = {
  morning: "/images/loft/kitchen-bar.webp",
  work: "/images/loft/overhead.webp",
  cinema: "/images/loft/living-studio.webp",
  hosting: "/images/loft/overhead.webp",
  goodnight: "/images/loft/mezzanine.webp",
  away: "/images/loft/entry.webp",
};

export const sceneImage = (scene: Scene): Img => ({
  src: SCENE_IMAGES[scene.slug],
  alt: `The loft set to the ${scene.name} scene`,
});

export const LOFT_IMAGES = {
  overhead: { src: "/images/loft/overhead.webp", alt: "Looking down over the living studio, kitchen and mezzanine" },
  cutaway: { src: "/images/loft/cutaway.webp", alt: "Cutaway model of the whole HaloHome loft" },
  soundCorner: { src: "/images/loft/sound-corner.webp", alt: "Speakers by the window in the living studio" },
} satisfies Record<string, Img>;

/** Link into the 3D loft focused on a device. */
export const loftHref = (product: Product) => `/loft?device=${product.loftDevice}`;

/** Link into the 3D loft starting in a room. */
export const roomLoftHref = (room: Room) => `/loft?room=${room.id}`;

export const formatPrice = (usd: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(usd);
