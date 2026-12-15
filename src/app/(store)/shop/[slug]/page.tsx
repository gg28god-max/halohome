import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Link2, Truck } from "lucide-react";
import {
  PRODUCTS,
  formatPrice,
  getCategory,
  getProduct,
  loftHref,
  productImage,
  productsInRoom,
  roomById,
  roomImage,
  sceneImage,
  scenesWithProduct,
  type Product,
} from "@/lib/catalog";
import { getDetails } from "@/lib/productDetails";
import { Reveal } from "@/components/store/Reveal";
import { VariantChips } from "@/components/store/VariantChips";
import {
  Beacon,
  Container,
  DeviceCard,
  Label,
  PillLink,
  ProductGrid,
  SmallPillLink,
  Stage,
  TextLink,
} from "@/components/store/ui";

type Params = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return PRODUCTS.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const product = getProduct((await params).slug);
  return product ? { title: product.name, description: product.tagline } : {};
}

/** Up to 3 other devices from the same room, then the same category. */
function related(product: Product) {
  const sameRoom = product.rooms.flatMap((r) => productsInRoom(r));
  const sameCategory = PRODUCTS.filter((p) => p.category === product.category);
  const seen = new Set([product.slug]);
  return [...sameRoom, ...sameCategory].filter((p) => !seen.has(p.slug) && seen.add(p.slug)).slice(0, 3);
}

