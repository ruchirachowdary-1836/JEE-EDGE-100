import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { Card, Empty, PageHeader } from "@/components/ui";
import { isPremium } from "@/lib/features";
import { fmtDate } from "@/lib/utils";
import { AccountRow } from "./AccountRow";

export const metadata = { title: "Admin · Accounts" };
const PER_PAGE = 50;

export default async function AdminAccounts({ searchParams }: { searchParams: { q?: string; page?: string } }) {
  const me = await requireUser("ADMIN");
  const q = searchParams.q?.trim() ?? "", like = { contains: q, mode: "insensitive" as const };
  const where = q ? { OR: [{ name: like }, { email: like }, { phone: like }] } : {};
  const pending = { usedAt: null, tokenHash: null };
  const [total, asked] = await Promise.all([db.user.count({ where }), db.user.findMany({ where: { ...where, resets: { some: pending } }, select: { id: true } })]);
  const pages = Math.max(1, Math.ceil(total / PER_PAGE)), page = Math.min(pages, Math.max(1, Math.floor(Number(searchParams.page)) || 1));
  const select = { id: true, name: true, email: true, phone: true, role: true, createdAt: true, subscription: { select: { tier: true, endsAt: true } } } as const;
  const askedIds = asked.map((a) => a.id);
  const [first, rows] = await Promise.all([
    page === 1 ? db.user.findMany({ where: { id: { in: askedIds } }, select }) : [],
    db.user.findMany({ where: { ...where, NOT: { id: { in: askedIds } } }, orderBy: [{ role: "desc" }, { createdAt: "desc" }], skip: (page - 1) * PER_PAGE, take: PER_PAGE, select }),
  ]);
  const href = (p: number) => `/admin/accounts?${new URLSearchParams({ ...(q ? { q } : {}), page: String(p) })}`;
  return (
    <div>
      <PageHeader title="Accounts and roles" subtitle="Study app accounts. Choose who is an administrator, and create password reset links for people who are locked out." />
      <form className="mb-4 flex gap-2" action="/admin/accounts"><input name="q" className="input" aria-label="Search accounts" placeholder="Name, email or phone" defaultValue={q} /><button className="btn-primary">Search</button>{q && <Link href="/admin/accounts" className="btn-ghost">Clear</Link>}</form>
      {first.length + rows.length === 0 ? <Empty title="No match" /> : <Card pad={false}><ul className="divide-y divide-[var(--border)]">{[...first, ...rows].map((u) => <AccountRow key={u.id + u.role} self={u.id === me.id} a={{ id: u.id, name: u.name, email: u.email, phone: u.phone, role: u.role, joined: fmtDate(u.createdAt), askedReset: askedIds.includes(u.id), premium: isPremium(u.subscription) }} />)}</ul></Card>}
      {pages > 1 && <div className="mt-4 flex items-center justify-center gap-3 text-sm">{page > 1 && <Link className="btn-ghost" href={href(page - 1)}>Previous</Link>}<span>Page {page} of {pages}</span>{page < pages && <Link className="btn-ghost" href={href(page + 1)}>Next</Link>}</div>}
    </div>
  );
}
