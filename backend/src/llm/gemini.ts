import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import { env } from '../config/env.js';

/**
 * Thin wrapper around the Gemini SDK. Centralises:
 *  - the single client instance,
 *  - JSON-mode generation,
 *  - timeout + one retry,
 *  - Zod validation of the model's JSON output (with one re-ask on failure).
 *
 * Every agent goes through here so retry/timeout/validation behaviour is
 * consistent and easy to reason about.
 */

const ai = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });

export class LLMError extends Error {
  constructor(message: string, public readonly cause?: unknown) {
    super(message);
    this.name = 'LLMError';
  }
}

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return Promise.race([
    p,
    new Promise<T>((_, reject) =>
      setTimeout(() => reject(new LLMError(`LLM call timed out after ${ms}ms`)), ms)
    ),
  ]);
}

interface GenerateJSONOptions<S extends z.ZodTypeAny> {
  systemInstruction: string;
  userPrompt: string;
  schema: S;
  /** Per-call timeout. */
  timeoutMs?: number;
}

/**
 * Generate a JSON object from Gemini and validate it against a Zod schema.
 * Strategy: ask in JSON mode → parse → validate. On parse/validation failure,
 * re-ask once with the validation error appended. Throws LLMError if still bad.
 * The return type is inferred from the schema's *output*, so defaulted arrays
 * are correctly typed as required.
 */
export async function generateJSON<S extends z.ZodTypeAny>({
  systemInstruction,
  userPrompt,
  schema,
  timeoutMs = 25_000,
}: GenerateJSONOptions<S>): Promise<{ data: z.infer<S>; model: string }> {
  const model = env.GEMINI_MODEL;

  const call = (prompt: string) =>
    withTimeout(
      ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          temperature: 0.7,
        },
      }),
      timeoutMs
    );

  let lastError: string | null = null;

  for (let attempt = 0; attempt < 2; attempt++) {
    const prompt =
      attempt === 0
        ? userPrompt
        : `${userPrompt}\n\nYour previous response was invalid: ${lastError}\nReturn ONLY valid JSON matching the required shape.`;

    let raw: string;
    try {
      const res = await call(prompt);
      raw = res.text ?? '';
    } catch (err) {
      // Network/timeout — retry once, then give up.
      lastError = (err as Error).message;
      if (attempt === 1) throw new LLMError(`Gemini request failed: ${lastError}`, err);
      continue;
    }

    const parsed = safeParseJSON(raw);
    if (!parsed.ok) {
      lastError = `Output was not valid JSON: ${parsed.error}`;
      continue;
    }

    const validated = schema.safeParse(parsed.value);
    if (!validated.success) {
      lastError = JSON.stringify(validated.error.flatten().fieldErrors);
      continue;
    }

    return { data: validated.data, model };
  }

  throw new LLMError(`Gemini returned invalid output after retry: ${lastError}`);
}

/** Tolerant JSON parse — strips ```json fences if the model adds them. */
function safeParseJSON(raw: string): { ok: true; value: unknown } | { ok: false; error: string } {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?/i, '')
    .replace(/```$/, '')
    .trim();
  try {
    return { ok: true, value: JSON.parse(cleaned) };
  } catch (err) {
    return { ok: false, error: (err as Error).message };
  }
}
