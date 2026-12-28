'use strict';
// A drawing surface with real units and y upwards: drag, wheel, pinch, + and -.
// grab(p, reach) may return a function that follows the pointer; without one, dragging moves the picture.
class View {
  constructor(canvas, { draw, grab = () => null, point = () => {}, key = () => false }) {
    Object.assign(this, { canvas, draw, grab, point, key, size: null, zoom: 1, x: 0, y: 0 });
    this.fingers = new Map();
    new ResizeObserver(() => { if (this.whole) this.fit(); else this.paint(); }).observe(canvas);
    const world = (e) => this.world(e.offsetX, e.offsetY), reach = (e) => (e.pointerType === 'mouse' ? 13 : 26) / this.zoom;
    canvas.addEventListener('pointerdown', (e) => {
      if (!this.size || e.button) return;
      canvas.setPointerCapture(e.pointerId);
      this.fingers.set(e.pointerId, [e.offsetX, e.offsetY]);
      if (this.fingers.size > 1) { this.moved = 99; this.follow = null; return; }
      this.moved = 0;
      this.follow = this.grab(world(e), reach(e));
    });
    canvas.addEventListener('pointermove', (e) => {
      const was = this.fingers.get(e.pointerId);
      if (!was) return;
      const now = [e.offsetX, e.offsetY], other = [...this.fingers].find(([id]) => id !== e.pointerId)?.[1];
      this.moved += Math.hypot(now[0] - was[0], now[1] - was[1]);
      this.fingers.set(e.pointerId, now);
      if (other) this.zoomBy(Math.hypot(now[0] - other[0], now[1] - other[1]) / Math.max(1, Math.hypot(was[0] - other[0], was[1] - other[1])), (now[0] + other[0]) / 2, (now[1] + other[1]) / 2);
      else if (this.follow) { if (this.moved > 3) this.follow(world(e)); } else if (this.moved > 5) { this.x -= (now[0] - was[0]) / this.zoom; this.y += (now[1] - was[1]) / this.zoom; this.whole = false; this.paint(); }
    });
    const up = (e) => {
      if (!this.fingers.delete(e.pointerId) || this.fingers.size) return;
      const still = this.moved <= 5;
      this.follow = null;
      if (still && e.type === 'pointerup') this.point(world(e), reach(e));
    };
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('wheel', (e) => { e.preventDefault(); this.zoomBy(Math.exp(-e.deltaY * 0.0015), e.offsetX, e.offsetY); }, { passive: false });
    canvas.addEventListener('keydown', (e) => {
      if (!this.size || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === '+' || e.key === '=') this.zoomBy(1.3);
      else if (e.key === '-') this.zoomBy(1 / 1.3);
      else if (!this.key(e)) return;
      e.preventDefault();
    });
  }
  world(px, py) { return { x: this.x + px / this.zoom, y: this.y + (this.canvas.clientHeight - py) / this.zoom }; }
  at(p) { return [(p.x - this.x) * this.zoom, this.canvas.clientHeight - (p.y - this.y) * this.zoom]; }
  show(size, image) { Object.assign(this, { size, image }); this.fit(); }
  fit() {
    const { clientWidth: w, clientHeight: h } = this.canvas;
    this.whole = true;
    if (!this.size || !w || !h) return;
    this.zoom = this.least = Math.min(w / this.size.w, h / this.size.h);
    this.x = (this.size.w - w / this.zoom) / 2;
    this.y = (this.size.h - h / this.zoom) / 2;
    this.paint();
  }
  zoomBy(by, px = this.canvas.clientWidth / 2, py = this.canvas.clientHeight / 2) {
    const p = this.world(px, py), zoom = Math.max(this.least * 0.8, Math.min(this.least * 12, this.zoom * by));
    this.x = p.x - px / zoom;
    this.y = p.y - (this.canvas.clientHeight - py) / zoom;
    this.zoom = zoom;
    this.whole = false;
    this.paint();
  }
  paint() {
    if (this.waiting) return;
    this.waiting = requestAnimationFrame(() => { this.waiting = 0; this.paintNow(); });
  }
  paintNow() {
    const { canvas } = this, dpr = devicePixelRatio || 1, w = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr);
    if (!w || !h || !this.size) return;
    if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h });
    const c = canvas.getContext('2d'), [x, y] = this.at({ x: 0, y: this.size.h });
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, w, h);
    c.imageSmoothingQuality = 'high';
    if (this.image) c.drawImage(this.image, x, y, this.size.w * this.zoom, this.size.h * this.zoom);
    this.draw(c, (p) => this.at(p), this.zoom);
  }
}

