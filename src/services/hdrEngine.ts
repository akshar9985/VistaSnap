import { BlueSkyStyle, HDRStylePreset, PhotoEditState } from '../types/models';

export interface RGBPixel {
  r: number;
  g: number;
  b: number;
}

export interface HDRBracketPlan {
  frameCount: number;
  evOffsets: number[];
  recommendedDelayMs: number;
  presetLabel: string;
}

export function buildHDRBracketPlan(preset: HDRStylePreset): HDRBracketPlan {
  switch (preset) {
    case 'interiorBright':
      return { frameCount: 3, evOffsets: [-2.0, 0.0, 2.0], recommendedDelayMs: 140, presetLabel: 'Bright Interior HDR' };
    case 'exteriorCrisp':
      return { frameCount: 3, evOffsets: [-1.5, 0.0, 1.5], recommendedDelayMs: 110, presetLabel: 'Crisp Exterior HDR' };
    case 'twilightWarm':
      return { frameCount: 5, evOffsets: [-3.0, -1.5, 0.0, 1.5, 3.0], recommendedDelayMs: 180, presetLabel: 'Twilight HDR' };
    case 'autoHDR':
    default:
      return { frameCount: 3, evOffsets: [-2.0, 0.0, 2.0], recommendedDelayMs: 120, presetLabel: 'One-Tap Auto HDR' };
  }
}

export function computeMertensPixelWeight(pixel: RGBPixel): number {
  const r = clamp01(pixel.r / 255);
  const g = clamp01(pixel.g / 255);
  const b = clamp01(pixel.b / 255);
  const sigmaSq = 2 * 0.22 * 0.22;
  const dr = r - 0.54;
  const dg = g - 0.54;
  const db = b - 0.54;
  const wellExposed = Math.exp(-(dr * dr + dg * dg + db * db) / sigmaSq);
  const mean = (r + g + b) / 3;
  const saturation = Math.sqrt(((r - mean) ** 2 + (g - mean) ** 2 + (b - mean) ** 2) / 3);
  return Math.max(1e-4, wellExposed * (0.35 + saturation));
}

export function fuseBracketPixels(exposures: RGBPixel[], windowRecoveryStrength = 65): RGBPixel {
  if (exposures.length === 0) return { r: 0, g: 0, b: 0 };
  if (exposures.length === 1) return exposures[0];

  let sumW = 0, accR = 0, accG = 0, accB = 0;
  for (const px of exposures) {
    const w = computeMertensPixelWeight(px);
    sumW += w;
    accR += px.r * w;
    accG += px.g * w;
    accB += px.b * w;
  }

  let outR = accR / sumW;
  let outG = accG / sumW;
  let outB = accB / sumW;

  const avgLuma = (0.2126 * outR + 0.7152 * outG + 0.0722 * outB) / 255;
  if (avgLuma > 0.78 && windowRecoveryStrength > 0) {
    const darkest = exposures.reduce((minPx, cur) => {
      const lMin = 0.2126 * minPx.r + 0.7152 * minPx.g + 0.0722 * minPx.b;
      const lCur = 0.2126 * cur.r + 0.7152 * cur.g + 0.0722 * cur.b;
      return lCur < lMin ? cur : minPx;
    });
    const pullAlpha = clamp01(((avgLuma - 0.78) / 0.22) * (windowRecoveryStrength / 100) * 0.75);
    outR = outR * (1 - pullAlpha) + darkest.r * pullAlpha;
    outG = outG * (1 - pullAlpha) + darkest.g * pullAlpha;
    outB = outB * (1 - pullAlpha) + darkest.b * pullAlpha;
  }

  return { r: Math.round(clamp255(outR)), g: Math.round(clamp255(outG)), b: Math.round(clamp255(outB)) };
}

export function computeOvercastSkyMaskWeight(pixel: RGBPixel, normalizedYFromTop: number): number {
  if (normalizedYFromTop > 0.62) return 0;
  const r = pixel.r / 255, g = pixel.g / 255, b = pixel.b / 255;
  const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const maxC = Math.max(r, g, b), minC = Math.min(r, g, b);
  const sat = maxC > 0 ? (maxC - minC) / maxC : 0;
  const brightnessGate = smoothstep(0.56, 0.78, luma);
  const neutralOrCoolGate = b >= r * 0.85 ? 1.0 : 0.35;
  const lowSatGate = 1.0 - smoothstep(0.28, 0.55, sat);
  const verticalPrior = 1.0 - smoothstep(0.35, 0.62, normalizedYFromTop);
  return clamp01(brightnessGate * neutralOrCoolGate * lowSatGate * verticalPrior);
}

