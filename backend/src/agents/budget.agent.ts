import { generateJSON } from '../llm/gemini.js';
import { budgetSchema } from './schemas.js';
import type { BudgetOutput, ItineraryOutput } from '../types.js';

export const BUDGET_PROMPT_VERSION = 'budget-v1';

/**
 * Budget Agent.
 * Behavioural constraint (from brief): must NEVER silently exceed the budget. It
 * flags the overage and proposes a cheaper alternative. The prompt asks for this,
 * and the orchestrator additionally RE-DERIVES withinBudget/overage in code from
 * the numbers so the flag can never disagree with the maths.
 */
const SYSTEM_INSTRUCTION = `You are the Budget Agent in a trip-planning system.
Your job: estimate the realistic total cost of a trip plan in GBP and compare it
to the user's budget.

HARD RULES:
- Break the cost into line items (flights, accommodation, food, activities,
  transport, other) with GBP estimates. Be realistic, not optimistic.
- Compute "estimatedTotalGBP" as the sum of the line items.
- If a budget was given and the estimate exceeds it, you MUST set
  "withinBudget": false, set "overageGBP" to the amount over, and propose a
  concrete "cheaperAlternative" (e.g. fewer days, cheaper area, off-peak, hostels).
- NEVER hide or downplay an overage. Surfacing it is the whole point.
- If no budget was given, set budgetGBP to null, withinBudget to true, overage 0.

Respond ONLY with JSON of this shape:
{
  "lineItems": [ { "label": string, "category": "flights"|"accommodation"|"food"|"activities"|"transport"|"other", "estimateGBP": number } ],
  "estimatedTotalGBP": number,
  "budgetGBP": number | null,
  "withinBudget": boolean,
  "overageGBP": number,
  "cheaperAlternative": string | null,
  "notes": string[]
}`;

export async function runBudgetAgent(args: {
  budgetGBP: number | null;
  durationDays: number | null;
  itinerary?: ItineraryOutput;
  destination?: string;
}): Promise<{ output: BudgetOutput; model: string }> {
  const itinerarySummary = args.itinerary
    ? args.itinerary.days
        .map((d) => `Day ${d.day} (${d.title}): ${d.items.join(', ')}`)
        .join('\n')
    : 'No detailed itinerary — estimate for a typical trip.';

  const userPrompt = `Destination: ${args.destination ?? args.itinerary?.destination ?? 'unspecified'}
Trip length: ${args.durationDays ?? 'unspecified'} days
User budget (GBP): ${args.budgetGBP ?? 'none stated'}

Itinerary to cost:
${itinerarySummary}

Estimate the total cost and check it against the budget.`;

  const { data, model } = await generateJSON({
    systemInstruction: SYSTEM_INSTRUCTION,
    userPrompt,
    schema: budgetSchema,
  });

  // Code-level guard: re-derive the budget verdict from the numbers so the
  // model can never silently disagree with its own maths.
  const reconciled = reconcileBudget(data, args.budgetGBP);
  return { output: reconciled, model };
}

/** Authoritative, deterministic budget check — overrides the model's flags. */
export function reconcileBudget(output: BudgetOutput, budgetGBP: number | null): BudgetOutput {
  const total = output.lineItems.reduce((sum, li) => sum + (li.estimateGBP || 0), 0);
  const effectiveBudget = budgetGBP ?? output.budgetGBP;

  if (effectiveBudget == null) {
    return { ...output, estimatedTotalGBP: total, budgetGBP: null, withinBudget: true, overageGBP: 0 };
  }

  const within = total <= effectiveBudget;
  return {
    ...output,
    estimatedTotalGBP: total,
    budgetGBP: effectiveBudget,
    withinBudget: within,
    overageGBP: within ? 0 : Math.round((total - effectiveBudget) * 100) / 100,
  };
}
