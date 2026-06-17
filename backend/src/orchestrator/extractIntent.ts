import { generateJSON } from '../llm/gemini.js';
import { intentSchema } from '../agents/schemas.js';
import type { ExtractedIntent } from '../types.js';

/**
 * Step 1 of orchestration: turn the user's free text into a STRUCTURED intent.
 * This is the only place the LLM touches routing — and even here it only
 * *extracts*; the actual routing decision (step 2) is deterministic code.
 */
const SYSTEM_INSTRUCTION = `You extract structured trip-planning intent from a
user's natural-language message. Do not plan anything — only extract.

Rules:
- "hardConstraints" = things that must never be violated (e.g. "must be warm",
  "under £1500", "no flights over 4 hours"). Phrase each as a short constraint.
- "budgetGBP" = numeric budget in GBP if stated, else null. Convert "1.5k" -> 1500.
- "durationDays" = trip length in days if stated, else null.
- "destinationKnown" = true only if the user names a specific place to go to.
- "goal": "suggest_destination" if they want ideas where to go;
  "plan_trip" if they want a full plan (destination + itinerary + cost);
  "budget_check" if they mainly want a cost/budget answer;
  "general" otherwise.

Respond ONLY with JSON:
{
  "destinationKnown": boolean,
  "destinations": string[],
  "durationDays": number | null,
  "budgetGBP": number | null,
  "hardConstraints": string[],
  "interests": string[],
  "climate": string | null,
  "goal": "suggest_destination" | "plan_trip" | "budget_check" | "general"
}`;

export async function extractIntent(message: string): Promise<ExtractedIntent> {
  const { data } = await generateJSON({
    systemInstruction: SYSTEM_INSTRUCTION,
    userPrompt: `User message: """${message}"""`,
    schema: intentSchema,
    timeoutMs: 20_000,
  });
  return data;
}