export function getSkyPalette(style: BlueSkyStyle): { top: RGBPixel; horizon: RGBPixel; label: string } {
  switch (style) {
    case 'clearSummer': return { top: { r: 28, g: 126, b: 214 }, horizon: { r: 165, g: 216, b: 255 }, label: 'Clear Blue Sky' };
    case 'softClouds': return { top: { r: 51, g: 154, b: 240 }, horizon: { r: 218, g: 238, b: 255 }, label: 'Blue Sky & Soft Clouds' };
    case 'goldenHour': return { top: { r: 59, g: 130, b: 210 }, horizon: { r: 253, g: 200, b: 145 }, label: 'Golden Sunset Sky' };
    case 'twilightBlue': return { top: { r: 23, g: 37, b: 84 }, horizon: { r: 124, g: 134, b: 196 }, label: 'Twilight Blue Hour' };
    default: return { top: { r: 255, g: 255, b: 255 }, horizon: { r: 255, g: 255, b: 255 }, label: 'Original Sky' };
  }
}

export function applyBlueSkyToPixel(pixel: RGBPixel, normalizedYFromTop: number, style: BlueSkyStyle, intensity: number): RGBPixel {
  if (style === 'none' || intensity <= 0) return pixel;
  const mask = computeOvercastSkyMaskWeight(pixel, normalizedYFromTop);
  if (mask <= 0.01) return pixel;
  const palette = getSkyPalette(style);
  const t = clamp01(normalizedYFromTop / 0.55);
  const skyR = palette.top.r * (1 - t) + palette.horizon.r * t;
  const skyG = palette.top.g * (1 - t) + palette.horizon.g * t;
  const skyB = palette.top.b * (1 - t) + palette.horizon.b * t;
  const alpha = clamp01(mask * (intensity / 100) * 0.88);
  return {
    r: Math.round(clamp255(pixel.r * (1 - alpha) + skyR * alpha)),
    g: Math.round(clamp255(pixel.g * (1 - alpha) + skyG * alpha)),
    b: Math.round(clamp255(pixel.b * (1 - alpha) + skyB * alpha)),
  };
}

export function computeVisualPreviewStyle(edits: PhotoEditState) {
  const skyPalette = getSkyPalette(edits.blueSkyStyle);
  const skyAlpha = edits.blueSkyStyle === 'none' ? 0 : clamp01((edits.blueSkyIntensity / 100) * 0.45);
  const warmTint =
    edits.warmth > 0
      ? `rgba(255, 196, 120, ${((edits.warmth / 50) * 0.16).toFixed(3)})`
      : edits.warmth < 0
      ? `rgba(125, 195, 255, ${((Math.abs(edits.warmth) / 50) * 0.16).toFixed(3)})`
      : 'transparent';

  return {
    rotationDeg: edits.straightenDegrees,
    brightnessOverlayColor:
      edits.brightness > 0
        ? `rgba(255, 255, 255, ${((edits.brightness / 50) * 0.18).toFixed(3)})`
        : edits.brightness < 0
        ? `rgba(0, 0, 0, ${((Math.abs(edits.brightness) / 50) * 0.28).toFixed(3)})`
        : 'transparent',
    warmthOverlayColor: warmTint,
    skyGradientTop: `rgba(${skyPalette.top.r}, ${skyPalette.top.g}, ${skyPalette.top.b}, ${skyAlpha.toFixed(3)})`,
    skyGradientMid: `rgba(${skyPalette.horizon.r}, ${skyPalette.horizon.g}, ${skyPalette.horizon.b}, ${(skyAlpha * 0.5).toFixed(3)})`,
    lawnOverlayColor: edits.lawnBoost > 0 ? `rgba(22, 163, 74, ${((edits.lawnBoost / 100) * 0.18).toFixed(3)})` : 'transparent',
  };
}

function clamp01(v: number): number { return Math.max(0, Math.min(1, v)); }
function clamp255(v: number): number { return Math.max(0, Math.min(255, v)); }
function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / Math.max(1e-5, edge1 - edge0));
  return t * t * (3 - 2 * t);
}
