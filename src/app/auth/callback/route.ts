import { NextResponse, type NextRequest } from "next/server";
import { safeNextPath } from "@/lib/next-path";
import { createSupabaseServer } from "@/lib/supabase/server";

/**
 * The sign-in email links here with a one-time code. Exchanging it sets the
 * session cookie, then the visitor continues to where they were going.
 */
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const next = safeNextPath(request.nextUrl.searchParams.get("next"));

  if (code) {
    const supabase = await createSupabaseServer();
    const result = await supabase?.auth.exchangeCodeForSession(code);
    if (result && !result.error) {
      return NextResponse.redirect(new URL(next, request.nextUrl.origin));
    }
    console.error("Sign-in code exchange failed:", result?.error?.message ?? "Supabase not configured");
  }

  const login = new URL("/login", request.nextUrl.origin);
  login.searchParams.set("error", "link");
  return NextResponse.redirect(login);
}
