'use strict';
// Minimal SVG -> PNG rasteriser for the share card.
// Covers the exact subset the sticker generator emits: rect / path / polygon with
// solid or linear-gradient fills, rounded-rect and segment strokes, clipPath rects,
// nested <svg> with viewBox, and the transform subset (translate/scale/skew/matrix).
// Text is never drawn here: the site turns text into glyph outlines before calling.
const zlib = require('node:zlib');

// ---------------- PNG ----------------
let CRCT = null;
function crc32(buf) {
  if (!CRCT) { CRCT = new Int32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; CRCT[n] = c; } }
  let c = -1; for (let i = 0; i < buf.length; i++) c = CRCT[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length, 0);
  const t = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(Buffer.concat([t, data])), 0);
  return Buffer.concat([len, t, data, crc]);
}
function encodePng(w, h, rgba) {
  const stride = w * 4;
  const raw = Buffer.alloc((stride + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (stride + 1)] = 0; rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride); }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0)),
  ]);
}

// ---------------- XML ----------------
function parseXml(src) {
  const root = { tag: 'root', attrs: {}, children: [] };
  const stack = [root];
  const re = /<(\/?)([A-Za-z][\w:-]*)((?:\s+[\w:.-]+="[^"]*")*)\s*(\/?)>/g;
  let m;
  while ((m = re.exec(src))) {
    const [, close, tag, rawAttrs, selfClose] = m;
    if (close) { if (stack.length > 1) stack.pop(); continue; }
    const attrs = {};
    const ar = /([\w:.-]+)="([^"]*)"/g; let a;
    while ((a = ar.exec(rawAttrs))) if (!(a[1] in attrs)) attrs[a[1]] = a[2];
    const node = { tag, attrs, children: [] };
    stack[stack.length - 1].children.push(node);
    if (!selfClose) stack.push(node);
  }
  return root;
}

// ---------------- matrices ----------------
const IDENT = [1, 0, 0, 1, 0, 0];
const mul = (m, n) => [
  m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1],
  m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
const apply = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
function invert(m) {
  const det = m[0] * m[3] - m[1] * m[2];
  if (!det) return IDENT;
  const a = m[3] / det, b = -m[1] / det, c = -m[2] / det, d = m[0] / det;
  return [a, b, c, d, -(a * m[4] + c * m[5]), -(b * m[4] + d * m[5])];
}
const scaleOf = m => Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2])) || 1;
function parseTransform(s) {
  let m = IDENT;
  const re = /(translate|scale|skewX|skewY|matrix|rotate)\(([^)]*)\)/g; let t;
  while ((t = re.exec(s))) {
    const a = t[2].split(/[\s,]+/).filter(Boolean).map(Number);
    let n = IDENT;
    if (t[1] === 'translate') n = [1, 0, 0, 1, a[0] || 0, a[1] || 0];
    else if (t[1] === 'scale') n = [a[0], 0, 0, a[1] === undefined ? a[0] : a[1], 0, 0];
    else if (t[1] === 'skewX') n = [1, 0, Math.tan(a[0] * Math.PI / 180), 1, 0, 0];
    else if (t[1] === 'skewY') n = [1, Math.tan(a[0] * Math.PI / 180), 0, 1, 0, 0];
    else if (t[1] === 'rotate') {
      const r = (a[0] || 0) * Math.PI / 180, cs = Math.cos(r), sn = Math.sin(r);
      n = [cs, sn, -sn, cs, a[1] || 0, a[2] || 0];
      if (a[1] || a[2]) n = mul(mul([1, 0, 0, 1, a[1] || 0, a[2] || 0], [cs, sn, -sn, cs, 0, 0]), [1, 0, 0, 1, -(a[1] || 0), -(a[2] || 0)]);
    } else n = a;
    m = mul(m, n);
  }
  return m;
}

