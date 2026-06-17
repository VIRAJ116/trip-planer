/**
 * Source-of-truth domain & API contract types.
 * The frontend keeps a small mirror of the *response* shapes in its own types.ts.
 */

export type AgentName = 'destination' | 'itinerary' | 'budget';

/**
 * Structured intent extracted from the user's free-text message (step 1 of the
 * orchestration). The router (step 2) makes deterministic decisions over this —
 * the LLM never controls flow directly.
 */
export interface ExtractedIntent {
  /** Did the user already name/choose a destination? */
  destinationKnown: boolean;
  /** The named destination(s), if any. */
  destinations: string[];
  /** Trip length in days, if stated. */
  durationDays: number | null;
  /** Budget cap in GBP, if stated. */
  budgetGBP: number | null;
  /** Hard constraints the system must never violate (e.g. "must be warm"). */
  hardConstraints: string[];
  /** Soft preferences / interests (e.g. "beaches", "history"). */
  interests: string[];
  /** Desired climate, if stated (e.g. "warm", "cool"). */
  climate: string | null;
  /** Coarse intent label, used as a routing hint. */
  goal: 'suggest_destination' | 'plan_trip' | 'budget_check' | 'general';
}

// --- Per-agent structured outputs ---

export interface DestinationSuggestion {
  name: string;
  country: string;
  why: string;
  matchesConstraints: string[];
  climate: string;
  approxFlightTime?: string;
}

export interface DestinationOutput {
  suggestions: DestinationSuggestion[];
  assumptions: string[];
}

export interface ItineraryDay {
  day: number;
  title: string;
  items: string[];
  travelNotes: string;
}

export interface ItineraryOutput {
  destination: string;
  days: ItineraryDay[];
  uncertainties: string[];
}

export interface BudgetLineItem {
  label: string;
  category: 'flights' | 'accommodation' | 'food' | 'activities' | 'transport' | 'other';
  estimateGBP: number;
}

export interface BudgetOutput {
  lineItems: BudgetLineItem[];
  estimatedTotalGBP: number;
  budgetGBP: number | null;
  withinBudget: boolean;
  overageGBP: number;
  cheaperAlternative: string | null;
  notes: string[];
}

export type AgentOutput = DestinationOutput | ItineraryOutput | BudgetOutput;

/** One step in the audit trace — what a single agent did. */
export interface AgentTrace {
  agent: AgentName;
  systemPromptVersion: string;
  input: unknown;
  output: AgentOutput | null;
  latencyMs: number;
  model: string;
  ok: boolean;
  error?: string;
}

export type PlanStatus = 'ok' | 'partial' | 'error';

/** The response returned to the client from POST /api/plan. */
export interface PlanResponse {
  requestId: string;
  answer: string;
  contributors: AgentName[];
  intent: ExtractedIntent;
  trace: AgentTrace[];
  flags: { budgetExceeded: boolean };
  status: PlanStatus;
  totalLatencyMs: number;
}

/**
 * Events emitted during orchestration, streamed to the client over SSE so the
 * UI can show real agent activity as the pipeline advances. The terminal event
 * is always `done` (full result) or `error`.
 */
export type StreamEvent =
  | { type: 'intent'; intent: ExtractedIntent; route: AgentName[] }
  | { type: 'agent_start'; agent: AgentName }
  | { type: 'agent_done'; agent: AgentName; ok: boolean; latencyMs: number }
  | { type: 'synthesizing' }
  | { type: 'done'; result: PlanResponse }
  | { type: 'error'; message: string };

/** A trimmed audit-log row for the history/audit view (GET /api/logs). */
export interface AuditLogSummary {
  requestId: string;
  createdAt: string;
  userMessage: string;
  contributors: AgentName[];
  status: PlanStatus;
  flags: { budgetExceeded: boolean };
  totalLatencyMs: number;
}
