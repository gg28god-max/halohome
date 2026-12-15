import SiteNav from "@/components/store/SiteNav";
import SiteFooter from "@/components/store/SiteFooter";

/** Every storefront page: nav, content on cream, dark footer. The loft (/loft) sits outside this group. */
export default function StoreLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-cream font-brand text-ink selection:bg-amber/40 selection:text-ink">
      <SiteNav />
      <main className="flex-1">{children}</main>
      <SiteFooter />
    </div>
  );
}