// ---------------- paths ----------------
function parsePath(d) {
  const tok = String(d).match(/[MmLlHhVvCcSsQqTtAaZz]|-?\d*\.?\d+(?:[eE][-+]?\d+)?/g) || [];
  const seg = []; let i = 0, x = 0, y = 0, sx = 0, sy = 0, px = 0, py = 0, cmd = '';
  const f = () => parseFloat(tok[i++]);
  const more = () => i < tok.length && !/^[A-Za-z]$/.test(tok[i]);
  while (i < tok.length) {
    if (/^[A-Za-z]$/.test(tok[i])) cmd = tok[i++];
    const rel = cmd === cmd.toLowerCase(), C = cmd.toUpperCase();
    if (C === 'M') {
      x = f() + (rel ? x : 0); y = f() + (rel ? y : 0); sx = x; sy = y;
      seg.push(['M', x, y]); cmd = rel ? 'l' : 'L';
      while (more()) { x = f() + (rel ? x : 0); y = f() + (rel ? y : 0); seg.push(['L', x, y]); }
    } else if (C === 'L') { x = f() + (rel ? x : 0); y = f() + (rel ? y : 0); seg.push(['L', x, y]); }
    else if (C === 'H') { x = f() + (rel ? x : 0); seg.push(['L', x, y]); }
    else if (C === 'V') { y = f() + (rel ? y : 0); seg.push(['L', x, y]); }
    else if (C === 'C') {
      let x1 = f(), y1 = f(), x2 = f(), y2 = f(), x3 = f(), y3 = f();
      if (rel) { x1 += x; y1 += y; x2 += x; y2 += y; x3 += x; y3 += y; }
      seg.push(['C', x1, y1, x2, y2, x3, y3]); px = x2; py = y2; x = x3; y = y3;
    } else if (C === 'S') {
      let x2 = f(), y2 = f(), x3 = f(), y3 = f();
      if (rel) { x2 += x; y2 += y; x3 += x; y3 += y; }
      const x1 = 2 * x - px, y1 = 2 * y - py;
      seg.push(['C', x1, y1, x2, y2, x3, y3]); px = x2; py = y2; x = x3; y = y3;
    } else if (C === 'Q') {
      let qx = f(), qy = f(), x3 = f(), y3 = f();
      if (rel) { qx += x; qy += y; x3 += x; y3 += y; }
      seg.push(['C', x + 2 / 3 * (qx - x), y + 2 / 3 * (qy - y), x3 + 2 / 3 * (qx - x3), y3 + 2 / 3 * (qy - y3), x3, y3]);
      px = qx; py = qy; x = x3; y = y3;
    } else if (C === 'T') {
      let x3 = f(), y3 = f();
      if (rel) { x3 += x; y3 += y; }
      const qx = 2 * x - px, qy = 2 * y - py;
      seg.push(['C', x + 2 / 3 * (qx - x), y + 2 / 3 * (qy - y), x3 + 2 / 3 * (qx - x3), y3 + 2 / 3 * (qy - y3), x3, y3]);
      px = qx; py = qy; x = x3; y = y3;
    } else if (C === 'A') { f(); f(); f(); f(); f(); x = f() + (rel ? x : 0); y = f() + (rel ? y : 0); seg.push(['L', x, y]); }
    else if (C === 'Z') { seg.push(['Z']); x = sx; y = sy; }
    else break;
  }
  return seg;
}
function flatten(segs, scale) {
  const polys = []; let cur = null, x = 0, y = 0, sx = 0, sy = 0;
  const push = (px2, py2) => { if (!cur) { cur = []; polys.push(cur); } cur.push([px2, py2]); };
  for (const s of segs) {
    if (s[0] === 'M') { cur = null; x = s[1]; y = s[2]; sx = x; sy = y; push(x, y); }
    else if (s[0] === 'L') { x = s[1]; y = s[2]; push(x, y); }
    else if (s[0] === 'C') {
      const len = Math.hypot(s[1] - x, s[2] - y) + Math.hypot(s[3] - s[1], s[4] - s[2]) + Math.hypot(s[5] - s[3], s[6] - s[4]);
      const n = Math.max(3, Math.min(48, Math.ceil(len * scale / 5)));
      for (let k = 1; k <= n; k++) {
        const t = k / n, mt = 1 - t;
        push(mt * mt * mt * x + 3 * mt * mt * t * s[1] + 3 * mt * t * t * s[3] + t * t * t * s[5],
          mt * mt * mt * y + 3 * mt * mt * t * s[2] + 3 * mt * t * t * s[4] + t * t * t * s[6]);
      }
      x = s[5]; y = s[6];
    } else if (s[0] === 'Z') { x = sx; y = sy; if (cur) cur.closed = true; cur = null; }
  }
  return polys.filter(p => p.length > 1);
}
const K = 0.5522847498;
function roundRect(x, y, w, h, r, cw) {
  r = Math.max(0, Math.min(r, w / 2, h / 2)); const k = r * K;
  const pts = [];
  const add = (px2, py2) => pts.push([px2, py2]);
  const arc = (cx, cy, a0) => { for (let i = 0; i <= 6; i++) { const a = a0 + i * Math.PI / 12; add(cx + r * Math.cos(a), cy + r * Math.sin(a)); } };
  add(x + r, y); add(x + w - r, y); arc(x + w - r, y + r, -Math.PI / 2);
  add(x + w, y + h - r); arc(x + w - r, y + h - r, 0);
  add(x + r, y + h); arc(x + r, y + h - r, Math.PI / 2);
  add(x, y + r); arc(x + r, y + r, Math.PI);
  if (cw === -1) pts.reverse();
  return pts;
}

