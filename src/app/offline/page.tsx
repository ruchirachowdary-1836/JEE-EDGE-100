import { OfflineReader } from "./OfflineReader";

export const metadata = { title: "Saved chapters" };
export const dynamic = "force-static";

export default function OfflinePage() { return <OfflineReader />; }
