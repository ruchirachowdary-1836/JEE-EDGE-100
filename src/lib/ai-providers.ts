import "server-only";
import Anthropic from "@anthropic-ai/sdk";

/**
 * The only file that talks to an AI company. The rest of the site calls ask() in ai.ts and does not know which one
 * answers. Keys are read from the server's environment here and never leave it.
 */
export type AiImage = { type: "image/jpeg" | "image/png" | "image/webp"; data: string };
export type AiTurn = { role: "user" | "assistant"; text: string; image?: AiImage };
export type AiRequest = { system: string; turns: AiTurn[]; effort: "low" | "medium" | "high"; maxTokens: number; schema?: Record<string, unknown> };
export type AiReply = { text: string; model: string; inputTokens: number; outputTokens: number };
export type AiFault = "key" | "busy" | "declined" | "long" | "shape" | "empty" | "failed";
export class AiError extends Error {
  constructor(public fault: AiFault, public usage = { input: 0, output: 0 }) { super(fault); }
}
export type Provider = { id: "gemini" | "anthropic"; company: string; model: () => string; hasKey: () => boolean; send: (r: AiRequest) => Promise<AiReply> };

const env = (k: string) => process.env[k]?.trim() ?? "";

// ───────────── Anthropic ─────────────
let client: Anthropic | null = null;
const anthropic: Provider = {
  id: "anthropic", company: "Anthropic", model: () => env("AI_MODEL") || "claude-opus-5-6", hasKey: () => !!env("ANTHROPIC_API_KEY"),
  async send(q) {
    client ??= new Anthropic({ timeout: 90_000, maxRetries: 1 });
    try {
      const r = await client.beta.messages.create({
        model: this.model(), max_tokens: q.maxTokens, system: q.system,
        // if the model declines, the API retries on a suitable fallback model
        betas: ["server-side-fallback-2026-07-01"], fallbacks: "default",
        output_config: { effort: q.effort, ...(q.schema ? { format: { type: "json_schema", schema: q.schema } } : {}) },
        messages: q.turns.map((t) => ({ role: t.role, content: [...(t.image ? [{ type: "image" as const, source: { type: "base64" as const, media_type: t.image.type, data: t.image.data } }] : []), { type: "text" as const, text: t.text }] })),
      });
      const usage = { input: r.usage.input_tokens, output: r.usage.output_tokens };
      if (r.stop_reason === "refusal") throw new AiError("declined", usage);
      if (r.stop_reason === "max_tokens") throw new AiError("long", usage);
      if (r.stop_reason === "schema_enforcement_failed") throw new AiError("shape", usage);
      return { text: r.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("\n").trim(), model: r.model, inputTokens: usage.input, outputTokens: usage.output };
    } catch (e) {
      if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) throw new AiError("key");
      if (e instanceof Anthropic.RateLimitError) throw new AiError("busy");
      if (e instanceof Anthropic.APIError) { console.error("AI request failed", e.status, e.message); throw new AiError("failed"); }
      throw e;
    }
  },
};

// ───────────── Google Gemini (REST, so no extra package) ─────────────
type GeminiReply = {
  candidates?: { finishReason?: string; content?: { parts?: { text?: string; thought?: boolean }[] } }[];
  promptFeedback?: { blockReason?: string }; modelVersion?: string;
  usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number; thoughtsTokenCount?: number };
};
/** The model's thinking counts toward its output limit, so it gets room of its own. */
const THINKING_ROOM = { low: 4000, medium: 12_000, high: 24_000 };

export function geminiBody(q: AiRequest) {
  return {
    systemInstruction: { parts: [{ text: q.system }] },
    contents: q.turns.map((t) => ({ role: t.role === "assistant" ? "model" : "user", parts: [...(t.image ? [{ inlineData: { mimeType: t.image.type, data: t.image.data } }] : []), { text: t.text }] })),
    generationConfig: { maxOutputTokens: Math.min(64_000, q.maxTokens + THINKING_ROOM[q.effort]), thinkingConfig: { thinkingLevel: q.effort }, ...(q.schema ? { responseMimeType: "application/json", responseJsonSchema: q.schema } : {}) },
  };
}
export function readGemini(r: GeminiReply, model: string): AiReply {
  const u = r.usageMetadata, usage = { input: u?.promptTokenCount ?? 0, output: (u?.candidatesTokenCount ?? 0) + (u?.thoughtsTokenCount ?? 0) };
  const c = r.candidates?.[0], why = c?.finishReason ?? "";
  if (r.promptFeedback?.blockReason || ["SAFETY", "PROHIBITED_CONTENT", "BLOCKLIST", "RECITATION", "SPII"].includes(why)) throw new AiError("declined", usage);
  if (why === "MAX_TOKENS") throw new AiError("long", usage);
  return { text: (c?.content?.parts ?? []).filter((p) => !p.thought).map((p) => p.text ?? "").join("").trim(), model: r.modelVersion ?? model, inputTokens: usage.input, outputTokens: usage.output };
}
const pause = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
const gemini: Provider = {
  id: "gemini", company: "Google", model: () => env("GEMINI_MODEL") || "gemini-3.8-flash", hasKey: () => !!env("GEMINI_API_KEY"),
  async send(q) {
    const base = env("GEMINI_BASE_URL") || "https://generativelanguage.googleapis.com/v1beta", model = this.model();
    for (let round = 0; ; round++) {
      let res: Response;
      try {
        res = await fetch(`${base}/models/${encodeURIComponent(model)}:generateContent`, { method: "POST", signal: AbortSignal.timeout(90_000), cache: "no-store", headers: { "Content-Type": "application/json", "x-goog-api-key": env("GEMINI_API_KEY") }, body: JSON.stringify(geminiBody(q)) });
      } catch (e) { console.error("AI request failed", (e as Error).name); throw new AiError("failed"); }
      if (res.ok) return readGemini((await res.json()) as GeminiReply, model);
      // one more try when the service is briefly overloaded; a used-up quota will not come back that fast
      if (res.status === 503 && round === 0) { await pause(1500); continue; }
      const detail = ((await res.json().catch(() => null)) as { error?: { message?: string; status?: string } } | null)?.error;
      console.error("AI request failed", res.status, detail?.status ?? "");
      if (res.status === 401 || res.status === 403 || /api key/i.test(detail?.message ?? "")) throw new AiError("key");
      throw new AiError(res.status === 429 || res.status === 503 ? "busy" : "failed");
    }
  },
};

const ALL = { anthropic, gemini };
/** AI_PROVIDER decides. Without it, whichever key is present is used, Anthropic first as before. */
export function provider(): Provider {
  const named = env("AI_PROVIDER").toLowerCase();
  if (named === "gemini" || named === "anthropic") return ALL[named];
  return anthropic.hasKey() || !gemini.hasKey() ? anthropic : gemini;
}
