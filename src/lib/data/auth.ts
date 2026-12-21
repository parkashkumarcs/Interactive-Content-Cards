import { createSupabaseServer } from "@/lib/supabase/server";

export interface CurrentUser {
  id: string;
  email: string;
}

/**
 * The signed-in user, verified with Supabase Auth (not just read from the
 * cookie). Returns null when signed out or when Supabase is not configured.
 * Reads cookies, so call it inside a <Suspense> boundary or a Server Action.
 */
export async function getCurrentUser(): Promise<CurrentUser | null> {
  const supabase = await createSupabaseServer();
  if (!supabase) return null;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user ? { id: user.id, email: user.email ?? "" } : null;
}
