import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { createCardAction } from "@/app/actions/cards";
import { AppHeader, NotConfigured } from "@/components/AppHeader";
import { aiConfig, MAX_INPUT_CHARS } from "@/lib/ai/generate";
import { CARD_TYPE_LABELS } from "@/lib/cards/templates";
import { CARD_TYPES } from "@/lib/cards/types";
import { getCurrentUser } from "@/lib/data/auth";
import { listMyCards } from "@/lib/data/cards";
import { supabaseConfig } from "@/lib/supabase/config";
import { DeleteCardButton } from "./DeleteCardButton";
import { GenerateForm } from "./GenerateForm";

export const metadata: Metadata = { title: "My cards" };

// AI generation runs in a Server Action on this page and can take up to 90 seconds.
export const maxDuration = 120;

export default function DashboardPage() {
  return (
    <>
      <AppHeader />
      <main className="page">
        <h1 className="page-title">My cards</h1>
        {supabaseConfig() ? (
          <>
            {aiConfig() && (
              <section aria-labelledby="generate-card" className="new-card">
                <h2 id="generate-card" className="section-title">
                  Make a card from text
                </h2>
                <GenerateForm maxChars={MAX_INPUT_CHARS} />
              </section>
            )}
            <section aria-labelledby="new-card" className="new-card">
              <h2 id="new-card" className="section-title">
                {aiConfig() ? "Or start from a template" : "New card"}
              </h2>
              <div className="new-card-types">
                {CARD_TYPES.map((type) => (
                  <form key={type} action={createCardAction}>
                    <input type="hidden" name="type" value={type} />
                    <button type="submit" className="button">
                      + {CARD_TYPE_LABELS[type]}
                    </button>
                  </form>
                ))}
              </div>
            </section>
            <Suspense fallback={<p className="icc-muted">Loading your cards…</p>}>
              <CardList />
            </Suspense>
          </>
        ) : (
          <NotConfigured />
        )}
      </main>
    </>
  );
}

const DATE = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" });

async function CardList() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/dashboard");
  const cards = await listMyCards();

  if (!cards.length) {
    return <p className="icc-muted">No cards yet. Pick a type above to make your first one.</p>;
  }

  return (
    <ul className="card-list">
      {cards.map((c) => (
        <li key={c.id} className="card-row">
          <div className="card-row-main">
            <Link href={`/edit/${c.id}`} className="card-row-title">
              {c.title}
            </Link>
            <span className="icc-muted">
              {CARD_TYPE_LABELS[c.type]} · Updated {DATE.format(new Date(c.updatedAt))}
            </span>
          </div>
          <span className={c.status === "published" ? "pill pill-live" : "pill"}>
            {c.status === "published" ? "Published" : "Draft"}
          </span>
          <div className="card-row-actions">
            {c.status === "published" && c.slug && (
              <Link href={`/c/${c.slug}`} target="_blank">
                View
              </Link>
            )}
            <Link href={`/edit/${c.id}`}>Edit</Link>
            <DeleteCardButton id={c.id} title={c.title} />
          </div>
        </li>
      ))}
    </ul>
  );
}