// ---------------- embedded images (PNG only) ----------------
function decodePng(buf) {
  let p = 8, w = 0, h = 0, bd = 0, ct = 0;
  const idat = [];
  while (p + 8 <= buf.length) {
    const len = buf.readUInt32BE(p);
    const type = buf.toString('ascii', p + 4, p + 8);
    const data = buf.subarray(p + 8, p + 8 + len);
    if (type === 'IHDR') { w = data.readUInt32BE(0); h = data.readUInt32BE(4); bd = data[8]; ct = data[9]; }
    else if (type === 'IDAT') idat.push(data);
    else if (type === 'IEND') break;
    p += 12 + len;
  }
  if (bd !== 8 || (ct !== 2 && ct !== 6)) return null;
  const bpp = ct === 6 ? 4 : 3;
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const stride = w * bpp;
  const out = Buffer.alloc(stride * h);
  let q = 0;
  for (let y = 0; y < h; y++) {
    const ft = raw[q++];
    const row = raw.subarray(q, q + stride); q += stride;
    const cur = out.subarray(y * stride, (y + 1) * stride);
    const prev = y ? out.subarray((y - 1) * stride, y * stride) : null;
    for (let i = 0; i < stride; i++) {
      const a = i >= bpp ? cur[i - bpp] : 0;
      const b = prev ? prev[i] : 0;
      const c = (prev && i >= bpp) ? prev[i - bpp] : 0;
      let v = row[i];
      if (ft === 1) v += a;
      else if (ft === 2) v += b;
      else if (ft === 3) v += ((a + b) >> 1);
      else if (ft === 4) { const pp = a + b - c, pa = Math.abs(pp - a), pb = Math.abs(pp - b), pc = Math.abs(pp - c); v += (pa <= pb && pa <= pc) ? a : (pb <= pc ? b : c); }
      cur[i] = v & 255;
    }
  }
  return { w, h, bpp, data: out };
}
const IMG_CACHE = new Map();
function getImage(href) {
  const m = /^data:image\/png;base64,(.+)$/.exec(href || '');
  if (!m) return null;
  const key = href.length + ':' + href.slice(-40);
  if (IMG_CACHE.has(key)) return IMG_CACHE.get(key);
  let img = null;
  try { img = decodePng(Buffer.from(m[1], 'base64')); } catch (e) { img = null; }
  if (IMG_CACHE.size > 60) IMG_CACHE.clear();
  IMG_CACHE.set(key, img);
  return img;
}

