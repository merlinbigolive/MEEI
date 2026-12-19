import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const FAST_TRANSLATE_MODEL = 'gemini-3.5-flash-lite';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const serverTranslateCache = new Map<string, string>();
const serverInflightTranslations = new Map<string, Promise<string>>();
const MAX_SERVER_CACHE_SIZE = 600;

function setServerCache(key: string, value: string) {
  if (serverTranslateCache.size >= MAX_SERVER_CACHE_SIZE) {
    const oldestKey = serverTranslateCache.keys().next().value;
    if (oldestKey) serverTranslateCache.delete(oldestKey);
  }
  serverTranslateCache.set(key, value);
}

async function translateSingleWithGemini(
  rawText: string,
  targetLangCode: string,
  targetLangName: string
): Promise<string> {
  const cacheKey = `${targetLangCode}::${rawText}`;
  const cached = serverTranslateCache.get(cacheKey);
  if (cached) return cached;

  const inflight = serverInflightTranslations.get(cacheKey);
  if (inflight) return inflight;

  const job = (async () => {
    const targetDesc =
      targetLangCode === 'hinglish'
        ? 'natural conversational Hinglish (Hindi written in Roman/Latin script)'
        : `${targetLangName} (${targetLangCode})`;

    const interaction = await ai.interactions.create({
      model: FAST_TRANSLATE_MODEL,
      input: `Target: ${targetDesc}\nText: ${rawText}`,
      system_instruction:
        'Translate the chat message into the target language. Keep tone and emojis. Output only the translation.',
      generation_config: {
        thinking_level: 'minimal',
      },
      store: false,
    });

    const translatedText = (interaction.output_text || '').trim();
    if (!translatedText) {
      throw new Error('EMPTY_TRANSLATION');
    }
    setServerCache(cacheKey, translatedText);
    return translatedText;
  })();

  serverInflightTranslations.set(cacheKey, job);
  try {
    return await job;
  } finally {
    serverInflightTranslations.delete(cacheKey);
  }
}

function mapGeminiError(error: unknown): { status: number; message: string } {
  const msg = error instanceof Error ? error.message : String(error);
  if (msg === 'EMPTY_TRANSLATION') {
    return { status: 502, message: 'Empty translation returned from Gemini.' };
  }
  if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED')) {
    return {
      status: 403,
      message: 'Gemini API key permission issue. Check Settings > Secrets.',
    };
  }
  if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
    return {
      status: 429,
      message: 'Translation quota temporarily reached. Please try again shortly.',
    };
  }
  return { status: 500, message: 'Unable to translate message right now.' };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.post('/api/translate', async (req, res) => {
    const rawText = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    const targetLangName =
      typeof req.body?.targetLangName === 'string' && req.body.targetLangName.trim()
        ? req.body.targetLangName.trim().slice(0, 60)
        : 'English';
    const targetLangCode =
      typeof req.body?.targetLang === 'string' && req.body.targetLang.trim()
        ? req.body.targetLang.trim().slice(0, 20)
        : 'en';

    if (!rawText) {
      return res.status(400).json({ error: 'Text is required for translation.' });
    }
    if (rawText.length > 2000) {
      return res.status(400).json({ error: 'Message is too long to translate.' });
    }
    if (!process.env.GEMINI_API_KEY) {
      return res.status(503).json({
        error: 'Translation API key is not configured in Settings > Secrets.',
      });
    }

    try {
      const translatedText = await translateSingleWithGemini(
        rawText,
        targetLangCode,
        targetLangName
      );
      return res.json({ translatedText });
    } catch (error: unknown) {
      const mapped = mapGeminiError(error);
      return res.status(mapped.status).json({ error: mapped.message });
    }
  });

  app.post('/api/translate/batch', async (req, res) => {
    const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];
    const targetLangName =
      typeof req.body?.targetLangName === 'string' && req.body.targetLangName.trim()
        ? req.body.targetLangName.trim().slice(0, 60)
        : 'English';
    const targetLangCode =
      typeof req.body?.targetLang === 'string' && req.body.targetLang.trim()
        ? req.body.targetLang.trim().slice(0, 20)
        : 'en';

    if (!process.env.GEMINI_API_KEY) {
      return res.status(503).json({
        error: 'Translation API key is not configured in Settings > Secrets.',
      });
    }

    const items = rawItems
      .slice(0, 20)
      .map((entry: unknown) => {
        const obj = entry as { id?: unknown; text?: unknown };
        return {
          id: typeof obj?.id === 'string' ? obj.id.slice(0, 80) : '',
          text: typeof obj?.text === 'string' ? obj.text.trim().slice(0, 1000) : '',
        };
      })
      .filter((entry: { id: string; text: string }) => entry.id && entry.text);

    if (items.length === 0) {
      return res.json({ translations: {} });
    }

    const translations: Record<string, string> = {};
    const uncached: Array<{ id: string; text: string }> = [];

    for (const item of items) {
      const cacheKey = `${targetLangCode}::${item.text}`;
      const cached = serverTranslateCache.get(cacheKey);
      if (cached) {
        translations[item.id] = cached;
      } else {
        uncached.push(item);
      }
    }

    if (uncached.length === 0) {
      return res.json({ translations });
    }

    try {
      const targetDesc =
        targetLangCode === 'hinglish'
          ? 'natural conversational Hinglish (Hindi written in Roman/Latin script)'
          : `${targetLangName} (${targetLangCode})`;

      const interaction = await ai.interactions.create({
        model: FAST_TRANSLATE_MODEL,
        input: JSON.stringify({ target: targetDesc, messages: uncached }),
        system_instruction:
          'Translate each chat message text into the target language, preserving tone and emojis. Return JSON with matching ids.',
        generation_config: {
          thinking_level: 'minimal',
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              items: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    id: { type: 'string' },
                    translatedText: { type: 'string' },
                  },
                  required: ['id', 'translatedText'],
                },
              },
            },
            required: ['items'],
          },
        },
        store: false,
      });

      const rawJson = (interaction.output_text || '').trim();
      const parsed = JSON.parse(rawJson || '{}') as {
        items?: Array<{ id?: string; translatedText?: string }>;
      };
      const textById = new Map(uncached.map((u) => [u.id, u.text]));
      for (const row of parsed.items || []) {
        const id = typeof row.id === 'string' ? row.id : '';
        const translated =
          typeof row.translatedText === 'string' ? row.translatedText.trim() : '';
        const originalText = textById.get(id);
        if (id && translated && originalText) {
          translations[id] = translated;
          setServerCache(`${targetLangCode}::${originalText}`, translated);
        }
      }

      return res.json({ translations });
    } catch (error: unknown) {
      const mapped = mapGeminiError(error);
      return res.status(mapped.status).json({ error: mapped.message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
