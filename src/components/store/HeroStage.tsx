"use client";

/**
 * Home hero render with live beacons and a device card (DESIGN.md §6 "Device card").
 * Each beacon marks a device you can try; clicking one swaps the card, like
 * hovering a device in the loft.
 */
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { LOFT_IMAGES, formatPrice, getProduct, loftHref, roomById } from "@/lib/catalog";
import { Beacon } from "./ui";

/** Positions are % of the 16:8 frame (the 16:9 render is cropped top and bottom). */
const SPOTS = [
  { slug: "living-pendants", x: 55, y: 82, state: "On · 2700K · 80%" },
  { slug: "kitchen-edison-cluster", x: 34, y: 61, state: "On · 2200K · 65%" },
  { slug: "mezzanine-sconces", x: 55, y: 15, state: "Fading · 30%" },
] as const;

export function HeroStage() {
  const [active, setActive] = useState(0);
  const spot = SPOTS[active];
  const product = getProduct(spot.slug)!;

  return (
    <div className="relative mt-14 aspect-[4/5] overflow-hidden rounded-stage bg-panel sm:aspect-[16/9] lg:aspect-[16/8]">
      <Image
        src={LOFT_IMAGES.overhead.src}
        alt={LOFT_IMAGES.overhead.alt}
        fill
        priority
        sizes="(min-width: 1280px) 1200px, 100vw"
        className="object-cover"
      />
      <span aria-hidden className="absolute inset-0 bg-gradient-to-t from-ink/60 via-transparent to-transparent" />

      {SPOTS.map((s, i) => (
        <button
          key={s.slug}
          type="button"
          onClick={() => setActive(i)}
          aria-pressed={i === active}
          aria-label={`Show ${getProduct(s.slug)!.name}`}
          className="absolute -translate-x-1/2 -translate-y-1/2 p-3 hidden sm:block"
          style={{ left: `${s.x}%`, top: `${s.y}%` }}
        >
          <Beacon active={i === active} />
        </button>
      ))}

      {/* Device card: the shopping version of the loft's hover card */}
      <div
        key={spot.slug}
        className="halo-card-anim absolute bottom-4 left-4 right-4 rounded-card border border-white/12 bg-panel/80 p-4 text-paper backdrop-blur-md sm:right-auto sm:bottom-6 sm:left-6 sm:w-[260px]"
      >
        <p className="text-label uppercase text-amber">
          {roomById(product.rooms[0]).name} · Light
        </p>
        <p className="mt-1.5 text-[15px] font-medium">{product.name}</p>
        <p className="mt-1 font-mono text-caption text-stone">{spot.state}</p>
        <div className="mt-4 flex items-center justify-between gap-3">
          <span className="font-mono text-body-sm">{formatPrice(product.price)}</span>
          <Link
            href={loftHref(product)}
            className="rounded-full bg-paper px-4 py-2 text-caption font-medium text-ink transition duration-200 hover:bg-cream"
          >
            Try in loft
          </Link>
        </div>
        {/* Small screens have no beacons: let people step through devices here */}
        <div className="mt-3 flex gap-1.5 sm:hidden" role="group" aria-label="Choose a device">
          {SPOTS.map((s, i) => (
            <button
              key={s.slug}
              type="button"
              onClick={() => setActive(i)}
              aria-label={`Show ${getProduct(s.slug)!.name}`}
              aria-pressed={i === active}
              className={`h-1.5 flex-1 rounded-full ${i === active ? "bg-amber" : "bg-white/20"}`}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
