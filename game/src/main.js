// Twin Lanterns — a spot the difference game in eight lantern-lit scenes.
// Two near-identical pictures sit side by side; click (or keyboard-mark) every
// change hiding in the right-hand twin. Found differences ring themselves in
// both pictures, the counter in the footer always says how many remain, and
// each scene is scored on time, mistakes and hints against its par. Progress,
// stars and best scores persist between visits. Screenshots come from the
// ?shot= scenes at the bottom, which set up real game states deterministically.

import { PANEL_W, PANEL_H, paintScene, sceneDiffs } from './paint.js';
import { SCENES, TOTAL_DIFFS } from './scenes.js';
import { sound } from './audio.js';

const W = 1280;
const H = 720;
const PANEL_Y = 108;
const LEFT_X = 36;
const RIGHT_X = W - 36 - PANEL_W;
const SAVE_KEY = 'twin-lanterns-save-v1';

const canvas = document.getElementById('game');
const g = canvas.getContext('2d');

const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');
const SHOT_SEED = Number(params.get('seed') || 1);

// ---------------------------------------------------------------- save data
function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) return JSON.parse(raw);
  } catch { /* private mode: play without saving */ }
  return { stars: {}, best: {}, unlocked: 1, muted: false };
}
const save = loadSave();
if (save.muted && !sound.muted) sound.toggleMute();
function persist() {
  save.muted = sound.muted;
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch { /* ignore */ }
}

// ---------------------------------------------------------------- game state
const state = {
  screen: 'title', // title | map | play | complete | finale
  sceneIndex: 0,
  found: new Set(),
  mistakes: 0,
  hintsLeft: 3,
  hintsUsed: 0,
  combo: 0,
  bestCombo: 0,
  score: 0,
  elapsed: 0,
  paused: false,
  hintPulse: null, // { index, until }
  markers: [], // { x, y, born } sparkle bursts in panel coords
  wrongMarks: [], // { x, y, side, born }
  floaters: [], // { x, y, text, born, color }
  toast: null, // { text, until }
  crosshair: { side: 0, x: PANEL_W / 2, y: PANEL_H / 2, visible: false },
  lastResult: null,
  confetti: [],
  hover: null,
  shake: 0,
};

function scene() { return SCENES[state.sceneIndex]; }
function diffs() { return sceneDiffs(scene()); }
function remaining() { return diffs().length - state.found.size; }

function startScene(index) {
  state.sceneIndex = index;
  state.screen = 'play';
  state.found = new Set();
  state.mistakes = 0;
  state.hintsLeft = 3;
  state.hintsUsed = 0;
  state.combo = 0;
  state.bestCombo = 0;
  state.score = 0;
  state.elapsed = 0;
  state.paused = false;
  state.hintPulse = null;
  state.markers = [];
  state.wrongMarks = [];
  state.floaters = [];
  state.toast = { text: `${scene().name} — find ${diffs().length} differences`, until: now() + 2.6 };
  state.crosshair.visible = false;
  sound.pageTurn();
  sound.startMusic();
}

function starsFor(elapsed, mistakes, hintsUsed, par) {
  let stars = 3;
  if (elapsed > par * 1.6 || mistakes >= 4 || hintsUsed >= 2) stars = 2;
  if (elapsed > par * 2.6 || mistakes >= 8 || hintsUsed >= 3) stars = 1;
  return stars;
}

function finishScene() {
  const sc = scene();
  const timeBonus = Math.max(0, Math.round((sc.par * 2 - state.elapsed) * 4));
  const cleanBonus = state.mistakes === 0 ? 500 : 0;
  const noHintBonus = state.hintsUsed === 0 ? 300 : 0;
  state.score += timeBonus + cleanBonus + noHintBonus;
  const stars = starsFor(state.elapsed, state.mistakes, state.hintsUsed, sc.par);
  state.lastResult = {
    scene: sc, stars, score: state.score, elapsed: state.elapsed,
    mistakes: state.mistakes, hintsUsed: state.hintsUsed,
    timeBonus, cleanBonus, noHintBonus, bestCombo: state.bestCombo,
  };
  save.stars[sc.id] = Math.max(save.stars[sc.id] || 0, stars);
  save.best[sc.id] = Math.max(save.best[sc.id] || 0, state.score);
  save.unlocked = Math.max(save.unlocked, Math.min(SCENES.length, state.sceneIndex + 2));
  persist();
  state.screen = state.sceneIndex === SCENES.length - 1 ? 'finale' : 'complete';
  sound.fanfare(stars);
  burstConfetti();
}

