// Persistence layer: IndexedDB for custom songs & local audio blobs, localStorage for scores & settings

const DB_NAME = 'MagicTilesStudioDB';
const DB_VERSION = 1;
const STORE_SONGS = 'custom_songs';
const STORE_BLOBS = 'audio_blobs';

const KEY_RECORDS = 'mts_records_v1';
const KEY_SETTINGS = 'mts_settings_v1';

export const DEFAULT_SETTINGS = {
  keys: ['KeyD', 'KeyF', 'KeyJ', 'KeyK'],
  keyLabels: ['D', 'F', 'J', 'K'],
  musicVolume: 0.85,
  sfxVolume: 0.6,
  syncOffsetMs: 0,
  showKeyLabels: true,
  ruleset: 'classic', // 'classic' | 'lives' | 'practice'
  theme: 'sky',
};

export const APP_THEMES = [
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

export const DIFFICULTY_CONFIG = {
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

export const DIFFICULTY_ORDER = ['easy', 'medium', 'hard', 'extreme'];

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

export async function getAllCustomSongs() {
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

export async function saveCustomSong(songMeta, audioBlob = null) {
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

export async function getAudioBlob(songId) {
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

export async function deleteCustomSong(songId) {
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

export function loadSettings() {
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

export function saveSettings(settings) {
  try {
    localStorage.setItem(KEY_SETTINGS, JSON.stringify(settings));
  } catch (err) {
    console.warn('Could not persist settings:', err);
  }
}

export function loadAllRecords() {
  try {
    const raw = localStorage.getItem(KEY_RECORDS);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function getRecord(songId, diff) {
  const all = loadAllRecords();
  return all[`${songId}::${diff}`] || null;
}

export function getBestSongStars(songId) {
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

export function saveRecord(songId, diff, result) {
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

export async function exportLibraryBackup() {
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

export async function importLibraryBackup(payload) {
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

export function formatDuration(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const s = Math.floor(seconds);
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function formatKeyLabel(code) {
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
export function buildSlidePath(startLane, kind = 'diag', dir = 1) {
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
export function sanitizeChartPlayability(rawNotes, difficulty = 'medium') {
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