const Draw = {
  TOOL: '#0057d9', TRUE: '#00732f',
  // A line with a white edge, so that it shows on blood as well as on a light wall.
  line(c, colour, path, { wide = 2, dash = [], fill } = {}) {
    c.lineJoin = c.lineCap = 'round';
    for (const [s, w] of [['#fff', wide + 2.5], [colour, wide]]) { c.beginPath(); path(c); c.setLineDash(dash); c.strokeStyle = s; c.lineWidth = w; c.stroke(); }
    c.setLineDash([]);
    if (fill) { c.fillStyle = fill; c.fill(); }
  },
  // e: { x, y, width, length, dir }
  ellipse(c, at, zoom, e, colour, dash) {
    const [x, y] = at(e);
    Draw.line(c, colour, () => c.ellipse(x, y, (e.length / 2) * zoom, (e.width / 2) * zoom, -e.dir * Stain.RAD, 0, 2 * Math.PI), { dash });
  },
  arrow(c, [x, y], dir, colour, size = 24) { // starts at x, y
    const a = -dir * Stain.RAD, p = (u, v) => [x + u * Math.cos(a) - v * Math.sin(a), y + u * Math.sin(a) + v * Math.cos(a)];
    Draw.line(c, colour, () => { c.moveTo(x, y); c.lineTo(...p(size, 0)); c.moveTo(...p(size - 9, -7)); c.lineTo(...p(size, 0)); c.lineTo(...p(size - 9, 7)); }, { wide: 3 });
  },
  dot(c, [x, y], colour, r = 7) { c.beginPath(); c.arc(x, y, r, 0, 2 * Math.PI); c.fillStyle = '#fff'; c.fill(); c.lineWidth = 3; c.strokeStyle = colour; c.stroke(); },

  // Blood in a picture of which 1 unit is k pixels; toPx turns a point around the middle of the stain into pixels.
  blood(c, stain, toPx, k) {
    const trace = () => { c.beginPath(); stain.outline.forEach((p, i) => (i ? c.lineTo(...toPx(p)) : c.moveTo(...toPx(p)))); c.closePath(); };
    const [x, y] = toPx([0, 0]), r = (stain.length / 2) * k, b = (stain.width / 2) * k;
    for (const s of stain.satellites) { const [sx, sy] = toPx([s.x, s.y]); c.beginPath(); c.ellipse(sx, sy, s.rx * k, s.ry * k, -stain.dir * Stain.RAD, 0, 2 * Math.PI); c.fillStyle = '#6a0d10'; c.fill(); }
    const g = c.createRadialGradient(x, y, 0, x, y, r * 1.15);
    g.addColorStop(0, '#8b1417'); g.addColorStop(0.65, '#7c1013'); g.addColorStop(1, '#5a080b');
    trace(); c.fillStyle = g; c.fill();
    c.save(); trace(); c.clip(); c.lineJoin = 'round';
    c.strokeStyle = 'rgba(48,2,6,.42)'; c.lineWidth = b * 0.22; trace(); c.stroke(); // a dried stain is darker along its edge
    c.strokeStyle = 'rgba(40,0,4,.4)'; c.lineWidth = b * 0.09; trace(); c.stroke();
    c.restore();
  },
  // The photo of one stain with a scale, as a picture of 1600 x 1200.
  photo(stain, photo) {
    const W = 1600, H = 1200, k = W / photo.w, rnd = Stain.random(`surface ${photo.seed}`);
    const image = Object.assign(document.createElement('canvas'), { width: W, height: H }), c = image.getContext('2d');
    const [base, grain] = { tile: ['#e9eae6', 5], paint: ['#ddd8c9', 15], wood: ['#c9a878', 12] }[photo.surface];
    c.fillStyle = base; c.fillRect(0, 0, W, H);
    if (photo.surface === 'wood') for (let i = 0; i < 90; i++) {
      const y = rnd() * H, w = rnd.between(1, 9), bend = rnd.between(-26, 26);
      c.strokeStyle = `rgba(96,58,22,${rnd.between(0.05, 0.22)})`; c.lineWidth = w;
      c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(W * 0.3, y + bend, W * 0.7, y - bend, W, y + bend / 2); c.stroke();
    }
    Draw.blood(c, stain, ([x, y]) => [(photo.x + x) * k, H - (photo.y + y) * k], k);
    const light = c.createLinearGradient(0, 0, W, H * rnd.between(-0.4, 1)); // lamp from one side
    light.addColorStop(0, `rgba(255,255,255,${0.06 * stain.level})`); light.addColorStop(1, `rgba(0,0,0,${0.07 * stain.level})`);
    c.fillStyle = light; c.fillRect(0, 0, W, H);
    const data = c.getImageData(0, 0, W, H), d = data.data;
    for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) { // grain in blocks of 2 x 2
      const n = (rnd() + rnd() - 1) * grain;
      for (const i of [y * W + x, y * W + x + 1, (y + 1) * W + x, (y + 1) * W + x + 1]) { d[i * 4] += n; d[i * 4 + 1] += n; d[i * 4 + 2] += n; }
    }
    c.putImageData(data, 0, 0);
    // The scale: every small step is 1 mm.
    const mm = Math.floor((photo.w * 0.8) / (photo.w > 12 ? 5 : 1)) * (photo.w > 12 ? 5 : 1), x0 = photo.w * 0.05 * k, y0 = H * 0.86, big = photo.w > 60 ? 10 : photo.w > 12 ? 5 : 1;
    c.fillStyle = '#fff'; c.fillRect(x0 - 24, y0, mm * k + 124, H * 0.115);
    c.fillStyle = '#111';
    for (let i = 0; i < mm; i += big) if ((i / big) % 2 === 0) c.fillRect(x0 + i * k, y0 + 100, Math.min(big, mm - i) * k, 22);
    c.lineWidth = 2; c.strokeStyle = '#111'; c.strokeRect(x0, y0 + 100, mm * k, 22);
    c.font = '600 32px Arial,sans-serif'; c.textAlign = 'center';
    for (let i = 0; i <= mm; i++) { const long = i % big === 0; c.fillRect(x0 + i * k - (long ? 1.5 : 1), y0, long ? 3 : 2, long ? 40 : 22); if (long) c.fillText(i, x0 + i * k, y0 + 74); }
    c.textAlign = 'left'; c.fillText('mm', x0 + mm * k + 28, y0 + 74);
    return image;
  },
};
Object.assign(globalThis, { View, Draw });
