import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { SITE_NAME } from "@/lib/site";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <main className="page page-narrow">
      <Link href="/" className="app-brand">
        {SITE_NAME}
      </Link>
      <h1 className="page-title">Sign in</h1>
      <p className="icc-muted">We’ll email you a link. No password needed.</p>
      <Suspense>
        <LoginForm />
      </Suspense>
    </main>
  );
}
