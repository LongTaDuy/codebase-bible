import { useEffect, useState } from 'react';
import { useHealth } from '../hooks/useHealth.js';
import { useGenerateRepoDocs } from '../hooks/useGenerateRepoDocs.js';
import { useFollowUpChat } from '../hooks/useFollowUpChat.js';
import DocsOutput from '../components/DocsOutput.jsx';
import TreePreview from '../components/TreePreview.jsx';
import ChatPanel from '../components/ChatPanel.jsx';
import { DEMO_REPO_DOCS } from '../data/demoFixture.js';

const PROVIDER_LABELS = {
  ibm: 'IBM Bob',
  openai: 'OpenAI',
  demo: 'Demo',
};

export default function HomePage() {
  const { data: health } = useHealth();
  const {
    data: docs,
    loading: docsLoading,
    error: docsError,
    statusLabel,
    generate,
    loadDemo,
  } = useGenerateRepoDocs();
  const { messages, loading: chatLoading, error: chatError, sendMessage, reset: resetChat } =
    useFollowUpChat();

  const [repoUrl, setRepoUrl] = useState('');
  const [isDemo, setIsDemo] = useState(false);

  useEffect(() => {
    if (!docs && !docsLoading) resetChat();
  }, [docs, docsLoading, resetChat]);

  const providerLabel = (() => {
    const fromDocs = docs?.provider;
    const fromHealth = health?.llm?.active;
    const key = fromDocs || fromHealth || 'demo';
    return PROVIDER_LABELS[key] ?? key;
  })();

  const repoFullName =
    docs?.repo?.fullName ||
    (docs?.repo?.owner && docs?.repo?.name ? `${docs.repo.owner}/${docs.repo.name}` : null);

  const handleGenerate = async (e) => {
    e.preventDefault();
    const url = repoUrl.trim();
    if (!url || docsLoading) return;

    setIsDemo(false);
    resetChat();

    try {
      await generate(url);
    } catch {
      /* error in hook */
    }
  };

  const handleLoadDemo = async () => {
    setIsDemo(true);
    setRepoUrl(DEMO_REPO_DOCS.repo.url);
    resetChat();
    try {
      await loadDemo(DEMO_REPO_DOCS);
    } catch {
      /* loadDemo sets state internally */
    }
  };

  const handleChat = (question) => {
    if (!docs) return;

    const repoContext = {
      repo: {
        ...docs.repo,
        fullName: repoFullName,
      },
      treeText: docs.treeText,
      docsMarkdown: docs.docsMarkdown,
      importantFiles: docs.importantFiles ?? [],
    };

    return sendMessage({
      repoUrl: docs.repo?.url || repoUrl,
      repoContext,
      question,
      isDemo,
    });
  };

  const hasDocs = Boolean(docs?.docsMarkdown);

  return (
    <div className="mvp-app">
      <header className="mvp-hero">
        <h1 className="mvp-hero__title">Repo Bible</h1>
        <p className="mvp-hero__subtitle">
          Paste a GitHub repo and generate a clear documentation file explaining the project file
          by file.
        </p>
      </header>

      <main className="mvp-main">
        <section className="card input-card">
          <form className="input-card__form" onSubmit={handleGenerate}>
            <label className="input-card__label" htmlFor="repo-url">
              GitHub Repository URL
            </label>
            <input
              id="repo-url"
              type="url"
              className="input input--lg"
              placeholder="https://github.com/owner/repository"
              value={repoUrl}
              onChange={(e) => setRepoUrl(e.target.value)}
              disabled={docsLoading}
              required
            />
            <div className="input-card__actions">
              <button type="submit" className="btn btn--primary btn--lg" disabled={docsLoading || !repoUrl.trim()}>
                {docsLoading ? 'Generating…' : 'Generate Repo Docs'}
              </button>
              <button
                type="button"
                className="btn btn--secondary"
                onClick={handleLoadDemo}
                disabled={docsLoading}
              >
                Load Demo Repo
              </button>
            </div>
          </form>

          {(docsLoading || statusLabel) && (
            <p className={`status-line ${docsLoading ? 'status-line--active' : 'status-line--done'}`} role="status">
              {docsLoading && <span className="spinner spinner--inline" aria-hidden />}
              {statusLabel}
            </p>
          )}

          {docsError && (
            <div className="alert alert--error" role="alert">
              {docsError.message}
            </div>
          )}
        </section>

        {hasDocs && (
          <section className="results-grid">
            <div className="results-grid__left">
              <TreePreview
                treeText={docs.treeText}
                repoFullName={repoFullName}
                repoUrl={docs.repo?.url}
              />
              <ChatPanel
                disabled={!hasDocs}
                messages={messages}
                loading={chatLoading}
                error={chatError}
                onSend={handleChat}
              />
            </div>
            <div className="results-grid__right">
              <DocsOutput docs={docs} repoLabel={repoFullName} />
            </div>
          </section>
        )}
      </main>

      <footer className="mvp-footer">
        <span>IBM Bob Hackathon · Repo Bible</span>
        <span className="mvp-footer__provider">Provider: {providerLabel}</span>
      </footer>
    </div>
  );
}
