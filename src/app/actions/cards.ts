"use server";

import { refresh, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { starterCard } from "@/lib/cards/templates";
import { CARD_TYPES, type CardType } from "@/lib/cards/types";
import { validateCard } from "@/lib/cards/validate";
import {
  createMyCard,
  deleteMyCard,
  NotSignedInError,
  publicCardTag,
  publishMyCard,
  saveMyCard,
  unpublishMyCard,
} from "@/lib/data/cards";

export type ActionResult = { ok: true; slug?: string | null } | { ok: false; errors: string[] };

/** Turn thrown errors into a message for the editor. Sign-out sends the visitor to log in. */
async function guard(run: () => Promise<ActionResult>): Promise<ActionResult> {
  try {
    return await run();
  } catch (err) {
    if (err instanceof NotSignedInError) redirect("/login");
    console.error(err);
    return { ok: false, errors: ["Something went wrong on the server. Please try again."] };
  }
}

export async function createCardAction(formData: FormData): Promise<void> {
  const type = formData.get("type");
  if (typeof type !== "string" || !CARD_TYPES.includes(type as CardType)) return;
  let id: string;
  try {
    id = await createMyCard(starterCard(type as CardType));
  } catch (err) {
    if (err instanceof NotSignedInError) redirect("/login");
    throw err;
  }
  redirect(`/edit/${id}`);
}

/** Save the working copy. The card is validated here again; the editor's check is only a convenience. */
export async function saveCardAction(id: string, input: unknown): Promise<ActionResult> {
  return guard(async () => {
    const result = validateCard(input);
    if (!result.ok) return { ok: false, errors: result.errors };
    const saved = await saveMyCard(id, result.card);
    return saved ? { ok: true } : { ok: false, errors: ["This card was not found."] };
  });
}

/** Save, then copy the working copy to the public link. */
export async function publishCardAction(id: string, input: unknown): Promise<ActionResult> {
  return guard(async () => {
    const result = validateCard(input);
    if (!result.ok) return { ok: false, errors: result.errors };
    if (!(await saveMyCard(id, result.card))) return { ok: false, errors: ["This card was not found."] };
    const slug = await publishMyCard(id);
    if (!slug) return { ok: false, errors: ["This card was not found."] };
    updateTag(publicCardTag(slug));
    return { ok: true, slug };
  });
}

export async function unpublishCardAction(id: string): Promise<ActionResult> {
  return guard(async () => {
    const slug = await unpublishMyCard(id);
    if (slug) updateTag(publicCardTag(slug));
    return { ok: true, slug };
  });
}

export async function deleteCardAction(formData: FormData): Promise<void> {
  const id = formData.get("id");
  if (typeof id !== "string") return;
  try {
    const slug = await deleteMyCard(id);
    if (slug) updateTag(publicCardTag(slug));
  } catch (err) {
    if (err instanceof NotSignedInError) redirect("/login");
    throw err;
  }
  refresh();
}
