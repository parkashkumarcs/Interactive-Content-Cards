"use server";

import { redirect } from "next/navigation";
import { aiConfig, generateCard, isCardType, MAX_INPUT_CHARS } from "@/lib/ai/generate";
import { claimAiGeneration, createMyCard, NotSignedInError } from "@/lib/data/cards";

export type GenerateState = { status: "idle" } | { status: "error"; message: string };

/**
 * Makes a draft card from pasted text and opens it in the editor. Nothing is
 * published: the creator checks the card first.
 */
export async function generateCardAction(_prev: GenerateState, formData: FormData): Promise<GenerateState> {
  const config = aiConfig();
  if (!config) return { status: "error", message: "AI generation is not set up on this site." };

  const raw = formData.get("text");
  const text = typeof raw === "string" ? raw.trim() : "";
  if (text.length < 20) return { status: "error", message: "Paste a little more text: at least a sentence or two." };
  if (text.length > MAX_INPUT_CHARS) {
    return { status: "error", message: `That is ${text.length.toLocaleString("en-US")} characters; the limit is ${MAX_INPUT_CHARS.toLocaleString("en-US")}.` };
  }
  const type = formData.get("type");
  const cardType = isCardType(type) ? type : null;

  let id: string;
  try {
    if (!(await claimAiGeneration(config.dailyLimit))) {
      return {
        status: "error",
        message: `You have made ${config.dailyLimit} cards with AI in the last 24 hours, which is the daily limit. You can still make cards by hand.`,
      };
    }
    const result = await generateCard(config, text, cardType);
    if (!result.ok) {
      // Log why, never the creator's text.
      console.error(`AI generation failed (${config.model}): ${result.detail ?? result.message}`);
      return { status: "error", message: result.message };
    }
    id = await createMyCard(result.card);
  } catch (err) {
    if (err instanceof NotSignedInError) redirect("/login?next=/dashboard");
    console.error(err);
    return { status: "error", message: "Something went wrong on the server. Please try again." };
  }
  redirect(`/edit/${id}`);
}
