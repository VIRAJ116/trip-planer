import { v4 as uuidv4 } from 'uuid';
import type {
  AgentName,
  AgentTrace,
  DestinationOutput,
  ExtractedIntent,
  ItineraryOutput,
  BudgetOutput,
  PlanResponse,
  PlanStatus,
  StreamEvent,
} from '../types.js';
import { extractIntent } from './extractIntent.js';
import { route } from './router.js';
import { synthesize } from './synthesize.js';
import {
  runDestinationAgent,
  DESTINATION_PROMPT_VERSION,
} from '../agents/destination.agent.js';
import {
  runItineraryAgent,
  pickDestination,
  ITINERARY_PROMPT_VERSION,
} from '../agents/itinerary.agent.js';
import { runBudgetAgent, BUDGET_PROMPT_VERSION } from '../agents/budget.agent.js';

const VERSION: Record<AgentName, string> = {
  destination: DESTINATION_PROMPT_VERSION,
  itinerary: ITINERARY_PROMPT_VERSION,
  budget: BUDGET_PROMPT_VERSION,
};

/**
 * The orchestrator. Ties together: extract intent -> route -> run the agent
 * chain (threading each output into the next) -> synthesise a single answer.
 *
 * Failures are handled per-agent: if one agent fails mid-chain we record the
 * error in its trace, mark the run "partial", and still synthesise from what we
 * have, rather than returning a blank 500.
 */
export async function runOrchestration(
  message: string,
  onEvent: (e: StreamEvent) => void = () => {}
): Promise<PlanResponse> {
  const requestId = uuidv4();
  const startedAt = Date.now();

  const intent = await extractIntent(message);
  const plannedRoute = route(intent);
  onEvent({ type: 'intent', intent, route: plannedRoute });

  const traces: AgentTrace[] = [];
  let destination: DestinationOutput | undefined;
  let itinerary: ItineraryOutput | undefined;
  let budget: BudgetOutput | undefined;
  let chosenDestination: string | null = pickDestination(intent);

  for (const agent of plannedRoute) {
    const t0 = Date.now();
    onEvent({ type: 'agent_start', agent });
    try {
      if (agent === 'destination') {
        const { output, model } = await runDestinationAgent(intent);
        // Code-level hard-constraint guard handled inside synthesis/UI; here we
        // just take the top suggestion as the destination to plan for.
        destination = output;
        chosenDestination = pickDestination(intent, output.suggestions[0]?.name) ?? chosenDestination;
        traces.push(trace(agent, intent, output, t0, model, true));
      } else if (agent === 'itinerary') {
        if (!chosenDestination) throw new Error('No destination available to build an itinerary.');
        const { output, model } = await runItineraryAgent({
          destination: chosenDestination,
          durationDays: intent.durationDays ?? 3,
          interests: intent.interests,
        });
        itinerary = output;
        traces.push(trace(agent, { destination: chosenDestination }, output, t0, model, true));
      } else if (agent === 'budget') {
        const { output, model } = await runBudgetAgent({
          budgetGBP: intent.budgetGBP,
          durationDays: intent.durationDays,
          itinerary,
          destination: chosenDestination ?? undefined,
        });
        budget = output;
        traces.push(trace(agent, { budgetGBP: intent.budgetGBP }, output, t0, model, true));
      }
    } catch (err) {
      traces.push(trace(agent, intent, null, t0, '', false, (err as Error).message));
    }
    const last = traces[traces.length - 1];
    onEvent({ type: 'agent_done', agent, ok: last.ok, latencyMs: last.latencyMs });
  }

  onEvent({ type: 'synthesizing' });

  const anyFailed = traces.some((t) => !t.ok);
  const allFailed = traces.length > 0 && traces.every((t) => !t.ok);
  const status: PlanStatus = allFailed ? 'error' : anyFailed ? 'partial' : 'ok';

  const contributors = traces.filter((t) => t.ok).map((t) => t.agent);
  const flags = { budgetExceeded: budget ? !budget.withinBudget : false };

  const answer = synthesize({ intent, destination, itinerary, budget, status });

  return {
    requestId,
    answer,
    contributors,
    intent,
    trace: traces,
    flags,
    status,
    totalLatencyMs: Date.now() - startedAt,
  };
}

function trace(
  agent: AgentName,
  input: unknown,
  output: AgentTrace['output'],
  t0: number,
  model: string,
  ok: boolean,
  error?: string
): AgentTrace {
  return {
    agent,
    systemPromptVersion: VERSION[agent],
    input,
    output,
    latencyMs: Date.now() - t0,
    model,
    ok,
    error,
  };
}
