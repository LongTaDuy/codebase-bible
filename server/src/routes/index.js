import { Router } from 'express';
import { healthRouter } from './health.js';
import { docsRouter } from './docs.js';
import { chatRouter } from './chat.js';
import { llmRouter } from './llm.js';

export const apiRouter = Router();

apiRouter.use('/health', healthRouter);
apiRouter.use('/docs', docsRouter);
apiRouter.use('/chat', chatRouter);
apiRouter.use('/llm', llmRouter);
