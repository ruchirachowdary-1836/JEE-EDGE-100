"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { cn, MISTAKE_LABELS, SUBJECT_META } from "@/lib/utils";
import { Rich } from "@/components/Rich";
import type { SiteQuestion } from "@site/lib/data";
import { load, subscribe } from "@site/lib/progress";
import { useStudent, saveStudent } from "@site/lib/student";
import { MiniQuestion } from "../_components/MiniQuestion";

type Item = { id: string; last: number; wrongCount: number; fixed: boolean; source: string };

/** Every question whose latest result (practice or test) was wrong, plus ones fixed by a later correct re-attempt. */
function collect(): Item[] {
  const p = load();
  const ev = new Map<string, { t: number; ok: boolean; src: string }[]>();
  const push = (id: string, t: number, ok: boolean, src: string) => { if (!ev.has(id)) ev.set(id, []); ev.get(id)!.push({ t, ok, src }); };
  for (const [id, arr] of Object.entries(p.attempts)) for (const a of arr) push(id, a.t, a.ok, "Practice");
  for (const t of p.tests) for (const [id, a] of Object.entries(t.answers)) if (a !== null) push(id, t.t, a, t.kind?.startsWith("mock-") ? `Mock ${t.kind.slice(5)}` : "Timed test");
  const out: Item[] = [];
  for (const [id, list] of ev) {
    list.sort((a, b) => a.t - b.t);
    const wrong = list.filter((e) => !e.ok);
    if (!wrong.length) continue;
    const last = list[list.length - 1];
    out.push({ id, last: last.t, wrongCount: wrong.length, fixed: last.ok, source: wrong[wrong.length - 1].src });
  }
  return out.sort((a, b) => b.last - a.last);
}

