import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express from 'express';
import { GoogleGenAI } from '@google/genai';
import { createServer as createViteServer } from 'vite';
import {
  ISSUE_CATEGORIES,
  ISSUE_SEVERITIES,
  MUNICIPAL_DEPARTMENTS,
} from './src/types/civic.ts';

dotenv.config();

const PORT = 3000;
const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    timeout: 15000,
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

function detectImageExtension(buffer: Buffer, mimeType: string): string | null {
  if (buffer.length < 12) return null;
  // JPEG magic bytes FF D8 FF
  if (
    mimeType === 'image/jpeg' &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff
  ) {
    return 'jpg';
  }
  // PNG magic bytes 89 50 4E 47 0D 0A 1A 0A
  if (
    mimeType === 'image/png' &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return 'png';
  }
  // WEBP magic bytes RIFF....WEBP
  if (
    mimeType === 'image/webp' &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'webp';
  }
  return null;
}

function parseDataUrlImage(dataUrl: string): {
  mimeType: string;
  base64Data: string;
  buffer: Buffer;
  ext: string;
} | null {
  const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(
    dataUrl.trim()
  );
  if (!match) return null;
  const mimeType = match[1];
  const base64Data = match[2];
  if (!ALLOWED_IMAGE_MIME_TYPES.has(mimeType)) return null;
  const buffer = Buffer.from(base64Data, 'base64');
  // Cap uploaded image size to 2.5 MB
  if (buffer.length === 0 || buffer.length > 2.5 * 1024 * 1024) {
    return null;
  }
  const ext = detectImageExtension(buffer, mimeType);
  if (!ext) return null;
  return { mimeType, base64Data, buffer, ext };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '5mb' }));

  // Serve uploaded civic evidence images safely
  app.use(
    '/uploads',
    express.static(UPLOADS_DIR, {
      fallthrough: true,
      maxAge: '7d',
    })
  );
  app.use('/uploads', (_req, res) => {
    res.status(404).json({ error: 'Uploaded image not found.' });
  });

  // Health check endpoint
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // Upload resized citizen photo evidence
  app.post('/api/uploads', (req, res) => {
    try {
      const { dataUrl } = req.body as { dataUrl?: unknown };
      if (typeof dataUrl !== 'string') {
        res.status(400).json({ error: 'Invalid image payload.' });
        return;
      }
      const parsed = parseDataUrlImage(dataUrl);
      if (!parsed) {
        res.status(400).json({
          error: 'Unsupported or oversized image. Please upload a JPEG, PNG, or WebP photo under 2.5 MB.',
        });
        return;
      }

      const filename = `${crypto.randomUUID()}.${parsed.ext}`;
      const targetPath = path.resolve(UPLOADS_DIR, filename);
      if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
        res.status(400).json({ error: 'Invalid upload path.' });
        return;
      }

      fs.writeFileSync(targetPath, parsed.buffer);
      res.status(201).json({ url: `/uploads/${filename}` });
    } catch (error) {
      console.error('Upload error:', error);
      res.status(500).json({ error: 'Failed to store uploaded photo.' });
    }
  });

  // Server-side reverse geocoding proxy (avoids browser CORS & keeps key controlled)
  app.get('/api/geocode', async (req, res) => {
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);

    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      lat < -90 ||
      lat > 90 ||
      lng < -180 ||
      lng > 180
    ) {
      res.status(400).json({ error: 'Valid numeric lat and lng query parameters are required.' });
      return;
    }

    const mapsKey = process.env.VITE_GOOGLE_MAPS_API_KEY || process.env.GOOGLE_MAPS_API_KEY;
    if (!mapsKey) {
      res.status(503).json({ error: 'Google Maps API key is not configured.' });
      return;
    }

    try {
      const url = new URL('https://maps.googleapis.com/maps/api/geocode/json');
      url.searchParams.set('latlng', `${lat},${lng}`);
      url.searchParams.set('key', mapsKey);

      const response = await fetch(url.toString());
      if (response.status === 429) {
        res.status(429).json({
          error: 'Google Maps Geocoding quota exceeded.',
          quotaExceeded: true,
        });
        return;
      }
      if (!response.ok) {
        res.status(response.status).json({ error: 'Geocoding service request failed.' });
        return;
      }

      const data = (await response.json()) as {
        status?: string;
        error_message?: string;
        results?: Array<{ formatted_address?: string }>;
      };

      if (data.status === 'OVER_QUERY_LIMIT' || data.status === 'OVER_DAILY_LIMIT') {
        res.status(429).json({
          error: data.error_message || 'Google Maps Geocoding quota exceeded.',
          quotaExceeded: true,
        });
        return;
      }

      const formattedAddress = data.results?.[0]?.formatted_address;
      if (!formattedAddress) {
        res.json({
          address: `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
          approximate: true,
        });
        return;
      }

      res.json({ address: formattedAddress, approximate: false });
    } catch (error) {
      console.error('Geocode proxy error:', error);
      res.status(500).json({ error: 'Unable to resolve street address for coordinates.' });
    }
  });

  // Server-side AI-assisted civic issue triage using Gemini 4 Hydrogen
  app.post('/api/triage', async (req, res) => {
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: 'Gemini API key is missing. Configure GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    const { title, description, address, imageDataUrl } = req.body as {
      title?: unknown;
      description?: unknown;
      address?: unknown;
      imageDataUrl?: unknown;
    };

    const cleanTitle = typeof title === 'string' ? title.trim().slice(0, 140) : '';
    const cleanDescription =
      typeof description === 'string' ? description.trim().slice(0, 2000) : '';
    const cleanAddress = typeof address === 'string' ? address.trim().slice(0, 240) : '';

    if (cleanTitle.length < 3 && cleanDescription.length < 8 && typeof imageDataUrl !== 'string') {
      res.status(400).json({
        error: 'Provide a short title, description, or photo before running AI triage.',
      });
      return;
    }

    const inputBlocks: Array<
      | { type: 'text'; text: string }
      | { type: 'image'; mime_type: string; data: string }
    > = [];

    if (typeof imageDataUrl === 'string' && imageDataUrl.trim().length > 0) {
      const parsedImage = parseDataUrlImage(imageDataUrl);
      if (!parsedImage) {
        res.status(400).json({ error: 'Attached photo format is invalid for AI analysis.' });
        return;
      }
      inputBlocks.push({
        type: 'image',
        mime_type: parsedImage.mimeType,
        data: parsedImage.base64Data,
      });
    }

    inputBlocks.push({
      type: 'text',
      text: [
        'Analyze this civic grievance report and classify it for municipal dispatch.',
        `Allowed categories: ${ISSUE_CATEGORIES.join(', ')}.`,
        `Allowed severities: ${ISSUE_SEVERITIES.join(', ')}.`,
        `Suggested departments: ${MUNICIPAL_DEPARTMENTS.join(', ')}.`,
        cleanTitle ? `Citizen Title: ${cleanTitle}` : '',
        cleanDescription ? `Citizen Description: ${cleanDescription}` : '',
        cleanAddress ? `Reported Location: ${cleanAddress}` : '',
      ]
        .filter(Boolean)
        .join('\n'),
    });

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        input: inputBlocks,
        system_instruction:
          'You are a municipal 311 civic triage specialist. Classify citizen infrastructure reports accurately and conservatively. Base severity on public safety hazard (Critical = immediate danger like live wires, sinkholes, blocked arterial road, major water main break; High = safety risk like deep pothole, dark school crosswalk streetlight, large fallen limb; Medium = routine maintenance like overflowing bin or damaged park bench; Low = minor cosmetic wear). Keep summary concise under 220 characters and rationale under 160 characters.',
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              category: {
                type: 'string',
                enum: [...ISSUE_CATEGORIES],
                description: 'Best matching civic issue category.',
              },
              severity: {
                type: 'string',
                enum: [...ISSUE_SEVERITIES],
                description: 'Assessed urgency severity.',
              },
              department: {
                type: 'string',
                description: 'Responsible municipal department.',
              },
              summary: {
                type: 'string',
                description: 'Concise 1-2 sentence triage summary for staff.',
              },
              rationale: {
                type: 'string',
                description: 'Brief explanation for the severity rating.',
              },
            },
            required: ['category', 'severity', 'department', 'summary', 'rationale'],
          },
        },
      });

      const rawText = (interaction.output_text ?? '').trim();
      if (!rawText) {
        res.status(502).json({ error: 'AI triage returned an empty response.' });
        return;
      }

      const parsed = JSON.parse(rawText) as {
        category: string;
        severity: string;
        department: string;
        summary: string;
        rationale: string;
      };

      const safeCategory = ISSUE_CATEGORIES.includes(parsed.category as (typeof ISSUE_CATEGORIES)[number])
        ? parsed.category
        : 'Other';
      const safeSeverity = ISSUE_SEVERITIES.includes(parsed.severity as (typeof ISSUE_SEVERITIES)[number])
        ? parsed.severity
        : 'Medium';

      res.json({
        category: safeCategory,
        severity: safeSeverity,
        department: String(parsed.department || 'Neighborhood Services').slice(0, 80),
        summary: String(parsed.summary || '').slice(0, 380),
        rationale: String(parsed.rationale || '').slice(0, 200),
      });
    } catch (error) {
      console.error('Gemini triage error:', error);
      const message = error instanceof Error ? error.message : 'AI triage failed.';
      if (
        message.includes('timed out') ||
        message.includes('TimeoutError') ||
        (error instanceof Error && error.name.includes('Timeout'))
      ) {
        res.status(504).json({
          error: 'AI triage service timed out. Please try again or select category and severity manually.',
        });
        return;
      }
      if (message.includes('403') || message.includes('API_KEY_INVALID') || message.includes('PERMISSION_DENIED')) {
        res.status(403).json({
          error: 'Gemini API key is invalid or unauthorized. Please check Settings > Secrets.',
        });
        return;
      }
      if (message.includes('429') || message.includes('RESOURCE_EXHAUSTED')) {
        res.status(429).json({
          error: 'AI triage quota temporarily reached. Please try again shortly or select fields manually.',
        });
        return;
      }
      res.status(500).json({ error: 'Unable to complete AI triage at this time.' });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CivicTrack server running on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
