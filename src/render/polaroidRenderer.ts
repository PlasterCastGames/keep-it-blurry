import type { PolaroidSummary } from '../core/types';

/**
 * Generates a humorous Polaroid photo matching how blurry (or painfully 4K!) the wave was.
 */
export function renderPolaroidSnapshot(
  canvas: HTMLCanvasElement,
  summary: PolaroidSummary,
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  // Blur strength inversely proportional to Clarity!
  const blurPx =
    summary.tier === 'potato'
      ? 11
      : summary.tier === 'blurry'
        ? 5.5
        : summary.tier === 'tooClose'
          ? 2
          : 0;

  ctx.save();
  if (blurPx > 0) {
    ctx.filter = `blur(${blurPx}px)`;
  }

  // Forest twilight sky + trees background
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#2a4d3c');
  sky.addColorStop(1, '#528265');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Silhouetted pine trees
  ctx.fillStyle = '#1b3a29';
  for (let i = 0; i < 5; i++) {
    const tx = i * (w / 4);
    ctx.beginPath();
    ctx.moveTo(tx, h * 0.16);
    ctx.lineTo(tx - 38, h * 0.9);
    ctx.lineTo(tx + 38, h * 0.9);
    ctx.closePath();
    ctx.fill();
  }

  // Ground bush
  ctx.fillStyle = '#2d5a3b';
  ctx.beginPath();
  ctx.ellipse(w * 0.5, h * 0.94, w * 0.65, h * 0.25, 0, 0, Math.PI * 2);
  ctx.fill();

  // Featured Cryptid caught on camera!
  const cx = w * 0.52;
  const cy = h * 0.56;
  if (summary.featuredCryptidId === 'mothman') {
    ctx.fillStyle = '#382f57';
    ctx.beginPath();
    ctx.ellipse(cx - 40, cy, 26, 44, -0.3, 0, Math.PI * 2);
    ctx.ellipse(cx + 40, cy, 26, 44, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#231c38';
    ctx.beginPath();
    ctx.ellipse(cx, cy, 28, 42, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff4d6d';
    ctx.beginPath();
    ctx.arc(cx - 10, cy - 8, 8, 0, Math.PI * 2);
    ctx.arc(cx + 10, cy - 8, 8, 0, Math.PI * 2);
    ctx.fill();
  } else if (summary.featuredCryptidId === 'chupacabra') {
    ctx.fillStyle = '#2d8a61';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 4, 38, 30, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#b7f07a';
    ctx.beginPath();
    ctx.moveTo(cx - 26, cy - 16);
    ctx.lineTo(cx - 38, cy - 48);
    ctx.lineTo(cx - 8, cy - 24);
    ctx.moveTo(cx + 26, cy - 16);
    ctx.lineTo(cx + 38, cy - 48);
    ctx.lineTo(cx + 8, cy - 24);
    ctx.fill();
    ctx.fillStyle = '#ffe66d';
    ctx.beginPath();
    ctx.arc(cx - 12, cy - 2, 7, 0, Math.PI * 2);
    ctx.arc(cx + 12, cy - 2, 7, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Classic annoyed Bigfoot pose!
    ctx.fillStyle = '#6f4525';
    ctx.beginPath();
    ctx.roundRect(cx - 38, cy - 42, 76, 86, 30);
    ctx.fill();
    ctx.fillStyle = '#c99364';
    ctx.beginPath();
    ctx.ellipse(cx, cy - 12, 24, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1b1b1b';
    ctx.beginPath();
    ctx.arc(cx - 9, cy - 15, 4.5, 0, Math.PI * 2);
    ctx.arc(cx + 9, cy - 15, 4.5, 0, Math.PI * 2);
    ctx.fill();
    // Annoyed eyebrows if 4K Exposed!
    if (summary.tier === 'exposed') {
      ctx.strokeStyle = '#2b1408';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx - 16, cy - 23);
      ctx.lineTo(cx - 4, cy - 19);
      ctx.moveTo(cx + 16, cy - 23);
      ctx.lineTo(cx + 4, cy - 19);
      ctx.stroke();
    }
  }
  ctx.restore();

  // Comic gag overlays!
  if (summary.tier === 'potato') {
    // Giant tourist thumb covering the corner of the lens!
    ctx.save();
    ctx.filter = 'blur(3px)';
    ctx.fillStyle = '#eab696';
    ctx.beginPath();
    ctx.ellipse(w * 0.22, h * 0.72, w * 0.34, h * 0.44, 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f5cbb0';
    ctx.beginPath();
    ctx.ellipse(w * 0.28, h * 0.56, w * 0.14, h * 0.16, 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // VHS scanlines / grain for blurry tiers
  if (summary.tier === 'potato' || summary.tier === 'blurry') {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.12)';
    for (let y = 0; y < h; y += 4) {
      ctx.fillRect(0, y, w, 1.5);
    }
  }

  // Camera HUD stamp in corner
  ctx.save();
  ctx.font = 'bold 12px monospace';
  ctx.fillStyle = summary.tier === 'exposed' ? '#ff4d6d' : '#fff3b0';
  const badge =
    summary.tier === 'potato'
      ? 'REC 144p'
      : summary.tier === 'blurry'
        ? 'VHS 240p'
        : summary.tier === 'tooClose'
          ? 'HD 720p!'
          : '4K ULTRA HD!!';
  ctx.fillText(badge, 10, 20);
  ctx.fillText(`CLARITY ${summary.waveClarity}%`, 10, h - 10);
  ctx.restore();
}
