import { M3UChannel } from '../types/m3u';

const STREAM_URL_PATTERN = /^(https?:\/\/|rtmp:\/\/|rtsp:\/\/|mms:\/\/|blob:|data:)/i;

function extractAttribute(line: string, attr: string): string | undefined {
  // Matches attr="value" or attr='value' or attr=value
  const quotedRegex = new RegExp(`${attr}=["']([^"']*)["']`, 'i');
  const quotedMatch = line.match(quotedRegex);
  if (quotedMatch) {
    return quotedMatch[1].trim() || undefined;
  }

  const unquotedRegex = new RegExp(`${attr}=([^\\s,]+)`, 'i');
  const unquotedMatch = line.match(unquotedRegex);
  if (unquotedMatch) {
    return unquotedMatch[1].trim() || undefined;
  }

  return undefined;
}

function extractTitleFromExtInf(line: string): string {
  // Find the last comma outside of double or single quotes
  let inSingle = false;
  let inDouble = false;
  let lastCommaIndex = -1;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"' && !inSingle) {
      inDouble = !inDouble;
    } else if (ch === "'" && !inDouble) {
      inSingle = !inSingle;
    } else if (ch === ',' && !inSingle && !inDouble) {
      lastCommaIndex = i;
      break;
    }
  }

  if (lastCommaIndex === -1) {
    return '';
  }
  return line.slice(lastCommaIndex + 1).trim();
}

function inferNameFromUrl(url: string, fallbackIndex: number): string {
  try {
    const parsed = new URL(url);
    const segments = parsed.pathname.split('/').filter(Boolean);
    const last = segments[segments.length - 1];
    if (last) {
      const cleaned = decodeURIComponent(last).replace(/\.(m3u8?|mp4|ts|mkv|webm)$/i, '');
      if (cleaned && cleaned.toLowerCase() !== 'index' && cleaned.toLowerCase() !== 'playlist' && cleaned.toLowerCase() !== 'master') {
        return cleaned;
      }
      if (segments.length >= 2) {
        return decodeURIComponent(segments[segments.length - 2]);
      }
    }
    return `${parsed.hostname} #${fallbackIndex}`;
  } catch {
    return `قناة ${fallbackIndex}`;
  }
}

export function createStableChannelId(url: string, name: string, index: number): string {
  let hash = 2166136261;
  const input = `${url}::${name}::${index}`;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `ch_${(hash >>> 0).toString(36)}`;
}

export function isValidStreamUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!STREAM_URL_PATTERN.test(trimmed)) {
    return false;
  }
  try {
    const u = new URL(trimmed);
    return Boolean(u.protocol && (u.hostname || u.protocol === 'blob:' || u.protocol === 'data:'));
  } catch {
    return false;
  }
}

export interface ParseM3UResult {
  channels: M3UChannel[];
  errors: string[];
}

