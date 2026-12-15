/**
 * Storefront building blocks (DESIGN.md §6). Skeleton versions: structure and
 * tokens are final, visual polish comes page by page in step 5.
 */
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { formatPrice, loftHref, productImage, type Img, type Product } from "@/lib/catalog";

export function Container({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`mx-auto w-full max-w-page px-5 md:px-10 ${className}`}>{children}</div>;
}

export function Label({ children, onDark = false }: { children: ReactNode; onDark?: boolean }) {
  return (
    <p className={`text-label uppercase ${onDark ? "text-amber" : "text-amber-deep"}`}>{children}</p>
  );
}

type PillVariant = "primary" | "secondary";

export function PillLink({
  href,
  children,
  variant = "primary",
  onDark = false,
  className = "",
}: {
  href: string;
  children: ReactNode;
  variant?: PillVariant;
  onDark?: boolean;
  className?: string;
}) {
  const styles = {
    primary: onDark ? "bg-paper text-ink hover:bg-cream" : "bg-ink text-paper hover:bg-panel",
    secondary: onDark
      ? "border border-white/30 text-paper hover:border-white/60"
      : "border border-ink/20 text-ink hover:border-ink/50",
  }[variant];
  return (
    <Link
      href={href}
      className={`inline-flex items-center gap-2 rounded-full px-7 py-3.5 text-[15px] font-medium transition duration-200 ease-out-soft hover:-translate-y-px focus-visible:outline-2 focus-visible:outline-offset-2 ${
        onDark ? "focus-visible:outline-amber" : "focus-visible:outline-amber-deep"
      } ${styles} ${className}`}
    >
      {children}
    </Link>
  );
}

export function TextLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="text-body-sm font-medium underline decoration-1 underline-offset-4 hover:decoration-2">
      {children}
    </Link>
  );
}

/** Dark band that opens most pages. */
export function DarkHero({
  label,
  title,
  lede,
  children,
  image,
}: {
  label: string;
  title: string;
  lede?: string;
  children?: ReactNode;
  /** Wide loft render shown under the headline */
  image?: Img;
}) {
  return (
    <section className="bg-charcoal text-paper">
      <Container className="py-20 md:py-28">
        <Label onDark>{label}</Label>
        <h1 className="mt-5 max-w-4xl text-display">{title}</h1>
        {lede && <p className="mt-6 max-w-[34rem] text-body-lg text-stone">{lede}</p>}
        {children && <div className="mt-9 flex flex-wrap gap-3">{children}</div>}
        {image && <Stage image={image} priority className="mt-14 aspect-[16/8]" />}
      </Container>
    </section>
  );
}

/** A loft render in a rounded frame. */
export function Stage({
  image,
  className = "",
  priority = false,
  sizes = "(min-width: 1280px) 1200px, 100vw",
  children,
}: {
  image: Img;
  className?: string;
  priority?: boolean;
  sizes?: string;
  children?: ReactNode;
}) {
  return (
    <div className={`relative overflow-hidden rounded-stage bg-panel ${className}`}>
      <Image src={image.src} alt={image.alt} fill priority={priority} sizes={sizes} className="object-cover" />
      {children}
    </div>
  );
}

export function SectionHead({ title, action }: { title: string; action?: ReactNode }) {
  return (
    <div className="mb-10 flex items-end justify-between gap-6">
      <h2 className="text-heading">{title}</h2>
      {action}
    </div>
  );
}

export function ProductCard({ product }: { product: Product }) {
  return (
    <article className="group">
      <Link href={`/shop/${product.slug}`} className="block">
        {/* Close-up captured from the loft's device camera */}
        <div className="relative aspect-[4/3] overflow-hidden rounded-image bg-panel transition duration-200 group-hover:shadow-soft">
          <Image
            src={productImage(product).src}
            alt={productImage(product).alt}
            fill
            sizes="(min-width: 1024px) 400px, (min-width: 640px) 50vw, 100vw"
            className="object-cover transition duration-500 ease-out-soft group-hover:scale-[1.03]"
          />
        </div>
        <div className="mt-5 flex items-baseline justify-between gap-4">
          <h3 className="text-[18px] leading-6 font-medium tracking-[-0.01em]">{product.name}</h3>
          <span className="shrink-0 text-[16px] leading-6 font-medium">{formatPrice(product.price)}</span>
        </div>
      </Link>
      <p className="mt-1.5 line-clamp-1 text-body-sm text-graphite">{product.tagline}</p>
      <Link
        href={loftHref(product)}
        className="mt-4 inline-flex items-center gap-1.5 text-body-sm font-medium text-ink/70 transition duration-150 hover:text-ink"
      >
        <span aria-hidden className="size-1.5 rounded-full bg-amber-deep" />
        Try in 3D
      </Link>
    </article>
  );
}

export function ProductGrid({ products }: { products: Product[] }) {
  return (
    <div className="grid grid-cols-1 gap-x-5 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
      {products.map((p) => (
        <ProductCard key={p.slug} product={p} />
      ))}
    </div>
  );
}

/** Marks what a skeleton page will contain once it is designed (step 5). */
export function ComingNext({ items }: { items: string[] }) {
  return (
    <div className="rounded-card border border-dashed border-ink/20 p-6">
      <p className="text-label uppercase text-graphite">Designed in step 5</p>
      <ul className="mt-3 list-disc space-y-1 pl-5 text-body-sm text-graphite">
        {items.map((i) => (
          <li key={i}>{i}</li>
        ))}
      </ul>
    </div>
  );
}

/** The loft's pulsing amber dot: "you can try this". */
export function Beacon({ active = true }: { active?: boolean }) {
  return (
    <span aria-hidden className="relative block size-3.5">
      {active && <span className="halo-beacon-ring absolute inset-0 rounded-full bg-amber/70" />}
      <span
        className={`halo-beacon-core absolute inset-0 rounded-full border-2 border-paper/90 ${
          active ? "bg-amber shadow-[0_0_14px_3px_rgba(255,170,98,0.75)]" : "bg-amber/50"
        }`}
      />
    </span>
  );
}

/** The shopping version of the loft's hover card (DESIGN.md §6 "Device card"). */
export function DeviceCard({
  label,
  name,
  state,
  price,
  action,
  children,
  className = "",
}: {
  label: string;
  name: string;
  state: string;
  price: number;
  action?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <div className={`rounded-card border border-white/12 bg-panel/80 p-4 text-paper backdrop-blur-md ${className}`}>
      <p className="text-label uppercase text-amber">{label}</p>
      <p className="mt-1.5 text-[15px] font-medium">{name}</p>
      <p className="mt-1 text-caption text-stone">{state}</p>
      <div className="mt-4 flex items-center justify-between gap-3">
        <span className="text-body-sm">{formatPrice(price)}</span>
        {action}
      </div>
      {children}
    </div>
  );
}

/** Small white pill used inside device cards. */
export function SmallPillLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="rounded-full bg-paper px-4 py-2 text-caption font-medium text-ink transition duration-200 hover:bg-cream focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber"
    >
      {children}
    </Link>
  );
}

export function Tag({ children }: { children: ReactNode }) {
  return <span className="inline-block rounded-tag bg-mist px-2.5 py-1 text-caption font-medium text-graphite">{children}</span>;
}
