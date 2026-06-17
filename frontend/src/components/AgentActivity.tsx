import { AGENT_META, type AgentName } from '../types.js';
import type { AgentStatus, LiveState } from '../hooks/usePlan.js';

const PIPELINE: AgentName[] = ['destination', 'itinerary', 'budget'];

/**
 * Live agent-activity state, driven by real SSE events from the backend (not a
 * canned animation). Each agent shows its actual status as the pipeline runs:
 * pending → running → done/failed, with agents outside the route marked skipped.
 */
export function AgentActivity({ live }: { live: LiveState }) {
  const phaseLabel =
    live.phase === 'extracting'
      ? 'Understanding your request…'
      : live.phase === 'synthesizing'
        ? 'Synthesising the final answer…'
        : 'Agents working…';

  const inRoute = (a: AgentName) => live.route.length === 0 || live.route.includes(a);

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex items-center gap-2 text-sm font-medium text-slate-600">
        <span className="h-2 w-2 animate-ping rounded-full bg-brand-500" />
        {phaseLabel}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Step label="Understanding request" state={live.phase === 'extracting' ? 'running' : 'done'} />
        <Arrow />
        {PIPELINE.map((a, i) => (
          <div key={a} className="flex items-center gap-2">
            <Step
              label={AGENT_META[a].label}
              emoji={AGENT_META[a].emoji}
              state={inRoute(a) ? live.agentStatus[a] : 'skipped'}
            />
            {i < PIPELINE.length - 1 && <Arrow />}
          </div>
        ))}
      </div>

      <p className="mt-4 text-xs text-slate-400">
        The orchestrator routes your request to only the agents it needs, then synthesises one answer.
      </p>
    </div>
  );
}

type StepState = AgentStatus | 'skipped';

function Step({
  label,
  emoji,
  state,
}: {
  label: string;
  emoji?: string;
  state: StepState;
}) {
  const styles: Record<StepState, string> = {
    pending: 'border-slate-200 bg-slate-50 text-slate-400',
    running: 'border-brand-300 bg-brand-50 text-brand-700 animate-pulse',
    done: 'border-emerald-200 bg-emerald-50 text-emerald-700',
    failed: 'border-red-200 bg-red-50 text-red-700',
    skipped: 'border-slate-100 bg-white text-slate-300 line-through',
  };
  const icon: Record<StepState, string | null> = {
    pending: null,
    running: null,
    done: '✓',
    failed: '✕',
    skipped: null,
  };

  return (
    <div
      className={`flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition ${styles[state]}`}
    >
      {emoji && <span aria-hidden>{emoji}</span>}
      {label}
      {icon[state] && <span aria-hidden>{icon[state]}</span>}
    </div>
  );
}

function Arrow() {
  return <span className="text-slate-300">→</span>;
}
