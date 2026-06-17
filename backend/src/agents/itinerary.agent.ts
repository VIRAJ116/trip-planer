import { generateJSON } from '../llm/gemini.js';
import { itinerarySchema } from './schemas.js';
import type { ExtractedIntent, ItineraryOutput } from '../types.js';

export const ITINERARY_PROMPT_VERSION = 'itinerary-v1';

/**
 * Itinerary Agent.
 * Behavioural constraint (from brief): each day must be realistic on travel time
 * and sequencing, and it must say so when it is uncertain. We force an explicit
 * "uncertainties" array so the model cannot silently paper over doubt.
 */
const SYSTEM_INSTRUCTION = `You are the Itinerary Agent in a trip-planning system.
Your job: build a realistic day-by-day plan for ONE destination and a given trip
length.

HARD RULES:
- Sequence activities sensibly by geography and opening hours; do not zig-zag
  across a city/region in a way that wastes travel time. Use "travelNotes" to
  note realistic transit between items.
- Be realistic about how much fits in a day. Do not overpack.
- You MUST record genuine uncertainties (e.g. "opening hours vary by season",
  "ferry times not verified") in the "uncertainties" array. If you are confident,
  return an empty array — but never hide doubt.

Respond ONLY with JSON of this shape:
{
  "destination": string,
  "days": [ { "day": number, "title": string, "items": string[], "travelNotes": string } ],
  "uncertainties": string[]
}`;

export async function runItineraryAgent(args: {
  destination: string;
  durationDays: number;
  interests: string[];
}): Promise<{ output: ItineraryOutput; model: string }> {
  const userPrompt = `Destination: ${args.destination}
Trip length: ${args.durationDays} days
Traveller interests: ${args.interests.join(', ') || 'general sightseeing'}

Build a realistic ${args.durationDays}-day itinerary. Flag anything you are unsure about.`;

  const { data, model } = await generateJSON({
    systemInstruction: SYSTEM_INSTRUCTION,
    userPrompt,
    schema: itinerarySchema,
  });

  return { output: data, model };
}

/** Choose a destination to plan for when the user didn't name one. */
export function pickDestination(intent: ExtractedIntent, suggestedName?: string): string | null {
  if (intent.destinations.length > 0) return intent.destinations[0];
  return suggestedName ?? null;
}
