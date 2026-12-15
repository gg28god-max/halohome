import Link from "next/link";
import { CATEGORIES, ROOMS } from "@/lib/catalog";
import { Container } from "@/components/store/ui";
import { Wordmark } from "@/components/store/SiteNav";

export default function SiteFooter() {
  const cols = [
    { title: "Shop", links: CATEGORIES.slice(0, 5).map((c) => ({ href: `/shop?category=${c.id}`, label: c.label })) },
    { title: "Rooms", links: ROOMS.map((r) => ({ href: `/rooms/${r.slug}`, label: r.name })) },
    {
      title: "Help",
      links: [
        { href: "/loft", label: "Try devices in 3D" },
        { href: "/checkout", label: "Bag & checkout" },
      ],
    },
  ];
  return (
    <footer className="bg-charcoal text-stone">
      <Container className="grid gap-10 py-16 md:grid-cols-[2fr_1fr_1fr_1fr]">
        <div>
          <Wordmark className="text-paper" />
          <p className="mt-3 text-body-sm">Smart home devices you can try in 3D.</p>
        </div>
        {cols.map((col) => (
          <div key={col.title}>
            <h2 className="mb-4 text-body-sm font-medium text-paper">{col.title}</h2>
            <ul className="space-y-2 text-body-sm">
              {col.links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="hover:text-paper">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </Container>
      <Container className="border-t border-steel py-6 text-caption">© HaloHome. Prices shown are placeholders.</Container>
    </footer>
  );
}
