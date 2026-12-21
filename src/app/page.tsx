import Link from "next/link";
import { CardView } from "@/components/cards/CardView";
import { SAMPLE_CARDS } from "@/lib/cards/samples";
import { SITE_NAME } from "@/lib/site";

export default function Home() {
  return (
    <main className="page">
      <header className="page-head">
        <h1>{SITE_NAME}</h1>
        <p>Interactive Content Cards: share a table, chart, comparison or calculator as one link instead of a static image.</p>
        <p>
          <Link href="/dashboard" className="button button-primary">
            Make a card
          </Link>
        </p>
      </header>

      <div className="gallery">
        {SAMPLE_CARDS.map(({ id, card }) => (
          <section key={id} className="gallery-item">
            <CardView card={card} />
            <Link href={`/demo/${id}`}>Open as a shareable page →</Link>
          </section>
        ))}
      </div>
    </main>
  );
}
