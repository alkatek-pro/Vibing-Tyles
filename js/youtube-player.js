// YouTube URL parsing, oEmbed metadata lookup, direct search, automatic BPM detection,
// IFrame Player API wrapper, and musical phrase-structured 4-difficulty chart generator.

import { sanitizeChartPlayability, buildSlidePath } from './storage.js';
import { detectBpmFromAudioArrayBuffer } from './audio-analyzer.js';

export function getApiBaseUrl() {
  try {
    const fromWin = typeof window !== 'undefined' && typeof window.MTS_API_BASE === 'string' ? window.MTS_API_BASE : '';
    const fromStorage = typeof localStorage !== 'undefined' ? (localStorage.getItem('mts_api_base') || '') : '';
    return (fromWin || fromStorage).trim().replace(/\/+$/, '');
  } catch {
    return '';
  }
}

export function parseYouTubeId(input) {
  if (!input) return null;
  const trimmed = input.trim();
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) {
    const looksLikePlainWord = /^[A-Za-z][a-z]{10}$/.test(trimmed) || /^[A-Z]{11}$/.test(trimmed);
    if (!looksLikePlainWord) return trimmed;
  }

  try {
    const url = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
    const host = url.hostname.replace(/^www\./, '').replace(/^m\./, '');

    if (host === 'youtu.be') {
      const id = url.pathname.split('/').filter(Boolean)[0];
      return id && /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
    }
    if (host === 'youtube.com' || host === 'music.youtube.com' || host === 'youtube-nocookie.com') {
      const v = url.searchParams.get('v');
      if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v;
      const parts = url.pathname.split('/').filter(Boolean);
      const idx = parts.findIndex((p) => ['embed', 'shorts', 'live', 'v'].includes(p));
      if (idx !== -1 && parts[idx + 1] && /^[a-zA-Z0-9_-]{11}$/.test(parts[idx + 1])) {
        return parts[idx + 1];
      }
    }
  } catch {
    // Fallback regex
    const match = trimmed.match(/(?:v=|youtu\.be\/|shorts\/|embed\/|live\/|v\/)([a-zA-Z0-9_-]{11})/);
    if (match) return match[1];
  }
  return null;
}

export function getYouTubeThumb(videoId) {
  return `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
}

export async function fetchYouTubeMetadata(videoId) {
  const watchUrl = `https://www.youtube.com/watch?v=${videoId}`;
  const apiBase = getApiBaseUrl();
  // Try direct oEmbed first, then local/remote server proxy fallback
  const endpoints = [
    `https://www.youtube.com/oembed?url=${encodeURIComponent(watchUrl)}&format=json`,
    `${apiBase}/api/yt-oembed?id=${encodeURIComponent(videoId)}`,
  ];
  for (const ep of endpoints) {
    try {
      const res = await fetch(ep);
      if (res.ok) {
        const data = await res.json();
        return {
          title: data.title || `YouTube (${videoId})`,
          artist: data.author_name || 'YouTube',
          thumbnail: data.thumbnail_url || getYouTubeThumb(videoId),
        };
      }
    } catch {
      // continue to fallback
    }
  }
  return {
    title: `Canción de YouTube (${videoId})`,
    artist: 'YouTube',
    thumbnail: getYouTubeThumb(videoId),
  };
}

