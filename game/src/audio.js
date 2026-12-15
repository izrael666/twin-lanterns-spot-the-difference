// Twin Lanterns sound: every note is synthesized with WebAudio, no audio files.
// A soft pentatonic pluck for finds (rising with the combo), a low wooden knock
// for a wrong click, a paper shimmer for hints, and a slow lantern-festival
// arpeggio loop under the title and play screens. Browsers only allow audio
// after a gesture, so the context is created lazily on the first input.

let ctx = null;
let master = null;
let musicTimer = null;
let muted = false;

const SCALE = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];

function ensure() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.5;
  const echo = ctx.createDelay(0.6);
  echo.delayTime.value = 0.28;
  const echoGain = ctx.createGain();
  echoGain.gain.value = 0.18;
  master.connect(ctx.destination);
  master.connect(echo);
  echo.connect(echoGain);
  echoGain.connect(ctx.destination);
  return ctx;
}

function pluck(freq, when, dur, vol, type = 'triangle') {
  const t = ctx.currentTime + when;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(vol, t + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain);
  gain.connect(master);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

function noiseBurst(when, dur, vol, filterFreq) {
  const t = ctx.currentTime + when;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = filterFreq;
  const gain = ctx.createGain();
  gain.gain.value = vol;
  src.connect(filter);
  filter.connect(gain);
  gain.connect(master);
  src.start(t);
}

export const sound = {
  unlock() { ensure(); },
  toggleMute() {
    muted = !muted;
    if (master) master.gain.value = muted ? 0 : 0.5;
    return muted;
  },
  get muted() { return muted; },

  found(combo) {
    if (!ensure()) return;
    const base = SCALE[Math.min(combo, SCALE.length - 1)];
    pluck(base, 0, 0.55, 0.32);
    pluck(base * 2, 0.05, 0.4, 0.14, 'sine');
    noiseBurst(0, 0.08, 0.05, 5200);
  },
  wrong() {
    if (!ensure()) return;
    pluck(146.83, 0, 0.22, 0.3, 'sine');
    noiseBurst(0, 0.09, 0.16, 420);
  },
  hint() {
    if (!ensure()) return;
    pluck(1567.98, 0, 0.7, 0.16, 'sine');
    pluck(2093.0, 0.12, 0.7, 0.12, 'sine');
    noiseBurst(0.02, 0.3, 0.04, 6800);
  },
  click() {
    if (!ensure()) return;
    pluck(783.99, 0, 0.14, 0.14);
  },
  pageTurn() {
    if (!ensure()) return;
    noiseBurst(0, 0.22, 0.1, 2400);
    pluck(659.25, 0.08, 0.3, 0.1);
  },
  fanfare(stars) {
    if (!ensure()) return;
    const notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5, 1318.51];
    notes.forEach((f, i) => pluck(f, i * 0.13, 0.8, 0.26));
    for (let i = 0; i < stars; i++) pluck(SCALE[4 + i] * 2, 0.95 + i * 0.22, 0.9, 0.18, 'sine');
    noiseBurst(0.9, 0.5, 0.05, 7200);
  },
  tick() {
    if (!ensure()) return;
    pluck(1174.66, 0, 0.07, 0.08, 'square');
  },

  startMusic() {
    if (!ensure() || musicTimer) return;
    // A slow eight-bar lantern procession: sparse plucks over a low drone fifth.
    const melody = [0, -1, 2, -1, 4, -1, 3, 2, 0, -1, 2, -1, 5, 4, 3, -1,
                    2, -1, 1, -1, 2, -1, 0, -1, -1, -1, 1, 2, 3, -1, -1, -1];
    let step = 0;
    const playStep = () => {
      if (!ctx) return;
      const idx = melody[step % melody.length];
      if (idx >= 0) pluck(SCALE[idx] / 2, 0, 1.6, 0.11);
      if (step % 16 === 0) {
        pluck(130.81, 0, 4.2, 0.1, 'sine');
        pluck(196.0, 0, 4.2, 0.07, 'sine');
      }
      step++;
    };
    playStep();
    musicTimer = setInterval(playStep, 620);
  },
  stopMusic() {
    if (musicTimer) clearInterval(musicTimer);
    musicTimer = null;
  },
};
