import Image from "next/image";
import Link from "next/link";
import { CATEGORIES, LOFT_IMAGES, PRODUCTS, ROOMS, SCENES, productsInRoom, roomImage, sceneImage } from "@/lib/catalog";
import { HeroStage } from "@/components/store/HeroStage";
import { Reveal } from "@/components/store/Reveal";
import { Beacon, Container, Label, PillLink, ProductGrid, TextLink } from "@/components/store/ui";

const FEATURED = ["linen-floor-lamp", "halo-smart-thermostat", "halo-arc-soundbar"];
const HERO_CATEGORIES = CATEGORIES.filter((c) => ["lighting", "sound", "climate", "security", "kitchen"].includes(c.id));

const STEPS = [
  {
    title: "Open the 3D demo home",
    body: "A furnished home with every HaloHome device installed. Runs in your browser, no app or headset.",
  },
  {
    title: "Switch the devices on",
    body: "Tap a glowing dot to see a device up close, then dim the lights, play the speaker or lock the door.",
  },
  {
    title: "Order what you need",
    body: "Add the devices you liked to your bag. They ship to your real home, ready to pair with the Halo app.",
  },
];

export default function HomePage() {
  const featured = FEATURED.map((slug) => PRODUCTS.find((p) => p.slug === slug)!);

  return (
    <>
      {/* 1 · Dark hero */}
      <section className="bg-charcoal text-paper">
        <Container className="pt-16 pb-20 md:pt-24 md:pb-26">
          <div className="max-w-[44rem]">
            <Label onDark>Smart home devices</Label>
            <h1 className="mt-4 text-heading">Smart home devices you can try before you buy.</h1>
            <p className="mt-5 max-w-[36rem] text-body-lg text-stone">
              Lights, speakers, locks, thermostats and more. Switch each one on in our 3D demo home, see exactly what it
              does, then order only the devices you need.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <PillLink href="/shop" onDark>Shop devices</PillLink>
              <PillLink href="/loft" onDark variant="secondary">Try them in 3D</PillLink>
            </div>
          </div>
          <nav aria-label="Popular categories" className="mt-10 flex flex-wrap gap-2">
            {HERO_CATEGORIES.map((c) => (
              <Link
                key={c.id}
                href={`/shop?category=${c.id}`}
                className="rounded-full border border-steel px-4 py-2 text-body-sm text-white/80 transition duration-150 hover:border-white/40 hover:text-paper"
              >
                {c.label}
              </Link>
            ))}
          </nav>
          <HeroStage />
          <p className="mt-5 text-caption text-stone">
            {PRODUCTS.length} smart devices · {CATEGORIES.length} categories · all of them work with Halo Hub
          </p>
        </Container>
      </section>

      {/* 2 · Cream: rooms */}
      <section className="py-16 md:py-26">
        <Container>
          <Reveal className="mb-10 flex items-end justify-between gap-6">
            <div>
              <Label>Shop by room</Label>
              <h2 className="mt-3 text-heading">Devices for every room.</h2>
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
                <span className="relative mt-0.5 text-caption text-paper/70">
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
              <Label>Most tried in 3D</Label>
              <h2 className="mt-3 text-heading">Start with smart lighting.</h2>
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

      {/* 4 · Dark band: scene bundles */}
      <section className="bg-charcoal py-16 text-paper md:py-26">
        <Container>
          <Reveal className="mb-10 grid gap-6 md:grid-cols-[1.4fr_1fr] md:items-end">
            <div>
              <Label onDark>Bundles</Label>
              <h2 className="mt-3 text-heading">Device bundles for every moment.</h2>
            </div>
            <p className="max-w-[28rem] text-body text-stone">
              Each bundle is a set of devices that work together, like lights, blinds and a speaker for movie night. Try it in 3D, then buy the set.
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
                  <span className="mt-1.5 shrink-0 text-caption text-amber">{s.products.length} devices</span>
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
              <h2 className="mt-3 text-heading">Try every device before it ships.</h2>
            </Reveal>
            <div className="mt-10 space-y-4">
              {STEPS.map((step, i) => (
                <Reveal key={step.title} delay={i * 80} className="rounded-card border border-fog bg-paper p-7">
                  <p className="text-caption text-amber-deep">0{i + 1}</p>
                  <h3 className="mt-2 text-title">{step.title}</h3>
                  <p className="mt-1.5 text-body text-graphite">{step.body}</p>
                </Reveal>
              ))}
            </div>
            <Reveal className="mt-8 flex flex-wrap gap-3">
              <PillLink href="/loft">Try them in 3D</PillLink>
              <PillLink href="/shop" variant="secondary">Shop devices</PillLink>
            </Reveal>
          </div>
        </Container>
      </section>
    </>
  );
}
