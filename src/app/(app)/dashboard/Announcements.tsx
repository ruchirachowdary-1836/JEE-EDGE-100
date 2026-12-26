"use client";

import { useEffect, useState } from "react";
import { Megaphone, X } from "lucide-react";
import { LinkedText } from "@/components/LinkedText";

const KEY = "jee-news-closed";
const read = (): string[] => { try { return JSON.parse(localStorage.getItem(KEY) ?? "[]"); } catch { return []; } };

export function Announcements({ items }: { items: { id: string; title: string; body: string }[] }) {
  const [closed, setClosed] = useState<string[] | null>(null);
  useEffect(() => setClosed(read()), []);
  const show = closed ? items.filter((i) => !closed.includes(i.id)) : [];
  if (!show.length) return null;
  const close = (id: string) => { const next = [...(closed ?? []), id].slice(-50); setClosed(next); try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* it comes back next time */ } };
  return <div className="space-y-3">{show.map((i) => <div key={i.id} className="card flex items-start gap-3 border-l-4 border-l-electric-500 p-4"><Megaphone size={18} className="mt-0.5 shrink-0 text-electric-500" /><div className="min-w-0 flex-1 text-sm"><p className="font-semibold">{i.title}</p>{i.body && <p className="muted whitespace-pre-line break-words"><LinkedText text={i.body} /></p>}</div><button type="button" className="muted p-1 hover:text-[var(--text)]" onClick={() => close(i.id)} aria-label={`Close: ${i.title}`}><X size={16} /></button></div>)}</div>;
}
