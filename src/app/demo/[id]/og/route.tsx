import { findSample, SAMPLE_CARDS } from "@/lib/cards/samples";
import { cardImageResponse } from "@/lib/og/CardImage";

/** Preview images for the sample cards, rendered at build time. */

export function generateStaticParams() {
  return SAMPLE_CARDS.map(({ id }) => ({ id }));
}

export async function GET(_request: Request, ctx: RouteContext<"/demo/[id]/og">) {
  const { id } = await ctx.params;
  const sample = findSample(id);
  if (!sample) return new Response("Not found", { status: 404 });
  return cardImageResponse(sample.card, { "Cache-Control": "public, max-age=86400" });
}
