// Hand-drawn SVG charts. Touch or drag across a chart to read a value.
import { h, s } from './ui.js';
import { fmtNum } from './state.js';

const W = 360, H = 200, L = 40, R = 14, T = 18, B = 26;

function ticks(lo, hi, whole) {
  const raw = (hi - lo) / 3 || 1;
  const mag = 10 ** Math.floor(Math.log10(raw));
  let step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((x) => x >= raw);
  if (whole) step = Math.max(1, Math.ceil(step));
  const start = Math.floor(lo / step) * step;
  const out = [start];
  while (out.at(-1) < hi - 1e-9) out.push(+(out.at(-1) + step).toFixed(6));
  return out;
}
const short = (n) => (n >= 10000 ? `${fmtNum(n / 1000, 1)}K` : fmtNum(n));

// Shared frame: gridlines, axis labels, pointer handling and tooltip.
function frame({ label, yt, y, xs, xLabels, tip, marks, color, cursorLine }) {
  const cursor = s('g', { class: 'cursor', visibility: 'hidden' });
  const bubble = h('div', { class: 'tip', hidden: true });
  const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, class: `chart ${color}`, role: 'img', 'aria-label': label, tabindex: 0 },
    yt.map((t) => [
      s('line', { x1: L, x2: W - R, y1: y(t), y2: y(t), class: 'grid' }),
      s('text', { x: L - 7, y: y(t) + 4, 'text-anchor': 'end' }, short(t))]),
    xLabels.map(([x, text, anchor]) => s('text', { x, y: H - 7, 'text-anchor': anchor || 'middle' }, text)),
    marks, cursor);
  let at = xs.length;
  const show = (i) => {
    at = i;
    cursor.replaceChildren(...cursorLine(i));
    cursor.setAttribute('visibility', 'visible');
    bubble.replaceChildren(...tip(i));
    bubble.hidden = false;
    bubble.style.left = `${Math.min(80, Math.max(20, (xs[i] / W) * 100))}%`;
  };
  const hide = () => { cursor.setAttribute('visibility', 'hidden'); bubble.hidden = true; };
  const move = (e) => {
    const box = svg.getBoundingClientRect();
    const x = ((e.clientX - box.left) / box.width) * W;
    show(xs.reduce((b, v, i) => (Math.abs(v - x) < Math.abs(xs[b] - x) ? i : b), 0));
  };
  svg.addEventListener('pointerdown', move);
  svg.addEventListener('pointermove', move);
  svg.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') hide(); });
  svg.addEventListener('blur', hide);
  svg.addEventListener('keydown', (e) => {
    const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (d) { e.preventDefault(); show(Math.min(xs.length - 1, Math.max(0, at + d))); }
  });
  return h('div', { class: 'chart-box' }, svg, bubble);
}
const tipText = (value, when) => [h('strong', null, value), h('span', null, when)];

// points: [{ t: ms, v, when }], oldest first
export function lineChart(points, { unit, label, color = 'gold' }) {
  const vs = points.map((p) => p.v);
  const lo = Math.min(...vs), hi = Math.max(...vs);
  const gap = (hi - lo) * 0.15 || Math.max(1, hi * 0.05);
  const yt = ticks(Math.max(0, lo - gap), hi + gap / 2);
  const y = (v) => T + (H - T - B) * (1 - (v - yt[0]) / (yt.at(-1) - yt[0]));
  const t0 = points[0].t, span = points.at(-1).t - t0;
  const x = (t) => (span ? L + 8 + (W - L - R - 16) * ((t - t0) / span) : (L + W - R) / 2);
  const xs = points.map((p) => x(p.t));
  const last = points.length - 1;
  const d = points.map((p, i) => `${i ? 'L' : 'M'}${xs[i].toFixed(1)} ${y(p.v).toFixed(1)}`).join('');
  return frame({
    label, yt, y, xs, color,
    xLabels: span ? [[xs[0], points[0].when, 'start'], [xs[last], points[last].when, 'end']] : [[xs[0], points[0].when]],
    marks: [
      s('path', { d, class: 'line' }),
      (points.length <= 20 ? points.map((_, i) => i) : [last]).map((i) => s('circle', { cx: xs[i], cy: y(vs[i]), r: 4, class: 'dot' })),
    ],
    tip: (i) => tipText(`${fmtNum(vs[i])} ${unit}`, points[i].when),
    cursorLine: (i) => [
      s('line', { x1: xs[i], x2: xs[i], y1: T - 6, y2: H - B, class: 'cross' }),
      s('circle', { cx: xs[i], cy: y(vs[i]), r: 6, class: 'dot' })],
  });
}

// bars: [{ v, when, short }]; `target` draws a dashed goal line; name it in the chart's heading.
export function barChart(bars, { unit, label, color = 'gold', target }) {
  const yt = ticks(0, Math.max(1, target || 0, ...bars.map((b) => b.v)), true);
  const y = (v) => T + (H - T - B) * (1 - v / yt.at(-1));
  const slot = (W - L - R) / bars.length;
  const bw = Math.min(20, slot - 4);
  const xs = bars.map((_, i) => L + slot * (i + 0.5));
  const bar = (i, cls) => {
    const v = bars[i].v;
    if (!v) return null;
    const x = xs[i] - bw / 2, base = y(0), t = y(v), r = Math.min(4, base - t);
    return s('path', { class: cls, d: `M${x} ${base}V${t + r}Q${x} ${t} ${x + r} ${t}H${x + bw - r}Q${x + bw} ${t} ${x + bw} ${t + r}V${base}Z` });
  };
  return frame({
    label, yt, y, xs, color,
    xLabels: bars.map((b, i) => [xs[i], b.short]).filter((l) => l[1]),
    marks: [bars.map((_, i) => bar(i, 'fill')),
      target && s('line', { x1: L, x2: W - R, y1: y(target), y2: y(target), class: 'goal' })],
    tip: (i) => tipText(unit(bars[i].v), bars[i].when),
    cursorLine: (i) => [bar(i, 'fill lit')].filter(Boolean),
  });
}
