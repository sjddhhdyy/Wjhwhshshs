import express from 'express';
import type { Request, Response } from 'express';
import dns from 'node:dns/promises';
import fs from 'node:fs/promises';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createZipArchive } from './src/utils/zipBuilder.ts';
import type { ZipEntryInput } from './src/utils/zipBuilder.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function isPrivateIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const parts = ip.split('.').map(Number);
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    return false;
  }
  if (net.isIPv6(ip)) {
    const normalized = ip.toLowerCase();
    if (normalized === '::1' || normalized === '::') return true;
    if (normalized.startsWith('fe80:') || normalized.startsWith('fc') || normalized.startsWith('fd')) return true;
    if (normalized.startsWith('::ffff:')) {
      return isPrivateIp(normalized.slice(7));
    }
    return false;
  }
  return true;
}

async function validateExternalUrl(rawUrl: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('صيغة الرابط غير صالحة.');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('يُسمح فقط بروابط HTTP أو HTTPS.');
  }

  const host = parsed.hostname.toLowerCase();
  if (!host || host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) {
    throw new Error('لا يمكن الوصول إلى عناوين الشبكة المحلية.');
  }

  if (net.isIP(host)) {
    if (isPrivateIp(host)) {
      throw new Error('لا يمكن الوصول إلى عناوين IP الخاصة.');
    }
    return parsed;
  }

  const records = await dns.lookup(host, { all: true });
  if (records.length === 0 || records.some((r) => isPrivateIp(r.address))) {
    throw new Error('العنوان يشير إلى شبكة خاصة غير مسموح بها.');
  }

  return parsed;
}

function rewriteHlsManifest(manifestText: string, baseUrl: string): string {
  const base = new URL(baseUrl);
  return manifestText
    .split(/\r?\n/)
    .map((line) => {
      const trimmed = line.trim();
      if (!trimmed) return line;

      // Rewrite URI="..." inside HLS tags like #EXT-X-KEY or #EXT-X-MEDIA
      if (trimmed.startsWith('#')) {
        return line.replace(/URI="([^"]+)"/gi, (_match, uriValue: string) => {
          try {
            const resolved = new URL(uriValue, base).toString();
            return `URI="/api/proxy-stream?url=${encodeURIComponent(resolved)}"`;
          } catch {
            return `URI="${uriValue}"`;
          }
        });
      }

      try {
        const resolved = new URL(trimmed, base).toString();
        return `/api/proxy-stream?url=${encodeURIComponent(resolved)}`;
      } catch {
        return line;
      }
    })
    .join('\n');
}

const EXCLUDED_DIRS = new Set([
  'node_modules',
  'dist',
  '.git',
  '.playwright-cli',
  '.aistudio',
  '.vite',
]);

const EXCLUDED_FILES = new Set(['.env', '.env.local', '.DS_Store']);

async function collectProjectEntries(rootDir: string, currentDir = rootDir): Promise<ZipEntryInput[]> {
  const entries: ZipEntryInput[] = [];
  const dirents = await fs.readdir(currentDir, { withFileTypes: true });

  for (const dirent of dirents) {
    const fullPath = path.join(currentDir, dirent.name);
    const relPath = path.relative(rootDir, fullPath).replace(/\\/g, '/');

    if (dirent.isDirectory()) {
      if (EXCLUDED_DIRS.has(dirent.name) || dirent.name.startsWith('.')) {
        continue;
      }
      const nested = await collectProjectEntries(rootDir, fullPath);
      entries.push(...nested);
    } else if (dirent.isFile()) {
      if (EXCLUDED_FILES.has(dirent.name) || dirent.name.endsWith('.zip') || dirent.name.endsWith('.log')) {
        continue;
      }
      const data = await fs.readFile(fullPath);
      entries.push({ name: `nabd-m3u-player/${relPath}`, data });
    }
  }
  return entries;
}

