import { useCallback, useEffect, useRef, useState } from 'react';
import { generateRepoDocs } from '../services/api.js';

export const STATUS_PHASES = ['fetching', 'reading', 'generating'];

export const STATUS_LABELS = {
  idle: '',
  fetching: 'Fetching repository...',
  reading: 'Reading files...',
  generating: 'Generating documentation...',
  done: 'Done.',
};

export function useGenerateRepoDocs() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [phase, setPhase] = useState('idle');
  const [error, setError] = useState(null);
  const timerRef = useRef(null);

  useEffect(() => {
    if (!loading) {
      if (timerRef.current) clearInterval(timerRef.current);
      return undefined;
    }

    let step = 0;
    setPhase(STATUS_PHASES[0]);
    timerRef.current = setInterval(() => {
      step = Math.min(step + 1, STATUS_PHASES.length - 1);
      setPhase(STATUS_PHASES[step]);
    }, 1100);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [loading]);

  const generate = useCallback(async (repoUrl) => {
    setLoading(true);
    setError(null);
    setData(null);
    setPhase('fetching');

    try {
      const result = await generateRepoDocs(repoUrl);
      setPhase('done');
      setData(result);
      return result;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Documentation generation failed';
      setError({ message, code: err.code });
      setPhase('idle');
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const setDemoResult = useCallback((demoData) => {
    setData(demoData);
    setError(null);
    setPhase('done');
    setLoading(false);
  }, []);

  /** Simulate progress UI then apply offline demo payload. */
  const loadDemo = useCallback(async (demoData, delayMs = 450) => {
    setLoading(true);
    setError(null);
    setData(null);
    setPhase(STATUS_PHASES[0]);

    for (let i = 0; i < STATUS_PHASES.length; i += 1) {
      setPhase(STATUS_PHASES[i]);
      await new Promise((r) => setTimeout(r, delayMs));
    }

    setDemoResult(demoData);
  }, [setDemoResult]);

  const reset = useCallback(() => {
    setData(null);
    setError(null);
    setPhase('idle');
    setLoading(false);
  }, []);

  const statusLabel =
    phase === 'done' ? STATUS_LABELS.done : STATUS_LABELS[phase] ?? '';

  return {
    data,
    loading,
    phase,
    error,
    statusLabel,
    generate,
    setDemoResult,
    loadDemo,
    reset,
  };
}
