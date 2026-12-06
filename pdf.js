'use strict';
// Minimal vector SVG -> PDF converter, built for the exact element subset the
// Backfire Stars sticker SVG uses (rect, path, polygon, g, nested svg, defs with
// linearGradient + clipPath, occasional fallback text). No dependencies.
// Coordinates are transformed to SVG root space during parse; one global
// matrix maps root space to the PDF page (y-flip + scale + centering).

const PT = 72 / 25.4; // PDF points per mm

function mul(m, n) { // m ∘ n (n applied to points first)
  return [
    m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1],
    m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3],
    m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
}
function apply(m, x, y) { return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]; }
function parseTransform(s) {
  let m = [1, 0, 0, 1, 0, 0];
  const re = /(translate|scale|skewX|skewY|matrix)\(([^)]*)\)/g; let t;
  while ((t = re.exec(s))) {
    const a = t[2].split(/[\s,]+/).filter(Boolean).map(Number);
    let n = [1, 0, 0, 1, 0, 0];
    if (t[1] === 'translate') n = [1, 0, 0, 1, a[0] || 0, a[1] || 0];
    else if (t[1] === 'scale') n = [a[0], 0, 0, a[1] === undefined ? a[0] : a[1], 0, 0];
    else if (t[1] === 'skewX') n = [1, 0, Math.tan(a[0] * Math.PI / 180), 1, 0, 0];
    else if (t[1] === 'skewY') n = [1, Math.tan(a[0] * Math.PI / 180), 0, 1, 0, 0];
    else n = a;
    m = mul(m, n);
  }
  return m;
}
const num = v => { const s = (+v).toFixed(2); return s.replace(/\.?0+$/, '') || '0'; };
function hexCol(c) { if (/^#[0-9a-fA-F]{3}$/.test(c)) c = '#' + [...c.slice(1)].map(x => x + x).join(''); const n = parseInt(c.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; }

// SVG path data -> array of absolute segments: M/L/C/Z (H,V,Q converted)
function parsePath(d) {
  const tok = d.match(/[MmLlHhVvCcQqZz]|-?\d*\.?\d+(?:e-?\d+)?/g) || [];
  const seg = []; let i = 0, x = 0, y = 0, sx = 0, sy = 0, cmd = '';
  const f = () => parseFloat(tok[i++]);
  while (i < tok.length) {
    if (/^[A-Za-z]$/.test(tok[i])) { cmd = tok[i++]; }
    const rel = cmd === cmd.toLowerCase(); const C = cmd.toUpperCase();
    if (C === 'M') { x = f() + (rel ? x : 0); y = f() + (rel ? y : 0); sx = x; sy = y; seg.push(['M', x, y]); cmd = rel ? 'l' : 'L'; }
    else if (C === 'L') { x = f() + (rel ? x : 0); y = f() + (rel ? y : 0); seg.push(['L', x, y]); }
    else if (C === 'H') { x = f() + (rel ? x : 0); seg.push(['L', x, y]); }
    else if (C === 'V') { y = f() + (rel ? y : 0); seg.push(['L', x, y]); }
    else if (C === 'C') { let x1 = f(), y1 = f(), x2 = f(), y2 = f(), x3 = f(), y3 = f(); if (rel) { x1 += x; y1 += y; x2 += x; y2 += y; x3 += x; y3 += y; } seg.push(['C', x1, y1, x2, y2, x3, y3]); x = x3; y = y3; }
    else if (C === 'Q') { let qx = f(), qy = f(), x3 = f(), y3 = f(); if (rel) { qx += x; qy += y; x3 += x; y3 += y; } seg.push(['C', x + 2 / 3 * (qx - x), y + 2 / 3 * (qy - y), x3 + 2 / 3 * (qx - x3), y3 + 2 / 3 * (qy - y3), x3, y3]); x = x3; y = y3; }
    else if (C === 'Z') { seg.push(['Z']); x = sx; y = sy; }
    else break;
  }
  return seg;
}
function segsToPdf(seg, m) {
  let out = '';
  for (const s of seg) {
    if (s[0] === 'M') { const [x, y] = apply(m, s[1], s[2]); out += `${num(x)} ${num(y)} m `; }
    else if (s[0] === 'L') { const [x, y] = apply(m, s[1], s[2]); out += `${num(x)} ${num(y)} l `; }
    else if (s[0] === 'C') { const [x1, y1] = apply(m, s[1], s[2]), [x2, y2] = apply(m, s[3], s[4]), [x3, y3] = apply(m, s[5], s[6]); out += `${num(x1)} ${num(y1)} ${num(x2)} ${num(y2)} ${num(x3)} ${num(y3)} c `; }
    else out += 'h ';
  }
  return out;
}
const K = 0.5522847498;
function roundedRectSegs(x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2); const k = r * K;
  return [['M', x + r, y], ['L', x + w - r, y], ['C', x + w - r + k, y, x + w, y + r - k, x + w, y + r],
    ['L', x + w, y + h - r], ['C', x + w, y + h - r + k, x + w - r + k, y + h, x + w - r, y + h],
    ['L', x + r, y + h], ['C', x + r - k, y + h, x, y + h - r + k, x, y + h - r],
    ['L', x, y + r], ['C', x, y + r - k, x + r - k, y, x + r, y], ['Z']];
}
function bbox(seg, m) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const s of seg) for (let i = 1; i + 1 < s.length; i += 2) { const [x, y] = apply(m, s[i], s[i + 1]); x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  return [x0, y0, x1 - x0, y1 - y0];
}
const escPdf = s => s.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)').replace(/[^\x20-\x7e]/g, '?');