async function startServer() {
  const app = express();
  const port = Number(process.env.PORT) || 3000;

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.get('/api/download-project', async (_req: Request, res: Response) => {
    try {
      const entries = await collectProjectEntries(__dirname);

      const capacitorConfig = {
        appId: 'com.nabdm3u.player',
        appName: 'Nabd M3U Player',
        webDir: 'dist',
        server: {
          androidScheme: 'https',
        },
      };
      entries.push({
        name: 'nabd-m3u-player/capacitor.config.json',
        data: Buffer.from(JSON.stringify(capacitorConfig, null, 2), 'utf8'),
      });

      const readmeContent = `# نَبض M3U - مشغل قنوات وفيديوهات IPTV\n\n## التشغيل محلياً\n\`\`\`bash\nnpm install\nnpm run dev\n\`\`\`\n\n## البناء وتحويل المشروع إلى APK عبر Capacitor\n\`\`\`bash\nnpm run build\nnpm i @capacitor/core @capacitor/cli @capacitor/android\nnpx cap add android\nnpx cap sync android\nnpx cap open android\n\`\`\`\n`;
      entries.push({
        name: 'nabd-m3u-player/README-APK.md',
        data: Buffer.from(readmeContent, 'utf8'),
      });

      const zipBuffer = createZipArchive(entries);
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', 'attachment; filename="nabd-m3u-player.zip"');
      res.setHeader('Content-Length', String(zipBuffer.length));
      res.send(zipBuffer);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'تعذر ضغط ملفات المشروع.';
      res.status(500).json({ error: message });
    }
  });

  app.get('/api/proxy-m3u', async (req: Request, res: Response) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    if (!rawUrl) {
      res.status(400).json({ error: 'يرجى إدخال رابط القائمة.' });
      return;
    }

    try {
      const targetUrl = await validateExternalUrl(rawUrl);
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 15000);

      const upstream = await fetch(targetUrl.toString(), {
        signal: controller.signal,
        headers: {
          'User-Agent': 'NabdM3UPlayer/1.0',
          Accept: 'application/x-mpegURL, application/vnd.apple.mpegurl, text/plain, */*',
        },
      });
      clearTimeout(timeout);

      if (!upstream.ok) {
        res.status(upstream.status).json({ error: `فشل جلب القائمة (رمز الحالة ${upstream.status}).` });
        return;
      }

      const contentLength = Number(upstream.headers.get('content-length') || '0');
      if (contentLength > 10 * 1024 * 1024) {
        res.status(413).json({ error: 'حجم ملف القائمة يتجاوز الحد المسموح به (10 ميجابايت).' });
        return;
      }

      const text = await upstream.text();
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.send(text);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'تعذر جلب القائمة من الرابط.';
      res.status(400).json({ error: message });
    }
  });

  app.get('/api/proxy-stream', async (req: Request, res: Response) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    if (!rawUrl) {
      res.status(400).json({ error: 'رابط البث مفقود.' });
      return;
    }

    try {
      const targetUrl = await validateExternalUrl(rawUrl);
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 20000);

      const forwardHeaders: Record<string, string> = {
        'User-Agent': 'NabdM3UPlayer/1.0',
      };
      if (typeof req.headers.range === 'string') {
        forwardHeaders.Range = req.headers.range;
      }

      const upstream = await fetch(targetUrl.toString(), {
        signal: controller.signal,
        headers: forwardHeaders,
      });
      clearTimeout(timeout);

      const contentType = upstream.headers.get('content-type') || 'application/octet-stream';
      const isManifest =
        contentType.includes('mpegurl') ||
        targetUrl.pathname.toLowerCase().endsWith('.m3u8') ||
        targetUrl.pathname.toLowerCase().endsWith('.m3u');

      res.setHeader('Access-Control-Allow-Origin', '*');

      if (isManifest && upstream.ok) {
        const text = await upstream.text();
        const rewritten = rewriteHlsManifest(text, upstream.url || targetUrl.toString());
        res.status(upstream.status);
        res.setHeader('Content-Type', 'application/vnd.apple.mpegurl; charset=utf-8');
        res.send(rewritten);
        return;
      }

      res.status(upstream.status);
      res.setHeader('Content-Type', contentType);
      const acceptRanges = upstream.headers.get('accept-ranges');
      const contentRange = upstream.headers.get('content-range');
      const contentLength = upstream.headers.get('content-length');
      if (acceptRanges) res.setHeader('Accept-Ranges', acceptRanges);
      if (contentRange) res.setHeader('Content-Range', contentRange);
      if (contentLength) res.setHeader('Content-Length', contentLength);

      const arrayBuf = await upstream.arrayBuffer();
      res.send(Buffer.from(arrayBuf));
    } catch (err) {
      const message = err instanceof Error ? err.message : 'تعذر بث القناة عبر الوسيط.';
      res.status(502).json({ error: message });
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
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
