/**
 * Clean and normalize Markdown for readable repo documentation.
 */

const MAX_LINE_LENGTH = 120;
const MAX_CONSECUTIVE_BLANK = 2;
const SEPARATOR_RE = /^(\s*[-*_]\s*){3,}\s*$/;
const TREE_LINE_RE = /^(\s*)([├└│──]+)\s*.+/;
const HEADING_RE = /^(#{1,6})\s+(.+)$/;

/**
 * Strip noisy README / HTML before sending content to the LLM.
 */
export function sanitizeReadmeContent(raw) {
  let text = String(raw ?? '');

  text = stripHtmlBlocks(text);
  text = stripMarkdownImages(text);
  text = stripBadgeLines(text);
  text = stripSvgBlocks(text);
  text = stripHtmlComments(text);
  text = normalizeUnicode(text);
  text = collapseBlankLines(text, 2);
  return text.trim();
}

/**
 * Polish generated documentation Markdown.
 */
export function sanitizeMarkdown(raw, options = {}) {
  const { stripInlineCitations = false } = options;
  let text = String(raw ?? '');

  text = normalizeUnicode(text);
  text = stripHtmlBlocks(text);
  text = unwrapEscapedMarkdown(text);
  text = fenceOrphanTreeBlocks(text);
  text = dedupeRepositoryTreeSections(text);
  text = ensureFileHeadingSpacing(text);
  text = normalizeSeparators(text);
  text = normalizeHeadings(text);
  text = normalizeBulletLists(text);
  text = wrapLongParagraphs(text, MAX_LINE_LENGTH);
  text = collapseBlankLines(text, MAX_CONSECUTIVE_BLANK);

  if (stripInlineCitations) {
    text = text.replace(/\s*\[\d+\]/g, '');
  }

  return text.trim();
}

// --- README helpers ---

function stripHtmlBlocks(text) {
  return text
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<svg[\s\S]*?<\/svg>/gi, '')
    .replace(/<iframe[\s\S]*?<\/iframe>/gi, '')
    .replace(/<picture[\s\S]*?<\/picture>/gi, '')
    .replace(/<figure[\s\S]*?<\/figure>/gi, '')
    .replace(/<div[^>]*>[\s\S]*?<\/motion\.div>/gi, (m) => (m.length > 2000 ? '' : m))
    .replace(/<div[^>]*align=["']?center["']?[^>]*>[\s\S]*?<\/motion\.motion>/gi, '')
    .replace(/<div[^>]*>[\s\S]*?<\/motion\.div>/gi, '')
    .replace(/<div[^>]*>[\s\S]*?<\/div>/gi, (block) => {
      const inner = block.replace(/<\/?motion\.div[^>]*>/gi, '').replace(/<[^>]+>/g, ' ').trim();
      return inner.length > 0 && inner.length < 500 ? `\n${inner}\n` : '';
    })
    .replace(/<div[^>]*\/>/gi, '')
    .replace(/<div[^>]*>[\s\S]*?<\/div>/gi, (block) => {
      const inner = block.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      return inner.length > 0 && inner.length < 800 ? `\n${inner}\n` : '';
    })
    .replace(/<p[^>]*>[\s\S]*?<\/p>/gi, (block) => {
      const inner = block.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      return inner ? `${inner}\n` : '';
    })
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<a[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi, (_, href, label) => {
      const t = label.replace(/<[^>]+>/g, '').trim();
      return t ? `[${t}](${href})` : href;
    })
    .replace(/<h([1-6])[^>]*>([\s\S]*?)<\/h\1>/gi, (_, level, inner) => {
      const t = inner.replace(/<[^>]+>/g, '').trim();
      return t ? `${'#'.repeat(Number(level))} ${t}\n` : '';
    })
    .replace(/<[^>]+>/g, '');
}

function stripMarkdownImages(text) {
  return text
    .replace(/!\[[^\]]*\]\([^)]+\)/g, '')
    .replace(/!\[[^\]]*\]\[[^\]]*\]/g, '')
    .replace(/<img[^>]*>/gi, '');
}

