// All shaders are GLSL ES 3.00 (WebGL2). Every adjustment below is real math
// applied to real pixels — there is no slider in the UI that isn't wired to
// one of these functions. Where an effect is a deliberate simplification of
// Adobe's proprietary (and non-public) algorithms, that's noted inline.

export const VERTEX_SHADER = `#version 300 es
layout(location = 0) in vec2 a_position;
layout(location = 1) in vec2 a_uv;
out vec2 v_uv;
void main() {
  v_uv = a_uv;
  gl_Position = vec4(a_position, 0.0, 1.0);
}
`;

/** Shared math: color space conversion, hue-band weighting, hashing. Prepended to shaders that need it. */
export const GLSL_COMMON = `#version 300 es
precision highp float;

float luminance(vec3 c) {
  return dot(c, vec3(0.2126, 0.7152, 0.0722));
}

vec3 rgb2hsv(vec3 c) {
  vec4 K = vec4(0.0, -1.0 / 3.0, 2.0 / 3.0, -1.0);
  vec4 p = mix(vec4(c.bg, K.wz), vec4(c.gb, K.xy), step(c.b, c.g));
  vec4 q = mix(vec4(p.xyw, c.r), vec4(c.r, p.yzx), step(p.x, c.r));
  float d = q.x - min(q.w, q.y);
  float e = 1.0e-10;
  return vec3(abs(q.z + (q.w - q.y) / (6.0 * d + e)), d / (q.x + e), q.x);
}

vec3 hsv2rgb(vec3 c) {
  vec4 K = vec4(1.0, 2.0 / 3.0, 1.0 / 3.0, 3.0);
  vec3 p = abs(fract(c.xxx + K.xyz) * 6.0 - K.www);
  return c.z * mix(K.xxx, clamp(p - K.xxx, 0.0, 1.0), c.y);
}

float hueBandWeight(float hueDeg, float centerDeg, float widthDeg) {
  float diff = abs(hueDeg - centerDeg);
  diff = min(diff, 360.0 - diff);
  return clamp(1.0 - diff / widthDeg, 0.0, 1.0);
}

/** A zero-mean color direction at a hue/saturation, so sat=0 always yields exactly vec3(0). */
vec3 gradeTint(float hueDeg, float sat01) {
  vec3 full = hsv2rgb(vec3(hueDeg / 360.0, 1.0, 1.0));
  float meanC = (full.r + full.g + full.b) / 3.0;
  return (full - vec3(meanC)) * sat01;
}

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
`;

/**
 * Separable Gaussian blur, one direction per draw call (run horizontal then
 * vertical). Reused at two output resolutions to cheaply produce both the
 * small-radius reference (Texture/Sharpen/Masking) and the large-radius,
 * downsampled reference (Clarity/Dehaze) — see GLRenderer for target sizing.
 */
export const BLUR_FRAGMENT_SHADER = `#version 300 es
precision highp float;
in vec2 v_uv;
out vec4 fragColor;

uniform sampler2D u_source;
uniform vec2 u_direction;
uniform vec2 u_texelSize;
uniform float u_sigma;

void main() {
  float sigma = max(u_sigma, 0.6);
  float twoSigma2 = 2.0 * sigma * sigma;
  vec3 sum = vec3(0.0);
  float weightSum = 0.0;
  const int TAPS = 16;
  for (int i = -TAPS; i <= TAPS; i++) {
    float fi = float(i);
    float w = exp(-(fi * fi) / twoSigma2);
    vec2 offset = u_direction * u_texelSize * fi;
    sum += texture(u_source, v_uv + offset).rgb * w;
    weightSum += w;
  }
  fragColor = vec4(sum / max(weightSum, 0.0001), 1.0);
}
`;

