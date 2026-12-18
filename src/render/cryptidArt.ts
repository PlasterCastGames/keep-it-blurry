/**
 * Expressive cel-shaded 2D cartoon character art for Keep It Blurry.
 * Used both on the battlefield canvas and inside the HUD portrait cards.
 */

const INK = '#1c1815';

export function drawBigfootSprite(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  timeSeconds: number,
  attackAnim: number,
  facing = 1,
): void {
  const breathe = 1 + Math.sin(timeSeconds * 3.2) * 0.035;
  const squashX = attackAnim > 0 ? 1 + attackAnim * 0.14 : 1 / Math.sqrt(breathe);
  const squashY = attackAnim > 0 ? 1 - attackAnim * 0.1 : breathe;
  const blink = Math.sin(timeSeconds * 1.1) > 0.965;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(facing * squashX, squashY);

  // Shaggy arms (swing up when chucking a boulder!)
  const armLift = attackAnim > 0 ? -r * 0.55 * attackAnim : Math.sin(timeSeconds * 3.2) * r * 0.06;
  ctx.fillStyle = '#6c3e20';
  ctx.strokeStyle = INK;
  ctx.lineWidth = Math.max(1.8, r * 0.1);
  // Left arm
  ctx.beginPath();
  ctx.ellipse(-r * 0.82, r * 0.12 + armLift, r * 0.34, r * 0.52, 0.35 - attackAnim * 0.9, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Right arm
  ctx.beginPath();
  ctx.ellipse(r * 0.82, r * 0.12 + armLift, r * 0.34, r * 0.52, -0.35 + attackAnim * 0.9, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Fluffy chestnut body with sunlit top highlight gradient
  const bodyGrad = ctx.createLinearGradient(0, -r * 0.9, 0, r * 0.9);
  bodyGrad.addColorStop(0, '#9a5b32');
  bodyGrad.addColorStop(0.55, '#734121');
  bodyGrad.addColorStop(1, '#522c14');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.roundRect(-r * 0.82, -r * 0.78, r * 1.64, r * 1.56, r * 0.68);
  ctx.fill();
  ctx.stroke();

  // Warm tan fuzzy belly tuft
  ctx.fillStyle = '#c48d5d';
  ctx.beginPath();
  ctx.ellipse(0, r * 0.36, r * 0.44, r * 0.3, 0, 0, Math.PI * 2);
  ctx.fill();

  // Expressive face mask
  const faceGrad = ctx.createRadialGradient(-r * 0.1, -r * 0.22, r * 0.05, 0, -r * 0.14, r * 0.6);
  faceGrad.addColorStop(0, '#efc193');
  faceGrad.addColorStop(1, '#cf9360');
  ctx.fillStyle = faceGrad;
  ctx.beginPath();
  ctx.ellipse(0, -r * 0.14, r * 0.58, r * 0.44, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(42, 22, 10, 0.35)';
  ctx.lineWidth = Math.max(1.2, r * 0.06);
  ctx.stroke();

  // Cute rosy cheeks
  ctx.fillStyle = 'rgba(255, 118, 117, 0.35)';
  ctx.beginPath();
  ctx.ellipse(-r * 0.35, -r * 0.02, r * 0.13, r * 0.08, 0, 0, Math.PI * 2);
  ctx.ellipse(r * 0.35, -r * 0.02, r * 0.13, r * 0.08, 0, 0, Math.PI * 2);
  ctx.fill();

  // Eyes (with glossy cartoon shine!)
  if (blink && attackAnim <= 0) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = Math.max(1.6, r * 0.09);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-r * 0.3, -r * 0.2);
    ctx.lineTo(-r * 0.12, -r * 0.2);
    ctx.moveTo(r * 0.12, -r * 0.2);
    ctx.lineTo(r * 0.3, -r * 0.2);
    ctx.stroke();
  } else {
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = INK;
    ctx.lineWidth = Math.max(1.3, r * 0.07);
    ctx.beginPath();
    ctx.arc(-r * 0.21, -r * 0.22, r * 0.16, 0, Math.PI * 2);
    ctx.arc(r * 0.21, -r * 0.22, r * 0.16, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#1b1410';
    ctx.beginPath();
    ctx.arc(-r * 0.18, -r * 0.22, r * 0.09, 0, Math.PI * 2);
    ctx.arc(r * 0.24, -r * 0.22, r * 0.09, 0, Math.PI * 2);
    ctx.fill();

    // Specular eye sparkle
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-r * 0.22, -r * 0.26, r * 0.04, 0, Math.PI * 2);
    ctx.arc(r * 0.2, -r * 0.26, r * 0.04, 0, Math.PI * 2);
    ctx.fill();
  }

  // Shaggy friendly eyebrows (tilt determined during boulder throw!)
  ctx.strokeStyle = '#3d200e';
  ctx.lineWidth = Math.max(2, r * 0.11);
  ctx.lineCap = 'round';
  const browTilt = attackAnim > 0 ? r * 0.08 : -r * 0.03;
  ctx.beginPath();
  ctx.moveTo(-r * 0.35, -r * 0.42 - browTilt);
  ctx.lineTo(-r * 0.08, -r * 0.4 + browTilt);
  ctx.moveTo(r * 0.35, -r * 0.42 - browTilt);
  ctx.lineTo(r * 0.08, -r * 0.4 + browTilt);
  ctx.stroke();

  // Goofy grin / playful roar
  if (attackAnim > 0) {
    ctx.fillStyle = '#3d1518';
    ctx.strokeStyle = INK;
    ctx.lineWidth = Math.max(1.3, r * 0.07);
    ctx.beginPath();
    ctx.ellipse(0, r * 0.06, r * 0.24, r * 0.16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ff758f';
    ctx.beginPath();
    ctx.ellipse(0, r * 0.14, r * 0.13, r * 0.06, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.strokeStyle = '#3d200e';
    ctx.lineWidth = Math.max(1.8, r * 0.09);
    ctx.beginPath();
    ctx.arc(0, -r * 0.01, r * 0.22, 0.2, Math.PI - 0.2);
    ctx.stroke();
  }

  // Cute forest leaf sprout on head!
  ctx.fillStyle = '#70e000';
  ctx.strokeStyle = INK;
  ctx.lineWidth = Math.max(1.5, r * 0.08);
  ctx.beginPath();
  ctx.ellipse(r * 0.18, -r * 0.88, r * 0.3, r * 0.14, -0.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

export function drawMothmanSprite(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  timeSeconds: number,
  attackAnim: number,
  facing = 1,
): void {
  const wingFlap = Math.sin(timeSeconds * 11) * 0.22 + attackAnim * 0.25;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(facing, 1);

  // Subtle violet aura glow behind Mothman
  const aura = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r * 1.45);
  aura.addColorStop(0, attackAnim > 0 ? 'rgba(255, 77, 109, 0.38)' : 'rgba(157, 78, 221, 0.22)');
  aura.addColorStop(1, 'rgba(157, 78, 221, 0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.45, 0, Math.PI * 2);
  ctx.fill();

  // Layered cel-shaded moth wings with golden moon-spots!
  const drawWing = (side: -1 | 1) => {
    ctx.save();
    ctx.scale(side, 1);
    ctx.rotate(0.28 - wingFlap);

    const wingGrad = ctx.createLinearGradient(0, -r * 0.9, r * 1.2, r * 0.8);
    wingGrad.addColorStop(0, '#7b5ea7');
    wingGrad.addColorStop(0.6, '#4b3b6b');
    wingGrad.addColorStop(1, '#2c2142');
    ctx.fillStyle = wingGrad;
    ctx.strokeStyle = INK;
    ctx.lineWidth = Math.max(1.8, r * 0.1);

    ctx.beginPath();
    ctx.moveTo(r * 0.2, -r * 0.2);
    ctx.bezierCurveTo(r * 1.05, -r * 1.15, r * 1.45, -r * 0.25, r * 1.15, r * 0.45);
    ctx.bezierCurveTo(r * 0.95, r * 0.95, r * 0.4, r * 0.72, r * 0.18, r * 0.28);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Glowing golden wing eye-spot
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.ellipse(r * 0.78, -r * 0.12, r * 0.18, r * 0.25, 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff5964';
    ctx.beginPath();
    ctx.arc(r * 0.78, -r * 0.12, r * 0.08, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  };

  drawWing(-1);
  drawWing(1);

  // Feathered antennae
  ctx.strokeStyle = '#c8b6ff';
  ctx.lineWidth = Math.max(2, r * 0.1);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-r * 0.18, -r * 0.62);
  ctx.quadraticCurveTo(-r * 0.52, -r * 1.22, -r * 0.74, -r * 1.02);
  ctx.moveTo(r * 0.18, -r * 0.62);
  ctx.quadraticCurveTo(r * 0.52, -r * 1.22, r * 0.74, -r * 1.02);
  ctx.stroke();

  // Plush dark indigo body
  const bodyGrad = ctx.createLinearGradient(0, -r * 0.8, 0, r * 0.8);
  bodyGrad.addColorStop(0, '#463a66');
  bodyGrad.addColorStop(1, '#1e1930');
  ctx.fillStyle = bodyGrad;
  ctx.strokeStyle = INK;
  ctx.lineWidth = Math.max(1.8, r * 0.1);
  ctx.beginPath();
  ctx.ellipse(0, 0.06 * r, r * 0.58, r * 0.74, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Fluffy lavender neck ruff
  ctx.fillStyle = '#8b77b5';
  ctx.beginPath();
  ctx.ellipse(0, r * 0.18, r * 0.48, r * 0.22, 0, 0, Math.PI * 2);
  ctx.fill();

  // Iconic giant glowing ruby-red eyes with white cartoon shine!
  ctx.save();
  ctx.shadowColor = '#ff2a55';
  ctx.shadowBlur = attackAnim > 0 ? 16 : 9;
  const eyeGrad = ctx.createRadialGradient(-r * 0.24, -r * 0.22, r * 0.03, -r * 0.22, -r * 0.16, r * 0.24);
  eyeGrad.addColorStop(0, '#ff9aa2');
  eyeGrad.addColorStop(0.5, '#ff3355');
  eyeGrad.addColorStop(1, '#b5173c');
  ctx.fillStyle = eyeGrad;
  ctx.strokeStyle = INK;
  ctx.lineWidth = Math.max(1.4, r * 0.08);
  ctx.beginPath();
  ctx.arc(-r * 0.22, -r * 0.16, r * 0.22, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(r * 0.22, -r * 0.16, r * 0.22, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Glossy anime/cartoon eye sparkles
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(-r * 0.28, -r * 0.24, r * 0.075, 0, Math.PI * 2);
  ctx.arc(r * 0.16, -r * 0.24, r * 0.075, 0, Math.PI * 2);
  ctx.arc(-r * 0.16, -r * 0.1, r * 0.032, 0, Math.PI * 2);
  ctx.arc(r * 0.28, -r * 0.1, r * 0.032, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export function drawChupacabraSprite(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  timeSeconds: number,
  attackAnim: number,
  facing = 1,
): void {
  const bounce = Math.sin(timeSeconds * 8) * 0.04;
  const stretchX = attackAnim > 0 ? 1.18 : 1 + bounce;
  const stretchY = attackAnim > 0 ? 0.88 : 1 - bounce;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(facing * stretchX, stretchY);

  // Wagging spiky tail
  const wag = Math.sin(timeSeconds * 12) * 0.22;
  ctx.save();
  ctx.rotate(wag);
  ctx.strokeStyle = INK;
  ctx.lineWidth = Math.max(3, r * 0.24);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-r * 0.55, r * 0.28);
  ctx.quadraticCurveTo(-r * 1.05, r * 0.12, -r * 0.98, -r * 0.28);
  ctx.stroke();
  ctx.strokeStyle = '#38b07b';
  ctx.lineWidth = Math.max(1.8, r * 0.14);
  ctx.stroke();
  ctx.restore();

  // Neon lime spiky dorsal crest!
  ctx.fillStyle = '#b7f07a';
  ctx.strokeStyle = INK;
  ctx.lineWidth = Math.max(1.6, r * 0.09);
  ctx.beginPath();
  ctx.moveTo(-r * 0.42, -r * 0.48);
  ctx.lineTo(-r * 0.18, -r * 0.92);
  ctx.lineTo(r * 0.04, -r * 0.54);
  ctx.lineTo(r * 0.24, -r * 0.86);
  ctx.lineTo(r * 0.36, -r * 0.45);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Big pointy twitchy ears
  const earTwitch = Math.sin(timeSeconds * 7) * 0.08;
  const drawEar = (side: -1 | 1) => {
    ctx.save();
    ctx.scale(side, 1);
    ctx.rotate(earTwitch);
    ctx.fillStyle = '#2d8a61';
    ctx.strokeStyle = INK;
    ctx.lineWidth = Math.max(1.8, r * 0.1);
    ctx.beginPath();
    ctx.moveTo(r * 0.26, -r * 0.38);
    ctx.lineTo(r * 0.85, -r * 0.96);
    ctx.lineTo(r * 0.62, -r * 0.15);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner mint/coral ear accent
    ctx.fillStyle = '#ff9ebb';
    ctx.beginPath();
    ctx.moveTo(r * 0.38, -r * 0.36);
    ctx.lineTo(r * 0.72, -r * 0.78);
    ctx.lineTo(r * 0.56, -r * 0.26);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };
  drawEar(-1);
  drawEar(1);

  // Sleek emerald-teal body
  const bodyGrad = ctx.createLinearGradient(0, -r * 0.65, 0, r * 0.75);
  bodyGrad.addColorStop(0, '#46b584');
  bodyGrad.addColorStop(0.6, '#277e58');
  bodyGrad.addColorStop(1, '#19543a');
  ctx.fillStyle = bodyGrad;
  ctx.strokeStyle = INK;
  ctx.lineWidth = Math.max(1.8, r * 0.1);
  ctx.beginPath();
  ctx.ellipse(0, r * 0.06, r * 0.78, r * 0.64, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Lighter mint snout/belly
  ctx.fillStyle = '#8ef0bc';
  ctx.beginPath();
  ctx.ellipse(r * 0.08, r * 0.28, r * 0.44, r * 0.26, 0, 0, Math.PI * 2);
  ctx.fill();

  // Gleaming golden mischievous eyes
  ctx.fillStyle = '#ffe66d';
  ctx.strokeStyle = INK;
  ctx.lineWidth = Math.max(1.4, r * 0.08);
  ctx.beginPath();
  ctx.ellipse(-r * 0.22, -r * 0.08, r * 0.17, r * 0.19, -0.1, 0, Math.PI * 2);
  ctx.ellipse(r * 0.26, -r * 0.08, r * 0.17, r * 0.19, 0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Slit pupils + shine
  ctx.fillStyle = '#1b1410';
  ctx.beginPath();
  ctx.ellipse(-r * 0.19, -r * 0.08, r * 0.06, r * 0.13, 0, 0, Math.PI * 2);
  ctx.ellipse(r * 0.29, -r * 0.08, r * 0.06, r * 0.13, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(-r * 0.25, -r * 0.15, r * 0.05, 0, Math.PI * 2);
  ctx.arc(r * 0.23, -r * 0.15, r * 0.05, 0, Math.PI * 2);
  ctx.fill();

  // Cute mischievous fangs!
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = INK;
  ctx.lineWidth = Math.max(1.2, r * 0.06);
  ctx.beginPath();
  ctx.moveTo(-r * 0.16, r * 0.18);
  ctx.lineTo(-r * 0.08, r * 0.34);
  ctx.lineTo(0, r * 0.18);
  ctx.moveTo(r * 0.12, r * 0.18);
  ctx.lineTo(r * 0.2, r * 0.34);
  ctx.lineTo(r * 0.28, r * 0.18);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

export function drawCryptidPortrait(
  canvas: HTMLCanvasElement,
  defId: string,
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  // Soft circular sunlit portrait backdrop
  const bg = ctx.createRadialGradient(w * 0.5, h * 0.42, 4, w * 0.5, h * 0.5, w * 0.5);
  if (defId === 'bigfoot') {
    bg.addColorStop(0, '#ffd166');
    bg.addColorStop(1, '#588157');
  } else if (defId === 'mothman') {
    bg.addColorStop(0, '#9d4edd');
    bg.addColorStop(1, '#24183b');
  } else {
    bg.addColorStop(0, '#b7f07a');
    bg.addColorStop(1, '#1b4332');
  }
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.arc(w / 2, h / 2, w * 0.46, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  const r = w * 0.3;
  if (defId === 'bigfoot') {
    drawBigfootSprite(ctx, w / 2, h * 0.54, r, 0, 0, 1);
  } else if (defId === 'mothman') {
    drawMothmanSprite(ctx, w / 2, h * 0.52, r * 0.92, 0.2, 0, 1);
  } else {
    drawChupacabraSprite(ctx, w / 2, h * 0.56, r * 0.95, 0, 0, 1);
  }
}
