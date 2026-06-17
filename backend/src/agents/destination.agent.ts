import { generateJSON } from '../llm/gemini.js';
import { destinationSchema } from './schemas.js';
import type { DestinationOutput, ExtractedIntent } from '../types.js';

export const DESTINATION_PROMPT_VERSION = 'destination-v1';

/**
 * Destination Agent.
 * Behavioural constraint (from brief): must justify each suggestion against the
 * user's stated preferences, and must NEVER recommend a destination that breaks
 * a hard constraint. We enforce this in the prompt AND with a code-level filter
 * applied by the orchestrator after the call.
 */
const SYSTEM_INSTRUCTION = `You are the Destination Agent in a trip-planning system.
Your job: suggest 2-4 real destinations that fit the user's stated preferences
(climate, interests, budget band).

HARD RULES:
- For EACH suggestion you MUST explain in "why" how it matches the user's stated
  preferences. No generic praise — tie it to their actual words.
- You must NEVER suggest a destination that violates a hard constraint the user
  gave (e.g. if they said "warm", do not suggest a cold-climate place; if they
  gave a budget band, stay realistic for it).
- List, in "matchesConstraints", exactly which of the user's constraints each
  suggestion satisfies.
- If you must assume something the user did not state, record it in "assumptions".

Respond ONLY with JSON of this shape:
{
  "suggestions": [
    { "name": string, "country": string, "why": string,
      "matchesConstraints": string[], "climate": string,
      "approxFlightTime": string }
  ],
  "assumptions": string[]
}`;

export async function runDestinationAgent(
  intent: ExtractedIntent
): Promise<{ output: DestinationOutput; model: string }> {
  const userPrompt = `User intent (extracted):
- interests: ${intent.interests.join(', ') || 'none stated'}
- climate: ${intent.climate ?? 'none stated'}
- budget (GBP): ${intent.budgetGBP ?? 'none stated'}
- trip length (days): ${intent.durationDays ?? 'none stated'}
- HARD CONSTRAINTS (never violate): ${intent.hardConstraints.join('; ') || 'none'}

Suggest destinations that fit. Justify each against the preferences above.`;

  const { data, model } = await generateJSON({
    systemInstruction: SYSTEM_INSTRUCTION,
    userPrompt,
    schema: destinationSchema,
  });

  return { output: data, model };
}