function burstConfetti() {
  const cols = ['#e2574c', '#f2a541', '#f2d16b', '#7fb069', '#4d96ff', '#b565d8', '#f2b8c6'];
  state.confetti = [];
  for (let i = 0; i < 160; i++) {
    state.confetti.push({
      x: Math.random() * W, y: -30 - Math.random() * 260,
      vx: (Math.random() - 0.5) * 60, vy: 90 + Math.random() * 130,
      rot: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 7,
      w: 6 + Math.random() * 7, h: 9 + Math.random() * 9,
      color: cols[i % cols.length],
    });
  }
}

// ------------------------------------------------------------------- actions
let clockStart = performance.now();
function now() { return (performance.now() - clockStart) / 1000; }

function markAt(side, px, py) {
  if (state.screen !== 'play' || state.paused) return;
  const list = diffs();
  let bestIndex = -1;
  let bestDist = Infinity;
  list.forEach((d, i) => {
    if (state.found.has(i)) return;
    const dist = Math.hypot(px - d.x, py - d.y);
    if (dist <= Math.max(d.r, 26) && dist < bestDist) { bestDist = dist; bestIndex = i; }
  });
  if (bestIndex >= 0) {
    state.found.add(bestIndex);
    state.combo += 1;
    state.bestCombo = Math.max(state.bestCombo, state.combo);
    const gained = 200 + (state.combo - 1) * 50;
    state.score += gained;
    const d = list[bestIndex];
    state.markers.push({ x: d.x, y: d.y, born: now() });
    const fx = (side === 0 ? LEFT_X : RIGHT_X) + d.x;
    state.floaters.push({ x: fx, y: PANEL_Y + d.y - 34, text: `+${gained}`, born: now(), color: '#ffd98a' });
    state.toast = { text: `Found: ${d.label}`, until: now() + 2.2 };
    if (state.hintPulse && state.hintPulse.index === bestIndex) state.hintPulse = null;
    sound.found(state.combo);
    if (remaining() === 0) {
      setTimeout(finishScene, SHOT ? 0 : 900);
    }
  } else {
    state.mistakes += 1;
    state.combo = 0;
    state.score = Math.max(0, state.score - 50);
    state.elapsed += 5; // a wrong click costs five seconds
    state.wrongMarks.push({ x: px, y: py, side, born: now() });
    state.floaters.push({
      x: (side === 0 ? LEFT_X : RIGHT_X) + px, y: PANEL_Y + py - 26,
      text: '+5s', born: now(), color: '#ff9d8a',
    });
    state.shake = now();
    sound.wrong();
  }
}

function useHint() {
  if (state.screen !== 'play' || state.paused || state.hintsLeft <= 0) return;
  const open = diffs().map((d, i) => i).filter((i) => !state.found.has(i));
  if (open.length === 0) return;
  const index = open[Math.floor(Math.random() * open.length)];
  state.hintsLeft -= 1;
  state.hintsUsed += 1;
  state.score = Math.max(0, state.score - 100);
  state.hintPulse = { index, until: now() + 2.8 };
  state.toast = { text: 'A lantern glows near one difference…', until: now() + 2.2 };
  sound.hint();
}

// ------------------------------------------------------------------- drawing
function rr(x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}
function text(str, x, y, size, color, align = 'center', weight = 'bold', font = 'Georgia, serif') {
  g.font = `${weight} ${size}px ${font}`;
  g.textAlign = align;
  g.textBaseline = 'middle';
  g.fillStyle = color;
  g.fillText(str, x, y);
}
function fmtTime(sec) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

function backdrop(t) {
  const grad = g.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#241a3d');
  grad.addColorStop(0.55, '#2e2148');
  grad.addColorStop(1, '#1a1230');
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);
  // Drifting paper-lantern bokeh behind everything.
  for (let i = 0; i < 26; i++) {
    const seed = i * 137.5;
    const x = (seed * 7.3) % W + Math.sin(t * 0.22 + i) * 14;
    const y = ((seed * 3.1) % H + t * (4 + (i % 5))) % (H + 60) - 30;
    const r = 7 + (i % 4) * 5;
    const glow = g.createRadialGradient(x, y, 0, x, y, r * 2.2);
    const hue = ['255,180,90', '255,140,110', '255,214,140', '200,160,255'][i % 4];
    glow.addColorStop(0, `rgba(${hue},0.20)`);
    glow.addColorStop(1, `rgba(${hue},0)`);
    g.fillStyle = glow;
    g.beginPath(); g.arc(x, y, r * 2.2, 0, Math.PI * 2); g.fill();
  }
}

