import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { Brand } from "@/components/landing/Brand";
import { Wallpaper } from "@/components/Wallpaper";

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (user) redirect(user.role === "ADMIN" ? "/admin" : "/dashboard");
  return (
    <div className="grid min-h-screen place-items-center px-4 py-10">
      <Wallpaper variant="auth" />
      <main className="fade-up w-full max-w-md">
        <div className="mb-6 flex justify-center"><Brand /></div>
        <div className="glass card-pad shadow-2xl shadow-black/20">{children}</div>
      </main>
    </div>
  );
}
