import { useEffect, useState } from 'react';
import { getLogs } from '../api/client.js';
import { AgentBadge } from './AgentBadge.js';
import type { AuditLogSummary } from '../types.js';

/**
 * Recent requests from the audit log (GET /api/logs). Demonstrates the
 * persistence / audit-trail requirement is real and queryable.
 */
export function HistoryPanel({ refreshKey }: { refreshKey: number }) {
  const [logs, setLogs] = useState<AuditLogSummary[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    getLogs(10)
      .then((data) => active && setLogs(data))
      .catch((err) => active && setError(err.message));
    return () => {
      active = false;
    };
  }, [refreshKey]);

  return (
    <aside className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <h2 className="text-sm font-semibold text-slate-700">Audit log — recent requests</h2>
      <p className="mt-1 text-xs text-slate-400">Persisted to MongoDB, newest first.</p>

      {error && <p className="mt-3 text-xs text-red-600">{error}</p>}

      <ul className="mt-3 space-y-3">
        {logs.length === 0 && !error && (
          <li className="text-xs text-slate-400">No requests yet.</li>
        )}
        {logs.map((log) => (
          <li key={log.requestId} className="rounded-lg border border-slate-100 p-3">
            <p className="line-clamp-2 text-xs text-slate-600">{log.userMessage}</p>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              {log.contributors.map((a) => (
                <AgentBadge key={a} agent={a} dim />
              ))}
              {log.flags.budgetExceeded && (
                <span className="rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-medium text-red-700">
                  over budget
                </span>
              )}
              <span className="ml-auto text-[10px] text-slate-400">{log.totalLatencyMs} ms</span>
            </div>
          </li>
        ))}
      </ul>
    </aside>
  );
}
