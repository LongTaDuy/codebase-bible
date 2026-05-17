import { retrieveChunks, diversifyChunks, buildCitationsFromChunks } from './retriever.js';

const PRIORITY_QUERIES = [
  'README documentation project overview setup getting started',
  'package.json dependencies scripts configuration tech stack',
  'main entry point index app server bootstrap application startup',
  'API routes controllers handlers endpoints REST GraphQL',
  'database schema models migrations configuration',
  'tests testing unit integration e2e',
];

export function buildGenerationQuery(repo) {
  const name = repo?.fullName || repo?.name || 'repository';
  const lang = repo?.language ? ` ${repo.language}` : '';
  const desc = repo?.description ? ` ${repo.description}` : '';

  return [
    `Comprehensive developer onboarding guide for ${name}.`,
    `Architecture, tech stack${lang}, how the app works, setup, API routes,`,
    `key source files, entry points, testing, and risks.`,
    desc,
  ]
    .filter(Boolean)
    .join(' ');
}

/**
 * Multi-query retrieval tuned for Repo Bible generation.
 */
export async function retrieveForGeneration(repoId, repo, queryOptions = {}) {
  const topK = Math.min(Number(queryOptions.topK) || 8, 12);
  const maxChunks = Math.min(Number(queryOptions.maxChunks) || 18, 25);
  const customQuery = queryOptions.query?.trim();

  const queries = [
    customQuery || buildGenerationQuery(repo),
    ...PRIORITY_QUERIES,
  ].filter((q, i, arr) => arr.indexOf(q) === i);

  const chunkMap = new Map();
  const retrievalRuns = [];

  for (const query of queries) {
    const result = await retrieveChunks({
      repoId,
      query,
      topK: Math.min(topK, 10),
    });

    retrievalRuns.push({
      query,
      retrievedCount: result.chunks.length,
      paths: result.diagnostics.retrievedPaths,
    });

    for (const chunk of result.chunks) {
      const existing = chunkMap.get(chunk.id);
      if (!existing || chunk.adjustedScore > existing.adjustedScore) {
        chunkMap.set(chunk.id, chunk);
      }
    }
  }

  const merged = [...chunkMap.values()];
  const selected = diversifyChunks(merged, maxChunks, 2);
  const citations = buildCitationsFromChunks(selected);

  return {
    chunks: selected.map(({ text, ...meta }) => ({ ...meta, text })),
    citations,
    context: selected,
    retrieval: {
      queries: retrievalRuns,
      uniqueChunks: merged.length,
      selectedCount: selected.length,
      retrievedPaths: [...new Set(selected.map((c) => c.path))],
    },
  };
}
