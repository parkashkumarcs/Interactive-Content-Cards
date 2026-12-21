import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CardView } from "@/components/cards/CardView";
import { findSample, SAMPLE_CARDS } from "@/lib/cards/samples";
import { previewImageMetadata } from "@/lib/og/metadata";

/**
 * The viewer page for a single card, the way a shared link will show it.
 * For now it serves the sample cards; published cards will come from the database.
 */

export function generateStaticParams() {
  return SAMPLE_CARDS.map(({ id }) => ({ id }));
}

export async function generateMetadata(props: PageProps<"/demo/[id]">): Promise<Metadata> {
  const { id } = await props.params;
  const sample = findSample(id);
  if (!sample) return {};
  return previewImageMetadata(sample.card, `/demo/${id}`, `/demo/${id}/og`);
}

export default async function DemoCardPage(props: PageProps<"/demo/[id]">) {
  const { id } = await props.params;
  const sample = findSample(id);
  if (!sample) notFound();

  return (
    <main className="page">
      <CardView card={sample.card} headingLevel={1} />
    </main>
  );
}
