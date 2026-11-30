import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { useGenerateWritingPrompts } from '@workspace/api-client-react';
import { readPromptBatch, WritingContext, writingRequest } from '@/lib/writingPrompts';

const batches = new Map<string, { at: number; promise: Promise<string[]> }>();
export function useWritingPrompts(context: WritingContext, enabled: boolean) {
  const request = writingRequest(context);
  const key = request ? JSON.stringify(request) : '';
  const mutation = useGenerateWritingPrompts({ mutation: { retry: false } });
  const generate = useRef(mutation.mutateAsync);
  generate.current = mutation.mutateAsync;
  const [active, setActive] = useState(AppState.currentState !== 'background');
  const [retry, setRetry] = useState(0);
  const [result, setResult] = useState<{ key: string; prompts: string[]; status: 'idle' | 'loading' | 'ready' | 'error' }>({ key: '', prompts: [], status: 'idle' });
  useEffect(() => {
    const sub = AppState.addEventListener('change', state => setActive(state === 'active'));
    return () => sub.remove();
  }, []);
  useEffect(() => {
    if (!enabled || !active || !key) return;
    let live = true;
    setResult({ key, prompts: [], status: 'loading' });
    let batch = batches.get(key);
    if (!batch || Date.now() - batch.at > 86_400_000) {
      const promise = generate.current({ data: JSON.parse(key) }).then(readPromptBatch);
      batch = { at: Date.now(), promise };
      if (batches.size >= 32) batches.delete(batches.keys().next().value!);
      batches.set(key, batch);
      void promise.catch(() => { if (batches.get(key)?.promise === promise) batches.delete(key); });
    }
    void batch.promise.then(
      prompts => { if (live) setResult({ key, prompts, status: 'ready' }); },
      () => { if (live) setResult({ key, prompts: [], status: 'error' }); },
    );
    return () => { live = false; };
  }, [key, enabled, active, retry]);
  return {
    prompts: result.key === key ? result.prompts : [],
    status: !key || !enabled ? 'idle' as const : result.key === key ? result.status : 'loading' as const,
    active,
    retry: () => setRetry(v => v + 1),
  };
}
