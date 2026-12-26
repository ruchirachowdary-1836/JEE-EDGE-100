/* Proves that the newest migration keeps every student row. It builds a scratch database at the previous version, fills it
 * with the rows of the test database, upgrades it, and compares each old column of each table before and after.
 * Run against a throwaway database server only: DATABASE_URL=... npx tsx tests/upgrade.ts */
import { cpSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execSync } from "node:child_process";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";

// comes with embedded-postgres, which this project already uses for local work
type Client = { connect(): Promise<void>; end(): Promise<void>; query<T = any>(sql: string, values?: unknown[]): Promise<{ rows: T[] }> };
const pg = createRequire(import.meta.url)("pg") as { Client: new (o: { connectionString: string }) => Client };

const from = new URL(process.env.DATABASE_URL ?? ""); if (!["localhost", "127.0.0.1"].includes(from.hostname) || !/test/.test(from.pathname)) throw new Error("This check only runs on a local test database.");
const NAME = "jee_upgrade_test", to = new URL(from.href); to.pathname = `/${NAME}`;
const open = async (u: URL) => { const x = new URL(u.href); x.search = ""; const c = new pg.Client({ connectionString: x.href }); await c.connect(); return c; };
const src = open(from), LAST = readdirSync("prisma/migrations").filter((d) => /^\d/.test(d)).sort().at(-1)!;
type Col = { table_name: string; column_name: string; data_type: string };
const columns = async (c: Client) => { const m = new Map<string, Col[]>(); for (const r of (await c.query<Col>("select table_name, column_name, data_type from information_schema.columns where table_schema='public' order by table_name, column_name")).rows) m.set(r.table_name, [...(m.get(r.table_name) ?? []), r]); m.delete("_prisma_migrations"); return m; };
const id = (s: string) => `"${s}"`;

async function main() {
  const a = await src, dir = mkdtempSync(join(tmpdir(), "jee-up-"));
  try {
    await a.query(`drop database if exists ${NAME}`); await a.query(`create database ${NAME}`);
    cpSync("prisma", dir, { recursive: true }); rmSync(join(dir, "migrations", LAST), { recursive: true });
    const migrate = (schema: string) => execSync(`npx prisma migrate deploy --schema "${schema}"`, { env: { ...process.env, DATABASE_URL: to.href }, stdio: "pipe" });
    migrate(join(dir, "schema.prisma"));
    const b = await open(to), old = await columns(b), now = await columns(a);
    await b.query("set session_replication_role = replica");
    for (const [t, cols] of old) {
      const use = cols.filter((c) => now.get(t)?.some((n) => n.column_name === c.column_name)), json = new Set(cols.filter((c) => c.data_type.startsWith("json")).map((c) => c.column_name));
      const rows = (await a.query(`select ${use.map((c) => id(c.column_name)).join(",")} from ${id(t)}`)).rows;
      for (const r of rows) { const v = use.map((c) => { let x = r[c.column_name]; if (t === "MistakeEntry" && c.column_name === "category" && x === "SILLY") x = "CALCULATION"; return json.has(c.column_name) && x !== null ? JSON.stringify(x) : x; }); await b.query(`insert into ${id(t)} (${use.map((c) => id(c.column_name)).join(",")}) values (${use.map((_, i) => `$${i + 1}`).join(",")})`, v); }
    }
    const print = async () => { const out = new Map<string, { n: number; hash: string }>(); for (const [t, cols] of old) { const rows = (await b.query(`select md5(row(${cols.map((c) => `${id(c.column_name)}::text`).join(",")})::text) h from ${id(t)} order by 1`)).rows; out.set(t, { n: rows.length, hash: createHash("sha256").update(rows.map((r) => r.h).join()).digest("hex") }); } return out; };
    const before = await print(); migrate("prisma/schema.prisma"); const after = await print();
    let bad = 0, total = 0;
    for (const [t, x] of before) { total += x.n; if (after.get(t)!.hash !== x.hash) { bad++; console.log(`FAIL  ${t}: ${x.n} rows before, ${after.get(t)!.n} after, or a value changed`); } }
    const show = ["User", "Attempt", "MistakeEntry", "MockAttempt", "MockResponse", "StudyPlan", "PlanTask", "ReviewCard", "Bookmark"].filter((t) => before.has(t)).map((t) => `${t} ${before.get(t)!.n}`).join(", ");
    console.log(`${bad ? "FAIL" : "PASS"}  ${LAST}: ${total} rows in ${before.size} tables compared (${show})`);
    await b.end(); process.exitCode = bad ? 1 : 0;
  } finally { rmSync(dir, { recursive: true, force: true }); await a.query(`drop database if exists ${NAME}`).catch(() => {}); await a.end(); }
}
main().catch((e) => { console.error(e); process.exit(1); });
