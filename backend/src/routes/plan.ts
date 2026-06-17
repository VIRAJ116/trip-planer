import { Router, type Request, type Response, type NextFunction } from 'express';
import { z } from 'zod';
import { runOrchestration } from '../orchestrator/orchestrator.js';
import { AuditLog } from '../models/AuditLog.js';
import type { AuditLogSummary, PlanResponse, StreamEvent } from '../types.js';

export const planRouter = Router();

const planBodySchema = z.object({
  message: z.string().trim().min(3, 'message must be at least 3 characters').max(1000),
});

/**
 * Persist one run as an audit-log document. Best-effort: a logging failure must
 * never break the user's response. Shared by the streaming and non-streaming
 * routes so the audit trail is identical regardless of transport.
 */
async function persistAuditLog(message: string, result: PlanResponse): Promise<void> {
  try {
    await AuditLog.create({
      requestId: result.requestId,
      userMessage: message,
      extractedIntent: result.intent,
      route: result.trace.map((t) => t.agent),
      agentTraces: result.trace,
      flags: result.flags,
      finalAnswer: result.answer,
      contributors: result.contributors,
      status: result.status,
      totalLatencyMs: result.totalLatencyMs,
    });
  } catch (logErr) {
    console.error('Failed to persist audit log:', (logErr as Error).message);
  }
}

/**
 * POST /api/plan
 * Non-streaming: run the orchestration, persist the audit log, return the
 * synthesised answer + trace in one response.
 */
planRouter.post('/plan', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const parsed = planBodySchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.flatten().fieldErrors });
    }

    const result = await runOrchestration(parsed.data.message);
    await persistAuditLog(parsed.data.message, result);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/plan/stream
 * Streaming (SSE): same orchestration, but each step is pushed to the client as
 * it happens so the UI can show real agent activity. The terminal frame is
 * `done` (full result) or `error`. Audit log is persisted before `done`.
 */
planRouter.post('/plan/stream', async (req: Request, res: Response) => {
  const parsed = planBodySchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.flatten().fieldErrors });
  }

  // SSE headers.
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  let clientGone = false;
  req.on('close', () => {
    clientGone = true;
  });

  const send = (event: StreamEvent) => {
    if (clientGone) return;
    res.write(`data: ${JSON.stringify(event)}\n\n`);
  };

  try {
    const result = await runOrchestration(parsed.data.message, send);
    await persistAuditLog(parsed.data.message, result);
    send({ type: 'done', result });
  } catch (err) {
    console.error('Stream orchestration error:', (err as Error).message);
    send({ type: 'error', message: 'The AI model is temporarily unavailable. Please try again.' });
  } finally {
    if (!clientGone) res.end();
  }
});

/**
 * GET /api/logs?limit=20
 * Recent audit-log summaries — powers the simple history/audit view and proves
 * persistence is working.
 */
planRouter.get('/logs', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const limit = Math.min(Number(req.query.limit) || 20, 100);
    const docs = await AuditLog.find()
      .sort({ createdAt: -1 })
      .limit(limit)
      .select('requestId userMessage contributors status flags totalLatencyMs createdAt')
      .lean();

    const summaries: AuditLogSummary[] = docs.map((d) => ({
      requestId: d.requestId,
      createdAt: (d as any).createdAt?.toISOString?.() ?? '',
      userMessage: d.userMessage,
      contributors: (d.contributors ?? []) as AuditLogSummary['contributors'],
      status: d.status as AuditLogSummary['status'],
      flags: d.flags ?? { budgetExceeded: false },
      totalLatencyMs: d.totalLatencyMs ?? 0,
    }));

    res.json(summaries);
  } catch (err) {
    next(err);
  }
});
