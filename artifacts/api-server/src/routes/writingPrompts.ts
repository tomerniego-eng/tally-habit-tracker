import { Router, type IRouter } from 'express';
import { openai } from '@workspace/integrations-openai-ai-server';
import { GenerateWritingPromptsBody, GenerateWritingPromptsResponse } from '@workspace/api-zod';
import { cleanPrompts, promptContext, PromptBudget, WRITING_PROMPT_SYSTEM } from '../lib/writingPrompts';

const router: IRouter = Router();
const budget = new PromptBudget();
const cache = new Map<string, { at: number; prompts: string[] }>();
const pending = new Map<string, Promise<string[]>>();

router.post('/openai/writing-prompts', async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  let context;
  try {
    context = promptContext(req.body);
    GenerateWritingPromptsBody.parse(context);
  } catch {
    res.status(400).json({ error: 'Send only a habit name and kind, or a generic journal topic.' }); return;
  }
  const key = JSON.stringify(context);
  const cached = cache.get(key);
  if (cached && Date.now() - cached.at < 86_400_000) { res.json({ source: 'ai', prompts: cached.prompts }); return; }
  if (!pending.has(key)) {
    if (pending.size >= 2 || !budget.allow(req.ip ?? 'device')) {
      res.status(429).json({ error: 'Prompt generation is temporarily limited. You can keep writing and try again later.' }); return;
    }
    const request = (async () => {
      const result = await openai.chat.completions.create({
        model: 'gpt-5.4-mini',
        reasoning_effort: 'low',
        max_completion_tokens: 1600,
        response_format: { type: 'json_object' },
        messages: [{ role: 'system', content: WRITING_PROMPT_SYSTEM }, { role: 'user', content: key }],
      });
      const raw = JSON.parse(result.choices[0]?.message.content ?? '{}');
      const prompts = cleanPrompts(raw.prompts);
      GenerateWritingPromptsResponse.parse({ source: 'ai', prompts });
      if (cache.size >= 64) cache.delete(cache.keys().next().value!);
      cache.set(key, { at: Date.now(), prompts });
      return prompts;
    })();
    pending.set(key, request);
    // Clean shared in-flight requests on both outcomes without an unhandled rejection.
    void request.then(() => pending.delete(key), () => pending.delete(key));
  }
  try { res.json({ source: 'ai', prompts: await pending.get(key) }); }
  catch { res.status(502).json({ error: 'AI prompts are unavailable right now. Your writing still works; try again later.' }); }
});

export default router;
