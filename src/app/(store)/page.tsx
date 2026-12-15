import Image from "next/image";
import Link from "next/link";
import { LOFT_IMAGES, PRODUCTS, ROOMS, SCENES, productsInRoom, roomImage, sceneImage } from "@/lib/catalog";
import { HeroStage } from "@/components/store/HeroStage";
import { Reveal } from "@/components/store/Reveal";
import { Beacon, Container, Label, PillLink, ProductGrid, TextLink } from "@/components/store/ui";

const FEATURED = ["linen-floor-lamp", "halo-smart-thermostat", "halo-arc-soundbar"];

const STEPS = [
  {
    title: "Walk the loft",
    body: "Move through five real rooms in your browser. No app, no headset.",
  },
  {
    title: "Switch everything on",
    body: "Tap a glowing dot to see a device up close, then dim it, play it or lock it.",
  },
  {
    title: "Keep what fits",
    body: "Add what you liked to your bag. Every device you tried is saved as your setup.",
  },
];

export default function HomePage() {
  const featured = FEATURED.map((slug) => PRODUCTS.find((p) => p.slug === slug)!);

  return (
    <>
      {/* 1 · Dark hero */}
      <section className="bg-charcoal text-paper">
        <Container className="pt-16 pb-20 md:pt-24 md:pb-26">
          <div className="grid items-end gap-8 lg:grid-cols-[1.4fr_1fr]">
            <div>
              <Label onDark>Smart home, tried at home</Label>
              <h1 className="mt-5 text-display">Try your home before you buy it.</h1>
            </div>
            <div className="lg:pb-3">
              <p className="max-w-[30rem] text-body-lg text-stone">
                Walk through a real loft, switch on every light, speaker and sensor, then keep only what fits how you
                live.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <PillLink href="/loft" onDark>Walk the loft</PillLink>
                <PillLink href="/shop" onDark variant="secondary">Shop devices</PillLink>
              </div>
            </div>
          </div>
          <HeroStage />
          <p className="mt-5 tabular-nums text-caption text-stone">
            {PRODUCTS.length} devices · {ROOMS.length} rooms · {SCENES.length} scenes · all of them switched on
          </p>
        </Container>
      </section>

      {/* 2 · Cream: rooms */}
      <section className="py-16 md:py-26">
        <Container>
          <Reveal className="mb-10 flex items-end justify-between gap-6">
            <div>
              <Label>Shop by room</Label>
              <h2 className="mt-3 text-heading">Start in the room you live in most.</h2>
            </div>
            <span className="hidden sm:block">
              <TextLink href="/rooms">All rooms →</TextLink>
            </span>
          </Reveal>
          <Reveal className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-5">
            {ROOMS.map((r) => (
              <Link
                key={r.slug}
                href={`/rooms/${r.slug}`}
                className="group relative flex aspect-[4/5] flex-col justify-end overflow-hidden rounded-card bg-panel p-4 text-paper transition duration-200 hover:shadow-lift"
              >
                <Image
                  src={roomImage(r).src}
                  alt={roomImage(r).alt}
                  fill
                  sizes="(min-width: 1024px) 240px, 50vw"
                  className="object-cover transition duration-[400ms] ease-out-soft group-hover:scale-[1.03]"
                />
                <span aria-hidden className="absolute inset-0 bg-gradient-to-t from-ink/85 via-ink/10 to-transparent" />
                <span className="absolute top-4 right-4">
                  <Beacon />
                </span>
                <span className="relative text-body font-medium">{r.name}</span>
                <span className="relative mt-0.5 tabular-nums text-caption text-paper/70">
                  {productsInRoom(r.id).length} devices
                </span>
              </Link>
            ))}
          </Reveal>
        </Container>
      </section>

      {/* 3 · White: featured devices */}
      <section className="bg-paper py-16 md:py-26">
        <Container>
          <Reveal className="mb-10 flex items-end justify-between gap-6">
            <div>
              <Label>Most tried in the loft</Label>
              <h2 className="mt-3 text-heading">Start with the light.</h2>
            </div>
            <span className="hidden sm:block">
              <TextLink href="/shop">All devices →</TextLink>
            </span>
          </Reveal>
          <Reveal>
            <ProductGrid products={featured} />
          </Reveal>
        </Container>
      </section>

      {/* 4 · Dark loft band: scenes */}
      <section className="bg-charcoal py-16 text-paper md:py-26">
        <Container>
          <Reveal className="mb-10 grid gap-6 md:grid-cols-[1.4fr_1fr] md:items-end">
            <div>
              <Label onDark>Scenes</Label>
              <h2 className="mt-3 text-heading">Buy a feeling, not a gadget.</h2>
            </div>
            <p className="max-w-[28rem] text-body text-stone">
              Each scene is a small kit of devices that work together. Try it in the loft, then take the whole kit home.
            </p>
          </Reveal>
          <Reveal className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {SCENES.map((s) => (
              <Link
                key={s.slug}
                href={`/scenes/${s.slug}`}
                className="group overflow-hidden rounded-card border border-steel bg-panel transition duration-200 hover:border-white/30"
              >
                <div className="relative aspect-[16/9] overflow-hidden">
                  <Image
                    src={sceneImage(s).src}
                    alt={sceneImage(s).alt}
                    fill
                    sizes="(min-width: 1024px) 400px, (min-width: 640px) 50vw, 100vw"
                    className="object-cover opacity-75 transition duration-[400ms] ease-out-soft group-hover:scale-[1.03] group-hover:opacity-100"
                  />
                </div>
                <div className="flex items-start justify-between gap-4 p-6">
                  <div>
                    <h3 className="text-title">{s.name}</h3>
                    <p className="mt-1 text-body-sm text-stone">{s.tagline}</p>
                  </div>
                  <span className="mt-1.5 shrink-0 tabular-nums text-caption text-amber">{s.products.length} devices</span>
                </div>
              </Link>
            ))}
          </Reveal>
        </Container>
      </section>

      {/* 5 · Cream: how it works */}
      <section className="overflow-hidden py-16 md:py-26">
        <Container className="grid items-center gap-10 lg:grid-cols-[1fr_1.1fr] lg:gap-16">
          <Reveal className="relative mx-auto aspect-[5/4] w-full max-w-[560px] lg:aspect-square">
            <Image
              src={LOFT_IMAGES.cutaway.src}
              alt={LOFT_IMAGES.cutaway.alt}
              fill
              sizes="(min-width: 1024px) 560px, 100vw"
              className="scale-[1.35] object-contain"
            />
          </Reveal>
          <div>
            <Reveal>
              <Label>How it works</Label>
              <h2 className="mt-3 text-heading">Five rooms. Every device switched on.</h2>
            </Reveal>
            <div className="mt-10 space-y-4">
              {STEPS.map((step, i) => (
                <Reveal key={step.title} delay={i * 80} className="rounded-card border border-fog bg-paper p-7">
                  <p className="tabular-nums text-caption text-amber-deep">0{i + 1}</p>
                  <h3 className="mt-2 text-title">{step.title}</h3>
                  <p className="mt-1.5 text-body text-graphite">{step.body}</p>
                </Reveal>
              ))}
            </div>
            <Reveal className="mt-8 flex flex-wrap gap-3">
              <PillLink href="/loft">Walk the loft</PillLink>
              <PillLink href="/rooms" variant="secondary">See the rooms</PillLink>
            </Reveal>
          </div>
        </Container>
      </section>
    </>
  );
}
