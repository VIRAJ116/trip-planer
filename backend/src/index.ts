import express from 'express';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import { env } from './config/env.js';
import { connectDB } from './db/connect.js';
import { planRouter } from './routes/plan.js';
import { errorHandler } from './middleware/errorHandler.js';

async function bootstrap() {
  await connectDB();

  const app = express();

  // Behind a reverse proxy (Render / Azure Container Apps ingress): trust the
  // first hop so req.ip reflects the real client IP from X-Forwarded-For, which
  // the rate limiter buckets on.
  app.set('trust proxy', 1);

  app.use(cors({ origin: env.corsOrigins }));
  app.use(express.json({ limit: '64kb' }));

  // Basic rate limit — protects the free LLM tier from accidental abuse.
  app.use(
    '/api',
    rateLimit({
      windowMs: 60_000,
      max: 30,
      standardHeaders: true,
      legacyHeaders: false,
    })
  );

  app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
  app.use('/api', planRouter);

  app.use(errorHandler);

  app.listen(env.PORT, () => {
    console.log(`🚀 Server listening on http://localhost:${env.PORT}`);
  });
}

bootstrap().catch((err) => {
  console.error('Fatal startup error:', err);
  process.exit(1);
});
