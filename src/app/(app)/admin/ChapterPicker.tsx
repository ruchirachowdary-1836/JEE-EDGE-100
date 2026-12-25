"use client";

export type ChapterOption = { id: string; name: string; subject: string; topics: { id: string; name: string }[] };

export function ChapterPicker({ chapters, chapterId, topicId, onChange }: { chapters: ChapterOption[]; chapterId: string; topicId: string; onChange: (v: { chapterId: string; topicId: string }) => void }) {
  const subjects = [...new Set(chapters.map((c) => c.subject))];
  return (
    <>
      <label className="text-sm font-semibold">Chapter<select className="input mt-1" value={chapterId} onChange={(e) => onChange({ chapterId: e.target.value, topicId: "" })}><option value="">Choose a chapter</option>{subjects.map((s) => <optgroup key={s} label={s}>{chapters.filter((c) => c.subject === s).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</optgroup>)}</select></label>
      <label className="text-sm font-semibold">Topic<select className="input mt-1" value={topicId} disabled={!chapterId} onChange={(e) => onChange({ chapterId, topicId: e.target.value })}><option value="">Whole chapter</option>{chapters.find((c) => c.id === chapterId)?.topics.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
    </>
  );
}
