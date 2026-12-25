import { LEVEL_LABEL, LEVELS, type Level } from "@/lib/mastery";

export function MasteryBadge({ level }: { level: Level }) {
  const c = LEVELS.find((l) => l.key === level)!.color;
  return <span className="chip shrink-0 whitespace-nowrap bg-[var(--surface-2)]"><span className="h-2 w-2 rounded-full" style={{ background: c }} />{LEVEL_LABEL[level]}</span>;
}
