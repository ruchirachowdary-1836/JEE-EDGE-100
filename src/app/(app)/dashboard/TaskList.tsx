"use client";

import { useState } from "react";
import { Circle } from "lucide-react";
import { Check } from "@/components/motion";
import { api } from "@/lib/client";
import { cn } from "@/lib/utils";

type Task = { id: string; title: string; minutes: number; done: boolean };

export function TaskList({ tasks: initial }: { tasks: Task[] }) {
  const [tasks, setTasks] = useState(initial);
  const [error, setError] = useState("");
  const toggle = async (t: Task) => {
    const set = (done: boolean) => setTasks((x) => x.map((y) => (y.id === t.id ? { ...y, done } : y)));
    set(!t.done); setError("");
    try { await api("/api/plan", { method: "PATCH", body: { taskId: t.id, completed: !t.done } }); } catch (e) { set(t.done); setError((e as Error).message); }
  };
  return (
    <>
      <ul className="space-y-1">
        {tasks.map((t) => (
          <li key={t.id}><button onClick={() => toggle(t)} role="checkbox" aria-checked={t.done} className="flex w-full items-start gap-2 rounded-lg px-2 py-1.5 text-left text-sm transition hover:bg-[var(--surface-2)]">
            {t.done ? <Check size={17} className="mt-0.5 text-emerald-500" /> : <Circle size={17} className="muted mt-0.5 shrink-0" />}
            <span className={cn(t.done && "muted line-through")}>{t.title} <span className="muted">· {t.minutes} min</span></span>
          </button></li>
        ))}
      </ul>
      {error && <p className="mt-2 text-xs text-rose-500" role="alert">{error}</p>}
    </>
  );
}
