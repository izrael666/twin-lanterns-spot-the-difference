// Twin Lanterns picture painting. A scene is a list of placed elements; each
// element is painted by one small vector painter below. The left picture paints
// every element as written, the right picture paints the same list with each
// difference element's `alt` merged in (a different colour, a flipped pose, an
// extra stripe, or `hide: true`). Because both pictures come from one list they
// are near-identical by construction, and a difference always sits exactly
// where its element is. All art is drawn with canvas paths: no image files.

export const PANEL_W = 560;
export const PANEL_H = 440;

function rr(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}
function circ(g, x, y, r) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); }
function ell(g, x, y, rx, ry) { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); }
function tri(g, x1, y1, x2, y2, x3, y3) {
  g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.lineTo(x3, y3); g.closePath();
}
function line(g, x1, y1, x2, y2) { g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); }

// Deterministic jitter from an element's own coordinates, so both pictures and
// every screenshot render the identical scene (no Math.random in painting).
function seedOf(el) {
  let h = (el.x * 73856093) ^ (el.y * 19349663) ^ (el.kind.length * 83492791);
  return () => { h = (h * 1103515245 + 12345) & 0x7fffffff; return h / 0x7fffffff; };
}

const PAINTERS = {
  sun(g, el, t) {
    const r = 26 * el.s;
    const glow = g.createRadialGradient(el.x, el.y, r * 0.4, el.x, el.y, r * 2.6);
    glow.addColorStop(0, 'rgba(255,214,120,0.55)');
    glow.addColorStop(1, 'rgba(255,214,120,0)');
    g.fillStyle = glow; circ(g, el.x, el.y, r * 2.6); g.fill();
    g.strokeStyle = el.c; g.lineWidth = 4 * el.s; g.lineCap = 'round';
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.sin(t * 0.4) * 0.05;
      line(g, el.x + Math.cos(a) * r * 1.25, el.y + Math.sin(a) * r * 1.25,
              el.x + Math.cos(a) * r * 1.6, el.y + Math.sin(a) * r * 1.6);
    }
    g.fillStyle = el.c; circ(g, el.x, el.y, r); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.35)'; circ(g, el.x - r * 0.3, el.y - r * 0.3, r * 0.45); g.fill();
  },
  moon(g, el) {
    const r = 24 * el.s;
    const glow = g.createRadialGradient(el.x, el.y, r * 0.4, el.x, el.y, r * 2.4);
    glow.addColorStop(0, 'rgba(240,238,200,0.4)');
    glow.addColorStop(1, 'rgba(240,238,200,0)');
    g.fillStyle = glow; circ(g, el.x, el.y, r * 2.4); g.fill();
    g.fillStyle = el.c; circ(g, el.x, el.y, r); g.fill();
    g.fillStyle = el.sky || '#2b2a55';
    circ(g, el.x + r * (el.flip ? -0.45 : 0.45), el.y - r * 0.18, r * 0.85); g.fill();
  },
  cloud(g, el) {
    g.fillStyle = el.c;
    const s = el.s;
    ell(g, el.x, el.y, 34 * s, 15 * s); g.fill();
    ell(g, el.x - 22 * s, el.y + 4 * s, 22 * s, 11 * s); g.fill();
    ell(g, el.x + 24 * s, el.y + 4 * s, 24 * s, 12 * s); g.fill();
    ell(g, el.x + 2 * s, el.y - 9 * s, 22 * s, 13 * s); g.fill();
  },
  bird(g, el, t) {
    const s = el.s, flap = Math.sin(t * 6 + el.x) * 4 * s;
    g.strokeStyle = el.c; g.lineWidth = 3 * s; g.lineCap = 'round';
    g.beginPath();
    g.moveTo(el.x - 14 * s, el.y + flap);
    g.quadraticCurveTo(el.x - 5 * s, el.y - 7 * s, el.x, el.y);
    g.quadraticCurveTo(el.x + 5 * s, el.y - 7 * s, el.x + 14 * s, el.y + flap);
    g.stroke();
    if (el.belly) { g.fillStyle = el.belly; ell(g, el.x, el.y + 3 * s, 5 * s, 3.4 * s); g.fill(); }
  },
  star(g, el, t) {
    const r = 7 * el.s * (1 + Math.sin(t * 2.4 + el.x * 0.7) * 0.18);
    g.fillStyle = el.c;
    g.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
      const rad = i % 2 === 0 ? r : r * 0.38;
      const px = el.x + Math.cos(a) * rad, py = el.y + Math.sin(a) * rad;
      if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
    }
    g.closePath(); g.fill();
  },
  mountain(g, el) {
    const w = 190 * el.s, h = 150 * el.s;
    g.fillStyle = el.c;
    tri(g, el.x - w / 2, el.y, el.x, el.y - h, el.x + w / 2, el.y); g.fill();
    g.fillStyle = 'rgba(0,0,0,0.16)';
    tri(g, el.x, el.y - h, el.x + w / 2, el.y, el.x + w * 0.08, el.y); g.fill();
    if (el.snow !== false) {
      g.fillStyle = '#f6f2e8';
      const sw = w * 0.16, sh = h * 0.2;
      g.beginPath();
      g.moveTo(el.x - sw, el.y - h + sh);
      g.lineTo(el.x - sw * 0.4, el.y - h + sh * 0.75);
      g.lineTo(el.x, el.y - h + sh * 1.05);
      g.lineTo(el.x + sw * 0.45, el.y - h + sh * 0.7);
      g.lineTo(el.x + sw, el.y - h + sh);
      g.lineTo(el.x, el.y - h);
      g.closePath(); g.fill();
    }
  },
  hill(g, el) {
    g.fillStyle = el.c;
    ell(g, el.x, el.y + 60 * el.s, 170 * el.s, 78 * el.s); g.fill();
  },
  pine(g, el) {
    const s = el.s;
    g.fillStyle = '#5d4030';
    g.fillRect(el.x - 3.5 * s, el.y - 26 * s, 7 * s, 26 * s);
    g.fillStyle = el.c;
    for (let i = 0; i < 3; i++) {
      const w = (44 - i * 10) * s, top = el.y - (86 - i * 24) * s;
      tri(g, el.x - w / 2, top + 34 * s, el.x, top, el.x + w / 2, top + 34 * s); g.fill();
    }
    if (el.ornament) {
      g.fillStyle = el.ornament;
      circ(g, el.x - 10 * s, el.y - 40 * s, 4 * s); g.fill();
      circ(g, el.x + 11 * s, el.y - 58 * s, 4 * s); g.fill();
      circ(g, el.x, el.y - 82 * s, 4.5 * s); g.fill();
    }
  },
  blossomTree(g, el) {
    const s = el.s, rnd = seedOf(el);
    g.strokeStyle = '#4e3428'; g.lineWidth = 7 * s; g.lineCap = 'round';
    g.beginPath();
    g.moveTo(el.x, el.y);
    g.quadraticCurveTo(el.x + (el.flip ? -8 : 8) * s, el.y - 34 * s, el.x + (el.flip ? -16 : 16) * s, el.y - 58 * s);
    g.stroke();
    g.lineWidth = 4 * s;
    line(g, el.x + 4 * s, el.y - 36 * s, el.x - 26 * s, el.y - 56 * s);
    line(g, el.x + 10 * s, el.y - 48 * s, el.x + 34 * s, el.y - 66 * s);
    g.fillStyle = el.c;
    const blobs = [[-26, -64, 24], [4, -82, 30], [34, -72, 24], [-4, -58, 26], [18, -52, 20]];
    for (const [dx, dy, r] of blobs) { circ(g, el.x + dx * s, el.y + dy * s, r * s); g.fill(); }
    g.fillStyle = 'rgba(255,255,255,0.5)';
    for (let i = 0; i < 14; i++) {
      circ(g, el.x + (rnd() * 76 - 38) * s, el.y - (48 + rnd() * 52) * s, 2.4 * s); g.fill();
    }
  },
  house(g, el) {
    const s = el.s, w = 92 * s, h = 64 * s;
    g.fillStyle = el.wall || '#f2e3c6';
    g.fillRect(el.x - w / 2, el.y - h, w, h);
    g.fillStyle = el.c;
    g.beginPath();
    g.moveTo(el.x - w / 2 - 12 * s, el.y - h);
    g.lineTo(el.x, el.y - h - 38 * s);
    g.lineTo(el.x + w / 2 + 12 * s, el.y - h);
    g.lineTo(el.x + w / 2 + 2 * s, el.y - h + 6 * s);
    g.lineTo(el.x - w / 2 - 2 * s, el.y - h + 6 * s);
    g.closePath(); g.fill();
    g.fillStyle = '#6d4a33';
    rr(g, el.x - 11 * s, el.y - 36 * s, 22 * s, 36 * s, 9 * s); g.fill();
    g.fillStyle = '#ffd98a'; circ(g, el.x + 6 * s, el.y - 18 * s, 2.2 * s); g.fill();
    for (const dx of [-30, 30]) {
      g.fillStyle = el.lit === false ? '#3d4a63' : '#ffca6a';
      rr(g, el.x + dx * s - 10 * s, el.y - 48 * s, 20 * s, 20 * s, 3 * s); g.fill();
      g.strokeStyle = '#6d4a33'; g.lineWidth = 2.4 * s;
      line(g, el.x + dx * s, el.y - 48 * s, el.x + dx * s, el.y - 28 * s);
      line(g, el.x + dx * s - 10 * s, el.y - 38 * s, el.x + dx * s + 10 * s, el.y - 38 * s);
    }
    if (el.chimney) {
      g.fillStyle = '#9a6a52';
      g.fillRect(el.x + 24 * s, el.y - h - 34 * s, 13 * s, 26 * s);
      g.fillStyle = 'rgba(255,255,255,0.75)';
      circ(g, el.x + 30 * s, el.y - h - 42 * s, 6 * s); g.fill();
      circ(g, el.x + 36 * s, el.y - h - 54 * s, 8 * s); g.fill();
    }
  },
  pagoda(g, el) {
    const s = el.s;
    let y = el.y, w = 74 * s;
    for (let tier = 0; tier < 3; tier++) {
      g.fillStyle = el.wall || '#e8d9bd';
      g.fillRect(el.x - w * 0.32, y - 30 * s, w * 0.64, 30 * s);
      g.fillStyle = tier === 1 && el.mid ? el.mid : el.c;
      g.beginPath();
      g.moveTo(el.x - w / 2, y - 30 * s);
      g.quadraticCurveTo(el.x, y - 52 * s, el.x + w / 2, y - 30 * s);
      g.quadraticCurveTo(el.x, y - 38 * s, el.x - w / 2, y - 30 * s);
      g.fill();
      g.fillStyle = '#ffca6a';
      rr(g, el.x - 6 * s, y - 24 * s, 12 * s, 16 * s, 5 * s); g.fill();
      y -= 44 * s; w *= 0.78;
    }
    g.strokeStyle = '#c9a24d'; g.lineWidth = 3 * s;
    line(g, el.x, y + 8 * s, el.x, y - 16 * s);
    g.fillStyle = '#c9a24d'; circ(g, el.x, y - 19 * s, 4 * s); g.fill();
  },
  lantern(g, el, t) {
    const s = el.s, sway = Math.sin(t * 1.6 + el.x * 0.05) * 2.4 * s;
    g.strokeStyle = 'rgba(40,26,18,0.8)'; g.lineWidth = 2 * s;
    line(g, el.x, el.y - 30 * s, el.x + sway, el.y - 12 * s);
    const glow = g.createRadialGradient(el.x + sway, el.y, 2, el.x + sway, el.y, 34 * s);
    glow.addColorStop(0, 'rgba(255,196,96,0.5)');
    glow.addColorStop(1, 'rgba(255,196,96,0)');
    g.fillStyle = glow; circ(g, el.x + sway, el.y, 34 * s); g.fill();
    g.fillStyle = el.c;
    ell(g, el.x + sway, el.y, 15 * s, 13 * s); g.fill();
    g.strokeStyle = 'rgba(120,40,20,0.45)'; g.lineWidth = 1.6 * s;
    for (const k of [-0.55, 0, 0.55]) {
      g.beginPath();
      g.ellipse(el.x + sway, el.y, Math.abs(15 * k) * s + 2 * s, 13 * s, 0, 0, Math.PI * 2);
      g.stroke();
    }
    g.fillStyle = '#8a5a2b';
    g.fillRect(el.x + sway - 7 * s, el.y - 16 * s, 14 * s, 4 * s);
    g.fillRect(el.x + sway - 7 * s, el.y + 12 * s, 14 * s, 4 * s);
    g.strokeStyle = el.tassel || '#c9403d'; g.lineWidth = 2.4 * s;
    line(g, el.x + sway, el.y + 16 * s, el.x + sway, el.y + 26 * s);
  },
  lampPost(g, el, t) {
    const s = el.s;
    g.strokeStyle = '#33302e'; g.lineWidth = 5 * s; g.lineCap = 'round';
    line(g, el.x, el.y, el.x, el.y - 74 * s);
    line(g, el.x, el.y - 74 * s, el.x + (el.flip ? -20 : 20) * s, el.y - 74 * s);
    const lx = el.x + (el.flip ? -20 : 20) * s;
    const flicker = 0.9 + Math.sin(t * 9 + el.x) * 0.06;
    const glow = g.createRadialGradient(lx, el.y - 62 * s, 2, lx, el.y - 62 * s, 40 * s * flicker);
    glow.addColorStop(0, 'rgba(255,205,110,0.55)');
    glow.addColorStop(1, 'rgba(255,205,110,0)');
    g.fillStyle = glow; circ(g, lx, el.y - 62 * s, 40 * s); g.fill();
    g.fillStyle = el.c;
    rr(g, lx - 8 * s, el.y - 74 * s, 16 * s, 22 * s, 4 * s); g.fill();
    g.fillStyle = '#33302e';
    tri(g, lx - 11 * s, el.y - 74 * s, lx, el.y - 84 * s, lx + 11 * s, el.y - 74 * s); g.fill();
  },
  boat(g, el, t) {
    const s = el.s, bob = Math.sin(t * 1.8 + el.x * 0.04) * 2.2 * s;
    const y = el.y + bob, dir = el.flip ? -1 : 1;
    g.strokeStyle = '#6d4a33'; g.lineWidth = 4 * s;
    line(g, el.x, y - 8 * s, el.x, y - 66 * s);
    g.fillStyle = el.sail || '#f6ecd8';
    tri(g, el.x + 3 * s * dir, y - 64 * s, el.x + 3 * s * dir, y - 14 * s, el.x + 34 * s * dir, y - 14 * s); g.fill();
    if (el.stripe) {
      g.fillStyle = el.stripe;
      tri(g, el.x + 3 * s * dir, y - 40 * s, el.x + 3 * s * dir, y - 26 * s, el.x + 20 * s * dir, y - 26 * s); g.fill();
    }
    g.fillStyle = '#e8dcc2';
    tri(g, el.x - 3 * s * dir, y - 58 * s, el.x - 3 * s * dir, y - 14 * s, el.x - 24 * s * dir, y - 14 * s); g.fill();
    g.fillStyle = el.c;
    g.beginPath();
    g.moveTo(el.x - 42 * s, y - 10 * s);
    g.lineTo(el.x + 42 * s, y - 10 * s);
    g.lineTo(el.x + 30 * s, y + 8 * s);
    g.lineTo(el.x - 28 * s, y + 8 * s);
    g.closePath(); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.28)';
    g.fillRect(el.x - 42 * s, y - 10 * s, 84 * s, 4 * s);
    if (el.flag) {
      g.fillStyle = el.flag;
      tri(g, el.x, y - 66 * s, el.x, y - 56 * s, el.x + 16 * s * dir, y - 61 * s); g.fill();
    }
  },
  wave(g, el, t) {
    const s = el.s, drift = Math.sin(t * 1.4 + el.x * 0.05) * 3 * s;
    g.strokeStyle = el.c; g.lineWidth = 3.4 * s; g.lineCap = 'round';
    g.beginPath();
    for (let i = 0; i <= 4; i++) {
      const px = el.x + drift + (i - 2) * 16 * s;
      const py = el.y + (i % 2 === 0 ? 0 : -6 * s);
      if (i === 0) g.moveTo(px, py);
      else g.quadraticCurveTo(px - 8 * s, py + (i % 2 ? 8 : -8) * s, px, py);
    }
    g.stroke();
  },
  bridge(g, el) {
    const s = el.s;
    g.strokeStyle = el.c; g.lineWidth = 9 * s; g.lineCap = 'round';
    g.beginPath();
    g.moveTo(el.x - 90 * s, el.y);
    g.quadraticCurveTo(el.x, el.y - 56 * s, el.x + 90 * s, el.y);
    g.stroke();
    g.lineWidth = 4 * s;
    g.beginPath();
    g.moveTo(el.x - 90 * s, el.y - 18 * s);
    g.quadraticCurveTo(el.x, el.y - 72 * s, el.x + 90 * s, el.y - 18 * s);
    g.stroke();
    for (let i = -3; i <= 3; i++) {
      const px = el.x + i * 26 * s;
      const py = el.y - (34 - Math.abs(i) * 6) * s;
      line(g, px, py, px, py - 16 * s);
    }
  },
  stall(g, el) {
    const s = el.s;
    g.fillStyle = '#7a5238';
    g.fillRect(el.x - 44 * s, el.y - 34 * s, 88 * s, 34 * s);
    g.fillStyle = '#96684a';
    g.fillRect(el.x - 44 * s, el.y - 40 * s, 88 * s, 8 * s);
    for (const dx of [-40, 40]) {
      g.fillStyle = '#5d4030';
      g.fillRect(el.x + dx * s - 3 * s, el.y - 84 * s, 6 * s, 48 * s);
    }
    for (let i = 0; i < 6; i++) {
      g.fillStyle = i % 2 === 0 ? el.c : '#f6ecd8';
      const x0 = el.x - 54 * s + i * 18 * s;
      g.beginPath();
      g.moveTo(x0, el.y - 84 * s);
      g.lineTo(x0 + 18 * s, el.y - 84 * s);
      g.lineTo(x0 + 15 * s, el.y - 64 * s);
      g.quadraticCurveTo(x0 + 9 * s, el.y - 58 * s, x0 + 3 * s, el.y - 64 * s);
      g.closePath(); g.fill();
    }
    const goods = el.goods || ['#e2574c', '#f2a541', '#7fb069', '#e2574c', '#f2d16b'];
    goods.forEach((c, i) => {
      g.fillStyle = c;
      circ(g, el.x - 32 * s + i * 16 * s, el.y - 46 * s, 7 * s); g.fill();
      circ(g, el.x - 24 * s + i * 16 * s, el.y - 52 * s, 6 * s); g.fill();
    });
  },
  umbrella(g, el) {
    const s = el.s;
    g.strokeStyle = '#5d4030'; g.lineWidth = 4 * s; g.lineCap = 'round';
    line(g, el.x, el.y, el.x, el.y - 58 * s);
    for (let i = 0; i < 6; i++) {
      g.fillStyle = i % 2 === 0 ? el.c : (el.alt2 || '#f6ecd8');
      const a0 = Math.PI + (i / 6) * Math.PI, a1 = Math.PI + ((i + 1) / 6) * Math.PI;
      g.beginPath();
      g.moveTo(el.x, el.y - 58 * s);
      g.arc(el.x, el.y - 58 * s, 52 * s, a0, a1);
      g.closePath(); g.fill();
    }
    g.fillStyle = '#c9a24d'; circ(g, el.x, el.y - 112 * s, 4 * s); g.fill();
  },
  cat(g, el, t) {
    const s = el.s, dir = el.flip ? -1 : 1;
    const tailWag = Math.sin(t * 2.6 + el.x) * 5 * s;
    g.strokeStyle = el.c; g.lineWidth = 6 * s; g.lineCap = 'round';
    g.beginPath();
    g.moveTo(el.x - 16 * s * dir, el.y - 6 * s);
    g.quadraticCurveTo(el.x - 30 * s * dir, el.y - 20 * s, el.x - 26 * s * dir + tailWag, el.y - 36 * s);
    g.stroke();
    g.fillStyle = el.c;
    ell(g, el.x, el.y - 13 * s, 19 * s, 13 * s); g.fill();
    circ(g, el.x + 17 * s * dir, el.y - 26 * s, 11 * s); g.fill();
    tri(g, el.x + 9 * s * dir, el.y - 34 * s, el.x + 12 * s * dir, el.y - 44 * s, el.x + 17 * s * dir, el.y - 35 * s); g.fill();
    tri(g, el.x + 19 * s * dir, el.y - 35 * s, el.x + 25 * s * dir, el.y - 44 * s, el.x + 27 * s * dir, el.y - 33 * s); g.fill();
    g.fillRect(el.x - 14 * s, el.y - 8 * s, 6 * s, 8 * s);
    g.fillRect(el.x + 9 * s, el.y - 8 * s, 6 * s, 8 * s);
    if (el.collar) {
      g.strokeStyle = el.collar; g.lineWidth = 4 * s;
      g.beginPath(); g.arc(el.x + 14 * s * dir, el.y - 22 * s, 9 * s, 0.4, 2.4); g.stroke();
      g.fillStyle = '#ffd98a'; circ(g, el.x + 20 * s * dir, el.y - 15 * s, 3 * s); g.fill();
    }
    g.fillStyle = '#26221f';
    circ(g, el.x + 21 * s * dir, el.y - 27 * s, 1.8 * s); g.fill();
  },
  sign(g, el) {
    const s = el.s;
    g.fillStyle = '#5d4030';
    g.fillRect(el.x - 3 * s, el.y - 52 * s, 6 * s, 52 * s);
    g.fillStyle = el.c;
    rr(g, el.x - 30 * s, el.y - 84 * s, 60 * s, 34 * s, 5 * s); g.fill();
    g.strokeStyle = 'rgba(255,246,220,0.9)'; g.lineWidth = 2.4 * s;
    rr(g, el.x - 25 * s, el.y - 79 * s, 50 * s, 24 * s, 4 * s); g.stroke();
    g.fillStyle = el.glyph || '#fff3d6';
    if (el.shape === 'fish') {
      ell(g, el.x - 4 * s, el.y - 67 * s, 13 * s, 6 * s); g.fill();
      tri(g, el.x + 8 * s, el.y - 67 * s, el.x + 18 * s, el.y - 74 * s, el.x + 18 * s, el.y - 60 * s); g.fill();
    } else if (el.shape === 'cup') {
      rr(g, el.x - 11 * s, el.y - 74 * s, 22 * s, 14 * s, 3 * s); g.fill();
      g.beginPath(); g.arc(el.x + 15 * s, el.y - 67 * s, 6 * s, -1.2, 1.2); g.stroke();
    } else if (el.shape === 'moon') {
      circ(g, el.x, el.y - 67 * s, 10 * s); g.fill();
      g.fillStyle = el.c; circ(g, el.x + 5 * s, el.y - 70 * s, 8.5 * s); g.fill();
    } else {
      circ(g, el.x, el.y - 67 * s, 8 * s); g.fill();
    }
  },
  flower(g, el) {
    const s = el.s;
    g.strokeStyle = '#4e7a45'; g.lineWidth = 3 * s;
    line(g, el.x, el.y, el.x, el.y - 20 * s);
    g.fillStyle = '#5d9455';
    ell(g, el.x - 6 * s, el.y - 9 * s, 7 * s, 3.4 * s); g.fill();
    g.fillStyle = el.c;
    const petals = el.petals || 5;
    for (let i = 0; i < petals; i++) {
      const a = (i / petals) * Math.PI * 2 - Math.PI / 2;
      ell(g, el.x + Math.cos(a) * 8 * s, el.y - 26 * s + Math.sin(a) * 8 * s, 6.4 * s, 6.4 * s); g.fill();
    }
    g.fillStyle = el.center || '#ffd166';
    circ(g, el.x, el.y - 26 * s, 4.6 * s); g.fill();
  },
  bush(g, el) {
    const s = el.s, rnd = seedOf(el);
    g.fillStyle = el.c;
    ell(g, el.x, el.y - 14 * s, 34 * s, 19 * s); g.fill();
    ell(g, el.x - 22 * s, el.y - 8 * s, 22 * s, 13 * s); g.fill();
    ell(g, el.x + 23 * s, el.y - 9 * s, 23 * s, 14 * s); g.fill();
    if (el.berries) {
      g.fillStyle = el.berries;
      for (let i = 0; i < 9; i++) {
        circ(g, el.x + (rnd() * 56 - 28) * s, el.y - (6 + rnd() * 22) * s, 3 * s); g.fill();
      }
    }
  },
  rock(g, el) {
    const s = el.s;
    g.fillStyle = el.c;
    g.beginPath();
    g.moveTo(el.x - 26 * s, el.y);
    g.lineTo(el.x - 18 * s, el.y - 20 * s);
    g.lineTo(el.x - 2 * s, el.y - 30 * s);
    g.lineTo(el.x + 18 * s, el.y - 22 * s);
    g.lineTo(el.x + 27 * s, el.y);
    g.closePath(); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.22)';
    tri(g, el.x - 18 * s, el.y - 20 * s, el.x - 2 * s, el.y - 30 * s, el.x + 2 * s, el.y - 12 * s); g.fill();
  },
  fence(g, el) {
    const s = el.s, n = el.posts || 5;
    g.fillStyle = el.c;
    for (let i = 0; i < n; i++) {
      const px = el.x + (i - (n - 1) / 2) * 24 * s;
      g.fillRect(px - 4 * s, el.y - 34 * s, 8 * s, 34 * s);
      tri(g, px - 5 * s, el.y - 34 * s, px, el.y - 42 * s, px + 5 * s, el.y - 34 * s); g.fill();
    }
    g.fillRect(el.x - (n - 1) * 12 * s - 8 * s, el.y - 26 * s, (n - 1) * 24 * s + 16 * s, 5 * s);
    g.fillRect(el.x - (n - 1) * 12 * s - 8 * s, el.y - 13 * s, (n - 1) * 24 * s + 16 * s, 5 * s);
  },
  torii(g, el) {
    const s = el.s;
    g.fillStyle = el.c;
    g.fillRect(el.x - 44 * s, el.y - 96 * s, 10 * s, 96 * s);
    g.fillRect(el.x + 34 * s, el.y - 96 * s, 10 * s, 96 * s);
    g.beginPath();
    g.moveTo(el.x - 68 * s, el.y - 108 * s);
    g.quadraticCurveTo(el.x, el.y - 96 * s, el.x + 68 * s, el.y - 108 * s);
    g.lineTo(el.x + 64 * s, el.y - 94 * s);
    g.quadraticCurveTo(el.x, el.y - 84 * s, el.x - 64 * s, el.y - 94 * s);
    g.closePath(); g.fill();
    g.fillRect(el.x - 52 * s, el.y - 76 * s, 104 * s, 8 * s);
    g.fillRect(el.x - 4 * s, el.y - 94 * s, 8 * s, 18 * s);
    if (el.plaque) {
      g.fillStyle = el.plaque;
      rr(g, el.x - 9 * s, el.y - 74 * s, 18 * s, 24 * s, 3 * s); g.fill();
    }
  },
  kite(g, el, t) {
    const s = el.s, sway = Math.sin(t * 2 + el.x * 0.06) * 6 * s;
    const x = el.x + sway, y = el.y + Math.cos(t * 1.7 + el.x) * 4 * s;
    g.fillStyle = el.c;
    g.beginPath();
    g.moveTo(x, y - 26 * s); g.lineTo(x + 19 * s, y); g.lineTo(x, y + 32 * s); g.lineTo(x - 19 * s, y);
    g.closePath(); g.fill();
    g.fillStyle = el.alt2 || '#f6ecd8';
    tri(g, x, y - 26 * s, x + 19 * s, y, x, y); g.fill();
    tri(g, x, y + 32 * s, x - 19 * s, y, x, y); g.fill();
    g.strokeStyle = 'rgba(60,44,30,0.75)'; g.lineWidth = 1.8 * s;
    g.beginPath();
    g.moveTo(x, y + 32 * s);
    g.quadraticCurveTo(x - 14 * s, y + 58 * s, x + 6 * s, y + 84 * s);
    g.stroke();
    g.fillStyle = el.c;
    for (let i = 0; i < 3; i++) {
      const bx = x - 6 * s + i * 5 * s, by = y + (48 + i * 16) * s;
      tri(g, bx - 7 * s, by, bx + 7 * s, by, bx, by + 7 * s); g.fill();
    }
  },
  balloon(g, el, t) {
    const s = el.s, bob = Math.sin(t * 1.5 + el.x * 0.05) * 4 * s;
    const y = el.y + bob;
    g.fillStyle = el.c;
    ell(g, el.x, y, 20 * s, 25 * s); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.4)';
    ell(g, el.x - 7 * s, y - 9 * s, 6 * s, 10 * s); g.fill();
    if (el.stripe) {
      g.fillStyle = el.stripe;
      ell(g, el.x, y + 8 * s, 17.5 * s, 6 * s); g.fill();
    }
    g.fillStyle = el.c;
    tri(g, el.x - 4 * s, y + 24 * s, el.x + 4 * s, y + 24 * s, el.x, y + 31 * s); g.fill();
    g.strokeStyle = 'rgba(60,44,30,0.7)'; g.lineWidth = 1.6 * s;
    g.beginPath();
    g.moveTo(el.x, y + 31 * s);
    g.quadraticCurveTo(el.x + 8 * s, y + 48 * s, el.x - 2 * s, y + 66 * s);
    g.stroke();
  },
  duck(g, el, t) {
    const s = el.s, dir = el.flip ? -1 : 1;
    const bob = Math.sin(t * 2.2 + el.x * 0.05) * 1.8 * s;
    const y = el.y + bob;
    g.fillStyle = el.c;
    ell(g, el.x, y, 20 * s, 12 * s); g.fill();
    tri(g, el.x - 18 * s * dir, y - 4 * s, el.x - 28 * s * dir, y - 13 * s, el.x - 12 * s * dir, y - 10 * s); g.fill();
    circ(g, el.x + 16 * s * dir, y - 13 * s, 9 * s); g.fill();
    g.fillStyle = el.wing || 'rgba(0,0,0,0.14)';
    ell(g, el.x - 3 * s, y - 2 * s, 11 * s, 6.5 * s); g.fill();
    g.fillStyle = '#f2a541';
    ell(g, el.x + 26 * s * dir, y - 12 * s, 7 * s, 3.6 * s); g.fill();
    g.fillStyle = '#26221f';
    circ(g, el.x + 18 * s * dir, y - 15 * s, 1.8 * s); g.fill();
    if (el.scarf) {
      g.fillStyle = el.scarf;
      rr(g, el.x + 9 * s * dir - 5 * s, y - 8 * s, 11 * s, 6 * s, 3 * s); g.fill();
    }
  },
  frog(g, el) {
    const s = el.s;
    g.fillStyle = el.c;
    ell(g, el.x, el.y - 10 * s, 17 * s, 12 * s); g.fill();
    circ(g, el.x - 9 * s, el.y - 21 * s, 6 * s); g.fill();
    circ(g, el.x + 9 * s, el.y - 21 * s, 6 * s); g.fill();
    g.fillStyle = '#fff8e6';
    circ(g, el.x - 9 * s, el.y - 21 * s, 4 * s); g.fill();
    circ(g, el.x + 9 * s, el.y - 21 * s, 4 * s); g.fill();
    g.fillStyle = '#26221f';
    circ(g, el.x - 9 * s, el.y - 21 * s, 2 * s); g.fill();
    circ(g, el.x + 9 * s, el.y - 21 * s, 2 * s); g.fill();
    g.strokeStyle = 'rgba(30,60,30,0.7)'; g.lineWidth = 2 * s;
    g.beginPath(); g.arc(el.x, el.y - 13 * s, 8 * s, 0.3, Math.PI - 0.3); g.stroke();
    g.fillStyle = 'rgba(255,150,150,0.55)';
    circ(g, el.x - 13 * s, el.y - 11 * s, 3.4 * s); g.fill();
    circ(g, el.x + 13 * s, el.y - 11 * s, 3.4 * s); g.fill();
    if (el.crown) {
      g.fillStyle = '#ffd166';
      g.beginPath();
      g.moveTo(el.x - 8 * s, el.y - 27 * s);
      g.lineTo(el.x - 8 * s, el.y - 36 * s); g.lineTo(el.x - 3 * s, el.y - 30 * s);
      g.lineTo(el.x, el.y - 38 * s); g.lineTo(el.x + 3 * s, el.y - 30 * s);
      g.lineTo(el.x + 8 * s, el.y - 36 * s); g.lineTo(el.x + 8 * s, el.y - 27 * s);
      g.closePath(); g.fill();
    }
  },
  mushroom(g, el) {
    const s = el.s;
    g.fillStyle = '#f2e3c6';
    rr(g, el.x - 7 * s, el.y - 22 * s, 14 * s, 22 * s, 5 * s); g.fill();
    g.fillStyle = el.c;
    g.beginPath();
    g.arc(el.x, el.y - 20 * s, 24 * s, Math.PI, 0);
    g.quadraticCurveTo(el.x, el.y - 10 * s, el.x - 24 * s, el.y - 20 * s);
    g.fill();
    g.fillStyle = 'rgba(255,248,230,0.9)';
    const spots = el.spots ?? 4;
    const rnd = seedOf(el);
    for (let i = 0; i < spots; i++) {
      circ(g, el.x + (rnd() * 34 - 17) * s, el.y - (24 + rnd() * 14) * s, (2.6 + rnd() * 2) * s); g.fill();
    }
  },
  clockTower(g, el) {
    const s = el.s;
    g.fillStyle = el.wall || '#e8d9bd';
    g.fillRect(el.x - 24 * s, el.y - 118 * s, 48 * s, 118 * s);
    g.fillStyle = el.c;
    tri(g, el.x - 34 * s, el.y - 118 * s, el.x, el.y - 156 * s, el.x + 34 * s, el.y - 118 * s); g.fill();
    g.fillStyle = '#fff6dc';
    circ(g, el.x, el.y - 96 * s, 17 * s); g.fill();
    g.strokeStyle = '#6d4a33'; g.lineWidth = 3 * s;
    circ(g, el.x, el.y - 96 * s, 17 * s); g.stroke();
    const hourA = ((el.hour ?? 7) % 12) / 12 * Math.PI * 2 - Math.PI / 2;
    const minA = ((el.minute ?? 10) % 60) / 60 * Math.PI * 2 - Math.PI / 2;
    g.lineWidth = 3.4 * s; g.lineCap = 'round';
    line(g, el.x, el.y - 96 * s, el.x + Math.cos(hourA) * 9 * s, el.y - 96 * s + Math.sin(hourA) * 9 * s);
    g.lineWidth = 2.4 * s;
    line(g, el.x, el.y - 96 * s, el.x + Math.cos(minA) * 14 * s, el.y - 96 * s + Math.sin(minA) * 14 * s);
    g.fillStyle = '#6d4a33';
    rr(g, el.x - 10 * s, el.y - 40 * s, 20 * s, 40 * s, 9 * s); g.fill();
    g.fillStyle = '#ffca6a';
    rr(g, el.x - 7 * s, el.y - 66 * s, 14 * s, 18 * s, 6 * s); g.fill();
  },
  flag(g, el, t) {
    const s = el.s, dir = el.flip ? -1 : 1;
    g.strokeStyle = '#5d4030'; g.lineWidth = 4 * s; g.lineCap = 'round';
    line(g, el.x, el.y, el.x, el.y - 84 * s);
    const wave = Math.sin(t * 5 + el.x) * 3 * s;
    g.fillStyle = el.c;
    g.beginPath();
    g.moveTo(el.x, el.y - 84 * s);
    g.quadraticCurveTo(el.x + 20 * s * dir, el.y - 88 * s + wave, el.x + 40 * s * dir, el.y - 80 * s + wave);
    g.quadraticCurveTo(el.x + 20 * s * dir, el.y - 70 * s + wave, el.x, el.y - 64 * s);
    g.closePath(); g.fill();
    if (el.emblem) {
      g.fillStyle = el.emblem;
      circ(g, el.x + 16 * s * dir, el.y - 75 * s + wave * 0.6, 6 * s); g.fill();
    }
  },
  bunting(g, el) {
    const s = el.s, w = (el.span || 200) * s, sag = 26 * s;
    g.strokeStyle = 'rgba(50,36,24,0.8)'; g.lineWidth = 2.2 * s;
    g.beginPath();
    g.moveTo(el.x - w / 2, el.y);
    g.quadraticCurveTo(el.x, el.y + sag * 2, el.x + w / 2, el.y);
    g.stroke();
    const cols = el.colors || ['#e2574c', '#f2a541', '#f2d16b', '#7fb069', '#4d96ff', '#b565d8'];
    const n = el.count || 9;
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n;
      const px = el.x - w / 2 + u * w;
      const py = el.y + 2 * sag * 2 * u * (1 - u);
      g.fillStyle = cols[i % cols.length];
      tri(g, px - 10 * s, py, px + 10 * s, py, px, py + 22 * s); g.fill();
    }
  },
  barrel(g, el) {
    const s = el.s;
    g.fillStyle = el.c;
    rr(g, el.x - 17 * s, el.y - 40 * s, 34 * s, 40 * s, 7 * s); g.fill();
    g.strokeStyle = 'rgba(60,38,22,0.65)'; g.lineWidth = 3 * s;
    line(g, el.x - 17 * s, el.y - 30 * s, el.x + 17 * s, el.y - 30 * s);
    line(g, el.x - 17 * s, el.y - 11 * s, el.x + 17 * s, el.y - 11 * s);
    g.fillStyle = 'rgba(255,255,255,0.2)';
    g.fillRect(el.x - 11 * s, el.y - 38 * s, 6 * s, 36 * s);
    if (el.fish) {
      g.fillStyle = '#9fc6d8';
      ell(g, el.x + 4 * s, el.y - 42 * s, 12 * s, 5 * s); g.fill();
      tri(g, el.x + 14 * s, el.y - 42 * s, el.x + 21 * s, el.y - 47 * s, el.x + 21 * s, el.y - 37 * s); g.fill();
    }
  },
  crate(g, el) {
    const s = el.s;
    g.fillStyle = el.c;
    g.fillRect(el.x - 22 * s, el.y - 36 * s, 44 * s, 36 * s);
    g.strokeStyle = 'rgba(70,45,25,0.7)'; g.lineWidth = 3 * s;
    g.strokeRect(el.x - 22 * s, el.y - 36 * s, 44 * s, 36 * s);
    line(g, el.x - 22 * s, el.y - 36 * s, el.x + 22 * s, el.y);
    line(g, el.x + 22 * s, el.y - 36 * s, el.x - 22 * s, el.y);
    if (el.fruit) {
      const cols = ['#e2574c', '#f2a541', '#e2574c', '#f2d16b', '#7fb069'];
      cols.forEach((c, i) => {
        g.fillStyle = c;
        circ(g, el.x - 14 * s + i * 7.5 * s, el.y - 39 * s, 5.4 * s); g.fill();
      });
    }
  },
  well(g, el) {
    const s = el.s;
    g.fillStyle = '#8d8578';
    rr(g, el.x - 30 * s, el.y - 30 * s, 60 * s, 30 * s, 6 * s); g.fill();
    g.fillStyle = '#6f675c';
    ell(g, el.x, el.y - 30 * s, 30 * s, 8 * s); g.fill();
    g.fillStyle = '#3d4a63';
    ell(g, el.x, el.y - 30 * s, 23 * s, 5.6 * s); g.fill();
    g.fillStyle = '#5d4030';
    g.fillRect(el.x - 34 * s, el.y - 84 * s, 7 * s, 56 * s);
    g.fillRect(el.x + 27 * s, el.y - 84 * s, 7 * s, 56 * s);
    g.fillStyle = el.c;
    tri(g, el.x - 46 * s, el.y - 82 * s, el.x, el.y - 112 * s, el.x + 46 * s, el.y - 82 * s); g.fill();
    g.strokeStyle = '#4a3826'; g.lineWidth = 2.4 * s;
    line(g, el.x, el.y - 82 * s, el.x, el.y - 56 * s);
    g.fillStyle = '#96684a';
    g.beginPath();
    g.moveTo(el.x - 10 * s, el.y - 56 * s);
    g.lineTo(el.x + 10 * s, el.y - 56 * s);
    g.lineTo(el.x + 7 * s, el.y - 40 * s);
    g.lineTo(el.x - 7 * s, el.y - 40 * s);
    g.closePath(); g.fill();
  },
  lighthouse(g, el, t) {
    const s = el.s;
    g.fillStyle = '#f2ead8';
    g.beginPath();
    g.moveTo(el.x - 22 * s, el.y);
    g.lineTo(el.x - 15 * s, el.y - 118 * s);
    g.lineTo(el.x + 15 * s, el.y - 118 * s);
    g.lineTo(el.x + 22 * s, el.y);
    g.closePath(); g.fill();
    g.fillStyle = el.c;
    const bands = el.bands ?? 3;
    for (let i = 0; i < bands; i++) {
      const y0 = el.y - (18 + i * 36) * s;
      const w0 = (21 - i * 2.2) * s;
      g.beginPath();
      g.moveTo(el.x - w0, y0);
      g.lineTo(el.x + w0, y0);
      g.lineTo(el.x + w0 - 2 * s, y0 - 18 * s);
      g.lineTo(el.x - w0 + 2 * s, y0 - 18 * s);
      g.closePath(); g.fill();
    }
    g.fillStyle = '#33302e';
    g.fillRect(el.x - 18 * s, el.y - 128 * s, 36 * s, 10 * s);
    const beam = 0.55 + Math.sin(t * 1.3) * 0.2;
    const glow = g.createRadialGradient(el.x, el.y - 140 * s, 2, el.x, el.y - 140 * s, 52 * s);
    glow.addColorStop(0, `rgba(255,226,140,${beam})`);
    glow.addColorStop(1, 'rgba(255,226,140,0)');
    g.fillStyle = glow; circ(g, el.x, el.y - 140 * s, 52 * s); g.fill();
    g.fillStyle = '#ffca6a';
    rr(g, el.x - 11 * s, el.y - 152 * s, 22 * s, 24 * s, 3 * s); g.fill();
    g.fillStyle = el.c;
    tri(g, el.x - 16 * s, el.y - 152 * s, el.x, el.y - 172 * s, el.x + 16 * s, el.y - 152 * s); g.fill();
    g.fillStyle = '#5d4030';
    rr(g, el.x - 8 * s, el.y - 34 * s, 16 * s, 34 * s, 7 * s); g.fill();
  },
  crab(g, el, t) {
    const s = el.s, scuttle = Math.sin(t * 7 + el.x) * 1.6 * s;
    g.strokeStyle = el.c; g.lineWidth = 4 * s; g.lineCap = 'round';
    for (const dir of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        line(g, el.x + dir * 14 * s, el.y - 6 * s,
                el.x + dir * (26 + i * 3) * s, el.y + (i * 4 - 2) * s + scuttle);
      }
      line(g, el.x + dir * 12 * s, el.y - 12 * s, el.x + dir * 24 * s, el.y - 22 * s);
      g.fillStyle = el.c;
      circ(g, el.x + dir * 27 * s, el.y - 25 * s, 8 * s); g.fill();
      g.fillStyle = '#f6ecd8';
      tri(g, el.x + dir * 27 * s, el.y - 25 * s, el.x + dir * 34 * s, el.y - 31 * s, el.x + dir * 33 * s, el.y - 20 * s); g.fill();
    }
    g.fillStyle = el.c;
    ell(g, el.x, el.y - 10 * s, 18 * s, 12 * s); g.fill();
    g.strokeStyle = el.c; g.lineWidth = 3 * s;
    line(g, el.x - 6 * s, el.y - 20 * s, el.x - 7 * s, el.y - 28 * s);
    line(g, el.x + 6 * s, el.y - 20 * s, el.x + 7 * s, el.y - 28 * s);
    g.fillStyle = '#26221f';
    circ(g, el.x - 7 * s, el.y - 29 * s, 2.6 * s); g.fill();
    circ(g, el.x + 7 * s, el.y - 29 * s, 2.6 * s); g.fill();
    if (el.hat) {
      g.fillStyle = el.hat;
      ell(g, el.x, el.y - 24 * s, 13 * s, 4 * s); g.fill();
      rr(g, el.x - 8 * s, el.y - 34 * s, 16 * s, 10 * s, 3 * s); g.fill();
    }
  },
  shell(g, el) {
    const s = el.s;
    g.fillStyle = el.c;
    g.beginPath();
    g.moveTo(el.x, el.y);
    g.arc(el.x, el.y, 17 * s, Math.PI, 0);
    g.closePath(); g.fill();
    g.strokeStyle = 'rgba(150,80,60,0.55)'; g.lineWidth = 2.2 * s;
    for (let i = -2; i <= 2; i++) {
      line(g, el.x, el.y, el.x + i * 7.5 * s, el.y - Math.sqrt(Math.max(0, 289 - i * i * 56)) * s);
    }
    g.fillStyle = 'rgba(255,255,255,0.5)';
    ell(g, el.x, el.y - 3 * s, 15 * s, 3.4 * s); g.fill();
  },
  firefly(g, el, t) {
    const s = el.s;
    const driftX = Math.sin(t * 0.9 + el.x * 0.11) * 9 * s;
    const driftY = Math.cos(t * 1.2 + el.y * 0.13) * 6 * s;
    const pulse = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(t * 2.6 + el.x));
    const glow = g.createRadialGradient(el.x + driftX, el.y + driftY, 0, el.x + driftX, el.y + driftY, 16 * s);
    glow.addColorStop(0, `rgba(255,240,160,${0.75 * pulse})`);
    glow.addColorStop(1, 'rgba(255,240,160,0)');
    g.fillStyle = glow;
    circ(g, el.x + driftX, el.y + driftY, 16 * s); g.fill();
    g.fillStyle = el.c;
    circ(g, el.x + driftX, el.y + driftY, 3 * s); g.fill();
  },
  pumpkin(g, el) {
    const s = el.s;
    g.fillStyle = el.c;
    ell(g, el.x, el.y - 16 * s, 24 * s, 18 * s); g.fill();
    g.strokeStyle = 'rgba(140,70,20,0.55)'; g.lineWidth = 2.6 * s;
    for (const k of [-0.6, -0.3, 0.3, 0.6]) {
      g.beginPath();
      g.ellipse(el.x, el.y - 16 * s, Math.abs(24 * k) * s + 2 * s, 18 * s, 0, 0, Math.PI * 2);
      g.stroke();
    }
    g.strokeStyle = '#4e7a45'; g.lineWidth = 5 * s; g.lineCap = 'round';
    g.beginPath();
    g.moveTo(el.x, el.y - 32 * s);
    g.quadraticCurveTo(el.x + 3 * s, el.y - 42 * s, el.x + 9 * s, el.y - 44 * s);
    g.stroke();
    if (el.face) {
      g.fillStyle = '#5d3410';
      tri(g, el.x - 13 * s, el.y - 22 * s, el.x - 5 * s, el.y - 22 * s, el.x - 9 * s, el.y - 29 * s); g.fill();
      tri(g, el.x + 5 * s, el.y - 22 * s, el.x + 13 * s, el.y - 22 * s, el.x + 9 * s, el.y - 29 * s); g.fill();
      g.beginPath();
      g.arc(el.x, el.y - 16 * s, 11 * s, 0.25, Math.PI - 0.25);
      g.lineWidth = 3.4 * s; g.strokeStyle = '#5d3410'; g.stroke();
    }
  },
  teapot(g, el, t) {
    const s = el.s, dir = el.flip ? -1 : 1;
    g.fillStyle = el.c;
    ell(g, el.x, el.y - 16 * s, 24 * s, 18 * s); g.fill();
    g.beginPath();
    g.moveTo(el.x + 18 * s * dir, el.y - 24 * s);
    g.quadraticCurveTo(el.x + 36 * s * dir, el.y - 30 * s, el.x + 38 * s * dir, el.y - 38 * s);
    g.lineTo(el.x + 30 * s * dir, el.y - 40 * s);
    g.quadraticCurveTo(el.x + 26 * s * dir, el.y - 30 * s, el.x + 16 * s * dir, el.y - 14 * s);
    g.closePath(); g.fill();
    g.strokeStyle = el.c; g.lineWidth = 5 * s;
    g.beginPath(); g.arc(el.x - 24 * s * dir, el.y - 18 * s, 11 * s, -1.3, 1.3, dir < 0); g.stroke();
    g.fillStyle = el.lid || '#8a5a2b';
    ell(g, el.x, el.y - 33 * s, 12 * s, 4.6 * s); g.fill();
    circ(g, el.x, el.y - 39 * s, 4.4 * s); g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.75)'; g.lineWidth = 2.6 * s; g.lineCap = 'round';
    for (let i = 0; i < 2; i++) {
      const sx = el.x + (34 + i * 5) * s * dir;
      const rise = (t * 14 + i * 9) % 22;
      g.globalAlpha = 0.75 * (1 - rise / 22);
      g.beginPath();
      g.moveTo(sx, el.y - 42 * s - rise * s);
      g.quadraticCurveTo(sx + 4 * s, el.y - 50 * s - rise * s, sx, el.y - 58 * s - rise * s);
      g.stroke();
    }
    g.globalAlpha = 1;
  },
  cup(g, el) {
    const s = el.s;
    g.fillStyle = el.c;
    g.beginPath();
    g.moveTo(el.x - 15 * s, el.y - 22 * s);
    g.lineTo(el.x + 15 * s, el.y - 22 * s);
    g.lineTo(el.x + 11 * s, el.y);
    g.lineTo(el.x - 11 * s, el.y);
    g.closePath(); g.fill();
    g.fillStyle = '#7a4a26';
    ell(g, el.x, el.y - 22 * s, 15 * s, 3.6 * s); g.fill();
    g.strokeStyle = el.c; g.lineWidth = 4 * s;
    g.beginPath(); g.arc(el.x + 18 * s, el.y - 12 * s, 7 * s, -1.25, 1.25); g.stroke();
    g.fillStyle = 'rgba(0,0,0,0.12)';
    ell(g, el.x, el.y + 2.5 * s, 19 * s, 3.6 * s); g.fill();
  },
  bookStack(g, el) {
    const s = el.s;
    const cols = el.colors || ['#b5524a', '#4d7a96', '#7fb069'];
    cols.forEach((c, i) => {
      const w = (52 - i * 7) * s, y = el.y - i * 13 * s;
      g.fillStyle = c;
      rr(g, el.x - w / 2 + (i % 2 ? 3 : -2) * s, y - 12 * s, w, 12 * s, 2.6 * s); g.fill();
      g.fillStyle = '#f6ecd8';
      g.fillRect(el.x - w / 2 + (i % 2 ? 7 : 2) * s, y - 9.4 * s, w - 8 * s, 7 * s);
    });
    if (el.bookmark) {
      g.fillStyle = el.bookmark;
      g.beginPath();
      g.moveTo(el.x + 12 * s, el.y - cols.length * 13 * s);
      g.lineTo(el.x + 19 * s, el.y - cols.length * 13 * s);
      g.lineTo(el.x + 19 * s, el.y - cols.length * 13 * s + 20 * s);
      g.lineTo(el.x + 15.5 * s, el.y - cols.length * 13 * s + 15 * s);
      g.lineTo(el.x + 12 * s, el.y - cols.length * 13 * s + 20 * s);
      g.closePath(); g.fill();
    }
  },
  appleTree(g, el) {
    const s = el.s, rnd = seedOf(el);
    g.fillStyle = '#5d4030';
    g.fillRect(el.x - 5 * s, el.y - 44 * s, 10 * s, 44 * s);
    g.fillStyle = el.c;
    circ(g, el.x, el.y - 78 * s, 38 * s); g.fill();
    circ(g, el.x - 30 * s, el.y - 58 * s, 26 * s); g.fill();
    circ(g, el.x + 30 * s, el.y - 58 * s, 26 * s); g.fill();
    const fruit = el.fruit || '#e2574c';
    g.fillStyle = fruit;
    const n = el.count ?? 9;
    for (let i = 0; i < n; i++) {
      circ(g, el.x + (rnd() * 78 - 39) * s, el.y - (46 + rnd() * 58) * s, 5 * s); g.fill();
    }
  },
  snowman(g, el) {
    const s = el.s;
    g.fillStyle = '#f4f7fa';
    circ(g, el.x, el.y - 18 * s, 21 * s); g.fill();
    circ(g, el.x, el.y - 48 * s, 15 * s); g.fill();
    circ(g, el.x, el.y - 72 * s, 11 * s); g.fill();
    g.strokeStyle = '#7a5238'; g.lineWidth = 3.6 * s; g.lineCap = 'round';
    line(g, el.x - 13 * s, el.y - 52 * s, el.x - 32 * s, el.y - 66 * s);
    line(g, el.x + 13 * s, el.y - 52 * s, el.x + 32 * s, el.y - (el.armUp ? 76 : 44) * s);
    g.fillStyle = '#26221f';
    circ(g, el.x - 4 * s, el.y - 75 * s, 1.9 * s); g.fill();
    circ(g, el.x + 4 * s, el.y - 75 * s, 1.9 * s); g.fill();
    circ(g, el.x, el.y - 50 * s, 2.4 * s); g.fill();
    circ(g, el.x, el.y - 41 * s, 2.4 * s); g.fill();
    g.fillStyle = '#f07f3c';
    tri(g, el.x, el.y - 72 * s, el.x, el.y - 68 * s, el.x + 15 * s, el.y - 70 * s); g.fill();
    g.fillStyle = el.c;
    rr(g, el.x - 11 * s, el.y - 64 * s, 22 * s, 7 * s, 3.4 * s); g.fill();
    g.fillRect(el.x + 5 * s, el.y - 58 * s, 7 * s, 16 * s);
    if (el.hat) {
      g.fillStyle = '#33302e';
      ell(g, el.x, el.y - 82 * s, 15 * s, 4 * s); g.fill();
      g.fillRect(el.x - 9 * s, el.y - 98 * s, 18 * s, 16 * s);
    }
  },
  anchor(g, el) {
    const s = el.s;
    g.strokeStyle = el.c; g.lineWidth = 6 * s; g.lineCap = 'round';
    circ(g, el.x, el.y - 58 * s, 8 * s); g.stroke();
    line(g, el.x, el.y - 50 * s, el.x, el.y - 4 * s);
    line(g, el.x - 18 * s, el.y - 40 * s, el.x + 18 * s, el.y - 40 * s);
    g.beginPath();
    g.arc(el.x, el.y - 26 * s, 24 * s, 0.25, Math.PI - 0.25);
    g.stroke();
    g.fillStyle = el.c;
    tri(g, el.x - 28 * s, el.y - 20 * s, el.x - 16 * s, el.y - 16 * s, el.x - 24 * s, el.y - 6 * s); g.fill();
    tri(g, el.x + 28 * s, el.y - 20 * s, el.x + 16 * s, el.y - 16 * s, el.x + 24 * s, el.y - 6 * s); g.fill();
  },
  bicycle(g, el) {
    const s = el.s, dir = el.flip ? -1 : 1;
    g.strokeStyle = '#33302e'; g.lineWidth = 4 * s;
    circ(g, el.x - 26 * s, el.y - 16 * s, 16 * s); g.stroke();
    circ(g, el.x + 26 * s, el.y - 16 * s, 16 * s); g.stroke();
    g.strokeStyle = el.c; g.lineWidth = 4.4 * s; g.lineCap = 'round';
    line(g, el.x - 26 * s, el.y - 16 * s, el.x - 4 * s, el.y - 16 * s);
    line(g, el.x - 4 * s, el.y - 16 * s, el.x + 18 * s * dir, el.y - 42 * s);
    line(g, el.x + 18 * s * dir, el.y - 42 * s, el.x - 14 * s, el.y - 42 * s);
    line(g, el.x - 14 * s, el.y - 42 * s, el.x - 26 * s, el.y - 16 * s);
    line(g, el.x - 4 * s, el.y - 16 * s, el.x - 14 * s, el.y - 42 * s);
    line(g, el.x + 18 * s * dir, el.y - 42 * s, el.x + 26 * s, el.y - 16 * s);
    g.strokeStyle = '#5d4030'; g.lineWidth = 5 * s;
    line(g, el.x - 20 * s, el.y - 46 * s, el.x - 8 * s, el.y - 46 * s);
    line(g, el.x + 18 * s * dir, el.y - 42 * s, el.x + 24 * s * dir, el.y - 50 * s);
    if (el.basket) {
      g.fillStyle = '#b07a45';
      g.beginPath();
      g.moveTo(el.x + 22 * s * dir, el.y - 46 * s);
      g.lineTo(el.x + 42 * s * dir, el.y - 46 * s);
      g.lineTo(el.x + 38 * s * dir, el.y - 30 * s);
      g.lineTo(el.x + 26 * s * dir, el.y - 30 * s);
      g.closePath(); g.fill();
      g.fillStyle = '#e2574c';
      circ(g, el.x + 30 * s * dir, el.y - 48 * s, 5 * s); g.fill();
      g.fillStyle = '#f2d16b';
      circ(g, el.x + 38 * s * dir, el.y - 48 * s, 5 * s); g.fill();
    }
  },
  fountain(g, el, t) {
    const s = el.s;
    g.fillStyle = '#9aa3ad';
    ell(g, el.x, el.y - 8 * s, 52 * s, 14 * s); g.fill();
    g.fillStyle = '#7fb6c9';
    ell(g, el.x, el.y - 12 * s, 45 * s, 10 * s); g.fill();
    g.fillStyle = '#8d97a1';
    g.fillRect(el.x - 7 * s, el.y - 52 * s, 14 * s, 42 * s);
    ell(g, el.x, el.y - 52 * s, 26 * s, 7 * s); g.fill();
    g.strokeStyle = 'rgba(190,228,245,0.9)'; g.lineWidth = 3 * s; g.lineCap = 'round';
    for (const dir of [-1, 1]) {
      g.beginPath();
      g.moveTo(el.x, el.y - 66 * s);
      g.quadraticCurveTo(el.x + dir * 26 * s, el.y - 78 * s, el.x + dir * 36 * s, el.y - 14 * s);
      g.stroke();
    }
    const rise = (t * 30) % 14;
    g.fillStyle = 'rgba(220,245,255,0.95)';
    circ(g, el.x, el.y - 68 * s - rise * s * 0.4, 3.4 * s); g.fill();
    if (el.coin) {
      g.fillStyle = '#ffd166';
      circ(g, el.x + 22 * s, el.y - 13 * s, 4.4 * s); g.fill();
    }
  },
  arch(g, el) {
    const s = el.s;
    g.fillStyle = el.c;
    g.fillRect(el.x - 52 * s, el.y - 84 * s, 16 * s, 84 * s);
    g.fillRect(el.x + 36 * s, el.y - 84 * s, 16 * s, 84 * s);
    g.beginPath();
    g.arc(el.x, el.y - 84 * s, 52 * s, Math.PI, 0);
    g.arc(el.x, el.y - 84 * s, 36 * s, 0, Math.PI, true);
    g.closePath(); g.fill();
    g.fillStyle = 'rgba(0,0,0,0.14)';
    g.fillRect(el.x - 52 * s, el.y - 30 * s, 16 * s, 6 * s);
    g.fillRect(el.x + 36 * s, el.y - 30 * s, 16 * s, 6 * s);
    if (el.vines) {
      g.fillStyle = '#5d9455';
      const rnd = seedOf(el);
      for (let i = 0; i < 12; i++) {
        const a = Math.PI + rnd() * Math.PI;
        circ(g, el.x + Math.cos(a) * 46 * s, el.y - 84 * s + Math.sin(a) * 46 * s, (5 + rnd() * 4) * s); g.fill();
      }
    }
  },
  grass(g, el) {
    const s = el.s;
    g.strokeStyle = el.c; g.lineWidth = 3 * s; g.lineCap = 'round';
    for (let i = -2; i <= 2; i++) {
      g.beginPath();
      g.moveTo(el.x + i * 6 * s, el.y);
      g.quadraticCurveTo(el.x + i * 8 * s, el.y - 14 * s, el.x + i * 11 * s, el.y - 22 * s);
      g.stroke();
    }
  },
  stonePath(g, el) {
    const s = el.s, rnd = seedOf(el);
    g.fillStyle = el.c;
    for (let i = 0; i < 4; i++) {
      ell(g, el.x + (rnd() * 16 - 8) * s, el.y - i * 17 * s, (20 - i * 2.4) * s, 7.5 * s); g.fill();
    }
  },
  windowBox(g, el) {
    const s = el.s;
    g.fillStyle = '#6d4a33';
    rr(g, el.x - 30 * s, el.y - 46 * s, 60 * s, 46 * s, 4 * s); g.fill();
    g.fillStyle = el.lit === false ? '#3d4a63' : '#ffca6a';
    rr(g, el.x - 24 * s, el.y - 40 * s, 48 * s, 34 * s, 3 * s); g.fill();
    g.strokeStyle = '#6d4a33'; g.lineWidth = 3 * s;
    line(g, el.x, el.y - 40 * s, el.x, el.y - 6 * s);
    line(g, el.x - 24 * s, el.y - 23 * s, el.x + 24 * s, el.y - 23 * s);
    if (el.curtain) {
      g.fillStyle = el.curtain;
      g.beginPath();
      g.moveTo(el.x - 24 * s, el.y - 40 * s);
      g.lineTo(el.x - 6 * s, el.y - 40 * s);
      g.quadraticCurveTo(el.x - 16 * s, el.y - 22 * s, el.x - 24 * s, el.y - 8 * s);
      g.closePath(); g.fill();
      g.beginPath();
      g.moveTo(el.x + 24 * s, el.y - 40 * s);
      g.lineTo(el.x + 6 * s, el.y - 40 * s);
      g.quadraticCurveTo(el.x + 16 * s, el.y - 22 * s, el.x + 24 * s, el.y - 8 * s);
      g.closePath(); g.fill();
    }
    g.fillStyle = '#7a5238';
    g.fillRect(el.x - 32 * s, el.y - 4 * s, 64 * s, 9 * s);
    const cols = el.flowers || ['#e2574c', '#f2d16b', '#b565d8', '#e2574c', '#f2a541'];
    cols.forEach((c, i) => {
      g.fillStyle = '#5d9455';
      circ(g, el.x - 24 * s + i * 12 * s, el.y - 7 * s, 6 * s); g.fill();
      g.fillStyle = c;
      circ(g, el.x - 24 * s + i * 12 * s, el.y - 11 * s, 4.2 * s); g.fill();
    });
  },
};

