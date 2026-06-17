import type { AgentName, ExtractedIntent } from '../types.js';

/**
 * Step 2 of orchestration: decide WHICH agents to run and in WHAT order.
 *
 * This is intentionally pure, deterministic TypeScript over the extracted
 * intent — NOT a free-form LLM decision. That makes routing predictable,
 * unit-testable, and easy to defend line-by-line, which is the whole point of
 * the orchestration layer.
 *
 * Chain rationale (real data dependencies):
 *   Destination -> Itinerary -> Budget
 *   - Itinerary needs a destination.
 *   - Budget needs an itinerary to cost.
 */
export function route(intent: ExtractedIntent): AgentName[] {
  // A pure cost question with a known place: just run Budget.
  if (intent.goal === 'budget_check') {
    return intent.destinationKnown ? ['budget'] : ['destination', 'budget'];
  }

  // Hard structured signals override the LLM's coarse goal label: if the user
  // gave a trip length OR a budget, they want the full plan — not just ideas.
  // Trust concrete data over the model's intent guess.
  const wantsFullPlan =
    intent.goal === 'plan_trip' ||
    intent.goal === 'general' ||
    intent.durationDays != null ||
    intent.budgetGBP != null;

  // Genuinely just asking "where should I go?" with no plan signals.
  if (!wantsFullPlan) return ['destination'];

  // Full plan: Destination -> Itinerary -> Budget (real data dependencies).
  const chain: AgentName[] = [];
  if (!intent.destinationKnown) chain.push('destination');
  chain.push('itinerary');
  // Run Budget whenever there's a budget to check or a duration to cost.
  if (intent.budgetGBP != null || intent.durationDays != null) chain.push('budget');
  return chain;
}
