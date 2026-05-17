import { Router } from 'express';
import { getLlmStatus } from '../llm/provider.js';

export const llmRouter = Router();

llmRouter.get('/status', (_req, res) => {
  res.json({ llm: getLlmStatus() });
});
