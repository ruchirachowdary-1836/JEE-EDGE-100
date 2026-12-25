import { isSample } from "@/lib/sample";

export function SampleTag({ id }: { id: string }) {
  return isSample(id) ? <span className="ml-2 rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-600 dark:text-amber-400">Sample</span> : null;
}
