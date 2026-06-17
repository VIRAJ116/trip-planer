import type {
  BudgetOutput,
  DestinationOutput,
  ExtractedIntent,
  ItineraryOutput,
  PlanStatus,
} from '../types.js';

/**
 * Step 4 of orchestration: merge whatever agents produced into ONE coherent,
 * human-readable answer (Markdown). Done deterministically in code rather than
 * with another LLM call — it's cheaper, faster, fully predictable, and means
 * the final answer can never contradict the structured agent outputs we audited.
 *
 * The per-agent structured data still travels to the client in `trace` for the
 * agent-activity UI; this function just produces the prose summary.
 */
export function synthesize(args: {
  intent: ExtractedIntent;
  destination?: DestinationOutput;
  itinerary?: ItineraryOutput;
  budget?: BudgetOutput;
  status: PlanStatus;
}): string {
  const { destination, itinerary, budget, status } = args;
  const parts: string[] = [];

  if (status === 'error') {
    return "I wasn't able to complete this request — the AI agents failed to respond. Please try again in a moment.";
  }

  if (destination) {
    parts.push('## Suggested destinations');
    for (const s of destination.suggestions) {
      parts.push(
        `### ${s.name}, ${s.country}\n${s.why}` +
          (s.matchesConstraints.length
            ? `\n\n_Matches: ${s.matchesConstraints.join(', ')}_`
            : '')
      );
    }
    if (destination.assumptions.length) {
      parts.push(`> **Assumptions:** ${destination.assumptions.join('; ')}`);
    }
  }

  if (itinerary) {
    parts.push(`## Itinerary — ${itinerary.destination}`);
    for (const d of itinerary.days) {
      const items = d.items.map((i) => `- ${i}`).join('\n');
      parts.push(
        `**Day ${d.day}: ${d.title}**\n${items}` +
          (d.travelNotes ? `\n\n_Travel: ${d.travelNotes}_` : '')
      );
    }
    if (itinerary.uncertainties.length) {
      parts.push(
        `> ⚠️ **Things I'm not certain about:** ${itinerary.uncertainties.join('; ')}`
      );
    }
  }

  if (budget) {
    parts.push('## Budget');
    const lines = budget.lineItems
      .map((li) => `- ${li.label} (${li.category}): £${li.estimateGBP}`)
      .join('\n');
    parts.push(lines);
    parts.push(`**Estimated total: £${budget.estimatedTotalGBP}**`);

    if (budget.budgetGBP != null) {
      if (budget.withinBudget) {
        parts.push(`✅ Within your £${budget.budgetGBP} budget.`);
      } else {
        parts.push(
          `🚨 **Over budget by £${budget.overageGBP}** (budget was £${budget.budgetGBP}).` +
            (budget.cheaperAlternative
              ? `\n\n**Cheaper alternative:** ${budget.cheaperAlternative}`
              : '')
        );
      }
    }
    if (budget.notes.length) parts.push(`> ${budget.notes.join('; ')}`);
  }

  if (status === 'partial') {
    parts.push(
      '> _Note: one or more agents failed, so this answer may be incomplete._'
    );
  }

  return parts.join('\n\n');
}