export function parseM3UContent(rawContent: string): ParseM3UResult {
  const content = rawContent.replace(/^\uFEFF/, '').trim();
  if (!content) {
    return { channels: [], errors: ['المحتوى فارغ ولا يحتوي على روابط تشغيل.'] };
  }

  const lines = content.split(/\r?\n/).map((line) => line.trim());
  const channels: M3UChannel[] = [];
  const errors: string[] = [];

  let pendingMeta: {
    name?: string;
    group?: string;
    logo?: string;
    tvgId?: string;
    tvgName?: string;
    duration?: number;
    userAgent?: string;
    referer?: string;
  } = {};

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (!line) continue;

    if (line.toUpperCase().startsWith('#EXTM3U')) {
      continue;
    }

    if (line.toUpperCase().startsWith('#EXTINF:')) {
      const durationMatch = line.match(/^#EXTINF:\s*(-?\d+(?:\.\d+)?)/i);
      const duration = durationMatch ? Number(durationMatch[1]) : undefined;
      const tvgId = extractAttribute(line, 'tvg-id');
      const tvgName = extractAttribute(line, 'tvg-name');
      const logo = extractAttribute(line, 'tvg-logo') || extractAttribute(line, 'logo');
      const group = extractAttribute(line, 'group-title') || pendingMeta.group;
      const title = extractTitleFromExtInf(line);

      pendingMeta = {
        ...pendingMeta,
        name: title || tvgName || pendingMeta.name,
        group,
        logo,
        tvgId,
        tvgName,
        duration: Number.isFinite(duration) ? duration : undefined,
      };
      continue;
    }

    if (line.toUpperCase().startsWith('#EXTGRP:')) {
      const grp = line.slice(8).trim();
      if (grp) {
        pendingMeta.group = grp;
      }
      continue;
    }

    if (line.toUpperCase().startsWith('#EXTVLCOPT:')) {
      const opt = line.slice(11).trim();
      if (opt.toLowerCase().startsWith('http-user-agent=')) {
        pendingMeta.userAgent = opt.slice('http-user-agent='.length).trim();
      } else if (opt.toLowerCase().startsWith('http-referrer=')) {
        pendingMeta.referer = opt.slice('http-referrer='.length).trim();
      }
      continue;
    }

    // Ignore other M3U comment/tag lines
    if (line.startsWith('#')) {
      continue;
    }

    // Treat as stream URL if valid
    if (isValidStreamUrl(line)) {
      const index = channels.length + 1;
      const name = pendingMeta.name || inferNameFromUrl(line, index);
      const group = pendingMeta.group?.trim() || 'عام';
      channels.push({
        id: createStableChannelId(line, name, index),
        name,
        url: line,
        group,
        logo: pendingMeta.logo,
        tvgId: pendingMeta.tvgId,
        tvgName: pendingMeta.tvgName,
        duration: pendingMeta.duration,
        userAgent: pendingMeta.userAgent,
        referer: pendingMeta.referer,
      });
      pendingMeta = {};
    } else if (line.includes('://')) {
      errors.push(`رابط غير صالح في السطر ${i + 1}: ${line}`);
      pendingMeta = {};
    }
  }

  if (channels.length === 0 && errors.length === 0) {
    errors.push('لم يتم العثور على أي قنوات أو روابط فيديو صالحة بصيغة M3U.');
  }

  return { channels, errors };
}

export function serializePlaylistToM3U(channels: M3UChannel[]): string {
  const header = '#EXTM3U';
  const rows = channels.map((ch) => {
    const attrs: string[] = [];
    if (ch.tvgId) attrs.push(`tvg-id="${ch.tvgId}"`);
    if (ch.tvgName) attrs.push(`tvg-name="${ch.tvgName}"`);
    if (ch.logo) attrs.push(`tvg-logo="${ch.logo}"`);
    if (ch.group) attrs.push(`group-title="${ch.group}"`);
    const attrString = attrs.length > 0 ? ` ${attrs.join(' ')}` : '';
    const duration = typeof ch.duration === 'number' ? ch.duration : -1;
    return `#EXTINF:${duration}${attrString},${ch.name}\n${ch.url}`;
  });
  return [header, ...rows].join('\n');
}

export function getPlaylistGroups(channels: M3UChannel[]): string[] {
  const groups = new Set<string>();
  for (const ch of channels) {
    groups.add(ch.group || 'عام');
  }
  return Array.from(groups);
}

export function filterChannels(
  channels: M3UChannel[],
  options: {
    query: string;
    group: string;
    mode: 'all' | 'favorites' | 'recent';
    favoriteIds: Set<string>;
    recentIds: string[];
  }
): M3UChannel[] {
  const q = options.query.trim().toLowerCase();

  let list = channels;

  if (options.mode === 'favorites') {
    list = list.filter((ch) => options.favoriteIds.has(ch.id));
  } else if (options.mode === 'recent') {
    const byId = new Map(list.map((ch) => [ch.id, ch]));
    list = options.recentIds.map((id) => byId.get(id)).filter((ch): ch is M3UChannel => Boolean(ch));
  }

  if (options.group && options.group !== 'الكل') {
    list = list.filter((ch) => (ch.group || 'عام') === options.group);
  }

  if (q) {
    list = list.filter(
      (ch) =>
        ch.name.toLowerCase().includes(q) ||
        (ch.group && ch.group.toLowerCase().includes(q)) ||
        ch.url.toLowerCase().includes(q)
    );
  }

  return list;
}

export function isHlsUrl(url: string): boolean {
  const clean = url.split('?')[0].toLowerCase();
  return clean.endsWith('.m3u8') || clean.endsWith('.m3u') || url.toLowerCase().includes('m3u8');
}
