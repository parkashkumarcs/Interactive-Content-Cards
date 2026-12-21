import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CardView } from "@/components/cards/CardView";
import { getPublishedCard } from "@/lib/data/cards";
import { previewImageMetadata } from "@/lib/og/metadata";

/**
 * A published card at its public link. This is the page a LinkedIn post
 * points to. No sign-in, and it never reads cookies, so the card data is
 * served from the cache.
 */

export async function generateMetadata(props: PageProps<"/c/[slug]">): Promise<Metadata> {
  const { slug } = await props.params;
  const published = await getPublishedCard(slug);
  if (!published) return { title: "Card not found", robots: { index: false } };
  const { card, version } = published;
  return previewImageMetadata(card, `/c/${slug}`, `/c/${slug}/og?v=${version}`);
}

export default function PublicCardPage(props: PageProps<"/c/[slug]">) {
  return (
    <main className="page">
      <Suspense fallback={<div className="icc icc-loading" aria-busy="true" />}>
        <PublishedCard params={props.params} />
      </Suspense>
    </main>
  );
}

async function PublishedCard({ params }: Pick<PageProps<"/c/[slug]">, "params">) {
  const { slug } = await params;
  const published = await getPublishedCard(slug);
  if (!published) notFound();
  return <CardView card={published.card} headingLevel={1} />;
}
