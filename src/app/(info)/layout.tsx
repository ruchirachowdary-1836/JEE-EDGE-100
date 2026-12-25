import { getCurrentUser } from "@/lib/auth";
import { SiteFooter, SiteNav } from "@/components/landing/SiteNav";
import { Wallpaper } from "@/components/Wallpaper";

export default async function InfoLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  return (
    <>
      <Wallpaper variant="quiet" />
      <SiteNav home={user ? (user.role === "ADMIN" ? "/admin" : "/dashboard") : null} />
      <main className="mx-auto max-w-3xl px-4 pt-14 sm:px-6">{children}</main>
      <SiteFooter />
    </>
  );
}
