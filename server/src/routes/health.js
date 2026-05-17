import { Router } from 'express';
import { config } from '../config/index.js';
import { getLlmStatus } from '../llm/provider.js';

export const healthRouter = Router();

healthRouter.get('/', async (_req, res) => {
  const llm = getLlmStatus();

  res.json({
    status: 'ok',
    service: 'repo-bible-api',
    version: '0.1.0',
    timestamp: new Date().toISOString(),
    environment: config.nodeEnv,
    llmProvider: config.llmProvider,
    llm,
  });
});
