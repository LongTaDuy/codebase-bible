import express from 'express';
import cors from 'cors';
import { config } from './config/index.js';
import { apiRouter } from './routes/index.js';
import { AppError } from './utils/errors.js';
import { logProviderStatus } from './llm/provider.js';

logProviderStatus();

const app = express();

app.use(
  cors({
    origin: config.clientOrigin,
    credentials: true,
  }),
);
app.use(express.json({ limit: '32mb' }));

app.use('/api', apiRouter);

app.use((_req, res) => {
  res.status(404).json({ error: 'Not found' });
});

app.use((err, _req, res, _next) => {
  if (err?.type === 'entity.too.large') {
    return res.status(413).json({
      error: 'Request body too large.',
      code: 'PAYLOAD_TOO_LARGE',
    });
  }

  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      error: err.message,
      code: err.code,
      ...(err.details && { details: err.details }),
    });
  }

  console.error('[server]', err?.stack || err);
  res.status(500).json({
    error: err instanceof Error ? err.message : 'Internal server error',
    code: 'INTERNAL_ERROR',
  });
});

app.listen(config.port, () => {
  console.log(`Repo Bible API → http://localhost:${config.port}`);
  console.log(`Health       → http://localhost:${config.port}/api/health`);
});
