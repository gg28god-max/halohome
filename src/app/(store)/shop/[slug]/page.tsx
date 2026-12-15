import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  PRODUCTS,
  formatPrice,
  getCategory,
  getProduct,
  loftHref,
  roomById,
  scenesWithProduct,
} from "@/lib/catalog";
import { ComingNext, Container, Label, PillLink } from "@/components/store/ui";

type Params = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return PRODUCTS.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const product = getProduct((await params).slug);
  return product ? { title: product.name, description: product.tagline } : {};
}

export default async function ProductPage({ params }: Params) {
  const product = getProduct((await params).slug);
  if (!product) notFound();
  const scenes = scenesWithProduct(product.slug);

  return (
    <>
      <section className="bg-charcoal text-paper">
        <Container className="grid items-center gap-12 py-16 md:grid-cols-[1.15fr_1fr] md:py-24">
          <div className="grid aspect-[4/3] place-items-center rounded-stage bg-panel text-caption text-stone">
            Device render
          </div>
          <div>
            <Label onDark>
              {getCategory(product.category).label} · {product.rooms.map((r) => roomById(r).name).join(", ")}
            </Label>
            <h1 className="mt-4 text-heading">{product.name}</h1>
            <p className="mt-4 max-w-[34rem] text-body-lg text-stone">{product.tagline}</p>
            <p className="mt-6 font-mono text-subheading">{formatPrice(product.price)}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <PillLink href="/checkout" onDark>Add to bag</PillLink>
              <PillLink href={loftHref(product)} onDark variant="secondary">Try in loft</PillLink>
            </div>
          </div>
        </Container>
      </section>

      <section className="py-16">
        <Container className="space-y-10">
          {scenes.length > 0 && (
            <div>
              <h2 className="text-subheading">Part of these scenes</h2>
              <div className="mt-4 flex flex-wrap gap-2">
                {scenes.map((s) => (
                  <Link key={s.slug} href={`/scenes/${s.slug}`} className="rounded-full border border-ink/15 px-4 py-2 text-body-sm font-medium hover:border-ink/40">
                    {s.name}
                  </Link>
                ))}
              </div>
            </div>
          )}
          <ComingNext
            items={[
              "Device render in the hero and variant chips",
              "\"What it does\": 3 feature cards",
              "\"In the room\": loft render with the live device card",
              "Specs table (labels in graphite, values in mono)",
            ]}
          />
        </Container>
      </section>
    </>
  );
}
