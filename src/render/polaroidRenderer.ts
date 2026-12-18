import bigfootPhotoUrl from '../../assets/art/polaroid-bigfoot.jpg';
import chupacabraPhotoUrl from '../../assets/art/polaroid-chupacabra.jpg';
import mothmanPhotoUrl from '../../assets/art/polaroid-mothman.jpg';
import type { PolaroidSummary } from '../core/types';
import {
  drawBigfootSprite,
  drawChupacabraSprite,
  drawMothmanSprite,
} from './cryptidArt';

const PHOTO_URLS: Record<string, string> = {
  bigfoot: bigfootPhotoUrl,
  mothman: mothmanPhotoUrl,
  chupacabra: chupacabraPhotoUrl,
};

const imageCache: Record<string, HTMLImageElement> = {};

/** Preload illustrated Polaroid images on startup so wave-end popups are instant. */
export function preloadPolaroidArt(): void {
  for (const [id, url] of Object.entries(PHOTO_URLS)) {
    if (imageCache[id]) continue;
    const img = new Image();
    img.src = url;
    imageCache[id] = img;
  }
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  w: number,
  h: number,
): void {
  const imgAspect = img.naturalWidth / img.naturalHeight;
  const targetAspect = w / h;
  let sx = 0;
  let sy = 0;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;

  if (imgAspect > targetAspect) {
    sw = img.naturalHeight * targetAspect;
    sx = (img.naturalWidth - sw) / 2;
  } else {
    sh = img.naturalWidth / targetAspect;
    sy = (img.naturalHeight - sh) / 2;
  }

  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
}

