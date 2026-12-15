import type { Metadata } from "next";
import { ComingNext, Container, PillLink } from "@/components/store/ui";

export const metadata: Metadata = { title: "Checkout", robots: { index: false } };

const STEPS = ["Details", "Delivery", "Payment"];

export default function CheckoutPage() {
  return (
    <section className="bg-paper py-16 md:py-24">
      <Container className="max-w-3xl">
        <h1 className="text-heading">Checkout</h1>
        <ol className="mt-8 flex gap-6 border-b border-fog pb-4 text-body-sm">
          {STEPS.map((s, i) => (
            <li key={s} className={i === 0 ? "font-medium text-ink" : "text-graphite"}>
              <span className="mr-2 tabular-nums">{i + 1}</span>
              {s}
            </li>
          ))}
        </ol>
        <p className="mt-10 text-body text-graphite">Your bag is empty.</p>
        <div className="mt-6">
          <PillLink href="/shop">Shop devices</PillLink>
        </div>
        <div className="mt-12">
          <ComingNext
            items={[
              "Bag drawer and a working bag (step 5)",
              "3-step form: details, delivery, payment",
              "Decide first: real payments (for example Stripe) or a demo flow",
            ]}
          />
        </div>
      </Container>
    </section>
  );
}
