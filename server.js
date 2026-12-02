// Lightweight zero-dependency static server for Vibing Tyles (port 3000)
const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');

const PORT = Number(process.env.PORT || 3000);
const ROOT = __dirname;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
};

const apiCache = new Map();

function setCache(key, value) {
  if (apiCache.size >= 200) {
    const firstKey = apiCache.keys().next().value;
    if (firstKey !== undefined) apiCache.delete(firstKey);
  }
  apiCache.set(key, { value, ts: Date.now() });
}

function getCache(key, maxAgeMs = 30 * 60 * 1000) {
  const hit = apiCache.get(key);
  if (!hit) return null;
  if (Date.now() - hit.ts > maxAgeMs) {
    apiCache.delete(key);
    return null;
  }
  return hit.value;
}

function parseDurationTextToSec(text = '') {
  const parts = String(text || '').trim().split(':').map((n) => Number(n));
  if (!parts.length || parts.some((n) => !Number.isFinite(n))) return 0;
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return 0;
}

function cleanTrackQuery(title = '', artist = '') {
  let q = String(title || '')
    .replace(/\([^)]*(official|video|audio|lyric|letra|hd|4k|remaster|visualizer|live|mv|m\/v|ft\.?|feat\.?|remix|version|versión)[^)]*\)/gi, '')
    .replace(/\[[^\]]*(official|video|audio|lyric|letra|hd|4k|remaster|visualizer|live|mv|m\/v)[^\]]*\]/gi, '')
    .replace(/\b(official\s*(music\s*)?video|official\s*audio|lyrics?|letra|audio\s*oficial|video\s*oficial|4k|hd|remastered)\b/gi, '')
    .replace(/[|•·]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const cleanArtist = String(artist || '')
    .replace(/\s*-\s*Topic$/i, '')
    .replace(/VEVO$/i, '')
    .replace(/\bOfficial\b/gi, '')
    .trim();
  if (cleanArtist && !q.toLowerCase().includes(cleanArtist.toLowerCase()) && !q.includes('-')) {
    q = `${cleanArtist} ${q}`.trim();
  }
  return q.slice(0, 100);
}

function buildBpmCandidateQueries(rawTitle = '', rawArtist = '') {
  const base = cleanTrackQuery(rawTitle, rawArtist);
  const candidates = [];
  const push = (s) => {
    const clean = String(s || '').replace(/\s+/g, ' ').trim().slice(0, 100);
    if (clean && !candidates.includes(clean)) candidates.push(clean);
  };

  push(base);

  // Query 2: simplify collab connectors (x, feat., ft., &)
  const noCollab = base
    .replace(/\s+(?:feat\.?|ft\.?|x|&|,)\s+/gi, ' ')
    .replace(/[—–-]/g, ' ');
  push(noCollab);

  // Query 3: main track title after '-' + first artist word
  const dashSplit = String(rawTitle || '').split(/\s+[-–—|]\s+/);
  if (dashSplit.length >= 2) {
    const mainTrack = cleanTrackQuery(dashSplit[1], '');
    const firstArtist = cleanTrackQuery(dashSplit[0], '').split(/\s+/)[0] || '';
    push(`${firstArtist} ${mainTrack}`);
  } else {
    push(cleanTrackQuery(rawTitle, ''));
  }

  return candidates.slice(0, 3);
}

function extractBalancedJson(source, startIdx) {
  if (startIdx < 0 || source[startIdx] !== '{') return null;
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = startIdx; i < source.length; i++) {
    const ch = source[i];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }
    if (ch === '"') {
      inString = true;
    } else if (ch === '{') {
      depth++;
    } else if (ch === '}') {
      depth--;
      if (depth === 0) return source.slice(startIdx, i + 1);
    }
  }
  return null;
}

