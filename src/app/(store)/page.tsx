import Image from "next/image";
import Link from "next/link";
import { LOFT_IMAGES, PRODUCTS, ROOMS, SCENES, roomImage, sceneImage } from "@/lib/catalog";
import { ComingNext, Container, DarkHero, Label, PillLink, ProductGrid, SectionHead, TextLink } from "@/components/store/ui";

const FEATURED = ["halo-arc-soundbar", "halo-bot-s9", "motorized-roller-shades"];

export default function HomePage() {
  const featured = FEATURED.map((slug) =>
    PRODUCTS.find((p) => p.slug === slug)
  ).filter((p): p is (typeof PRODUCTS)[number] => Boolean(p));
  return (
    <>
      <DarkHero
        label="Smart home, tried at home"
        title="Try your home before you buy it."
        lede="Walk through a real loft, switch on every light, speaker and sensor, then keep only what fits how you live."
        image={LOFT_IMAGES.overhead}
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
                className="group relative flex aspect-[4/5] items-end overflow-hidden rounded-card bg-panel p-4 text-body font-medium text-paper transition hover:shadow-lift"
              >
                <Image
                  src={roomImage(r).src}
                  alt={roomImage(r).alt}
                  fill
                  sizes="(min-width: 1024px) 240px, 50vw"
                  className="object-cover transition duration-500 ease-out-soft group-hover:scale-[1.04]"
                />
                <span aria-hidden className="absolute inset-0 bg-gradient-to-t from-ink/80 via-ink/10 to-transparent" />
                <span className="relative">{r.name}</span>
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
              <Link key={s.slug} href={`/scenes/${s.slug}`} className="group overflow-hidden rounded-card border border-steel bg-panel hover:border-white/30">
                <div className="relative aspect-[16/9] overflow-hidden">
                  <Image
                    src={sceneImage(s).src}
                    alt={sceneImage(s).alt}
                    fill
                    sizes="(min-width: 1024px) 400px, (min-width: 640px) 50vw, 100vw"
                    className="object-cover opacity-80 transition duration-500 ease-out-soft group-hover:scale-[1.03] group-hover:opacity-100"
                  />
                </div>
                <div className="p-6">
                  <h3 className="text-title">{s.name}</h3>
                  <p className="mt-1 text-body-sm text-stone">{s.tagline}</p>
                  <p className="mt-4 font-mono text-caption text-amber">{s.products.length} devices</p>
                </div>
              </Link>
            ))}
          </div>
        </Container>
      </section>

      <section className="bg-cream py-20 md:py-26">
        <Container className="grid items-center gap-12 md:grid-cols-2">
          <div className="relative aspect-square">
            <Image
              src={LOFT_IMAGES.cutaway.src}
              alt={LOFT_IMAGES.cutaway.alt}
              fill
              sizes="(min-width: 768px) 560px, 100vw"
              className="object-contain"
            />
          </div>
          <div>
            <Label>The loft</Label>
            <h2 className="mt-3 text-heading">Five rooms. Twenty-one devices. All switched on.</h2>
            <p className="mt-4 max-w-[34rem] text-body-lg text-graphite">
              Open any room, tap any device and see what it does before it ships to you.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <PillLink href="/loft">Walk the loft</PillLink>
              <PillLink href="/rooms" variant="secondary">See the rooms</PillLink>
            </div>
          </div>
        </Container>
      </section>

      <section className="pb-20">
        <Container>
          <ComingNext
            items={[
              "A live device card over the hero image",
              "\"How it works\" feature cards",
            ]}
          />
        </Container>
      </section>
    </>
  );
}