export async function searchYouTubeVideos(query, { signal } = {}) {
  const q = String(query || '').trim();
  if (!q) return [];
  const apiBase = getApiBaseUrl();
  if (typeof window !== 'undefined' && window.location.protocol === 'file:' && !apiBase) {
    throw new Error('La búsqueda directa en YouTube requiere ejecutar "node server.js" y abrir http://localhost:3000 (o configurar un backend).');
  }

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  let lastError = null;

  for (let attempt = 0; attempt < 2; attempt++) {
    if (signal?.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }
    const ctrl = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      ctrl.abort();
    }, 10000);
    const onCallerAbort = () => ctrl.abort();
    if (signal) signal.addEventListener('abort', onCallerAbort, { once: true });

    try {
      const res = await fetch(`${apiBase}/api/yt-search?q=${encodeURIComponent(q)}`, {
        signal: ctrl.signal,
      });
      clearTimeout(timer);
      if (signal) signal.removeEventListener('abort', onCallerAbort);

      if (res.status === 404) {
        throw new Error('El servidor local está desactualizado o no es "node server.js". Reinicia "node server.js" en la terminal y recarga la página.');
      }
      if (!res.ok) {
        let serverErr = '';
        try {
          const errJson = await res.json();
          serverErr = errJson.detail || errJson.error || '';
        } catch {}
        const msg = serverErr
          ? `No se pudo buscar en YouTube (${serverErr}).`
          : 'No se pudo buscar en YouTube desde el servidor local.';
        if (res.status >= 500 && attempt === 0) {
          lastError = new Error(msg);
          await sleep(350);
          continue;
        }
        throw new Error(msg);
      }
      const data = await res.json();
      return Array.isArray(data.results) ? data.results : [];
    } catch (err) {
      clearTimeout(timer);
      if (signal) signal.removeEventListener('abort', onCallerAbort);
      if (signal?.aborted) {
        throw err?.name === 'AbortError' ? err : new DOMException('Aborted', 'AbortError');
      }
      if (err?.message?.includes('desactualizado')) throw err;
      lastError = timedOut ? new Error('Tiempo de espera agotado al buscar en YouTube.') : err;
      if (attempt === 0) {
        await sleep(350);
        continue;
      }
      throw lastError;
    }
  }
  throw lastError || new Error('No se pudo buscar en YouTube.');
}

function normalizeBpmForTitle(bpm, title = '', artist = '') {
  let val = Number(bpm) || 120;
  const t = `${title} ${artist}`.toLowerCase();
  const isFastGenre = /dnb|drum\s*&?\s*bass|nightcore|speed\s*up|sped\s*up|hardstyle|phonk|happy\s*hardcore|metal|eurobeat/i.test(t);
  while (val > 0 && val < 74) val *= 2;
  while (val > 168 && !isFastGenre) val = Math.round(val / 2);
  return Math.max(65, Math.min(195, Math.round(val)));
}

export async function autoDetectYouTubeBpm({ title = '', artist = '' } = {}) {
  const fallbackBpm = guessBpmFromTitle(title, artist);
  const apiBase = getApiBaseUrl();
  if (typeof window !== 'undefined' && window.location.protocol === 'file:' && !apiBase) {
    return { bpm: fallbackBpm, beatOffset: 0, source: 'heuristic', detail: '' };
  }
  try {
    const res = await fetch(
      `${apiBase}/api/auto-bpm?title=${encodeURIComponent(title)}&artist=${encodeURIComponent(artist)}`
    );
    if (!res.ok) throw new Error('auto-bpm failed');
    const data = await res.json();
    const matchDetail = data.matchedTitle
      ? `${data.matchedArtist ? `${data.matchedArtist} — ` : ''}${data.matchedTitle}`
      : '';

    if (typeof data.bpm === 'number' && data.bpm >= 45 && data.bpm <= 240) {
      return {
        bpm: normalizeBpmForTitle(data.bpm, title, artist),
        beatOffset: 0,
        source: 'studio',
        detail: matchDetail,
      };
    }

    if (data.previewUrl) {
      const audioRes = await fetch(`${apiBase}/api/audio-preview?url=${encodeURIComponent(data.previewUrl)}`);
      if (audioRes.ok) {
        const buf = await audioRes.arrayBuffer();
        const dsp = await detectBpmFromAudioArrayBuffer(buf);
        const clamped = normalizeBpmForTitle(dsp.bpm || fallbackBpm, title, artist);
        return {
          bpm: clamped,
          beatOffset: dsp.beatPhase || 0,
          source: 'audio-dsp',
          detail: matchDetail,
        };
      }
    }
  } catch {
    // Fall back cleanly to title/artist heuristic
  }
  return { bpm: fallbackBpm, beatOffset: 0, source: 'heuristic', detail: '' };
}