function stripBadgeLines(text) {
  const lines = text.split('\n');
  const kept = lines.filter((line) => {
    const t = line.trim();
    if (!t) return true;
    if (/^!\[.*\]\(https?:\/\/.*(badge|shields|img\.shields|github\.com\/.*\/(actions|workflows))/i.test(t)) {
      return false;
    }
    if (/^\[!\[.*\]\(.*\)\]\(.*\)/.test(t)) return false;
    if (/^<img\s/i.test(t)) return false;
    if (/^(\[!\[|\!\[).*(badge|shields|travis|codecov|npm|version|license)/i.test(t)) return false;
    return true;
  });
  return kept.join('\n');
}

function stripSvgBlocks(text) {
  return text.replace(/```svg[\s\S]*?```/gi, '').replace(/<svg[\s\S]*?<\/svg>/gi, '');
}

function stripHtmlComments(text) {
  return text.replace(/<!--[\s\S]*?-->/g, '');
}

// --- Markdown polish ---

function normalizeUnicode(text) {
  return text
    .replace(/\uFEFF/g, '')
    .replace(/\u00A0/g, ' ')
    .replace(/[\u200B-\u200D\u2060]/g, '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n');
}

function unwrapEscapedMarkdown(text) {
  return text
    .replace(/\\([#*_`\[\]()!-])/g, '$1')
    .replace(/\\\./g, '.');
}

function normalizeSeparators(text) {
  const lines = text.split('\n');
  const out = [];
  let lastWasSep = false;

  for (const line of lines) {
    const isSep = SEPARATOR_RE.test(line.trim()) || /^---+$/.test(line.trim());
    if (isSep) {
      if (!lastWasSep) out.push('---');
      lastWasSep = true;
    } else {
      out.push(line);
      lastWasSep = false;
    }
  }

  return out.join('\n');
}

function normalizeHeadings(text) {
  const lines = text.split('\n');
  const out = [];

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const m = line.match(HEADING_RE);
    if (m) {
      const prev = out[out.length - 1];
      if (prev !== undefined && prev.trim() !== '') out.push('');
      const level = m[1].length;
      const title = m[2].trim().replace(/\s+#+\s*$/, '');
      out.push(`${'#'.repeat(level)} ${title}`);
      const next = lines[i + 1];
      if (next !== undefined && next.trim() !== '') out.push('');
    } else {
      out.push(line);
    }
  }

  return out.join('\n');
}

function normalizeBulletLists(text) {
  return text
    .split('\n')
    .map((line) => {
      const m = line.match(/^(\s*)[-*+]\s{2,}/);
      if (m) return `${m[1]}- ${line.slice(m[0].length).trimStart()}`;
      return line;
    })
    .join('\n');
}

function wrapLongParagraphs(text, maxLen) {
  const lines = text.split('\n');
  const out = [];
  let inFence = false;

  for (const line of lines) {
    if (/^```/.test(line.trim())) {
      inFence = !inFence;
      out.push(line);
      continue;
    }

    if (inFence || HEADING_RE.test(line) || /^\s*[-*+\d.]/.test(line) || !line.trim()) {
      out.push(line);
      continue;
    }

    if (line.length <= maxLen) {
      out.push(line);
      continue;
    }

    out.push(...splitParagraph(line, maxLen));
  }

  return out.join('\n');
}

function splitParagraph(line, maxLen) {
  const parts = [];
  let rest = line.trim();

  while (rest.length > maxLen) {
    let cut = rest.lastIndexOf('. ', maxLen);
    if (cut < maxLen * 0.4) cut = rest.lastIndexOf(' ', maxLen);
    if (cut < maxLen * 0.3) cut = maxLen;

    parts.push(rest.slice(0, cut + (rest[cut] === '.' ? 2 : 1)).trim());
    rest = rest.slice(cut).trimStart();
  }

  if (rest) parts.push(rest);
  return parts;
}

function fenceOrphanTreeBlocks(text) {
  const lines = text.split('\n');
  const out = [];
  let i = 0;
  let inFence = false;

  while (i < lines.length) {
    const line = lines[i];

    if (/^```/.test(line.trim())) {
      inFence = !inFence;
      out.push(line);
      i += 1;
      continue;
    }

    if (!inFence && TREE_LINE_RE.test(line)) {
      const block = [line];
      i += 1;
      while (i < lines.length && (TREE_LINE_RE.test(lines[i]) || /^\s*\/$/.test(lines[i]) || /^\s*\S+\/$/.test(lines[i]))) {
        block.push(lines[i]);
        i += 1;
      }
      out.push('```text');
      out.push(...block);
      out.push('```');
      out.push('');
      continue;
    }

    out.push(line);
    i += 1;
  }

  return out.join('\n');
}

/** Drop duplicate ```text tree blocks after the first. */
function dedupeRepositoryTreeSections(text) {
  const lines = text.split('\n');
  const out = [];
  let inFence = false;
  let textTreeBlocks = 0;
  let skipFence = false;

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const open = line.match(/^```(\w*)/);

    if (open && !inFence) {
      const lang = open[1] || '';
      const next = lines[i + 1] ?? '';
      const isTree = lang === 'text' || TREE_LINE_RE.test(next);
      if (isTree) {
        textTreeBlocks += 1;
        if (textTreeBlocks > 1) {
          skipFence = true;
          inFence = true;
          continue;
        }
      }
      inFence = true;
      out.push(line);
      continue;
    }

    if (line.match(/^```/) && inFence) {
      inFence = false;
      if (skipFence) {
        skipFence = false;
        continue;
      }
      out.push(line);
      continue;
    }

    if (skipFence) continue;

    if (!inFence && TREE_LINE_RE.test(line) && textTreeBlocks >= 1) {
      continue;
    }

    out.push(line);
  }

  return out.join('\n');
}

/** Blank lines around ### file headings for visual separation. */
function ensureFileHeadingSpacing(text) {
  const lines = text.split('\n');
  const out = [];

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (/^###\s+`/.test(line)) {
      const prev = out[out.length - 1];
      if (prev !== undefined && prev.trim() !== '') out.push('');
      out.push(line);
      const next = lines[i + 1];
      if (next !== undefined && next.trim() !== '') out.push('');
    } else {
      out.push(line);
    }
  }

  return collapseBlankLines(out.join('\n'), MAX_CONSECUTIVE_BLANK);
}

export function collapseBlankLines(text, max = MAX_CONSECUTIVE_BLANK) {
  const lines = text.split('\n');
  const out = [];
  let blanks = 0;

  for (const line of lines) {
    if (line.trim() === '') {
      blanks += 1;
      if (blanks <= max) out.push('');
    } else {
      blanks = 0;
      out.push(line);
    }
  }

  return out.join('\n');
}
