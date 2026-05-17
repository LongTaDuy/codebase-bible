import { useState } from 'react';
import MarkdownView from './MarkdownView.jsx';

const SUGGESTIONS = [
  'What does this project do?',
  'Which file should I read first?',
  'How does routing work?',
  'How do I run this locally?',
];

export default function ChatPanel({ disabled, messages, loading, error, onSend }) {
  const [input, setInput] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!input.trim() || loading || disabled) return;
    onSend(input.trim());
    setInput('');
  };

  return (
    <section className="panel chat-panel">
      <h2 className="panel__title">Ask about this repo</h2>

      {disabled && (
        <p className="panel__hint">Generate documentation first, then ask questions here.</p>
      )}

      <div className="chat-suggestions">
        {SUGGESTIONS.map((q) => (
          <button
            key={q}
            type="button"
            className="chip"
            disabled={loading || disabled}
            onClick={() => onSend(q)}
          >
            {q}
          </button>
        ))}
      </div>

      <div className="chat-messages" role="log" aria-live="polite">
        {messages.length === 0 && !disabled && (
          <p className="chat-messages__empty">
            Questions are answered using your generated docs and repository files.
          </p>
        )}

        {messages.map((msg) => (
          <article key={msg.id} className={`chat-message chat-message--${msg.role}`}>
            <div className="chat-message__role">{msg.role === 'user' ? 'You' : 'Repo Bible'}</div>
            <div className="chat-message__body">
              {msg.role === 'assistant' ? (
                <MarkdownView content={msg.content} />
              ) : (
                <p>{msg.content}</p>
              )}
            </div>
            {msg.role === 'assistant' && msg.citations?.length > 0 && (
              <ul className="chat-citations">
                {msg.citations.slice(0, 8).map((c) => (
                  <li key={c.id ?? c.label}>
                    <code>{c.label}</code>
                  </li>
                ))}
              </ul>
            )}
          </article>
        ))}

        {loading && (
          <div className="chat-message chat-message--assistant chat-message--loading">
            <span className="spinner" aria-hidden />
            <span>Thinking…</span>
          </div>
        )}
      </div>

      {error && (
        <div className="alert alert--error" role="alert">
          {error.message}
        </div>
      )}

      <form className="chat-form" onSubmit={handleSubmit}>
        <input
          type="text"
          className="input"
          placeholder="Ask a question…"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={loading || disabled}
        />
        <button type="submit" className="btn btn--primary" disabled={loading || disabled || !input.trim()}>
          Ask
        </button>
      </form>
    </section>
  );
}