// Wait for the official YouTube IFrame API to be ready (with dynamic script injection & non-sticky timeout)
let ytApiReadyPromise = null;

export function waitForYouTubeAPI(timeoutMs = 8000) {
  if (window.YT && window.YT.Player) {
    return Promise.resolve(window.YT);
  }
  if (!ytApiReadyPromise) {
    ytApiReadyPromise = new Promise((resolve, reject) => {
      let settled = false;

      // Dynamically inject script if missing or previously failed
      const existing = document.querySelector('script[src*="youtube.com/iframe_api"]');
      if (existing && existing.dataset.ytFailed === '1') {
        existing.remove();
      }
      if (!document.querySelector('script[src*="youtube.com/iframe_api"]')) {
        const s = document.createElement('script');
        s.src = 'https://www.youtube.com/iframe_api';
        s.async = true;
        s.onerror = () => {
          s.dataset.ytFailed = '1';
          if (!settled) {
            settled = true;
            clearTimeout(timer);
            clearInterval(poll);
            ytApiReadyPromise = null;
            reject(new Error('YT_API_BLOCKED'));
          }
        };
        document.head.appendChild(s);
      }

      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          clearInterval(poll);
          ytApiReadyPromise = null; // allow retry later
          reject(new Error('YT_API_TIMEOUT'));
        }
      }, timeoutMs);

      const finish = () => {
        if (!settled && window.YT && window.YT.Player) {
          settled = true;
          clearTimeout(timer);
          clearInterval(poll);
          resolve(window.YT);
        }
      };

      const prevCb = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        if (typeof prevCb === 'function') prevCb();
        finish();
      };

      const poll = setInterval(finish, 120);
    });
  }
  return ytApiReadyPromise;
}

/**
 * Direct Embed Fallback Player for when youtube.com/iframe_api is blocked or slow.
 * Mounts a standard youtube.com iframe and communicates via YouTube's postMessage bridge
 * with monotonic interpolation only while actively playing.
 */
export class DirectYouTubeEmbed {
  constructor(container, { videoId, startOffset = 0, volume = 85, onStateChange = null, onDuration = null, onError = null }) {
    this.container = container;
    this.videoId = videoId;
    this.startOffset = Math.max(0, Math.floor(startOffset || 0));
    this.volume = volume;
    this.onStateChange = onStateChange;
    this.onDuration = onDuration;
    this.onError = onError;

    this.iframe = null;
    this.playing = false;
    this.playerState = -1;
    this.isReady = false;
    this.pendingPlay = false;
    this.listeningTimer = null;
    this.currentTime = this.startOffset;
    this.duration = 0;
    this.lastSyncPerf = performance.now();

    this._onMessage = (ev) => this._handleMessage(ev);
    window.addEventListener('message', this._onMessage);
    this._mount(false);
  }

  _buildUrl(autoplay) {
    const params = new URLSearchParams({
      autoplay: autoplay ? '1' : '0',
      controls: '1',
      rel: '0',
      modestbranding: '1',
      playsinline: '1',
      enablejsapi: '1',
      start: String(this.startOffset),
    });
    if (window.location.origin && window.location.origin.startsWith('http')) {
      params.set('origin', window.location.origin);
    }
    return `https://www.youtube.com/embed/${encodeURIComponent(this.videoId)}?${params.toString()}`;
  }

