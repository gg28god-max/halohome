import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ROOMS, getRoom, productsInRoom, roomImage, roomLoftHref } from "@/lib/catalog";
import { Container, DarkHero, PillLink, ProductGrid } from "@/components/store/ui";

type Params = { params: Promise<{ room: string }> };

export function generateStaticParams() {
  return ROOMS.map((r) => ({ room: r.slug }));
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const room = getRoom((await params).room);
  return room ? { title: room.name, description: room.tagline } : {};
}

export default async function RoomPage({ params }: Params) {
  const room = getRoom((await params).room);
  if (!room) notFound();
  const products = productsInRoom(room.id);

  return (
    <>
      <DarkHero label="Room" title={room.name} lede={room.tagline} image={roomImage(room)}>
        <PillLink href={roomLoftHref(room)} onDark>Walk into this room</PillLink>
      </DarkHero>
      <section className="py-16 md:py-20">
        <Container>
          <p className="mb-8 tabular-nums text-caption text-graphite">{products.length} devices in the {room.name}</p>
          <ProductGrid products={products} />
        </Container>
      </section>
    </>
  );
}