const buttons = [];
function button(id, x, y, w, h, label, opts = {}) {
  const hovered = state.hover === id;
  const disabled = opts.disabled;
  g.save();
  if (opts.primary) {
    const grad = g.createLinearGradient(x, y, x, y + h);
    grad.addColorStop(0, hovered ? '#ffb35c' : '#f59a3c');
    grad.addColorStop(1, hovered ? '#f07f2e' : '#e06f22');
    g.fillStyle = grad;
  } else {
    g.fillStyle = hovered && !disabled ? 'rgba(255,220,170,0.22)' : 'rgba(255,220,170,0.10)';
  }
  rr(x, y, w, h, 12);
  g.fill();
  g.strokeStyle = opts.primary ? 'rgba(255,230,190,0.8)' : 'rgba(255,214,150,0.4)';
  g.lineWidth = 1.6;
  g.stroke();
  text(label, x + w / 2, y + h / 2 + 1, opts.size || 19,
       disabled ? 'rgba(240,220,190,0.35)' : (opts.primary ? '#3a1e08' : '#f3e2bb'));
  g.restore();
  if (!disabled) buttons.push({ id, x, y, w, h });
}

function drawPanel(side, t) {
  const x0 = side === 0 ? LEFT_X : RIGHT_X;
  // Wooden frame with a brass inner lip.
  g.save();
  g.shadowColor = 'rgba(0,0,0,0.55)';
  g.shadowBlur = 22;
  g.shadowOffsetY = 8;
  g.fillStyle = '#4a3220';
  rr(x0 - 10, PANEL_Y - 10, PANEL_W + 20, PANEL_H + 20, 16);
  g.fill();
  g.restore();
  g.strokeStyle = '#c9a24d';
  g.lineWidth = 2;
  rr(x0 - 4, PANEL_Y - 4, PANEL_W + 8, PANEL_H + 8, 12);
  g.stroke();

  g.save();
  rr(x0, PANEL_Y, PANEL_W, PANEL_H, 8);
  g.clip();
  g.translate(x0, PANEL_Y);
  paintScene(g, scene(), side, t);

  // Found markers: a double ring with a soft pulse, in both pictures.
  const list = diffs();
  for (const i of state.found) {
    const d = list[i];
    const pulse = 1 + Math.sin(t * 3.2 + i) * 0.05;
    g.strokeStyle = 'rgba(255,90,70,0.95)';
    g.lineWidth = 4;
    g.beginPath(); g.arc(d.x, d.y, Math.max(d.r, 24) * pulse, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = 'rgba(255,240,210,0.9)';
    g.lineWidth = 1.8;
    g.beginPath(); g.arc(d.x, d.y, Math.max(d.r, 24) * pulse + 5, 0, Math.PI * 2); g.stroke();
  }
  // Hint pulse: expanding lantern rings around one unfound difference.
  if (state.hintPulse && now() < state.hintPulse.until) {
    const d = list[state.hintPulse.index];
    for (let k = 0; k < 3; k++) {
      const phase = ((now() * 0.9 + k / 3) % 1);
      g.strokeStyle = `rgba(255,205,90,${0.85 * (1 - phase)})`;
      g.lineWidth = 3.4;
      g.beginPath();
      g.arc(d.x, d.y, 18 + phase * 52, 0, Math.PI * 2);
      g.stroke();
    }
  }
  // Sparkle burst where a difference was just found.
  for (const m of state.markers) {
    const age = now() - m.born;
    if (age > 0.9) continue;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + age * 2;
      const dist = 12 + age * 66;
      g.fillStyle = `rgba(255,220,130,${1 - age / 0.9})`;
      g.beginPath();
      g.arc(m.x + Math.cos(a) * dist, m.y + Math.sin(a) * dist, 3.4 * (1 - age / 0.9) + 1, 0, Math.PI * 2);
      g.fill();
    }
  }
  // Wrong-click crosses, only in the picture that was clicked.
  for (const m of state.wrongMarks) {
    if (m.side !== side) continue;
    const age = now() - m.born;
    if (age > 0.8) continue;
    g.strokeStyle = `rgba(255,80,60,${1 - age / 0.8})`;
    g.lineWidth = 5;
    g.lineCap = 'round';
    const r = 13;
    g.beginPath();
    g.moveTo(m.x - r, m.y - r); g.lineTo(m.x + r, m.y + r);
    g.moveTo(m.x + r, m.y - r); g.lineTo(m.x - r, m.y + r);
    g.stroke();
  }
  // Keyboard crosshair.
  if (state.crosshair.visible && state.crosshair.side === side && !state.paused) {
    const { x, y } = state.crosshair;
    g.strokeStyle = 'rgba(255,230,170,0.95)';
    g.lineWidth = 2.6;
    g.beginPath(); g.arc(x, y, 22, 0, Math.PI * 2); g.stroke();
    g.beginPath();
    g.moveTo(x - 32, y); g.lineTo(x - 12, y);
    g.moveTo(x + 12, y); g.lineTo(x + 32, y);
    g.moveTo(x, y - 32); g.lineTo(x, y - 12);
    g.moveTo(x, y + 12); g.lineTo(x, y + 32);
    g.stroke();
    g.fillStyle = '#ffe6aa';
    g.beginPath(); g.arc(x, y, 3, 0, Math.PI * 2); g.fill();
  }
  g.restore();

  // Caption under each picture.
  text(side === 0 ? '✦  ORIGINAL  ✦' : '✦  THE TWIN  ✦',
       x0 + PANEL_W / 2, PANEL_Y + PANEL_H + 30, 16, 'rgba(243,226,187,0.75)');
}