// ---------------- paint ----------------
function hex2rgb(c) {
  if (/^#[0-9a-fA-F]{3}$/.test(c)) c = '#' + [...c.slice(1)].map(x => x + x).join('');
  const n = parseInt(c.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function render(svg, W, H, ss) {
  ss = ss || 2;
  const doc = parseXml(svg);
  const grads = {}, clips = {};
  (function walk(n) {
    for (const ch of n.children) {
      if (ch.tag === 'linearGradient') {
        const stops = ch.children.filter(s => s.tag === 'stop').map(s => ({ o: parseFloat(s.attrs.offset || 0), c: hex2rgb(s.attrs['stop-color'] || '#000') }));
        grads[ch.attrs.id] = { x1: +(ch.attrs.x1 || 0), y1: +(ch.attrs.y1 || 0), x2: ch.attrs.x2 === undefined ? 1 : +ch.attrs.x2, y2: +(ch.attrs.y2 || 0), stops };
      } else if (ch.tag === 'clipPath') {
        clips[ch.attrs.id] = ch.children.filter(c => c.tag === 'rect').map(c => ({
          x: +(c.attrs.x || 0), y: +(c.attrs.y || 0), w: +(c.attrs.width || 0), h: +(c.attrs.height || 0), r: +(c.attrs.rx || 0),
        }));
      }
      walk(ch);
    }
  })(doc);

  const cw = W * ss, chh = H * ss;
  const cv = new Float32Array(cw * chh * 3);
  const maskBuf = {};

  function getMask(w, h) {
    const key = w * 100000 + h;
    if (!maskBuf[key] || maskBuf[key].length < w * h) maskBuf[key] = new Uint8Array(w * h);
    const m = maskBuf[key]; m.fill(0, 0, w * h); return m;
  }

  function fillPolys(polys, bbox, mask) {
    const { x0, y0, w, h } = bbox;
    const edges = [];
    for (const p of polys) {
      for (let i = 0; i < p.length; i++) {
        const a = p[i], b = p[(i + 1) % p.length];
        if (a[1] !== b[1]) edges.push(a[0], a[1], b[0], b[1]);
      }
    }
    const xs = [];
    for (let py = 0; py < h; py++) {
      const sy = y0 + py + 0.5;
      xs.length = 0;
      for (let e = 0; e < edges.length; e += 4) {
        const ax = edges[e], ay = edges[e + 1], bx = edges[e + 2], by = edges[e + 3];
        if ((ay <= sy && by > sy) || (by <= sy && ay > sy)) {
          const t = (sy - ay) / (by - ay);
          xs.push(ax + (bx - ax) * t, ay < by ? 1 : -1);
        }
      }
      if (!xs.length) continue;
      // insertion sort pairs by x
      const n = xs.length / 2;
      for (let i = 1; i < n; i++) {
        const X = xs[i * 2], D = xs[i * 2 + 1]; let j = i - 1;
        while (j >= 0 && xs[j * 2] > X) { xs[(j + 1) * 2] = xs[j * 2]; xs[(j + 1) * 2 + 1] = xs[j * 2 + 1]; j--; }
        xs[(j + 1) * 2] = X; xs[(j + 1) * 2 + 1] = D;
      }
      let wind = 0, startX = 0;
      for (let i = 0; i < n; i++) {
        const prev = wind; wind += xs[i * 2 + 1];
        if (prev === 0 && wind !== 0) { startX = xs[i * 2]; continue; }
        if (prev !== 0 && wind === 0) {
          let a = Math.round(startX - x0), b = Math.round(xs[i * 2] - x0);
          if (a < 0) a = 0; if (b > w) b = w;
          const row = py * w;
          for (let px = a; px < b; px++) mask[row + px] = 255;
        }
      }
    }
  }

  function colorFn(fill, mtx, localBox) {
    if (!fill || fill === 'none') return null;
    const g = /^url\(#([\w-]+)\)$/.exec(fill);
    if (!g) { const c = hex2rgb(fill); return () => c; }
    const gr = grads[g[1]]; if (!gr) return () => [0, 0, 0];
    const inv = invert(mtx);
    const [bx, by, bw, bh] = localBox;
    const dx = gr.x2 - gr.x1, dy = gr.y2 - gr.y1, len2 = dx * dx + dy * dy || 1;
    const stops = gr.stops.slice().sort((a, b) => a.o - b.o);
    return (px, py) => {
      const [lx, ly] = apply(inv, px, py);
      const u = bw ? (lx - bx) / bw : 0, v = bh ? (ly - by) / bh : 0;
      let t = ((u - gr.x1) * dx + (v - gr.y1) * dy) / len2;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      if (!stops.length) return [0, 0, 0];
      let s0 = stops[0], s1 = stops[stops.length - 1];
      for (let i = 0; i < stops.length - 1; i++) if (t >= stops[i].o && t <= stops[i + 1].o) { s0 = stops[i]; s1 = stops[i + 1]; break; }
      const span = (s1.o - s0.o) || 1, f = Math.max(0, Math.min(1, (t - s0.o) / span));
      return [s0.c[0] + (s1.c[0] - s0.c[0]) * f, s0.c[1] + (s1.c[1] - s0.c[1]) * f, s0.c[2] + (s1.c[2] - s0.c[2]) * f];
    };
  }

  function draw(polysLocal, mtx, paint, clip, opacity) {
    if (!polysLocal.length) return;
    let lx0 = Infinity, ly0 = Infinity, lx1 = -Infinity, ly1 = -Infinity;
    for (const p of polysLocal) for (const pt of p) { if (pt[0] < lx0) lx0 = pt[0]; if (pt[0] > lx1) lx1 = pt[0]; if (pt[1] < ly0) ly0 = pt[1]; if (pt[1] > ly1) ly1 = pt[1]; }
    const dev = polysLocal.map(p => p.map(([x, y]) => apply(mtx, x, y)));
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const p of dev) for (const pt of p) { if (pt[0] < x0) x0 = pt[0]; if (pt[0] > x1) x1 = pt[0]; if (pt[1] < y0) y0 = pt[1]; if (pt[1] > y1) y1 = pt[1]; }
    const bx0 = Math.max(0, Math.floor(x0)), by0 = Math.max(0, Math.floor(y0));
    const bx1 = Math.min(cw, Math.ceil(x1) + 1), by1 = Math.min(chh, Math.ceil(y1) + 1);
    const w = bx1 - bx0, h = by1 - by0;
    if (w <= 0 || h <= 0) return;
    const mask = getMask(w, h);
    fillPolys(dev, { x0: bx0, y0: by0, w, h }, mask);
    const col = colorFn(paint, mtx, [lx0, ly0, lx1 - lx0, ly1 - ly0]);
    if (!col) return;
    const op = opacity == null ? 1 : opacity;
    for (let py = 0; py < h; py++) {
      const cy = by0 + py;
      for (let px = 0; px < w; px++) {
        let a = mask[py * w + px]; if (!a) continue;
        if (clip) {
          const cx2 = bx0 + px - clip.x0, cy2 = cy - clip.y0;
          if (cx2 < 0 || cy2 < 0 || cx2 >= clip.w || cy2 >= clip.h) continue;
          a = (a * clip.mask[cy2 * clip.w + cx2]) / 255; if (a < 1) continue;
        }
        if (op !== 1) a *= op;
        const c = col(bx0 + px, cy);
        const i = (cy * cw + bx0 + px) * 3, ia = 1 - a / 255;
        cv[i] = c[0] + (cv[i] - c[0]) * ia;
        cv[i + 1] = c[1] + (cv[i + 1] - c[1]) * ia;
        cv[i + 2] = c[2] + (cv[i + 2] - c[2]) * ia;
      }
    }
  }

  function strokeQuads(polysDev, sw) {
    const out = [];
    for (const p of polysDev) {
      const last = p.closed ? p.length : p.length - 1;
      for (let i = 0; i < last; i++) {
        const a = p[i], b = p[(i + 1) % p.length];
        const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy);
        if (!len) continue;
        const nx = -dy / len * sw / 2, ny = dx / len * sw / 2;
        out.push([[a[0] + nx, a[1] + ny], [b[0] + nx, b[1] + ny], [b[0] - nx, b[1] - ny], [a[0] - nx, a[1] - ny]]);
      }
    }
    return out;
  }

  function clipMaskFor(id, mtx) {
    const rects = clips[id]; if (!rects) return null;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    const devs = rects.map(r => roundRect(r.x, r.y, r.w, r.h, r.r).map(([x, y]) => apply(mtx, x, y)));
    for (const p of devs) for (const pt of p) { if (pt[0] < x0) x0 = pt[0]; if (pt[0] > x1) x1 = pt[0]; if (pt[1] < y0) y0 = pt[1]; if (pt[1] > y1) y1 = pt[1]; }
    const bx0 = Math.max(0, Math.floor(x0)), by0 = Math.max(0, Math.floor(y0));
    const bx1 = Math.min(cw, Math.ceil(x1) + 1), by1 = Math.min(chh, Math.ceil(y1) + 1);
    const w = bx1 - bx0, h = by1 - by0;
    if (w <= 0 || h <= 0) return null;
    const mask = new Uint8Array(w * h);
    fillPolys(devs, { x0: bx0, y0: by0, w, h }, mask);
    return { x0: bx0, y0: by0, w, h, mask };
  }

  function drawImageNode(node, mtx, opacity) {
    const img = getImage(node.attrs.href || node.attrs['xlink:href'] || '');
    if (!img) return;
    const x = +(node.attrs.x || 0), y = +(node.attrs.y || 0);
    const w = node.attrs.width === undefined ? img.w : parseFloat(node.attrs.width);
    const hh = node.attrs.height === undefined ? img.h : parseFloat(node.attrs.height);
    if (!(w > 0) || !(hh > 0)) return;
    const corners = [[x, y], [x + w, y], [x + w, y + hh], [x, y + hh]].map(([a, b]) => apply(mtx, a, b));
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const [a, b] of corners) { if (a < x0) x0 = a; if (a > x1) x1 = a; if (b < y0) y0 = b; if (b > y1) y1 = b; }
    const bx0 = Math.max(0, Math.floor(x0)), by0 = Math.max(0, Math.floor(y0));
    const bx1 = Math.min(cw, Math.ceil(x1) + 1), by1 = Math.min(chh, Math.ceil(y1) + 1);
    if (bx1 <= bx0 || by1 <= by0) return;
    const inv = invert(mtx);
    const op = opacity == null ? 1 : opacity;
    for (let py = by0; py < by1; py++) for (let px = bx0; px < bx1; px++) {
      const [lx, ly] = apply(inv, px + 0.5, py + 0.5);
      if (lx < x || lx > x + w || ly < y || ly > y + hh) continue;
      const u = (lx - x) / w * img.w - 0.5, v = (ly - y) / hh * img.h - 0.5;
      const u0 = Math.floor(u), v0 = Math.floor(v), fu = u - u0, fv = v - v0;
      let r = 0, g = 0, b = 0, a = 0;
      for (let dv = 0; dv < 2; dv++) for (let du = 0; du < 2; du++) {
        const sx = Math.min(img.w - 1, Math.max(0, u0 + du)), sy = Math.min(img.h - 1, Math.max(0, v0 + dv));
        const wgt = (du ? fu : 1 - fu) * (dv ? fv : 1 - fv);
        const i = (sy * img.w + sx) * img.bpp;
        const al = img.bpp === 4 ? img.data[i + 3] / 255 : 1;
        r += img.data[i] * wgt * al; g += img.data[i + 1] * wgt * al; b += img.data[i + 2] * wgt * al; a += wgt * al;
      }
      if (a <= 0.001) continue;
      const alpha = a * op;
      const o = (py * cw + px) * 3, ia = 1 - alpha;
      cv[o] = r / a + cv[o] * ia;
      cv[o + 1] = g / a + cv[o + 1] * ia;
      cv[o + 2] = b / a + cv[o + 2] * ia;
    }
  }

  function nodeMatrix(node, parent) {
    let m = parent;
    if (node.attrs.transform) m = mul(m, parseTransform(node.attrs.transform));
    if (node.tag === 'svg' && node.attrs.viewBox) {
      const vb = node.attrs.viewBox.split(/[\s,]+/).map(Number);
      const x = +(node.attrs.x || 0), y = +(node.attrs.y || 0);
      const w = node.attrs.width === undefined ? vb[2] : parseFloat(node.attrs.width);
      const h = node.attrs.height === undefined ? vb[3] : parseFloat(node.attrs.height);
      const sx = w / (vb[2] || 1), sy = h / (vb[3] || 1);
      m = mul(m, [sx, 0, 0, sy, x - vb[0] * sx, y - vb[1] * sy]);
    }
    return m;
  }

  function paintOf(node, inherited) {
    return node.attrs.fill === undefined ? inherited : node.attrs.fill;
  }

  function renderNode(node, mtx, fill, clip, opacity) {
    if (node.tag === 'defs' || node.tag === 'linearGradient' || node.tag === 'clipPath' || node.tag === 'stop' || node.tag === 'title') return;
    if (node.tag === 'text') return;
    if (node.tag === 'image') { drawImageNode(node, nodeMatrix(node, mtx), opacity); return; }
    const m = nodeMatrix(node, mtx);
    let cl = clip;
    if (node.attrs['clip-path']) {
      const id = (node.attrs['clip-path'].match(/#([\w-]+)/) || [])[1];
      const cm = clipMaskFor(id, m);
      if (cm) cl = cm;
    }
    const f = paintOf(node, fill);
    const op = node.attrs.opacity === undefined ? opacity : opacity * parseFloat(node.attrs.opacity);
    if (node.tag === 'rect') {
      const x = +(node.attrs.x || 0), y = +(node.attrs.y || 0), w = +(node.attrs.width || 0), h = +(node.attrs.height || 0);
      const r = +(node.attrs.rx || node.attrs.ry || 0);
      if (f && f !== 'none') draw([roundRect(x, y, w, h, r)], m, f, cl, op);
      const st = node.attrs.stroke, sw = +(node.attrs['stroke-width'] || 1);
      if (st && st !== 'none') {
        const half = sw / 2;
        const outer = roundRect(x - half, y - half, w + sw, h + sw, r + half);
        const inner = roundRect(x + half, y + half, w - sw, h - sw, Math.max(0, r - half), -1);
        draw([outer, inner], m, st, cl, op);
      }
    } else if (node.tag === 'path') {
      const polys = flatten(parsePath(node.attrs.d || ''), scaleOf(m));
      if (f && f !== 'none') draw(polys, m, f, cl, op);
      const st = node.attrs.stroke, sw = +(node.attrs['stroke-width'] || 1);
      if (st && st !== 'none' && polys.length) {
        const dev = polys.map(p => { const q = p.map(([x, y]) => apply(m, x, y)); q.closed = p.closed; return q; });
        const quads = strokeQuads(dev, sw * scaleOf(m));
        // quads are already in device space
        const inv = invert(m);
        const local = quads.map(q => q.map(([x, y]) => apply(inv, x, y)));
        draw(local, m, st, cl, op);
      }
    } else if (node.tag === 'polygon') {
      const nums = (node.attrs.points || '').trim().split(/[\s,]+/).map(Number);
      const pts = []; for (let i = 0; i + 1 < nums.length; i += 2) pts.push([nums[i], nums[i + 1]]);
      if (f && f !== 'none') draw([pts], m, f, cl, op);
      const st = node.attrs.stroke, sw = +(node.attrs['stroke-width'] || 1);
      if (st && st !== 'none') {
        const dq = pts.map(([x, y]) => apply(m, x, y)); dq.closed = true;
        const dev = [dq];
        const inv = invert(m);
        const local = strokeQuads(dev, sw * scaleOf(m)).map(q => q.map(([x, y]) => apply(inv, x, y)));
        draw(local, m, st, cl, op);
      }
    } else if (node.tag === 'g' || node.tag === 'svg' || node.tag === 'root') {
      for (const ch of node.children) renderNode(ch, m, f, cl, op);
    }
  }

  const rootSvg = doc.children.find(c => c.tag === 'svg') || doc;
  const base = [ss, 0, 0, ss, 0, 0];
  renderNode(rootSvg, base, '#000000', null, 1);

  // downsample to target size
  const out = Buffer.alloc(W * H * 4);
  const n = ss * ss;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let r = 0, g = 0, b = 0;
    for (let dy = 0; dy < ss; dy++) for (let dx = 0; dx < ss; dx++) {
      const i = ((y * ss + dy) * cw + (x * ss + dx)) * 3;
      r += cv[i]; g += cv[i + 1]; b += cv[i + 2];
    }
    const o = (y * W + x) * 4;
    out[o] = Math.round(r / n); out[o + 1] = Math.round(g / n); out[o + 2] = Math.round(b / n); out[o + 3] = 255;
  }
  return out;
}

function svgToPng(svg, W, H, ss) {
  return encodePng(W, H, render(svg, W, H, ss));
}

module.exports = { svgToPng, render, encodePng };
