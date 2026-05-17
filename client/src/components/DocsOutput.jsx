import { useState } from 'react';
import MarkdownView from './MarkdownView.jsx';
import { downloadMarkdownFile } from '../utils/markdownDownload.js';

export default function DocsOutput({ docs, repoLabel }) {
  const [copied, setCopied] = useState(false);

  if (!docs?.docsMarkdown) return null;

  const filename = docs.downloadFilename || `${repoLabel || 'repo'}-repo-docs.md`;

  const handleCopy = async () => {
    await navigator.clipboard.writeText(docs.docsMarkdown);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = () => {
    downloadMarkdownFile(filename, docs.docsMarkdown);
  };

  return (
    <section className="panel docs-output">
      <header className="docs-output__header">
        <h2 className="panel__title">Documentation</h2>
        <div className="docs-output__actions">
          <button type="button" className="btn btn--secondary btn--sm" onClick={handleCopy}>
            {copied ? 'Copied' : 'Copy Markdown'}
          </button>
          <button type="button" className="btn btn--primary btn--sm" onClick={handleDownload}>
            Download Markdown
          </button>
        </div>
      </header>

      <div className="docs-output__scroll markdown-view">
        <MarkdownView content={docs.docsMarkdown} />
      </div>

      {docs.citations?.length > 0 && (
        <details className="docs-output__citations">
          <summary>Citations ({docs.citations.length})</summary>
          <ul>
            {docs.citations.map((c) => (
              <li key={c.id ?? c.label}>
                <code>{c.label}</code>
                {c.path ? ` — ${c.path}` : ''}
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
