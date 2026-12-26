"use client";

import dynamic from "next/dynamic";

/** One of the real interactive lessons. Loaded after the page, so it does not slow the first view. */
const Player = dynamic(() => import("@/components/studio/Player").then((m) => m.Player), { ssr: false, loading: () => <p className="muted p-10 text-center text-sm">Loading the lesson…</p> });
export const LabDemo = () => <Player simKey="projectile" compact />;