  _mount(autoplay) {
    clearInterval(this.listeningTimer);
    this.listeningTimer = null;
    this.isReady = false;
    this.container.innerHTML = '';
    const iframe = document.createElement('iframe');
    iframe.src = this._buildUrl(autoplay);
    iframe.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    iframe.setAttribute('allowfullscreen', '');
    iframe.referrerPolicy = 'strict-origin-when-cross-origin';
    iframe.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;border:0;';
    iframe.addEventListener('load', () => {
      // Retry subscribing to YouTube postMessage events until acknowledged
      let attempts = 0;
      const sendListening = () => {
        if (this.isReady || !this.iframe?.contentWindow || attempts >= 25) {
          clearInterval(this.listeningTimer);
          this.listeningTimer = null;
          return;
        }
        attempts++;
        try {
          this.iframe.contentWindow.postMessage(
            JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }),
            '*'
          );
        } catch {}
      };
      sendListening();
      this.listeningTimer = setInterval(sendListening, 250);
    });
    this.container.appendChild(iframe);
    this.iframe = iframe;
  }

  _post(func, args = []) {
    if (!this.iframe?.contentWindow) return;
    try {
      this.iframe.contentWindow.postMessage(
        JSON.stringify({ event: 'command', func, args }),
        '*'
      );
    } catch {}
  }

  _markReady() {
    if (this.isReady) return;
    this.isReady = true;
    clearInterval(this.listeningTimer);
    this.listeningTimer = null;
    if (this.pendingPlay) {
      this._post('unMute');
      this._post('setVolume', [this.volume]);
      this._post('playVideo');
    }
  }

  _handleMessage(ev) {
    if (!this.iframe?.contentWindow || ev.source !== this.iframe.contentWindow) return;
    let host = '';
    try {
      host = ev.origin ? new URL(ev.origin).hostname : '';
    } catch {
      return;
    }
    if (!/youtube(-nocookie)?\.com$/.test(host)) return;

    let data = ev.data;
    if (typeof data === 'string') {
      try { data = JSON.parse(data); } catch { return; }
    }
    if (!data || typeof data !== 'object') return;

    if (data.event === 'onReady') {
      this._markReady();
      return;
    }

    if ((data.event === 'initialDelivery' || data.event === 'infoDelivery') && data.info) {
      this._markReady();
      if (typeof data.info.currentTime === 'number') {
        this.currentTime = data.info.currentTime;
        this.lastSyncPerf = performance.now();
      }
      if (typeof data.info.duration === 'number' && data.info.duration > 5) {
        this.duration = data.info.duration;
        this.onDuration?.(this.duration);
      }
      if (typeof data.info.playerState === 'number') {
        this.playerState = data.info.playerState;
        this.playing = this.playerState === 1;
        this.onStateChange?.(this.playerState);
      }
      return;
    }

    if (data.event === 'onStateChange' && typeof data.info === 'number') {
      this._markReady();
      this.playerState = data.info;
      this.playing = this.playerState === 1;
      this.onStateChange?.(this.playerState);
      return;
    }

    if (data.event === 'onError') {
      this._markReady();
      this.onError?.(Number(data.info));
    }
  }

  getPlayerState() {
    return this.playerState;
  }

  unMute() {
    this._post('unMute');
  }

  playVideo() {
    this.pendingPlay = true;
    this.playing = true;
    this.lastSyncPerf = performance.now();
    this._post('unMute');
    this._post('setVolume', [this.volume]);
    this._post('playVideo');
  }

  pauseVideo() {
    this.pendingPlay = false;
    this.playing = false;
    this._post('pauseVideo');
  }

  seekTo(seconds) {
    this.currentTime = Math.max(0, Number(seconds) || 0);
    this.lastSyncPerf = performance.now();
    this._post('seekTo', [this.currentTime, true]);
  }

  setVolume(vol) {
    this.volume = Math.max(0, Math.min(100, Math.round(vol)));
    this._post('setVolume', [this.volume]);
  }

  getCurrentTime() {
    if (this.playerState !== 1) return this.currentTime;
    return this.currentTime + (performance.now() - this.lastSyncPerf) / 1000;
  }

  getDuration() {
    return this.duration;
  }

  destroy() {
    clearInterval(this.listeningTimer);
    this.listeningTimer = null;
    window.removeEventListener('message', this._onMessage);
    if (this.container) this.container.innerHTML = '';
    this.iframe = null;
  }
}

