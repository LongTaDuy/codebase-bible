import { useCallback, useState } from 'react';
import { sendChatMessage } from '../services/api.js';
import { buildDemoChatAnswer } from '../data/demoFixture.js';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export function useFollowUpChat() {
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const reset = useCallback(() => {
    setMessages([]);
    setError(null);
  }, []);

  const sendMessage = useCallback(
    async ({ repoUrl, repoContext, question, isDemo = false }) => {
      const trimmed = question.trim();
      if (!trimmed) return;

      const userMsg = { id: `u-${Date.now()}`, role: 'user', content: trimmed };
      const history = messages.map((m) => ({ role: m.role, content: m.content }));

      setMessages((prev) => [...prev, userMsg]);
      setLoading(true);
      setError(null);

      try {
        if (isDemo) {
          await sleep(350);
          const result = buildDemoChatAnswer(trimmed);
          setMessages((prev) => [
            ...prev,
            {
              id: `a-${Date.now()}`,
              role: 'assistant',
              content: result.answer,
              citations: result.citations ?? [],
            },
          ]);
          return result;
        }

        const result = await sendChatMessage({
          repoUrl,
          question: trimmed,
          repoContext,
          chatHistory: history,
        });

        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            content: result.answer,
            citations: result.citations ?? [],
          },
        ]);
        return result;
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Chat failed';
        setError({ message, code: err?.code });
        throw err;
      } finally {
        setLoading(false);
      }
    },
    [messages],
  );

  return {
    messages,
    loading,
    error,
    sendMessage,
    reset,
  };
}
