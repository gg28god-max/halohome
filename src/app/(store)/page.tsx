import Link from "next/link";
import { PRODUCTS, ROOMS, SCENES } from "@/lib/catalog";
import { ComingNext, Container, DarkHero, Label, PillLink, ProductGrid, SectionHead, TextLink } from "@/components/store/ui";

const FEATURED = ["linen-floor-lamp", "halo-smart-thermostat", "halo-arc-soundbar"];

export default function HomePage() {
  const featured = PRODUCTS.filter((p) => FEATURED.includes(p.slug)).slice(0, 3);
  return (
    <>
      <DarkHero
        label="Smart home, tried at home"
        title="Try your home before you buy it."
        lede="Walk through a real loft, switch on every light, speaker and sensor, then keep only what fits how you live."
      >
        <PillLink href="/loft" onDark>Walk the loft</PillLink>
        <PillLink href="/shop" onDark variant="secondary">Shop devices</PillLink>
      </DarkHero>

      <section className="py-20 md:py-26">
        <Container>
          <SectionHead title="Shop by room" action={<TextLink href="/rooms">All rooms →</TextLink>} />
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
            {ROOMS.map((r) => (
              <Link
                key={r.slug}
                href={`/rooms/${r.slug}`}
                className="flex aspect-[4/5] items-end rounded-card bg-panel p-4 text-body font-medium text-paper transition hover:shadow-lift"
              >
                {r.name}
              </Link>
            ))}
          </div>
        </Container>
      </section>

      <section className="bg-paper py-20 md:py-26">
        <Container>
          <div className="mb-10 flex items-end justify-between gap-6">
            <div>
              <Label>Most tried in the loft</Label>
              <h2 className="mt-3 text-heading">Start with the light.</h2>
            </div>
            <TextLink href="/shop">All devices →</TextLink>
          </div>
          <ProductGrid products={featured} />
        </Container>
      </section>

      <section className="bg-charcoal py-20 text-paper md:py-26">
        <Container>
          <Label onDark>Scenes</Label>
          <h2 className="mt-3 mb-10 text-heading">Buy a feeling, not a gadget.</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {SCENES.map((s) => (
              <Link key={s.slug} href={`/scenes/${s.slug}`} className="rounded-card border border-steel bg-panel p-6 hover:border-white/30">
                <h3 className="text-title">{s.name}</h3>
                <p className="mt-1 text-body-sm text-stone">{s.tagline}</p>
                <p className="mt-4 font-mono text-caption text-amber">{s.products.length} devices</p>
              </Link>
            ))}
          </div>
        </Container>
      </section>

      <section className="py-20">
        <Container>
          <ComingNext
            items={[
              "Loft render as the hero image, with a live device card",
              "Room tiles with renders and pulsing beacons",
              "\"The loft\" split band and \"How it works\" feature cards",
            ]}
          />
        </Container>
      </section>
    </>
  );
}