/** Paint one element; `variant` is the merged element for this picture. */
export function paintElement(g, el, t) {
  const painter = PAINTERS[el.kind];
  if (!painter || el.hide) return;
  painter(g, { s: 1, c: '#888', ...el }, t);
}

/**
 * Paint a whole scene picture into the current transform (panel-local coords).
 * side 0 is the original, side 1 applies every difference element's `alt`.
 * Returns the difference list with panel-local centres and click radii.
 */
export function paintScene(g, scene, side, t) {
  const sky = g.createLinearGradient(0, 0, 0, PANEL_H);
  sky.addColorStop(0, scene.sky[0]);
  sky.addColorStop(0.62, scene.sky[1]);
  sky.addColorStop(1, scene.sky[2] || scene.sky[1]);
  g.fillStyle = sky;
  g.fillRect(0, 0, PANEL_W, PANEL_H);

  if (scene.stars) {
    let h = scene.seed * 2654435761 >>> 0;
    const rnd = () => { h = (h * 1103515245 + 12345) & 0x7fffffff; return h / 0x7fffffff; };
    for (let i = 0; i < scene.stars; i++) {
      const x = rnd() * PANEL_W, y = rnd() * PANEL_H * 0.55;
      g.fillStyle = `rgba(255,250,225,${0.35 + rnd() * 0.6})`;
      circ(g, x, y, 0.9 + rnd() * 1.5); g.fill();
    }
  }

  // Ground / water band with a soft horizon and gentle texture stripes.
  const horizon = scene.horizon ?? 330;
  g.fillStyle = scene.ground;
  g.beginPath();
  g.moveTo(0, horizon);
  g.quadraticCurveTo(PANEL_W * 0.3, horizon - 14, PANEL_W * 0.55, horizon);
  g.quadraticCurveTo(PANEL_W * 0.8, horizon + 10, PANEL_W, horizon - 4);
  g.lineTo(PANEL_W, PANEL_H);
  g.lineTo(0, PANEL_H);
  g.closePath(); g.fill();
  g.fillStyle = 'rgba(255,255,255,0.07)';
  for (let i = 0; i < 5; i++) {
    ell(g, 70 + i * 115, horizon + 26 + (i % 3) * 26, 62, 9); g.fill();
  }
  if (scene.path) {
    g.fillStyle = scene.path;
    g.beginPath();
    g.moveTo(PANEL_W * 0.42, PANEL_H);
    g.quadraticCurveTo(PANEL_W * 0.48, horizon + 40, PANEL_W * 0.5, horizon + 6);
    g.quadraticCurveTo(PANEL_W * 0.54, horizon + 40, PANEL_W * 0.62, PANEL_H);
    g.closePath(); g.fill();
  }

  const diffs = [];
  for (const el of scene.elements) {
    const variant = side === 1 && el.alt ? { ...el, ...el.alt } : el;
    paintElement(g, variant, t);
    if (el.alt) {
      diffs.push({
        x: el.x, y: el.y + (el.cy ?? 0), r: el.r ?? 30,
        label: el.label || 'a small change',
      });
    }
  }
  return diffs;
}

/** The difference list of a scene without painting (for game logic). */
export function sceneDiffs(scene) {
  return scene.elements
    .filter((el) => el.alt)
    .map((el) => ({
      x: el.x, y: el.y + (el.cy ?? 0), r: el.r ?? 30,
      label: el.label || 'a small change',
    }));
}
