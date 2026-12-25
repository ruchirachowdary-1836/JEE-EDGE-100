"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Trash2 } from "lucide-react";
import { api } from "@/lib/client";

export function DeleteStudent({ id, name }: { id: string; name: string }) {
  const [err, setErr] = useState("");
  const router = useRouter();
  const go = async () => {
    if (!window.confirm(`Delete ${name} with all details and results? This cannot be undone.`)) return;
    try { await api(`/api/admin/results?student=${encodeURIComponent(id)}`, { method: "DELETE" }); router.push("/admin/results"); router.refresh(); } catch (e) { setErr((e as Error).message); }
  };
  return <div><button className="btn-ghost !text-rose-500" onClick={go}><Trash2 size={15} /> Delete this student&apos;s data</button>{err && <p className="mt-2 text-sm text-rose-500">{err}</p>}</div>;
}
