/**
 * Mirror of the backend's *response* shapes (the wire contract the frontend
 * consumes). Kept deliberately small — see backend/src/types.ts for the source
 * of truth. README documents that these two files must stay in sync.
 */

export type AgentName = 'destination' | 'itinerary' | 'budget';

export type PlanStatus = 'ok' | 'partial' | 'error';

export interface ExtractedIntent {
  destinationKnown: boolean;
  destinations: string[];
  durationDays: number | null;
  budgetGBP: number | null;
  hardConstraints: string[];
  interests: string[];
  climate: string | null;
  goal: 'suggest_destination' | 'plan_trip' | 'budget_check' | 'general';
}

export interface AgentTrace {
  agent: AgentName;
  systemPromptVersion: string;
  input: unknown;
  output: unknown;
  latencyMs: number;
  model: string;
  ok: boolean;
  error?: string;
}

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

/** SSE events from POST /api/plan/stream (mirror of the backend union). */
export type StreamEvent =
  | { type: 'intent'; intent: ExtractedIntent; route: AgentName[] }
  | { type: 'agent_start'; agent: AgentName }
  | { type: 'agent_done'; agent: AgentName; ok: boolean; latencyMs: number }
  | { type: 'synthesizing' }
  | { type: 'done'; result: PlanResponse }
  | { type: 'error'; message: string };

export interface AuditLogSummary {
  requestId: string;
  createdAt: string;
  userMessage: string;
  contributors: AgentName[];
  status: PlanStatus;
  flags: { budgetExceeded: boolean };
  totalLatencyMs: number;
}

export const AGENT_META: Record<AgentName, { label: string; emoji: string; color: string }> = {
  destination: { label: 'Destination', emoji: '🌍', color: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
  itinerary: { label: 'Itinerary', emoji: '🗓️', color: 'bg-violet-100 text-violet-800 border-violet-200' },
  budget: { label: 'Budget', emoji: '💷', color: 'bg-amber-100 text-amber-800 border-amber-200' },
};
