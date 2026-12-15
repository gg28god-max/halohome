import type { Metadata } from "next";
import Link from "next/link";
import { CATEGORIES, PRODUCTS, type CategoryId } from "@/lib/catalog";
import { Container, DarkHero, ProductGrid } from "@/components/store/ui";

export const metadata: Metadata = { title: "Shop" };

export default async function ShopPage({ searchParams }: { searchParams: Promise<{ category?: string }> }) {
  const { category } = await searchParams;
  const active = CATEGORIES.find((c) => c.id === category)?.id as CategoryId | undefined;
  const products = active ? PRODUCTS.filter((p) => p.category === active) : PRODUCTS;
  const used = CATEGORIES.filter((c) => PRODUCTS.some((p) => p.category === c.id));

  const chip = (selected: boolean) =>
    `rounded-full px-4 py-2 text-body-sm font-medium transition ${
      selected ? "bg-ink text-paper" : "border border-ink/15 hover:border-ink/40"
    }`;

  return (
    <>
      <DarkHero label="Shop" title="Every device in the loft." lede="All of them can be tried in 3D before you buy." />
      <section className="py-16 md:py-20">
        <Container>
          <nav aria-label="Categories" className="mb-12 flex flex-wrap gap-2">
            <Link href="/shop" className={chip(!active)} aria-current={!active ? "page" : undefined}>
              All
            </Link>
            {used.map((c) => (
              <Link
                key={c.id}
                href={`/shop?category=${c.id}`}
                className={chip(active === c.id)}
                aria-current={active === c.id ? "page" : undefined}
              >
                {c.label}
              </Link>
            ))}
          </nav>
          <p className="mb-8 tabular-nums text-caption text-graphite">{products.length} devices</p>
          <ProductGrid products={products} />
        </Container>
      </section>
    </>
  );
}
