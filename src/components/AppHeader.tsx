import Link from "next/link";
import { signOutAction } from "@/app/actions/auth";
import { SITE_NAME } from "@/lib/site";

/** Top bar for signed-in pages. It reads no session, so it stays in the static shell. */
export function AppHeader() {
  return (
    <header className="app-header">
      <Link href="/" className="app-brand">
        {SITE_NAME}
      </Link>
      <nav className="app-nav">
        <Link href="/dashboard">My cards</Link>
        <form action={signOutAction}>
          <button type="submit" className="link-button">
            Sign out
          </button>
        </form>
      </nav>
    </header>
  );
}

/** Shown in place of signed-in pages until .env.local has the Supabase settings. */
export function NotConfigured() {
  return (
    <div className="notice">
      <h2>Supabase is not connected yet</h2>
      <p>
        Add <code>NEXT_PUBLIC_SUPABASE_URL</code> and <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> to{" "}
        <code>.env.local</code>, run the SQL in <code>supabase/migrations</code>, then restart the dev server.
      </p>
    </div>
  );
}
