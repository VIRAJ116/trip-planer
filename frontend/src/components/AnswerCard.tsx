import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import type { PlanResponse } from '../types.js';
import { AgentBadge } from './AgentBadge.js';
import { AgentTimeline } from './AgentTimeline.js';

export function AnswerCard({ result }: { result: PlanResponse }) {
  return (
    <div className="space-y-4">
      {/* Contributors + status header — transparency requirement */}
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <span className="text-sm font-medium text-slate-500">Agents that contributed:</span>
        {result.contributors.length ? (
          result.contributors.map((a) => <AgentBadge key={a} agent={a} />)
        ) : (
          <span className="text-sm text-slate-400">none</span>
        )}
        <span className="ml-auto text-xs text-slate-400">{result.totalLatencyMs} ms</span>
        {result.status === 'partial' && (
          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">
            partial
          </span>
        )}
      </div>

      {result.flags.budgetExceeded && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm font-medium text-red-800">
          🚨 This plan exceeds the stated budget — see the cheaper alternative below.
        </div>
      )}

      {/* Synthesised answer */}
      <div className="prose prose-slate max-w-none rounded-2xl border border-slate-200 bg-white p-6 shadow-sm prose-headings:scroll-mt-4 prose-h2:text-lg prose-h3:text-base">
        <ReactMarkdown remarkPlugins={[remarkGfm]}>{result.answer}</ReactMarkdown>
      </div>

      {/* Per-agent trace (audit transparency) */}
      <AgentTimeline trace={result.trace} intent={result.intent} />
    </div>
  );
}
