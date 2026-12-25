import Link from "next/link";
import { Wallpaper } from "@/components/Wallpaper";

export default function NotFound() {
  return (
    <main className="grid min-h-[70vh] place-items-center px-4 text-center">
      <Wallpaper variant="quiet" />
      <div><h1 className="font-display text-4xl font-bold">Page not found</h1><p className="muted mt-2">The address may be wrong, or the page has moved.</p><Link href="/" className="btn-primary mt-6">Go home</Link></div>
    </main>
  );
}
