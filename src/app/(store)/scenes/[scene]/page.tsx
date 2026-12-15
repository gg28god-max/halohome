import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SCENES, formatPrice, getScene, productsInScene, sceneImage } from "@/lib/catalog";
import { Container, DarkHero, PillLink, ProductGrid } from "@/components/store/ui";

type Params = { params: Promise<{ scene: string }> };

export function generateStaticParams() {
  return SCENES.map((s) => ({ scene: s.slug }));
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const scene = getScene((await params).scene);
  return scene ? { title: `${scene.name} scene`, description: scene.tagline } : {};
}

export default async function ScenePage({ params }: Params) {
  const scene = getScene((await params).scene);
  if (!scene) notFound();
  const products = productsInScene(scene);
  const total = products.reduce((sum, p) => sum + p.price, 0);

  return (
    <>
      <DarkHero label="Scene" title={scene.name} lede={scene.tagline} image={sceneImage(scene)}>
        <PillLink href="/checkout" onDark>Get the {scene.name} kit · {formatPrice(total)}</PillLink>
        <PillLink href="/loft" onDark variant="secondary">Try it in the loft</PillLink>
      </DarkHero>
      <section className="py-16 md:py-20">
        <Container>
          <p className="mb-8 tabular-nums text-caption text-graphite">{products.length} devices in this kit</p>
          <ProductGrid products={products} />
        </Container>
      </section>
    </>
  );
}