export function MistakeNotebook({ questions }: { questions: SiteQuestion[] }) {
  const s = useStudent();
  const byId = useMemo(() => new Map(questions.map((q) => [q.id, q])), [questions]);
  const [items, setItems] = useState<Item[] | null>(null);
  const [tab, setTab] = useState<"open" | "fixed">("open");
  const [subject, setSubject] = useState("");
  const [tagF, setTagF] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  useEffect(() => { setItems(collect()); return subscribe(() => setItems(collect())); }, []);
  if (!s || !items) return null;

  const tags = s.mistakeTags;
  const valid = items.filter((x) => byId.has(x.id));
  const list = valid.filter((x) => (x.id === openId || (tab === "fixed" ? x.fixed : !x.fixed)) && (!subject || byId.get(x.id)!.subject === subject) && (!tagF || (tagF === "untagged" ? !tags[x.id]?.tag : tags[x.id]?.tag === tagF)));
  const open = valid.filter((x) => !x.fixed);
  const tagCounts = Object.keys(MISTAKE_LABELS).map((k) => ({ k, n: open.filter((x) => tags[x.id]?.tag === k).length }));
  const chapterCounts = Object.entries(open.reduce<Record<string, number>>((a, x) => { const c = byId.get(x.id)!.chapterName; a[c] = (a[c] ?? 0) + 1; return a; }, {})).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const setTag = (id: string, patch: { tag?: string; note?: string }) => saveStudent((st) => ({ mistakeTags: { ...st.mistakeTags, [id]: { ...({ tag: "", note: "" }), ...st.mistakeTags[id], ...patch } } }));

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
      <div className="min-w-0 space-y-3">
        <div className="flex flex-wrap gap-2">
          <button onClick={() => setTab("open")} className={cn("btn-ghost !py-1.5 text-sm", tab === "open" && "!border-rose-500 !text-rose-500")}>To fix ({open.length})</button>
          <button onClick={() => setTab("fixed")} className={cn("btn-ghost !py-1.5 text-sm", tab === "fixed" && "!border-emerald-500 !text-emerald-500")}>Fixed ({valid.length - open.length})</button>
          <select className="input !w-auto !py-1.5" value={subject} onChange={(e) => setSubject(e.target.value)}><option value="">All subjects</option>{Object.entries(SUBJECT_META).map(([k, v]) => <option key={k} value={k}>{v.name}</option>)}</select>
          <select className="input !w-auto !py-1.5" value={tagF} onChange={(e) => setTagF(e.target.value)}><option value="">All causes</option><option value="untagged">Untagged</option>{Object.entries(MISTAKE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        </div>
        {list.length === 0 && (
          <div className="card card-pad muted text-sm">{tab === "open" ? <>Nothing to fix here. Wrong answers from the <Link href="/gym" className="link">Gym</Link>, <Link href="/daily" className="link">Daily Challenge</Link>, <Link href="/speed" className="link">Speed Drill</Link> and every mock land here automatically.</> : "Questions you re-attempt correctly move here."}</div>
        )}
        {list.map((x) => {
          const q = byId.get(x.id)!;
          const t = tags[x.id];
          const isOpen = openId === x.id;
          return (
            <div key={x.id} className="card card-pad">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="chip" style={{ background: `${SUBJECT_META[q.subject].color}22`, color: SUBJECT_META[q.subject].color }}>{SUBJECT_META[q.subject].name}</span>
                <span className="font-semibold">{q.chapterName}</span><span className="muted">{q.topicName}</span>
                <span className="muted ml-auto">{x.source} · wrong {x.wrongCount}× · {new Date(x.last).toLocaleDateString(undefined, { day: "numeric", month: "short" })}</span>
              </div>
              {!isOpen && <div className="mt-2 line-clamp-3 text-sm"><Rich text={q.statement} /></div>}
              <div className="mt-3 grid gap-2 sm:grid-cols-[220px_1fr]">
                <select className="input !py-1.5" value={t?.tag ?? ""} onChange={(e) => setTag(x.id, { tag: e.target.value })} aria-label="Cause of mistake">
                  <option value="">Why did I get it wrong?</option>{Object.entries(MISTAKE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
                <input className="input !py-1.5" placeholder="Lesson learnt (one line you'll read before the exam)" defaultValue={t?.note ?? ""} onBlur={(e) => e.target.value !== (t?.note ?? "") && setTag(x.id, { note: e.target.value })} />
              </div>
              <div className="mt-3">
                {q.type === "MCQ" || q.type === "NUMERICAL"
                  ? <button className="link text-sm" onClick={() => setOpenId(isOpen ? null : x.id)}>{isOpen ? "Close" : tab === "open" ? "Re-attempt now" : "Try again"}</button>
                  : <Link href={`/gym/${q.topic}`} className="link text-sm">Re-attempt in the Gym</Link>}
              </div>
              {isOpen && <div className="mt-3"><MiniQuestion q={q} compact /></div>}
            </div>
          );
        })}
      </div>
      <div className="space-y-4">
        <div className="card card-pad">
          <div className="h2 mb-2">Why you lose marks</div>
          <ul className="space-y-1.5 text-sm">
            {tagCounts.map(({ k, n }) => <li key={k} className="flex items-center gap-2"><span className="flex-1">{MISTAKE_LABELS[k]}</span><div className="h-2 w-20 overflow-hidden rounded-full bg-[var(--surface-2)]"><div className="h-full bg-rose-500" style={{ width: `${open.length ? (n / open.length) * 100 : 0}%` }} /></div><span className="w-6 text-right font-semibold">{n}</span></li>)}
          </ul>
          <p className="muted mt-2 text-xs">Tag every mistake. The biggest bar is your fastest route to extra marks.</p>
        </div>
        <div className="card card-pad">
          <div className="h2 mb-2">Weakest chapters</div>
          {chapterCounts.length ? <ul className="space-y-1 text-sm">{chapterCounts.map(([c, n]) => <li key={c} className="flex justify-between"><span>{c}</span><b>{n}</b></li>)}</ul> : <p className="muted text-sm">No open mistakes.</p>}
        </div>
      </div>
    </div>
  );
}