export default async function ProductPage({ params }: Params) {
  const product = getProduct((await params).slug);
  if (!product) notFound();

  const details = getDetails(product);
  const category = getCategory(product.category);
  const room = roomById(product.rooms[0]);
  const scenes = scenesWithProduct(product.slug);
  const more = related(product);

  return (
    <>
      {/* 1 · Dark hero: render + buy box */}
      <section className="bg-charcoal text-paper">
        <Container className="pt-6 pb-16 md:pt-8 md:pb-24">
          <nav aria-label="Breadcrumb" className="mb-8 text-body-sm text-stone">
            <Link href="/shop" className="hover:text-paper">Shop</Link>
            <span className="mx-2">/</span>
            <Link href={`/shop?category=${category.id}`} className="hover:text-paper">{category.label}</Link>
          </nav>
          <div className="grid items-start gap-10 md:grid-cols-[1.15fr_1fr] lg:gap-16">
            <Stage
              image={productImage(product)}
              priority
              sizes="(min-width: 768px) 680px, 100vw"
              className="aspect-[4/3]"
            >
              <span className="absolute top-4 left-4 flex items-center gap-2 rounded-full bg-ink/60 py-1.5 pr-3 pl-2 text-caption text-paper backdrop-blur-md">
                <Beacon /> Live in the 3D demo
              </span>
            </Stage>

            <div className="max-w-[28rem] md:pt-2">
              <Label onDark>
                {category.label} · {product.rooms.map((r) => roomById(r).name).join(", ")}
              </Label>
              <h1 className="mt-3 text-heading-sm">{product.name}</h1>
              <p className="mt-3 text-body text-stone">{product.tagline}</p>
              <p className="mt-5 text-[24px] leading-8 font-medium tracking-[-0.01em]">{formatPrice(product.price)}</p>

              <div className="mt-8 border-t border-steel pt-6">
                <VariantChips variants={details.variants} onDark />
              </div>

              <div className="mt-6 grid gap-3 sm:grid-cols-2">
                <PillLink href="/checkout" onDark className="justify-center">Add to bag</PillLink>
                <PillLink href={loftHref(product)} onDark variant="secondary" className="justify-center">
                  Try in 3D
                </PillLink>
              </div>

              <ul className="mt-8 space-y-3 text-body-sm text-stone">
                <li className="flex items-center gap-3">
                  <Truck aria-hidden className="size-4 shrink-0 text-paper/60" strokeWidth={1.75} />
                  Free shipping on room kits
                </li>
                <li className="flex items-center gap-3">
                  <Link2 aria-hidden className="size-4 shrink-0 text-paper/60" strokeWidth={1.75} />
                  Works with Halo Hub and the Halo app
                </li>
                <li className="flex items-center gap-3">
                  <span aria-hidden className="flex size-4 shrink-0 items-center justify-center"><Beacon /></span>
                  <span>
                    In the 3D demo now: <span className="text-paper">{details.state}</span>
                  </span>
                </li>
              </ul>
            </div>
          </div>
        </Container>
      </section>

      {/* 2 · White: what it does + specs */}
      <section className="bg-paper py-16 md:py-26">
        <Container>
          <Reveal>
            <Label>What it does</Label>
            <h2 className="mt-3 max-w-3xl text-heading">Made for how you actually live.</h2>
          </Reveal>
          <div className="mt-10 grid gap-4 md:grid-cols-3">
            {details.features.map((f, i) => (
              <Reveal key={f.title} delay={i * 80} className="rounded-card border border-fog bg-cream p-7">
                <p className="text-caption text-amber-deep">0{i + 1}</p>
                <h3 className="mt-2 text-title">{f.title}</h3>
                <p className="mt-1.5 text-body text-graphite">{f.body}</p>
              </Reveal>
            ))}
          </div>

          <Reveal className="mt-16 grid gap-6 md:mt-20 md:grid-cols-[1fr_2fr]">
            <h2 className="text-subheading">Specs</h2>
            <dl className="divide-y divide-fog border-y border-fog">
              {details.specs.map(([label, value]) => (
                <div key={label} className="grid grid-cols-2 gap-4 py-3.5">
                  <dt className="text-body-sm text-graphite">{label}</dt>
                  <dd className="text-body-sm">{value}</dd>
                </div>
              ))}
            </dl>
          </Reveal>
        </Container>
      </section>

      {/* 3 · Cream: in the room */}
      <section className="py-16 md:py-26">
        <Container>
          <Reveal className="mb-10 flex items-end justify-between gap-6">
            <div>
              <Label>In the room</Label>
              <h2 className="mt-3 text-heading">See it in the {room.name}.</h2>
            </div>
            <span className="hidden sm:block">
              <TextLink href={`/rooms/${room.slug}`}>Shop the {room.name} →</TextLink>
            </span>
          </Reveal>
          <Reveal className="relative aspect-[4/5] overflow-hidden rounded-stage bg-panel sm:aspect-[16/8]">
            <Image
              src={roomImage(room).src}
              alt={roomImage(room).alt}
              fill
              sizes="(min-width: 1280px) 1200px, 100vw"
              className="object-cover"
            />
            <span aria-hidden className="absolute inset-0 bg-gradient-to-t from-ink/60 via-transparent to-transparent" />
            <DeviceCard
              label={`${room.name} · ${category.label}`}
              name={product.name}
              state={details.state}
              price={product.price}
              action={<SmallPillLink href={loftHref(product)}>Try in 3D</SmallPillLink>}
              className="absolute right-4 bottom-4 left-4 sm:right-auto sm:bottom-6 sm:left-6 sm:w-[260px]"
            />
          </Reveal>
        </Container>
      </section>

      {/* 4 · Dark: scenes that include this device */}
      {scenes.length > 0 && (
        <section className="bg-charcoal py-16 text-paper md:py-26">
          <Container>
            <Reveal>
              <Label onDark>Works with</Label>
              <h2 className="mt-3 mb-10 text-heading">
                In {scenes.length === 1 ? "a device bundle" : `${scenes.length} device bundles`}.
              </h2>
            </Reveal>
            <Reveal className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {scenes.map((s) => (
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
      )}

      {/* 5 · White: more for the room */}
      {more.length > 0 && (
        <section className="bg-paper py-16 md:py-26">
          <Container>
            <Reveal className="mb-10">
              <Label>Goes well with</Label>
              <h2 className="mt-3 text-heading">More for the {room.name}.</h2>
            </Reveal>
            <Reveal>
              <ProductGrid products={more} />
            </Reveal>
          </Container>
        </section>
      )}
    </>
  );
}
