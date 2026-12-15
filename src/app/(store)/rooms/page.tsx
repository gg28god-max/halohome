import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { LOFT_IMAGES, ROOMS, productsInRoom, roomImage } from "@/lib/catalog";
import { Container, DarkHero } from "@/components/store/ui";

export const metadata: Metadata = { title: "Shop by room" };

export default function RoomsPage() {
  return (
    <>
      <DarkHero label="Shop by room" title="Smart devices, room by room." lede="See which devices fit your living room, kitchen, bedroom, entry or bathroom." image={LOFT_IMAGES.overhead} />
      <section className="py-16 md:py-20">
        <Container className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {ROOMS.map((r) => (
            <Link key={r.slug} href={`/rooms/${r.slug}`} className="group rounded-card border border-fog bg-paper p-7 transition hover:shadow-soft">
              <div className="relative mb-6 aspect-[4/3] overflow-hidden rounded-image bg-panel">
                <Image
                  src={roomImage(r).src}
                  alt={roomImage(r).alt}
                  fill
                  sizes="(min-width: 1024px) 400px, (min-width: 640px) 50vw, 100vw"
                  className="object-cover transition duration-500 ease-out-soft group-hover:scale-[1.03]"
                />
              </div>
              <h2 className="text-title">{r.name}</h2>
              <p className="mt-1 text-body-sm text-graphite">{r.tagline}</p>
              <p className="mt-4 text-caption text-amber-deep">{productsInRoom(r.id).length} devices</p>
            </Link>
          ))}
        </Container>
      </section>
    </>
  );
}
