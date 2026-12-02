// Magic Tiles 3 Canvas 2D Rhythm Engine
// Supports Built-in Web Audio Piano songs, Local Audio files, and YouTube IFrame synced songs
// with Start-tile launch, tap & hold tiles, chord links, empty-lane red flash, fever atmosphere,
// multi-touch/mouse & keyboard controls, and accurate star/crown progression.

import { DIFFICULTY_CONFIG, APP_THEMES, sanitizeChartPlayability } from './storage.js';
import { waitForYouTubeAPI, DirectYouTubeEmbed, generateYouTubeCharts } from './youtube-player.js';

const LANE_COUNT = 4;
const HIT_LINE_RATIO = 0.80; // Judgment line at 80% vertical height

export class GameEngine {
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