function drawPlay(t) {
  const sc = scene();
  const shakeAge = now() - state.shake;
  g.save();
  if (shakeAge < 0.32) {
    g.translate(Math.sin(shakeAge * 70) * 5 * (1 - shakeAge / 0.32), 0);
  }

  // Header: scene name left, timer and score right.
  text(`Scene ${state.sceneIndex + 1} of ${SCENES.length}`, LEFT_X, 34, 16,
       'rgba(243,226,187,0.65)', 'left');
  text(sc.name, LEFT_X, 66, 34, '#ffe9c4', 'left');
  text(sc.place, LEFT_X + 2, 92, 16, 'rgba(243,226,187,0.6)', 'left', 'normal', 'Georgia, serif');

  const overPar = state.elapsed > sc.par;
  text(fmtTime(state.elapsed), W - LEFT_X, 52, 40, overPar ? '#ffb59d' : '#ffe9c4', 'right');
  text(`par ${fmtTime(sc.par)}`, W - LEFT_X, 84, 15, 'rgba(243,226,187,0.6)', 'right', 'normal');
  text(`${state.score.toLocaleString('en-US')} pts`, W / 2, 52, 30, '#ffd98a');
  if (state.combo >= 2) {
    text(`combo ×${state.combo}`, W / 2, 84, 17, '#ffb35c');
  } else {
    text(state.mistakes === 0 ? 'flawless so far' : `${state.mistakes} mistake${state.mistakes === 1 ? '' : 's'}`,
         W / 2, 84, 15, 'rgba(243,226,187,0.6)', 'center', 'normal');
  }

  drawPanel(0, t);
  drawPanel(1, t);

  // Centre divider lantern string between the pictures.
  g.strokeStyle = 'rgba(201,162,77,0.5)';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(W / 2, PANEL_Y - 6);
  g.lineTo(W / 2, PANEL_Y + PANEL_H + 6);
  g.stroke();
  for (let i = 0; i < 5; i++) {
    const y = PANEL_Y + 46 + i * 92 + Math.sin(t * 1.8 + i * 1.3) * 3;
    const glow = g.createRadialGradient(W / 2, y, 0, W / 2, y, 26);
    glow.addColorStop(0, 'rgba(255,196,96,0.65)');
    glow.addColorStop(1, 'rgba(255,196,96,0)');
    g.fillStyle = glow;
    g.beginPath(); g.arc(W / 2, y, 26, 0, Math.PI * 2); g.fill();
    g.fillStyle = ['#e2574c', '#f2a541', '#e8b13c', '#b565d8', '#e2574c'][i];
    g.beginPath(); g.ellipse(W / 2, y, 11, 9.5, 0, 0, Math.PI * 2); g.fill();
  }

  // Footer: the remaining counter with pips, then the controls.
  const total = diffs().length;
  const left = remaining();
  text(left === 0 ? 'All differences found!' :
       `${left} difference${left === 1 ? '' : 's'} still hiding`,
       W / 2, PANEL_Y + PANEL_H + 66, 26, left <= 2 && left > 0 ? '#ffb35c' : '#ffe9c4');
  const pipGap = 34;
  const pipX = W / 2 - ((total - 1) * pipGap) / 2;
  for (let i = 0; i < total; i++) {
    const x = pipX + i * pipGap;
    const y = PANEL_Y + PANEL_H + 100;
    if (i < state.found.size) {
      g.fillStyle = '#ffb35c';
      g.beginPath(); g.arc(x, y, 10, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#3a1e08';
      g.lineWidth = 2.6;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(x - 4.5, y); g.lineTo(x - 1, y + 4); g.lineTo(x + 5, y - 4.5);
      g.stroke();
    } else {
      g.strokeStyle = 'rgba(255,214,150,0.55)';
      g.lineWidth = 2;
      g.beginPath(); g.arc(x, y, 10, 0, Math.PI * 2); g.stroke();
      text('?', x, y + 1, 14, 'rgba(243,226,187,0.7)');
    }
  }

  button('hint', LEFT_X, H - 64, 196, 46,
         `🏮 Hint (${state.hintsLeft} left)`, { disabled: state.hintsLeft <= 0 });
  button('pause', LEFT_X + 212, H - 64, 130, 46, state.paused ? '▶ Resume' : '⏸ Pause');
  button('map', W - LEFT_X - 342, H - 64, 150, 46, '🗺 Scene map');
  button('sound', W - LEFT_X - 176, H - 64, 176, 46, sound.muted ? '🔇 Sound off' : '🔊 Sound on');

  if (state.toast && now() < state.toast.until) {
    const a = Math.min(1, (state.toast.until - now()) / 0.4);
    g.save();
    g.globalAlpha = a;
    const w = Math.max(320, state.toast.text.length * 11.5);
    g.fillStyle = 'rgba(26,16,40,0.88)';
    rr(W / 2 - w / 2, PANEL_Y + 14, w, 40, 20);
    g.fill();
    g.strokeStyle = 'rgba(255,214,150,0.5)';
    g.lineWidth = 1.4;
    g.stroke();
    text(state.toast.text, W / 2, PANEL_Y + 35, 19, '#ffe9c4');
    g.restore();
  }

  for (const f of state.floaters) {
    const age = now() - f.born;
    if (age > 1.15) continue;
    g.save();
    g.globalAlpha = 1 - age / 1.15;
    text(f.text, f.x, f.y - age * 44, 26, f.color);
    g.restore();
  }
  g.restore();

  if (state.paused) {
    g.fillStyle = 'rgba(18,11,32,0.78)';
    g.fillRect(0, 0, W, H);
    text('Paused', W / 2, H / 2 - 90, 54, '#ffe9c4');
    text('The lanterns wait. So do the differences.', W / 2, H / 2 - 40, 20,
         'rgba(243,226,187,0.75)', 'center', 'normal');
    button('resume', W / 2 - 130, H / 2 - 6, 260, 56, '▶  Keep looking', { primary: true, size: 22 });
    button('restart', W / 2 - 130, H / 2 + 66, 260, 50, '↻  Restart scene');
    button('quit-map', W / 2 - 130, H / 2 + 130, 260, 50, '🗺  Scene map');
  }
}

function drawTitle(t) {
  // A living preview: the festival scene split down the middle, original left,
  // twin right, with three differences already ringed as a promise.
  const preview = SCENES[SCENES.length - 1];
  const scale = 0.72;
  const pw = PANEL_W * scale;
  const ph = PANEL_H * scale;
  const px = W / 2 - pw / 2;
  const py = 196;
  g.save();
  g.shadowColor = 'rgba(0,0,0,0.6)';
  g.shadowBlur = 30;
  g.shadowOffsetY = 10;
  g.fillStyle = '#4a3220';
  rr(px - 12, py - 12, pw + 24, ph + 24, 18);
  g.fill();
  g.restore();
  g.save();
  rr(px, py, pw, ph, 10);
  g.clip();
  g.save();
  g.beginPath(); g.rect(px, py, pw / 2, ph); g.clip();
  g.translate(px, py);
  g.scale(scale, scale);
  paintScene(g, preview, 0, t);
  g.restore();
  g.save();
  g.beginPath(); g.rect(px + pw / 2, py, pw / 2, ph); g.clip();
  g.translate(px, py);
  g.scale(scale, scale);
  paintScene(g, preview, 1, t);
  const list = sceneDiffs(preview);
  g.strokeStyle = 'rgba(255,90,70,0.95)';
  g.lineWidth = 4;
  for (const i of [1, 4, 7]) {
    const d = list[i];
    g.beginPath(); g.arc(d.x, d.y, Math.max(d.r, 24), 0, Math.PI * 2); g.stroke();
  }
  g.restore();
  g.strokeStyle = 'rgba(255,230,170,0.85)';
  g.lineWidth = 2.4;
  g.beginPath(); g.moveTo(W / 2, py); g.lineTo(W / 2, py + ph); g.stroke();
  g.restore();

  text('🏮', W / 2 - 318, 92, 44, '#ffb35c');
  text('🏮', W / 2 + 318, 92, 44, '#ffb35c');
  text('TWIN LANTERNS', W / 2, 88, 72, '#ffe9c4');
  text('a spot the difference game', W / 2, 140, 26, '#ffb35c', 'center', 'normal');
  text(`Eight lantern-lit scenes · ${TOTAL_DIFFS} differences hiding in the twins`,
       W / 2, 178, 19, 'rgba(243,226,187,0.8)', 'center', 'normal');

  const totalStars = Object.values(save.stars).reduce((a, b) => a + b, 0);
  const started = save.unlocked > 1 || totalStars > 0;
  button('play', W / 2 - 340, py + ph + 30, 320, 58,
         started ? '▶  Continue the hunt' : '▶  Start the hunt', { primary: true, size: 23 });
  button('map', W / 2 + 20, py + ph + 30, 320, 58, '🗺  Scene map', { size: 23 });
  if (totalStars > 0) {
    text(`★ ${totalStars} of ${SCENES.length * 3} stars earned`, W / 2, py + ph + 108, 18, '#ffd98a');
  }
  text('Click a difference in either picture · arrow keys + Enter work too · H for a hint',
       W / 2, H - 26, 16, 'rgba(243,226,187,0.55)', 'center', 'normal');
}

function drawMap(t) {
  text('Scene Map', W / 2, 62, 48, '#ffe9c4');
  const totalStars = Object.values(save.stars).reduce((a, b) => a + b, 0);
  text(`★ ${totalStars} of ${SCENES.length * 3} stars · ${TOTAL_DIFFS} differences in all`,
       W / 2, 104, 19, '#ffd98a', 'center', 'normal');

  const cardW = 284, cardH = 218, gapX = 22, gapY = 24;
  const x0 = (W - (cardW * 4 + gapX * 3)) / 2;
  const y0 = 140;
  SCENES.forEach((sc, i) => {
    const cx = x0 + (i % 4) * (cardW + gapX);
    const cy = y0 + Math.floor(i / 4) * (cardH + gapY);
    const unlocked = i < save.unlocked;
    const hovered = state.hover === `scene-${i}`;
    g.save();
    g.shadowColor = 'rgba(0,0,0,0.5)';
    g.shadowBlur = hovered && unlocked ? 26 : 14;
    g.shadowOffsetY = 6;
    g.fillStyle = '#3a2a1c';
    rr(cx, cy, cardW, cardH, 14);
    g.fill();
    g.restore();
    g.save();
    rr(cx + 6, cy + 6, cardW - 12, 148, 10);
    g.clip();
    g.translate(cx + 6, cy + 6);
    g.scale((cardW - 12) / PANEL_W, 148 / PANEL_H);
    paintScene(g, sc, 1, t);
    if (!unlocked) {
      g.fillStyle = 'rgba(20,14,36,0.72)';
      g.fillRect(0, 0, PANEL_W, PANEL_H);
    }
    g.restore();
    if (!unlocked) text('🔒', cx + cardW / 2, cy + 80, 40, '#f3e2bb');
    text(`${i + 1}. ${sc.name}`, cx + 14, cy + 176, 20, unlocked ? '#ffe9c4' : 'rgba(243,226,187,0.45)', 'left');
    const n = sc.elements.filter((el) => el.alt).length;
    text(unlocked ? `${n} differences · par ${fmtTime(sc.par)}` : 'finish the scene before to unlock',
         cx + 14, cy + 200, 15, 'rgba(243,226,187,0.65)', 'left', 'normal');
    const stars = save.stars[sc.id] || 0;
    for (let sIdx = 0; sIdx < 3; sIdx++) {
      text('★', cx + cardW - 76 + sIdx * 30, cy + 182, 26,
           sIdx < stars ? '#ffb35c' : 'rgba(243,226,187,0.25)');
    }
    if (unlocked) buttons.push({ id: `scene-${i}`, x: cx, y: cy, w: cardW, h: cardH });
  });

  button('title', W / 2 - 130, H - 66, 260, 48, '🏮  Title screen');
}

function drawComplete(t, finale) {
  const r = state.lastResult;
  // Confetti rain.
  for (const c of state.confetti) {
    g.save();
    g.translate(c.x, c.y);
    g.rotate(c.rot);
    g.fillStyle = c.color;
    g.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
    g.restore();
  }
  const panelW = 640, panelH = finale ? 560 : 520;
  const px = W / 2 - panelW / 2, py = H / 2 - panelH / 2;
  g.save();
  g.shadowColor = 'rgba(0,0,0,0.6)';
  g.shadowBlur = 34;
  g.shadowOffsetY = 12;
  g.fillStyle = 'rgba(36,26,58,0.96)';
  rr(px, py, panelW, panelH, 22);
  g.fill();
  g.restore();
  g.strokeStyle = 'rgba(255,214,150,0.45)';
  g.lineWidth = 2;
  rr(px, py, panelW, panelH, 22);
  g.stroke();

  text(finale ? '🏮 Festival Complete! 🏮' : 'Scene Complete!', W / 2, py + 58, 42, '#ffe9c4');
  text(finale
    ? 'Every lantern in town is lit, and every twin gave up its secrets.'
    : `${r.scene.name} — every difference found.`,
    W / 2, py + 100, 19, 'rgba(243,226,187,0.8)', 'center', 'normal');

  for (let i = 0; i < 3; i++) {
    const pop = 1 + Math.max(0, Math.sin(t * 2.4 + i * 0.9)) * 0.08;
    g.save();
    g.translate(W / 2 - 84 + i * 84, py + 158);
    g.scale(pop, pop);
    text('★', 0, 0, 72, i < r.stars ? '#ffb35c' : 'rgba(243,226,187,0.22)');
    g.restore();
  }

  const rows = [
    ['Time', `${fmtTime(r.elapsed)}  (par ${fmtTime(r.scene.par)})`],
    ['Mistakes', r.mistakes === 0 ? 'none — flawless!' : String(r.mistakes)],
    ['Hints used', String(r.hintsUsed)],
    ['Best combo', `×${Math.max(1, r.bestCombo)}`],
    ['Time bonus', `+${r.timeBonus}`],
  ];
  if (r.cleanBonus) rows.push(['Flawless bonus', `+${r.cleanBonus}`]);
  if (r.noHintBonus) rows.push(['No-hint bonus', `+${r.noHintBonus}`]);
  rows.push(['Scene score', r.score.toLocaleString('en-US')]);
  let ry = py + 222;
  for (const [label, value] of rows) {
    const last = label === 'Scene score';
    text(label, px + 90, ry, last ? 24 : 20, last ? '#ffd98a' : 'rgba(243,226,187,0.75)', 'left', last ? 'bold' : 'normal');
    text(value, px + panelW - 90, ry, last ? 28 : 20, last ? '#ffd98a' : '#ffe9c4', 'right');
    ry += last ? 44 : 34;
  }

  if (finale) {
    const totalStars = Object.values(save.stars).reduce((a, b) => a + b, 0);
    const totalBest = SCENES.reduce((sum, sc) => sum + (save.best[sc.id] || 0), 0);
    text(`★ ${totalStars} of ${SCENES.length * 3} stars · best-score total ${totalBest.toLocaleString('en-US')}`,
         W / 2, ry + 8, 20, '#ffd98a');
    ry += 40;
  }

  const by = py + panelH - 78;
  if (!finale && state.sceneIndex < SCENES.length - 1) {
    button('next', W / 2 - 296, by, 292, 56, `▶  Next: ${SCENES[state.sceneIndex + 1].name}`,
           { primary: true, size: 19 });
    button('replay', W / 2 + 12, by, 138, 56, '↻ Replay', { size: 19 });
    button('map', W / 2 + 162, by, 134, 56, '🗺 Map', { size: 19 });
  } else {
    button('map', W / 2 - 296, by, 292, 56, '🗺  Scene map', { primary: true, size: 21 });
    button('replay', W / 2 + 12, by, 284, 56, '↻  Play the finale again', { size: 19 });
  }
}

// --------------------------------------------------------------------- input
function toStage(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * (W / rect.width),
    y: (event.clientY - rect.top) * (H / rect.height),
  };
}