function drawFallbackScene(
  ctx: CanvasRenderingContext2D,
  summary: PolaroidSummary,
  w: number,
  h: number,
): void {
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#2a4d3c');
  sky.addColorStop(1, '#528265');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  const cx = w * 0.5;
  const cy = h * 0.55;
  const r = h * 0.28;
  if (summary.featuredCryptidId === 'mothman') {
    drawMothmanSprite(ctx, cx, cy, r, 0, 0, 1);
  } else if (summary.featuredCryptidId === 'chupacabra') {
    drawChupacabraSprite(ctx, cx, cy, r, 0, 0, 1);
  } else {
    drawBigfootSprite(ctx, cx, cy, r, 0, summary.tier === 'exposed' ? 1 : 0, 1);
  }
}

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

  const img = imageCache[summary.featuredCryptidId] ?? imageCache.bigfoot;
  const hasLoadedImg = Boolean(img && img.complete && img.naturalWidth > 0);

  // If still decoding on very first open, re-render automatically once loaded
  if (img && !img.complete) {
    img.onload = () => renderPolaroidSnapshot(canvas, summary);
  }

  // Blur + pixelation inversely proportional to Clarity!
  const blurPx =
    summary.tier === 'potato'
      ? 14
      : summary.tier === 'blurry'
        ? 7.5
        : summary.tier === 'tooClose'
          ? 2.8
          : 0;

  ctx.save();
  if (summary.tier === 'potato') {
    // True "144p Potato" chunky pixelation + heavy blur!
    const lowW = 36;
    const lowH = 26;
    const off = document.createElement('canvas');
    off.width = lowW;
    off.height = lowH;
    const offCtx = off.getContext('2d')!;
    if (hasLoadedImg) {
      drawCoverImage(offCtx, img, lowW, lowH);
    } else {
      drawFallbackScene(offCtx, summary, lowW, lowH);
    }
    ctx.filter = `blur(${blurPx}px)`;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(off, 0, 0, lowW, lowH, -12, -12, w + 24, h + 24);
  } else {
    if (blurPx > 0) {
      ctx.filter = `blur(${blurPx}px)`;
    }
    if (hasLoadedImg) {
      // Slight bleed so edge blur never reveals blank margins
      ctx.save();
      ctx.translate(-8, -8);
      drawCoverImage(ctx, img, w + 16, h + 16);
      ctx.restore();
    } else {
      drawFallbackScene(ctx, summary, w, h);
    }
  }
  ctx.restore();

  // Warm vintage Polaroid vignette
  const vig = ctx.createRadialGradient(w * 0.5, h * 0.5, w * 0.25, w * 0.5, h * 0.5, w * 0.65);
  vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vig.addColorStop(1, 'rgba(15, 22, 16, 0.35)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);

  // Comic gag overlays!
  if (summary.tier === 'potato') {
    // Giant blurry tourist thumb covering the corner of the camera lens!
    ctx.save();
    ctx.filter = 'blur(5px)';
    const thumbGrad = ctx.createRadialGradient(w * 0.16, h * 0.72, 12, w * 0.2, h * 0.72, w * 0.38);
    thumbGrad.addColorStop(0, '#f7ccb0');
    thumbGrad.addColorStop(0.6, '#e0a27e');
    thumbGrad.addColorStop(1, '#b57452');
    ctx.fillStyle = thumbGrad;
    ctx.beginPath();
    ctx.ellipse(w * 0.22, h * 0.76, w * 0.34, h * 0.44, 0.32, 0, Math.PI * 2);
    ctx.fill();
    // Thumbnail sheen
    ctx.fillStyle = 'rgba(255, 240, 230, 0.45)';
    ctx.beginPath();
    ctx.ellipse(w * 0.28, h * 0.56, w * 0.13, h * 0.15, 0.32, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // VHS scanlines & static grain for blurry tiers
  if (summary.tier === 'potato' || summary.tier === 'blurry') {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.14)';
    for (let y = 0; y < h; y += 5) {
      ctx.fillRect(0, y, w, 2);
    }
  }

  // Camera viewfinder corners & resolution stamp
  ctx.save();
  const isExposed = summary.tier === 'exposed';
  ctx.strokeStyle = isExposed ? 'rgba(255, 77, 109, 0.9)' : 'rgba(255, 243, 176, 0.75)';
  ctx.lineWidth = 3;
  const pad = 16;
  const len = 20;
  // Top-left & bottom-right corners
  ctx.beginPath();
  ctx.moveTo(pad, pad + len);
  ctx.lineTo(pad, pad);
  ctx.lineTo(pad + len, pad);
  ctx.moveTo(w - pad - len, h - pad);
  ctx.lineTo(w - pad, h - pad);
  ctx.lineTo(w - pad, h - pad - len);
  ctx.stroke();

  // Crisp readable HUD badge pill
  const badge =
    summary.tier === 'potato'
      ? '● REC 144p'
      : summary.tier === 'blurry'
        ? '● VHS 240p'
        : summary.tier === 'tooClose'
          ? '● HD 720p!'
          : '● 4K ULTRA HD!!';

  ctx.font = 'bold 17px monospace';
  const badgeW = ctx.measureText(badge).width + 18;
  ctx.fillStyle = isExposed ? 'rgba(200, 20, 50, 0.85)' : 'rgba(18, 26, 20, 0.7)';
  ctx.beginPath();
  ctx.roundRect(pad + 6, pad + 6, badgeW, 28, 6);
  ctx.fill();

  ctx.fillStyle = isExposed ? '#ffffff' : '#fff3b0';
  ctx.fillText(badge, pad + 15, pad + 26);

  const clarityStamp = `CLARITY ${summary.waveClarity}%`;
  const stampW = ctx.measureText(clarityStamp).width + 18;
  ctx.fillStyle = 'rgba(18, 26, 20, 0.72)';
  ctx.beginPath();
  ctx.roundRect(pad + 6, h - pad - 34, stampW, 28, 6);
  ctx.fill();
  ctx.fillStyle = '#d8f3dc';
  ctx.fillText(clarityStamp, pad + 15, h - pad - 14);
  ctx.restore();
}
