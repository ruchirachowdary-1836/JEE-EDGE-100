"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Trash2 } from "lucide-react";
import { api } from "@/lib/client";

type Form = { name: string; email: string; phone: string; className: string; school: string; city: string; state: string };
const FIELDS: [keyof Form, string, string][] = [["name", "Name", "text"], ["email", "Email", "email"], ["phone", "Phone", "tel"], ["className", "Class", "text"], ["school", "School or coaching", "text"], ["city", "City", "text"], ["state", "State", "text"]];

export function StudentEditor({ source, id, initial }: { source: "site" | "app"; id: string; initial: Form }) {
  const [f, setF] = useState(initial);
  const [msg, setMsg] = useState("");
  const router = useRouter();
  const save = async (e: React.FormEvent) => {
    e.preventDefault(); setMsg("");
    try { await api("/api/admin/students", { method: "PATCH", body: { source, id, ...f } }); setMsg("Saved."); router.refresh(); } catch (x) { setMsg((x as Error).message); }
  };
  const remove = async () => {
    if (!window.confirm(`Delete ${initial.name} with all details and marks? This cannot be undone.`)) return;
    try { await api(`/api/admin/students?source=${source}&id=${encodeURIComponent(id)}`, { method: "DELETE" }); router.push("/admin/students"); router.refresh(); } catch (x) { setMsg((x as Error).message); }
  };
  return (
    <form onSubmit={save} className="card card-pad h-fit space-y-3">
      <h2 className="h2">Details</h2>
      {FIELDS.filter(([k]) => source === "site" || ["name", "email", "phone"].includes(k)).map(([k, label, type]) => (
        <label key={k} className="block text-sm font-semibold">{label}<input className="input mt-1" type={type} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></label>
      ))}
      <div className="flex flex-wrap items-center gap-3"><button className="btn-primary">Save details</button><button type="button" className="btn-ghost !text-rose-500" onClick={remove}><Trash2 size={15} /> Delete student</button></div>
      {msg && <p className="text-sm" role="status">{msg}</p>}
    </form>
  );
}
