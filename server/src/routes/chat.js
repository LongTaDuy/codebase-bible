import { Router } from 'express';
import { answerRepositoryChat } from '../services/chatService.js';
import { badRequest } from '../utils/errors.js';

export const chatRouter = Router();

chatRouter.post('/', async (req, res, next) => {
  try {
    const { repoUrl, question, repoContext, chatHistory } = req.body ?? {};

    if (!question || typeof question !== 'string') {
      throw badRequest('question is required.', 'MISSING_QUESTION');
    }

    const result = await answerRepositoryChat({
      repoUrl: repoUrl?.trim?.() ?? repoUrl,
      question,
      repoContext,
      chatHistory: Array.isArray(chatHistory) ? chatHistory : [],
    });

    res.json({
      answer: result.answer,
      citations: result.citations,
      provider: result.provider,
      model: result.model,
    });
  } catch (err) {
    next(err);
  }
});