export const DEVELOP_FRAGMENT_SHADER =
  GLSL_COMMON +
  `
in vec2 v_uv;
out vec4 fragColor;

uniform sampler2D u_image;
uniform sampler2D u_blurSmall;
uniform sampler2D u_blurLarge;
uniform sampler2D u_curveLUT;
uniform vec2 u_resolution;

uniform float u_exposure, u_contrast, u_highlights, u_shadows, u_whites, u_blacks;
uniform float u_temperature, u_tint, u_vibrance, u_saturation;
uniform float u_texture, u_clarity, u_dehaze;
uniform float u_vignetteAmount, u_vignetteMidpoint, u_vignetteFeather;
uniform float u_grain, u_grainSize;
uniform float u_sharpenAmount, u_sharpenDetail, u_sharpenMasking;
uniform float u_noiseReduction, u_colorNoiseReduction;
uniform float u_chromaticAberration;
uniform float u_hslHue[8];
uniform float u_hslSat[8];
uniform float u_hslLum[8];
uniform float u_gradeShadowsHue, u_gradeShadowsSat;
uniform float u_gradeMidtonesHue, u_gradeMidtonesSat;
uniform float u_gradeHighlightsHue, u_gradeHighlightsSat;
uniform float u_gradeGlobalHue, u_gradeGlobalSat;
uniform float u_gradeBlending, u_gradeBalance;
uniform float u_calRedHue, u_calRedSat;
uniform float u_calGreenHue, u_calGreenSat;
uniform float u_calBlueHue, u_calBlueSat;
uniform float u_calShadowHue, u_calShadowAmt;

vec3 sampleWithCA(vec2 uv) {
  if (u_chromaticAberration <= 0.0) return texture(u_image, uv).rgb;
  vec2 centered = uv - vec2(0.5);
  float dist = length(centered);
  vec2 dir = dist > 0.0001 ? centered / dist : vec2(0.0);
  float amt = (u_chromaticAberration / 100.0) * 0.006 * dist;
  vec2 offset = dir * amt;
  float r = texture(u_image, uv - offset).r;
  float g = texture(u_image, uv).g;
  float b = texture(u_image, uv + offset).b;
  return vec3(r, g, b);
}

vec3 applyWhiteBalance(vec3 c) {
  float t = u_temperature / 100.0;
  float ti = u_tint / 100.0;
  c.r *= 1.0 + t * 0.35 + ti * 0.05;
  c.g *= 1.0 - ti * 0.15;
  c.b *= 1.0 - t * 0.35 + ti * 0.05;
  return c;
}

vec3 applyHighlightsShadows(vec3 c) {
  float lum = luminance(c);
  float shadowMask = 1.0 - smoothstep(0.0, 0.55, lum);
  float highlightMask = smoothstep(0.45, 1.0, lum);
  c += vec3((u_shadows / 100.0) * 0.35 * shadowMask);
  c += vec3((u_highlights / 100.0) * 0.35 * highlightMask);
  return c;
}

vec3 applyWhitesBlacks(vec3 c) {
  float blackPoint = -(u_blacks / 100.0) * 0.2;
  float whitePoint = 1.0 - (u_whites / 100.0) * 0.2;
  return (c - vec3(blackPoint)) / max(whitePoint - blackPoint, 0.05);
}

vec3 applyBasicTonal(vec3 c) {
  c = applyWhiteBalance(c);
  c *= pow(2.0, u_exposure);
  c = applyHighlightsShadows(c);
  c = applyWhitesBlacks(c);
  float contrastFactor = 1.0 + (u_contrast / 100.0) * 0.8;
  c = (c - vec3(0.5)) * contrastFactor + vec3(0.5);
  return c;
}

vec3 applyVibranceSaturation(vec3 c) {
  vec3 gray = vec3(luminance(c));
  c = mix(gray, c, 1.0 + u_saturation / 100.0);
  float maxC = max(c.r, max(c.g, c.b));
  float minC = min(c.r, min(c.g, c.b));
  float currentSat = clamp(maxC - minC, 0.0, 1.0);
  float vibFactor = 1.0 + (u_vibrance / 100.0) * (1.0 - currentSat) * 1.2;
  vec3 gray2 = vec3(luminance(c));
  return mix(gray2, c, vibFactor);
}

float edgeMagnitude(vec2 uv, vec2 texel) {
  float tl = luminance(texture(u_image, uv + texel * vec2(-1.0, -1.0)).rgb);
  float t = luminance(texture(u_image, uv + texel * vec2(0.0, -1.0)).rgb);
  float tr = luminance(texture(u_image, uv + texel * vec2(1.0, -1.0)).rgb);
  float l = luminance(texture(u_image, uv + texel * vec2(-1.0, 0.0)).rgb);
  float r = luminance(texture(u_image, uv + texel * vec2(1.0, 0.0)).rgb);
  float bl = luminance(texture(u_image, uv + texel * vec2(-1.0, 1.0)).rgb);
  float b = luminance(texture(u_image, uv + texel * vec2(0.0, 1.0)).rgb);
  float br = luminance(texture(u_image, uv + texel * vec2(1.0, 1.0)).rgb);
  float gx = -tl - 2.0 * l - bl + tr + 2.0 * r + br;
  float gy = -tl - 2.0 * t - tr + bl + 2.0 * b + br;
  return clamp(length(vec2(gx, gy)), 0.0, 1.0);
}

vec3 applySharpen(vec3 c, vec3 blurSmall, vec2 uv, vec2 texel) {
  if (u_sharpenAmount <= 0.0) return c;
  float detailBias = mix(0.4, 1.4, u_sharpenDetail / 100.0);
  vec3 highFreq = (c - blurSmall) * detailBias;
  float edge = edgeMagnitude(uv, texel);
  float maskFactor = mix(1.0, edge, u_sharpenMasking / 100.0);
  return c + highFreq * (u_sharpenAmount / 100.0) * maskFactor;
}

vec3 applyNoiseReduction(vec3 c, vec3 blurSmall, vec2 uv, vec2 texel) {
  if (u_noiseReduction <= 0.0) return c;
  float edge = edgeMagnitude(uv, texel);
  float edgeProtect = clamp(1.0 - edge * 3.0, 0.0, 1.0);
  float blend = (u_noiseReduction / 100.0) * mix(0.15, 0.85, edgeProtect);
  return mix(c, blurSmall, blend);
}

vec3 applyColorNoiseReduction(vec3 c, vec3 blurSmall) {
  if (u_colorNoiseReduction <= 0.0) return c;
  float lum = luminance(c);
  vec3 chroma = c - vec3(lum);
  vec3 blurChroma = blurSmall - vec3(luminance(blurSmall));
  vec3 smoothed = mix(chroma, blurChroma, u_colorNoiseReduction / 100.0);
  return vec3(lum) + smoothed;
}

vec3 applyTexture(vec3 c, vec3 blurSmall) {
  return c + (c - blurSmall) * (u_texture / 100.0) * 0.6;
}

vec3 applyClarity(vec3 c, vec3 blurLarge) {
  float lum = luminance(c);
  float midWeight = 1.0 - clamp(abs(lum - 0.5) * 1.6, 0.0, 1.0);
  float weight = mix(1.0, midWeight, 0.6);
  return c + (c - blurLarge) * (u_clarity / 100.0) * 0.5 * weight;
}

vec3 applyDehaze(vec3 c, vec3 blurLarge) {
  float amt = u_dehaze / 100.0;
  return c + (c - blurLarge) * amt * 0.6 - vec3(0.05) * amt;
}

vec3 applyHslMixer(vec3 c) {
  vec3 hsv = rgb2hsv(c);
  float hueDeg = hsv.x * 360.0;
  float centers[8];
  centers[0] = 0.0; centers[1] = 30.0; centers[2] = 60.0; centers[3] = 120.0;
  centers[4] = 180.0; centers[5] = 240.0; centers[6] = 275.0; centers[7] = 315.0;
  float hueShift = 0.0;
  float satShift = 0.0;
  float lumShift = 0.0;
  for (int i = 0; i < 8; i++) {
    float w = hueBandWeight(hueDeg, centers[i], 45.0);
    hueShift += w * u_hslHue[i];
    satShift += w * u_hslSat[i];
    lumShift += w * u_hslLum[i];
  }
  hsv.x = fract(hsv.x + (hueShift / 100.0) * (30.0 / 360.0));
  hsv.y = clamp(hsv.y * (1.0 + satShift / 100.0), 0.0, 1.0);
  vec3 rgb = hsv2rgb(hsv);
  rgb += vec3((lumShift / 100.0) * 0.18);
  return rgb;
}

vec3 applyToneCurve(vec3 c) {
  float rM = texture(u_curveLUT, vec2(clamp(c.r, 0.0, 1.0), 0.5)).a;
  float gM = texture(u_curveLUT, vec2(clamp(c.g, 0.0, 1.0), 0.5)).a;
  float bM = texture(u_curveLUT, vec2(clamp(c.b, 0.0, 1.0), 0.5)).a;
  float rF = texture(u_curveLUT, vec2(rM, 0.5)).r;
  float gF = texture(u_curveLUT, vec2(gM, 0.5)).g;
  float bF = texture(u_curveLUT, vec2(bM, 0.5)).b;
  return vec3(rF, gF, bF);
}

vec3 applyColorGrading(vec3 c) {
  float lum = luminance(c);
  float balance = u_gradeBalance / 100.0;
  float shadowPivot = clamp(0.35 - balance * 0.15, 0.05, 0.6);
  float highlightPivot = clamp(0.65 - balance * 0.15, 0.4, 0.95);
  float blend = mix(0.05, 0.4, u_gradeBlending / 100.0);
  float wShadow = 1.0 - smoothstep(shadowPivot - blend, shadowPivot + blend, lum);
  float wHighlight = smoothstep(highlightPivot - blend, highlightPivot + blend, lum);
  float wMid = clamp(1.0 - wShadow - wHighlight, 0.0, 1.0);
  vec3 shadowTint = gradeTint(u_gradeShadowsHue, u_gradeShadowsSat / 100.0) * wShadow;
  vec3 midTint = gradeTint(u_gradeMidtonesHue, u_gradeMidtonesSat / 100.0) * wMid;
  vec3 highTint = gradeTint(u_gradeHighlightsHue, u_gradeHighlightsSat / 100.0) * wHighlight;
  vec3 globalTint = gradeTint(u_gradeGlobalHue, u_gradeGlobalSat / 100.0);
  return c + (shadowTint + midTint + highTint) * 0.35 + globalTint * 0.25;
}

vec3 applyCalibration(vec3 c) {
  vec3 hsv = rgb2hsv(c);
  float hueDeg = hsv.x * 360.0;
  float wR = hueBandWeight(hueDeg, 0.0, 70.0);
  float wG = hueBandWeight(hueDeg, 120.0, 70.0);
  float wB = hueBandWeight(hueDeg, 240.0, 70.0);
  float hueShift = wR * u_calRedHue + wG * u_calGreenHue + wB * u_calBlueHue;
  float satShift = wR * u_calRedSat + wG * u_calGreenSat + wB * u_calBlueSat;
  hsv.x = fract(hsv.x + (hueShift / 100.0) * (20.0 / 360.0));
  hsv.y = clamp(hsv.y * (1.0 + satShift / 100.0), 0.0, 1.0);
  vec3 rgb = hsv2rgb(hsv);
  float shadowWeight = 1.0 - smoothstep(0.0, 0.45, luminance(rgb));
  rgb += gradeTint(u_calShadowHue, u_calShadowAmt / 100.0) * shadowWeight * 0.5;
  return rgb;
}

vec3 applyVignette(vec3 c, vec2 uv) {
  if (abs(u_vignetteAmount) < 0.001) return c;
  vec2 centered = uv - vec2(0.5);
  centered.x *= u_resolution.x / max(u_resolution.y, 1.0);
  float dist = length(centered);
  float mid = mix(0.15, 0.75, u_vignetteMidpoint / 100.0);
  float feather = mix(0.05, 0.9, u_vignetteFeather / 100.0);
  float fall = smoothstep(mid, mid + feather, dist);
  float factor = 1.0 + (u_vignetteAmount / 100.0) * fall * 0.85;
  return c * clamp(factor, 0.0, 2.0);
}

vec3 applyGrain(vec3 c) {
  if (u_grain <= 0.0) return c;
  float scale = mix(1.0, 3.0, u_grainSize / 100.0);
  vec2 grainCoord = floor(gl_FragCoord.xy / scale) * scale;
  float n = hash12(grainCoord) - 0.5;
  return c + vec3(n) * (u_grain / 100.0) * 0.15;
}

void main() {
  vec2 uv = v_uv;
  vec2 texel = 1.0 / u_resolution;

  vec3 raw = sampleWithCA(uv);
  vec3 color = applyBasicTonal(raw);
  vec3 blurSmall = applyBasicTonal(texture(u_blurSmall, uv).rgb);
  vec3 blurLarge = applyBasicTonal(texture(u_blurLarge, uv).rgb);

  color = applyVibranceSaturation(color);
  color = applyTexture(color, blurSmall);
  color = applyClarity(color, blurLarge);
  color = applyDehaze(color, blurLarge);
  color = applySharpen(color, blurSmall, uv, texel);
  color = applyNoiseReduction(color, blurSmall, uv, texel);
  color = applyColorNoiseReduction(color, blurSmall);
  color = applyHslMixer(color);
  color = applyToneCurve(color);
  color = applyColorGrading(color);
  color = applyCalibration(color);
  color = applyVignette(color, uv);
  color = applyGrain(color);

  fragColor = vec4(clamp(color, 0.0, 1.0), 1.0);
}
`;

