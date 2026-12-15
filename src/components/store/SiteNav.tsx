import Link from "next/link";
import { Container } from "@/components/store/ui";

const LINKS = [
  { href: "/shop", label: "Shop" },
  { href: "/rooms", label: "Shop by room" },
  { href: "/loft", label: "Try in 3D" },
];

export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <Link href="/" className={`flex items-center gap-2 text-[18px] font-semibold tracking-tight ${className}`}>
      <span aria-hidden className="inline-block size-[18px] rounded-full border-2 border-current" />
      HaloHome
    </Link>
  );
}

export default function SiteNav() {
  return (
    <>
      <div className="bg-panel py-2.5 text-center text-label uppercase text-white/80">
        Free shipping on room kits ·{" "}
        <Link href="/loft" className="text-amber hover:underline">
          Try any device in 3D →
        </Link>
      </div>
      <header className="sticky top-0 z-40 border-b border-steel bg-charcoal text-paper">
        <Container className="flex h-[68px] items-center gap-8">
          <Wordmark />
          <nav aria-label="Main" className="hidden items-center gap-6 text-body-sm font-medium text-white/72 md:flex">
            {LINKS.map((l) => (
              <Link key={l.href} href={l.href} className="hover:text-paper">
                {l.label}
              </Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-5 text-body-sm font-medium">
            <Link href="/checkout" className="hover:text-amber">
              Bag (0)
            </Link>
            <Link
              href="/loft"
              className="rounded-full bg-paper px-[18px] py-2.5 text-ink transition hover:bg-cream"
            >
              Try in 3D
            </Link>
          </div>
        </Container>
      </header>
    </>
  );
}
