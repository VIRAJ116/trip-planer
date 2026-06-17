import type { AuditLogSummary, PlanResponse, StreamEvent } from '../types.js';

/**
 * API base. In dev, Vite proxies /api to the backend (see vite.config.ts), so
 * relative URLs work. In prod, set VITE_API_BASE to the deployed backend URL.
 */
const API_BASE = import.meta.env.VITE_API_BASE ?? '';

async function handle<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(
      typeof body?.error === 'string' ? body.error : `Request failed (${res.status})`
    );
  }
  return res.json() as Promise<T>;
}

export async function postPlan(message: string): Promise<PlanResponse> {
  const res = await fetch(`${API_BASE}/api/plan`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message }),
  });
  return handle<PlanResponse>(res);
}

/**
 * Stream a plan over SSE. Calls onEvent for each event as it arrives. Resolves
 * when the stream closes; throws on a non-OK HTTP response so the caller can
 * surface an error.
 */
export async function streamPlan(
  message: string,
  onEvent: (event: StreamEvent) => void
): Promise<void> {
  const res = await fetch(`${API_BASE}/api/plan/stream`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message }),
  });

  if (!res.ok || !res.body) {
    const body = await res.json().catch(() => ({}));
    throw new Error(
      typeof body?.error === 'string' ? body.error : `Request failed (${res.status})`
    );
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });

    // SSE frames are separated by a blank line.
    let sep: number;
    while ((sep = buffer.indexOf('\n\n')) !== -1) {
      const frame = buffer.slice(0, sep);
      buffer = buffer.slice(sep + 2);

      const dataLine = frame.split('\n').find((l) => l.startsWith('data:'));
      if (!dataLine) continue;
      try {
        onEvent(JSON.parse(dataLine.slice(5).trim()) as StreamEvent);
      } catch {
        // Ignore malformed frame; the stream continues.
      }
    }
  }
}

export async function getLogs(limit = 20): Promise<AuditLogSummary[]> {
  const res = await fetch(`${API_BASE}/api/logs?limit=${limit}`);
  return handle<AuditLogSummary[]>(res);
}
