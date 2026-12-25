"use client";

import { useEffect, useState } from "react";
import { Check, Download, Loader2, RefreshCw, Trash2 } from "lucide-react";
import { api } from "@/lib/client";
import { packs, removePack, savePack, type OfflinePack } from "@/lib/offline";
import { Panels } from "@/components/Panels";
import { fmtDate, SUBJECT_META } from "@/lib/utils";

export function Downloads({ userId, subjects }: { userId: string; subjects: { slug: string; name: string; chapters: { slug: string; name: string }[] }[] }) {
  const [have, setHave] = useState<Record<string, number>>({}), [busy, setBusy] = useState(""), [err, setErr] = useState("");
  const load = () => packs().then((p) => setHave(Object.fromEntries(p.filter((x) => x.owner === userId).map((x) => [x.slug, x.savedAt]))), (e) => setErr((e as Error).message));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { void load(); }, []);
  const run = (slug: string, fn: () => Promise<unknown>) => async () => { setBusy(slug); setErr(""); try { await fn(); await load(); } catch (e) { setErr((e as Error).message); } setBusy(""); };
  const get = (slug: string) => run(slug, async () => savePack(await api<OfflinePack>(`/api/offline?chapter=${slug}`)));
  return (
    <>
      {err && <p role="alert" className="mb-4 text-sm text-rose-500">{err}</p>}
      <Panels label="Subjects" panels={subjects.map((s) => ({ key: s.slug, label: s.name, color: SUBJECT_META[s.slug]?.color, content: (
        <ul className="card divide-y divide-[var(--border)]">
          {s.chapters.map((c) => (
            <li key={c.slug} className="flex flex-wrap items-center gap-2 p-4">
              <span className="min-w-0 flex-1"><span className="block text-sm font-semibold">{c.name}</span>{have[c.slug] && <span className="flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400"><Check size={12} /> Saved {fmtDate(new Date(have[c.slug]))}</span>}</span>
              <button type="button" className="btn-ghost" disabled={!!busy} onClick={get(c.slug)} aria-label={`${have[c.slug] ? "Update" : "Save"} ${c.name}`}>{busy === c.slug ? <Loader2 size={15} className="animate-spin" /> : have[c.slug] ? <RefreshCw size={15} /> : <Download size={15} />} {have[c.slug] ? "Update" : "Save"}</button>
              {have[c.slug] && <button type="button" className="btn-ghost !px-2.5" disabled={!!busy} aria-label={`Remove ${c.name} from this device`} onClick={run(c.slug, () => removePack(c.slug))}><Trash2 size={15} /></button>}
            </li>
          ))}
        </ul>) }))} />
      <p className="muted mt-4 text-xs">Each chapter includes its notes, formulas, flashcards and up to 40 practice questions with solutions. Logging out removes saved chapters from this device.</p>
    </>
  );
}
