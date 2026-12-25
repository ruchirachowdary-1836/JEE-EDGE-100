/** Chapters kept on the device, and answers waiting to be sent. Stored in IndexedDB, in this browser only. */
export type OfflinePack = {
  owner: string; slug: string; name: string; subject: string; savedAt: number;
  notes: { topic: string; sections: { title: string; body: string }[] }[];
  formulas: { name: string; expression: string; whenToUse: string; whenNotToUse: string }[];
  cards: { type: "FORMULA" | "CONCEPT" | "REACTION" | "NOTE"; id: string; front: string; sub: string; back: string; mark: "MASTERED" | "REVISION" | null }[];
  questions: { id: string; type: string; topic: string; level: number | null; statement: string; matchLists: unknown; options: { id: string; label: string; text: string; isCorrect: boolean }[]; numericalAnswer: number | null; tolerance: number; solution: string; saved: boolean }[];
};
export type Waiting = { id: string; owner: string; at: number; url: string; method: "POST" | "PATCH"; body: Record<string, unknown> };

function open(): Promise<IDBDatabase> {
  return new Promise((ok, no) => {
    const r = indexedDB.open("jee-edge-offline", 1);
    r.onupgradeneeded = () => { r.result.createObjectStore("packs", { keyPath: "slug" }); r.result.createObjectStore("waiting", { keyPath: "id" }); };
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(new Error("This browser is not letting the site save files. Private windows often block it."));
  });
}
async function use<T>(store: "packs" | "waiting", mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const d = await open();
  try {
    return await new Promise<T>((ok, no) => {
      const t = d.transaction(store, mode), r = fn(t.objectStore(store));
      t.oncomplete = () => ok(r.result);
      t.onabort = t.onerror = () => no(new Error("This could not be saved. The device may be out of space."));
    });
  } finally { d.close(); }
}
export const packs = () => use<OfflinePack[]>("packs", "readonly", (s) => s.getAll());
export const savePack = (p: OfflinePack) => use("packs", "readwrite", (s) => s.put(p));
export const removePack = (slug: string) => use("packs", "readwrite", (s) => s.delete(slug));
export const waiting = () => use<Waiting[]>("waiting", "readonly", (s) => s.getAll());
export const hold = (w: Waiting) => use("waiting", "readwrite", (s) => s.put(w));
export const drop = (id: string) => use("waiting", "readwrite", (s) => s.delete(id));
/** Removes the saved chapters. Unsent answers stay until their owner signs in again. */
export const clearPacks = () => use("packs", "readwrite", (s) => s.clear());

/**
 * Sends what is waiting, oldest first. An entry leaves the queue only after the server has saved it, or has refused it
 * for a reason that will not change. The server saves each answer once even if it is sent twice.
 */
export async function sendWaiting(owner: string) {
  const list = (await waiting()).filter((w) => w.owner === owner).sort((a, b) => a.at - b.at);
  let sent = 0, refused = 0;
  for (const w of list) {
    let res: Response;
    try { res = await fetch(w.url, { method: w.method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(w.body) }); } catch { break; }
    if (res.ok) { sent++; await drop(w.id); }
    // signed out, too fast, a test is running, or the server is down: keep it for later
    else if ([401, 408, 409, 429].includes(res.status) || res.status >= 500) break;
    else { refused++; await drop(w.id); }
  }
  return { sent, refused, left: list.length - sent - refused };
}
