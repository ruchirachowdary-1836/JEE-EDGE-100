"use client";

import { useEffect, useState } from "react";
import { Trophy, X } from "lucide-react";
import { Confetti } from "@/components/motion";
import { api } from "@/lib/client";

/** Celebrates each achievement once; the server remembers that it was shown. */
export function AchievementToast({ items }: { items: { key: string; title: string; text: string }[] }) {
  const [list, setList] = useState(items);
  useEffect(() => { if (items.length) void api("/api/achievements", { method: "POST" }).catch(() => {}); }, [items]);
  if (!list.length) return null;
  return (
    <div className="fixed bottom-20 right-4 lg:bottom-4 z-50 w-[min(22rem,calc(100vw-2rem))]" role="status">
      <div className="card pop relative !bg-[var(--surface)] border-violet-500/60 p-4 shadow-2xl shadow-violet-500/30">
        <Confetti />
        <button className="muted absolute right-2 top-2 p-1" onClick={() => setList([])} aria-label="Close"><X size={15} /></button>
        <div className="text-xs font-bold text-violet-600 dark:text-violet-300">Achievement unlocked</div>
        {list.map((a) => <div key={a.key} className="mt-2 flex items-center gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-gradient-to-br from-electric-500 to-violet-500 text-white"><Trophy size={18} /></span><div><div className="font-display font-semibold">{a.title}</div><div className="muted text-xs">{a.text}</div></div></div>)}
      </div>
    </div>
  );
}
