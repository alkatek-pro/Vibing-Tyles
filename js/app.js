// Main Application Controller for Vibing Tyles

import {
  DEFAULT_SETTINGS,
  DIFFICULTY_CONFIG,
  DIFFICULTY_ORDER,
  APP_THEMES,
  getAllCustomSongs,
  saveCustomSong,
  getAudioBlob,
  deleteCustomSong,
  loadSettings,
  saveSettings,
  getRecord,
  getBestSongStars,
  saveRecord,
  formatDuration,
  formatKeyLabel,
  exportLibraryBackup,
  importLibraryBackup,
} from './storage.js';
import { PianoSynth } from './piano-synth.js';
import { getBuiltinSongs } from './builtin-songs.js';
import { analyzeLocalAudioFile, drawWaveform } from './audio-analyzer.js';
import {
  parseYouTubeId,
  getYouTubeThumb,
  fetchYouTubeMetadata,
  searchYouTubeVideos,
  autoDetectYouTubeBpm,
  waitForYouTubeAPI,
  DirectYouTubeEmbed,
  guessBpmFromTitle,
  generateYouTubeCharts,
} from './youtube-player.js';
import { GameEngine } from './game-engine.js';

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