function normalizeThumbUrl(url, videoId) {
  if (!url || typeof url !== 'string') return `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
  return url.startsWith('//') ? `https:${url}` : url;
}

function extractVideosFromYouTubeData(data, limit = 12) {
  const results = [];
  const seen = new Set();

  const walk = (node) => {
    if (!node || typeof node !== 'object' || results.length >= limit) return;

    if (node.videoRenderer && typeof node.videoRenderer.videoId === 'string') {
      const v = node.videoRenderer;
      const id = v.videoId;
      const overlayStatus = (v.thumbnailOverlays || []).find(
        (o) => o && o.thumbnailOverlayTimeStatusRenderer
      )?.thumbnailOverlayTimeStatusRenderer;
      const durationText =
        v.lengthText?.simpleText ||
        v.lengthText?.runs?.map((r) => r.text).join('') ||
        overlayStatus?.text?.simpleText ||
        '';
      const durationSec = parseDurationTextToSec(durationText);
      const isLive =
        overlayStatus?.style === 'LIVE' ||
        (v.badges || []).some(
          (b) =>
            b?.metadataBadgeRenderer?.style === 'BADGE_STYLE_TYPE_LIVE_NOW' ||
            /LIVE|EN DIRECTO|EN VIVO/i.test(b?.metadataBadgeRenderer?.label || '')
        );

      if (/^[a-zA-Z0-9_-]{11}$/.test(id) && !isLive && durationText && durationSec > 0 && !seen.has(id)) {
        seen.add(id);
        const thumbs = v.thumbnail?.thumbnails || [];
        const thumb = thumbs.length ? thumbs[thumbs.length - 1].url : '';
        results.push({
          videoId: id,
          title:
            v.title?.runs?.map((r) => r.text).join('') ||
            v.title?.simpleText ||
            `YouTube (${id})`,
          artist:
            v.ownerText?.runs?.map((r) => r.text).join('') ||
            v.longBylineText?.runs?.map((r) => r.text).join('') ||
            'YouTube',
          durationText,
          durationSec,
          thumbnail: normalizeThumbUrl(thumb, id),
        });
      }
      return;
    }

    if (
      node.lockupViewModel &&
      node.lockupViewModel.contentType === 'LOCKUP_CONTENT_TYPE_VIDEO' &&
      typeof node.lockupViewModel.contentId === 'string'
    ) {
      const lk = node.lockupViewModel;
      const id = lk.contentId;
      const overlays = lk.contentImage?.thumbnailViewModel?.overlays || [];
      let durationText = '';
      let isLive = false;
      for (const ov of overlays) {
        const badges = ov?.thumbnailOverlayBadgeViewModel?.thumbnailBadges || [];
        for (const bg of badges) {
          const vm = bg?.thumbnailBadgeViewModel;
          if (!vm) continue;
          if (
            vm.badgeStyle === 'THUMBNAIL_OVERLAY_BADGE_STYLE_LIVE' ||
            /LIVE|EN DIRECTO|EN VIVO/i.test(vm.text || '')
          ) {
            isLive = true;
          } else if (!durationText && /^\d{1,2}:\d{2}(?::\d{2})?$/.test(String(vm.text || '').trim())) {
            durationText = String(vm.text).trim();
          }
        }
      }
      const durationSec = parseDurationTextToSec(durationText);
      if (/^[a-zA-Z0-9_-]{11}$/.test(id) && !isLive && durationText && durationSec > 0 && !seen.has(id)) {
        seen.add(id);
        const meta = lk.metadata?.lockupMetadataViewModel;
        const rows = meta?.metadata?.contentMetadataViewModel?.metadataRows || [];
        const artist = rows[0]?.metadataParts?.[0]?.text?.content || 'YouTube';
        const sources = lk.contentImage?.thumbnailViewModel?.image?.sources || [];
        const thumb = sources.length ? sources[sources.length - 1].url : '';
        results.push({
          videoId: id,
          title: meta?.title?.content || `YouTube (${id})`,
          artist,
          durationText,
          durationSec,
          thumbnail: normalizeThumbUrl(thumb, id),
        });
      }
      return;
    }

    if (Array.isArray(node)) {
      for (let i = 0; i < node.length; i++) walk(node[i]);
    } else {
      for (const key of Object.keys(node)) walk(node[key]);
    }
  };

  walk(data);
  return results;
}

async function searchYouTubeInnertube(query, { videosOnly = true, timeoutMs = 8000 } = {}) {
  const body = {
    context: {
      client: {
        clientName: 'WEB',
        clientVersion: '2.20250501.00.00',
        hl: 'es',
        gl: 'ES',
      },
    },
    query,
  };
  if (videosOnly) body.params = 'EgIQAQ%3D%3D';

  const ytRes = await fetch('https://www.youtube.com/youtubei/v1/search?prettyPrint=false', {
    method: 'POST',
    signal: AbortSignal.timeout(timeoutMs),
    headers: {
      'Content-Type': 'application/json',
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
      'Accept-Language': 'es-ES,es;q=0.9,en;q=0.8',
      Origin: 'https://www.youtube.com',
    },
    body: JSON.stringify(body),
  });
  if (!ytRes.ok) throw new Error(`Innertube HTTP ${ytRes.status}`);
  const data = await ytRes.json();
  return extractVideosFromYouTubeData(data, 12);
}

async function searchYouTubeHtml(query, { videosOnly = true, timeoutMs = 9000 } = {}) {
  const sp = videosOnly ? '&sp=EgIQAQ%253D%253D' : '';
  const ytRes = await fetch(`https://www.youtube.com/results?search_query=${encodeURIComponent(query)}${sp}`, {
    signal: AbortSignal.timeout(timeoutMs),
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
      'Accept-Language': 'es-ES,es;q=0.9,en;q=0.8',
      Cookie:
        'SOCS=CAISNQgDEitib3FfaWRlbnRpdHlmcm9udGVuZHVpc2VydmVyXzIwMjMwODI5LjA3X3AxGgJlcyACGgYIgJnSpgY; CONSENT=YES+cb',
    },
  });
  if (!ytRes.ok) throw new Error(`YouTube HTML HTTP ${ytRes.status}`);
  const html = await ytRes.text();
  const marker = html.match(/(?:var\s+ytInitialData|window\[["']ytInitialData["']\])\s*=\s*/);
  if (!marker || marker.index === undefined) {
    throw new Error('ytInitialData not found in YouTube HTML');
  }
  const braceIdx = html.indexOf('{', marker.index + marker[0].length);
  const rawJson = extractBalancedJson(html, braceIdx);
  if (!rawJson) {
    throw new Error('Could not parse balanced ytInitialData JSON');
  }
  const data = JSON.parse(rawJson);
  return extractVideosFromYouTubeData(data, 12);
}

async function searchYouTubeReliable(query) {
  const attempts = [
    { name: 'innertube-videos', fn: () => searchYouTubeInnertube(query, { videosOnly: true }) },
    { name: 'html-videos', fn: () => searchYouTubeHtml(query, { videosOnly: true }) },
    { name: 'innertube-all', fn: () => searchYouTubeInnertube(query, { videosOnly: false }) },
  ];

  let lastErr = null;
  let hadSuccess = false;
  for (const step of attempts) {
    try {
      const results = await step.fn();
      hadSuccess = true;
      if (results.length > 0) {
        return { results, source: step.name };
      }
    } catch (err) {
      lastErr = err;
    }
  }

  if (!hadSuccess && lastErr) throw lastErr;
  return { results: [], source: 'empty' };
}

const server = http.createServer(async (req, res) => {
  const urlObj = new URL(req.url, `http://localhost:${PORT}`);

  // Allow mobile/Capacitor/PWA clients to query the API endpoints with CORS
  if (urlObj.pathname.startsWith('/api/')) {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }
  }

  // Optional YouTube oEmbed proxy fallback (handles browsers with strict CORS extensions)
  if (urlObj.pathname === '/api/yt-oembed') {
    const id = urlObj.searchParams.get('id');
    if (!id || !/^[a-zA-Z0-9_-]{11}$/.test(id)) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Invalid YouTube ID' }));
      return;
    }
    const target = `https://www.youtube.com/oembed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}&format=json`;
    https.get(target, (ytRes) => {
      let body = '';
      ytRes.on('data', (chunk) => { body += chunk; });
      ytRes.on('end', () => {
        res.writeHead(ytRes.statusCode || 200, {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'public, max-age=3600',
        });
        res.end(body);
      });
    }).on('error', () => {
      res.writeHead(502, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Upstream unavailable' }));
    });
    return;
  }

  // Direct in-app YouTube search (Innertube API + HTML balanced-JSON fallback)
  if (urlObj.pathname === '/api/yt-search') {
    const q = (urlObj.searchParams.get('q') || '').trim();
    if (!q) {
      res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: 'Missing query parameter q' }));
      return;
    }
    const cacheKey = `ytsearch::${q.toLowerCase()}`;
    const cached = getCache(cacheKey);
    if (cached && Array.isArray(cached.results) && cached.results.length > 0) {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=600' });
      res.end(JSON.stringify(cached));
      return;
    }
    try {
      const { results } = await searchYouTubeReliable(q);
      const payload = { results };
      if (results.length > 0) {
        setCache(cacheKey, payload);
      }
      res.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': results.length > 0 ? 'public, max-age=600' : 'no-store',
      });
      res.end(JSON.stringify(payload));
    } catch (err) {
      res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify({ error: 'No se pudo buscar en YouTube', detail: err.message }));
    }
    return;
  }

  // Automatic BPM lookup (studio BPM or 30s audio preview URL via Deezer public API)
  if (urlObj.pathname === '/api/auto-bpm') {
    const rawTitle = (urlObj.searchParams.get('title') || '').trim();
    const rawArtist = (urlObj.searchParams.get('artist') || '').trim();
    const candidates = buildBpmCandidateQueries(rawTitle, rawArtist);
    if (!candidates.length) {
      res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ bpm: null, previewUrl: null, source: 'none' }));
      return;
    }
    const cacheKey = `autobpm::${candidates[0].toLowerCase()}`;
    const cached = getCache(cacheKey);
    if (cached) {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=3600' });
      res.end(JSON.stringify(cached));
      return;
    }
    try {
      let items = [];
      for (const q of candidates) {
        try {
          const searchRes = await fetch(`https://api.deezer.com/search?q=${encodeURIComponent(q)}&limit=5`);
          if (!searchRes.ok) continue;
          const searchData = await searchRes.json();
          if (Array.isArray(searchData.data) && searchData.data.length > 0) {
            items = searchData.data;
            break;
          }
        } catch {}
      }

      let payload = { bpm: null, previewUrl: null, source: 'none' };
      const firstMatch = items[0] || null;
      const firstPreview = firstMatch?.preview || null;

      for (const item of items) {
        if (!item?.id) continue;
        try {
          const trackRes = await fetch(`https://api.deezer.com/track/${item.id}`);
          if (!trackRes.ok) continue;
          const td = await trackRes.json();
          if (typeof td.bpm === 'number' && td.bpm >= 55 && td.bpm <= 220) {
            payload = {
              bpm: Math.round(td.bpm),
              exactBpm: td.bpm,
              duration: td.duration || item.duration || 0,
              previewUrl: td.preview || firstPreview || null,
              matchedTitle: td.title || item.title || '',
              matchedArtist: td.artist?.name || item.artist?.name || '',
              source: 'studio',
            };
            break;
          }
        } catch {}
      }

      if (!payload.bpm && firstPreview) {
        payload = {
          bpm: null,
          duration: firstMatch?.duration || 0,
          previewUrl: firstPreview,
          matchedTitle: firstMatch?.title || '',
          matchedArtist: firstMatch?.artist?.name || '',
          source: 'preview',
        };
      }

      setCache(cacheKey, payload);
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=3600' });
      res.end(JSON.stringify(payload));
    } catch (err) {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ bpm: null, previewUrl: null, source: 'none', error: err.message }));
    }
    return;
  }

  // Restricted audio preview proxy (strictly https://*.dzcdn.net only) for client-side Web Audio DSP BPM analysis
  if (urlObj.pathname === '/api/audio-preview') {
    const rawUrl = urlObj.searchParams.get('url') || '';
    let parsed;
    try {
      parsed = new URL(rawUrl);
    } catch {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Invalid preview URL' }));
      return;
    }
    if (parsed.protocol !== 'https:' || !parsed.hostname.endsWith('.dzcdn.net')) {
      res.writeHead(403, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Host not allowed' }));
      return;
    }
    try {
      const audioRes = await fetch(parsed.toString());
      if (!audioRes.ok) {
        res.writeHead(502, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Preview fetch failed' }));
        return;
      }
      const buf = Buffer.from(await audioRes.arrayBuffer());
      res.writeHead(200, {
        'Content-Type': 'audio/mpeg',
        'Content-Length': buf.length,
        'Cache-Control': 'public, max-age=3600',
      });
      res.end(buf);
    } catch {
      res.writeHead(502, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Preview proxy error' }));
    }
    return;
  }

  if (urlObj.pathname === '/download') {
    const bundlePath = path.join(ROOT, 'magic-tiles-studio.html');
    fs.stat(bundlePath, (err, stat) => {
      if (err || !stat.isFile()) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Bundle not found');
        return;
      }
      res.writeHead(200, {
        'Content-Type': 'text/html; charset=utf-8',
        'Content-Disposition': 'attachment; filename="vibing-tyles.html"',
        'Cache-Control': 'no-cache',
        'Referrer-Policy': 'strict-origin-when-cross-origin',
      });
      fs.createReadStream(bundlePath).pipe(res);
    });
    return;
  }

  if (urlObj.pathname === '/download-zip') {
    const zipPath = path.join(ROOT, 'magic-tiles-studio-project.zip');
    fs.stat(zipPath, (err, stat) => {
      if (err || !stat.isFile()) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('ZIP not found');
        return;
      }
      res.writeHead(200, {
        'Content-Type': 'application/zip',
        'Content-Disposition': 'attachment; filename="vibing-tyles-project.zip"',
        'Cache-Control': 'no-cache',
      });
      fs.createReadStream(zipPath).pipe(res);
    });
    return;
  }

  let reqPath = decodeURIComponent(urlObj.pathname);
  if (reqPath === '/') reqPath = '/index.html';

  const safePath = path.normalize(path.join(ROOT, reqPath));
  if (!safePath.startsWith(ROOT)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  fs.stat(safePath, (err, stat) => {
    if (err || !stat.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found');
      return;
    }
    const ext = path.extname(safePath).toLowerCase();
    const headers = {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      'Cache-Control': 'no-cache',
    };
    if (ext === '.html') {
      headers['Referrer-Policy'] = 'strict-origin-when-cross-origin';
    }
    res.writeHead(200, headers);
    fs.createReadStream(safePath).pipe(res);
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Vibing Tyles listening on http://localhost:${PORT}`);
});