/**
 * Applied as its own pass per local-adjustment layer (brush / linear / radial),
 * composited on top of the previous pass's output. Local Clarity/Sharpness use
 * a simplified local-contrast push rather than the frequency-based technique
 * in the global Effects/Detail panels, to avoid an extra blur pass per layer.
 */
export const LOCAL_ADJUST_FRAGMENT_SHADER =
  GLSL_COMMON +
  `
in vec2 v_uv;
out vec4 fragColor;

uniform sampler2D u_base;
uniform sampler2D u_maskTex;
uniform int u_maskType; // 1 = linear, 2 = radial, 3 = brush
uniform vec2 u_start; // linear: line start. radial: ellipse center.
uniform vec2 u_end; // linear: line end.
uniform float u_radiusX;
uniform float u_radiusY;
uniform float u_rotation; // degrees
uniform float u_feather; // 0..100
uniform float u_invert; // 0 or 1

uniform float u_exposure, u_contrast, u_highlights, u_shadows;
uniform float u_temperature, u_saturation, u_clarity, u_sharpness;

float computeMask(vec2 uv) {
  float m = 0.0;
  if (u_maskType == 1) {
    vec2 dir = u_end - u_start;
    float len2 = max(dot(dir, dir), 0.0001);
    float t = dot(uv - u_start, dir) / len2;
    m = clamp(t, 0.0, 1.0);
  } else if (u_maskType == 2) {
    vec2 d = uv - u_start;
    float rad = radians(u_rotation);
    float cs = cos(rad);
    float sn = sin(rad);
    vec2 rotated = vec2(d.x * cs + d.y * sn, -d.x * sn + d.y * cs);
    rotated.x /= max(u_radiusX, 0.001);
    rotated.y /= max(u_radiusY, 0.001);
    float dist = length(rotated);
    float featherAmt = max(u_feather / 100.0, 0.001);
    m = 1.0 - smoothstep(1.0 - featherAmt, 1.0, dist);
  } else if (u_maskType == 3) {
    m = texture(u_maskTex, uv).r;
  }
  if (u_invert > 0.5) m = 1.0 - m;
  return clamp(m, 0.0, 1.0);
}

void main() {
  vec2 uv = v_uv;
  vec3 c = texture(u_base, uv).rgb;
  float m = computeMask(uv);
  if (m <= 0.001) {
    fragColor = vec4(c, 1.0);
    return;
  }

  vec3 adjusted = c;
  adjusted.r *= 1.0 + (u_temperature / 100.0) * 0.3;
  adjusted.b *= 1.0 - (u_temperature / 100.0) * 0.3;
  adjusted *= pow(2.0, u_exposure);
  float lum = luminance(adjusted);
  float shadowMask = 1.0 - smoothstep(0.0, 0.55, lum);
  float highlightMask = smoothstep(0.45, 1.0, lum);
  adjusted += vec3((u_shadows / 100.0) * 0.3 * shadowMask);
  adjusted += vec3((u_highlights / 100.0) * 0.3 * highlightMask);
  float contrastFactor = 1.0 + (u_contrast / 100.0) * 0.6;
  adjusted = (adjusted - vec3(0.5)) * contrastFactor + vec3(0.5);
  vec3 gray = vec3(luminance(adjusted));
  adjusted = mix(gray, adjusted, 1.0 + u_saturation / 100.0);
  float localPunch = (u_clarity / 100.0 + u_sharpness / 100.0 * 0.5) * 0.25;
  adjusted = (adjusted - vec3(0.5)) * (1.0 + localPunch) + vec3(0.5);

  vec3 result = mix(c, adjusted, m);
  fragColor = vec4(clamp(result, 0.0, 1.0), 1.0);
}
`;

/** Final pass: maps the developed (full, uncropped) image through crop + straighten + flip onto the output canvas. */
export const PRESENT_FRAGMENT_SHADER = `#version 300 es
precision highp float;
in vec2 v_uv;
out vec4 fragColor;

uniform sampler2D u_source;
uniform vec2 u_cropOrigin;
uniform vec2 u_cropSize;
uniform float u_rotation; // radians
uniform vec2 u_flip;

void main() {
  vec2 centered = (v_uv - 0.5) * u_flip;
  float cs = cos(u_rotation);
  float sn = sin(u_rotation);
  vec2 rotated = vec2(centered.x * cs - centered.y * sn, centered.x * sn + centered.y * cs);
  vec2 cropUV = u_cropOrigin + (rotated + 0.5) * u_cropSize;
  if (cropUV.x < 0.0 || cropUV.x > 1.0 || cropUV.y < 0.0 || cropUV.y > 1.0) {
    fragColor = vec4(0.043, 0.043, 0.043, 1.0);
    return;
  }
  fragColor = texture(u_source, cropUV);
}
`;