// Heuristic BPM suggestion from song title & artist keywords (user can override with Tap BPM or slider)
export function guessBpmFromTitle(title = '', artist = '') {
  const t = `${title} ${artist}`.toLowerCase();
  if (/dnb|drum\s*&?\s*bass|nightcore|speed\s*up|sped\s*up|hardstyle|phonk|happy\s*hardcore/.test(t)) return 162;
  if (/dubstep|trap|metal|rock|punk|eurobeat|hyperpop|anime|j-?pop|vocaloid|\bopening\b|\bop\b/.test(t)) return 142;
  if (/edm|house|techno|dance|electro|club|remix|k-?pop|synthwave|retrowave|disco|funk/.test(t)) return 126;
  if (/cumbia|salsa|merengue|tropical|\bpop\b|indie/.test(t)) return 114;
  if (/hip-?hop|\brap\b|r&b|rnb|reggaeton|perreo|dembow|latin|bachata|urbano/.test(t)) return 96;
  if (/lo-?fi|chill|ballad|balada|ac[uú]stic|acoustic|piano|sad|slow|waltz|vals|ambient|cl[aá]sic|classical/.test(t)) return 86;
  return 120;
}

// Seeded PRNG so every YouTube video ID generates a consistent, replayable musical beatmap
function createSeededRng(seedStr) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return () => {
    h += 0x6D2B79F5;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generate musical, phrase-structured 4-difficulty beatmaps for a YouTube track
 * synchronized to its BPM, beat phase (beatOffset), duration, and optional start offset.
 */
export function generateYouTubeCharts({ videoId, bpm = 120, duration = 180, startOffset = 0, beatOffset = 0 }) {
  const safeDuration = Math.max(20, Math.min(600, Number(duration) || 180));
  const safeBpm = Math.max(65, Math.min(195, Number(bpm) || 120));
  const spb = 60 / safeBpm;
  const startSec = Math.max(0, Number(startOffset) || 0);
  const safeBeatOffset = Number(beatOffset) || 0;
  const playableEnd = Math.max(startSec + 12, safeDuration - 1.5);

  // Align the musical bar grid to the captured beat phase (or startSec phase if none)
  const minFirstBeat = startSec + Math.max(0.55, spb * 0.85);
  const beatPhase = safeBeatOffset > 0
    ? ((safeBeatOffset % spb) + spb) % spb
    : ((startSec % spb) + spb) % spb;
  const k0 = Math.ceil((minFirstBeat - beatPhase - 1e-6) / spb);
  const firstBeatSec = beatPhase + Math.max(0, k0) * spb;

  // Beat-locked 4-beat phrase bank: [beatOffset, holdBeats, allowChord]
  const phraseBank = {
    easy: {
      0: [
        [ [0, 1.0], [2, 1.0] ],
        [ [0, 0], [1, 0], [2, 1.0] ],
        [ [0, 1.2], [2, 0], [3, 0] ],
      ],
      1: [
        [ [0, 0], [1, 0], [2, 0], [3, 0] ],
        [ [0, 0.9], [1.5, 0], [2, 0], [3, 0] ],
        [ [0, 0], [1, 0], [2, 0.9], [3.5, 0] ],
      ],
      2: [
        [ [0, 0], [1, 0], [2, 0], [3, 0] ],
        [ [0, 0], [1, 0], [2, 0], [2.5, 0], [3, 0] ],
        [ [0, 0], [0.5, 0], [1, 0], [2, 0], [3, 0] ],
      ],
    },
    medium: {
      0: [
        [ [0, 0.9], [1, 0], [2, 0.9], [3, 0] ],
        [ [0, 0], [1, 0.85], [2, 0], [3, 0] ],
        [ [0, 0.9], [1.5, 0], [2, 0], [3, 0.8] ],
      ],
      1: [
        [ [0, 0, true], [1, 0], [1.5, 0], [2, 0], [3, 0], [3.5, 0] ],
        [ [0, 0], [0.5, 0], [1, 0], [2, 0.85], [3, 0], [3.5, 0] ],
        [ [0, 0], [1, 0], [1.5, 0], [2, 0, true], [2.5, 0], [3, 0] ],
      ],
      2: [
        [ [0, 0, true], [0.5, 0], [1, 0], [1.5, 0], [2, 0], [2.5, 0], [3, 0.75] ],
        [ [0, 0, true], [0.5, 0], [1, 0], [1.5, 0], [2, 0, true], [2.5, 0], [3, 0], [3.5, 0] ],
        [ [0, 0], [0.5, 0], [1, 0, true], [1.5, 0], [2, 0], [2.5, 0], [3, 0], [3.5, 0] ],
      ],
    },
    hard: {
      0: [
        [ [0, 0.8], [1, 0], [1.5, 0], [2, 0], [2.5, 0], [3, 0], [3.5, 0] ],
        [ [0, 0], [1, 0], [1.5, 0], [2, 0.75], [3, 0], [3.5, 0] ],
        [ [0, 0, true], [0.5, 0], [1, 0], [2, 0], [2.5, 0.7], [3.5, 0] ],
      ],
      1: [
        [ [0, 0, true], [0.5, 0], [1, 0], [1.5, 0], [2, 0.65], [3, 0], [3.5, 0] ],
        [ [0, 0, true], [0.5, 0], [1, 0], [1.5, 0], [2, 0, true], [2.5, 0], [3, 0], [3.5, 0] ],
        [ [0, 0], [0.5, 0], [1, 0, true], [1.5, 0], [2, 0], [2.5, 0], [3, 0.6], [3.5, 0] ],
      ],
      2: [
        [ [0, 0, true], [0.5, 0], [0.75, 0], [1, 0], [1.5, 0], [2, 0, true], [2.5, 0], [2.75, 0], [3, 0], [3.25, 0], [3.5, 0] ],
        [ [0, 0, true], [0.25, 0], [0.5, 0], [1, 0], [1.5, 0, true], [1.75, 0], [2, 0], [2.5, 0], [3, 0, true], [3.25, 0], [3.5, 0], [3.75, 0] ],
        [ [0, 0, true], [0.5, 0], [1, 0], [1.25, 0], [1.5, 0], [1.75, 0], [2, 0, true], [2.5, 0], [3, 0], [3.25, 0], [3.5, 0] ],
      ],
    },
    extreme: {
      0: [
        [ [0, 0], [0.5, 0], [1, 0], [1.5, 0], [2, 0.6], [2.75, 0], [3, 0], [3.5, 0] ],
        [ [0, 0, true], [0.5, 0], [1, 0], [1.5, 0], [2, 0], [2.5, 0.55], [3, 0], [3.5, 0] ],
        [ [0, 0], [0.5, 0], [1, 0], [1.5, 0], [2, 0, true], [2.5, 0], [3, 0], [3.5, 0] ],
      ],
      1: [
        [ [0, 0, true], [0.5, 0], [0.75, 0], [1, 0], [1.5, 0], [2, 0, true], [2.5, 0], [3, 0], [3.5, 0] ],
        [ [0, 0, true], [0.5, 0], [1, 0], [1.25, 0], [1.5, 0, true], [2, 0], [2.5, 0], [3, 0], [3.5, 0], [3.75, 0] ],
        [ [0, 0, true], [0.5, 0], [0.75, 0], [1, 0], [1.5, 0], [1.75, 0], [2, 0, true], [2.5, 0], [3, 0], [3.5, 0] ],
      ],
      2: [
        [
          [0, 0, true], [0.25, 0], [0.5, 0], [0.75, 0],
          [1, 0], [1.25, 0], [1.5, 0, true], [1.75, 0],
          [2, 0, true], [2.25, 0], [2.5, 0], [2.75, 0],
          [3, 0], [3.25, 0], [3.5, 0], [3.75, 0],
        ],
        [
          [0, 0, true], [0.25, 0], [0.5, 0], [0.75, 0],
          [1, 0, true], [1.5, 0], [1.75, 0],
          [2, 0], [2.25, 0], [2.5, 0, true], [2.75, 0],
          [3, 0, true], [3.25, 0], [3.5, 0], [3.75, 0],
        ],
        [
          [0, 0, true], [0.25, 0], [0.5, 0], [0.75, 0],
          [1, 0], [1.25, 0], [1.5, 0], [1.75, 0],
          [2, 0, true], [2.25, 0], [2.5, 0], [2.75, 0],
          [3, 0, true], [3.25, 0], [3.5, 0], [3.75, 0],
        ],
      ],
    },
  };

  const charts = {};

  for (const diff of ['easy', 'medium', 'hard', 'extreme']) {
    const rng = createSeededRng(`${videoId}::${diff}::${safeBpm}`);
    const notes = [];
    const laneBusyUntil = [-1, -1, -1, -1];

    // Musical 8-bar structural map (Intro -> Verse -> Pre -> Chorus -> Verse2 -> Drop/Bridge -> Final Chorus -> Outro)
    const totalBeats = Math.floor((playableEnd - firstBeatSec) / spb);
    let prevLane = Math.floor(rng() * 4);
    let motifDir = rng() > 0.5 ? 1 : -1;

    // Dedicated Start Tile anchored right at startSec so YouTube playback starts in lockstep
    const startTime = Number(startSec.toFixed(3));
    notes.push({
      time: startTime,
      lane: prevLane,
      duration: 0,
      isChord: false,
      isStart: true,
    });
    laneBusyUntil[prevLane] = startTime;

    const pickNextLane = (energy, isFast, barBeatOff) => {
      const r = rng();
      if (isFast) {
        // Flowing staircases & trills avoid awkward rapid wide jumps
        if (r < 0.72) {
          let next = prevLane + motifDir;
          if (next < 0 || next > 3) {
            motifDir *= -1;
            next = prevLane + motifDir;
          }
          return next;
        }
        // Clean adjacent bounce
        return (prevLane + (prevLane <= 1 ? 1 : -1) + 4) % 4;
      }
      // Strong downbeat anchor or smooth melodic contour
      if (barBeatOff === 0 && energy === 2 && r < 0.35) {
        return (prevLane + 2) % 4;
      }
      if (r < 0.44) {
        let next = prevLane + motifDir;
        if (next < 0 || next > 3) {
          motifDir *= -1;
          next = prevLane + motifDir;
        }
        return next;
      }
      if (r < 0.78) return (prevLane + 1) % 4;
      return (prevLane + 3) % 4;
    };

    let lastTime = -1;
    let lastSlideBar = -10;
    for (let bar = 0; bar * 4 < totalBeats; bar++) {
      // Determine section energy across the song arc
      const progress = (bar * 4) / Math.max(1, totalBeats);
      let energy = 1;
      if (progress < 0.08 || progress > 0.92) energy = 0;
      else if ((progress >= 0.24 && progress <= 0.48) || (progress >= 0.66 && progress <= 0.90)) energy = 2;
      else if (bar % 8 === 7) energy = 2; // Pre-chorus build

      if (bar % 4 === 0 && rng() < 0.55) motifDir *= -1;

      // Exclusive climax/bridge diagonal or zig-zag spotlight ribbon
      const wantsSlider =
        bar >= 3 &&
        bar - lastSlideBar >= 6 &&
        (energy === 2 || bar % 8 === 7) &&
        (bar % 8 === 7 || rng() < 0.45);
      const slideTime = Number((firstBeatSec + bar * 4 * spb).toFixed(3));
      const slideDur = Number(Math.min(Math.max(0.75, (diff === 'easy' ? 2.0 : 2.5) * spb), 1.95).toFixed(3));

      if (
        wantsSlider &&
        slideTime + slideDur < playableEnd - 0.6 &&
        slideTime >= laneBusyUntil[prevLane] + 0.1
      ) {
        const kind =
          diff === 'easy'
            ? 'diag'
            : diff === 'medium'
              ? (bar % 2 === 0 ? 'diag' : 'zigzag')
              : ['zigzag', 'wave', 'diag'][bar % 3];
        const slidePath = buildSlidePath(prevLane, kind, motifDir);
        notes.push({
          time: slideTime,
          lane: prevLane,
          duration: slideDur,
          isChord: false,
          slidePath,
        });
        const endUntil = slideTime + slideDur + 0.16;
        for (let l = 0; l < 4; l++) laneBusyUntil[l] = Math.max(laneBusyUntil[l], endUntil);
        prevLane = slidePath[slidePath.length - 1].lane;
        lastTime = slideTime + slideDur;
        lastSlideBar = bar;
        continue;
      }

      const bank = phraseBank[diff][energy];
      // Phrase structure: A -> A' -> A -> Fill/Cadence (or seeded variation)
      const barInPhrase = bar % 4;
      let patIdx = 0;
      if (barInPhrase === 1) patIdx = 1 % bank.length;
      else if (barInPhrase === 3 || bar % 8 === 7) patIdx = 2 % bank.length;
      else if (barInPhrase === 2 && rng() < 0.3) patIdx = 1 % bank.length;
      const pat = bank[patIdx];

      for (let i = 0; i < pat.length; i++) {
        const [beatOff, holdBeats, allowChord] = pat[i];
        // On hard/extreme, keep 16th subdivisions focused on phrase cadences & climax fills
        if ((diff === 'hard' || diff === 'extreme') && (beatOff * 4) % 2 !== 0 && energy < 2 && barInPhrase !== 3) {
          continue;
        }
        const beatPos = bar * 4 + beatOff;
        const time = Number((firstBeatSec + beatPos * spb).toFixed(3));
        if (time >= playableEnd) break;

        // Occasional subtle musical breathing rest on easy/medium
        if (diff === 'easy' && energy < 2 && i > 0 && rng() < 0.14) continue;

        const isFast = lastTime > 0 && time - lastTime < spb * 0.45;
        let lane = pickNextLane(energy, isFast, beatOff);

        // Make sure lane isn't occupied by an active hold tile
        if (time < laneBusyUntil[lane] + 0.08) {
          let found = -1;
          for (let k = 1; k <= 3; k++) {
            const cand = (lane + k) % 4;
            if (time >= laneBusyUntil[cand] + 0.08) { found = cand; break; }
          }
          if (found === -1) continue;
          lane = found;
        }

        const holdDur = holdBeats > 0 ? Number(Math.min(holdBeats * spb, 1.8).toFixed(3)) : 0;
        const tile = {
          time,
          lane,
          duration: holdDur >= 0.24 ? holdDur : 0,
          isChord: false,
        };
        notes.push(tile);
        laneBusyUntil[lane] = time + tile.duration;
        prevLane = lane;
        lastTime = time;

        // Add double chord on accented beats
        if (allowChord && tile.duration === 0 && bar > 0) {
          const chordChance = diff === 'medium' ? 0.22 : diff === 'hard' ? 0.52 : 0.72;
          if (rng() < chordChance) {
            const secondLane = (lane + (rng() > 0.4 ? 2 : 1)) % 4;
            if (time >= laneBusyUntil[secondLane] + 0.08) {
              tile.isChord = true;
              notes.push({
                time,
                lane: secondLane,
                duration: 0,
                isChord: true,
              });
              laneBusyUntil[secondLane] = time;
            }
          }
        }
      }
    }

    charts[diff] = sanitizeChartPlayability(notes, diff);
  }

  return charts;
}
