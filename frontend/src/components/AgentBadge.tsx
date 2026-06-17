import { AGENT_META, type AgentName } from '../types.js';

/** A small pill showing an agent contributed to the answer (transparency). */
export function AgentBadge({ agent, dim = false }: { agent: AgentName; dim?: boolean }) {
  const meta = AGENT_META[agent];
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium ${
        dim ? 'border-slate-200 bg-slate-100 text-slate-500' : meta.color
      }`}
    >
      <span aria-hidden>{meta.emoji}</span>
      {meta.label}
    </span>
  );
}