canvas.addEventListener('pointermove', (event) => {
  const p = toStage(event);
  const hit = buttons.find((b) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h);
  state.hover = hit ? hit.id : null;
  canvas.style.cursor = hit ? 'pointer' : 'crosshair';
});

canvas.addEventListener('pointerdown', (event) => {
  sound.unlock();
  canvas.focus();
  const p = toStage(event);
  const hit = buttons.find((b) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h);
  if (hit) { activate(hit.id); return; }
  if (state.screen !== 'play' || state.paused) return;
  if (p.y >= PANEL_Y && p.y <= PANEL_Y + PANEL_H) {
    if (p.x >= LEFT_X && p.x <= LEFT_X + PANEL_W) markAt(0, p.x - LEFT_X, p.y - PANEL_Y);
    else if (p.x >= RIGHT_X && p.x <= RIGHT_X + PANEL_W) markAt(1, p.x - RIGHT_X, p.y - PANEL_Y);
  }
});

function activate(id) {
  sound.unlock();
  if (id === 'play') {
    const next = Math.min(save.unlocked, SCENES.length) - 1;
    const firstUnfinished = SCENES.findIndex((sc) => !save.stars[sc.id]);
    startScene(firstUnfinished >= 0 ? Math.min(firstUnfinished, next) : next);
  } else if (id === 'map' || id === 'quit-map') {
    state.screen = 'map'; state.paused = false; sound.click();
  } else if (id === 'title') {
    state.screen = 'title'; sound.click();
  } else if (id.startsWith('scene-')) {
    startScene(Number(id.slice(6)));
  } else if (id === 'hint') {
    useHint();
  } else if (id === 'pause') {
    state.paused = !state.paused; sound.click();
  } else if (id === 'resume') {
    state.paused = false; sound.click();
  } else if (id === 'restart' || id === 'replay') {
    startScene(state.sceneIndex);
  } else if (id === 'next') {
    startScene(state.sceneIndex + 1);
  } else if (id === 'sound') {
    sound.toggleMute(); persist(); sound.click();
  }
}

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (state.screen === 'play') {
    const step = event.shiftKey ? 26 : 13;
    const ch = state.crosshair;
    if (key.startsWith('arrow')) {
      ch.visible = true;
      if (key === 'arrowleft') ch.x -= step;
      if (key === 'arrowright') ch.x += step;
      if (key === 'arrowup') ch.y -= step;
      if (key === 'arrowdown') ch.y += step;
      ch.x = Math.max(8, Math.min(PANEL_W - 8, ch.x));
      ch.y = Math.max(8, Math.min(PANEL_H - 8, ch.y));
      event.preventDefault();
    } else if (key === 'tab') {
      ch.side = 1 - ch.side;
      ch.visible = true;
      event.preventDefault();
    } else if (key === 'enter' || key === ' ') {
      sound.unlock();
      if (ch.visible) markAt(ch.side, ch.x, ch.y);
      event.preventDefault();
    } else if (key === 'h') {
      sound.unlock(); useHint();
    } else if (key === 'p' || key === 'escape') {
      state.paused = !state.paused;
    } else if (key === 'm') {
      sound.toggleMute(); persist();
    }
  } else if (key === 'enter' || key === ' ') {
    sound.unlock();
    if (state.screen === 'title') activate('play');
    else if (state.screen === 'complete') activate('next');
    else if (state.screen === 'finale') activate('map');
    event.preventDefault();
  } else if (key === 'm') {
    sound.toggleMute(); persist();
  }
});

