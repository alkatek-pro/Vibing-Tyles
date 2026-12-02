// Handcrafted built-in Magic Tiles 3 style songs with real MIDI melodies, backing tracks, and 4-difficulty chart builders

import { sanitizeChartPlayability, buildSlidePath } from './storage.js';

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

export function getBuiltinSongs() {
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
