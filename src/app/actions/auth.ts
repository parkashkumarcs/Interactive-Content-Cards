"use server";

import { redirect } from "next/navigation";
import { safeNextPath } from "@/lib/next-path";
import { SITE_URL } from "@/lib/site";
import { createSupabaseServer } from "@/lib/supabase/server";

export type SignInState = { status: "idle" } | { status: "sent"; email: string } | { status: "error"; message: string };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Email a one-time sign-in link. */
export async function signInAction(_prev: SignInState, formData: FormData): Promise<SignInState> {
  const email = String(formData.get("email") ?? "").trim();
  const next = safeNextPath(formData.get("next"));
  if (!EMAIL.test(email) || email.length > 254) {
    return { status: "error", message: "Please enter a valid email address." };
  }

  const supabase = await createSupabaseServer();
  if (!supabase) return { status: "error", message: "Sign-in is not set up yet (Supabase is not connected)." };

  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: `${SITE_URL}/auth/callback?next=${encodeURIComponent(next)}` },
  });
  if (error) {
    console.error("signInWithOtp failed:", error.message);
    const message =
      error.status === 429
        ? "Too many sign-in emails were requested. Please wait a minute and try again."
        : "We could not send the sign-in email. Please try again.";
    return { status: "error", message };
  }
  return { status: "sent", email };
}

export async function signOutAction(): Promise<void> {
  const supabase = await createSupabaseServer();
  await supabase?.auth.signOut();
  redirect("/");
}
