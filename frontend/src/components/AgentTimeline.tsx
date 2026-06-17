import { useState } from 'react';
import { AGENT_META, type AgentTrace, type ExtractedIntent } from '../types.js';

/**
 * Collapsible per-agent trace. Shows the orchestration in action: which agents
 * ran, in order, how long each took, and their raw structured output. This is
 * the audit transparency the brief asks for, surfaced in the UI.
 */
export function AgentTimeline({
  trace,
  intent,
}: {
  trace: AgentTrace[];
  intent: ExtractedIntent;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between p-4 text-sm font-medium text-slate-600"
      >
        <span>🔍 Orchestration trace ({trace.length} step{trace.length === 1 ? '' : 's'})</span>
        <span className="text-slate-400">{open ? '▲' : '▼'}</span>
      </button>

      {open && (
        <div className="space-y-3 border-t border-slate-100 p-4">
          <details className="rounded-lg bg-slate-50 p-3 text-xs">
            <summary className="cursor-pointer font-medium text-slate-600">
              Extracted intent (routing input)
            </summary>
            <pre className="mt-2 overflow-x-auto text-[11px] text-slate-500">
              {JSON.stringify(intent, null, 2)}
            </pre>
          </details>

          {trace.map((t, i) => (
            <div
              key={i}
              className={`rounded-lg border p-3 ${
                t.ok ? 'border-slate-200 bg-white' : 'border-red-200 bg-red-50'
              }`}
            >
              <div className="flex items-center gap-2 text-sm">
                <span className="font-semibold text-slate-400">{i + 1}.</span>
                <span aria-hidden>{AGENT_META[t.agent].emoji}</span>
                <span className="font-medium text-slate-700">{AGENT_META[t.agent].label} Agent</span>
                <span className="ml-auto text-xs text-slate-400">
                  {t.ok ? `${t.latencyMs} ms · ${t.model}` : 'failed'}
                </span>
              </div>
              {t.error && <p className="mt-1 text-xs text-red-600">{t.error}</p>}
              {t.ok && (
                <details className="mt-2 text-xs">
                  <summary className="cursor-pointer text-slate-500">View structured output</summary>
                  <pre className="mt-2 overflow-x-auto rounded bg-slate-50 p-2 text-[11px] text-slate-500">
                    {JSON.stringify(t.output, null, 2)}
                  </pre>
                </details>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
