import { ExternalLink, FileText, Image as ImageIcon } from "lucide-react";
import type { MaterialRow } from "@/lib/materials";

export function MaterialList({ items }: { items: MaterialRow[] }) {
  return (
    <ul className="space-y-2">{items.map((m) => {
      const file = m.kind === "FILE", Icon = !file ? ExternalLink : m.mime === "application/pdf" ? FileText : ImageIcon;
      return (
        <li key={m.id}><a href={file ? `/api/materials/${m.id}` : m.url!} {...(file ? {} : { target: "_blank", rel: "noopener noreferrer" })} className="card-lift flex items-start gap-3 rounded-xl border border-[var(--border)] p-3">
          <Icon size={18} className="mt-0.5 shrink-0 text-electric-500" />
          <span className="min-w-0"><span className="block text-sm font-semibold">{m.title}</span>{m.description && <span className="muted block text-xs">{m.description}</span>}<span className="muted text-xs">{file ? `Download ${m.mime === "application/pdf" ? "PDF" : "image"}, ${m.size! >= 1048576 ? `${(m.size! / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(m.size! / 1024))} KB`}` : "Opens another site"}</span></span>
        </a></li>
      );
    })}</ul>
  );
}
