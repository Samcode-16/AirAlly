import { z } from "zod";

const NonEmptyText = z.string().trim().min(1);

const StringList = z.union([
  z.array(z.string().trim()).transform((items) => items.filter(Boolean)),
  z.string().transform((s) => (s.trim() ? [s.trim()] : [])),
]);

const Item = z.object({
  action: NonEmptyText,
  why: NonEmptyText,
  impact: NonEmptyText,
  effort: NonEmptyText,
});

export const PlanSchema = z.object({
  headline: NonEmptyText,
  routine: z.array(Item).min(1),
  indoor: z.array(Item).min(1),
  swaps: z.array(Item).min(1),
  seekHelpIf: StringList,
});
export type Plan = z.infer<typeof PlanSchema>;

export type Provider = { name: string; call: (prompt: string) => Promise<string> };
const TIMEOUT = 12_000;

async function post(url: string, headers: Record<string, string>, body: unknown): Promise<unknown> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(TIMEOUT),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

const openAiStyle = (name: string, url: string, key?: string, model?: string): Provider | null =>
  key
    ? {
        name,
        call: async (prompt) => {
          // Moonshot K3/K3.1 models reject non-1 temperature values with HTTP 400.
          const body: Record<string, unknown> = {
            model,
            response_format: { type: "json_object" },
            messages: [{ role: "user", content: prompt }],
          };
          if (!model?.startsWith("kimi-k3")) body.temperature = 0.3;
          const j = (await post(url, { Authorization: `Bearer ${key}` }, body)) as {
            choices?: Array<{ message?: { content?: unknown } }>;
          };
          const content = j?.choices?.[0]?.message?.content;
          if (typeof content !== "string" || !content.trim()) {
            throw new Error("Empty LLM response");
          }
          return content;
        },
      }
    : null;

const geminiProvider = (key: string, model: string): Provider => ({
  name: "gemini",
  call: async (prompt) => {
    const generationConfig: Record<string, unknown> = {
      responseMimeType: "application/json",
      temperature: 0.3,
    };
    // Gemini 4 models default to HIGH thinking, which can exceed the 25s timeout on structured JSON plans.
    if (model.startsWith("gemini-4")) generationConfig.thinkingConfig = { thinkingLevel: "LOW" };
    const j = (await post(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      { "x-goog-api-key": key },
      { contents: [{ parts: [{ text: prompt }] }], generationConfig },
    )) as { candidates?: Array<{ content?: { parts?: Array<{ thought?: boolean; text?: string }> } }> };
    const parts = j?.candidates?.[0]?.content?.parts ?? [];
    const text = parts.find((part) => !part.thought && typeof part.text === "string" && part.text.trim())?.text;
    if (!text) throw new Error("Empty LLM response");
    return text;
  },
});

/** Provider order: Gemini (structured plan) → Kimi (reasoning) → Groq (speed). Missing keys are skipped. */
export function buildProviders(env: Record<string, string | undefined> = process.env): Provider[] {
  const geminiModel = env.GEMINI_MODEL || "gemini-4-hydrogen";
  const gemini = env.GEMINI_API_KEY ? geminiProvider(env.GEMINI_API_KEY, geminiModel) : null;
  const kimi = openAiStyle(
    "kimi",
    "https://api.moonshot.ai/v1/chat/completions",
    env.KIMI_API_KEY,
    env.KIMI_MODEL || "kimi-k3.1-pro-highspeed",
  );
  const groq = openAiStyle(
    "groq",
    "https://api.groq.com/openai/v1/chat/completions",
    env.GROQ_API_KEY,
    env.GROQ_MODEL || "openai/gpt-oss-120b",
  );
  return [gemini, kimi, groq].filter((p): p is Provider => p !== null);
}

/** Extracts JSON from optional Markdown code fences or surrounding prose. */
export function extractJsonText(raw: string): string {
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  if (fenced?.[1]) return fenced[1].trim();
  const trimmed = raw.replace(/```(?:json)?/gi, "").trim();
  const start = trimmed.indexOf("{");
  const end = trimmed.lastIndexOf("}");
  if (start !== -1 && end > start) return trimmed.slice(start, end + 1);
  return trimmed;
}

/** Tries each provider in order until one returns JSON matching `schema`. */
export async function runWithFallback<T>(
  prompt: string,
  schema: z.ZodType<T>,
  providers: Provider[] = buildProviders(),
): Promise<{ data: T; provider: string } | null> {
  for (const p of providers) {
    try {
      const raw = extractJsonText(await p.call(prompt));
      return { data: schema.parse(JSON.parse(raw)), provider: p.name };
    } catch (err) {
      console.warn(`[llm] ${p.name} failed:`, err instanceof Error ? err.message : err);
    }
  }
  return null;
}

/** Tries each provider until one returns schema-valid plan JSON. */
export async function generatePlan(prompt: string, providers = buildProviders()) {
  const result = await runWithFallback(prompt, PlanSchema, providers);
  return result ? { plan: result.data, provider: result.provider } : null;
}
