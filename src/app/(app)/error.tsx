"use client";

import Link from "next/link";

export default function AppError({ reset, error }: { reset: () => void; error: Error & { digest?: string } }) {
  return (
    <div className="card card-pad mx-auto max-w-lg py-12 text-center" role="alert">
      <h1 className="h2">This page could not load</h1>
      <p className="muted mt-2 text-sm">Your saved progress is safe. Try again, or go back to the dashboard.{error.digest && ` Error code: ${error.digest}`}</p>
      <div className="mt-5 flex justify-center gap-2"><button className="btn-primary" onClick={reset}>Try again</button><Link href="/dashboard" className="btn-ghost">Dashboard</Link></div>
    </div>
  );
}
