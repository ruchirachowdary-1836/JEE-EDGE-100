"use client";

import Link from "next/link";
import { useState } from "react";
import { Menu, X } from "lucide-react";
import { ThemeToggle } from "@/components/AppShell";
import { Fold } from "@/components/motion";
import { Brand } from "./Brand";

const LINKS = [["/#home", "Home"], ["/#features", "Features"], ["/#resources", "Study Resources"], ["/#about", "About"], ["/contact", "Contact"]] as const;

export function SiteNav({ home }: { home: string | null }) {
  const [open, setOpen] = useState(false);
  const cta = home
    ? <Link href={home} className="btn-primary">Open my dashboard</Link>
    : <><Link href="/login" className="btn-ghost">Login</Link><Link href="/register" className="btn-primary">Get Started</Link></>;
  return (
    <header className="sticky top-0 z-40 border-b border-[var(--border)]" style={{ background: "color-mix(in srgb, var(--bg) 82%, transparent)", backdropFilter: "blur(14px)" }}>
      <div className="mx-auto flex max-w-7xl items-center gap-6 px-4 py-3 sm:px-6">
        <Brand />
        <nav className="ml-auto hidden items-center gap-1 lg:flex" aria-label="Main">
          {LINKS.map(([href, label]) => <Link key={href} href={href} className="muted rounded-lg px-3 py-2 text-sm font-medium transition hover:text-[var(--text)]">{label}</Link>)}
        </nav>
        <div className="ml-auto flex items-center gap-2 lg:ml-0">
          <ThemeToggle />
          <div className="hidden items-center gap-2 sm:flex">{cta}</div>
          <button className="btn-ghost !px-2.5 lg:hidden" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls="site-menu" aria-label={open ? "Close menu" : "Open menu"}>{open ? <X size={18} /> : <Menu size={18} />}</button>
        </div>
      </div>
      <div className="lg:hidden">
        <Fold open={open} id="site-menu">
          <nav className="grid gap-1 px-4 pb-4" aria-label="Mobile">
            {LINKS.map(([href, label]) => <Link key={href} href={href} onClick={() => setOpen(false)} className="rounded-lg px-3 py-2.5 text-sm font-medium hover:bg-[var(--surface-2)]">{label}</Link>)}
            <div className="mt-2 flex gap-2 sm:hidden [&>*]:flex-1">{cta}</div>
          </nav>
        </Fold>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="mt-24 border-t border-[var(--border)]">
      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-10 sm:px-6 md:flex-row md:items-start md:justify-between">
        <div className="max-w-sm"><Brand /><p className="muted mt-3 text-sm">Preparation for JEE Main and Advanced: notes, practice, focus and revision in one place. Not affiliated with NTA or the IITs.</p></div>
        <nav className="grid grid-cols-2 gap-x-12 gap-y-2 text-sm" aria-label="Footer">
          {[["/#about", "About JEE EDGE"], ["/#features", "Features"], ["/contact", "Contact"], ["/privacy", "Privacy Policy"], ["/terms", "Terms and Conditions"], ["/admin/login", "Admin sign-in"]].map(([h, l]) => <Link key={h} href={h} className="muted hover:text-[var(--text)]">{l}</Link>)}
        </nav>
      </div>
    </footer>
  );
}
