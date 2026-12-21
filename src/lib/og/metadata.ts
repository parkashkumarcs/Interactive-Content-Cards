import type { Metadata } from "next";
import type { Card } from "@/lib/cards/types";
import { OG_HEIGHT, OG_WIDTH } from "./layout";

/**
 * Title, description and preview-image tags for a card page. `imagePath`
 * should carry a version (e.g. `?v=…`) that changes when the card changes,
 * so link-preview caches fetch the new image.
 */
export function previewImageMetadata(card: Card, pagePath: string, imagePath: string): Metadata {
  const description = card.subtitle ?? "An interactive card. Open it to explore the data.";
  const image = { url: imagePath, width: OG_WIDTH, height: OG_HEIGHT, alt: `Preview of “${card.title}”` };
  return {
    title: card.title,
    description,
    alternates: { canonical: pagePath },
    openGraph: { type: "website", title: card.title, description, url: pagePath, images: [image] },
    twitter: { card: "summary_large_image", title: card.title, description, images: [image] },
  };
}
