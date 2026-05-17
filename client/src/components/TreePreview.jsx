export default function TreePreview({ treeText, repoFullName, repoUrl }) {
  if (!treeText) return null;

  return (
    <section className="panel tree-preview">
      <h2 className="panel__title">Repository tree</h2>
      {repoFullName && (
        <p className="panel__subtitle">
          {repoUrl ? (
            <a href={repoUrl} target="_blank" rel="noreferrer">
              {repoFullName}
            </a>
          ) : (
            repoFullName
          )}
        </p>
      )}
      <pre className="tree-preview__code">{treeText}</pre>
    </section>
  );
}
