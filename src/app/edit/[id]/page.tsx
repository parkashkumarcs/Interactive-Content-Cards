import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { AppHeader, NotConfigured } from "@/components/AppHeader";
import { getCurrentUser } from "@/lib/data/auth";
import { getMyCard } from "@/lib/data/cards";
import { SITE_URL } from "@/lib/site";
import { supabaseConfig } from "@/lib/supabase/config";
import { Editor } from "./Editor";

export const metadata: Metadata = { title: "Edit card" };

export default function EditPage(props: PageProps<"/edit/[id]">) {
  return (
    <>
      <AppHeader />
      <main className="page page-wide">
        {supabaseConfig() ? (
          <Suspense fallback={<p className="icc-muted">Loading the editor…</p>}>
            <EditorLoader params={props.params} />
          </Suspense>
        ) : (
          <NotConfigured />
        )}
      </main>
    </>
  );
}

async function EditorLoader({ params }: Pick<PageProps<"/edit/[id]">, "params">) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=/edit/${encodeURIComponent(id)}`);
  const card = await getMyCard(id);
  if (!card) notFound();

  return (
    <Editor
      // Remount when another card is opened, so editor state never carries over.
      key={card.id}
      id={card.id}
      initial={card.content}
      initialStatus={card.status}
      initialSlug={card.slug}
      initialPublished={card.published}
      siteUrl={SITE_URL}
    />
  );
}
