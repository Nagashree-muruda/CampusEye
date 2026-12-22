import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_CATEGORIES = new Set([
  'garbage',
  'pothole',
  'water_leakage',
  'damaged_equipment',
  'unknown',
]);

const UNAVAILABLE_MESSAGE =
  'AI image classification is currently unavailable. Please select the complaint category manually.';

function parseImageDataUrl(dataUrl: unknown): { mimeType: string; base64Data: string } | null {
  if (typeof dataUrl !== 'string') return null;
  const match = dataUrl.match(/^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
  if (!match) return null;
  const mimeType = match[1] === 'image/jpg' ? 'image/jpeg' : match[1];
  const base64Data = match[2];
  // Cap around ~450 KB base64 (~330 KB binary)
  if (base64Data.length === 0 || base64Data.length > 480000) return null;
  return { mimeType, base64Data };
}

function sanitizeText(input: unknown, maxLen: number): string {
  if (typeof input !== 'string') return '';
  return input.replace(/[\r\n\t]+/g, ' ').trim().slice(0, maxLen);
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.disable('x-powered-by');
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/analyze-image', async (req, res) => {
    const parsedImage = parseImageDataUrl(req.body?.imageDataUrl);
    if (!parsedImage) {
      res.status(400).json({
        available: false,
        errorCode: 'INVALID_IMAGE',
        message: 'Invalid or oversized image payload. Please upload a JPG, PNG, or WEBP under 300 KB.',
      });
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
      res.status(503).json({
        available: false,
        errorCode: 'KEY_UNCONFIGURED',
        message: UNAVAILABLE_MESSAGE,
      });
      return;
    }

    const titleHint = sanitizeText(req.body?.title, 140);
    const locationHint = sanitizeText(req.body?.location, 120);

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      const promptParts = [
        'Inspect this uploaded photograph for a campus maintenance complaint.',
        titleHint ? `Reported title (for context only, trust what is visible in the photo): "${titleHint}"` : '',
        locationHint ? `Reported campus location: "${locationHint}"` : '',
        'Classify into one of: garbage, pothole, water_leakage, damaged_equipment, or unknown.',
      ]
        .filter(Boolean)
        .join('\n');

      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        system_instruction:
          'You are a campus facility inspection assistant. Examine ONLY what is clearly visible in the photograph. ' +
          'Allowed categories: "garbage" (trash piles, overflowing bins, litter), "pothole" (road/walkway cracks, craters, damaged pavement), ' +
          '"water_leakage" (leaking pipes, standing floodwater from broken plumbing, dripping fixtures), ' +
          '"damaged_equipment" (broken benches, lights, lab/classroom fixtures, doors, electrical panels), or "unknown". ' +
          'If the image is blurry, dark, unrelated to campus maintenance, or ambiguous, you MUST return predictedCategory: "unknown" and isRelevantCampusIssue: false. ' +
          'Never fabricate issues that are not visibly present. Provide concise, objective visualDescription and reasoning.',
        input: [
          {
            type: 'image',
            mime_type: parsedImage.mimeType,
            data: parsedImage.base64Data,
          },
          {
            type: 'text',
            text: promptParts,
          },
        ],
        generation_config: {
          thinking_level: 'low',
        },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              predictedCategory: {
                type: 'string',
                enum: ['garbage', 'pothole', 'water_leakage', 'damaged_equipment', 'unknown'],
              },
              confidence: {
                type: 'number',
                description: 'Confidence between 0.0 and 1.0 based strictly on visual clarity.',
              },
              visualDescription: {
                type: 'string',
                description: 'Objective 1-2 sentence description of what is visible in the photo.',
              },
              isRelevantCampusIssue: {
                type: 'boolean',
                description: 'True only if a campus maintenance issue is clearly depicted.',
              },
              reasoning: {
                type: 'string',
                description: 'Brief explanation supporting the category or why it is unknown.',
              },
            },
            required: [
              'predictedCategory',
              'confidence',
              'visualDescription',
              'isRelevantCampusIssue',
              'reasoning',
            ],
          },
        },
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({
          available: false,
          errorCode: 'EMPTY_RESPONSE',
          message: UNAVAILABLE_MESSAGE,
        });
        return;
      }

      let parsed: Record<string, unknown>;
      try {
        parsed = JSON.parse(rawText);
      } catch {
        res.status(502).json({
          available: false,
          errorCode: 'MALFORMED_JSON',
          message: UNAVAILABLE_MESSAGE,
        });
        return;
      }

      const rawCategory = typeof parsed.predictedCategory === 'string' ? parsed.predictedCategory : 'unknown';
      const predictedCategory = ALLOWED_CATEGORIES.has(rawCategory) ? rawCategory : 'unknown';

      let confidence: number | null = null;
      if (typeof parsed.confidence === 'number' && Number.isFinite(parsed.confidence)) {
        const normalized = parsed.confidence > 1 && parsed.confidence <= 100 ? parsed.confidence / 100 : parsed.confidence;
        if (normalized >= 0 && normalized <= 1) {
          confidence = Math.round(normalized * 100) / 100;
        }
      }

      const visualDescription = sanitizeText(parsed.visualDescription, 500) || 'No clear visual summary returned.';
      const reasoning = sanitizeText(parsed.reasoning, 500) || 'Classification based on visual inspection.';
      const isRelevantCampusIssue =
        typeof parsed.isRelevantCampusIssue === 'boolean'
          ? parsed.isRelevantCampusIssue
          : predictedCategory !== 'unknown';

      res.json({
        available: true,
        suggestion: {
          predictedCategory,
          confidence,
          visualDescription,
          isRelevantCampusIssue,
          reasoning,
        },
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      const isQuotaOrRateLimit = msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED');
      const isAuthError = msg.includes('403') || msg.includes('401') || msg.includes('API_KEY');
      const status = isQuotaOrRateLimit ? 429 : isAuthError ? 503 : 502;
      console.error('Gemini analyze-image error:', msg);
      res.status(status).json({
        available: false,
        errorCode: isQuotaOrRateLimit ? 'RATE_LIMITED' : isAuthError ? 'AUTH_UNAVAILABLE' : 'UPSTREAM_ERROR',
        message: UNAVAILABLE_MESSAGE,
      });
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
    console.log(`CampusEye server listening on http://localhost:${PORT}`);
  });
}

startServer();
