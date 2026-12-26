/** Features an administrator may keep for premium students. Shared by the server and the settings page. */
export const FEATURE_KEYS = ["ADVANCED_ARENA", "ANALYTICS_DEEP", "OFFLINE"] as const;
export type Feature = (typeof FEATURE_KEYS)[number];
export const FEATURE_LABEL: Record<Feature, string> = { ADVANCED_ARENA: "Advanced Challenge Arena", ANALYTICS_DEEP: "Readiness and trend analytics", OFFLINE: "Saving chapters for offline study" };

/** Premium now: the right tier, and not past its end date. */
export const isPremium = (s: { tier: string; endsAt: Date | null } | null, now = new Date()) => s?.tier === "PREMIUM" && (!s.endsAt || s.endsAt > now);
/** With plans switched off, everything is open to everyone. */
export const allowed = (feature: Feature, plans: { enabled: boolean; premiumFeatures: string[] }, premium: boolean) => !plans.enabled || premium || !plans.premiumFeatures.includes(feature);
