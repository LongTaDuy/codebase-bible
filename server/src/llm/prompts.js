import { formatContextForPrompt } from '../rag/retriever.js';

export const CHAT_INSUFFICIENT_EVIDENCE =
  'I do not have enough evidence from this repository.';

export function buildChatSystemPrompt() {
  return [
    'You are Repo Bible, a repository-specific onboarding assistant.',
    'Answer ONLY from the generated documentation, repository tree, and file evidence provided.',
    'Use citation labels [1], [2], etc. that match the evidence block.',
    'Mention real file paths, symbols, routes, and components when they appear in context.',
    `If the context is insufficient to answer, say exactly: "${CHAT_INSUFFICIENT_EVIDENCE}"`,
    'Do NOT give generic software engineering advice unrelated to this repository.',
    'Keep answers focused and practical for a new developer on this codebase.',
    'Use Markdown with short paragraphs and bullet lists when helpful.',
  ].join(' ');
}

export function buildFollowUpUserPrompt({
  repo,
  question,
  retrievedChunks,
  citations,
  chatHistory,
  treeText,
  docsMarkdown,
}) {
  const repoName = repo?.fullName || `${repo?.owner}/${repo?.name}` || 'repository';
  const context = formatContextForPrompt(
    (retrievedChunks ?? []).map((chunk) => ({
      path: chunk.path,
      startLine: chunk.startLine,
      endLine: chunk.endLine,
      language: chunk.language,
      text: chunk.text ?? '',
    })),
  );

  const history = (chatHistory ?? [])
    .slice(-4)
    .map((m) => `**${m.role}:** ${m.content?.slice(0, 800) ?? ''}`)
    .join('\n\n');

  return [
    `Repository: **${repoName}**`,
    repo?.url ? `URL: ${repo.url}` : '',
    '',
    history ? `## Recent conversation (continuity only — do not answer from memory)\n${history}\n` : '',
    `## Current question\n${question}`,
    '',
    docsMarkdown
      ? `## Generated repository documentation (ground truth summary)\n${docsMarkdown}\n`
      : '',
    treeText
      ? `## Repository tree\n\`\`\`text\n${treeText.trim()}\n\`\`\`\n`
      : '',
    '## File evidence for this question (cite with [n] labels)',
    context || '(no file excerpts available)',
    '',
    '## Citation index',
    (citations ?? []).map((c) => `- ${c.label}: \`${c.path}\``).join('\n') || '(none)',
    '',
    'Answer using ONLY the documentation, tree, and file evidence above.',
    `If insufficient, reply with exactly: "${CHAT_INSUFFICIENT_EVIDENCE}"`,
  ]
    .filter(Boolean)
    .join('\n');
}
