import { refreshSession } from "@/lib/auth";
import { handler } from "@/lib/api";

export const POST = handler(async () => ({ active: await refreshSession() }));