// Converts the sticker SVG string to PDF page content (root-space ops) + shading defs.
function svgToOps(svg) {
  const defs = { gradients: {}, clips: {} };
  // register defs
  const defRe = /<(linearGradient|clipPath)\b([^>]*)>([\s\S]*?)<\/\1>/g; let dm;
  while ((dm = defRe.exec(svg))) {
    const at = Object.fromEntries([...dm[2].matchAll(/([\w:-]+)="([^"]*)"/g)].map(x => [x[1], x[2]]));
    if (dm[1] === 'linearGradient') {
      const stops = [...dm[3].matchAll(/<stop\b([^>]*)\/?>/g)].map(s => { const a = Object.fromEntries([...s[1].matchAll(/([\w:-]+)="([^"]*)"/g)].map(x => [x[1], x[2]])); return { off: parseFloat(a.offset), col: hexCol(a['stop-color'] || '#000') }; });
      defs.gradients[at.id] = { x1: +at.x1 || 0, y1: +at.y1 || 0, x2: +at.x2 || 0, y2: +at.y2 || 0, stops };
    } else {
      const inner = [];
      const rRe = /<rect\b([^>]*)\/?>/g; let rm;
      while ((rm = rRe.exec(dm[3]))) { const a = Object.fromEntries([...rm[1].matchAll(/([\w:-]+)="([^"]*)"/g)].map(x => [x[1], x[2]])); inner.push(roundedRectSegs(+a.x || 0, +a.y || 0, +a.width || 0, +a.height || 0, +a.rx || 0)); }
      defs.clips[at.id] = inner;
    }
  }
  const gradIds = Object.keys(defs.gradients);
  const shName = id => '/Sh' + gradIds.indexOf(id);
  let ops = '';
  const images = [];
  const stk = [[1, 0, 0, 1, 0, 0]];
  const fstk = [null]; // inherited fill
  const cur = () => stk[stk.length - 1];
  const curFill = () => fstk[fstk.length - 1];
  const scaleOf = m => Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2])) || 1;

  function paintShape(seg, m, a) {
    const p = segsToPdf(seg, m);
    const fill = a.fill === undefined ? '#000000' : a.fill;
    const stroke = a.stroke, sw = +(a['stroke-width'] || 1) * scaleOf(m);
    let clip = '';
    if (a['clip-path']) {
      const id = (a['clip-path'].match(/#([\w-]+)/) || [])[1];
      const cp = defs.clips[id];
      if (cp) clip = cp.map(cs => segsToPdf(cs, m)).join('') + 'W n ';
    }
    if (fill === 'none' && stroke && stroke.startsWith('url(')) {
      // gradient-stroked outline: paint as an even-odd ring (outer +/- sw/2), clipped, then shade
      const id = stroke.match(/#([\w-]+)/)[1];
      const g = defs.gradients[id]; if (!g) return;
      const [bx, by, bw, bh] = bbox(seg, m); // bbox of the stroke centerline path, root space
      const half = sw / 2;
      const [ox, oy, ow, oh] = [bx - half, by - half, bw + sw, bh + sw];
      const rxm = /rect\b[^>]*\brx="([\d.]+)"/.exec(a.__raw || ''); const rx = rxm ? +rxm[1] * scaleOf(m) : 0;
      const outer = roundedRectSegs(ox, oy, ow, oh, rx + half), inner = roundedRectSegs(bx + half, by + half, bw - sw, bh - sw, Math.max(0, rx - half));
      const gx1 = bx + g.x1 * bw, gy1 = by + g.y1 * bh, gx2 = bx + g.x2 * bw, gy2 = by + g.y2 * bh;
      ops += `q ${segsToPdf(outer, [1, 0, 0, 1, 0, 0])}${segsToPdf(inner, [1, 0, 0, 1, 0, 0])}W* n ${shName(id)} sh Q `;
      return;
    }
    let body = '';
    if (fill && fill !== 'none' && fill.startsWith('url(')) {
      const id = fill.match(/#([\w-]+)/)[1]; const g = defs.gradients[id];
      if (g) { const [bx, by, bw, bh] = bbox(seg, m); body += `${p}W n ${shName(id)} sh `; }
    } else if (fill && fill !== 'none') {
      const [r, g, b] = hexCol(fill); body += `${num(r)} ${num(g)} ${num(b)} rg ${p}${stroke && stroke !== 'none' ? '' : 'f'} `;
    }
    if (stroke && stroke !== 'none' && !stroke.startsWith('url(')) {
      const [r, g, b] = hexCol(stroke);
      if (fill && fill !== 'none' && !fill.startsWith('url(')) body += `${num(r)} ${num(g)} ${num(b)} RG ${num(sw)} w ${p}B `;
      else body += `${num(r)} ${num(g)} ${num(b)} RG ${num(sw)} w ${p}S `;
    }
    if (body) ops += `q ${clip}${body}Q `;
  }

  let body = svg.replace(/<defs>[\s\S]*?<\/defs>/g, '');
  // fallback live-text elements: paint directly with the base font, then remove from the stream
  body = body.replace(/<text\b([^>]*)>([\s\S]*?)<\/text>/g, (mm, rawA, txt) => {
    const a = Object.fromEntries([...rawA.matchAll(/([\w:-]+)="([^"]*)"/g)].map(x => [x[1], x[2]]));
    const m = a.transform ? mul(cur(), parseTransform(a.transform)) : cur();
    const [x, y] = apply(m, +a.x || 0, +a.y || 0); const fs = (+a['font-size'] || 12) * scaleOf(m);
    const [r, g, b] = hexCol(a.fill || '#000');
    ops += `q ${num(r)} ${num(g)} ${num(b)} rg BT /F1 ${num(fs)} Tf 1 0 0 -1 ${num(x)} ${num(y)} Tm (${escPdf(txt)}) Tj ET Q `;
    return '';
  });
  const tagRe = /<(\/?)(svg|g|rect|path|polygon|image)\b([^>]*?)(\/?)>/g;
  let t;
  while ((t = tagRe.exec(body))) {
    const [, close, tag, rawA, selfClose] = t;
    if (close) {
      if (tag === 'svg' || tag === 'g') { stk.pop(); fstk.pop(); }
      continue;
    }
    const a = Object.fromEntries([...rawA.matchAll(/([\w:-]+)="([^"]*)"/g)].map(x => [x[1], x[2]]));
    if (tag === 'svg') {
      let m = cur();
      if (a.x !== undefined || a.y !== undefined || a.viewBox !== undefined) {
        const vb = (a.viewBox || '0 0 0 0').split(/[\s,]+/).map(Number);
        const sx = (+a.width || vb[2]) / (vb[2] || 1), sy = (+a.height || vb[3]) / (vb[3] || 1);
        m = mul(m, mul([1, 0, 0, 1, +a.x || 0, +a.y || 0], [sx, 0, 0, sy, -vb[0] * sx, -vb[1] * sy]));
      }
      if (a.transform) m = mul(m, parseTransform(a.transform));
      stk.push(m); fstk.push(a.fill !== undefined ? a.fill : curFill()); continue;
    }
    if (tag === 'g') { let m = cur(); if (a.transform) m = mul(m, parseTransform(a.transform)); stk.push(m); fstk.push(a.fill !== undefined ? a.fill : curFill()); if (!selfClose) continue; }
    if (tag === 'image') {
      const href = a.href || a['xlink:href'] || '';
      const mm = href.match(/^data:image\/(jpeg|jpg);base64,(.+)$/);
      if (mm) {
        const x = +a.x || 0, y = +a.y || 0, w = +a.width || 0, hgt = +a.height || 0;
        const m2 = mul(cur(), [w, 0, 0, -hgt, x, y + hgt]);
        images.push({ data: Buffer.from(mm[2], 'base64'), iw: +a['data-iw'] || 0, ih: +a['data-ih'] || 0 });
        ops += `q ${m2.map(num).join(' ')} cm /Im${images.length - 1} Do Q `;
      }
      continue;
    }
    const m = tag === 'g' ? cur() : (a.transform ? mul(cur(), parseTransform(a.transform)) : cur());
    if (a.fill === undefined && curFill() != null) a.fill = curFill();
    if (tag === 'rect') { a.__raw = `<rect ${rawA}>`; paintShape(roundedRectSegs(+a.x || 0, +a.y || 0, +a.width || 0, +a.height || 0, +a.rx || 0), m, a); }
    else if (tag === 'path') paintShape(parsePath(a.d || ''), m, a);
    else if (tag === 'polygon') { const pts = (a.points || '').trim().split(/[\s,]+/).map(Number); const seg = []; for (let i = 0; i + 1 < pts.length; i += 2) seg.push([i ? 'L' : 'M', pts[i], pts[i + 1]]); seg.push(['Z']); paintShape(seg, m, a); }
    else if (tag === 'text') {
      const [x, y] = apply(m, +a.x || 0, +a.y || 0); const fs = (+a['font-size'] || 12) * scaleOf(m);
      const [r, g, b] = hexCol(a.fill || '#000');
      ops += `q ${num(r)} ${num(g)} ${num(b)} rg BT /F1 ${num(fs)} Tf 1 0 0 -1 ${num(x)} ${num(y)} Tm (${escPdf(a.__txt || '')}) Tj ET Q `;
    }
    if (tag === 'g' && selfClose) { stk.pop(); fstk.pop(); }
  }
  // text content is inside <text>...</text>; capture it
  ops = ops; // (text bodies handled below)
  return { ops, gradients: defs.gradients, gradIds, images };
}

function shadingFunction(stops, objNums, objects) {
  if (stops.length === 2) {
    const n = objNums.pop();
    objects.push([n, `<< /FunctionType 2 /Domain [0 1] /C0 [${stops[0].col.map(num).join(' ')}] /C1 [${stops[1].col.map(num).join(' ')}] /N 1 >>`]);
    return `${n} 0 R`;
  }
  const ids = [], bounds = [];
  for (let i = 0; i < stops.length - 1; i++) {
    const n = objNums.pop();
    objects.push([n, `<< /FunctionType 2 /Domain [0 1] /C0 [${stops[i].col.map(num).join(' ')}] /C1 [${stops[i + 1].col.map(num).join(' ')}] /N 1 >>`]);
    ids.push(`${n} 0 R`);
    if (i < stops.length - 2) bounds.push(num(stops[i + 1].off));
  }
  const n = objNums.pop();
  objects.push([n, `<< /FunctionType 3 /Domain [0 1] /Functions [${ids.join(' ')}] /Bounds [${bounds.join(' ')}] /Encode [${ids.map(() => '0 1').join(' ')}] >>`]);
  return `${n} 0 R`;
}

// svg: full sticker SVG string (600x300 viewBox art).
// layout: {pageWmm, pageHmm, artWmm, caption}
function stickerPdf(svg, layout) {
  const pageW = layout.pageWmm * PT, pageH = layout.pageHmm * PT;
  const f = layout.artWmm * PT / 600;
  const bl = (layout.bleedMm || 0) * PT, slug = (layout.slugMm || 0) * PT;
  const tx = (pageW - 600 * f) / 2, ty = bl ? slug + bl : (pageH - 300 * f) / 2;
  const M0 = [f, 0, 0, -f, tx, ty + 300 * f];
  const { ops, gradients, gradIds, images } = svgToOps(svg);
  let next = 10;
  const objNums = []; for (let i = 0; i < 40; i++) objNums.unshift(next++);
  // Shading Coords must be the gradient vector in SVG root space. The sticker SVG uses
  // tsbg on the 600x300 background rect and tsgo on the border rect (3,3,594,294).
  const KNOWN = { tsbg: [0, 0, 600, 300], tsgo: [3, 3, 594, 294] };
  const shadingObjs = [];
  const shadingEntries = [];
  for (const id of gradIds) {
    const g = gradients[id];
    const fnObjs = [];
    const fn = shadingFunction(g.stops, objNums, fnObjs);
    const bb = KNOWN[id] || [0, 0, 600, 300];
    const gx1 = bb[0] + g.x1 * bb[2], gy1 = bb[1] + g.y1 * bb[3], gx2 = bb[0] + g.x2 * bb[2], gy2 = bb[1] + g.y2 * bb[3];
    const n = objNums.pop();
    shadingObjs.push(...fnObjs);
    shadingObjs.push([n, `<< /ShadingType 2 /ColorSpace /DeviceRGB /Coords [${num(gx1)} ${num(gy1)} ${num(gx2)} ${num(gy2)}] /Function ${fn} /Extend [true true] >>`]);
    shadingEntries.push(`/Sh${gradIds.indexOf(id)} ${n} 0 R`);
  }
  let caption = '';
  if (layout.caption) caption = `q 0.2 0.2 0.2 rg BT /F1 ${bl ? 6 : 9} Tf 1 0 0 1 ${num(bl ? 8 : tx)} ${num(bl ? slug / 2 - 2 : ty - 8)} Tm (${escPdf(layout.caption)}) Tj ET Q `;
  const bgRect = bl ? `q 0.039 0.165 0.4 rg ${num(tx - bl)} ${num(ty - bl)} ${num(600 * f + 2 * bl)} ${num(300 * f + 2 * bl)} re f Q ` : '';
  const clip = bl ? `${num(tx - bl)} ${num(ty - bl)} ${num(600 * f + 2 * bl)} ${num(300 * f + 2 * bl)} re W n ` : '';
  const content = `${bgRect}q ${clip}${M0.map(num).join(' ')} cm ${ops}Q ${caption}`;
  const objs = [];
  objs.push([1, '<< /Type /Catalog /Pages 2 0 R >>']);
  objs.push([2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>']);
  const imgObjs = [];
  const imgEntries = [];
  images.forEach((im, i) => {
    const n = objNums.pop();
    imgEntries.push(`/Im${i} ${n} 0 R`);
    imgObjs.push([n, `<< /Type /XObject /Subtype /Image /Width ${im.iw} /Height ${im.ih} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${im.data.length} >>\nstream\n${im.data.toString('latin1')}\nendstream`]);
  });
  objs.push([3, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${num(pageW)} ${num(pageH)}] /Resources << /Shading << ${shadingEntries.join(' ')} >> /Font << /F1 9 0 R >> ${imgEntries.length ? `/XObject << ${imgEntries.join(' ')} >>` : ''} >> /Contents 4 0 R >>`]);
  for (const [n, body] of imgObjs) objs.push([n, body]);
  const buf = Buffer.from(content, 'latin1');
  objs.push([4, `<< /Length ${buf.length} >>\nstream\n${content}\nendstream`]);
  objs.push([9, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-BoldOblique >>']);
  for (const [n, body] of shadingObjs) objs.push([n, body]);
  objs.sort((a, b) => a[0] - b[0]);
  let out = '%PDF-1.4\n%\xe2\xe3\xcf\xd3\n'; const offs = [];
  for (const [n, body] of objs) { offs.push([n, Buffer.byteLength(out, 'latin1')]); out += `${n} 0 obj\n${body}\nendobj\n`; }
  const maxObj = Math.max(...objs.map(o => o[0]));
  const xrefAt = Buffer.byteLength(out, 'latin1');
  const offMap = Object.fromEntries(offs);
  out += `xref\n0 ${maxObj + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= maxObj; i++) out += offMap[i] !== undefined ? `${String(offMap[i]).padStart(10, '0')} 00000 n \n` : '0000000000 65535 f \n';
  out += `trailer\n<< /Size ${maxObj + 1} /Root 1 0 R /Info << /Title (${escPdf(layout.title || 'Backfire Stars sticker')}) >> >>\nstartxref\n${xrefAt}\n%%EOF`;
  return Buffer.from(out, 'latin1');
}

module.exports = { stickerPdf };
