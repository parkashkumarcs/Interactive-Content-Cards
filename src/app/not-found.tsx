import Link from "next/link";

export default function NotFound() {
  return (
    <main className="page page-narrow">
      <h1 className="page-title">Not found</h1>
      <p className="icc-muted">This card does not exist, or its owner has taken it offline.</p>
      <p>
        <Link href="/">Go to the home page</Link>
      </p>
    </main>
  );
}
