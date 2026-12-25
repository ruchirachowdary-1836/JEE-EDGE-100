import Link from "next/link";
import { Target } from "lucide-react";

export function Brand() {
  return (
    <Link href="/" className="flex items-center gap-2">
      <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-electric-500 to-violet-500 text-white shadow-lg shadow-electric-500/30"><Target size={18} /></span>
      <span className="font-display text-lg font-bold tracking-tight">JEE EDGE <span className="bg-gradient-to-r from-electric-400 to-violet-400 bg-clip-text text-transparent">100</span></span>
    </Link>
  );
}
