import type { Metadata } from "next";
import Link from "next/link";
import { ROOMS, productsInRoom } from "@/lib/catalog";
import { Container, DarkHero } from "@/components/store/ui";

export const metadata: Metadata = { title: "Rooms" };

export default function RoomsPage() {
  return (
    <>
      <DarkHero label="Rooms" title="Shop the loft, room by room." />
      <section className="py-16 md:py-20">
        <Container className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {ROOMS.map((r) => (
            <Link key={r.slug} href={`/rooms/${r.slug}`} className="rounded-card border border-fog bg-paper p-7 transition hover:shadow-soft">
              <div className="mb-6 grid aspect-[4/3] place-items-center rounded-image bg-mist text-caption text-graphite">Room render</div>
              <h2 className="text-title">{r.name}</h2>
              <p className="mt-1 text-body-sm text-graphite">{r.tagline}</p>
              <p className="mt-4 font-mono text-caption text-amber-deep">{productsInRoom(r.id).length} devices</p>
            </Link>
          ))}
        </Container>
      </section>
    </>
  );
}
