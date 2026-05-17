import ReactMarkdown from 'react-markdown';

/** Split long unbroken lines so the preview wraps cleanly. */
function prepareMarkdown(content) {
  return String(content ?? '')
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => {
      if (line.startsWith('```') || line.length <= 140) return line;
      if (/^#{1,6}\s/.test(line) || /^(\s*[-*+]|\d+\.)\s/.test(line)) return line;
      if (line.length <= 140) return line;
      const chunks = [];
      let rest = line;
      while (rest.length > 140) {
        const cut = rest.lastIndexOf(' ', 140);
        const at = cut > 60 ? cut : 140;
        chunks.push(rest.slice(0, at).trim());
        rest = rest.slice(at).trimStart();
      }
      if (rest) chunks.push(rest);
      return chunks.join('\n');
    })
    .join('\n');
}

export default function MarkdownView({ content }) {
  if (!content) return null;

  return (
    <article className="markdown-view">
      <ReactMarkdown>{prepareMarkdown(content)}</ReactMarkdown>
    </article>
  );
}
