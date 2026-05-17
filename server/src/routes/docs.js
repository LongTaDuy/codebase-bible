import { Router } from 'express';
import { generateRepoDocsFromUrl } from '../services/generateRepoDocs.js';
import { badRequest } from '../utils/errors.js';

export const docsRouter = Router();

/**
 * POST /api/docs/generate
 * Body: { "repoUrl": "https://github.com/owner/repo" }
 */
docsRouter.post('/generate', async (req, res, next) => {
  try {
    const { repoUrl } = req.body ?? {};

    if (!repoUrl || typeof repoUrl !== 'string') {
      throw badRequest('Request body must include a string "repoUrl".', 'MISSING_REPO_URL');
    }

    const result = await generateRepoDocsFromUrl(repoUrl.trim());

    res.json({
      repo: {
        owner: result.repo.owner,
        name: result.repo.name,
        url: result.repo.url,
      },
      treeText: result.treeText,
      docsMarkdown: result.docsMarkdown,
      citations: result.citations,
      provider: result.provider,
      model: result.model,
      downloadFilename: result.downloadFilename,
      importantFiles: result.importantFiles,
    });
  } catch (err) {
    next(err);
  }
});
