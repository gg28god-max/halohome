import { Container, PillLink } from "@/components/store/ui";

export default function NotFound() {
  return (
    <section className="py-28">
      <Container>
        <h1 className="text-heading">That page isn’t in the loft.</h1>
        <p className="mt-4 text-body-lg text-graphite">It may have moved, or the link is wrong.</p>
        <div className="mt-8">
          <PillLink href="/shop">Shop all devices</PillLink>
        </div>
      </Container>
    </section>
  );
}
