import type { Request, Response, NextFunction } from 'express';
import { LLMError } from '../llm/gemini.js';

/** Central error handler — turns thrown errors into clean JSON responses. */
export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof LLMError) {
    console.error('LLM error:', err.message);
    res.status(502).json({ error: 'The AI model is temporarily unavailable. Please try again.' });
    return;
  }

  console.error('Unhandled error:', err);
  res.status(500).json({ error: 'Something went wrong. Please try again.' });
}
