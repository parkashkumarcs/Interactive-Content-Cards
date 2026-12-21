import { cacheLife, cacheTag } from "next/cache";
import { newSlug, SLUG_PATTERN } from "@/lib/cards/slug";
import type { Card, CardType } from "@/lib/cards/types";
import { validateCard } from "@/lib/cards/validate";
import { createSupabasePublic, createSupabaseServer } from "@/lib/supabase/server";

/**
 * All card reads and writes. The owner functions use the visitor's own
 * Supabase session, so the database's row-level security decides what they
 * can touch; nothing here trusts an id or owner sent by the browser.
 */

export type CardStatus = "draft" | "published";

export interface CardSummary {
  id: string;
  type: CardType;
  title: string;
  status: CardStatus;
  slug: string | null;
  updatedAt: string;
}

export interface OwnedCard extends CardSummary {
  content: Card;
  published: Card | null;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isCardId(id: string): boolean {
  return UUID.test(id);
}

export function publicCardTag(slug: string): string {
  return `card:${slug}`;
}

async function ownerClient() {
  const supabase = await createSupabaseServer();
  if (!supabase) throw new Error("Supabase is not configured");
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new NotSignedInError();
  return { supabase, user };
}

export class NotSignedInError extends Error {
  constructor() {
    super("Not signed in");
  }
}

type Row = {
  id: string;
  type: CardType;
  title: string;
  status: CardStatus;
  slug: string | null;
  updated_at: string;
  content?: unknown;
  published_content?: unknown;
};

function toSummary(r: Row): CardSummary {
  return { id: r.id, type: r.type, title: r.title, status: r.status, slug: r.slug, updatedAt: r.updated_at };
}

export async function listMyCards(): Promise<CardSummary[]> {
  const { supabase } = await ownerClient();
  const { data, error } = await supabase
    .from("cards")
    .select("id, type, title, status, slug, updated_at")
    .order("updated_at", { ascending: false })
    .limit(200);
  if (error) throw new Error(`Could not load cards: ${error.message}`);
  return (data as Row[]).map(toSummary);
}

/** One of the visitor's cards, or null if it does not exist or is not theirs. */
export async function getMyCard(id: string): Promise<OwnedCard | null> {
  if (!isCardId(id)) return null;
  const { supabase } = await ownerClient();
  const { data, error } = await supabase
    .from("cards")
    .select("id, type, title, status, slug, updated_at, content, published_content")
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(`Could not load the card: ${error.message}`);
  if (!data) return null;
  const row = data as Row;
  // Re-validate what comes out of the database: it also puts keys in a stable order.
  const content = validateCard(row.content);
  if (!content.ok) throw new Error(`Stored card ${id} is invalid: ${content.errors.join("; ")}`);
  const published = row.published_content ? validateCard(row.published_content) : null;
  return {
    ...toSummary(row),
    content: content.card,
    published: published?.ok ? published.card : null,
  };
}

export async function createMyCard(card: Card): Promise<string> {
  const { supabase, user } = await ownerClient();
  const { data, error } = await supabase
    .from("cards")
    .insert({ owner_id: user.id, type: card.type, title: card.title, content: card })
    .select("id")
    .single();
  if (error) throw new Error(`Could not create the card: ${error.message}`);
  return (data as { id: string }).id;
}

/**
 * Counts one AI generation for the signed-in user. Returns false when they
 * have used `dailyLimit` in the last 24 hours. See the ai_generations migration.
 */
export async function claimAiGeneration(dailyLimit: number): Promise<boolean> {
  const { supabase } = await ownerClient();
  const { data, error } = await supabase.rpc("claim_ai_generation", { p_daily_limit: dailyLimit });
  if (error) throw new Error(`Could not check the AI limit: ${error.message}`);
  return data === true;
}

/** Save the working copy. The card must already be validated. */
export async function saveMyCard(id: string, card: Card): Promise<boolean> {
  if (!isCardId(id)) return false;
  const { supabase } = await ownerClient();
  const { data, error } = await supabase
    .from("cards")
    .update({ type: card.type, title: card.title, content: card })
    .eq("id", id)
    .select("id");
  if (error) throw new Error(`Could not save the card: ${error.message}`);
  return data.length === 1;
}

/**
 * Copy the saved working copy to the public link. Gives the card a link code
 * on first publish and keeps it afterwards. Returns the code, or null if the
 * card is not the visitor's.
 */
export async function publishMyCard(id: string): Promise<string | null> {
  const card = await getMyCard(id);
  if (!card) return null;
  const { supabase } = await ownerClient();

  // A clash between random codes is very unlikely; retry a few times if one happens.
  for (let attempt = 0; attempt < 5; attempt++) {
    const slug = card.slug ?? newSlug();
    const { data, error } = await supabase
      .from("cards")
      .update({
        status: "published",
        slug,
        published_content: card.content,
        published_at: new Date().toISOString(),
      })
      .eq("id", id)
      .select("slug");
    if (!error) return data.length === 1 ? slug : null;
    if (error.code !== "23505" || card.slug) throw new Error(`Could not publish: ${error.message}`);
  }
  throw new Error("Could not find a free link code. Please try again.");
}

/** Take the public link offline. The link code is kept for a later re-publish. */
export async function unpublishMyCard(id: string): Promise<string | null> {
  if (!isCardId(id)) return null;
  const { supabase } = await ownerClient();
  const { data, error } = await supabase
    .from("cards")
    .update({ status: "draft" })
    .eq("id", id)
    .select("slug");
  if (error) throw new Error(`Could not unpublish: ${error.message}`);
  return (data as { slug: string | null }[])[0]?.slug ?? null;
}

export async function deleteMyCard(id: string): Promise<string | null> {
  if (!isCardId(id)) return null;
  const { supabase } = await ownerClient();
  const { data, error } = await supabase.from("cards").delete().eq("id", id).select("slug");
  if (error) throw new Error(`Could not delete: ${error.message}`);
  return (data as { slug: string | null }[])[0]?.slug ?? null;
}

/**
 * The published card behind a public link, or null. Cached on the server and
 * tagged per link, so publish, unpublish and delete refresh it at once.
 * The stored copy is validated again before it is rendered, because the
 * database accepts any JSON its owner writes.
 */
export interface PublishedCard {
  card: Card;
  /** Changes on every publish; used to version the preview image URL. */
  version: string;
}

export async function getPublishedCard(slug: string): Promise<PublishedCard | null> {
  // Reject malformed codes before they reach the cache or the database.
  if (!SLUG_PATTERN.test(slug)) return null;
  return loadPublishedCard(slug);
}

async function loadPublishedCard(slug: string): Promise<PublishedCard | null> {
  "use cache";
  cacheTag(publicCardTag(slug));
  cacheLife("hours");

  const supabase = createSupabasePublic();
  if (!supabase) return null;
  const { data, error } = await supabase.rpc("get_published_card", { p_slug: slug });
  if (error) throw new Error(`Could not load the card: ${error.message}`);
  const row = (data as { content: unknown; published_at: string | null }[] | null)?.[0];
  if (!row) return null;
  const result = validateCard(row.content);
  if (!result.ok) return null;
  const time = row.published_at ? Date.parse(row.published_at) : NaN;
  return { card: result.card, version: Number.isFinite(time) ? time.toString(36) : "0" };
}
