"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Bell } from "lucide-react";
import { api } from "@/lib/client";
import { cn, fmtDate } from "@/lib/utils";

type Note = { id: string; title: string; body: string; href: string; createdAt: string; readAt: string | null };

export function NoteBell({ up }: { up?: boolean }) {
  const [list, setList] = useState<Note[] | null>(null), [unread, setUnread] = useState(0), [open, setOpen] = useState(false), [bad, setBad] = useState(false);
  const box = useRef<HTMLDivElement>(null), path = usePathname();
  const load = useCallback(() => api<{ list: Note[]; unread: number }>("/api/notifications").then((r) => { setList(r.list); setUnread(r.unread); setBad(false); }, () => setBad(true)), []);
  // the phone header and the sidebar each have a bell; only the one on screen asks the server
  useEffect(() => { if (box.current?.offsetParent) void load(); setOpen(false); }, [load, path]);
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); }, esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", away); document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", away); document.removeEventListener("keydown", esc); };
  }, [open]);
  const toggle = () => { const next = !open; setOpen(next); if (next && !list) void load(); if (next && unread) void api("/api/notifications", { method: "PATCH", body: {} }).then(() => setUnread(0), () => {}); };
  return (
    <div ref={box} className="relative">
      <button type="button" className="btn-ghost relative !px-2.5" aria-expanded={open} aria-label={unread ? `Notifications, ${unread} new` : "Notifications"} onClick={toggle}>
        <Bell size={16} />{unread > 0 && <span className="absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white" aria-hidden>{unread > 9 ? "9+" : unread}</span>}
      </button>
      {open && <div className={cn("card absolute z-50 max-h-[60vh] w-[min(20rem,calc(100vw-2rem))] overflow-y-auto p-2 shadow-xl", up ? "bottom-full left-0 mb-2" : "right-0 top-full mt-2")}>
        <h2 className="px-2 py-1 text-sm font-semibold">Notifications</h2>
        {bad ? <p className="muted p-2 text-sm">Could not load these. Check your connection.</p> : !list ? <p className="muted p-2 text-sm">Loading…</p> : !list.length ? <p className="muted p-2 text-sm">Nothing yet. Due reviews, new tests and badges appear here.</p> :
          <ul>{list.map((n) => { const inner = <><span className="flex items-start gap-2 text-sm font-semibold">{!n.readAt && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-electric-500" aria-label="New" />}{n.title}</span>{n.body && <span className="muted block text-xs">{n.body}</span>}<span className="muted block text-[11px]">{fmtDate(new Date(n.createdAt))}</span></>; return <li key={n.id}>{n.href ? <Link href={n.href} className="block rounded-lg p-2 transition hover:bg-[var(--surface-2)]">{inner}</Link> : <div className="p-2">{inner}</div>}</li>; })}</ul>}
      </div>}
    </div>
  );
}
