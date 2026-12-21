/**
 * Supabase settings from .env.local. Returns null when they are missing, so
 * the app can show a "not connected" message instead of crashing.
 */
export function supabaseConfig(): { url: string; key: string } | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  // Supabase now calls this the "publishable" key; older projects call it the "anon" key.
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return { url, key };
}
