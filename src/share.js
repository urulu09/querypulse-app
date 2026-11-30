// Story-sized (1080x1920) result card drawn on a canvas, shared through the Web
// Share API (→ Instagram Stories on phones) or downloaded as a PNG.

const W = 1080;
const H = 1920;
const C = { bg: '#080a12', panel: '#0d101c', cyan: '#38e0ff', pink: '#ff37be', purple: '#9b5cff', white: '#ffffff', dim: '#8b93a8', red: '#ff4d6d', green: '#2ee59d' };

let pulsi;
function loadPulsi() {
  pulsi ??= new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = `${import.meta.env.BASE_URL}pulsi.png`;
  });
  return pulsi;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function center(ctx, text, y, font, color) {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.fillText(text, W / 2, y);
}

function wrap(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else line = test;
  }
  if (line) lines.push(line);
  return lines;
}

/** @returns {Promise<Blob>} */
export async function drawCard({ n, title, tries, streak, handle, url, s }) {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  const sans = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

  ctx.fillStyle = C.bg;
  ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(W / 2, 760, 50, W / 2, 760, 700);
  glow.addColorStop(0, 'rgba(56,224,255,0.16)');
  glow.addColorStop(1, 'rgba(56,224,255,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  center(ctx, 'QUERY PULSE', 200, `800 46px ${sans}`, C.cyan);
  center(ctx, `${s.dailyTitle} #${n}`, 320, `900 110px ${sans}`, C.white);

  ctx.font = `700 50px ${sans}`;
  wrap(ctx, title, W - 200).slice(0, 2).forEach((line, i) => center(ctx, line, 410 + i * 64, `700 50px ${sans}`, C.dim));

  const img = await loadPulsi();
  if (img) {
    const h = 460;
    const w = (img.width / img.height) * h;
    ctx.drawImage(img, (W - w) / 2, 520, w, h);
  }

  // Result panel
  roundRect(ctx, 110, 1040, W - 220, 470, 44);
  ctx.fillStyle = C.panel;
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = C.cyan;
  ctx.stroke();

  center(ctx, s.solvedIn(tries), 1150, `800 64px ${sans}`, C.white);
  const fails = Math.min(Math.max(tries - 1, 0), 7);
  const total = fails + 1;
  const size = 92;
  const gap = 22;
  let x = (W - (total * size + (total - 1) * gap)) / 2;
  for (let i = 0; i < total; i++) {
    roundRect(ctx, x, 1210, size, size, 18);
    ctx.fillStyle = i < fails ? C.red : C.green;
    ctx.fill();
    x += size + gap;
  }
  center(ctx, `🔥 ${s.streakDays(streak)}`, 1440, `800 60px ${sans}`, C.pink);

  center(ctx, s.canYou, 1640, `800 62px ${sans}`, C.white);
  center(ctx, `@${handle}`, 1730, `800 56px ${sans}`, C.pink);
  center(ctx, url.replace(/^https?:\/\//, ''), 1810, `600 34px ${sans}`, C.dim);

  return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
}

export function shareText({ n, tries, streak, squares, url, s }) {
  return `Query Pulse · ${s.dailyTitle} #${n}\n${squares} ${s.solvedIn(tries)}\n🔥 ${s.streakDays(streak)}\n${url}`;
}

/** Shares the card image (Stories on phones); falls back to text share, then download. */
export async function shareCard(blob, text, n) {
  const file = new File([blob], `query-pulse-${n}.png`, { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], text });
      return 'shared';
    } catch (e) {
      if (e?.name === 'AbortError') return 'aborted';
    }
  }
  downloadCard(blob, n);
  return 'downloaded';
}

export function downloadCard(blob, n) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `query-pulse-${n}.png`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
