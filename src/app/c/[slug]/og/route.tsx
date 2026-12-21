import type { NextRequest } from "next/server";
import { getPublishedCard } from "@/lib/data/cards";
import { cardImageResponse } from "@/lib/og/CardImage";

/**
 * The preview image for a published card (1200 × 630 PNG). The page links
 * here with `?v=<version>`, which changes on every publish. A request for the
 * current version is cached for a year; anything else for a few minutes.
 */
export async function GET(request: NextRequest, ctx: RouteContext<"/c/[slug]/og">) {
  const { slug } = await ctx.params;
  const published = await getPublishedCard(slug);
  if (!published) return new Response("Not found", { status: 404 });

  const current = request.nextUrl.searchParams.get("v") === published.version;
  return cardImageResponse(published.card, {
    "Cache-Control": current
      ? "public, max-age=31536000, immutable"
      : "public, max-age=300, stale-while-revalidate=3600",
  });
}
