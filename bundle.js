(function() {
"use strict";

// ===== js/storage.js =====
// Persistence layer: IndexedDB for custom songs & local audio blobs, localStorage for scores & settings

const DB_NAME = 'MagicTilesStudioDB';
const DB_VERSION = 1;
const STORE_SONGS = 'custom_songs';
const STORE_BLOBS = 'audio_blobs';

const KEY_RECORDS = 'mts_records_v1';
const KEY_SETTINGS = 'mts_settings_v1';
const DEFAULT_SETTINGS = {
  keys: ['KeyD', 'KeyF', 'KeyJ', 'KeyK'],
  keyLabels: ['D', 'F', 'J', 'K'],
  musicVolume: 0.85,
  sfxVolume: 0.6,
  syncOffsetMs: 0,
  showKeyLabels: true,
  ruleset: 'classic', // 'classic' | 'lives' | 'practice'
  theme: 'sky',
};
const APP_THEMES = [
  {
    id: 'sky',
    name: 'Cielo Clásico',
    description: 'Estilo luminoso Vibing Tyles en azul zafiro y cerámica blanca.',
    swatches: ['#f2f6fb', '#0b84f3', '#0b1220'],
    canvas: {
      bgTop: '#7ec8ff',
      bgMid: '#c6e7ff',
      bgBot: '#eef8ff',
      feverTop: '#38bdf8',
      feverMid: '#e0f2fe',
      feverBot: '#fef3c7',
      glowRgb: '14, 165, 233',
      dividerColor: 'rgba(255, 255, 255, 0.75)',
      barColor: 'rgba(255, 255, 255, 0.25)',
      tileStops: ['#1e293b', '#0b1220', '#070c16', '#162338'],
      tileBorder: 'rgba(255, 255, 255, 0.16)',
      chordBorder: 'rgba(56, 189, 248, 0.65)',
      hitLineColor: 'rgba(2, 132, 199, 0.72)',
      hitLineFever: 'rgba(245, 158, 11, 0.85)',
      keyTop: 'rgba(255, 255, 255, 0.78)',
      keyBot: 'rgba(235, 246, 255, 0.92)',
      keyPressedTop: 'rgba(14, 165, 233, 0.34)',
      keyPressedBot: 'rgba(2, 132, 199, 0.14)',
      keyCapBg: '#ffffff',
      keyCapBorder: 'rgba(15, 27, 45, 0.14)',
      keyCapText: '#334155',
      startTop: '#0ea5e9',
      startBot: '#0369a1',
    },
  },
  {
    id: 'midnight',
    name: 'Neón Nocturno',
    description: 'Modo oscuro eléctrico con acentos cian, violeta y teclas neón.',
    swatches: ['#0b1021', '#38bdf8', '#a855f7'],
    canvas: {
      bgTop: '#090d1f',
      bgMid: '#131c3d',
      bgBot: '#1d1438',
      feverTop: '#1e1b4b',
      feverMid: '#312e81',
      feverBot: '#4c1d95',
      glowRgb: '56, 189, 248',
      dividerColor: 'rgba(148, 163, 184, 0.24)',
      barColor: 'rgba(56, 189, 248, 0.24)',
      tileStops: ['#38bdf8', '#0284c7', '#1d4ed8', '#6d28d9'],
      tileBorder: 'rgba(186, 230, 253, 0.55)',
      chordBorder: 'rgba(232, 121, 249, 0.85)',
      hitLineColor: 'rgba(56, 189, 248, 0.85)',
      hitLineFever: 'rgba(232, 121, 249, 0.9)',
      keyTop: 'rgba(15, 23, 42, 0.82)',
      keyBot: 'rgba(10, 15, 34, 0.95)',
      keyPressedTop: 'rgba(56, 189, 248, 0.42)',
      keyPressedBot: 'rgba(168, 85, 247, 0.22)',
      keyCapBg: '#1e293b',
      keyCapBorder: 'rgba(56, 189, 248, 0.38)',
      keyCapText: '#e2e8f0',
      startTop: '#38bdf8',
      startBot: '#7c3aed',
    },
  },
  {
    id: 'sakura',
    name: 'Sakura Pop',
    description: 'Estética japonesa suave en rosa cerezo, coral y vino oscuro.',
    swatches: ['#fff1f6', '#ec4899', '#4a1230'],
    canvas: {
      bgTop: '#fbcfe8',
      bgMid: '#fce7f3',
      bgBot: '#fff5f8',
      feverTop: '#f472b6',
      feverMid: '#fbcfe8',
      feverBot: '#fef3c7',
      glowRgb: '236, 72, 153',
      dividerColor: 'rgba(255, 255, 255, 0.85)',
      barColor: 'rgba(236, 72, 153, 0.16)',
      tileStops: ['#6d1c45', '#4a102e', '#32081f', '#5c153a'],
      tileBorder: 'rgba(251, 207, 232, 0.32)',
      chordBorder: 'rgba(244, 114, 182, 0.85)',
      hitLineColor: 'rgba(219, 39, 119, 0.72)',
      hitLineFever: 'rgba(245, 158, 11, 0.85)',
      keyTop: 'rgba(255, 255, 255, 0.82)',
      keyBot: 'rgba(253, 242, 248, 0.94)',
      keyPressedTop: 'rgba(236, 72, 153, 0.34)',
      keyPressedBot: 'rgba(219, 39, 119, 0.14)',
      keyCapBg: '#ffffff',
      keyCapBorder: 'rgba(190, 24, 93, 0.18)',
      keyCapText: '#831843',
      startTop: '#ec4899',
      startBot: '#be185d',
    },
  },
  {
    id: 'emerald',
    name: 'Esmeralda Synth',
    description: 'Verde menta y turquesa profundo con contraste limpio.',
    swatches: ['#ecfdf5', '#059669', '#062c22'],
    canvas: {
      bgTop: '#6ee7b7',
      bgMid: '#bbf7d0',
      bgBot: '#ecfdf5',
      feverTop: '#10b981',
      feverMid: '#a7f3d0',
      feverBot: '#fef3c7',
      glowRgb: '16, 185, 129',
      dividerColor: 'rgba(255, 255, 255, 0.78)',
      barColor: 'rgba(255, 255, 255, 0.28)',
      tileStops: ['#0f3d33', '#062820', '#041a15', '#0b342a'],
      tileBorder: 'rgba(167, 243, 208, 0.25)',
      chordBorder: 'rgba(52, 211, 153, 0.8)',
      hitLineColor: 'rgba(5, 150, 105, 0.78)',
      hitLineFever: 'rgba(245, 158, 11, 0.88)',
      keyTop: 'rgba(255, 255, 255, 0.8)',
      keyBot: 'rgba(236, 253, 245, 0.94)',
      keyPressedTop: 'rgba(16, 185, 129, 0.34)',
      keyPressedBot: 'rgba(5, 150, 105, 0.14)',
      keyCapBg: '#ffffff',
      keyCapBorder: 'rgba(6, 78, 59, 0.16)',
      keyCapText: '#064e3b',
      startTop: '#10b981',
      startBot: '#047857',
    },
  },
  {
    id: 'sunset',
    name: 'Atardecer Dorado',
    description: 'Cálido ámbar y coral sobre pista bronce intenso.',
    swatches: ['#fff7ed', '#f97316', '#3b1507'],
    canvas: {
      bgTop: '#fdba74',
      bgMid: '#fed7aa',
      bgBot: '#fff7ed',
      feverTop: '#f59e0b',
      feverMid: '#fde68a',
      feverBot: '#fef3c7',
      glowRgb: '249, 115, 22',
      dividerColor: 'rgba(255, 255, 255, 0.78)',
      barColor: 'rgba(255, 255, 255, 0.28)',
      tileStops: ['#5c2310', '#3b1408', '#240b04', '#4d1c0c'],
      tileBorder: 'rgba(254, 215, 170, 0.26)',
      chordBorder: 'rgba(251, 146, 60, 0.85)',
      hitLineColor: 'rgba(234, 88, 12, 0.78)',
      hitLineFever: 'rgba(245, 158, 11, 0.92)',
      keyTop: 'rgba(255, 255, 255, 0.8)',
      keyBot: 'rgba(255, 247, 237, 0.94)',
      keyPressedTop: 'rgba(249, 115, 22, 0.34)',
      keyPressedBot: 'rgba(234, 88, 12, 0.14)',
      keyCapBg: '#ffffff',
      keyCapBorder: 'rgba(124, 45, 18, 0.16)',
      keyCapText: '#7c2d12',
      startTop: '#f97316',
      startBot: '#c2410c',
    },
  },
  {
    id: 'amoled',
    name: 'Obsidiana AMOLED',
    description: 'Negro puro de alto contraste con teclas blancas y brillo oro.',
    swatches: ['#050507', '#f59e0b', '#f8fafc'],
    canvas: {
      bgTop: '#040406',
      bgMid: '#0a0b10',
      bgBot: '#11131c',
      feverTop: '#161207',
      feverMid: '#231b09',
      feverBot: '#18140d',
      glowRgb: '245, 158, 11',
      dividerColor: 'rgba(255, 255, 255, 0.15)',
      barColor: 'rgba(245, 158, 11, 0.22)',
      tileStops: ['#ffffff', '#e2e8f0', '#cbd5e1', '#f8fafc'],
      tileBorder: 'rgba(245, 158, 11, 0.5)',
      chordBorder: 'rgba(245, 158, 11, 0.95)',
      hitLineColor: 'rgba(245, 158, 11, 0.85)',
      hitLineFever: 'rgba(56, 189, 248, 0.9)',
      keyTop: 'rgba(18, 20, 28, 0.9)',
      keyBot: 'rgba(8, 9, 14, 0.96)',
      keyPressedTop: 'rgba(245, 158, 11, 0.4)',
      keyPressedBot: 'rgba(217, 119, 6, 0.18)',
      keyCapBg: '#181b24',
      keyCapBorder: 'rgba(255, 255, 255, 0.18)',
      keyCapText: '#f8fafc',
      startTop: '#f59e0b',
      startBot: '#b45309',
    },
  },
];
const DIFFICULTY_CONFIG = {
  easy: {
    id: 'easy',
    label: 'Fácil',
    shortLabel: 'FÁCIL',
    speedMult: 1.0,
    scrollPxPerSec: 470,
    windowPerfect: 0.068,
    windowGreat: 0.12,
    windowGood: 0.165,
    description: 'Velocidad suave, notas individuales bien espaciadas y ventana de acierto amplia.',
    scoreMult: 1.0,
  },
  medium: {
    id: 'medium',
    label: 'Medio',
    shortLabel: 'MEDIO',
    speedMult: 1.3,
    scrollPxPerSec: 615,
    windowPerfect: 0.055,
    windowGreat: 0.098,
    windowGood: 0.135,
    description: 'Ritmo clásico de Vibing Tyles con escaleras fluidas, notas largas y acordes suaves.',
    scoreMult: 1.25,
  },
  hard: {
    id: 'hard',
    label: 'Difícil',
    shortLabel: 'DIFÍCIL',
    speedMult: 1.65,
    scrollPxPerSec: 775,
    windowPerfect: 0.045,
    windowGreat: 0.082,
    windowGood: 0.112,
    description: 'Alta velocidad, síncopas rápidas, acordes dobles frecuentes y combinaciones de hold + toque.',
    scoreMult: 1.6,
  },
  extreme: {
    id: 'extreme',
    label: 'Extremo',
    shortLabel: 'EXTREMO',
    speedMult: 2.05,
    scrollPxPerSec: 960,
    windowPerfect: 0.036,
    windowGreat: 0.066,
    windowGood: 0.092,
    description: 'Desafío arcade vertiginoso con ráfagas en semicorcheas, dobles intensos y precisión profesional.',
    scoreMult: 2.1,
  },
};
const DIFFICULTY_ORDER = ['easy', 'medium', 'hard', 'extreme'];

let dbPromise = null;
const memorySongs = new Map();
const memoryBlobs = new Map();

function openDB() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    let settled = false;
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        reject(new Error('IndexedDB open timed out'));
      }
    }, 1200);

    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains(STORE_SONGS)) {
          db.createObjectStore(STORE_SONGS, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORE_BLOBS)) {
          db.createObjectStore(STORE_BLOBS, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          resolve(req.result);
        }
      };
      req.onerror = () => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          reject(req.error || new Error('IndexedDB error'));
        }
      };
      req.onblocked = () => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          reject(new Error('IndexedDB blocked'));
        }
      };
    } catch (err) {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        reject(err);
      }
    }
  });
  return dbPromise;
}
async function getAllCustomSongs() {
  try {
    const db = await openDB();
    const list = await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_SONGS, 'readonly');
      const req = tx.objectStore(STORE_SONGS).getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
    const merged = new Map();
    for (const s of list) merged.set(s.id, s);
    for (const [id, s] of memorySongs.entries()) merged.set(id, s);
    return [...merged.values()].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  } catch (err) {
    console.warn('IndexedDB unavailable, using memory store:', err);
    return [...memorySongs.values()].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  }
}
async function saveCustomSong(songMeta, audioBlob = null) {
  memorySongs.set(songMeta.id, songMeta);
  if (audioBlob) memoryBlobs.set(songMeta.id, audioBlob);
  try {
    const db = await openDB();
    await new Promise((resolve, reject) => {
      const stores = audioBlob ? [STORE_SONGS, STORE_BLOBS] : [STORE_SONGS];
      const tx = db.transaction(stores, 'readwrite');
      tx.objectStore(STORE_SONGS).put(songMeta);
      if (audioBlob) {
        tx.objectStore(STORE_BLOBS).put({ id: songMeta.id, blob: audioBlob });
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch (err) {
    console.warn('Saved song in session memory only:', err);
  }
}
async function getAudioBlob(songId) {
  if (memoryBlobs.has(songId)) return memoryBlobs.get(songId);
  try {
    const db = await openDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_BLOBS, 'readonly');
      const req = tx.objectStore(STORE_BLOBS).get(songId);
      req.onsuccess = () => resolve(req.result ? req.result.blob : null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}
async function deleteCustomSong(songId) {
  memorySongs.delete(songId);
  memoryBlobs.delete(songId);
  try {
    const db = await openDB();
    await new Promise((resolve, reject) => {
      const tx = db.transaction([STORE_SONGS, STORE_BLOBS], 'readwrite');
      tx.objectStore(STORE_SONGS).delete(songId);
      tx.objectStore(STORE_BLOBS).delete(songId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch (err) {
    console.warn('Deleted from session memory:', err);
  }
}
function loadSettings() {
  try {
    const raw = localStorage.getItem(KEY_SETTINGS);
    if (!raw) return { ...DEFAULT_SETTINGS, keys: [...DEFAULT_SETTINGS.keys], keyLabels: [...DEFAULT_SETTINGS.keyLabels] };
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      keys: Array.isArray(parsed.keys) && parsed.keys.length === 4 ? parsed.keys : [...DEFAULT_SETTINGS.keys],
      keyLabels: Array.isArray(parsed.keyLabels) && parsed.keyLabels.length === 4 ? parsed.keyLabels : [...DEFAULT_SETTINGS.keyLabels],
    };
  } catch {
    return { ...DEFAULT_SETTINGS, keys: [...DEFAULT_SETTINGS.keys], keyLabels: [...DEFAULT_SETTINGS.keyLabels] };
  }
}
function saveSettings(settings) {
  try {
    localStorage.setItem(KEY_SETTINGS, JSON.stringify(settings));
  } catch (err) {
    console.warn('Could not persist settings:', err);
  }
}
function loadAllRecords() {
  try {
    const raw = localStorage.getItem(KEY_RECORDS);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}
function getRecord(songId, diff) {
  const all = loadAllRecords();
  return all[`${songId}::${diff}`] || null;
}
function getBestSongStars(songId) {
  const all = loadAllRecords();
  let bestStars = 0;
  let bestCrown = false;
  for (const diff of DIFFICULTY_ORDER) {
    const rec = all[`${songId}::${diff}`];
    if (rec) {
      if ((rec.stars || 0) > bestStars) bestStars = rec.stars;
      if (rec.crown) bestCrown = true;
    }
  }
  return { stars: bestStars, crown: bestCrown };
}
function saveRecord(songId, diff, result) {
  const all = loadAllRecords();
  const key = `${songId}::${diff}`;
  const prev = all[key];
  const isNewBest = !prev || result.score > (prev.score || 0);

  all[key] = {
    score: Math.max(prev?.score || 0, result.score),
    accuracy: Math.max(prev?.accuracy || 0, result.accuracy),
    maxCombo: Math.max(prev?.maxCombo || 0, result.maxCombo),
    stars: Math.max(prev?.stars || 0, result.stars),
    crown: Boolean(prev?.crown || result.crown),
    updatedAt: Date.now(),
  };

  try {
    localStorage.setItem(KEY_RECORDS, JSON.stringify(all));
  } catch (err) {
    console.warn('Could not persist record:', err);
  }
  return isNewBest;
}

async function blobToDataUrl(blob) {
  if (!blob) return null;
  if (typeof FileReader !== 'undefined') {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(reader.error || new Error('FileReader error'));
      reader.readAsDataURL(blob);
    });
  }
  const ab = await blob.arrayBuffer();
  const base64 = Buffer.from(ab).toString('base64');
  const mime = blob.type || 'audio/mpeg';
  return `data:${mime};base64,${base64}`;
}

function dataUrlToBlob(dataUrl, fallbackMime = 'audio/mpeg') {
  const str = String(dataUrl || '');
  const commaIdx = str.indexOf(',');
  if (commaIdx === -1) return null;
  const header = str.slice(0, commaIdx);
  const b64 = str.slice(commaIdx + 1);
  const mimeMatch = header.match(/^data:([^;]+);base64$/i);
  const mime = mimeMatch ? mimeMatch[1] : fallbackMime;

  let bytes;
  if (typeof atob === 'function') {
    const bin = atob(b64);
    bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  } else {
    bytes = new Uint8Array(Buffer.from(b64, 'base64'));
  }
  return new Blob([bytes], { type: mime || fallbackMime });
}
async function exportLibraryBackup() {
  const customSongs = await getAllCustomSongs();
  const serializedSongs = [];
  for (const song of customSongs) {
    const entry = { ...song };
    if (song.source === 'local') {
      const blob = await getAudioBlob(song.id);
      if (blob) {
        entry.audioDataUrl = await blobToDataUrl(blob);
        entry.audioMime = blob.type || 'audio/mpeg';
      }
    }
    serializedSongs.push(entry);
  }
  return {
    format: 'vibing-tyles-backup',
    version: 1,
    exportedAt: new Date().toISOString(),
    songs: serializedSongs,
    records: loadAllRecords(),
  };
}
async function importLibraryBackup(payload) {
  if (!payload || typeof payload !== 'object' || !Array.isArray(payload.songs)) {
    throw new Error('El archivo no es una copia válida de Vibing Tyles.');
  }

  const existing = await getAllCustomSongs();
  const byId = new Map();
  const byYtVideoId = new Map();
  for (const s of existing) {
    byId.set(s.id, s);
    if (s.source === 'youtube' && s.videoId) byYtVideoId.set(s.videoId, s);
  }

  let added = 0;
  let updated = 0;
  let skipped = 0;
  let recordsMerged = 0;
  const idRemap = new Map();

  for (const raw of payload.songs) {
    if (!raw || typeof raw !== 'object') {
      skipped++;
      continue;
    }
    const validSource = raw.source === 'youtube' || raw.source === 'local';
    if (!validSource || !String(raw.title || '').trim()) {
      skipped++;
      continue;
    }
    if (raw.source === 'youtube' && !raw.videoId) {
      skipped++;
      continue;
    }

    let targetId = raw.id;
    let isUpdate = false;
    if (targetId && byId.has(targetId)) {
      isUpdate = true;
    } else if (raw.source === 'youtube' && byYtVideoId.has(raw.videoId)) {
      targetId = byYtVideoId.get(raw.videoId).id;
      isUpdate = true;
      if (raw.id && raw.id !== targetId) idRemap.set(raw.id, targetId);
    } else if (!targetId) {
      targetId = `${raw.source}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    }

    const { audioDataUrl, audioMime, ...cleanMeta } = raw;
    cleanMeta.id = targetId;

    let audioBlob = null;
    if (raw.source === 'local' && typeof audioDataUrl === 'string' && audioDataUrl.startsWith('data:')) {
      audioBlob = dataUrlToBlob(audioDataUrl, audioMime || 'audio/mpeg');
    }

    await saveCustomSong(cleanMeta, audioBlob);
    byId.set(targetId, cleanMeta);
    if (cleanMeta.source === 'youtube' && cleanMeta.videoId) {
      byYtVideoId.set(cleanMeta.videoId, cleanMeta);
    }
    if (isUpdate) updated++;
    else added++;
  }

  if (payload.records && typeof payload.records === 'object') {
    for (const [key, rec] of Object.entries(payload.records)) {
      const sep = key.lastIndexOf('::');
      if (sep <= 0 || !rec || typeof rec !== 'object') continue;
      let songId = key.slice(0, sep);
      const diff = key.slice(sep + 2);
      if (!songId || !DIFFICULTY_ORDER.includes(diff)) continue;
      songId = idRemap.get(songId) || songId;
      saveRecord(songId, diff, {
        score: Number(rec.score) || 0,
        accuracy: Number(rec.accuracy) || 0,
        maxCombo: Number(rec.maxCombo) || 0,
        stars: Number(rec.stars) || 0,
        crown: Boolean(rec.crown),
      });
      recordsMerged++;
    }
  }

  return {
    added,
    updated,
    skipped,
    recordsMerged,
    totalSongs: added + updated,
  };
}
function formatDuration(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const s = Math.floor(seconds);
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}
function formatKeyLabel(code) {
  if (!code) return '?';
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  const map = {
    Space: 'ESP',
    ArrowLeft: '←',
    ArrowRight: '→',
    ArrowUp: '↑',
    ArrowDown: '↓',
    Semicolon: ';',
    Comma: ',',
    Period: '.',
    Slash: '/',
  };
  return map[code] || code.slice(0, 3).toUpperCase();
}

/**
 * Build a Magic Tiles 3-style diagonal, zig-zag, or wave slider path across adjacent lanes.
 */
function buildSlidePath(startLane, kind = 'diag', dir = 1) {
  const lane = Math.max(0, Math.min(3, Math.round(Number(startLane) || 0)));
  let d = dir >= 0 ? 1 : -1;
  if (lane + d < 0 || lane + d > 3) d = -d;

  if (kind === 'diag') {
    if (lane + 2 * d >= 0 && lane + 2 * d <= 3) {
      return [
        { t: 0, lane },
        { t: 0.5, lane: lane + d },
        { t: 1, lane: lane + 2 * d },
      ];
    }
    return [
      { t: 0, lane },
      { t: 1, lane: lane + d },
    ];
  }

  if (kind === 'wave') {
    if (lane + 2 * d >= 0 && lane + 2 * d <= 3) {
      return [
        { t: 0, lane },
        { t: 0.34, lane: lane + d },
        { t: 0.68, lane: lane + 2 * d },
        { t: 1, lane: lane + d },
      ];
    }
    return [
      { t: 0, lane },
      { t: 0.5, lane: lane + d },
      { t: 1, lane },
    ];
  }

  // Default 'zigzag'
  return [
    { t: 0, lane },
    { t: 0.5, lane: lane + d },
    { t: 1, lane },
  ];
}

function normalizeSlidePath(rawPath, startLane, duration) {
  if (!Array.isArray(rawPath) || rawPath.length < 2 || duration < 0.45) return null;
  const pts = rawPath
    .map((wp) => ({
      t: Math.max(0, Math.min(1, Number(wp?.t) || 0)),
      lane: Math.max(0, Math.min(3, Math.round(Number(wp?.lane) || 0))),
    }))
    .sort((a, b) => a.t - b.t);
  pts[0].t = 0;
  pts[0].lane = startLane;
  pts[pts.length - 1].t = 1;
  return pts;
}

/**
 * Sanitize any chart so tiles never visually overlap, chords have extra breathing room,
 * same-lane notes keep safe spacing, hold tiles finish cleanly, and exclusive slide ribbons
 * have full spotlight clearance across lanes.
 */
function sanitizeChartPlayability(rawNotes, difficulty = 'medium') {
  if (!Array.isArray(rawNotes) || rawNotes.length === 0) return [];

  const rules = {
    easy:    { minGlobalGap: 0.36,  sameLaneGap: 0.40,  maxChord: 1 },
    medium:  { minGlobalGap: 0.25,  sameLaneGap: 0.28,  maxChord: 2 },
    hard:    { minGlobalGap: 0.185, sameLaneGap: 0.22,  maxChord: 2 },
    extreme: { minGlobalGap: 0.145, sameLaneGap: 0.175, maxChord: 2 },
  }[difficulty] || { minGlobalGap: 0.25, sameLaneGap: 0.28, maxChord: 2 };

  const sorted = rawNotes
    .filter((n) => n && Number.isFinite(Number(n.time)))
    .map((n) => {
      const lane = Math.max(0, Math.min(3, Math.floor(Number(n.lane) || 0)));
      const duration = n.duration && Number(n.duration) >= 0.24 ? Number(Number(n.duration).toFixed(3)) : 0;
      return {
        time: Math.max(0, Number(Number(n.time).toFixed(3))),
        lane,
        duration,
        midi: n.midi || null,
        isChord: Boolean(n.isChord),
        isStart: Boolean(n.isStart),
        slidePath: normalizeSlidePath(n.slidePath, lane, duration),
      };
    })
    .sort((a, b) => a.time - b.time || a.lane - b.lane);

  if (sorted.length === 0) return [];

  // Group simultaneous notes (within 15ms) into chord groups
  const rawGroups = [];
  let idxStart = 0;
  if (sorted[0].isStart) {
    rawGroups.push([{ ...sorted[0], duration: 0, isChord: false, slidePath: null }]);
    idxStart = 1;
  }

  for (let i = idxStart; i < sorted.length; i++) {
    const n = sorted[i];
    const lastGroup = rawGroups[rawGroups.length - 1];
    if (lastGroup && (!sorted[0].isStart || rawGroups.length > 1) && Math.abs(n.time - lastGroup[0].time) <= 0.015) {
      lastGroup.push(n);
    } else {
      rawGroups.push([n]);
    }
  }

  const keptGroups = [];
  const laneBusyUntil = [-1, -1, -1, -1];
  let prevGroupTime = -Infinity;
  let prevGroupWasChord = false;
  let activeSlideUntil = -Infinity;
  const holdTail = Math.max(rules.sameLaneGap * 0.7, 0.14);

  for (let gIdx = 0; gIdx < rawGroups.length; gIdx++) {
    const rawGroup = rawGroups[gIdx];
    const groupTime = rawGroup[0].time;

    if (gIdx > 0) {
      if (groupTime < activeSlideUntil - 1e-6) continue;
      const requiredGap = prevGroupWasChord ? rules.minGlobalGap * 1.35 : rules.minGlobalGap;
      if (groupTime - prevGroupTime < requiredGap - 1e-6) {
        continue;
      }
    }

    // Deduplicate lanes within the group and cap to maxChord
    const byLane = new Map();
    for (const item of rawGroup) {
      const prevItem = byLane.get(item.lane);
      if (!prevItem || item.duration > prevItem.duration) {
        byLane.set(item.lane, item);
      }
    }
    const candidates = [...byLane.values()]
      .sort((a, b) => a.lane - b.lane)
      .slice(0, gIdx === 0 && rawGroup[0].isStart ? 1 : rules.maxChord);

    const slideCand = !(gIdx === 0 && rawGroup[0].isStart)
      ? candidates.find((c) => Array.isArray(c.slidePath))
      : null;

    if (slideCand && groupTime >= laneBusyUntil[slideCand.lane] - 1e-6) {
      const slideNote = {
        time: groupTime,
        lane: slideCand.lane,
        duration: slideCand.duration,
        midi: slideCand.midi,
        isChord: false,
        isStart: false,
        slidePath: slideCand.slidePath,
      };
      keptGroups.push({ time: groupTime, notes: [slideNote] });
      prevGroupTime = groupTime;
      prevGroupWasChord = false;
      activeSlideUntil = groupTime + slideNote.duration + Math.max(holdTail, 0.16);
      for (let l = 0; l < 4; l++) {
        laneBusyUntil[l] = Math.max(laneBusyUntil[l], activeSlideUntil);
      }
      continue;
    }

    const keptNotes = [];
    const usedLanes = new Set();

    for (const cand of candidates) {
      let chosenLane = cand.lane;
      if (usedLanes.has(chosenLane) || groupTime < laneBusyUntil[chosenLane] - 1e-6) {
        chosenLane = -1;
        for (let offset = 1; offset <= 3; offset++) {
          const alt = (cand.lane + offset) % 4;
          if (!usedLanes.has(alt) && groupTime >= laneBusyUntil[alt] - 1e-6) {
            chosenLane = alt;
            break;
          }
        }
      }
      if (chosenLane === -1) continue;

      usedLanes.add(chosenLane);
      keptNotes.push({
        time: groupTime,
        lane: chosenLane,
        duration: cand.duration,
        midi: cand.midi,
        isChord: false,
        isStart: false,
        slidePath: null,
      });
    }

    if (keptNotes.length === 0) continue;

    // Never mix 2-note chords with simultaneous hold tiles
    if (keptNotes.length > 1) {
      for (const n of keptNotes) n.duration = 0;
    }

    keptGroups.push({ time: groupTime, notes: keptNotes });
    prevGroupTime = groupTime;
    prevGroupWasChord = keptNotes.length > 1;

    for (const n of keptNotes) {
      laneBusyUntil[n.lane] = groupTime + (n.duration > 0 ? n.duration + holdTail : rules.sameLaneGap);
    }
  }

  // Second pass: trim hold tiles so every hold finishes at least 0.10s before the next incoming group
  for (let g = 0; g < keptGroups.length - 1; g++) {
    const nextTime = keptGroups[g + 1].time;
    for (const n of keptGroups[g].notes) {
      if (n.duration > 0 && n.time + n.duration > nextTime - 0.10) {
        const trimmed = Math.floor((nextTime - n.time - 0.10) * 1000) / 1000;
        n.duration = trimmed >= 0.24 ? trimmed : 0;
      }
      if (n.slidePath && n.duration < 0.48) {
        n.slidePath = null;
      }
    }
  }

  // Flatten and normalize isChord & isStart flags
  const result = [];
  for (const g of keptGroups) {
    const isChord = g.notes.length > 1;
    for (const n of g.notes) {
      const out = {
        time: n.time,
        lane: n.lane,
        duration: n.duration,
        midi: n.midi,
        isChord,
        isStart: false,
      };
      if (n.slidePath) out.slidePath = n.slidePath;
      result.push(out);
    }
  }
  for (let i = 0; i < result.length; i++) {
    result[i].isStart = i === 0;
  }
  return result;
}

// ===== js/piano-synth.js =====
// Expressive Web Audio synthesizer: Grand Piano notes, backing tracks, tactile hit chimes, and live analyser
function midiToFreq(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}
class PianoSynth {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.analyser = null;
    this.freqData = null;

    this.musicVolume = 0.85;
    this.sfxVolume = 0.6;
    this.activeAudioEl = null;
    this.activeMediaNode = null;
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.9;

      // Subtle compressor keeps chords & drums punchy without clipping
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.knee.value = 18;
      comp.ratio.value = 4;
      comp.attack.value = 0.004;
      comp.release.value = 0.16;

      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 128;
      this.analyser.smoothingTimeConstant = 0.78;
      this.freqData = new Uint8Array(this.analyser.frequencyBinCount);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.musicVolume;

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.sfxVolume;

      this.musicGain.connect(comp);
      this.sfxGain.connect(comp);
      comp.connect(this.masterGain);
      this.masterGain.connect(this.analyser);
      this.analyser.connect(this.ctx.destination);
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
    return this.ctx;
  }

  setVolumes(musicVol, sfxVol) {
    this.musicVolume = Math.max(0, Math.min(1, musicVol));
    this.sfxVolume = Math.max(0, Math.min(1, sfxVol));
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(this.musicVolume, this.ctx.currentTime, 0.02);
    }
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(this.sfxVolume, this.ctx.currentTime, 0.02);
    }
  }

  connectAudioElement(audioEl) {
    const ctx = this.ensureContext();
    try {
      if (this.activeAudioEl !== audioEl) {
        if (this.activeMediaNode) {
          try { this.activeMediaNode.disconnect(); } catch {}
        }
        this.activeAudioEl = audioEl;
        this.activeMediaNode = ctx.createMediaElementSource(audioEl);
        this.activeMediaNode.connect(this.musicGain);
      }
    } catch (err) {
      // Fallback if element was already connected
      audioEl.volume = this.musicVolume;
    }
  }

  getEnergy() {
    if (!this.analyser || !this.freqData) return { bass: 0, mid: 0, high: 0, bars: [] };
    this.analyser.getByteFrequencyData(this.freqData);
    let bass = 0, mid = 0, high = 0;
    const len = this.freqData.length;
    for (let i = 0; i < 6 && i < len; i++) bass += this.freqData[i];
    for (let i = 6; i < 22 && i < len; i++) mid += this.freqData[i];
    for (let i = 22; i < 48 && i < len; i++) high += this.freqData[i];
    return {
      bass: bass / (6 * 255),
      mid: mid / (16 * 255),
      high: high / (26 * 255),
      bars: this.freqData,
    };
  }

  /**
   * Rich Grand Piano voice (fundamental + 2nd & 3rd harmonics + subtle lowpass hammer envelope)
   */
  playPianoNote(midi, duration = 0.55, velocity = 0.72, isBacking = false) {
    const ctx = this.ensureContext();
    const now = ctx.currentTime;
    const freq = midiToFreq(midi);
    const outGain = isBacking ? this.musicGain : this.musicGain;

    const noteGain = ctx.createGain();
    const peak = (isBacking ? 0.24 : 0.42) * velocity;
    noteGain.gain.setValueAtTime(0.0001, now);
    noteGain.gain.linearRampToValueAtTime(peak, now + 0.008);
    noteGain.gain.exponentialRampToValueAtTime(peak * 0.48, now + 0.12);
    noteGain.gain.exponentialRampToValueAtTime(0.0008, now + Math.max(0.24, duration + 0.35));

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(7200, freq * 7.5), now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(700, freq * 2.1), now + Math.max(0.22, duration));
    filter.Q.value = 0.8;

    const osc1 = ctx.createOscillator();
    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(freq, now);

    const osc2 = ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq * 2, now);
    osc2.detune.value = 2.5;
    const g2 = ctx.createGain();
    g2.gain.value = 0.32;

    const osc3 = ctx.createOscillator();
    osc3.type = 'sawtooth';
    osc3.frequency.setValueAtTime(freq, now);
    osc3.detune.value = -3;
    const g3 = ctx.createGain();
    g3.gain.value = isBacking ? 0.08 : 0.14;

    osc1.connect(filter);
    osc2.connect(g2); g2.connect(filter);
    osc3.connect(g3); g3.connect(filter);

    filter.connect(noteGain);
    noteGain.connect(outGain);

    const stopAt = now + Math.max(0.3, duration + 0.45);
    osc1.start(now);
    osc2.start(now);
    osc3.start(now);
    osc1.stop(stopAt);
    osc2.stop(stopAt);
    osc3.stop(stopAt);
  }

  /**
   * Warm synth / bass accompaniment voice for electronic & pop built-in songs
   */
  playSynthBass(midi, duration = 0.35, velocity = 0.55) {
    const ctx = this.ensureContext();
    const now = ctx.currentTime;
    const freq = midiToFreq(midi);

    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, now);

    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(freq * 0.5, now);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(900, now);
    filter.frequency.exponentialRampToValueAtTime(220, now + duration);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.24 * velocity, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration + 0.08);

    osc.connect(filter);
    sub.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);

    osc.start(now);
    sub.start(now);
    osc.stop(now + duration + 0.12);
    sub.stop(now + duration + 0.12);
  }

  playDrum(type, velocity = 0.65) {
    const ctx = this.ensureContext();
    const now = ctx.currentTime;

    if (type === 'kick') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(148, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.12);
      gain.gain.setValueAtTime(0.42 * velocity, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      osc.connect(gain);
      gain.connect(this.musicGain);
      osc.start(now);
      osc.stop(now + 0.22);
    } else if (type === 'snare' || type === 'hat') {
      const len = type === 'snare' ? 0.13 : 0.045;
      const bufSize = Math.floor(ctx.sampleRate * len);
      const buffer = ctx.createBuffer(1, bufSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;

      const noise = ctx.createBufferSource();
      noise.buffer = buffer;

      const filter = ctx.createBiquadFilter();
      filter.type = type === 'snare' ? 'bandpass' : 'highpass';
      filter.frequency.value = type === 'snare' ? 1800 : 6500;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime((type === 'snare' ? 0.24 : 0.11) * velocity, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + len);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.musicGain);
      noise.start(now);
      noise.stop(now + len + 0.01);
    }
  }

  /**
   * Subtle crisp tactile click/chime when hitting tiles on YouTube / Local audio tracks
   */
  playHitAccent(lane = 0, quality = 'perfect') {
    if (this.sfxVolume <= 0.01) return;
    const ctx = this.ensureContext();
    const now = ctx.currentTime;

    // Gentle pentatonic chime pitched slightly by lane so hits feel musical
    const laneFreqs = [523.25, 659.25, 783.99, 1046.5];
    const baseFreq = laneFreqs[lane % 4];

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.02, now + 0.045);

    const gain = ctx.createGain();
    const amp = quality === 'perfect' ? 0.16 : 0.11;
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(amp, now + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.075);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  /**
   * Iconic Magic Tiles discordant glass thud on wrong-lane tap or miss
   */
  playMissSound() {
    const ctx = this.ensureContext();
    const now = ctx.currentTime;

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc2.type = 'triangle';
    osc1.frequency.setValueAtTime(145, now);
    osc1.frequency.linearRampToValueAtTime(92, now + 0.22);
    osc2.frequency.setValueAtTime(154, now);
    osc2.frequency.linearRampToValueAtTime(98, now + 0.22);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 540;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.26, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 0.28);
    osc2.stop(now + 0.28);
  }
}

// ===== js/builtin-songs.js =====
// Handcrafted built-in Magic Tiles 3 style songs with real MIDI melodies, backing tracks, and 4-difficulty chart builders
// Helper to map MIDI note pitch smoothly to 4 piano lanes while avoiding repetitive monotony
function assignMelodicLane(midi, prevLane, prevMidi, index) {
  if (prevLane === -1) return Math.min(3, Math.max(0, Math.floor((midi - 58) / 7)));
  if (midi === prevMidi) {
    // Same pitch -> alternate adjacent lane for Magic Tiles tactile flow
    return (prevLane + (index % 2 === 0 ? 1 : 3)) % 4;
  }
  const diff = midi - prevMidi;
  let lane = prevLane + (diff > 0 ? 1 : -1);
  if (Math.abs(diff) >= 7) lane = prevLane + (diff > 0 ? 2 : -2);
  if (lane < 0) lane = (lane + 4) % 4;
  if (lane > 3) lane = lane % 4;
  if (lane === prevLane) lane = (prevLane + 1) % 4;
  return lane;
}

// Build 4 difficulty beatmaps from a song's musical motif generator
function buildChartsFromMotif({ bpm, melodyEvents, backingEvents }) {
  const spb = 60 / bpm; // seconds per beat

  // Convert beat-based melody events into time-based notes
  const baseNotes = melodyEvents.map((ev, idx) => ({
    time: Number((ev.beat * spb).toFixed(3)),
    duration: Number(((ev.dur || 0.25) * spb).toFixed(3)),
    midi: ev.midi,
    harmony: ev.harmony || null,
    strong: Boolean(ev.strong),
    holdHint: Boolean(ev.hold || (ev.dur && ev.dur >= 1.25)),
    idx,
  }));

  const backing = backingEvents.map((ev) => ({
    time: Number((ev.beat * spb).toFixed(3)),
    duration: Number(((ev.dur || 0.5) * spb).toFixed(3)),
    type: ev.type, // 'piano' | 'bass' | 'kick' | 'snare' | 'hat'
    midi: ev.midi || 0,
    vel: ev.vel || 0.6,
  })).sort((a, b) => a.time - b.time);

  const charts = {};

  for (const diff of ['easy', 'medium', 'hard', 'extreme']) {
    const notes = [];
    let prevLane = -1;
    let prevMidi = 65;
    let lastTime = -1;
    let lastSlideTime = -10;

    const minGap =
      diff === 'easy' ? spb * 0.95 :
      diff === 'medium' ? spb * 0.44 :
      diff === 'hard' ? spb * 0.24 :
      spb * 0.14;

    for (let i = 0; i < baseNotes.length; i++) {
      const ev = baseNotes[i];

      // Easy keeps strong melodic anchors with comfortable spacing
      if (diff === 'easy' && (ev.time - lastTime < minGap || (!ev.strong && i % 2 === 1 && ev.time - lastTime < spb * 1.45))) {
        continue;
      }
      if (diff === 'medium' && ev.time - lastTime < minGap) {
        continue;
      }

      const lane = assignMelodicLane(ev.midi, prevLane, prevMidi, i);
      const isHold = ev.holdHint && (diff !== 'extreme' || ev.duration >= spb * 1.4);
      let holdDur = isHold ? Math.min(ev.duration * 0.85, spb * 2.2) : 0;
      const nextEv = baseNotes[i + 1];
      if (holdDur > 0 && nextEv) {
        holdDur = Math.min(holdDur, nextEv.time - ev.time - 0.12);
      }
      const cleanHoldDur = holdDur >= 0.24 ? Number(holdDur.toFixed(3)) : 0;

      let slidePath = null;
      if (
        cleanHoldDur >= Math.max(0.55, spb * 1.15) &&
        ev.time >= 6.0 &&
        ev.time - lastSlideTime >= 9.5 &&
        (!nextEv || nextEv.time - ev.time >= cleanHoldDur + 0.14)
      ) {
        const kind = diff === 'easy' ? 'diag' : (i % 2 === 0 ? 'diag' : 'zigzag');
        slidePath = buildSlidePath(lane, kind, i % 2 === 0 ? 1 : -1);
        lastSlideTime = ev.time;
      }

      const noteObj = {
        time: ev.time,
        lane,
        duration: cleanHoldDur,
        midi: ev.midi,
        isChord: false,
        ...(slidePath ? { slidePath } : {}),
      };
      notes.push(noteObj);
      lastTime = ev.time;
      prevLane = slidePath ? slidePath[slidePath.length - 1].lane : lane;
      prevMidi = ev.midi;

      // Add double chords on strong phrases in Medium (sparse), Hard (regular), Extreme (frequent)
      const shouldChord =
        (diff === 'medium' && ev.strong && i > 4 && i % 7 === 0 && !noteObj.duration) ||
        (diff === 'hard' && (ev.strong || i % 5 === 0) && i > 2 && i % 3 === 0 && !noteObj.duration) ||
        (diff === 'extreme' && (ev.strong || i % 4 === 0) && i > 1 && !noteObj.duration);

      if (shouldChord) {
        const secondLane = (lane + (lane < 2 ? 2 : -2) + 4) % 4;
        noteObj.isChord = true;
        notes.push({
          time: ev.time,
          lane: secondLane,
          duration: 0,
          midi: ev.harmony || (ev.midi - 12),
          isChord: true,
        });
      }

      // Hard & Extreme: add expressive rhythmic subdivisions between spaced notes
      if (nextEv && !noteObj.duration) {
        const gap = nextEv.time - ev.time;
        if (diff === 'hard' && gap >= spb * 0.46 && i % 3 === 0) {
          const fillLane = (lane + (i % 2 === 0 ? 1 : 3)) % 4;
          notes.push({
            time: Number((ev.time + gap * 0.5).toFixed(3)),
            lane: fillLane,
            duration: 0,
            midi: ev.midi + (i % 2 === 0 ? 4 : -3),
            isChord: false,
          });
          prevLane = fillLane;
        } else if (diff === 'extreme' && gap >= spb * 0.45) {
          const steps = gap >= spb * 1.15 ? 3 : 1;
          for (let s = 1; s <= steps; s++) {
            const t = Number((ev.time + (gap * s) / (steps + 1)).toFixed(3));
            const fillLane = (prevLane + (s % 2 === 1 ? 1 : 2)) % 4;
            notes.push({
              time: t,
              lane: fillLane,
              duration: 0,
              midi: ev.midi + (s % 2 === 1 ? 3 : 7),
              isChord: false,
            });
            prevLane = fillLane;
          }
        }
      }
    }

    // Ensure sorted & prevent overlapping tiles in the same lane
    notes.sort((a, b) => a.time - b.time || a.lane - b.lane);
    const cleaned = [];
    const laneBusyUntil = [-1, -1, -1, -1];
    for (const n of notes) {
      if (n.time < laneBusyUntil[n.lane] + 0.09) {
        // Shift to an open lane if available
        let free = -1;
        for (let l = 0; l < 4; l++) {
          if (n.time >= laneBusyUntil[l] + 0.09) { free = l; break; }
        }
        if (free === -1) continue;
        n.lane = free;
      }
      laneBusyUntil[n.lane] = n.time + (n.duration || 0);
      cleaned.push(n);
    }

    // Ensure balanced visual spacing, hold trimming, and fair chord/start flags
    charts[diff] = sanitizeChartPlayability(cleaned, diff);
  }

  const lastNoteTime = Math.max(
    ...Object.values(charts).map((arr) => (arr.length ? arr[arr.length - 1].time + (arr[arr.length - 1].duration || 0) : 30))
  );

  return {
    charts,
    backing,
    duration: Math.ceil(lastNoteTime + 2.2),
  };
}

// ---------- SONG 1: Für Elise (Classic Piano) ----------
function createFurElise() {
  const bpm = 128;
  const melody = [];
  const backing = [];

  // Phrase A (iconic E-D#-E-D#-E-B-D-C-A motif)
  const phraseA = [
    [0.0, 76, 0.5, true], [0.5, 75, 0.5], [1.0, 76, 0.5, true], [1.5, 75, 0.5],
    [2.0, 76, 0.5, true], [2.5, 71, 0.5], [3.0, 74, 0.5, true], [3.5, 72, 0.5],
    [4.0, 69, 1.5, true, true],
    [5.5, 60, 0.5], [6.0, 64, 0.5, true], [6.5, 69, 0.5],
    [7.0, 71, 1.5, true, true],
    [8.5, 64, 0.5], [9.0, 68, 0.5, true], [9.5, 71, 0.5],
    [10.0, 72, 1.5, true, true],
    [11.5, 64, 0.5],
    [12.0, 76, 0.5, true], [12.5, 75, 0.5], [13.0, 76, 0.5, true], [13.5, 75, 0.5],
    [14.0, 76, 0.5, true], [14.5, 71, 0.5], [15.0, 74, 0.5, true], [15.5, 72, 0.5],
    [16.0, 69, 1.5, true, true],
    [17.5, 60, 0.5], [18.0, 64, 0.5, true], [18.5, 69, 0.5],
    [19.0, 71, 1.5, true, true],
    [20.5, 64, 0.5], [21.0, 72, 0.5, true], [21.5, 71, 0.5],
    [22.0, 69, 1.8, true, true],
  ];

  // Phrase B (bright C major modulation)
  const phraseB = [
    [0.0, 71, 0.5, true], [0.5, 72, 0.5], [1.0, 74, 0.5, true],
    [1.5, 76, 1.2, true, true], [2.75, 67, 0.5], [3.25, 77, 0.5, true], [3.75, 76, 0.5],
    [4.25, 74, 1.2, true, true], [5.5, 65, 0.5], [6.0, 76, 0.5, true], [6.5, 74, 0.5],
    [7.0, 72, 1.2, true, true], [8.25, 64, 0.5], [8.75, 74, 0.5, true], [9.25, 72, 0.5],
    [9.75, 71, 1.5, true, true],
    [11.5, 64, 0.5], [12.0, 76, 0.5, true], [12.5, 75, 0.5], [13.0, 76, 0.5, true],
    [13.5, 75, 0.5], [14.0, 76, 0.5, true], [14.5, 71, 0.5], [15.0, 74, 0.5, true],
    [15.5, 72, 0.5], [16.0, 69, 1.8, true, true],
  ];

  const sections = [
    { offset: 0, notes: phraseA, arp: [45, 52, 57, 40, 47, 52, 45, 52, 57] },
    { offset: 24, notes: phraseB, arp: [48, 55, 60, 43, 50, 55, 45, 52, 57, 40, 47, 52] },
    { offset: 42, notes: phraseA, arp: [45, 52, 57, 40, 47, 52, 45, 52, 57], drums: true },
    { offset: 66, notes: phraseB, arp: [48, 55, 60, 43, 50, 55, 45, 52, 57, 40, 47, 52], drums: true },
  ];

  for (const sec of sections) {
    for (const [b, midi, dur, strong, hold] of sec.notes) {
      melody.push({ beat: sec.offset + b, midi, dur, strong, hold, harmony: midi - 5 });
    }
    const len = sec.notes[sec.notes.length - 1][0] + 2;
    for (let b = 0; b < len; b += 1) {
      const bassNote = sec.arp[Math.floor(b) % sec.arp.length];
      backing.push({ beat: sec.offset + b, type: 'piano', midi: bassNote, dur: 0.9, vel: 0.48 });
      if (sec.drums && b % 2 === 0) {
        backing.push({ beat: sec.offset + b, type: 'kick', vel: 0.45 });
      }
      if (sec.drums && b % 2 === 1) {
        backing.push({ beat: sec.offset + b, type: 'hat', vel: 0.35 });
      }
    }
  }

  return {
    id: 'builtin-fur-elise',
    title: 'Para Elisa (Classic Remix)',
    artist: 'Ludwig van Beethoven',
    source: 'builtin',
    genre: 'Clásica • Piano',
    bpm,
    accentGradient: 'linear-gradient(135deg, #0ea5e9 0%, #0369a1 100%)',
    ...buildChartsFromMotif({ bpm, melodyEvents: melody, backingEvents: backing }),
  };
}

// ---------- SONG 2: Canon in D (Pachelbel) ----------
function createCanonInD() {
  const bpm = 112;
  const melody = [];
  const backing = [];
  const chordBass = [50, 45, 47, 42, 43, 38, 43, 45]; // D A Bm F#m G D G A

  // 4 progressive variations (Classic Magic Tiles 3 escalation!)
  const v1 = [78, 76, 74, 73, 71, 69, 71, 73]; // quarter/half notes
  const v2 = [74, 78, 76, 73, 74, 71, 69, 73, 71, 74, 69, 74, 71, 74, 73, 76];
  const v3 = [
    78, 76, 78, 74, 76, 73, 76, 74,
    71, 74, 73, 71, 69, 71, 73, 74,
    71, 74, 76, 78, 74, 78, 76, 74,
    71, 74, 78, 76, 73, 76, 74, 73,
  ];

  let beat = 0;
  // Variation 1 (lyrical)
  for (let i = 0; i < v1.length; i++) {
    melody.push({ beat, midi: v1[i], dur: 1.8, strong: true, hold: true, harmony: v1[i] - 4 });
    backing.push({ beat, type: 'piano', midi: chordBass[i], dur: 1.8, vel: 0.55 });
    backing.push({ beat: beat + 1, type: 'piano', midi: chordBass[i] + 12, dur: 0.9, vel: 0.42 });
    beat += 2;
  }
  // Variation 2 (flowing eighths)
  for (let i = 0; i < v2.length; i++) {
    melody.push({ beat, midi: v2[i], dur: 0.9, strong: i % 2 === 0, harmony: v2[i] - 5 });
    if (i % 2 === 0) {
      const c = chordBass[(i / 2) % 8];
      backing.push({ beat, type: 'piano', midi: c, dur: 1.5, vel: 0.56 });
      backing.push({ beat, type: 'kick', vel: 0.45 });
    }
    beat += 1;
  }
  // Variation 3 & 4 (virtuoso runs)
  for (let rep = 0; rep < 2; rep++) {
    for (let i = 0; i < v3.length; i++) {
      const m = v3[i] + (rep === 1 && i % 4 === 0 ? 12 : 0);
      melody.push({ beat, midi: m, dur: 0.45, strong: i % 4 === 0, harmony: m - 7 });
      if (i % 4 === 0) {
        const c = chordBass[(i / 4) % 8];
        backing.push({ beat, type: 'piano', midi: c, dur: 1.6, vel: 0.6 });
        backing.push({ beat, type: 'kick', vel: 0.58 });
      }
      if (i % 4 === 2) {
        backing.push({ beat, type: 'snare', vel: 0.35 });
      }
      beat += 0.5;
    }
  }
  // Grand finale chord
  melody.push({ beat, midi: 74, dur: 2.0, strong: true, hold: true, harmony: 62 });
  backing.push({ beat, type: 'piano', midi: 50, dur: 2.2, vel: 0.7 });

  return {
    id: 'builtin-canon-d',
    title: 'Canon en Re (Piano & Beat)',
    artist: 'Johann Pachelbel',
    source: 'builtin',
    genre: 'Clásica • Progresivo',
    bpm,
    accentGradient: 'linear-gradient(135deg, #0284c7 0%, #0d9488 100%)',
    ...buildChartsFromMotif({ bpm, melodyEvents: melody, backingEvents: backing }),
  };
}

// ---------- SONG 3: Moonlight Sonata 3rd Mvt (Rush) ----------
function createMoonlightRush() {
  const bpm = 152;
  const melody = [];
  const backing = [];

  // Iconic C# minor ascending arpeggio storm
  const arps = [
    [61, 64, 68, 73, 64, 68, 73, 76], // C#m
    [60, 63, 68, 72, 63, 68, 72, 75], // G#7
    [61, 64, 68, 73, 68, 73, 76, 80], // C#m high
    [61, 66, 69, 73, 66, 69, 73, 78], // F#m
    [60, 63, 68, 72, 68, 72, 75, 80], // G#7 peak
    [61, 64, 68, 73, 76, 73, 68, 64], // C#m descent
  ];
  const basses = [49, 44, 49, 42, 44, 49];

  let beat = 0;
  for (let loop = 0; loop < 3; loop++) {
    for (let bar = 0; bar < arps.length; bar++) {
      const notes = arps[bar];
      const bass = basses[bar];
      backing.push({ beat, type: 'piano', midi: bass, dur: 1.8, vel: 0.62 });
      backing.push({ beat, type: 'kick', vel: loop > 0 ? 0.65 : 0.4 });
      backing.push({ beat: beat + 2, type: 'piano', midi: bass + 12, dur: 1.5, vel: 0.55 });
      if (loop > 0) backing.push({ beat: beat + 2, type: 'snare', vel: 0.45 });

      for (let i = 0; i < notes.length; i++) {
        const strong = i === 0 || i === 3 || i === 7;
        melody.push({
          beat: beat + i * 0.5,
          midi: notes[i],
          dur: i === 7 ? 0.7 : 0.42,
          strong,
          hold: i === 7 && bar % 2 === 1,
          harmony: notes[i] - 5,
        });
      }
      beat += 4;
    }
  }
  melody.push({ beat, midi: 73, dur: 2.0, strong: true, hold: true, harmony: 61 });

  return {
    id: 'builtin-moonlight-rush',
    title: 'Claro de Luna (3er Mov. Rush)',
    artist: 'Ludwig van Beethoven',
    source: 'builtin',
    genre: 'Clásica • Virtuoso',
    bpm,
    accentGradient: 'linear-gradient(135deg, #1d4ed8 0%, #0f172a 100%)',
    ...buildChartsFromMotif({ bpm, melodyEvents: melody, backingEvents: backing }),
  };
}

// ---------- SONG 4: Neon Sunset (Synth Pop Original) ----------
function createNeonSunset() {
  const bpm = 122;
  const melody = [];
  const backing = [];

  // Uplifting F - G - Am - Em pop progression
  const chords = [
    { bass: 41, hook: [69, 72, 74, 76, 72, 74, 72, 69] },
    { bass: 43, hook: [71, 74, 76, 79, 76, 74, 71, 74] },
    { bass: 45, hook: [72, 76, 79, 81, 79, 76, 74, 72] },
    { bass: 40, hook: [71, 74, 76, 74, 71, 69, 67, 71] },
  ];

  let beat = 0;
  for (let verse = 0; verse < 4; verse++) {
    const dense = verse >= 1;
    for (let c = 0; c < chords.length; c++) {
      const ch = chords[c];
      for (let b = 0; b < 4; b++) {
        backing.push({ beat: beat + b, type: 'kick', vel: 0.7 });
        if (b === 1 || b === 3) backing.push({ beat: beat + b, type: 'snare', vel: 0.52 });
        backing.push({ beat: beat + b + 0.5, type: 'hat', vel: 0.42 });
        backing.push({ beat: beat + b, type: 'bass', midi: ch.bass, dur: 0.45, vel: 0.52 });
      }
      for (let i = 0; i < 8; i++) {
        if (!dense && i % 2 === 1) continue;
        const m = ch.hook[i] + (verse === 2 ? 12 : 0);
        melody.push({
          beat: beat + i * 0.5,
          midi: m,
          dur: !dense ? 0.9 : (i === 7 ? 0.9 : 0.42),
          strong: i === 0 || i === 3 || i === 6,
          hold: !dense && i === 0,
          harmony: m - 4,
        });
      }
      beat += 4;
    }
  }

  return {
    id: 'builtin-neon-sunset',
    title: 'Neon Sunset',
    artist: 'Magic Studio Pop',
    source: 'builtin',
    genre: 'Synth Pop • Dance',
    bpm,
    accentGradient: 'linear-gradient(135deg, #f97316 0%, #e11d48 100%)',
    ...buildChartsFromMotif({ bpm, melodyEvents: melody, backingEvents: backing }),
  };
}

// ---------- SONG 5: Midnight Drift (Lo-Fi Piano Beat) ----------
function createMidnightDrift() {
  const bpm = 96;
  const melody = [];
  const backing = [];

  const prog = [
    { bass: 45, notes: [[0, 72, 1.2, true, true], [1.5, 74, 0.5], [2, 76, 1.0, true], [3.25, 79, 0.75]] },
    { bass: 41, notes: [[0, 76, 1.2, true, true], [1.5, 74, 0.5], [2, 72, 1.0, true], [3, 69, 0.9]] },
    { bass: 48, notes: [[0, 74, 1.0, true], [1, 76, 0.5], [1.5, 79, 1.2, true, true], [3, 76, 0.9]] },
    { bass: 43, notes: [[0, 74, 1.4, true, true], [1.75, 72, 0.5], [2.5, 71, 1.3, true, true]] },
  ];

  let beat = 0;
  for (let rep = 0; rep < 4; rep++) {
    for (const bar of prog) {
      backing.push({ beat, type: 'piano', midi: bar.bass, dur: 2.5, vel: 0.55 });
      backing.push({ beat, type: 'piano', midi: bar.bass + 7, dur: 2.5, vel: 0.42 });
      backing.push({ beat, type: 'kick', vel: 0.62 });
      backing.push({ beat: beat + 1, type: 'snare', vel: 0.44 });
      backing.push({ beat: beat + 2.5, type: 'kick', vel: 0.52 });
      backing.push({ beat: beat + 3, type: 'snare', vel: 0.46 });
      for (let h = 0; h < 4; h += 0.5) {
        backing.push({ beat: beat + h, type: 'hat', vel: 0.25 });
      }
      for (const [b, m, dur, strong, hold] of bar.notes) {
        melody.push({
          beat: beat + b,
          midi: m + (rep === 2 ? 12 : 0),
          dur,
          strong: Boolean(strong),
          hold: Boolean(hold),
          harmony: m - 5,
        });
      }
      beat += 4;
    }
  }

  return {
    id: 'builtin-midnight-drift',
    title: 'Midnight Drift',
    artist: 'Lo-Fi Piano Club',
    source: 'builtin',
    genre: 'Lo-Fi • Chill Beat',
    bpm,
    accentGradient: 'linear-gradient(135deg, #0d9488 0%, #0369a1 100%)',
    ...buildChartsFromMotif({ bpm, melodyEvents: melody, backingEvents: backing }),
  };
}

// ---------- SONG 6: Hypernova Rush (Arcade EDM) ----------
function createHypernovaRush() {
  const bpm = 148;
  const melody = [];
  const backing = [];

  const riffs = [
    { bass: 45, seq: [69, 72, 76, 72, 79, 76, 74, 72] },
    { bass: 41, seq: [69, 72, 77, 76, 74, 72, 74, 76] },
    { bass: 48, seq: [72, 76, 79, 81, 79, 76, 74, 72] },
    { bass: 43, seq: [71, 74, 79, 76, 74, 71, 74, 76] },
  ];

  let beat = 0;
  for (let drop = 0; drop < 4; drop++) {
    for (const r of riffs) {
      for (let b = 0; b < 4; b++) {
        backing.push({ beat: beat + b, type: 'kick', vel: 0.78 });
        backing.push({ beat: beat + b + 0.5, type: 'bass', midi: r.bass, dur: 0.4, vel: 0.6 });
        if (b === 1 || b === 3) backing.push({ beat: beat + b, type: 'snare', vel: 0.58 });
        backing.push({ beat: beat + b + 0.5, type: 'hat', vel: 0.45 });
      }
      for (let i = 0; i < r.seq.length; i++) {
        const m = r.seq[i] + (drop >= 2 ? 12 : 0);
        melody.push({
          beat: beat + i * 0.5,
          midi: m,
          dur: 0.4,
          strong: i % 2 === 0,
          hold: drop === 0 && i === 0,
          harmony: m - 7,
        });
      }
      beat += 4;
    }
  }

  return {
    id: 'builtin-hypernova',
    title: 'Hypernova Rush',
    artist: 'Cyber Arcade EDM',
    source: 'builtin',
    genre: 'EDM • Electrónica',
    bpm,
    accentGradient: 'linear-gradient(135deg, #e11d48 0%, #f59e0b 100%)',
    ...buildChartsFromMotif({ bpm, melodyEvents: melody, backingEvents: backing }),
  };
}

let cachedSongs = null;
function getBuiltinSongs() {
  if (!cachedSongs) {
    cachedSongs = [
      createFurElise(),
      createCanonInD(),
      createMoonlightRush(),
      createNeonSunset(),
      createMidnightDrift(),
      createHypernovaRush(),
    ];
  }
  return cachedSongs;
}

// ===== js/audio-analyzer.js =====
// Real Web Audio DSP beat & onset analyzer for local audio files (MP3, WAV, OGG, M4A, FLAC)
// Extracts multi-band onset strength, BPM via autocorrelation, spectral brightness for lane contouring,
// sustained energy for long hold tiles, and generates 4 balanced difficulty beatmaps.
async function decodeArrayBufferToMono(arrayBuffer) {
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  const ctx = new AudioCtx();
  let audioBuffer;
  try {
    audioBuffer = await ctx.decodeAudioData(arrayBuffer.slice(0));
  } finally {
    ctx.close().catch(() => {});
  }

  const sampleRate = audioBuffer.sampleRate;
  const duration = audioBuffer.duration;
  const numChannels = audioBuffer.numberOfChannels;
  const length = audioBuffer.length;

  const mono = new Float32Array(length);
  for (let ch = 0; ch < numChannels; ch++) {
    const channelData = audioBuffer.getChannelData(ch);
    const scale = 1 / numChannels;
    for (let i = 0; i < length; i++) {
      mono[i] += channelData[i] * scale;
    }
  }
  return { mono, sampleRate, duration };
}

function analyzeMonoPcm(mono, sampleRate, duration, onProgress = () => {}) {
  const length = mono.length;

  // Frame parameters: ~15ms hop (~66 frames/sec) for tight rhythmic resolution
  const hopSize = Math.max(256, Math.round(sampleRate * 0.015));
  const frameSize = hopSize * 2;
  const numFrames = Math.max(1, Math.floor((length - frameSize) / hopSize));
  const frameDuration = hopSize / sampleRate;

  // Compute per-frame 3-band energy:
  // - lowEnergy (<180 Hz: bass/kick)
  // - midEnergy (180-2200 Hz: vocals/piano/synth)
  // - trebleEnergy (>2200 Hz: snare/hi-hat/air)
  const rms = new Float32Array(numFrames);
  const lowEnergy = new Float32Array(numFrames);
  const midEnergy = new Float32Array(numFrames);
  const trebleEnergy = new Float32Array(numFrames);
  const tilt = new Float32Array(numFrames);

  const dt = 1 / sampleRate;
  const alphaLow = dt / (1 / (2 * Math.PI * 180) + dt);
  const alphaMid = dt / (1 / (2 * Math.PI * 2200) + dt);
  let lpLow = 0;
  let lpMid = 0;

  for (let f = 0; f < numFrames; f++) {
    const start = f * hopSize;
    let sumSq = 0;
    let sumLowSq = 0;
    let sumMidSq = 0;
    let sumTrebleSq = 0;

    for (let i = 0; i < frameSize; i++) {
      const s = mono[start + i] || 0;
      lpLow = lpLow + alphaLow * (s - lpLow);
      lpMid = lpMid + alphaMid * (s - lpMid);
      const midSample = lpMid - lpLow;
      const trebleSample = s - lpMid;

      sumSq += s * s;
      sumLowSq += lpLow * lpLow;
      sumMidSq += midSample * midSample;
      sumTrebleSq += trebleSample * trebleSample;
    }

    rms[f] = Math.sqrt(sumSq / frameSize);
    lowEnergy[f] = Math.sqrt(sumLowSq / frameSize);
    midEnergy[f] = Math.sqrt(sumMidSq / frameSize);
    trebleEnergy[f] = Math.sqrt(sumTrebleSq / frameSize);
    tilt[f] = (midEnergy[f] + 2 * trebleEnergy[f]) / (lowEnergy[f] + midEnergy[f] + trebleEnergy[f] + 1e-6);
  }

  onProgress('Calculando función de ataque (Onset Flux) y BPM...');
  // Log-compressed 3-band half-wave rectified onset strength
  const onset = new Float32Array(numFrames);
  const bassOnset = new Float32Array(numFrames);
  let maxOnset = 0.0001;

  let prevLogLow = Math.log1p(12 * lowEnergy[0]);
  let prevLogMid = Math.log1p(12 * midEnergy[0]);
  let prevLogTreble = Math.log1p(12 * trebleEnergy[0]);

  for (let f = 1; f < numFrames; f++) {
    const logLow = Math.log1p(12 * lowEnergy[f]);
    const logMid = Math.log1p(12 * midEnergy[f]);
    const logTreble = Math.log1p(12 * trebleEnergy[f]);

    const dLow = Math.max(0, logLow - prevLogLow);
    const dMid = Math.max(0, logMid - prevLogMid);
    const dTreble = Math.max(0, logTreble - prevLogTreble);

    prevLogLow = logLow;
    prevLogMid = logMid;
    prevLogTreble = logTreble;

    const val = dLow * 1.35 + dMid * 1.25 + dTreble * 0.95;
    onset[f] = val;
    bassOnset[f] = dLow;
    if (val > maxOnset) maxOnset = val;
  }

  for (let f = 0; f < numFrames; f++) {
    onset[f] /= maxOnset;
  }

  const { bpm, beatPhase } = estimateBPMAndPhase(onset, rms, frameDuration);
  return { onset, bassOnset, rms, tilt, frameDuration, numFrames, duration, bpm, beatPhase };
}

/**
 * Detect BPM and beat phase directly from a decoded MP3/WAV ArrayBuffer (e.g. 30s audio preview).
 */
async function detectBpmFromAudioArrayBuffer(arrayBuffer) {
  const { mono, sampleRate, duration } = await decodeArrayBufferToMono(arrayBuffer);
  const { bpm, beatPhase } = analyzeMonoPcm(mono, sampleRate, duration);
  return { bpm, beatPhase: Number(beatPhase.toFixed(3)) };
}

/**
 * Decode an audio File/Blob and produce:
 * - duration (seconds)
 * - bpm (estimated)
 * - waveform (normalized array for preview)
 * - charts: { easy, medium, hard, extreme }
 */
async function analyzeLocalAudioFile(file, onProgress = () => {}) {
  onProgress('Decodificando archivo de audio...');
  const arrayBuffer = await file.arrayBuffer();

  onProgress('Extrayendo señal mono y envolvente energética...');
  const { mono, sampleRate, duration } = await decodeArrayBufferToMono(arrayBuffer);
  const { onset, bassOnset, rms, tilt, frameDuration, numFrames, bpm, beatPhase } = analyzeMonoPcm(
    mono,
    sampleRate,
    duration,
    onProgress
  );

  // Build normalized waveform preview (140 bars)
  const waveformBars = 140;
  const waveform = new Array(waveformBars).fill(0);
  const framesPerBar = Math.max(1, numFrames / waveformBars);
  let maxWave = 0.0001;
  for (let b = 0; b < waveformBars; b++) {
    const s = Math.floor(b * framesPerBar);
    const e = Math.min(numFrames, Math.ceil((b + 1) * framesPerBar));
    let peak = 0;
    for (let f = s; f < e; f++) if (rms[f] > peak) peak = rms[f];
    waveform[b] = peak;
    if (peak > maxWave) maxWave = peak;
  }
  for (let b = 0; b < waveformBars; b++) waveform[b] = Number((waveform[b] / maxWave).toFixed(3));

  onProgress('Generando mapas para Fácil, Medio, Difícil y Extremo...');

  const charts = {
    easy: generateDifficultyChart('easy', { onset, bassOnset, rms, tilt, frameDuration, duration, bpm, beatPhase }),
    medium: generateDifficultyChart('medium', { onset, bassOnset, rms, tilt, frameDuration, duration, bpm, beatPhase }),
    hard: generateDifficultyChart('hard', { onset, bassOnset, rms, tilt, frameDuration, duration, bpm, beatPhase }),
    extreme: generateDifficultyChart('extreme', { onset, bassOnset, rms, tilt, frameDuration, duration, bpm, beatPhase }),
  };

  return {
    duration: Number(duration.toFixed(2)),
    bpm,
    beatPhase: Number(beatPhase.toFixed(3)),
    waveform,
    charts,
  };
}

function estimateBPMAndPhase(onset, rms, frameDuration) {
  const minBPM = 72;
  const maxBPM = 180;
  const windowFrames = Math.min(onset.length, Math.floor(60 / frameDuration));

  // Pick the most energetic contiguous 60-second window (avoids quiet ambient intros)
  let winStart = 0;
  if (onset.length > windowFrames) {
    let curSum = 0;
    for (let i = 0; i < windowFrames; i++) curSum += rms[i];
    let bestSum = curSum;
    for (let i = windowFrames; i < onset.length; i++) {
      curSum += rms[i] - rms[i - windowFrames];
      if (curSum > bestSum) {
        bestSum = curSum;
        winStart = i - windowFrames + 1;
      }
    }
  }

  let bestBpm = 120;
  let bestScore = -1;
  const combWeights = [1.0, 0.55, 0.25, 0.15];

  for (let candidateBpm = minBPM; candidateBpm <= maxBPM; candidateBpm++) {
    const baseLag = Math.round((60 / candidateBpm) / frameDuration);
    if (baseLag < 2) continue;

    let combScore = 0;
    let weightTotal = 0;
    for (let h = 1; h <= 4; h++) {
      const lag = baseLag * h;
      if (lag >= windowFrames - 4) break;
      let sum = 0;
      const limit = windowFrames - lag;
      for (let i = 0; i < limit; i++) {
        sum += onset[winStart + i] * onset[winStart + i + lag];
      }
      const w = combWeights[h - 1];
      combScore += (sum / Math.max(1, limit)) * w;
      weightTotal += w;
    }

    if (weightTotal <= 0) continue;
    const prior = 1 - Math.abs(candidateBpm - 120) * 0.0018;
    const score = (combScore / weightTotal) * prior;
    if (score > bestScore) {
      bestScore = score;
      bestBpm = candidateBpm;
    }
  }

  while (bestBpm < 76) bestBpm *= 2;
  while (bestBpm > 178) bestBpm = Math.round(bestBpm / 2);
  const bpm = Math.max(70, Math.min(185, bestBpm));

  // Estimate beat phase (0 .. spb) across the whole track
  const spb = 60 / bpm;
  const numPhases = Math.max(12, Math.round(spb / frameDuration));
  let bestPhase = 0;
  let bestPhaseScore = -1;
  const durationSec = onset.length * frameDuration;

  for (let pIdx = 0; pIdx < numPhases; pIdx++) {
    const phase = (pIdx / numPhases) * spb;
    let score = 0;
    for (let t = phase; t < durationSec; t += spb) {
      const f = Math.min(onset.length - 1, Math.round(t / frameDuration));
      const fPrev = Math.max(0, f - 1);
      const fNext = Math.min(onset.length - 1, f + 1);
      score += Math.max(onset[f], onset[fPrev] * 0.8, onset[fNext] * 0.8);

      const halfT = t + spb * 0.5;
      if (halfT < durationSec) {
        const fh = Math.min(onset.length - 1, Math.round(halfT / frameDuration));
        score += onset[fh] * 0.45;
      }
    }
    if (score > bestPhaseScore) {
      bestPhaseScore = score;
      bestPhase = phase;
    }
  }

  return { bpm, beatPhase: bestPhase };
}

function generateDifficultyChart(diff, data) {
  const { onset, bassOnset, rms, tilt, frameDuration, duration, bpm, beatPhase } = data;
  const numFrames = onset.length;
  const spb = 60 / bpm;

  // Difficulty tuning knobs
  const cfg = {
    easy:    { mult: 1.50, absMin: 0.080, minGap: Math.max(0.34, spb * 0.70), chordThresh: 99,   holdProb: 0.24, fillExt: false, gridDiv: 2 },
    medium:  { mult: 1.25, absMin: 0.058, minGap: Math.max(0.21, spb * 0.44), chordThresh: 0.54, holdProb: 0.26, fillExt: false, gridDiv: 4 },
    hard:    { mult: 1.06, absMin: 0.042, minGap: Math.max(0.14, spb * 0.28), chordThresh: 0.36, holdProb: 0.22, fillExt: false, gridDiv: 4 },
    extreme: { mult: 0.88, absMin: 0.028, minGap: Math.max(0.092, spb * 0.19), chordThresh: 0.26, holdProb: 0.14, fillExt: true,  gridDiv: 4 },
  }[diff];

  // Global RMS reference & rolling 2-second normalized section energy curve
  let avgRms = 0;
  for (let i = 0; i < numFrames; i++) avgRms += rms[i];
  avgRms /= Math.max(1, numFrames);
  const silenceFloor = avgRms * 0.16;

  const sectionRadius = Math.max(1, Math.round(1.0 / frameDuration));
  const sectionEnergy = new Float32Array(numFrames);
  let runningRms = 0;
  let winCount = 0;
  for (let i = 0; i < Math.min(numFrames, sectionRadius); i++) {
    runningRms += rms[i];
    winCount++;
  }
  for (let f = 0; f < numFrames; f++) {
    const addIdx = f + sectionRadius;
    const remIdx = f - sectionRadius - 1;
    if (addIdx < numFrames) { runningRms += rms[addIdx]; winCount++; }
    if (remIdx >= 0) { runningRms -= rms[remIdx]; winCount--; }
    sectionEnergy[f] = Math.min(1, (runningRms / Math.max(1, winCount)) / (avgRms * 1.65 + 1e-6));
  }

  // Normalize bassOnset
  let maxBass = 0.0001;
  for (let i = 0; i < numFrames; i++) if (bassOnset[i] > maxBass) maxBass = bassOnset[i];

  // Adaptive local threshold peak picking + soft beat-grid quantization
  const winRadius = Math.round(0.45 / frameDuration);
  const gridStep = spb / cfg.gridDiv;
  const peaks = [];
  let lastPeakTime = -1;

  for (let f = 2; f < numFrames - 2; f++) {
    const rawT = f * frameDuration;
    if (rawT < 0.35 || rawT > duration - 0.65) continue;
    if (rms[f] < silenceFloor) continue;

    // Local maximum check
    const cur = onset[f];
    if (cur < onset[f - 1] || cur <= onset[f + 1]) continue;

    // Local moving mean
    const ws = Math.max(0, f - winRadius);
    const we = Math.min(numFrames, f + winRadius);
    let localSum = 0;
    for (let k = ws; k < we; k++) localSum += onset[k];
    const localMean = localSum / Math.max(1, we - ws);

    // Quiet sections raise threshold slightly for natural phrasing; choruses lower it slightly
    const energyMod = 1.12 - sectionEnergy[f] * 0.22;
    const threshold = Math.max(cfg.absMin, localMean * cfg.mult * energyMod);
    if (cur < threshold) continue;

    // Beat-alignment priority score & soft beat-grid pull (0.055s window, 0.85 pull)
    const beatK = Math.round((rawT - beatPhase) / spb);
    const beatDist = Math.abs(rawT - (beatPhase + beatK * spb));
    const halfStep = spb * 0.5;
    const halfK = Math.round((rawT - beatPhase) / halfStep);
    const halfDist = Math.abs(rawT - (beatPhase + halfK * halfStep));
    const beatBoost = beatDist <= 0.055 ? 1.45 : halfDist <= 0.050 ? 1.20 : 1.0;
    const bassNorm = bassOnset[f] / maxBass;
    const priorityScore = (cur + bassNorm * 0.35) * beatBoost;

    const kGrid = Math.round((rawT - beatPhase) / gridStep);
    const gridT = beatPhase + kGrid * gridStep;
    const deltaGrid = gridT - rawT;
    let snappedT = rawT;
    if (Math.abs(deltaGrid) <= 0.055 && gridT >= 0.30 && gridT <= duration - 0.6) {
      snappedT = rawT + deltaGrid * 0.85;
    }

    if (snappedT - lastPeakTime < cfg.minGap) {
      if (peaks.length > 0 && priorityScore > peaks[peaks.length - 1].score * 1.12) {
        peaks.pop();
      } else {
        continue;
      }
    }

    // Check sustained energy after peak for natural hold notes
    let sustainFrames = 0;
    const baseRms = rms[f];
    for (let k = f + 1; k < Math.min(numFrames - 1, f + Math.round(1.35 / frameDuration)); k++) {
      if (rms[k] >= baseRms * 0.62 && onset[k] < threshold * 0.95) {
        sustainFrames++;
      } else {
        break;
      }
    }
    const sustainSec = sustainFrames * frameDuration;
    peaks.push({
      time: Number(snappedT.toFixed(3)),
      strength: cur,
      score: priorityScore,
      bass: bassNorm,
      brightness: tilt[f],
      energy: sectionEnergy[f],
      sustainSec,
    });
    lastPeakTime = snappedT;
  }

  // Fallback safeguard: if an ambient track had very few transients, add beat-grid pulses where audio is audible
  if (peaks.length < Math.max(12, Math.floor(duration / 3))) {
    const step = diff === 'easy' ? spb * 2 : diff === 'medium' ? spb : diff === 'hard' ? spb * 0.5 : spb * 0.33;
    const startT = beatPhase >= 0.5 ? beatPhase : beatPhase + spb;
    for (let t = startT; t < duration - 0.8; t += step) {
      const f = Math.min(numFrames - 1, Math.floor(t / frameDuration));
      if (rms[f] >= silenceFloor) {
        peaks.push({
          time: Number(t.toFixed(3)),
          strength: 0.35,
          bass: 0.3,
          brightness: tilt[f],
          energy: sectionEnergy[f],
          sustainSec: 0,
        });
      }
    }
    peaks.sort((a, b) => a.time - b.time);
  }

  // Convert peaks into playable 4-lane Magic Tiles chart
  const notes = [];
  let prevLane = 1;
  let prevBright = 0.5;
  let lastSlideTime = -10;
  const laneBusyUntil = [-1, -1, -1, -1];

  for (let i = 0; i < peaks.length; i++) {
    const p = peaks[i];
    const nextP = peaks[i + 1];

    // Map smoothed spectral tilt change to melodic lane motion
    let lane;
    if (i === 0) {
      lane = 1;
    } else if (p.brightness > prevBright + 0.04) {
      lane = (prevLane + 1) % 4;
    } else if (p.brightness < prevBright - 0.04) {
      lane = (prevLane + 3) % 4;
    } else {
      // Flowing zigzag
      const step = (i % 3 === 0) ? 2 : 1;
      lane = (prevLane + step) % 4;
    }

    // Ensure lane is free
    if (p.time < laneBusyUntil[lane] + 0.1) {
      let chosen = -1;
      for (let offset = 1; offset <= 3; offset++) {
        const cand = (lane + offset) % 4;
        if (p.time >= laneBusyUntil[cand] + 0.1) { chosen = cand; break; }
      }
      if (chosen === -1) continue;
      lane = chosen;
    }

    // Decide whether this tile is a Hold tile (more common during melodic/calm phrases)
    let holdDur = 0;
    const gapToNext = nextP ? nextP.time - p.time : 1.0;
    const holdBoost = p.energy < 0.55 ? 0.12 : 0;
    if (p.sustainSec >= 0.34 && gapToNext >= 0.42 && ((i * 7) % 10) / 10 < (cfg.holdProb + holdBoost)) {
      holdDur = Number(Math.min(p.sustainSec * 0.8, gapToNext - 0.12, 1.8).toFixed(3));
      if (holdDur < 0.26) holdDur = 0;
    }

    let slidePath = null;
    if (holdDur >= 0.58 && p.energy >= 0.50 && p.time >= 4.0 && p.time - lastSlideTime >= 8.5) {
      const kind = diff === 'easy' ? 'diag' : (i % 2 === 0 ? 'diag' : 'zigzag');
      const dir = p.brightness >= prevBright ? 1 : -1;
      slidePath = buildSlidePath(lane, kind, dir);
      lastSlideTime = p.time;
    }

    const tile = {
      time: p.time,
      lane,
      duration: holdDur,
      isChord: false,
      ...(slidePath ? { slidePath } : {}),
    };
    notes.push(tile);
    if (slidePath) {
      const endUntil = p.time + holdDur + 0.14;
      for (let l = 0; l < 4; l++) laneBusyUntil[l] = Math.max(laneBusyUntil[l], endUntil);
      prevLane = slidePath[slidePath.length - 1].lane;
    } else {
      laneBusyUntil[lane] = p.time + holdDur;
      prevLane = lane;
    }
    prevBright = prevBright * 0.5 + p.brightness * 0.5;

    // Add simultaneous double-chord tile on strong bass drops during energetic sections
    if (!holdDur && p.bass >= cfg.chordThresh && p.energy >= 0.42 && i > 1) {
      const chordLane = (lane + 2) % 4;
      if (p.time >= laneBusyUntil[chordLane] + 0.1) {
        tile.isChord = true;
        notes.push({
          time: p.time,
          lane: chordLane,
          duration: 0,
          isChord: true,
        });
        laneBusyUntil[chordLane] = p.time;
      }
    }

    // Extreme mode: inject extra 16th-note subdivisions during energetic sections with gaps
    if (cfg.fillExt && nextP && !holdDur && gapToNext >= spb * 0.72 && gapToNext <= spb * 1.7 && p.strength > 0.22 && p.energy >= 0.48) {
      const midTime = Number((p.time + gapToNext * 0.5).toFixed(3));
      const fillLane = (lane + (i % 2 === 0 ? 1 : 3)) % 4;
      if (midTime >= laneBusyUntil[fillLane] + 0.08) {
        notes.push({
          time: midTime,
          lane: fillLane,
          duration: 0,
          isChord: false,
        });
        laneBusyUntil[fillLane] = midTime;
        prevLane = fillLane;
      }
    }
  }

  return sanitizeChartPlayability(notes, diff);
}

/**
 * Draw waveform preview on a <canvas> element
 */
function drawWaveform(canvas, waveform) {
  if (!canvas || !waveform || !waveform.length) return;
  const dpr = window.devicePixelRatio || 1;
  const w = canvas.clientWidth || 600;
  const h = canvas.clientHeight || 76;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);

  ctx.fillStyle = '#0f1b2d';
  ctx.fillRect(0, 0, w, h);

  const barW = w / waveform.length;
  const midY = h / 2;

  for (let i = 0; i < waveform.length; i++) {
    const amp = Math.max(0.06, waveform[i]);
    const barH = amp * (h * 0.78);
    const x = i * barW;

    const grad = ctx.createLinearGradient(0, midY - barH / 2, 0, midY + barH / 2);
    grad.addColorStop(0, '#38bdf8');
    grad.addColorStop(0.5, '#0ea5e9');
    grad.addColorStop(1, '#0284c7');

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(x + 1, midY - barH / 2, Math.max(2, barW - 2), barH, 2);
    ctx.fill();
  }
}

// ===== js/youtube-player.js =====
// YouTube URL parsing, oEmbed metadata lookup, direct search, automatic BPM detection,
// IFrame Player API wrapper, and musical phrase-structured 4-difficulty chart generator.
function getApiBaseUrl() {
  try {
    const fromWin = typeof window !== 'undefined' && typeof window.MTS_API_BASE === 'string' ? window.MTS_API_BASE : '';
    const fromStorage = typeof localStorage !== 'undefined' ? (localStorage.getItem('mts_api_base') || '') : '';
    return (fromWin || fromStorage).trim().replace(/\/+$/, '');
  } catch {
    return '';
  }
}
function parseYouTubeId(input) {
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
function getYouTubeThumb(videoId) {
  return `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
}
async function fetchYouTubeMetadata(videoId) {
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
async function searchYouTubeVideos(query, { signal } = {}) {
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
async function autoDetectYouTubeBpm({ title = '', artist = '' } = {}) {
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
function waitForYouTubeAPI(timeoutMs = 8000) {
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
class DirectYouTubeEmbed {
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
function guessBpmFromTitle(title = '', artist = '') {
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
function generateYouTubeCharts({ videoId, bpm = 120, duration = 180, startOffset = 0, beatOffset = 0 }) {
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

// ===== js/game-engine.js =====
// Magic Tiles 3 Canvas 2D Rhythm Engine
// Supports Built-in Web Audio Piano songs, Local Audio files, and YouTube IFrame synced songs
// with Start-tile launch, tap & hold tiles, chord links, empty-lane red flash, fever atmosphere,
// multi-touch/mouse & keyboard controls, and accurate star/crown progression.
const LANE_COUNT = 4;
const HIT_LINE_RATIO = 0.80; // Judgment line at 80% vertical height
class GameEngine {
  constructor({ canvas, synth, callbacks }) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.synth = synth;
    this.cb = callbacks || {};

    this.rafId = null;
    this.state = 'idle'; // 'idle' | 'loading' | 'waiting_start' | 'playing' | 'paused' | 'ended'

    this.song = null;
    this.difficulty = 'medium';
    this.diffCfg = DIFFICULTY_CONFIG.medium;
    this.settings = null;

    // Chart & backing runtime arrays
    this.notes = [];
    this.backing = [];
    this.backingIdx = 0;

    // Clocks & media players
    this.songTime = 0;
    this.duration = 60;
    this.startOffset = 0;
    this.clockOriginPerf = 0;
    this.clockOriginSong = 0;

    this.localAudio = null;
    this.localObjectUrl = null;
    this.ytPlayer = null;
    this.ytContainerId = 'yt-game-player';
    this.ytBuffering = false;
    this.ytLastTime = 0;
    this.ytLastPerf = 0;
    this.ytState = -1;
    this.ytWaitingAudio = false;
    this.ytLastRawTime = -1;
    this.ytWatchdogTimer = null;
    this.ytStatusOverlay = '';
    this.ytErrorCode = null;
    this.ytInitialSeekDone = false;

    // Input state (4 lanes)
    this.lanePressed = [false, false, false, false];
    this.laneFlash = [0, 0, 0, 0]; // positive = hit glow, negative = red miss flash
    this.laneMissRect = [0, 0, 0, 0]; // countdown timer for iconic red wrong-tile flash
    this.laneMissY = [0, 0, 0, 0]; // vertical center for red wrong-tile flash
    this.activeHolds = [null, null, null, null];
    this.pointerToLane = new Map();
    this.pointerPositions = new Map();

    // Scoring & feedback
    this.score = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.counts = { perfect: 0, great: 0, good: 0, miss: 0 };
    this.lives = 1;
    this.maxLives = 1;
    this.starsEarned = 0;
    this.crownEarned = false;

    // Visual effects
    this.particles = [];
    this.ripples = [];
    this.hitTileFlashes = [];
    this.judgmentPop = null; // { text, color, born, combo }
    this.shakeTime = 0;
    this.feverBlend = 0;
    this.pulseBeat = 0;
    this.ambientMotes = Array.from({ length: 18 }, (_, idx) => ({
      x: ((idx * 0.6180339) % 1),
      y: ((idx * 0.371) % 1),
      r: 2.2 + (idx % 4) * 1.4,
      speed: 0.015 + (idx % 5) * 0.006,
      phase: idx * 0.9,
      alpha: 0.12 + (idx % 3) * 0.07,
    }));

    // Viewport dims
    this.width = 420;
    this.height = 760;
    this.dpr = window.devicePixelRatio || 1;

    this._bindEvents();
  }

  _bindEvents() {
    this._onResize = () => this.resize();
    this._onKeyDown = (e) => this.handleKeyDown(e);
    this._onKeyUp = (e) => this.handleKeyUp(e);
    this._onPointerDown = (e) => this.handlePointerDown(e);
    this._onPointerMove = (e) => this.handlePointerMove(e);
    this._onPointerUp = (e) => this.handlePointerUp(e);

    window.addEventListener('resize', this._onResize);
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    this.canvas.addEventListener('pointerdown', this._onPointerDown);
    window.addEventListener('pointermove', this._onPointerMove);
    window.addEventListener('pointerup', this._onPointerUp);
    window.addEventListener('pointercancel', this._onPointerUp);
  }

  destroy() {
    this.stop();
    window.removeEventListener('resize', this._onResize);
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    this.canvas?.removeEventListener('pointerdown', this._onPointerDown);
    window.removeEventListener('pointermove', this._onPointerMove);
    window.removeEventListener('pointerup', this._onPointerUp);
    window.removeEventListener('pointercancel', this._onPointerUp);
  }

  resize() {
    const parent = this.canvas.parentElement;
    if (!parent) return;
    const rect = parent.getBoundingClientRect();
    this.width = Math.max(280, rect.width);
    this.height = Math.max(400, rect.height);
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  updateSettings(settings) {
    this.settings = settings;
    this.synth.setVolumes(settings.musicVolume, settings.sfxVolume);
    if (this.localAudio) {
      this.localAudio.volume = 1; // routed via Web Audio musicGain
    }
    if (this.ytPlayer && typeof this.ytPlayer.setVolume === 'function') {
      try { this.ytPlayer.setVolume(Math.round(settings.musicVolume * 100)); } catch {}
    }
  }

  _getThemePalette() {
    const themeId = this.settings?.theme || 'sky';
    return APP_THEMES.find((t) => t.id === themeId) || APP_THEMES[0];
  }

  _getLayoutMetrics() {
    const h = this.height;
    const hitY = h * HIT_LINE_RATIO;
    const pxPerSec = this.diffCfg.scrollPxPerSec * (h / 760);
    const tileBaseH = Math.max(108, Math.min(156, h * 0.175));
    return { hitY, pxPerSec, tileBaseH };
  }

  _getTileBounds(note, viewTime, metrics = this._getLayoutMetrics()) {
    const { hitY, pxPerSec, tileBaseH } = metrics;
    const bottomY = hitY - (note.time - viewTime) * pxPerSec;
    const holdPx = note.duration > 0
      ? Math.max(tileBaseH + 34, note.duration * pxPerSec + tileBaseH * 0.55)
      : tileBaseH;
    const topY = bottomY - holdPx;
    return { topY, bottomY, holdPx, centerY: topY + holdPx * 0.5 };
  }

  _buildRuntimeNotes(rawChart) {
    const sanitized = sanitizeChartPlayability(rawChart || [], this.difficulty || 'medium');
    const notes = sanitized.map((n, idx) => ({
      id: idx,
      time: n.time,
      lane: n.lane,
      duration: n.duration || 0,
      midi: n.midi || null,
      isChord: Boolean(n.isChord),
      slidePath: Array.isArray(n.slidePath) ? n.slidePath.map((wp) => ({ ...wp })) : null,
      isStart: idx === 0,
      state: 'pending', // 'pending' | 'holding' | 'hit' | 'missed'
      holdProgress: 0,
      hitAt: 0,
    }));

    if (this.song?.source === 'youtube' && notes.length > 0 && notes[0].time > this.startOffset + 0.2) {
      notes[0].isStart = false;
      notes.unshift({
        id: -1,
        time: Number(this.startOffset.toFixed(3)),
        lane: (notes[0].lane + 1) % LANE_COUNT,
        duration: 0,
        midi: null,
        isChord: false,
        isStart: true,
        state: 'pending',
        holdProgress: 0,
        hitAt: 0,
      });
      notes.forEach((n, idx) => { n.id = idx; });
    }
    return notes;
  }

  async loadSession({ song, difficulty, settings, audioBlob = null, ytContainerId = 'yt-game-player' }) {
    this.stop();
    this.resize();

    this.song = song;
    this.difficulty = difficulty;
    this.diffCfg = DIFFICULTY_CONFIG[difficulty] || DIFFICULTY_CONFIG.medium;
    this.settings = settings;
    this.ytContainerId = ytContainerId;
    this.synth.setVolumes(settings.musicVolume, settings.sfxVolume);

    this.startOffset = Number(song.startOffset || 0);
    // Clone notes so runtime flags never mutate stored song data
    const rawChart = (song.charts && song.charts[difficulty]) || [];
    this.notes = this._buildRuntimeNotes(rawChart);

    this.backing = Array.isArray(song.backing) ? song.backing : [];
    this.backingIdx = 0;

    const lastNoteEnd = this.notes.length
      ? this.notes[this.notes.length - 1].time + (this.notes[this.notes.length - 1].duration || 0) + 1.8
      : 30;
    this.duration = Math.max(song.duration || 0, lastNoteEnd);

    // Ruleset lives
    if (settings.ruleset === 'classic') {
      this.maxLives = 1;
      this.lives = 1;
    } else if (settings.ruleset === 'lives') {
      this.maxLives = 3;
      this.lives = 3;
    } else {
      this.maxLives = Infinity;
      this.lives = Infinity;
    }

    // Reset runtime stats
    this.score = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.counts = { perfect: 0, great: 0, good: 0, miss: 0 };
    this.starsEarned = 0;
    this.crownEarned = false;
    this.particles = [];
    this.ripples = [];
    this.hitTileFlashes = [];
    this.judgmentPop = null;
    this.lanePressed = [false, false, false, false];
    this.laneFlash = [0, 0, 0, 0];
    this.laneMissRect = [0, 0, 0, 0];
    this.laneMissY = [0, 0, 0, 0];
    this.activeHolds = [null, null, null, null];
    this.feverBlend = 0;
    this.shakeTime = 0;

    // Position the very first "EMPEZAR" tile right above the judgment line so player taps to begin!
    const firstTime = this.notes.length ? this.notes[0].time : this.startOffset;
    this.songTime = firstTime;

    this.state = 'loading';
    this._emitHud();

    // Prepare audio backend according to song source
    if (song.source === 'local') {
      if (!audioBlob) throw new Error('No se encontró el archivo de audio local.');
      await this._prepareLocalAudio(audioBlob);
    } else if (song.source === 'youtube') {
      await this._prepareYouTube(song.videoId, ytContainerId);
    } else {
      // Built-in Web Audio song
      this.synth.ensureContext();
    }

    this.state = 'waiting_start';
    this.cb.onReady?.();
    this._startLoop();
  }

  async _prepareLocalAudio(blob) {
    this.localObjectUrl = URL.createObjectURL(blob);
    const audio = new Audio();
    audio.src = this.localObjectUrl;
    audio.preload = 'auto';
    audio.crossOrigin = 'anonymous';
    await new Promise((resolve, reject) => {
      const ok = () => { cleanup(); resolve(); };
      const fail = () => { cleanup(); reject(new Error('No se pudo cargar el audio local.')); };
      const cleanup = () => {
        audio.removeEventListener('canplaythrough', ok);
        audio.removeEventListener('loadeddata', ok);
        audio.removeEventListener('error', fail);
      };
      audio.addEventListener('canplaythrough', ok);
      audio.addEventListener('loadeddata', ok);
      audio.addEventListener('error', fail);
      audio.load();
    });
    this.localAudio = audio;
    this.synth.connectAudioElement(audio);
  }

  _applyYtIframeAttrs() {
    try {
      const iframe = this.ytPlayer?.getIframe?.();
      if (iframe) {
        iframe.referrerPolicy = 'strict-origin-when-cross-origin';
        iframe.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
      }
    } catch {}
  }

  _clearYouTubeWatchdog() {
    if (this.ytWatchdogTimer) {
      clearTimeout(this.ytWatchdogTimer);
      this.ytWatchdogTimer = null;
    }
  }

  _armYouTubeWatchdog(delayMs = 2200) {
    this._clearYouTubeWatchdog();
    this.ytWatchdogTimer = setTimeout(() => {
      this.ytWatchdogTimer = null;
      if (this.state !== 'playing' || !this.ytPlayer || !this.ytWaitingAudio || this.ytErrorCode !== null) return;
      const st = this.ytPlayer.getPlayerState?.();
      if (st !== 1 && st !== 3) {
        this.ytStatusOverlay = 'Pulsa ▶ en el reproductor de YouTube';
        this.cb.onSyncStatus?.('Pulsa ▶ en el vídeo');
        this.cb.onRuntimeError?.('Tu navegador pausó el audio automático: pulsa ▶ en el reproductor lateral de YouTube para iniciar la música.');
      }
    }, delayMs);
  }

  _mapYouTubeError(code) {
    if (code === 153) {
      if (window.location.protocol === 'file:') {
        return 'Error 153: YouTube bloquea el audio cuando abres el HTML con doble clic (file://). Ejecuta "node server.js" y abre http://localhost:3000.';
      }
      return 'Error 153 de YouTube: el navegador o una extensión bloqueó la referencia del reproductor. Prueba recargando o desactivando bloqueadores para localhost.';
    }
    if (code === 101 || code === 150) {
      return 'El propietario de este vídeo desactivó la reproducción insertada (Error ' + code + '). Prueba otra versión (Lyrics / Audio / Cover).';
    }
    if (code === 100) {
      return 'Vídeo de YouTube no encontrado o privado (Error 100).';
    }
    if (code === 2 || code === 5) {
      return `No se pudo reproducir este vídeo en el reproductor web (Error ${code}).`;
    }
    return `Error de YouTube (código ${code}). Prueba con otro enlace.`;
  }

  _handleYouTubeError(code, rejectOnce = null) {
    if (this.state === 'idle') return;
    this._clearYouTubeWatchdog();
    this.ytErrorCode = code;
    this.ytBuffering = false;
    this.ytWaitingAudio = false;
    const msg = this._mapYouTubeError(code);
    this.ytStatusOverlay = msg;
    this.cb.onSyncStatus?.(`Error ${code}`);
    if (rejectOnce) {
      rejectOnce(new Error(msg));
    } else {
      this.cb.onRuntimeError?.(msg);
    }
  }

  _handleYouTubeDuration(dur) {
    if (!Number.isFinite(dur) || dur <= 10 || !this.song) return;
    const rounded = Math.round(dur);
    this.duration = Math.max(this.duration, rounded);
    if (this.state === 'loading' && Math.abs(rounded - (this.song.duration || 0)) > 5) {
      const charts = generateYouTubeCharts({
        videoId: this.song.videoId,
        bpm: this.song.bpm || 120,
        duration: rounded,
        startOffset: this.startOffset,
        beatOffset: this.song.beatOffset || 0,
      });
      this.song.duration = rounded;
      this.song.charts = charts;
      this.notes = this._buildRuntimeNotes(charts[this.difficulty] || []);
      const lastNoteEnd = this.notes.length
        ? this.notes[this.notes.length - 1].time + (this.notes[this.notes.length - 1].duration || 0) + 1.8
        : rounded;
      this.duration = Math.max(rounded, lastNoteEnd);
      this.songTime = this.notes.length ? this.notes[0].time : this.startOffset;
      this.cb.onSongDurationDetected?.(rounded, charts);
    }
  }

  _handleYouTubeStateChange(st, target) {
    if (this.state === 'idle' || !this.ytPlayer) return;
    this.ytState = st;

    if (st === 3) {
      this.ytBuffering = true;
      this.ytStatusOverlay = 'Cargando audio de YouTube...';
      this.cb.onSyncStatus?.('Buffering...');
      return;
    }

    if (st === 1) {
      this._clearYouTubeWatchdog();
      this.ytBuffering = false;
      this.ytErrorCode = null;
      try {
        target?.unMute?.();
        target?.setVolume?.(Math.round((this.settings?.musicVolume ?? 0.85) * 100));
      } catch {}

      if (this.state === 'playing') {
        const ytNow = Number(target?.getCurrentTime?.() ?? this.songTime);
        if (this.startOffset > 0 && !this.ytInitialSeekDone && ytNow < this.startOffset - 0.6) {
          this.ytInitialSeekDone = true;
          try { target?.seekTo?.(this.startOffset, true); } catch {}
          return;
        }
        this.ytWaitingAudio = false;
        this.ytStatusOverlay = '';
        this.ytLastRawTime = ytNow;
        this.ytLastTime = ytNow;
        this.ytLastPerf = performance.now();
        if (Math.abs(ytNow - this.songTime) > 0.35) {
          this.songTime = Math.max(this.startOffset, ytNow);
        }
      }
      this.cb.onSyncStatus?.('🔊 Sincronizado');
      return;
    }

    if (st === 2) {
      if (this.state === 'playing' && !this.ytWaitingAudio) {
        this.ytStatusOverlay = 'Audio pausado — Pulsa ▶ en YouTube';
        this.cb.onSyncStatus?.('Pausado');
      }
      return;
    }

    if (st === 0 && this.state === 'playing') {
      this._finishGame(true);
    }
  }

  async _prepareYouTube(videoId, containerId) {
    const container = document.getElementById(containerId);
    if (!container) throw new Error('Contenedor de YouTube no encontrado.');
    container.innerHTML = '';

    const mountDirectFallback = () => {
      this.cb.onSyncStatus?.('Modo directo');
      if (window.location.protocol === 'file:') {
        this.cb.onRuntimeError?.('YouTube bloquea el audio al abrir con doble clic (file://). Usa "node server.js" y abre http://localhost:3000.');
      }
      this.ytPlayer = new DirectYouTubeEmbed(container, {
        videoId,
        startOffset: this.startOffset,
        volume: Math.round((this.settings?.musicVolume ?? 0.85) * 100),
        onDuration: (dur) => this._handleYouTubeDuration(dur),
        onStateChange: (st) => this._handleYouTubeStateChange(st, this.ytPlayer),
        onError: (code) => this._handleYouTubeError(code, null),
      });
    };

    let YT = null;
    try {
      YT = await waitForYouTubeAPI(8000);
    } catch {
      mountDirectFallback();
      return;
    }

    const mount = document.createElement('div');
    container.appendChild(mount);

    try {
      await new Promise((resolve, reject) => {
        let settled = false;
        const timeout = setTimeout(() => {
          if (!settled) {
            settled = true;
            reject(new Error('YT_PLAYER_TIMEOUT'));
          }
        }, 9000);

        const rejectOnce = (err) => {
          if (!settled) {
            settled = true;
            clearTimeout(timeout);
            reject(err);
          }
        };

        const playerVars = {
          enablejsapi: 1,
          autoplay: 0,
          controls: 1,
          modestbranding: 1,
          rel: 0,
          playsinline: 1,
          start: Math.floor(this.startOffset),
        };
        if (window.location.origin && window.location.origin.startsWith('http')) {
          playerVars.origin = window.location.origin;
        }

        this.ytPlayer = new YT.Player(mount, {
          width: '100%',
          height: '100%',
          videoId,
          playerVars,
          events: {
            onReady: (ev) => {
              if (settled) return;
              settled = true;
              clearTimeout(timeout);
              this._applyYtIframeAttrs();
              try {
                ev.target.unMute?.();
                ev.target.setVolume(Math.round((this.settings?.musicVolume ?? 0.85) * 100));
                const dur = ev.target.getDuration?.();
                this._handleYouTubeDuration(dur);
                if (this.startOffset > 0) {
                  ev.target.cueVideoById({ videoId, startSeconds: this.startOffset });
                }
              } catch {}
              this.cb.onSyncStatus?.('Listo');
              resolve();
            },
            onStateChange: (ev) => this._handleYouTubeStateChange(ev.data, ev.target),
            onError: (ev) => this._handleYouTubeError(ev.data, settled ? null : rejectOnce),
          },
        });
        this._applyYtIframeAttrs();
      });
    } catch (err) {
      if (err && err.message === 'YT_PLAYER_TIMEOUT') {
        try { this.ytPlayer?.destroy?.(); } catch {}
        this.ytPlayer = null;
        mountDirectFallback();
        return;
      }
      throw err;
    }
  }

  _beginPlayback(firstNote) {
    this.synth.ensureContext();
    this.state = 'playing';

    const startTime = Math.max(0, (firstNote ? firstNote.time : this.startOffset));
    this.songTime = startTime;
    this.clockOriginPerf = performance.now();
    this.clockOriginSong = startTime;

    // Fast-forward backing index up to startTime
    this.backingIdx = 0;
    while (this.backingIdx < this.backing.length && this.backing[this.backingIdx].time < startTime - 0.05) {
      this.backingIdx++;
    }

    if (this.song.source === 'local' && this.localAudio) {
      try {
        this.localAudio.currentTime = Math.max(0, startTime);
        this.localAudio.play();
      } catch (err) {
        console.warn('Local audio play error:', err);
      }
    } else if (this.song.source === 'youtube' && this.ytPlayer) {
      try {
        this.ytWaitingAudio = true;
        this.ytBuffering = false;
        this.ytLastRawTime = -1;
        this.ytErrorCode = null;
        this.ytInitialSeekDone = false;
        this.ytStatusOverlay = 'Iniciando audio de YouTube...';
        this.cb.onSyncStatus?.('Iniciando...');
        this.ytLastTime = startTime;
        this.ytLastPerf = performance.now();
        this.ytPlayer.unMute?.();
        this.ytPlayer.setVolume?.(Math.round((this.settings?.musicVolume ?? 0.85) * 100));
        if (this.startOffset > 0) {
          const curYt = Number(this.ytPlayer.getCurrentTime?.() || 0);
          if (Math.abs(curYt - this.startOffset) > 0.6) {
            this.ytPlayer.seekTo(this.startOffset, true);
          }
        }
        this.ytPlayer.playVideo();
        this._armYouTubeWatchdog(2200);
      } catch (err) {
        console.warn('YouTube play error:', err);
      }
    }
  }

  pause() {
    if (this.state !== 'playing') return;
    this.state = 'paused';
    this._clearYouTubeWatchdog();
    this.ytWaitingAudio = false;
    this.ytStatusOverlay = '';
    if (this.localAudio) this.localAudio.pause();
    if (this.ytPlayer && typeof this.ytPlayer.pauseVideo === 'function') {
      try { this.ytPlayer.pauseVideo(); } catch {}
    }
    // Release active holds cleanly
    this.activeHolds = [null, null, null, null];
    this.lanePressed = [false, false, false, false];
  }

  resume() {
    if (this.state !== 'paused') return;
    this.state = 'playing';
    this.clockOriginPerf = performance.now();
    this.clockOriginSong = this.songTime;

    if (this.localAudio) {
      this.localAudio.currentTime = Math.max(0, this.songTime);
      this.localAudio.play().catch(() => {});
    } else if (this.ytPlayer && typeof this.ytPlayer.playVideo === 'function') {
      try {
        this.ytWaitingAudio = true;
        this.ytStatusOverlay = 'Reanudando audio...';
        this.cb.onSyncStatus?.('Reanudando...');
        this.ytLastTime = this.songTime;
        this.ytLastPerf = performance.now();
        const curYt = Number(this.ytPlayer.getCurrentTime?.() || 0);
        if (Math.abs(curYt - this.songTime) > 0.35) {
          this.ytPlayer.seekTo?.(this.songTime, true);
        }
        this.ytPlayer.playVideo();
        this._armYouTubeWatchdog(2000);
      } catch {}
    }
  }

  stop() {
    this.state = 'idle';
    this._clearYouTubeWatchdog();
    this.ytState = -1;
    this.ytBuffering = false;
    this.ytWaitingAudio = false;
    this.ytLastRawTime = -1;
    this.ytStatusOverlay = '';
    this.ytErrorCode = null;
    this.ytInitialSeekDone = false;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.localAudio) {
      try { this.localAudio.pause(); } catch {}
      this.localAudio.src = '';
      this.localAudio = null;
    }
    if (this.localObjectUrl) {
      URL.revokeObjectURL(this.localObjectUrl);
      this.localObjectUrl = null;
    }
    if (this.ytPlayer) {
      try { this.ytPlayer.destroy(); } catch {}
      this.ytPlayer = null;
    }
    const ytHost = document.getElementById(this.ytContainerId || 'yt-game-player');
    if (ytHost) ytHost.innerHTML = '';
    this.hitTileFlashes = [];
    this.laneMissY = [0, 0, 0, 0];
    this.pointerToLane.clear();
    this.pointerPositions.clear();
  }

  // ==================== INPUT HANDLING ====================
  _resolveLaneFromKey(e) {
    const keys = this.settings?.keys || ['KeyD', 'KeyF', 'KeyJ', 'KeyK'];
    let lane = keys.indexOf(e.code);
    if (lane === -1 && e.key) {
      const k = e.key.toUpperCase();
      const labels = this.settings?.keyLabels || ['D', 'F', 'J', 'K'];
      lane = labels.findIndex((lbl) => lbl.toUpperCase() === k);
    }
    if (lane === -1) {
      const alt = ['ArrowLeft', 'ArrowDown', 'ArrowUp', 'ArrowRight'];
      lane = alt.indexOf(e.code);
    }
    return lane;
  }

  handleKeyDown(e) {
    if (e.repeat) return;
    if (this.state !== 'waiting_start' && this.state !== 'playing') return;

    if (e.code === 'Escape') {
      e.preventDefault();
      if (this.state === 'playing') this.cb.onRequestPause?.();
      return;
    }

    if (this.state === 'waiting_start' && (e.code === 'Space' || e.code === 'Enter')) {
      e.preventDefault();
      const startLane = this.notes[0]?.lane ?? 0;
      this._pressLane(startLane);
      return;
    }

    const lane = this._resolveLaneFromKey(e);
    if (lane === -1) return;

    e.preventDefault();
    this._pressLane(lane);
  }

  handleKeyUp(e) {
    const lane = this._resolveLaneFromKey(e);
    if (lane === -1) return;
    this._releaseLane(lane);
  }

  handlePointerDown(e) {
    if (this.state !== 'waiting_start' && this.state !== 'playing') return;
    e.preventDefault();
    try { this.canvas.focus({ preventScroll: true }); } catch {}
    const rect = this.canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * this.width;
    const y = ((e.clientY - rect.top) / Math.max(1, rect.height)) * this.height;
    const lane = Math.max(0, Math.min(LANE_COUNT - 1, Math.floor((x / this.width) * LANE_COUNT)));
    this.pointerToLane.set(e.pointerId, lane);
    this.pointerPositions.set(e.pointerId, { lane, x, y });
    this._pressLane(lane, { isPointer: true, pointerY: y });
  }

  handlePointerMove(e) {
    if (this.state !== 'playing') return;
    if (!this.pointerToLane.has(e.pointerId)) return;
    const rect = this.canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * this.width;
    const y = ((e.clientY - rect.top) / Math.max(1, rect.height)) * this.height;
    const newLane = Math.max(0, Math.min(LANE_COUNT - 1, Math.floor((x / this.width) * LANE_COUNT)));
    const oldLane = this.pointerToLane.get(e.pointerId);
    this.pointerPositions.set(e.pointerId, { lane: newLane, x, y });

    if (newLane !== oldLane) {
      const held = this.activeHolds[oldLane];
      if (held && held.state === 'holding' && Array.isArray(held.slidePath)) {
        this.activeHolds[oldLane] = null;
        this.activeHolds[newLane] = held;
        this.lanePressed[oldLane] = false;
        this.lanePressed[newLane] = true;
        this.laneFlash[newLane] = 0.75;
        this.pointerToLane.set(e.pointerId, newLane);
        this._spawnBurst(newLane, Math.max(24, Math.min(this.height - 24, y)), '#38bdf8', 5);
      }
    }
  }

  handlePointerUp(e) {
    this.pointerPositions.delete(e.pointerId);
    if (!this.pointerToLane.has(e.pointerId)) return;
    const lane = this.pointerToLane.get(e.pointerId);
    this.pointerToLane.delete(e.pointerId);
    this._releaseLane(lane);
  }

  _getSlideLaneAt(note, progress) {
    const path = note?.slidePath;
    if (!Array.isArray(path) || path.length < 2) return note?.lane || 0;
    const t = Math.max(0, Math.min(1, Number(progress) || 0));
    for (let i = 0; i < path.length - 1; i++) {
      const a = path[i];
      const b = path[i + 1];
      if (t <= b.t || i === path.length - 2) {
        const span = Math.max(1e-5, b.t - a.t);
        const local = Math.max(0, Math.min(1, (t - a.t) / span));
        return a.lane + (b.lane - a.lane) * local;
      }
    }
    return path[path.length - 1].lane;
  }

  _findActiveHoldForLaneTransfer(lane) {
    for (let l = 0; l < LANE_COUNT; l++) {
      const held = this.activeHolds[l];
      if (!held || held.state !== 'holding' || !Array.isArray(held.slidePath)) continue;
      const curFloat = this._getSlideLaneAt(held, held.holdProgress || 0);
      const touchesLane = held.slidePath.some((wp) => wp.lane === lane);
      if (touchesLane || Math.abs(curFloat - lane) <= 1.05) {
        return { held, fromLane: l };
      }
    }
    return null;
  }

  _transferActiveHold(fromLane, toLane, held, effectY) {
    this.activeHolds[fromLane] = null;
    this.activeHolds[toLane] = held;
    this.laneFlash[toLane] = 0.85;
    this.score += Math.round(25 * this.diffCfg.scoreMult);
    this._spawnBurst(toLane, effectY, '#38bdf8', 7);
    this._emitHud();
  }

  _pressLane(lane, opts = {}) {
    this.lanePressed[lane] = true;
    const isPointer = Boolean(opts.isPointer && Number.isFinite(opts.pointerY));
    const metrics = this._getLayoutMetrics();

    // Waiting for user to tap the iconic Start Tile ("EMPEZAR")
    if (this.state === 'waiting_start') {
      const first = this.notes[0];
      if (!first || first.lane === lane) {
        if (first) {
          const bounds = this._getTileBounds(first, first.time, metrics);
          const effectY = isPointer
            ? Math.max(bounds.topY + 12, Math.min(bounds.bottomY - 12, opts.pointerY))
            : metrics.hitY;
          this._beginPlayback(first);
          this._registerHit(first, 0, 'perfect', {
            effectY,
            isDirectPointer: isPointer,
            bounds,
          });
        } else {
          this._beginPlayback(null);
        }
      } else {
        // Gentle visual nudge on the start tile without punishing before game begins
        this.laneMissRect[lane] = 0.22;
        this.laneMissY[lane] = isPointer ? opts.pointerY : metrics.hitY - metrics.tileBaseH * 0.26;
      }
      return;
    }

    if (this.state !== 'playing') return;

    const offsetSec = (this.settings?.syncOffsetMs || 0) / 1000;
    const judgeTime = this.songTime + offsetSec;

    // Direct on-tile pointer clicking (mouse/touch anywhere on a falling tile)
    if (isPointer) {
      let directHit = null;
      let directBounds = null;
      let bestDist = Infinity;

      for (let i = 0; i < this.notes.length; i++) {
        const n = this.notes[i];
        if (n.state !== 'pending') continue;
        const b = this._getTileBounds(n, judgeTime, metrics);
        if (b.bottomY < -24) break;
        if (b.topY > this.height + 24) continue;
        if (n.lane !== lane) continue;
        if (opts.pointerY >= b.topY - 14 && opts.pointerY <= b.bottomY + 14) {
          const dist = Math.abs(opts.pointerY - b.centerY);
          if (dist < bestDist) {
            bestDist = dist;
            directHit = n;
            directBounds = b;
          }
        }
      }

      if (directHit && directBounds) {
        let quality = 'good';
        if (directHit.duration > 0) {
          if (opts.pointerY >= directBounds.topY + 12 && opts.pointerY <= directBounds.bottomY - 4) {
            quality = 'perfect';
          } else if (opts.pointerY >= directBounds.topY && opts.pointerY <= directBounds.bottomY + 6) {
            quality = 'great';
          }
        } else {
          const normDist = Math.abs(opts.pointerY - directBounds.centerY) / Math.max(1, directBounds.holdPx * 0.5);
          if (normDist <= 0.62) quality = 'perfect';
          else if (normDist <= 1.05) quality = 'great';
        }
        const effectY = Math.max(directBounds.topY + 12, Math.min(directBounds.bottomY - 12, opts.pointerY));
        this._registerHit(directHit, 0, quality, {
          effectY,
          isDirectPointer: true,
          bounds: directBounds,
        });
        return;
      }

      // If pointer clicked near/below the bottom keycaps, allow hitting any visible tile in that lane
      if (opts.pointerY >= metrics.hitY - 14) {
        const bottomHit = this._findBottomWindowNote(lane, judgeTime, metrics);
        if (bottomHit) {
          const effectY = Math.max(20, Math.min(this.height - 20, bottomHit.bounds.centerY));
          this._registerHit(bottomHit.note, bottomHit.absDelta, bottomHit.quality, {
            effectY,
            isDirectPointer: true,
            bounds: bottomHit.bounds,
          });
          return;
        }
      }

      // Check if an active diagonal/zig-zag slider is passing through this lane
      const pointerTransfer = this._findActiveHoldForLaneTransfer(lane);
      if (pointerTransfer) {
        this._transferActiveHold(pointerTransfer.fromLane, lane, pointerTransfer.held, opts.pointerY);
        return;
      }

      // Empty white lane click -> red flash at clicked position
      this.laneMissRect[lane] = 0.42;
      this.laneMissY[lane] = Math.max(
        metrics.tileBaseH * 0.5,
        Math.min(this.height - metrics.tileBaseH * 0.5, opts.pointerY)
      );
      this.laneFlash[lane] = -1;
      this.shakeTime = 0.22;
      this.synth.playMissSound();
      this._registerMiss(lane, '¡TECLA VACÍA!');
      return;
    }

    // Keyboard input: hit any currently visible tile in this lane at any height on screen
    const keyHit = this._findBottomWindowNote(lane, judgeTime, metrics);
    if (keyHit) {
      const effectY = Math.max(20, Math.min(this.height - 20, keyHit.bounds.centerY));
      this._registerHit(keyHit.note, keyHit.absDelta, keyHit.quality, {
        effectY,
        isDirectPointer: true,
        bounds: keyHit.bounds,
      });
    } else {
      // Allow keyboard lane transfer along an active diagonal/zig-zag slider without penalty
      const keyTransfer = this._findActiveHoldForLaneTransfer(lane);
      if (keyTransfer) {
        const b = this._getTileBounds(keyTransfer.held, judgeTime, metrics);
        const curY = Math.max(24, Math.min(this.height - 24, b.bottomY - (keyTransfer.held.holdProgress || 0) * b.holdPx));
        this._transferActiveHold(keyTransfer.fromLane, lane, keyTransfer.held, curY);
        return;
      }
      // Tapped an empty white lane! Authentic Magic Tiles 3 red tile penalty!
      this.laneMissRect[lane] = 0.42;
      this.laneMissY[lane] = metrics.hitY - metrics.tileBaseH * 0.26;
      this.laneFlash[lane] = -1;
      this.shakeTime = 0.22;
      this.synth.playMissSound();
      this._registerMiss(lane, '¡TECLA VACÍA!');
    }
  }

  _findBottomWindowNote(lane, judgeTime, metrics = this._getLayoutMetrics()) {
    const zoneTopY = Math.max(this.height * 0.50, metrics.hitY - metrics.tileBaseH * 1.65);

    let earliestPendingTime = null;
    for (let i = 0; i < this.notes.length; i++) {
      const n = this.notes[i];
      if (n.state !== 'pending') continue;
      const b = this._getTileBounds(n, judgeTime, metrics);
      if (b.bottomY < zoneTopY) break;
      const headTopY = b.bottomY - metrics.tileBaseH;
      if (headTopY >= this.height + 6) continue;
      earliestPendingTime = n.time;
      break;
    }

    if (earliestPendingTime === null) return null;

    for (let i = 0; i < this.notes.length; i++) {
      const n = this.notes[i];
      if (n.state !== 'pending') continue;
      const b = this._getTileBounds(n, judgeTime, metrics);
      if (b.bottomY < zoneTopY) break; // sorted by time: all subsequent notes are above the early-hit zone
      if (n.time > earliestPendingTime + 0.08) break; // enforce chronological order across lanes
      if (n.lane !== lane) continue;
      const headTopY = b.bottomY - metrics.tileBaseH;
      if (headTopY >= this.height + 6) continue;

      const absDelta = Math.abs(n.time - judgeTime);
      let quality = 'good';
      if (
        absDelta <= this.diffCfg.windowPerfect * 1.4 ||
        Math.abs(b.bottomY - metrics.hitY) <= metrics.tileBaseH * 0.7
      ) {
        quality = 'perfect';
      } else if (b.bottomY >= zoneTopY + 40 && b.topY <= this.height - 12) {
        quality = 'great';
      }
      return { note: n, absDelta, quality, bounds: b };
    }
    return null;
  }

  _releaseLane(lane) {
    this.lanePressed[lane] = false;
    const held = this.activeHolds[lane];
    if (held && held.state === 'holding') {
      // If a zig-zag/diagonal slider is active and another touched/pressed lane matches, hand off cleanly
      if (Array.isArray(held.slidePath)) {
        const curFloat = this._getSlideLaneAt(held, held.holdProgress || 0);
        let handoff = -1;
        for (let other = 0; other < LANE_COUNT; other++) {
          if (other !== lane && this.lanePressed[other]) {
            if (Math.abs(curFloat - other) <= 1.25 || held.slidePath.some((wp) => wp.lane === other)) {
              handoff = other;
              break;
            }
          }
        }
        if (handoff !== -1) {
          this.activeHolds[lane] = null;
          this.activeHolds[handoff] = held;
          return;
        }
      }

      const offsetSec = (this.settings?.syncOffsetMs || 0) / 1000;
      const judgeTime = this.songTime + offsetSec;
      const b = this._getTileBounds(held, judgeTime);
      const anchorY = Math.max(24, Math.min(this.height - 24, b.bottomY - 26));
      // If released near the end (>72% held), count as full clean hold!
      if (held.holdProgress >= 0.72) {
        held.state = 'hit';
        held.holdProgress = 1;
        this.score += Math.round(60 * this.diffCfg.scoreMult);
        this._spawnBurst(lane, anchorY, '#f59e0b', 10);
      } else {
        held.state = 'hit'; // partial hold completed without hard game-over unless missed completely
      }
      this.activeHolds[lane] = null;
    }
  }

  _registerHit(note, absDelta, quality, opts = {}) {
    const lane = note.lane;
    this.laneFlash[lane] = 1.0;

    note.hitAt = this.songTime;
    note.hitSongTime = this.songTime;
    note.directHold = Boolean(opts.isDirectPointer);

    if (note.duration > 0) {
      note.state = 'holding';
      this.activeHolds[lane] = note;
    } else {
      note.state = 'hit';
    }

    // Play audio feedback
    if (this.song.source === 'builtin' && note.midi) {
      this.synth.playPianoNote(note.midi, Math.max(0.4, note.duration || 0.45), quality === 'perfect' ? 0.85 : 0.72);
    } else {
      this.synth.playHitAccent(lane, quality);
    }

    // Score & Combo
    this.combo++;
    if (this.combo > this.maxCombo) this.maxCombo = this.combo;
    this.counts[quality]++;

    const basePts = quality === 'perfect' ? 120 : quality === 'great' ? 85 : 50;
    const comboBonus = Math.min(2.5, 1 + Math.floor(this.combo / 12) * 0.15);
    this.score += Math.round(basePts * comboBonus * this.diffCfg.scoreMult);

    const popMap = {
      perfect: { text: 'PERFECT', color: '#f59e0b' },
      great:   { text: 'GREAT',   color: '#0284c7' },
      good:    { text: 'GOOD',    color: '#10b981' },
    };
    const nowPerf = performance.now();
    this.judgmentPop = {
      ...popMap[quality],
      combo: this.combo,
      born: nowPerf,
    };

    const effectY = Number.isFinite(opts.effectY) ? opts.effectY : this.height * HIT_LINE_RATIO;
    if (note.duration <= 0) {
      const offsetSec = (this.settings?.syncOffsetMs || 0) / 1000;
      const bounds = opts.bounds || this._getTileBounds(note, this.songTime + offsetSec);
      this.hitTileFlashes.push({
        lane,
        topY: bounds.topY,
        height: bounds.holdPx,
        color: popMap[quality].color,
        born: nowPerf,
      });
    }

    this._spawnBurst(lane, effectY, popMap[quality].color, quality === 'perfect' ? 14 : 9);
    this.ripples.push({
      x: (lane + 0.5) * (this.width / LANE_COUNT),
      y: effectY,
      r: 12,
      alpha: 0.9,
      color: popMap[quality].color,
    });

    this._updateMilestones();
    this._emitHud();
  }

  _registerMiss(lane, label = 'MISS') {
    this.combo = 0;
    this.counts.miss++;
    this.judgmentPop = {
      text: label,
      color: '#e11d48',
      combo: 0,
      born: performance.now(),
    };
    this.shakeTime = 0.24;

    if (Number.isFinite(this.lives)) {
      this.lives = Math.max(0, this.lives - 1);
      this._emitHud();
      if (this.lives <= 0) {
        this._finishGame(false);
      }
    } else {
      this._emitHud();
    }
  }

  _updateMilestones() {
    const total = Math.max(1, this.notes.length);
    const hitCount = this.counts.perfect + this.counts.great + this.counts.good;
    const pct = hitCount / total;
    if (pct >= 0.28) this.starsEarned = Math.max(this.starsEarned, 1);
    if (pct >= 0.56) this.starsEarned = Math.max(this.starsEarned, 2);
    if (pct >= 0.82) this.starsEarned = Math.max(this.starsEarned, 3);
    if (pct >= 0.96 && this.counts.miss <= Math.max(2, Math.floor(total * 0.03))) {
      this.crownEarned = true;
    }
  }

  _spawnBurstAtX(cx, y, laneW, color, count = 10) {
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / Math.max(1, count) + (Math.random() - 0.5) * 0.4;
      const spd = 90 + Math.random() * 210;
      this.particles.push({
        x: cx + (Math.random() - 0.5) * laneW * 0.45,
        y: y + (Math.random() - 0.5) * 18,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 60,
        size: 3 + Math.random() * 4.5,
        alpha: 1,
        color,
      });
    }
  }

  _spawnBurst(lane, y, color, count = 10) {
    const laneW = this.width / LANE_COUNT;
    const cx = (lane + 0.5) * laneW;
    this._spawnBurstAtX(cx, y, laneW, color, count);
  }

  // ==================== MAIN UPDATE & RENDER LOOP ====================
  _startLoop() {
    let lastPerf = performance.now();
    const tick = (now) => {
      if (this.state === 'idle') return;
      const dt = Math.min(0.05, (now - lastPerf) / 1000);
      lastPerf = now;

      this._update(dt, now);
      this._render(now);
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  _update(dt, now) {
    // Decay visual flashes & shake
    for (let l = 0; l < LANE_COUNT; l++) {
      if (this.laneFlash[l] > 0) this.laneFlash[l] = Math.max(0, this.laneFlash[l] - dt * 4.2);
      else if (this.laneFlash[l] < 0) this.laneFlash[l] = Math.min(0, this.laneFlash[l] + dt * 3.2);
      if (this.laneMissRect[l] > 0) this.laneMissRect[l] = Math.max(0, this.laneMissRect[l] - dt);
    }
    if (this.shakeTime > 0) this.shakeTime = Math.max(0, this.shakeTime - dt);

    // Update particles & ripples
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 380 * dt;
      p.alpha -= dt * 2.1;
      if (p.alpha <= 0) this.particles.splice(i, 1);
    }
    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const r = this.ripples[i];
      r.r += 240 * dt;
      r.alpha -= dt * 2.6;
      if (r.alpha <= 0) this.ripples.splice(i, 1);
    }
    for (let i = this.hitTileFlashes.length - 1; i >= 0; i--) {
      if (now - this.hitTileFlashes[i].born > 180) {
        this.hitTileFlashes.splice(i, 1);
      }
    }

    if (this.state !== 'playing') return;

    // 1. Advance song clock from authoritative media source
    if (this.song.source === 'local' && this.localAudio) {
      if (!this.localAudio.paused && !this.localAudio.ended) {
        this.songTime = this.localAudio.currentTime;
      } else if (this.localAudio.ended) {
        this._finishGame(true);
        return;
      }
    } else if (this.song.source === 'youtube' && this.ytPlayer) {
      // Safety net for missed state-change transitions
      const polledState = this.ytPlayer.getPlayerState?.();
      if (typeof polledState === 'number' && polledState !== this.ytState) {
        this._handleYouTubeStateChange(polledState, this.ytPlayer);
        if (this.state !== 'playing') return;
      }

      // Freeze highway clock while waiting for YouTube audio start, buffering, paused, or errored
      if (this.ytWaitingAudio || this.ytBuffering || this.ytState !== 1 || this.ytErrorCode !== null) {
        return;
      }

      let stepDt = dt;
      if (typeof this.ytPlayer.getCurrentTime === 'function') {
        const ytNow = Number(this.ytPlayer.getCurrentTime());
        if (Number.isFinite(ytNow) && Math.abs(ytNow - this.ytLastRawTime) > 0.002) {
          this.ytLastRawTime = ytNow;
          const drift = ytNow - (this.songTime + dt);
          if (Math.abs(drift) > 0.24) {
            this.songTime = Math.max(0, ytNow);
            stepDt = 0;
          } else if (drift > 0.014) {
            stepDt = dt + Math.min(drift * 0.42, 0.045);
          } else if (drift < -0.014) {
            stepDt = Math.max(0, dt + Math.max(drift * 0.42, -dt * 0.65));
          }
        }
      }
      this.songTime += stepDt;
    } else {
      // Built-in Web Audio song clock
      this.songTime = this.clockOriginSong + (now - this.clockOriginPerf) / 1000;
    }

    // Beat pulse & Fever blend
    const bpm = this.song.bpm || 120;
    const beatPhase = (this.songTime * bpm) / 60;
    this.pulseBeat = Math.pow(1 - (beatPhase % 1), 3);
    const wantFever = this.combo >= 25 ? 1 : 0;
    this.feverBlend += (wantFever - this.feverBlend) * Math.min(1, dt * 3);

    // 2. Trigger built-in backing instrumentation
    if (this.song.source === 'builtin') {
      while (this.backingIdx < this.backing.length && this.backing[this.backingIdx].time <= this.songTime + 0.015) {
        const ev = this.backing[this.backingIdx++];
        if (ev.type === 'piano') this.synth.playPianoNote(ev.midi, ev.duration, ev.vel, true);
        else if (ev.type === 'bass') this.synth.playSynthBass(ev.midi, ev.duration, ev.vel);
        else this.synth.playDrum(ev.type, ev.vel);
      }
    }

    // 3. Update active Hold tiles
    const offsetSec = (this.settings?.syncOffsetMs || 0) / 1000;
    const judgeTime = this.songTime + offsetSec;
    const metrics = this._getLayoutMetrics();

    for (let l = 0; l < LANE_COUNT; l++) {
      const held = this.activeHolds[l];
      if (!held) continue;
      const elapsed = held.directHold ? (this.songTime - held.hitSongTime) : (judgeTime - held.time);
      const prog = Math.max(0, Math.min(1, elapsed / Math.max(0.05, held.duration)));
      held.holdProgress = prog;
      this.score += Math.round(dt * 150 * this.diffCfg.scoreMult);

      const holdBounds = this._getTileBounds(held, judgeTime, metrics);
      const laneW = this.width / LANE_COUNT;
      const curLaneFloat = Array.isArray(held.slidePath)
        ? this._getSlideLaneAt(held, prog)
        : held.lane;
      const curX = (curLaneFloat + 0.5) * laneW;
      const anchorY = Array.isArray(held.slidePath)
        ? Math.max(24, Math.min(this.height - 24, holdBounds.bottomY - prog * holdBounds.holdPx))
        : Math.max(24, Math.min(this.height - 24, holdBounds.bottomY - 26));

      if (Math.random() < 0.45) {
        this._spawnBurstAtX(curX, anchorY, laneW, '#38bdf8', 1);
      }

      if (prog >= 1) {
        held.state = 'hit';
        this.activeHolds[l] = null;
        this.score += Math.round(80 * this.diffCfg.scoreMult);
        this._spawnBurstAtX(curX, anchorY, laneW, '#f59e0b', 10);
      }
    }

    // 4. Detect missed tiles only once they completely disappear past the bottom edge
    let allResolved = true;
    for (let i = 0; i < this.notes.length; i++) {
      const n = this.notes[i];
      if (n.state === 'pending') {
        allResolved = false;
        const b = this._getTileBounds(n, judgeTime, metrics);
        const headTopY = b.bottomY - metrics.tileBaseH;
        if (headTopY >= this.height + 6) {
          n.state = 'missed';
          this.laneMissRect[n.lane] = 0.36;
          this.laneMissY[n.lane] = this.height - metrics.tileBaseH * 0.45;
          this.synth.playMissSound();
          this._registerMiss(n.lane, 'MISS');
          if (this.state !== 'playing') return;
        }
      } else if (n.state === 'holding') {
        allResolved = false;
      }
    }

    // 5. Check song completion
    const lastNoteEnd = this.notes.length
      ? this.notes[this.notes.length - 1].time + (this.notes[this.notes.length - 1].duration || 0)
      : this.duration;

    if ((allResolved && this.songTime > lastNoteEnd + 1.1) || this.songTime >= this.duration + 0.4) {
      this._finishGame(true);
      return;
    }

    this._emitHud();
  }

  _finishGame(completed) {
    if (this.state === 'ended') return;
    this.state = 'ended';

    if (this.localAudio) try { this.localAudio.pause(); } catch {}
    if (this.ytPlayer && typeof this.ytPlayer.pauseVideo === 'function') {
      try { this.ytPlayer.pauseVideo(); } catch {}
    }

    const totalJudged = this.counts.perfect + this.counts.great + this.counts.good + this.counts.miss;
    const weighted = this.counts.perfect * 1 + this.counts.great * 0.78 + this.counts.good * 0.5;
    const accuracy = totalJudged > 0 ? Number(((weighted / totalJudged) * 100).toFixed(1)) : 0;

    const totalNotes = Math.max(1, this.notes.length);
    const hitNotes = this.counts.perfect + this.counts.great + this.counts.good;
    const progressPct = Math.min(100, Math.round((hitNotes / totalNotes) * 100));

    this._updateMilestones();
    if (completed && accuracy >= 96 && this.counts.miss === 0) {
      this.starsEarned = 3;
      this.crownEarned = true;
    }

    this.cb.onFinish?.({
      completed,
      score: this.score,
      accuracy,
      maxCombo: this.maxCombo,
      progressPct,
      counts: { ...this.counts },
      stars: this.starsEarned,
      crown: this.crownEarned,
    });
  }

  _emitHud() {
    const totalJudged = this.counts.perfect + this.counts.great + this.counts.good + this.counts.miss;
    const weighted = this.counts.perfect * 1 + this.counts.great * 0.78 + this.counts.good * 0.5;
    const accuracy = totalJudged > 0 ? (weighted / totalJudged) * 100 : 100;

    const totalNotes = Math.max(1, this.notes.length);
    const progress = Math.min(1, (this.counts.perfect + this.counts.great + this.counts.good) / totalNotes);

    this.cb.onHudUpdate?.({
      score: this.score,
      combo: this.combo,
      maxCombo: this.maxCombo,
      accuracy,
      perfects: this.counts.perfect,
      progress,
      stars: this.starsEarned,
      crown: this.crownEarned,
      lives: this.lives,
      maxLives: this.maxLives,
      time: Math.max(0, this.songTime - this.startOffset),
    });
  }

  // ==================== CANVAS RENDERER ====================
  _render(now) {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;
    const laneW = w / LANE_COUNT;
    const metrics = this._getLayoutMetrics();
    const { hitY, pxPerSec, tileBaseH } = metrics;
    const theme = this._getThemePalette().canvas;

    ctx.save();

    // Subtle miss screen shake
    if (this.shakeTime > 0) {
      const mag = this.shakeTime * 22;
      ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag * 0.5);
    }

    // 1. Theme-aware Sky / Dark / Fever Backdrop
    const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
    if (this.feverBlend > 0.05) {
      bgGrad.addColorStop(0, lerpHex(theme.bgTop, theme.feverTop, this.feverBlend));
      bgGrad.addColorStop(0.55, lerpHex(theme.bgMid, theme.feverMid, this.feverBlend));
      bgGrad.addColorStop(1, lerpHex(theme.bgBot, theme.feverBot, this.feverBlend * 0.72));
    } else {
      bgGrad.addColorStop(0, theme.bgTop);
      bgGrad.addColorStop(0.52, theme.bgMid);
      bgGrad.addColorStop(1, theme.bgBot);
    }
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // Subtle soft radial glow synced to music bass/beat
    const energy = this.synth.getEnergy();
    const beatGlow = Math.max(energy.bass * 0.7, this.pulseBeat * 0.45);
    const rad = ctx.createRadialGradient(w * 0.5, hitY, 10, w * 0.5, hitY, w * 0.85);
    rad.addColorStop(0, `rgba(${theme.glowRgb}, ${0.14 + beatGlow * 0.16})`);
    rad.addColorStop(1, `rgba(${theme.glowRgb}, 0)`);
    ctx.fillStyle = rad;
    ctx.fillRect(0, 0, w, h);

    // 1b. Ambient drifting sky bokeh sparkles (brighten gold during fever)
    const tSec = now * 0.001;
    const isFever = this.feverBlend > 0.1;
    for (const m of this.ambientMotes) {
      const mx = ((m.x + Math.sin(tSec * 0.35 + m.phase) * 0.03 + 1) % 1) * w;
      const my = ((1 - ((m.y + tSec * m.speed) % 1)) * (hitY + 40));
      const twinkle = 0.7 + 0.3 * Math.sin(tSec * 2.1 + m.phase);
      const a = m.alpha * twinkle * (1 + this.feverBlend * 0.55);
      ctx.fillStyle = isFever
        ? `rgba(253, 224, 71, ${Math.min(0.45, a)})`
        : `rgba(255, 255, 255, ${Math.min(0.35, a)})`;
      ctx.beginPath();
      ctx.arc(mx, my, m.r * (1 + beatGlow * 0.25), 0, Math.PI * 2);
      ctx.fill();
    }

    // Subtle real-time frequency visualizer bars rising gently behind the judgment line
    if (this.state === 'playing') {
      const barCount = 16;
      const bw = w / barCount;
      ctx.fillStyle = theme.barColor;
      for (let i = 0; i < barCount; i++) {
        const raw = energy.bars && energy.bars.length
          ? energy.bars[i * 2] / 255
          : (Math.sin(now * 0.008 + i * 0.7) * 0.5 + 0.5) * (0.3 + this.pulseBeat * 0.65);
        const bh = 8 + raw * 64;
        ctx.fillRect(i * bw + 3, hitY - bh, bw - 6, bh);
      }
    }

    // 2. Subtle alternating lane tint, press/miss illumination & Crisp Vertical Dividers
    for (let l = 0; l < LANE_COUNT; l++) {
      const lx = l * laneW;
      if (l % 2 === 1) {
        ctx.fillStyle = `rgba(${theme.glowRgb}, 0.045)`;
        ctx.fillRect(lx, 0, laneW, hitY);
      }
      if (this.lanePressed[l] || this.laneFlash[l] > 0) {
        const alpha = Math.max(this.lanePressed[l] ? 0.22 : 0, this.laneFlash[l] * 0.3);
        const lGrad = ctx.createLinearGradient(0, hitY - 260, 0, h);
        lGrad.addColorStop(0, `rgba(${theme.glowRgb}, 0)`);
        lGrad.addColorStop(0.7, `rgba(${theme.glowRgb}, ${alpha})`);
        lGrad.addColorStop(1, `rgba(${theme.glowRgb}, ${Math.min(0.6, alpha * 1.25)})`);
        ctx.fillStyle = lGrad;
        ctx.fillRect(lx, 0, laneW, h);
      }

      // Iconic Magic Tiles 3 red flashing tile when tapping an empty white lane
      if (this.laneMissRect[l] > 0) {
        const a = Math.min(0.82, this.laneMissRect[l] * 2.2);
        const missY = this.laneMissY[l] || (hitY - tileBaseH * 0.26);
        ctx.fillStyle = `rgba(239, 68, 68, ${a})`;
        roundRect(ctx, lx + 4, missY - tileBaseH * 0.46, laneW - 8, tileBaseH * 0.92, 10);
        ctx.fill();
      }

      if (l > 0) {
        ctx.strokeStyle = theme.dividerColor;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(lx, 0);
        ctx.lineTo(lx, h);
        ctx.stroke();
      }
    }

    // 3. Draw Chord Connectors (subtle luminous bridge linking simultaneous double tiles)
    const offsetSec = (this.settings?.syncOffsetMs || 0) / 1000;
    const viewTime = this.songTime + offsetSec;

    for (let i = 0; i < this.notes.length - 1; i++) {
      const a = this.notes[i];
      const b = this.notes[i + 1];
      if (!a.isChord || !b.isChord) continue;
      if (Math.abs(a.time - b.time) > 0.015) continue;
      if (a.state !== 'pending' && b.state !== 'pending') continue;
      const y = hitY - (a.time - viewTime) * pxPerSec;
      if (y < -40 || y > h + 160) continue;

      const x1 = (a.lane + 0.5) * laneW;
      const x2 = (b.lane + 0.5) * laneW;
      ctx.strokeStyle = 'rgba(14, 165, 233, 0.55)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x1, y - tileBaseH * 0.5);
      ctx.lineTo(x2, y - tileBaseH * 0.5);
      ctx.stroke();
    }

    // 4. Draw Piano Tiles (Tap, Hold, Start)
    for (let i = 0; i < this.notes.length; i++) {
      const n = this.notes[i];
      if (n.state === 'hit' && now - n.hitAt > 200) continue;

      const { topY, bottomY, holdPx } = this._getTileBounds(n, viewTime, metrics);

      // Cull off-screen tiles
      if (topY > h + 60) continue;
      if (bottomY < -80) continue;

      const x = n.lane * laneW + 4;
      const tw = laneW - 8;

      if (n.state === 'missed') {
        ctx.fillStyle = 'rgba(225, 29, 72, 0.55)';
        roundRect(ctx, x, topY, tw, holdPx, 10);
        ctx.fill();
        continue;
      }

      if (n.isStart && this.state === 'waiting_start') {
        // Signature Start Tile ("EMPEZAR") with animated sheen & ♪ emblem
        const pulse = Math.sin(now * 0.006) * 0.08 + 0.92;
        const sGrad = ctx.createLinearGradient(x, topY, x, bottomY);
        sGrad.addColorStop(0, theme.startTop);
        sGrad.addColorStop(1, theme.startBot);
        ctx.save();
        ctx.shadowColor = `rgba(${theme.glowRgb}, 0.55)`;
        ctx.shadowBlur = 22 * pulse;
        ctx.fillStyle = sGrad;
        roundRect(ctx, x, topY, tw, holdPx, 13);
        ctx.fill();
        ctx.restore();

        // Diagonal animated sheen clipped inside start tile
        ctx.save();
        roundRect(ctx, x, topY, tw, holdPx, 13);
        ctx.clip();
        const sweep = ((now * 0.00075) % 1.8) - 0.4;
        const sx = x + sweep * tw;
        const sheenGrad = ctx.createLinearGradient(sx - 24, topY, sx + 24, bottomY);
        sheenGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
        sheenGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.28)');
        sheenGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = sheenGrad;
        ctx.fillRect(x, topY, tw, holdPx);
        ctx.restore();

        // Outer glowing border & top gloss bar
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.52)';
        ctx.lineWidth = 1.6;
        roundRect(ctx, x + 0.8, topY + 0.8, tw - 1.6, holdPx - 1.6, 12.5);
        ctx.stroke();

        ctx.fillStyle = 'rgba(255, 255, 255, 0.26)';
        roundRect(ctx, x + 6, topY + 5, tw - 12, 12, 6);
        ctx.fill();

        // Emblem + Label
        ctx.fillStyle = '#ffffff';
        ctx.font = '700 20px "Space Grotesk", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('♪', x + tw / 2, topY + holdPx * 0.3);
        ctx.font = '800 16px "Space Grotesk", sans-serif';
        ctx.fillText('EMPEZAR', x + tw / 2, topY + holdPx * 0.56);
        ctx.font = '600 11.5px "Plus Jakarta Sans", sans-serif';
        ctx.fillStyle = 'rgba(255,255,255,0.88)';
        const keyLbl = this.settings?.keyLabels?.[n.lane] || '';
        ctx.fillText(`Toca o pulsa ${keyLbl}`, x + tw / 2, topY + holdPx * 0.78);
        continue;
      }

      if (n.state === 'hit') continue;

      // Exclusive Magic Tiles 3 diagonal / zig-zag slider ribbon
      if (Array.isArray(n.slidePath) && n.slidePath.length >= 2) {
        this._renderSlideTile(ctx, n, topY, bottomY, holdPx, laneW, theme, now);
        continue;
      }

      // Sculpted 3D Glossy Piano Tile
      const tGrad = ctx.createLinearGradient(x, topY, x + tw, bottomY);
      tGrad.addColorStop(0, theme.tileStops[0]);
      tGrad.addColorStop(0.18, theme.tileStops[1]);
      tGrad.addColorStop(0.85, theme.tileStops[2]);
      tGrad.addColorStop(1, theme.tileStops[3]);

      ctx.save();
      ctx.shadowColor = 'rgba(7, 19, 38, 0.32)';
      ctx.shadowBlur = 12;
      ctx.shadowOffsetY = 5;
      ctx.fillStyle = tGrad;
      roundRect(ctx, x, topY, tw, holdPx, 12);
      ctx.fill();
      ctx.restore();

      // Subtle left glass rim sheen + bottom 3D bevel lip
      ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
      roundRect(ctx, x + 3, topY + 12, 3.5, Math.max(8, holdPx - 24), 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
      roundRect(ctx, x + 3, bottomY - 7, tw - 6, 4.5, 2.5);
      ctx.fill();

      // Specular glass edge highlight
      ctx.strokeStyle = n.isChord ? theme.chordBorder : theme.tileBorder;
      ctx.lineWidth = n.isChord ? 2 : 1.25;
      roundRect(ctx, x + 0.75, topY + 0.75, tw - 1.5, holdPx - 1.5, 11.5);
      ctx.stroke();

      // Top piano bevel shine
      ctx.fillStyle = 'rgba(255, 255, 255, 0.15)';
      roundRect(ctx, x + 6, topY + 5, tw - 12, 9, 4.5);
      ctx.fill();

      // Long / Hold tile luminous inner beam + pulsing anchor halo
      if (n.duration > 0) {
        const cx = x + tw / 2;
        const anchorY = bottomY - 26;
        const railTop = topY + 22;

        // Background track rail
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.34)';
        ctx.lineWidth = 6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx, anchorY);
        ctx.lineTo(cx, railTop);
        ctx.stroke();

        // Active turquoise-gold progress beam when holding!
        if (n.state === 'holding' && n.holdProgress > 0) {
          const fillTop = anchorY - (anchorY - railTop) * n.holdProgress;
          const beamGrad = ctx.createLinearGradient(0, anchorY, 0, railTop);
          beamGrad.addColorStop(0, '#38bdf8');
          beamGrad.addColorStop(0.6, '#22d3ee');
          beamGrad.addColorStop(1, '#fbbf24');

          // Fill tile aura
          ctx.fillStyle = 'rgba(56, 189, 248, 0.24)';
          roundRect(ctx, x + 2, fillTop - 8, tw - 4, bottomY - fillTop + 6, 9);
          ctx.fill();

          ctx.strokeStyle = beamGrad;
          ctx.lineWidth = 9;
          ctx.beginPath();
          ctx.moveTo(cx, anchorY);
          ctx.lineTo(cx, fillTop);
          ctx.stroke();

          // Glowing tip orb at current hold progress head
          ctx.save();
          ctx.shadowColor = '#fbbf24';
          ctx.shadowBlur = 12;
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(cx, fillTop, 5.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        // Animated pulsing halo around circular anchor button
        const anchorPulse = 15 + Math.sin(now * 0.008) * 2.5;
        ctx.strokeStyle = n.state === 'holding' ? 'rgba(56, 189, 248, 0.65)' : 'rgba(226, 232, 240, 0.35)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, anchorY, anchorPulse, 0, Math.PI * 2);
        ctx.stroke();

        // Circular anchor button at base of hold tile
        ctx.beginPath();
        ctx.arc(cx, anchorY, 12, 0, Math.PI * 2);
        ctx.fillStyle = n.state === 'holding' ? '#38bdf8' : '#e2e8f0';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(cx, anchorY, 6, 0, Math.PI * 2);
        ctx.fillStyle = n.state === 'holding' ? '#ffffff' : '#0ea5e9';
        ctx.fill();
      }
    }

    // 4b. Direct on-tile hit luminous dissolve flashes
    for (const fl of this.hitTileFlashes) {
      const age = (now - fl.born) / 180;
      if (age >= 1) continue;
      const alpha = (1 - age) * 0.72;
      const pad = age * 4;
      ctx.save();
      ctx.fillStyle = hexToRgba(fl.color, alpha);
      roundRect(ctx, fl.lane * laneW + 4 - pad, fl.topY - pad, laneW - 8 + pad * 2, fl.height + pad * 2, 12);
      ctx.fill();
      ctx.restore();
    }

    // 5. Luminous Judgment Line & 3D Tactile Bottom Piano Keycaps
    ctx.save();
    ctx.shadowColor = this.feverBlend > 0.4 ? theme.hitLineFever : theme.hitLineColor;
    ctx.shadowBlur = 10;
    ctx.strokeStyle = this.feverBlend > 0.4 ? theme.hitLineFever : theme.hitLineColor;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, hitY);
    ctx.lineTo(w, hitY);
    ctx.stroke();
    ctx.restore();

    const keyH = h - hitY;
    const labels = this.settings?.keyLabels || ['D', 'F', 'J', 'K'];
    for (let l = 0; l < LANE_COUNT; l++) {
      const lx = l * laneW;
      const pressed = this.lanePressed[l];

      const kGrad = ctx.createLinearGradient(0, hitY, 0, h);
      if (pressed) {
        kGrad.addColorStop(0, theme.keyPressedTop);
        kGrad.addColorStop(1, theme.keyPressedBot);
      } else {
        kGrad.addColorStop(0, theme.keyTop);
        kGrad.addColorStop(1, theme.keyBot);
      }
      ctx.fillStyle = kGrad;
      ctx.fillRect(lx + 1, hitY + 1.5, laneW - 2, keyH - 1.5);

      if (pressed) {
        ctx.fillStyle = `rgba(${theme.glowRgb}, 0.16)`;
        ctx.fillRect(lx + 2, hitY - 10, laneW - 4, 12);
      }

      if (this.settings?.showKeyLabels !== false) {
        const capW = Math.min(46, laneW * 0.48);
        const capH = 35;
        const capX = lx + (laneW - capW) / 2;
        const capY = hitY + Math.min(28, keyH * 0.24) + (pressed ? 2 : 0);

        ctx.save();
        if (!pressed) {
          ctx.shadowColor = 'rgba(15, 27, 45, 0.12)';
          ctx.shadowBlur = 6;
          ctx.shadowOffsetY = 3;
        }
        ctx.fillStyle = pressed ? theme.startTop : theme.keyCapBg;
        ctx.strokeStyle = pressed ? theme.startBot : theme.keyCapBorder;
        ctx.lineWidth = 1.5;
        roundRect(ctx, capX, capY, capW, capH, 10);
        ctx.fill();
        ctx.stroke();
        ctx.restore();

        ctx.fillStyle = pressed ? '#ffffff' : theme.keyCapText;
        ctx.font = '700 14px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(labels[l] || '', capX + capW / 2, capY + capH / 2 + 0.5);
      }
    }

    // 6. Expanding Hit Ripples, Star Sparkles & Diamond Particles
    for (const r of this.ripples) {
      ctx.strokeStyle = hexToRgba(r.color, r.alpha);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
      ctx.stroke();
    }

    for (let pi = 0; pi < this.particles.length; pi++) {
      const p = this.particles[pi];
      const alpha = Math.max(0, p.alpha);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.fillStyle = hexToRgba(p.color, alpha);
      if (pi % 2 === 0) {
        drawFourPointStar(ctx, p.size * 0.85);
        ctx.fill();
      } else {
        ctx.rotate(Math.PI / 4);
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
      }
      ctx.restore();
    }

    // 7. Animated Judgment Pop & Combo Display (upper-middle highway)
    if (this.judgmentPop) {
      const age = (now - this.judgmentPop.born) / 1000;
      if (age < 0.72) {
        const scale = age < 0.1 ? 0.72 + (age / 0.1) * 0.36 : Math.max(1.0, 1.08 - (age - 0.1) * 0.3);
        const alpha = age > 0.45 ? Math.max(0, 1 - (age - 0.45) / 0.27) : 1;

        ctx.save();
        ctx.translate(w / 2, h * 0.28 - age * 22);
        ctx.scale(scale, scale);
        ctx.globalAlpha = alpha;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        ctx.font = '800 31px "Space Grotesk", sans-serif';
        ctx.lineWidth = 5;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.94)';
        ctx.strokeText(this.judgmentPop.text, 0, 0);
        ctx.fillStyle = this.judgmentPop.color;
        ctx.fillText(this.judgmentPop.text, 0, 0);

        if (this.judgmentPop.combo >= 2) {
          ctx.font = '800 22px "JetBrains Mono", monospace';
          if (this.judgmentPop.combo >= 15) {
            ctx.shadowColor = 'rgba(245, 158, 11, 0.72)';
            ctx.shadowBlur = 12;
          }
          ctx.strokeStyle = 'rgba(15, 27, 45, 0.78)';
          ctx.lineWidth = 4;
          const comboText = `×${this.judgmentPop.combo}`;
          ctx.strokeText(comboText, 0, 34);
          ctx.fillStyle = this.judgmentPop.combo >= 25 ? '#fbbf24' : '#ffffff';
          ctx.fillText(comboText, 0, 34);
        }
        ctx.restore();
      }
    }

    // 8. YouTube audio wait / buffering / error status banner
    if (this.state === 'playing' && this.ytStatusOverlay) {
      this._renderStatusBanner(ctx, w, h, this.ytStatusOverlay);
    }

    ctx.restore();
  }

  _renderSlideTile(ctx, n, topY, bottomY, holdPx, laneW, theme, now) {
    const startPad = 24;
    const endPad = 22;
    const travelPx = Math.max(20, holdPx - startPad - endPad);
    const pts = n.slidePath.map((wp) => ({
      x: (wp.lane + 0.5) * laneW,
      y: bottomY - startPad - wp.t * travelPx,
      t: wp.t,
    }));

    const tracePolyline = (points) => {
      ctx.beginPath();
      ctx.moveTo(points[0].x, points[0].y);
      for (let i = 1; i < points.length; i++) {
        ctx.lineTo(points[i].x, points[i].y);
      }
    };

    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // Outer luminous border ribbon
    ctx.save();
    ctx.shadowColor = `rgba(${theme.glowRgb}, 0.5)`;
    ctx.shadowBlur = 16;
    ctx.strokeStyle = theme.chordBorder;
    ctx.lineWidth = laneW * 0.72;
    tracePolyline(pts);
    ctx.stroke();
    ctx.restore();

    // Rich inner ribbon body
    const bodyGrad = ctx.createLinearGradient(0, bottomY, 0, topY);
    bodyGrad.addColorStop(0, theme.tileStops[0]);
    bodyGrad.addColorStop(0.5, theme.tileStops[1]);
    bodyGrad.addColorStop(1, theme.tileStops[3]);
    ctx.strokeStyle = bodyGrad;
    ctx.lineWidth = laneW * 0.64;
    tracePolyline(pts);
    ctx.stroke();

    // Inner bright rail track
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.34)';
    ctx.lineWidth = 6;
    tracePolyline(pts);
    ctx.stroke();

    // Intermediate corner diamond nodes
    for (let i = 1; i < pts.length - 1; i++) {
      const p = pts[i];
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = n.state === 'holding' && (n.holdProgress || 0) >= p.t ? '#fbbf24' : '#e0f2fe';
      ctx.fillRect(-6, -6, 12, 12);
      ctx.restore();
    }

    // Active progress fill along the diagonal/zig-zag path while holding
    if (n.state === 'holding' && n.holdProgress > 0) {
      const prog = Math.max(0, Math.min(1, n.holdProgress));
      const partialPts = [{ x: pts[0].x, y: pts[0].y }];
      let headPt = pts[0];
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i];
        const b = pts[i + 1];
        if (prog >= b.t) {
          partialPts.push({ x: b.x, y: b.y });
          headPt = b;
        } else {
          const span = Math.max(1e-5, b.t - a.t);
          const local = Math.max(0, Math.min(1, (prog - a.t) / span));
          headPt = {
            x: a.x + (b.x - a.x) * local,
            y: a.y + (b.y - a.y) * local,
          };
          partialPts.push(headPt);
          break;
        }
      }

      const activeGrad = ctx.createLinearGradient(0, pts[0].y, 0, pts[pts.length - 1].y);
      activeGrad.addColorStop(0, '#38bdf8');
      activeGrad.addColorStop(0.6, '#22d3ee');
      activeGrad.addColorStop(1, '#fbbf24');
      ctx.strokeStyle = activeGrad;
      ctx.lineWidth = laneW * 0.42;
      tracePolyline(partialPts);
      ctx.stroke();

      // Bright comet orb at current position
      ctx.save();
      ctx.shadowColor = '#fbbf24';
      ctx.shadowBlur = 14;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(headPt.x, headPt.y, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Pulsing start anchor disc + directional chevron pointing toward next waypoint
    const p0 = pts[0];
    const p1 = pts[1];
    const pulseR = 16 + Math.sin(now * 0.008) * 2.5;
    ctx.strokeStyle = n.state === 'holding' ? 'rgba(56, 189, 248, 0.78)' : 'rgba(255, 255, 255, 0.45)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(p0.x, p0.y, pulseR, 0, Math.PI * 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(p0.x, p0.y, 13, 0, Math.PI * 2);
    ctx.fillStyle = n.state === 'holding' ? '#38bdf8' : '#ffffff';
    ctx.fill();

    const dirChevron = p1.x >= p0.x ? '›' : '‹';
    ctx.fillStyle = n.state === 'holding' ? '#ffffff' : theme.startBot;
    ctx.font = '800 18px "Space Grotesk", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(dirChevron, p0.x, p0.y - 0.5);

    ctx.restore();
  }

  _renderStatusBanner(ctx, w, h, text) {
    const maxW = Math.min(w - 28, 360);
    ctx.save();
    ctx.font = '700 13px "Plus Jakarta Sans", sans-serif';
    const words = String(text).split(/\s+/);
    const lines = [];
    let line = '';
    for (const word of words) {
      const cand = line ? `${line} ${word}` : word;
      if (ctx.measureText(cand).width <= maxW - 28) {
        line = cand;
      } else {
        if (line) lines.push(line);
        line = word;
      }
    }
    if (line) lines.push(line);

    const lineH = 18;
    const boxH = lines.length * lineH + 18;
    const boxW = Math.min(maxW, Math.max(180, ...lines.map((l) => ctx.measureText(l).width + 32)));
    const bx = (w - boxW) / 2;
    const by = h * 0.18 - boxH / 2;

    ctx.fillStyle = 'rgba(15, 27, 45, 0.86)';
    roundRect(ctx, bx, by, boxW, boxH, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.5)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const startY = by + 9 + lineH / 2;
    for (let i = 0; i < lines.length; i++) {
      ctx.fillText(lines[i], w / 2, startY + i * lineH);
    }
    ctx.restore();
  }
}

function drawFourPointStar(ctx, r) {
  const inner = r * 0.36;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const rad = i % 2 === 0 ? r : inner;
    const angle = (i * Math.PI) / 4;
    const px = Math.cos(angle) * rad;
    const py = Math.sin(angle) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function roundRect(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function hexToRgba(hex, alpha) {
  const c = hex.replace('#', '');
  const r = parseInt(c.slice(0, 2), 16);
  const g = parseInt(c.slice(2, 4), 16);
  const b = parseInt(c.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function lerpHex(hexA, hexB, t) {
  const a = hexA.replace('#', '');
  const b = hexB.replace('#', '');
  const ar = parseInt(a.slice(0, 2), 16), ag = parseInt(a.slice(2, 4), 16), ab = parseInt(a.slice(4, 6), 16);
  const br = parseInt(b.slice(0, 2), 16), bg = parseInt(b.slice(2, 4), 16), bb = parseInt(b.slice(4, 6), 16);
  const r = Math.round(ar + (br - ar) * t);
  const g = Math.round(ag + (bg - ag) * t);
  const bl = Math.round(ab + (bb - ab) * t);
  return `rgb(${r}, ${g}, ${bl})`;
}

// ===== js/app.js =====
// Main Application Controller for Vibing Tyles
// ==================== APP STATE ====================
const state = {
  songs: [],
  filter: 'all',
  search: '',
  selectedSongId: null,
  selectedDiff: 'medium',
  settings: loadSettings(),

  // Add YouTube modal state
  ytDraft: null, // { videoId, duration, thumbnail, beatOffset }
  ytPreviewPlayer: null,
  editingYtSongId: null,
  ytSyncSeq: 0,
  ytSearchSeq: 0,
  ytSearchAbort: null,

  // Add Local modal state
  localDraft: null, // { file, analysis }

  // Settings keybind listening lane
  listeningLane: -1,
};

const synth = new PianoSynth();
let engine = null;
let toastTimer = null;
let lastHudScore = -1;
let scoreBumpTimer = null;

// ==================== DOM REFS ====================
const $ = (id) => document.getElementById(id);

const els = {
  viewLibrary: $('view-library'),
  viewGame: $('view-game'),

  songList: $('song-list'),
  emptyState: $('empty-state'),
  songSearch: $('song-search'),
  ytLibSearchBar: $('yt-library-search-bar'),
  ytLibSearchInput: $('yt-lib-search-input'),

  // Launch Deck
  deckCover: $('deck-cover'),
  deckThumb: $('deck-thumb'),
  deckCoverArt: $('deck-cover-art'),
  deckSourceBadge: $('deck-source-badge'),
  deckBpmBadge: $('deck-bpm-badge'),
  deckTitle: $('deck-title'),
  deckArtist: $('deck-artist'),
  deckChartInfo: $('deck-chart-info'),
  diffDesc: $('diff-description'),
  deckBestScore: $('deck-best-score'),
  deckBestAcc: $('deck-best-acc'),
  deckBestCombo: $('deck-best-combo'),
  btnEditYtSong: $('btn-edit-yt-song'),
  btnDeleteSong: $('btn-delete-song'),
  btnPlaySong: $('btn-play-song'),

  // Game View
  gameSourceLabel: $('game-source-label'),
  gameSongTitle: $('game-song-title'),
  gameSongArtist: $('game-song-artist'),
  gameDiffPill: $('game-diff-pill'),
  gameBpmPill: $('game-bpm-pill'),
  ytStageBox: $('yt-stage-box'),
  ytSyncBadge: $('yt-sync-badge'),
  sideAccuracy: $('side-accuracy'),
  sideMaxCombo: $('side-max-combo'),
  sidePerfects: $('side-perfects'),
  sideRuleset: $('side-ruleset'),

  hudScore: $('hud-score'),
  hudProgressFill: $('hud-progress-fill'),
  hudLives: $('hud-lives'),
  hudTime: $('hud-time'),
  ms1: $('ms-1'),
  ms2: $('ms-2'),
  ms3: $('ms-3'),
  ms4: $('ms-4'),

  gameCanvas: $('game-canvas'),
  gameLoading: $('game-loading'),
  gameLoadingText: $('game-loading-text'),
  gameCountdown: $('game-countdown'),
  countdownNumber: $('countdown-number'),

  liveMusicVol: $('live-music-vol'),
  liveMusicVolVal: $('live-music-vol-val'),
  liveSfxVol: $('live-sfx-vol'),
  liveSfxVolVal: $('live-sfx-vol-val'),
  liveOffset: $('live-offset'),
  liveOffsetVal: $('live-offset-val'),

  // Pause & Results Modals
  modalPause: $('modal-pause'),
  pauseOffset: $('pause-offset'),
  pauseOffsetVal: $('pause-offset-val'),

  modalResults: $('modal-results'),
  resultsBadge: $('results-badge'),
  resultsHeading: $('results-heading'),
  resultsMeta: $('results-meta'),
  resultsAwards: $('results-awards'),
  resScore: $('res-score'),
  resNewRecord: $('res-new-record'),
  resAccuracy: $('res-accuracy'),
  resMaxCombo: $('res-max-combo'),
  resProgress: $('res-progress'),
  resPerfect: $('res-perfect'),
  resGreat: $('res-great'),
  resMiss: $('res-miss'),
  btnResNextDiff: $('btn-res-next-diff'),

  // Add Song Modal
  modalAddSong: $('modal-add-song'),
  ytUrlInput: $('yt-url-input'),
  ytError: $('yt-error'),
  ytSearchLoading: $('yt-search-loading'),
  ytSearchResults: $('yt-search-results'),
  ytPreviewSection: $('yt-preview-section'),
  ytTitleInput: $('yt-title-input'),
  ytArtistInput: $('yt-artist-input'),
  ytAutoSyncSpinner: $('yt-auto-sync-spinner'),
  ytAutoSyncStatus: $('yt-auto-sync-status'),
  ytAutoSyncBadge: $('yt-auto-sync-badge'),
  ytAutoSyncDetail: $('yt-auto-sync-detail'),
  ytAdvancedDetails: $('yt-advanced-details'),
  ytBpmInput: $('yt-bpm-input'),
  ytBpmReadout: $('yt-bpm-readout'),
  ytStartOffset: $('yt-start-offset'),
  ytDurationDisplay: $('yt-duration-display'),

  localDropzone: $('local-dropzone'),
  localFileInput: $('local-file-input'),
  localAnalyzing: $('local-analyzing'),
  localAnalyzingStep: $('local-analyzing-step'),
  localError: $('local-error'),
  localResultSection: $('local-result-section'),
  localWaveform: $('local-waveform'),
  localTitleInput: $('local-title-input'),
  localArtistInput: $('local-artist-input'),
  localDetBpm: $('local-det-bpm'),
  localDetDur: $('local-det-dur'),
  localCntEasy: $('local-cnt-easy'),
  localCntMedium: $('local-cnt-medium'),
  localCntHard: $('local-cnt-hard'),
  localCntExtreme: $('local-cnt-extreme'),

  // Settings Modal
  modalSettings: $('modal-settings'),
  setMusicVol: $('set-music-vol'),
  setMusicVolVal: $('set-music-vol-val'),
  setSfxVol: $('set-sfx-vol'),
  setSfxVolVal: $('set-sfx-vol-val'),
  setOffset: $('set-offset'),
  setOffsetVal: $('set-offset-val'),
  setShowKeylabels: $('set-show-keylabels'),
  keybindHint: $('keybind-hint'),

  // Themes Modal
  modalThemes: $('modal-themes'),
  themeGrid: $('theme-grid'),

  toast: $('toast'),
};

// ==================== INIT ====================
function init() {
  engine = new GameEngine({
    canvas: els.gameCanvas,
    synth,
    callbacks: {
      onReady: () => {
        els.gameLoading.classList.add('hidden');
      },
      onHudUpdate: handleHudUpdate,
      onFinish: handleGameFinish,
      onRequestPause: openPauseModal,
      onSyncStatus: (text) => {
        els.ytSyncBadge.textContent = text;
      },
      onSongDurationDetected: async (dur, charts) => {
        const song = getSelectedSong();
        if (!song || song.source !== 'youtube') return;
        song.duration = dur;
        song.charts = charts;
        try { await saveCustomSong(song); } catch {}
        renderLibrary();
        renderLaunchDeck();
      },
      onRuntimeError: (msg) => {
        showToast(msg, 4500);
      },
    },
  });

  // Immediately populate built-in songs and bind all controls synchronously
  state.songs = getBuiltinSongs();
  state.selectedSongId = state.songs[0]?.id || null;
  applySettingsToUI();
  bindEvents();
  renderLibrary();
  renderLaunchDeck();

  // Load any previously saved custom songs asynchronously without ever blocking UI
  reloadSongs().then(() => {
    renderLibrary();
    renderLaunchDeck();
  }).catch(() => {});
}

async function reloadSongs() {
  const builtins = getBuiltinSongs();
  const custom = await getAllCustomSongs();
  state.songs = [...custom, ...builtins];

  if (!state.selectedSongId || !state.songs.some((s) => s.id === state.selectedSongId)) {
    state.selectedSongId = state.songs[0]?.id || null;
  }
}

function getSelectedSong() {
  return state.songs.find((s) => s.id === state.selectedSongId) || state.songs[0] || null;
}

function showToast(message, duration = 2800) {
  els.toast.textContent = message;
  els.toast.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => els.toast.classList.add('hidden'), duration);
}

function updatePlayerTrophies() {
  let totalStars = 0;
  let totalCrowns = 0;
  for (const s of state.songs) {
    const { stars, crown } = getBestSongStars(s.id);
    totalStars += stars;
    if (crown) totalCrowns += 1;
  }
  const starsEl = $('total-stars-count');
  const crownsEl = $('total-crowns-count');
  if (starsEl) starsEl.textContent = String(totalStars);
  if (crownsEl) crownsEl.textContent = String(totalCrowns);
}

// ==================== LIBRARY & LAUNCH DECK RENDERING ====================
function renderLibrary() {
  els.ytLibSearchBar?.classList.toggle('hidden', state.filter !== 'youtube');
  updatePlayerTrophies();

  const q = state.search.trim().toLowerCase();
  const filtered = state.songs.filter((song) => {
    if (state.filter !== 'all' && song.source !== state.filter) return false;
    if (q) {
      const hay = `${song.title} ${song.artist} ${song.genre || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  els.songList.innerHTML = '';
  if (filtered.length === 0) {
    els.emptyState.classList.remove('hidden');
    return;
  }
  els.emptyState.classList.add('hidden');

  for (const song of filtered) {
    const row = document.createElement('div');
    row.className = `song-row${song.id === state.selectedSongId ? ' selected' : ''}`;
    row.setAttribute('role', 'listitem');
    row.setAttribute('tabindex', '0');

    const { stars, crown } = getBestSongStars(song.id);
    const starsHtml = [1, 2, 3]
      .map((i) => `<span class="${i <= stars ? '' : 'empty-star'}">★</span>`)
      .join('') + (crown ? ' <span class="crown-badge">👑</span>' : '');

    const srcLabel = song.source === 'youtube' ? 'YouTube' : song.source === 'local' ? 'Local' : 'Studio';
    const eqBars = '<span class="eq-bars" aria-hidden="true"><i></i><i></i><i></i></span>';
    const avatarHtml = song.thumbnail
      ? `<div class="song-avatar"><img src="${escapeHtml(song.thumbnail)}" alt="" loading="lazy" />${eqBars}</div>`
      : `<div class="song-avatar" style="background:${song.accentGradient || 'linear-gradient(135deg,#0ea5e9,#2563eb)'}"><span class="avatar-glyph">${song.source === 'local' ? '♫' : '♪'}</span>${eqBars}</div>`;

    row.innerHTML = `
      ${avatarHtml}
      <div class="song-info">
        <div class="song-title-line">
          <span class="song-name">${escapeHtml(song.title)}</span>
        </div>
        <div class="song-meta">
          <span class="source-tag ${song.source}">${srcLabel}</span>
          <span class="song-artist-text">${escapeHtml(song.artist || 'Artista')}</span>
          <span>•</span>
          <span class="mono">${song.bpm || 120} BPM</span>
          <span>•</span>
          <span class="song-dur mono">${formatDuration(song.duration)}</span>
        </div>
        <div class="song-stars-mini">${starsHtml}</div>
      </div>
      <div class="song-right">
        <button type="button" class="song-play-btn" aria-label="Jugar ${escapeHtml(song.title)}">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><polygon points="6 4 20 12 6 20 6 4"/></svg>
          <span>Jugar</span>
        </button>
      </div>
    `;

    const selectRow = () => {
      state.selectedSongId = song.id;
      renderLibrary();
      renderLaunchDeck();
    };
    row.addEventListener('click', selectRow);
    row.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        selectRow();
      }
    });

    const playBtn = row.querySelector('.song-play-btn');
    playBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      state.selectedSongId = song.id;
      renderLibrary();
      renderLaunchDeck();
      startSelectedGame();
    });

    els.songList.appendChild(row);
  }
}

function renderLaunchDeck() {
  const song = getSelectedSong();
  if (!song) return;

  els.deckTitle.textContent = song.title;
  els.deckArtist.textContent = song.artist || 'Artista desconocido';
  els.deckBpmBadge.textContent = `${song.bpm || 120} BPM`;
  els.deckSourceBadge.textContent =
    song.source === 'youtube' ? 'YouTube' :
    song.source === 'local' ? 'Audio Local' :
    (song.genre || 'Piano Studio');

  if (song.thumbnail) {
    els.deckThumb.src = song.thumbnail;
    els.deckThumb.classList.remove('hidden');
    els.deckCoverArt.classList.add('hidden');
  } else {
    els.deckThumb.classList.add('hidden');
    els.deckCoverArt.classList.remove('hidden');
    els.deckCover.style.background = song.accentGradient || 'linear-gradient(135deg, #0ea5e9 0%, #0369a1 100%)';
  }

  // Allow editing YouTube songs and deleting only user-added songs
  els.btnEditYtSong.classList.toggle('hidden', song.source !== 'youtube');
  els.btnDeleteSong.classList.toggle('hidden', song.source === 'builtin');

  // Update 4 difficulty cards + per-difficulty star badges
  document.querySelectorAll('#difficulty-selector .diff-card').forEach((btn) => {
    const d = btn.dataset.diff;
    const isActive = d === state.selectedDiff;
    btn.classList.toggle('active', isActive);
    btn.setAttribute('aria-checked', String(isActive));

    const rec = getRecord(song.id, d);
    const stars = rec?.stars || 0;
    const crown = rec?.crown ? '👑' : '';
    const starEl = btn.querySelector(`[data-diff-stars="${d}"]`);
    if (starEl) {
      starEl.textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars) + (crown ? ` ${crown}` : '');
    }
  });

  const cfg = DIFFICULTY_CONFIG[state.selectedDiff];
  els.diffDesc.textContent = cfg.description;

  const chart = song.charts?.[state.selectedDiff] || [];
  const nps = song.duration > 0 ? (chart.length / song.duration).toFixed(1) : '—';
  els.deckChartInfo.textContent = `${chart.length} notas • ${nps}/seg`;

  // Best record for this song + difficulty
  const rec = getRecord(song.id, state.selectedDiff);
  els.deckBestScore.textContent = rec ? rec.score.toLocaleString('es-ES') : '0';
  els.deckBestAcc.textContent = rec ? `${rec.accuracy.toFixed(1)}%` : '—';
  els.deckBestCombo.textContent = rec ? `×${rec.maxCombo}` : '—';

  // Ruleset buttons
  document.querySelectorAll('#ruleset-selector .seg-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.ruleset === state.settings.ruleset);
  });
}

// ==================== LAUNCH & PLAY GAME ====================
async function startSelectedGame() {
  const song = getSelectedSong();
  if (!song) return;

  // Ensure YouTube chart exists & upgrades seamlessly to v2 beat-locked rhythm + exclusive sliders
  if (song.source === 'youtube' && (song.chartVersion !== 2 || !song.charts || !song.charts[state.selectedDiff]?.length)) {
    song.charts = generateYouTubeCharts({
      videoId: song.videoId,
      bpm: song.bpm,
      duration: song.duration,
      startOffset: song.startOffset || 0,
      beatOffset: song.beatOffset || 0,
    });
    song.chartVersion = 2;
  }

  // Switch view to gameplay
  els.viewLibrary.classList.remove('active');
  els.viewGame.classList.add('active');
  els.modalPause.classList.add('hidden');
  els.modalResults.classList.add('hidden');
  els.gameLoading.classList.remove('hidden');
  els.gameLoadingText.textContent =
    song.source === 'youtube' ? 'Conectando y cargando canción de YouTube...' :
    song.source === 'local' ? 'Cargando tu archivo de audio local...' :
    'Preparando piano de concierto...';

  // Populate side panel metadata
  els.gameSourceLabel.textContent =
    song.source === 'youtube' ? 'YOUTUBE SYNC' :
    song.source === 'local' ? 'AUDIO LOCAL' : 'PIANO STUDIO';
  els.gameSongTitle.textContent = song.title;
  els.gameSongArtist.textContent = song.artist || '';
  els.gameBpmPill.textContent = `${song.bpm || 120} BPM`;

  const cfg = DIFFICULTY_CONFIG[state.selectedDiff];
  els.gameDiffPill.textContent = cfg.shortLabel;
  els.gameDiffPill.className = `diff-pill diff-${state.selectedDiff}`;

  const ruleMap = { classic: 'Clásico (1 fallo)', lives: '3 Vidas', practice: 'Práctica' };
  els.sideRuleset.textContent = ruleMap[state.settings.ruleset] || 'Clásico';

  // Show YouTube player box only for YouTube tracks
  const isYt = song.source === 'youtube';
  els.ytStageBox.classList.toggle('hidden', !isYt);
  document.querySelector('.game-side-left')?.classList.toggle('has-yt', isYt);
  els.ytSyncBadge.textContent = 'Cargando...';

  try {
    let audioBlob = null;
    if (song.source === 'local') {
      audioBlob = await getAudioBlob(song.id);
      if (!audioBlob) throw new Error('El archivo local ya no está disponible en el almacenamiento del navegador.');
    }

    await engine.loadSession({
      song,
      difficulty: state.selectedDiff,
      settings: state.settings,
      audioBlob,
      ytContainerId: 'yt-game-player',
    });
  } catch (err) {
    console.error(err);
    els.gameLoading.classList.add('hidden');
    showToast(err.message || 'No se pudo iniciar la canción.', 4500);
    exitToLibrary();
  }
}

function handleHudUpdate(hud) {
  els.hudScore.textContent = hud.score.toLocaleString('es-ES');
  if (hud.score !== lastHudScore) {
    lastHudScore = hud.score;
    els.hudScore.classList.add('score-bump');
    clearTimeout(scoreBumpTimer);
    scoreBumpTimer = setTimeout(() => els.hudScore.classList.remove('score-bump'), 110);
  }
  els.hudProgressFill.style.width = `${Math.round(hud.progress * 100)}%`;
  els.hudTime.textContent = formatDuration(hud.time);

  els.ms1.classList.toggle('earned', hud.stars >= 1);
  els.ms2.classList.toggle('earned', hud.stars >= 2);
  els.ms3.classList.toggle('earned', hud.stars >= 3);
  els.ms4.classList.toggle('earned', hud.crown);

  if (!Number.isFinite(hud.maxLives)) {
    els.hudLives.textContent = '∞';
  } else {
    els.hudLives.textContent = '♥'.repeat(hud.lives) + '♡'.repeat(Math.max(0, hud.maxLives - hud.lives));
  }

  els.sideAccuracy.textContent = `${hud.accuracy.toFixed(1)}%`;
  els.sideMaxCombo.textContent = `×${hud.maxCombo}`;
  els.sidePerfects.textContent = String(hud.perfects);
}

function openPauseModal() {
  if (engine.state !== 'playing') return;
  engine.pause();
  els.pauseOffset.value = String(state.settings.syncOffsetMs);
  els.pauseOffsetVal.textContent = `${state.settings.syncOffsetMs} ms`;
  els.modalPause.classList.remove('hidden');
}

function resumeWithCountdown() {
  els.modalPause.classList.add('hidden');
  els.gameCountdown.classList.remove('hidden');
  let n = 3;
  els.countdownNumber.textContent = String(n);

  const step = () => {
    n--;
    if (n > 0) {
      els.countdownNumber.textContent = String(n);
      setTimeout(step, 650);
    } else {
      els.gameCountdown.classList.add('hidden');
      engine.resume();
    }
  };
  setTimeout(step, 650);
}

function handleGameFinish(res) {
  const song = getSelectedSong();
  const cfg = DIFFICULTY_CONFIG[state.selectedDiff];
  const isNewRecord = song ? saveRecord(song.id, state.selectedDiff, res) : false;
  updatePlayerTrophies();

  els.resultsBadge.textContent = res.completed ? '¡CANCIÓN COMPLETADA!' : 'FIN DE LA PARTIDA';
  els.resultsBadge.classList.toggle('failed', !res.completed);
  els.resultsHeading.textContent = song ? song.title : 'Resultado';
  els.resultsMeta.textContent = `Modo ${cfg.label} • ${song?.bpm || 120} BPM`;

  // Render earned stars & crown
  const awardEls = els.resultsAwards.querySelectorAll('.award-star, .award-crown');
  awardEls[0].classList.toggle('earned', res.stars >= 1);
  awardEls[1].classList.toggle('earned', res.stars >= 2);
  awardEls[2].classList.toggle('earned', res.stars >= 3);
  awardEls[3].classList.toggle('earned', res.crown);

  els.resScore.textContent = res.score.toLocaleString('es-ES');
  els.resNewRecord.classList.toggle('hidden', !isNewRecord || res.score === 0);
  els.resAccuracy.textContent = `${res.accuracy.toFixed(1)}%`;
  els.resMaxCombo.textContent = `×${res.maxCombo}`;
  els.resProgress.textContent = `${res.progressPct}%`;
  els.resPerfect.textContent = String(res.counts.perfect);
  els.resGreat.textContent = String(res.counts.great);
  els.resMiss.textContent = String(res.counts.miss);

  // Enable "Subir dificultad" if not already Extreme
  const nextIdx = DIFFICULTY_ORDER.indexOf(state.selectedDiff) + 1;
  if (nextIdx < DIFFICULTY_ORDER.length) {
    const nextDiff = DIFFICULTY_CONFIG[DIFFICULTY_ORDER[nextIdx]];
    els.btnResNextDiff.classList.remove('hidden');
    els.btnResNextDiff.textContent = `Probar ${nextDiff.label}`;
  } else {
    els.btnResNextDiff.classList.add('hidden');
  }

  els.modalResults.classList.remove('hidden');
}

function exitToLibrary() {
  engine.stop();
  els.modalPause.classList.add('hidden');
  els.modalResults.classList.add('hidden');
  els.gameCountdown.classList.add('hidden');
  els.gameLoading.classList.add('hidden');
  els.viewGame.classList.remove('active');
  els.viewLibrary.classList.add('active');
  renderLibrary();
  renderLaunchDeck();
}

// ==================== ADD SONG MODAL: YOUTUBE ====================
function openAddSongModal(defaultTab = 'youtube') {
  resetAddModal();
  switchAddTab(defaultTab);
  els.modalAddSong.classList.remove('hidden');
}

function openEditYouTubeModal(song) {
  if (!song || song.source !== 'youtube') return;
  resetAddModal();
  switchAddTab('youtube');
  state.editingYtSongId = song.id;
  $('add-song-title').textContent = 'Ajustar canción de YouTube';
  $('btn-yt-save-only').classList.add('hidden');
  $('btn-yt-save-play').textContent = 'Guardar cambios';
  if (els.ytAdvancedDetails) els.ytAdvancedDetails.open = true;
  els.ytUrlInput.value = `https://www.youtube.com/watch?v=${song.videoId}`;
  els.ytUrlInput.disabled = true;
  els.modalAddSong.classList.remove('hidden');
  handleLoadYouTubeUrl({ preserveFields: true, existingSong: song });
}

function cancelPendingYtSearch() {
  state.ytSearchSeq++;
  if (state.ytSearchAbort) {
    try {
      state.ytSearchAbort.abort();
    } catch {}
    state.ytSearchAbort = null;
  }
}

function closeAddSongModal() {
  cancelPendingYtSearch();
  destroyYtPreviewPlayer();
  state.ytSyncSeq++;
  state.editingYtSongId = null;
  els.ytUrlInput.disabled = false;
  els.modalAddSong.classList.add('hidden');
}

function switchAddTab(tab) {
  document.querySelectorAll('.modal-tab').forEach((btn) => {
    const active = btn.dataset.tab === tab;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-selected', String(active));
  });
  $('panel-add-youtube').classList.toggle('active', tab === 'youtube');
  $('panel-add-local').classList.toggle('active', tab === 'local');
  if (tab !== 'youtube') destroyYtPreviewPlayer();
}

function resetAddModal() {
  cancelPendingYtSearch();
  destroyYtPreviewPlayer();
  state.ytDraft = null;
  state.editingYtSongId = null;
  state.ytSyncSeq++;
  $('add-song-title').textContent = 'Añadir canción';
  $('btn-yt-save-only').classList.remove('hidden');
  $('btn-yt-save-play').textContent = 'Guardar y jugar';
  if (els.ytAdvancedDetails) els.ytAdvancedDetails.open = false;
  if (els.ytAutoSyncSpinner) els.ytAutoSyncSpinner.classList.add('hidden');
  if (els.ytAutoSyncStatus) els.ytAutoSyncStatus.textContent = 'Sincronizando tempo automáticamente...';
  if (els.ytAutoSyncBadge) els.ytAutoSyncBadge.textContent = 'Auto';
  if (els.ytAutoSyncDetail) els.ytAutoSyncDetail.textContent = 'Detectando BPM real y duración de la canción automáticamente.';
  els.ytUrlInput.disabled = false;
  els.ytUrlInput.value = '';
  els.ytError.classList.add('hidden');
  els.ytSearchLoading.classList.add('hidden');
  els.ytSearchResults.classList.add('hidden');
  els.ytSearchResults.innerHTML = '';
  els.ytPreviewSection.classList.add('hidden');

  state.localDraft = null;
  els.localFileInput.value = '';
  els.localError.classList.add('hidden');
  els.localAnalyzing.classList.add('hidden');
  els.localResultSection.classList.add('hidden');
  els.localDropzone.classList.remove('hidden');
}

function destroyYtPreviewPlayer() {
  if (state.ytPreviewPlayer) {
    try { state.ytPreviewPlayer.destroy(); } catch {}
    state.ytPreviewPlayer = null;
  }
  const host = $('yt-preview-player');
  if (host) host.innerHTML = '';
}

async function handleSearchYouTube(query) {
  const q = String(query || '').trim();
  if (!q) {
    els.ytError.textContent = 'Escribe el nombre de una canción o pega un enlace de YouTube.';
    els.ytError.classList.remove('hidden');
    return;
  }

  cancelPendingYtSearch();
  const seq = state.ytSearchSeq;
  const ctrl = new AbortController();
  state.ytSearchAbort = ctrl;

  destroyYtPreviewPlayer();
  els.ytError.classList.add('hidden');
  els.ytPreviewSection.classList.add('hidden');
  els.ytSearchResults.classList.add('hidden');
  els.ytSearchResults.innerHTML = '';
  els.ytSearchLoading.classList.remove('hidden');

  try {
    const results = await searchYouTubeVideos(q, { signal: ctrl.signal });
    if (state.ytSearchAbort === ctrl) state.ytSearchAbort = null;
    if (seq !== state.ytSearchSeq) return;
    els.ytSearchLoading.classList.add('hidden');

    if (!results.length) {
      els.ytError.textContent = 'No se encontraron vídeos reproducibles para esa búsqueda. Prueba con otro título o pega directamente el enlace.';
      els.ytError.classList.remove('hidden');
      return;
    }

    els.ytSearchResults.innerHTML = '';
    for (const item of results) {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'yt-result-card';
      card.innerHTML = `
        <div class="yt-result-thumb">
          <img src="${escapeHtml(item.thumbnail)}" alt="" loading="lazy" />
          <span class="yt-result-dur">${escapeHtml(item.durationText || formatDuration(item.durationSec))}</span>
        </div>
        <div class="yt-result-meta">
          <div class="yt-result-title">${escapeHtml(item.title)}</div>
          <div class="yt-result-artist">${escapeHtml(item.artist)}</div>
        </div>
        <span class="yt-result-action">Elegir</span>
      `;
      card.addEventListener('click', () => {
        els.ytSearchResults.classList.add('hidden');
        els.ytUrlInput.value = `https://www.youtube.com/watch?v=${item.videoId}`;
        handleLoadYouTubeUrl({ searchItem: item });
      });
      els.ytSearchResults.appendChild(card);
    }
    els.ytSearchResults.classList.remove('hidden');
  } catch (err) {
    if (state.ytSearchAbort === ctrl) state.ytSearchAbort = null;
    if (err?.name === 'AbortError' || seq !== state.ytSearchSeq) return;
    els.ytSearchLoading.classList.add('hidden');
    els.ytError.textContent = err.message || 'No se pudo buscar en YouTube.';
    els.ytError.classList.remove('hidden');
  }
}

async function runAutoBpmDetection({ title, artist, seq }) {
  if (els.ytAutoSyncSpinner) els.ytAutoSyncSpinner.classList.remove('hidden');
  if (els.ytAutoSyncStatus) els.ytAutoSyncStatus.textContent = 'Sincronizando tempo automáticamente...';
  if (els.ytAutoSyncBadge) els.ytAutoSyncBadge.textContent = 'Analizando';
  if (els.ytAutoSyncDetail) els.ytAutoSyncDetail.textContent = 'Consultando BPM real y analizando el ritmo de la canción...';

  const res = await autoDetectYouTubeBpm({ title, artist });
  if (seq !== state.ytSyncSeq || !state.ytDraft) return;

  setYtBpm(res.bpm);
  state.ytDraft.beatOffset = res.beatOffset || 0;

  if (els.ytAutoSyncSpinner) els.ytAutoSyncSpinner.classList.add('hidden');
  if (els.ytAutoSyncStatus) els.ytAutoSyncStatus.textContent = `Sincronización automática • ${res.bpm} BPM`;

  if (res.source === 'studio') {
    if (els.ytAutoSyncBadge) els.ytAutoSyncBadge.textContent = 'Estudio';
    if (els.ytAutoSyncDetail) {
      els.ytAutoSyncDetail.textContent = res.detail
        ? `BPM exacto verificado (${res.detail}).`
        : 'BPM exacto de estudio verificado automáticamente.';
    }
  } else if (res.source === 'audio-dsp') {
    if (els.ytAutoSyncBadge) els.ytAutoSyncBadge.textContent = 'Audio DSP';
    if (els.ytAutoSyncDetail) {
      els.ytAutoSyncDetail.textContent = res.detail
        ? `BPM detectado analizando el audio real (${res.detail}).`
        : 'BPM detectado analizando la señal de audio.';
    }
  } else {
    if (els.ytAutoSyncBadge) els.ytAutoSyncBadge.textContent = 'Estimado';
    if (els.ytAutoSyncDetail) {
      els.ytAutoSyncDetail.textContent = 'Tempo estimado por género y título. Puedes ajustarlo abajo si lo deseas.';
    }
  }
}

async function handleLoadYouTubeUrl(opts = {}) {
  const preserveFields = Boolean(opts && opts.preserveFields);
  const existingSong = opts && opts.existingSong ? opts.existingSong : null;
  const searchItem = opts && opts.searchItem ? opts.searchItem : null;

  els.ytError.classList.add('hidden');
  const rawInput = els.ytUrlInput.value.trim();
  const videoId = searchItem?.videoId || parseYouTubeId(rawInput);

  if (!videoId) {
    if (!preserveFields && rawInput.length >= 2) {
      return handleSearchYouTube(rawInput);
    }
    els.ytError.textContent = 'Escribe el nombre de una canción para buscar en YouTube o pega una URL válida.';
    els.ytError.classList.remove('hidden');
    return;
  }

  cancelPendingYtSearch();
  const seq = ++state.ytSyncSeq;
  destroyYtPreviewPlayer();
  els.ytSearchLoading.classList.add('hidden');
  els.ytSearchResults.classList.add('hidden');
  els.ytPreviewSection.classList.remove('hidden');

  if (preserveFields && existingSong) {
    els.ytTitleInput.value = existingSong.title || `YouTube (${videoId})`;
    els.ytArtistInput.value = existingSong.artist || 'YouTube';
    els.ytStartOffset.value = String(existingSong.startOffset || 0);
    els.ytDurationDisplay.value = existingSong.duration ? formatDuration(existingSong.duration) : 'Detectando...';
    setYtBpm(existingSong.bpm || 120);
    state.ytDraft = {
      videoId,
      duration: existingSong.duration || 180,
      thumbnail: existingSong.thumbnail || getYouTubeThumb(videoId),
      beatOffset: existingSong.beatOffset || 0,
    };
    if (els.ytAutoSyncSpinner) els.ytAutoSyncSpinner.classList.add('hidden');
    if (els.ytAutoSyncStatus) els.ytAutoSyncStatus.textContent = `Configurado • ${existingSong.bpm || 120} BPM`;
    if (els.ytAutoSyncBadge) els.ytAutoSyncBadge.textContent = 'Guardado';
    if (els.ytAutoSyncDetail) els.ytAutoSyncDetail.textContent = 'Puedes ajustar manualmente el BPM o el segundo de inicio aquí abajo.';
  } else if (searchItem) {
    els.ytTitleInput.value = searchItem.title || `YouTube (${videoId})`;
    els.ytArtistInput.value = searchItem.artist || 'YouTube';
    els.ytStartOffset.value = '0';
    els.ytDurationDisplay.value = searchItem.durationSec ? formatDuration(searchItem.durationSec) : 'Detectando...';
    setYtBpm(guessBpmFromTitle(searchItem.title, searchItem.artist));
    state.ytDraft = {
      videoId,
      duration: searchItem.durationSec || 180,
      thumbnail: searchItem.thumbnail || getYouTubeThumb(videoId),
      beatOffset: 0,
    };
    runAutoBpmDetection({ title: searchItem.title, artist: searchItem.artist, seq });
  } else {
    els.ytTitleInput.value = 'Cargando título...';
    els.ytArtistInput.value = 'YouTube';
    els.ytDurationDisplay.value = 'Detectando...';
    els.ytStartOffset.value = '0';

    const meta = await fetchYouTubeMetadata(videoId);
    if (seq !== state.ytSyncSeq) return;
    els.ytTitleInput.value = meta.title;
    els.ytArtistInput.value = meta.artist;

    const suggestedBpm = guessBpmFromTitle(meta.title, meta.artist);
    setYtBpm(suggestedBpm);

    state.ytDraft = {
      videoId,
      duration: 180,
      thumbnail: meta.thumbnail || getYouTubeThumb(videoId),
      beatOffset: 0,
    };
    runAutoBpmDetection({ title: meta.title, artist: meta.artist, seq });
  }

  if (window.location.protocol === 'file:') {
    els.ytError.textContent = 'Aviso: YouTube bloquea el audio (Error 153) cuando abres el HTML con doble clic (file://). Para oír canciones de YouTube en tu PC, ejecútalo con "node server.js" y abre http://localhost:3000, o usa "Archivo de audio local".';
    els.ytError.classList.remove('hidden');
  }

  // Mount interactive preview player to grab exact duration & let user tap BPM
  const host = $('yt-preview-player');
  try {
    const YT = await waitForYouTubeAPI(8000);
    host.innerHTML = '';
    const div = document.createElement('div');
    host.appendChild(div);

    const previewVars = {
      enablejsapi: 1,
      rel: 0,
      modestbranding: 1,
      playsinline: 1,
    };
    if (window.location.origin && window.location.origin.startsWith('http')) {
      previewVars.origin = window.location.origin;
    }

    const applyPreviewIframeAttrs = (player) => {
      try {
        const iframe = player?.getIframe?.();
        if (iframe) {
          iframe.referrerPolicy = 'strict-origin-when-cross-origin';
          iframe.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
        }
      } catch {}
    };

    state.ytPreviewPlayer = new YT.Player(div, {
      width: '100%',
      height: '100%',
      videoId,
      playerVars: previewVars,
      events: {
        onReady: (ev) => {
          applyPreviewIframeAttrs(ev.target);
          const dur = ev.target.getDuration?.();
          if (dur && dur > 5 && state.ytDraft) {
            state.ytDraft.duration = Math.round(dur);
            els.ytDurationDisplay.value = formatDuration(dur);
          } else if (!preserveFields && !searchItem?.durationSec) {
            els.ytDurationDisplay.value = '3:00 (auto)';
          }
          const vdata = ev.target.getVideoData?.();
          if (!preserveFields && vdata?.title && els.ytTitleInput.value.startsWith('Canción de YouTube')) {
            els.ytTitleInput.value = vdata.title;
          }
          if (!preserveFields && vdata?.author && els.ytArtistInput.value === 'YouTube') {
            els.ytArtistInput.value = vdata.author;
          }
        },
        onStateChange: (ev) => {
          const dur = ev.target.getDuration?.();
          if (dur && dur > 5 && state.ytDraft) {
            state.ytDraft.duration = Math.round(dur);
            els.ytDurationDisplay.value = formatDuration(dur);
          }
        },
        onError: (ev) => {
          if (ev.data === 153) {
            els.ytError.textContent = window.location.protocol === 'file:'
              ? 'YouTube Error 153: YouTube impide reproducir vídeos desde file://. Ejecuta "node server.js" y abre http://localhost:3000.'
              : 'YouTube Error 153: el navegador o una extensión bloqueó la referencia del reproductor. Prueba recargando o desactivando bloqueadores para localhost.';
            els.ytError.classList.remove('hidden');
          } else if (ev.data === 101 || ev.data === 150) {
            els.ytError.textContent = 'Aviso: el dueño de este vídeo desactivó la reproducción insertada. Prueba otra versión (Lyrics / Audio / Piano Cover).';
            els.ytError.classList.remove('hidden');
          }
        },
      },
    });
    applyPreviewIframeAttrs(state.ytPreviewPlayer);
  } catch (err) {
    // Fallback to DirectYouTubeEmbed when the IFrame API script is blocked or timed out
    if (!preserveFields && !searchItem?.durationSec) {
      els.ytDurationDisplay.value = '3:00 (modo directo)';
    }
    if (window.location.protocol === 'file:') {
      els.ytError.textContent = 'Aviso: abriste el HTML como archivo local (file://). Para evitar el Error 153 de YouTube, ejecútalo con "node server.js" y abre http://localhost:3000.';
    } else {
      els.ytError.textContent = 'La API oficial de YouTube tardó en responder; se cargó el reproductor directo. Si no suena, revisa si un bloqueador de anuncios bloquea youtube.com.';
    }
    els.ytError.classList.remove('hidden');
    state.ytPreviewPlayer = new DirectYouTubeEmbed(host, {
      videoId,
      startOffset: preserveFields ? Number(els.ytStartOffset.value) || 0 : 0,
      onDuration: (dur) => {
        if (dur && dur > 5 && state.ytDraft) {
          state.ytDraft.duration = Math.round(dur);
          els.ytDurationDisplay.value = formatDuration(dur);
          if (window.location.protocol !== 'file:') {
            els.ytError.classList.add('hidden');
          }
        }
      },
    });
  }
}

function setYtBpm(bpm) {
  const clamped = Math.max(65, Math.min(195, Math.round(bpm)));
  els.ytBpmInput.value = String(clamped);
  els.ytBpmReadout.textContent = `${clamped} BPM`;
}

async function handleSaveYouTubeSong({ playAfter = true } = {}) {
  if (!state.ytDraft) return;
  const title = els.ytTitleInput.value.trim() || `YouTube (${state.ytDraft.videoId})`;
  const artist = els.ytArtistInput.value.trim() || 'YouTube';
  const bpm = Number(els.ytBpmInput.value) || 120;
  const startOffset = Math.max(0, Number(els.ytStartOffset.value) || 0);
  const beatOffset = Number(state.ytDraft.beatOffset || 0);
  const duration = state.ytDraft.duration || 180;

  const charts = generateYouTubeCharts({
    videoId: state.ytDraft.videoId,
    bpm,
    duration,
    startOffset,
    beatOffset,
  });

  const existing = state.editingYtSongId
    ? state.songs.find((s) => s.id === state.editingYtSongId)
    : null;

  const songMeta = {
    id: existing ? existing.id : `yt-${state.ytDraft.videoId}-${Date.now()}`,
    source: 'youtube',
    videoId: state.ytDraft.videoId,
    title,
    artist,
    bpm,
    duration,
    startOffset,
    beatOffset,
    thumbnail: state.ytDraft.thumbnail,
    charts,
    chartVersion: 2,
    createdAt: existing ? (existing.createdAt || Date.now()) : Date.now(),
  };

  await saveCustomSong(songMeta);
  await reloadSongs();
  state.selectedSongId = songMeta.id;
  state.filter = 'all';
  updateFilterTabsUI();
  renderLibrary();
  renderLaunchDeck();
  closeAddSongModal();

  if (existing) {
    showToast('Cambios guardados y mapas actualizados.');
  } else if (playAfter) {
    startSelectedGame();
  } else {
    showToast(`"${title}" añadida con 4 dificultades.`);
  }
}

// ==================== ADD SONG MODAL: LOCAL AUDIO ====================
async function handleLocalFileSelected(file) {
  if (!file) return;
  els.localError.classList.add('hidden');
  els.localDropzone.classList.add('hidden');
  els.localResultSection.classList.add('hidden');
  els.localAnalyzing.classList.remove('hidden');

  try {
    const analysis = await analyzeLocalAudioFile(file, (step) => {
      els.localAnalyzingStep.textContent = step;
    });

    state.localDraft = { file, analysis };
    els.localAnalyzing.classList.add('hidden');
    els.localResultSection.classList.remove('hidden');

    // Clean filename into song title
    const cleanName = file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim();
    els.localTitleInput.value = cleanName || 'Canción Local';
    els.localArtistInput.value = 'Mi Dispositivo';

    els.localDetBpm.textContent = String(analysis.bpm);
    els.localDetDur.textContent = formatDuration(analysis.duration);
    els.localCntEasy.textContent = String(analysis.charts.easy.length);
    els.localCntMedium.textContent = String(analysis.charts.medium.length);
    els.localCntHard.textContent = String(analysis.charts.hard.length);
    els.localCntExtreme.textContent = String(analysis.charts.extreme.length);

    requestAnimationFrame(() => drawWaveform(els.localWaveform, analysis.waveform));
  } catch (err) {
    console.error(err);
    els.localAnalyzing.classList.add('hidden');
    els.localDropzone.classList.remove('hidden');
    els.localError.textContent = 'No se pudo analizar este archivo de audio. Prueba con un MP3, WAV u OGG válido.';
    els.localError.classList.remove('hidden');
  }
}

async function handleSaveLocalSong() {
  if (!state.localDraft) return;
  const { file, analysis } = state.localDraft;
  const title = els.localTitleInput.value.trim() || 'Canción Local';
  const artist = els.localArtistInput.value.trim() || 'Mi Dispositivo';

  const songMeta = {
    id: `local-${Date.now()}`,
    source: 'local',
    title,
    artist,
    bpm: analysis.bpm,
    duration: analysis.duration,
    charts: analysis.charts,
    accentGradient: 'linear-gradient(135deg, #10b981 0%, #0284c7 100%)',
    createdAt: Date.now(),
  };

  await saveCustomSong(songMeta, file);
  await reloadSongs();
  state.selectedSongId = songMeta.id;
  state.filter = 'all';
  updateFilterTabsUI();
  renderLibrary();
  renderLaunchDeck();
  closeAddSongModal();
  showToast(`"${title}" analizada y guardada en 4 modos.`);
}

// ==================== SETTINGS & THEMES ====================
function renderThemesGrid() {
  if (!els.themeGrid) return;
  const activeTheme = state.settings.theme || 'sky';
  els.themeGrid.innerHTML = '';
  for (const theme of APP_THEMES) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `theme-card${theme.id === activeTheme ? ' active' : ''}`;
    btn.innerHTML = `
      <div class="theme-swatches">
        <span style="background:${theme.swatches[0]}"></span>
        <span style="background:${theme.swatches[1]}"></span>
        <span style="background:${theme.swatches[2]}"></span>
      </div>
      <div class="theme-card-name">${escapeHtml(theme.name)}</div>
      <div class="theme-card-desc">${escapeHtml(theme.description)}</div>
    `;
    btn.addEventListener('click', () => {
      state.settings.theme = theme.id;
      saveSettings(state.settings);
      applySettingsToUI();
      renderThemesGrid();
      showToast(`Tema "${theme.name}" activado.`);
    });
    els.themeGrid.appendChild(btn);
  }
}

function applySettingsToUI() {
  const s = state.settings;
  document.documentElement.dataset.theme = s.theme || 'sky';
  synth.setVolumes(s.musicVolume, s.sfxVolume);
  engine?.updateSettings(s);

  const mPct = Math.round(s.musicVolume * 100);
  const sfxPct = Math.round(s.sfxVolume * 100);

  els.setMusicVol.value = String(mPct);
  els.setMusicVolVal.textContent = `${mPct}%`;
  els.liveMusicVol.value = String(mPct);
  els.liveMusicVolVal.textContent = `${mPct}%`;

  els.setSfxVol.value = String(sfxPct);
  els.setSfxVolVal.textContent = `${sfxPct}%`;
  els.liveSfxVol.value = String(sfxPct);
  els.liveSfxVolVal.textContent = `${sfxPct}%`;

  els.setOffset.value = String(s.syncOffsetMs);
  els.setOffsetVal.textContent = `${s.syncOffsetMs} ms`;
  els.liveOffset.value = String(s.syncOffsetMs);
  els.liveOffsetVal.textContent = `${s.syncOffsetMs} ms`;
  els.pauseOffset.value = String(s.syncOffsetMs);
  els.pauseOffsetVal.textContent = `${s.syncOffsetMs} ms`;

  els.setShowKeylabels.checked = s.showKeyLabels !== false;

  // Update key hints across launch deck, stage legend, and settings modal
  for (let i = 0; i < 4; i++) {
    const lbl = s.keyLabels[i] || DEFAULT_SETTINGS.keyLabels[i];
    const hintEl = $(`hint-k${i}`);
    const legEl = $(`legend-k${i}`);
    if (hintEl) hintEl.textContent = lbl;
    if (legEl) legEl.textContent = lbl;
    const kbBtn = document.querySelector(`.keybind-btn[data-lane="${i}"] kbd`);
    if (kbBtn) kbBtn.textContent = lbl;
  }
}

function updateFilterTabsUI() {
  document.querySelectorAll('.filter-tab').forEach((tab) => {
    const active = tab.dataset.filter === state.filter;
    tab.classList.toggle('active', active);
    tab.setAttribute('aria-selected', String(active));
  });
}

// ==================== BACKUP EXPORT / IMPORT ====================
async function handleExportLibrary() {
  const exportBtns = [$('btn-export-library'), $('btn-settings-export')].filter(Boolean);
  exportBtns.forEach((b) => { b.disabled = true; });
  try {
    const backup = await exportLibraryBackup();
    const recordCount = Object.keys(backup.records || {}).length;
    if (backup.songs.length === 0 && recordCount === 0) {
      showToast('Todavía no tienes canciones guardadas ni récords para exportar.');
      return;
    }

    const json = JSON.stringify(backup);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const dateStr = new Date().toISOString().slice(0, 10);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vibing-tyles-biblioteca-${dateStr}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);

    if (backup.songs.length > 0) {
      const label = backup.songs.length === 1 ? '1 canción guardada' : `${backup.songs.length} canciones guardadas`;
      showToast(`Exportada copia con ${label} y tus récords.`);
    } else {
      showToast('Exportados tus récords y estrellas a un archivo.');
    }
  } catch (err) {
    console.error(err);
    showToast(err.message || 'No se pudo exportar la biblioteca.', 3600);
  } finally {
    exportBtns.forEach((b) => { b.disabled = false; });
  }
}

async function handleImportLibraryFile(file) {
  if (!file) return;
  let parsed;
  try {
    const text = await file.text();
    parsed = JSON.parse(text);
  } catch {
    showToast('El archivo seleccionado no es un JSON válido.', 3600);
    return;
  }

  try {
    const summary = await importLibraryBackup(parsed);
    await reloadSongs();
    state.filter = 'all';
    updateFilterTabsUI();
    renderLibrary();
    renderLaunchDeck();

    if (summary.totalSongs > 0) {
      const parts = [];
      if (summary.added > 0) parts.push(`${summary.added} añadida${summary.added === 1 ? '' : 's'}`);
      if (summary.updated > 0) parts.push(`${summary.updated} actualizada${summary.updated === 1 ? '' : 's'}`);
      showToast(`Biblioteca importada: ${parts.join(', ')}.`, 3500);
    } else if (summary.recordsMerged > 0) {
      showToast(`Récords importados (${summary.recordsMerged} registros combinados).`, 3500);
    } else {
      showToast('El archivo no contenía canciones nuevas para importar.', 3200);
    }
  } catch (err) {
    console.error(err);
    showToast(err.message || 'No se pudo importar el archivo.', 3800);
  }
}

// ==================== EVENT BINDINGS ====================
function bindEvents() {
  // Library filters & search
  document.querySelectorAll('.filter-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      state.filter = tab.dataset.filter;
      updateFilterTabsUI();
      renderLibrary();
    });
  });

  els.songSearch.addEventListener('input', (e) => {
    state.search = e.target.value;
    renderLibrary();
  });

  // Difficulty selector
  document.querySelectorAll('#difficulty-selector .diff-card').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.selectedDiff = btn.dataset.diff;
      renderLaunchDeck();
    });
  });

  // Ruleset selector
  document.querySelectorAll('#ruleset-selector .seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.settings.ruleset = btn.dataset.ruleset;
      saveSettings(state.settings);
      renderLaunchDeck();
    });
  });

  // Edit or delete custom song
  els.btnEditYtSong.addEventListener('click', () => {
    const song = getSelectedSong();
    if (song && song.source === 'youtube') openEditYouTubeModal(song);
  });

  els.btnDeleteSong.addEventListener('click', async () => {
    const song = getSelectedSong();
    if (!song || song.source === 'builtin') return;
    if (!confirm(`¿Eliminar "${song.title}" de tu biblioteca?`)) return;
    await deleteCustomSong(song.id);
    await reloadSongs();
    renderLibrary();
    renderLaunchDeck();
    showToast('Canción eliminada.');
  });

  // Launch Play
  els.btnPlaySong.addEventListener('click', startSelectedGame);

  // Add Song modal openers
  $('btn-open-add-song').addEventListener('click', () => openAddSongModal('youtube'));
  $('btn-empty-add').addEventListener('click', () => openAddSongModal(state.filter === 'local' ? 'local' : 'youtube'));
  $('btn-close-add').addEventListener('click', closeAddSongModal);

  document.querySelectorAll('.modal-tab').forEach((btn) => {
    btn.addEventListener('click', () => switchAddTab(btn.dataset.tab));
  });

  // YouTube add & search flow
  const launchLibYtSearch = () => {
    const q = els.ytLibSearchInput?.value.trim() || '';
    openAddSongModal('youtube');
    if (q) {
      els.ytUrlInput.value = q;
      handleLoadYouTubeUrl();
    } else {
      els.ytUrlInput.focus();
    }
  };
  $('btn-yt-lib-search')?.addEventListener('click', launchLibYtSearch);
  els.ytLibSearchInput?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') launchLibYtSearch();
  });

  $('btn-yt-load').addEventListener('click', () => handleLoadYouTubeUrl());
  els.ytUrlInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') handleLoadYouTubeUrl();
  });
  els.ytBpmInput.addEventListener('input', (e) => setYtBpm(Number(e.target.value)));
  $('btn-yt-set-start').addEventListener('click', () => {
    const cur = Number(state.ytPreviewPlayer?.getCurrentTime?.());
    if (Number.isFinite(cur) && cur >= 0) {
      const sec = Number(cur.toFixed(1));
      els.ytStartOffset.value = String(sec);
      showToast(`Inicio fijado en ${sec} s.`);
    } else {
      showToast('Reproduce primero el vídeo de YouTube para capturar el segundo.');
    }
  });
  document.querySelectorAll('.bpm-presets .chip-btn').forEach((btn) => {
    btn.addEventListener('click', () => setYtBpm(Number(btn.dataset.bpm)));
  });
  $('btn-yt-save-only').addEventListener('click', () => handleSaveYouTubeSong({ playAfter: false }));
  $('btn-yt-save-play').addEventListener('click', () => handleSaveYouTubeSong({ playAfter: true }));

  // Local audio drag & drop + file picker
  els.localDropzone.addEventListener('click', () => els.localFileInput.click());
  els.localDropzone.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      els.localFileInput.click();
    }
  });
  els.localFileInput.addEventListener('change', (e) => {
    if (e.target.files?.[0]) handleLocalFileSelected(e.target.files[0]);
  });
  els.localDropzone.addEventListener('dragover', (e) => {
    e.preventDefault();
    els.localDropzone.classList.add('dragover');
  });
  els.localDropzone.addEventListener('dragleave', () => {
    els.localDropzone.classList.remove('dragover');
  });
  els.localDropzone.addEventListener('drop', (e) => {
    e.preventDefault();
    els.localDropzone.classList.remove('dragover');
    if (e.dataTransfer?.files?.[0]) handleLocalFileSelected(e.dataTransfer.files[0]);
  });
  $('btn-local-rechoose').addEventListener('click', () => {
    els.localResultSection.classList.add('hidden');
    els.localDropzone.classList.remove('hidden');
    els.localFileInput.value = '';
  });
  $('btn-local-save').addEventListener('click', handleSaveLocalSong);

  // Stage HUD & Pause/Results controls
  $('btn-pause').addEventListener('click', openPauseModal);
  $('btn-cancel-loading').addEventListener('click', exitToLibrary);
  $('btn-resume').addEventListener('click', resumeWithCountdown);
  $('btn-restart').addEventListener('click', startSelectedGame);
  $('btn-exit-game').addEventListener('click', exitToLibrary);

  $('btn-res-retry').addEventListener('click', startSelectedGame);
  $('btn-res-library').addEventListener('click', exitToLibrary);
  els.btnResNextDiff.addEventListener('click', () => {
    const nextIdx = DIFFICULTY_ORDER.indexOf(state.selectedDiff) + 1;
    if (nextIdx < DIFFICULTY_ORDER.length) {
      state.selectedDiff = DIFFICULTY_ORDER[nextIdx];
      startSelectedGame();
    }
  });

  // Live & Settings Audio Sliders
  const bindMusicVol = (el) => {
    el.addEventListener('input', (e) => {
      state.settings.musicVolume = Number(e.target.value) / 100;
      saveSettings(state.settings);
      applySettingsToUI();
    });
  };
  const bindSfxVol = (el) => {
    el.addEventListener('input', (e) => {
      state.settings.sfxVolume = Number(e.target.value) / 100;
      saveSettings(state.settings);
      applySettingsToUI();
    });
  };
  const bindOffset = (el) => {
    el.addEventListener('input', (e) => {
      state.settings.syncOffsetMs = Number(e.target.value);
      saveSettings(state.settings);
      applySettingsToUI();
    });
  };

  bindMusicVol(els.liveMusicVol);
  bindMusicVol(els.setMusicVol);
  bindSfxVol(els.liveSfxVol);
  bindSfxVol(els.setSfxVol);
  bindOffset(els.liveOffset);
  bindOffset(els.setOffset);
  bindOffset(els.pauseOffset);

  els.setShowKeylabels.addEventListener('change', (e) => {
    state.settings.showKeyLabels = e.target.checked;
    saveSettings(state.settings);
    applySettingsToUI();
  });

  // Settings Modal open/close & keybinds
  $('btn-open-settings').addEventListener('click', () => {
    state.listeningLane = -1;
    els.modalSettings.classList.remove('hidden');
  });
  const closeSettings = () => {
    state.listeningLane = -1;
    document.querySelectorAll('.keybind-btn').forEach((b) => b.classList.remove('listening'));
    els.modalSettings.classList.add('hidden');
  };
  $('btn-close-settings').addEventListener('click', closeSettings);
  $('btn-save-settings').addEventListener('click', closeSettings);

  document.querySelectorAll('.keybind-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const lane = Number(btn.dataset.lane);
      state.listeningLane = lane;
      document.querySelectorAll('.keybind-btn').forEach((b) => b.classList.remove('listening'));
      btn.classList.add('listening');
      els.keybindHint.textContent = `Pulsa cualquier tecla para asignarla al Carril ${lane + 1}...`;
    });
  });

  window.addEventListener('keydown', (e) => {
    if (state.listeningLane === -1) return;
    if (e.code === 'Escape') {
      state.listeningLane = -1;
      document.querySelectorAll('.keybind-btn').forEach((b) => b.classList.remove('listening'));
      els.keybindHint.textContent = 'Haz clic en un carril y pulsa cualquier tecla para cambiarlo.';
      return;
    }
    e.preventDefault();
    const lane = state.listeningLane;
    state.settings.keys[lane] = e.code;
    state.settings.keyLabels[lane] = formatKeyLabel(e.code);
    saveSettings(state.settings);
    applySettingsToUI();
    state.listeningLane = -1;
    document.querySelectorAll('.keybind-btn').forEach((b) => b.classList.remove('listening'));
    els.keybindHint.textContent = `Carril ${lane + 1} asignado a "${state.settings.keyLabels[lane]}".`;
  });

  $('btn-reset-keys').addEventListener('click', () => {
    state.settings.keys = [...DEFAULT_SETTINGS.keys];
    state.settings.keyLabels = [...DEFAULT_SETTINGS.keyLabels];
    saveSettings(state.settings);
    applySettingsToUI();
    showToast('Teclas restauradas a D, F, J, K.');
  });

  // Themes Modal open/close
  $('btn-open-themes')?.addEventListener('click', () => {
    renderThemesGrid();
    els.modalThemes.classList.remove('hidden');
  });
  const closeThemes = () => els.modalThemes?.classList.add('hidden');
  $('btn-close-themes')?.addEventListener('click', closeThemes);
  $('btn-done-themes')?.addEventListener('click', closeThemes);

  // Backup Export / Import
  $('btn-export-library')?.addEventListener('click', handleExportLibrary);
  $('btn-settings-export')?.addEventListener('click', handleExportLibrary);
  const triggerImportPicker = () => $('import-library-input')?.click();
  $('btn-import-library')?.addEventListener('click', triggerImportPicker);
  $('btn-settings-import')?.addEventListener('click', triggerImportPicker);
  $('import-library-input')?.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (file) handleImportLibraryFile(file);
    e.target.value = '';
  });

  // Close modals on backdrop click
  [els.modalAddSong, els.modalSettings, els.modalThemes].forEach((backdrop) => {
    if (!backdrop) return;
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) {
        if (backdrop === els.modalAddSong) closeAddSongModal();
        if (backdrop === els.modalSettings) closeSettings();
        if (backdrop === els.modalThemes) closeThemes();
      }
    });
  });
}

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}

})();