// ------------------------------------------------------------- screenshot mode
// ?shot=play|title|map|win sets up a real, deterministic game state (fixed
// clock, some differences already found through the real markAt path) so the
// entry screenshots are honest renders of the game itself.
function setupShot() {
  clockStart = performance.now() - 42000; // a fixed, lively moment for animation
  if (SHOT === 'title') {
    state.screen = 'title';
    save.unlocked = 5;
    save.stars = { 'harbor-dawn': 3, 'tea-house': 3, 'night-market': 2, 'mountain-shrine': 3 };
  } else if (SHOT === 'map') {
    state.screen = 'map';
    save.unlocked = 6;
    save.stars = { 'harbor-dawn': 3, 'tea-house': 3, 'night-market': 2, 'mountain-shrine': 3, 'garden-pond': 2 };
  } else if (SHOT === 'win') {
    startScene(2);
    state.elapsed = 84;
    for (const d of diffs()) markAt(1, d.x, d.y);
    state.elapsed = 84;
    state.mistakes = 1;
    finishScene();
  } else { // play: the festival finale, three found, seven still hiding
    startScene(SCENES.length - 1);
    state.elapsed = 96;
    const list = diffs();
    for (const i of [1, 4, 6]) markAt(1, list[i].x, list[i].y);
    state.elapsed = 96;
    state.mistakes = 1;
    state.toast = { text: 'Found: the parasol turns teal', until: now() + 30 };
    state.hintPulse = { index: 8, until: now() + 30 };
  }
}

// ---------------------------------------------------------------------- loop
let lastFrame = performance.now();
function frame() {
  const t = now();
  const dt = Math.min(0.05, (performance.now() - lastFrame) / 1000);
  lastFrame = performance.now();
  if (state.screen === 'play' && !state.paused && !SHOT) state.elapsed += dt;
  if (state.screen === 'complete' || state.screen === 'finale') {
    for (const c of state.confetti) {
      c.x += c.vx * dt + Math.sin(t * 2 + c.rot) * 22 * dt;
      c.y += c.vy * dt;
      c.rot += c.vr * dt;
      if (c.y > H + 30) { c.y = -30; c.x = Math.random() * W; }
    }
  }
  buttons.length = 0;
  backdrop(t);
  if (state.screen === 'title') drawTitle(t);
  else if (state.screen === 'map') drawMap(t);
  else if (state.screen === 'play') drawPlay(t);
  else drawComplete(t, state.screen === 'finale');
  requestAnimationFrame(frame);
}

if (SHOT) setupShot();
canvas.focus();
requestAnimationFrame(frame);
