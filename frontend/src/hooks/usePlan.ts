import { useCallback, useState } from 'react';
import { streamPlan } from '../api/client.js';
import type { AgentName, ExtractedIntent, PlanResponse } from '../types.js';

type Status = 'idle' | 'loading' | 'done' | 'error';
type Phase = 'extracting' | 'running' | 'synthesizing' | 'done';
export type AgentStatus = 'pending' | 'running' | 'done' | 'failed';

/** Live state the UI uses to render real agent activity as events arrive. */
export interface LiveState {
  phase: Phase;
  route: AgentName[];
  intent: ExtractedIntent | null;
  agentStatus: Record<AgentName, AgentStatus>;
}

const initialLive = (): LiveState => ({
  phase: 'extracting',
  route: [],
  intent: null,
  agentStatus: { destination: 'pending', itinerary: 'pending', budget: 'pending' },
});

/**
 * Manages a single streamed plan request. Consumes SSE events from streamPlan
 * and exposes both the live pipeline state (for the agent-activity UI) and the
 * final result. Surface stays { status, result, error, live, submit, reset }.
 */
export function usePlan() {
  const [status, setStatus] = useState<Status>('idle');
  const [result, setResult] = useState<PlanResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [live, setLive] = useState<LiveState>(initialLive);

  const submit = useCallback(async (message: string) => {
    setStatus('loading');
    setError(null);
    setResult(null);
    setLive(initialLive());

    try {
      await streamPlan(message, (event) => {
        switch (event.type) {
          case 'intent':
            setLive((s) => ({ ...s, phase: 'running', intent: event.intent, route: event.route }));
            break;
          case 'agent_start':
            setLive((s) => ({
              ...s,
              agentStatus: { ...s.agentStatus, [event.agent]: 'running' },
            }));
            break;
          case 'agent_done':
            setLive((s) => ({
              ...s,
              agentStatus: { ...s.agentStatus, [event.agent]: event.ok ? 'done' : 'failed' },
            }));
            break;
          case 'synthesizing':
            setLive((s) => ({ ...s, phase: 'synthesizing' }));
            break;
          case 'done':
            setResult(event.result);
            setStatus('done');
            break;
          case 'error':
            setError(event.message);
            setStatus('error');
            break;
        }
      });

      // Stream closed without a terminal done/error → treat as error.
      setStatus((prev) => {
        if (prev === 'loading') {
          setError('The connection closed before a plan was returned. Please try again.');
          return 'error';
        }
        return prev;
      });
    } catch (err) {
      setError((err as Error).message || 'Something went wrong.');
      setStatus('error');
    }
  }, []);

  const reset = useCallback(() => {
    setStatus('idle');
    setResult(null);
    setError(null);
    setLive(initialLive());
  }, []);

  return { status, result, error, live, submit, reset };
}
