interface DemoImageSpec {
  filename: string;
  width: number;
  height: number;
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void;
}

export interface GeneratedDemoImage {
  filename: string;
  blob: Blob;
  width: number;
  height: number;
}

function drawRidgeLayer(ctx: CanvasRenderingContext2D, w: number, h: number, baseY: number, color: string, roughness: number) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.lineTo(0, baseY);
  const segments = 8;
  for (let i = 0; i <= segments; i++) {
    const x = (i / segments) * w;
    const y = baseY - Math.sin(i * 1.7 + color.length) * h * 0.04 * roughness - (i % 3) * h * 0.02;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();
}

function drawGoldenRidge(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#2b3a55');
  sky.addColorStop(0.45, '#e8815a');
  sky.addColorStop(0.7, '#f6c15c');
  sky.addColorStop(1, '#fbe1a7');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  const sunGrad = ctx.createRadialGradient(w * 0.5, h * 0.62, 10, w * 0.5, h * 0.62, w * 0.14);
  sunGrad.addColorStop(0, 'rgba(255,244,214,0.95)');
  sunGrad.addColorStop(1, 'rgba(255,244,214,0)');
  ctx.fillStyle = sunGrad;
  ctx.beginPath();
  ctx.arc(w * 0.5, h * 0.62, w * 0.14, 0, Math.PI * 2);
  ctx.fill();

  drawRidgeLayer(ctx, w, h, h * 0.68, '#1b2436', 0.35);
  drawRidgeLayer(ctx, w, h, h * 0.78, '#141a28', 0.5);
  drawRidgeLayer(ctx, w, h, h * 0.9, '#0d111c', 0.65);
}

function drawCoolStudio(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#0d1b2a');
  bg.addColorStop(0.5, '#1b3a4b');
  bg.addColorStop(1, '#2f6690');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  const glow = ctx.createRadialGradient(w * 0.38, h * 0.42, 10, w * 0.38, h * 0.42, w * 0.32);
  glow.addColorStop(0, 'rgba(190,225,235,0.55)');
  glow.addColorStop(1, 'rgba(190,225,235,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(w * 0.38, h * 0.42, w * 0.32, 0, Math.PI * 2);
  ctx.fill();

  const vig = ctx.createRadialGradient(w * 0.5, h * 0.5, h * 0.3, w * 0.5, h * 0.5, h * 0.75);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.45)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);
}

function drawMonochromeStudy(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.fillStyle = '#c9c6bd';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#26251f';
  ctx.beginPath();
  ctx.moveTo(0, h * 0.15);
  ctx.lineTo(w * 0.62, 0);
  ctx.lineTo(w, h * 0.55);
  ctx.lineTo(w * 0.7, h);
  ctx.lineTo(0, h * 0.85);
  ctx.closePath();
  ctx.fill();
  const sheen = ctx.createLinearGradient(0, 0, w, h);
  sheen.addColorStop(0, 'rgba(255,255,255,0.18)');
  sheen.addColorStop(0.5, 'rgba(255,255,255,0)');
  sheen.addColorStop(1, 'rgba(0,0,0,0.15)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, w, h);
}

function drawUrbanDusk(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#2a1e3d');
  sky.addColorStop(0.55, '#5c3a63');
  sky.addColorStop(1, '#c9683f');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
  const moon = ctx.createRadialGradient(w * 0.78, h * 0.22, 4, w * 0.78, h * 0.22, w * 0.05);
  moon.addColorStop(0, 'rgba(255,244,224,0.9)');
  moon.addColorStop(1, 'rgba(255,244,224,0)');
  ctx.fillStyle = moon;
  ctx.beginPath();
  ctx.arc(w * 0.78, h * 0.22, w * 0.05, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#150f1e';
  let x = 0;
  let seed = 1;
  while (x < w) {
    seed = (seed * 9301 + 49297) % 233280;
    const bw = w * 0.04 + (seed / 233280) * w * 0.05;
    seed = (seed * 9301 + 49297) % 233280;
    const bh = h * 0.2 + (seed / 233280) * h * 0.35;
    ctx.fillRect(x, h - bh, bw, bh);
    x += bw + w * 0.008;
  }
}

const DEMO_SPECS: DemoImageSpec[] = [
  { filename: 'Demo — Golden Ridge.jpg', width: 1600, height: 1067, draw: drawGoldenRidge },
  { filename: 'Demo — Cool Studio.jpg', width: 1600, height: 1067, draw: drawCoolStudio },
  { filename: 'Demo — Monochrome Study.jpg', width: 1600, height: 1067, draw: drawMonochromeStudy },
  { filename: 'Demo — Urban Dusk.jpg', width: 1600, height: 1067, draw: drawUrbanDusk },
];

/** Procedurally generated (not real photographs — avoids any licensing question) placeholder images for first-run demo mode. */
export async function generateDemoImages(): Promise<GeneratedDemoImage[]> {
  const results: GeneratedDemoImage[] = [];
  for (const spec of DEMO_SPECS) {
    const canvas = document.createElement('canvas');
    canvas.width = spec.width;
    canvas.height = spec.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) continue;
    spec.draw(ctx, spec.width, spec.height);
    const blob: Blob | null = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.92));
    if (blob) results.push({ filename: spec.filename, blob, width: spec.width, height: spec.height });
  }
  return results;
}
