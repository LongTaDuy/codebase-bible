import { CHAT_INSUFFICIENT_EVIDENCE } from './prompts.js';

function cite(nums) {
  if (!nums.length) return '';
  return nums.map((n) => `[${n}]`).join(', ');
}

function excerpt(text, max = 200) {
  if (!text) return '';
  return text.replace(/\s+/g, ' ').trim().slice(0, max);
}

function rankChunksForQuestion(chunks, question) {
  const q = question.toLowerCase();

  return (chunks ?? [])
    .map((chunk, i) => {
      let boost = 0;
      const path = (chunk.path ?? '').toLowerCase();
      const base = path.split('/').pop() ?? '';

      if (/what does|project do|purpose|overview/.test(q)) {
        if (path.includes('readme')) boost += 4;
      }
      if (/start|read|onboard|begin|first/.test(q)) {
        if (path.includes('readme')) boost += 3;
        if (/^(index|main|app)\.(js|ts|tsx|jsx|py)$/.test(base)) boost += 2;
      }
      if (/rout|api|endpoint|controller|handler/.test(q)) {
        if (/routes?|api|controllers?|handlers?/.test(path)) boost += 3;
      }
      if (/app\.jsx|app\.tsx/.test(q) && /app\.(jsx|tsx)/i.test(path)) boost += 4;
      if (/front|backend|client|server|talk|communicat/.test(q)) {
        if (/client|frontend|src\/app|pages?/.test(path)) boost += 2;
        if (/server|api|routes?|backend/.test(path)) boost += 2;
      }
      if (/test|spec/.test(q) && /test|spec|__tests__/.test(path)) boost += 3;
      if (/run|setup|install|local|dev/.test(q) && /readme|package\.json/i.test(path)) boost += 3;
      if (/database|db|config/.test(q) && /db|database|config|\.env/i.test(path)) boost += 3;
      if (/new page|add page|new feature/.test(q)) {
        if (/routes?|pages?|app\.(jsx|tsx)/i.test(path)) boost += 2;
      }
      if (chunk.symbols?.length) boost += 0.5;

      return { chunk, citationIndex: i + 1, score: (chunk.adjustedScore ?? 0) + boost };
    })
    .sort((a, b) => b.score - a.score);
}

function overviewFromDocs(docsMarkdown) {
  if (!docsMarkdown) return null;
  const match = docsMarkdown.match(/##\s+Overview\s*([\s\S]*?)(?=\n##\s+|$)/i);
  return match?.[1]?.trim().slice(0, 500) ?? null;
}

/**
 * Grounded chat answer for demo mode — uses docs + file evidence only.
 */
export function buildGroundedChatAnswer({
  repo,
  question,
  retrievedChunks,
  citations,
  docsMarkdown,
}) {
  const name = repo?.fullName || `${repo?.owner}/${repo?.name}` || 'this repository';
  const q = question.trim();
  const overview = overviewFromDocs(docsMarkdown);

  if (!retrievedChunks?.length && !overview) {
    return CHAT_INSUFFICIENT_EVIDENCE;
  }

  const ranked = rankChunksForQuestion(retrievedChunks, q);
  const top = ranked.slice(0, 5);
  const citeNums = top.map((t) => t.citationIndex);

  const lines = [];

  if (/what does|project do|purpose|overview/i.test(q) && overview) {
    lines.push('### What this project does', overview, '');
    if (top.length) {
      lines.push('Supporting files:', top.map((t) => `- \`${t.chunk.path}\` ${cite([t.citationIndex])}`).join('\n'), '');
    }
  } else if (/start|read|onboard|begin|first/i.test(q)) {
    lines.push(
      '### Where to start',
      top
        .map(
          (t) =>
            `- \`${t.chunk.path}\` ${cite([t.citationIndex])}${t.chunk.symbols?.length ? ` (${t.chunk.symbols.join(', ')})` : ''}`,
        )
        .join('\n') || CHAT_INSUFFICIENT_EVIDENCE,
      '',
    );
  } else if (/rout|api|endpoint/i.test(q)) {
    const routeHits = top.filter((t) => /routes?|api|controllers?/i.test(t.chunk.path));
    lines.push(
      '### Routing / API',
      routeHits.length
        ? routeHits.map((t) => `- \`${t.chunk.path}\` ${cite([t.citationIndex])} — ${excerpt(t.chunk.text)}`).join('\n')
        : top.map((t) => `- \`${t.chunk.path}\` ${cite([t.citationIndex])}`).join('\n'),
      '',
    );
  } else if (/app\.jsx|app\.tsx/i.test(q)) {
    const app = top.find((t) => /app\.(jsx|tsx)/i.test(t.chunk.path));
    lines.push(
      '### App entry',
      app
        ? `- \`${app.chunk.path}\` ${cite([app.citationIndex])}: ${excerpt(app.chunk.text, 240)}`
        : CHAT_INSUFFICIENT_EVIDENCE,
      '',
    );
  } else if (/run|setup|install|local|dev/i.test(q)) {
    const setup = top.filter((t) => /readme|package\.json/i.test(t.chunk.path));
    lines.push(
      '### Running locally',
      setup.length
        ? setup.map((t) => `- \`${t.chunk.path}\` ${cite([t.citationIndex])}: ${excerpt(t.chunk.text, 180)}`).join('\n')
        : overview
          ? overview
          : CHAT_INSUFFICIENT_EVIDENCE,
      '',
    );
  } else if (/test/i.test(q)) {
    lines.push(
      '### Testing',
      top
        .filter((t) => /test|spec|__tests__/i.test(t.chunk.path))
        .map((t) => `- \`${t.chunk.path}\` ${cite([t.citationIndex])}`)
        .join('\n') || CHAT_INSUFFICIENT_EVIDENCE,
      '',
    );
  } else if (/database|db|config/i.test(q)) {
    lines.push(
      '### Database / configuration',
      top
        .filter((t) => /db|database|config|\.env/i.test(t.chunk.path))
        .map((t) => `- \`${t.chunk.path}\` ${cite([t.citationIndex])}`)
        .join('\n') || CHAT_INSUFFICIENT_EVIDENCE,
      '',
    );
  } else if (/new page|add page|new feature/i.test(q)) {
    lines.push(
      '### Likely files to change',
      top.map((t) => `- \`${t.chunk.path}\` ${cite([t.citationIndex])}`).join('\n'),
      '',
    );
  } else if (top.length) {
    lines.push(
      '### Answer',
      top.map((t) => `- \`${t.chunk.path}\` ${cite([t.citationIndex])}: ${excerpt(t.chunk.text, 160)}`).join('\n'),
      '',
    );
  } else {
    return CHAT_INSUFFICIENT_EVIDENCE;
  }

  if (lines.join('').includes(CHAT_INSUFFICIENT_EVIDENCE) && lines.length <= 3) {
    return CHAT_INSUFFICIENT_EVIDENCE;
  }

  lines.push(
    `> Demo mode for **${name}** — configure IBM Bob or OpenAI for natural-language answers. Citations ${cite(citeNums)} refer to file evidence.`,
  );

  return lines.join('\n');
}
