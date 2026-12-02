// Real Web Audio DSP beat & onset analyzer for local audio files (MP3, WAV, OGG, M4A, FLAC)
// Extracts multi-band onset strength, BPM via autocorrelation, spectral brightness for lane contouring,
// sustained energy for long hold tiles, and generates 4 balanced difficulty beatmaps.

import { sanitizeChartPlayability, buildSlidePath } from './storage.js';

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
export async function detectBpmFromAudioArrayBuffer(arrayBuffer) {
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
export async function analyzeLocalAudioFile(file, onProgress = () => {}) {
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
export function drawWaveform(canvas, waveform) {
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
