import type { EditParams, LocalAdjustLayer } from '../../types';
import { packCurveLUTTexture } from '../adjustments/curve';
import {
  VERTEX_SHADER,
  BLUR_FRAGMENT_SHADER,
  DEVELOP_FRAGMENT_SHADER,
  LOCAL_ADJUST_FRAGMENT_SHADER,
  PRESENT_FRAGMENT_SHADER,
} from './shaders';

/**
 * ORIENTATION CONVENTION (read this before touching UV math anywhere below):
 * We set UNPACK_FLIP_Y_WEBGL=true once, globally, and use a standard quad
 * where clip (-1,-1) [bottom-left] -> uv(0,0) and clip (1,1) [top-right] ->
 * uv(1,1). That makes uv.y=1 "top of image" everywhere, consistently, across
 * every pass (source upload, every FBO, every mask). All normalized
 * coordinates that come FROM the UI (crop rect, gradient points, brush
 * strokes) use the natural DOM convention instead (y=0 is top, increasing
 * downward), because that's what pointer events give you for free. The only
 * place those two conventions meet is at the GL boundary in this file, via
 * `flipY()` below — never anywhere else.
 */
const flipY = (domY: number) => 1 - domY;

const MAX_WORKING_DIMENSION = 2048;
const MAX_EXPORT_DIMENSION = 6000;
const HISTOGRAM_SIZE = 200;

export interface HistogramResult {
  red: Uint32Array;
  green: Uint32Array;
  blue: Uint32Array;
  luminance: Uint32Array;
  clippedBlacks: number;
  clippedWhites: number;
}

export interface ExportOptions {
  format: 'jpeg' | 'png' | 'webp';
  quality: number; // 0..1
  width: number;
  height: number;
}

interface Surface {
  framebuffer: WebGLFramebuffer;
  texture: WebGLTexture;
  width: number;
  height: number;
}

function compileShader(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader {
  const shader = gl.createShader(type);
  if (!shader) throw new Error('Unable to allocate a WebGL shader object.');
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(shader);
    gl.deleteShader(shader);
    throw new Error(`Shader failed to compile: ${log}`);
  }
  return shader;
}

function linkProgram(gl: WebGL2RenderingContext, vertexSrc: string, fragmentSrc: string): WebGLProgram {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vertexSrc);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fragmentSrc);
  const program = gl.createProgram();
  if (!program) throw new Error('Unable to allocate a WebGL program object.');
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(program);
    gl.deleteProgram(program);
    throw new Error(`Program failed to link: ${log}`);
  }
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  return program;
}

function locateUniforms(
  gl: WebGL2RenderingContext,
  program: WebGLProgram,
  names: string[]
): Record<string, WebGLUniformLocation | null> {
  const out: Record<string, WebGLUniformLocation | null> = {};
  for (const name of names) out[name] = gl.getUniformLocation(program, name);
  return out;
}

function createTexture(
  gl: WebGL2RenderingContext,
  width: number,
  height: number,
  data: ArrayBufferView | null = null,
  mipmap = false
): WebGLTexture {
  const texture = gl.createTexture();
  if (!texture) throw new Error('Unable to allocate a WebGL texture object.');
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mipmap ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  if (mipmap) gl.generateMipmap(gl.TEXTURE_2D);
  return texture;
}

function createSurface(gl: WebGL2RenderingContext, width: number, height: number): Surface {
  const texture = createTexture(gl, width, height);
  const framebuffer = gl.createFramebuffer();
  if (!framebuffer) throw new Error('Unable to allocate a WebGL framebuffer object.');
  gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
  const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  if (status !== gl.FRAMEBUFFER_COMPLETE) {
    gl.deleteTexture(texture);
    gl.deleteFramebuffer(framebuffer);
    throw new Error(`Framebuffer incomplete at ${width}x${height} (status ${status}). Try a lower export resolution.`);
  }
  return { framebuffer, texture, width, height };
}

function destroySurface(gl: WebGL2RenderingContext, surface: Surface | null) {
  if (!surface) return;
  gl.deleteTexture(surface.texture);
  gl.deleteFramebuffer(surface.framebuffer);
}

export function fitWithin(width: number, height: number, maxDim: number): { width: number; height: number } {
  if (width <= maxDim && height <= maxDim) return { width: Math.round(width), height: Math.round(height) };
  const scale = maxDim / Math.max(width, height);
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

const DEVELOP_UNIFORM_NAMES = [
  'u_image', 'u_blurSmall', 'u_blurLarge', 'u_curveLUT', 'u_resolution',
  'u_exposure', 'u_contrast', 'u_highlights', 'u_shadows', 'u_whites', 'u_blacks',
  'u_temperature', 'u_tint', 'u_vibrance', 'u_saturation',
  'u_texture', 'u_clarity', 'u_dehaze',
  'u_vignetteAmount', 'u_vignetteMidpoint', 'u_vignetteFeather',
  'u_grain', 'u_grainSize',
  'u_sharpenAmount', 'u_sharpenDetail', 'u_sharpenMasking',
  'u_noiseReduction', 'u_colorNoiseReduction',
  'u_chromaticAberration',
  'u_gradeShadowsHue', 'u_gradeShadowsSat', 'u_gradeMidtonesHue', 'u_gradeMidtonesSat',
  'u_gradeHighlightsHue', 'u_gradeHighlightsSat', 'u_gradeGlobalHue', 'u_gradeGlobalSat',
  'u_gradeBlending', 'u_gradeBalance',
  'u_calRedHue', 'u_calRedSat', 'u_calGreenHue', 'u_calGreenSat', 'u_calBlueHue', 'u_calBlueSat',
  'u_calShadowHue', 'u_calShadowAmt',
];
const LOCAL_UNIFORM_NAMES = [
  'u_base', 'u_maskTex', 'u_maskType', 'u_start', 'u_end', 'u_radiusX', 'u_radiusY',
  'u_rotation', 'u_feather', 'u_invert', 'u_exposure', 'u_contrast', 'u_highlights',
  'u_shadows', 'u_temperature', 'u_saturation', 'u_clarity', 'u_sharpness',
];
const BLUR_UNIFORM_NAMES = ['u_source', 'u_direction', 'u_texelSize', 'u_sigma'];
const PRESENT_UNIFORM_NAMES = ['u_source', 'u_cropOrigin', 'u_cropSize', 'u_rotation', 'u_flip'];

export class GLRenderer {
  private gl: WebGL2RenderingContext;
  private canvas: HTMLCanvasElement;

  private developProgram: WebGLProgram;
  private localProgram: WebGLProgram;
  private blurProgram: WebGLProgram;
  private presentProgram: WebGLProgram;
  private developUniforms: Record<string, WebGLUniformLocation | null>;
  private localUniforms: Record<string, WebGLUniformLocation | null>;
  private blurUniforms: Record<string, WebGLUniformLocation | null>;
  private presentUniforms: Record<string, WebGLUniformLocation | null>;
  private hslHueLoc: WebGLUniformLocation | null;
  private hslSatLoc: WebGLUniformLocation | null;
  private hslLumLoc: WebGLUniformLocation | null;

  private quadVAO: WebGLVertexArrayObject;
  private curveLUTTexture: WebGLTexture;
  private emptyMaskTexture: WebGLTexture;
  private brushMaskTextures = new Map<string, WebGLTexture>();

  private sourceTexture: WebGLTexture | null = null;
  private workingWidth = 0;
  private workingHeight = 0;

  private blurSmallH: Surface | null = null;
  private blurSmallV: Surface | null = null;
  private blurLargeH: Surface | null = null;
  private blurLargeV: Surface | null = null;
  private developA: Surface | null = null;
  private developB: Surface | null = null;
  private histogramSurface: Surface | null = null;

  private lastHistogram: HistogramResult | null = null;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const gl = canvas.getContext('webgl2', {
      antialias: false,
      premultipliedAlpha: false,
      preserveDrawingBuffer: true,
    });
    if (!gl) throw new Error('WebGL2 is not available in this browser. Lumen Studio requires WebGL2.');
    this.gl = gl;
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);

    this.developProgram = linkProgram(gl, VERTEX_SHADER, DEVELOP_FRAGMENT_SHADER);
    this.localProgram = linkProgram(gl, VERTEX_SHADER, LOCAL_ADJUST_FRAGMENT_SHADER);
    this.blurProgram = linkProgram(gl, VERTEX_SHADER, BLUR_FRAGMENT_SHADER);
    this.presentProgram = linkProgram(gl, VERTEX_SHADER, PRESENT_FRAGMENT_SHADER);

    this.developUniforms = locateUniforms(gl, this.developProgram, DEVELOP_UNIFORM_NAMES);
    this.localUniforms = locateUniforms(gl, this.localProgram, LOCAL_UNIFORM_NAMES);
    this.blurUniforms = locateUniforms(gl, this.blurProgram, BLUR_UNIFORM_NAMES);
    this.presentUniforms = locateUniforms(gl, this.presentProgram, PRESENT_UNIFORM_NAMES);
    this.hslHueLoc = gl.getUniformLocation(this.developProgram, 'u_hslHue[0]');
    this.hslSatLoc = gl.getUniformLocation(this.developProgram, 'u_hslSat[0]');
    this.hslLumLoc = gl.getUniformLocation(this.developProgram, 'u_hslLum[0]');

    // Fullscreen quad: 2 triangles, interleaved [x, y, u, v].
    const quadData = new Float32Array([
      -1, -1, 0, 0,
      1, -1, 1, 0,
      -1, 1, 0, 1,
      -1, 1, 0, 1,
      1, -1, 1, 0,
      1, 1, 1, 1,
    ]);
    const vao = gl.createVertexArray();
    if (!vao) throw new Error('Unable to allocate a vertex array object.');
    this.quadVAO = vao;
    gl.bindVertexArray(vao);
    const vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, quadData, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 16, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 16, 8);
    gl.bindVertexArray(null);

    this.curveLUTTexture = createTexture(gl, 256, 1);
    this.emptyMaskTexture = createTexture(gl, 1, 1, new Uint8Array([0, 0, 0, 255]));
  }

  private drawQuad() {
    const gl = this.gl;
    gl.bindVertexArray(this.quadVAO);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    gl.bindVertexArray(null);
  }

  /** Loads a decoded bitmap as the working source, downscaled to a bounded, fast-to-edit resolution. */
  async setSourceImage(bitmap: ImageBitmap): Promise<void> {
    const gl = this.gl;
    const { width, height } = fitWithin(bitmap.width, bitmap.height, MAX_WORKING_DIMENSION);
    const working =
      width === bitmap.width && height === bitmap.height
        ? bitmap
        : await createImageBitmap(bitmap, { resizeWidth: width, resizeHeight: height, resizeQuality: 'high' });

    if (this.sourceTexture) gl.deleteTexture(this.sourceTexture);
    const texture = gl.createTexture();
    if (!texture) throw new Error('Unable to allocate a WebGL texture object.');
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, working);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.generateMipmap(gl.TEXTURE_2D);
    this.sourceTexture = texture;
    this.workingWidth = width;
    this.workingHeight = height;
    if (working !== bitmap) working.close();

    this.allocateWorkingSurfaces(width, height);
  }

  private allocateWorkingSurfaces(width: number, height: number) {
    const gl = this.gl;
    destroySurface(gl, this.blurSmallH);
    destroySurface(gl, this.blurSmallV);
    destroySurface(gl, this.developA);
    destroySurface(gl, this.developB);
    this.blurSmallH = createSurface(gl, width, height);
    this.blurSmallV = createSurface(gl, width, height);
    this.developA = createSurface(gl, width, height);
    this.developB = createSurface(gl, width, height);

    const large = fitWithin(width, height, Math.min(400, Math.max(64, Math.round(Math.max(width, height) / 8))));
    destroySurface(gl, this.blurLargeH);
    destroySurface(gl, this.blurLargeV);
    this.blurLargeH = createSurface(gl, large.width, large.height);
    this.blurLargeV = createSurface(gl, large.width, large.height);

    if (!this.histogramSurface) {
      const h = fitWithin(width, height, HISTOGRAM_SIZE);
      this.histogramSurface = createSurface(gl, h.width, h.height);
    }
  }

  setBrushMask(layerId: string, imageData: ImageData) {
    const gl = this.gl;
    let tex = this.brushMaskTextures.get(layerId);
    if (!tex) {
      tex = createTexture(gl, imageData.width, imageData.height);
      this.brushMaskTextures.set(layerId, tex);
    }
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, imageData.width, imageData.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, imageData.data);
  }

  removeBrushMask(layerId: string) {
    const tex = this.brushMaskTextures.get(layerId);
    if (tex) {
      this.gl.deleteTexture(tex);
      this.brushMaskTextures.delete(layerId);
    }
  }

  private runBlurPass(sourceTex: WebGLTexture, target: Surface, direction: [number, number], sigma: number) {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, target.framebuffer);
    gl.viewport(0, 0, target.width, target.height);
    gl.useProgram(this.blurProgram);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, sourceTex);
    gl.uniform1i(this.blurUniforms.u_source, 0);
    gl.uniform2f(this.blurUniforms.u_direction, direction[0], direction[1]);
    gl.uniform2f(this.blurUniforms.u_texelSize, 1 / target.width, 1 / target.height);
    gl.uniform1f(this.blurUniforms.u_sigma, sigma);
    this.drawQuad();
  }

  private updateCurveLUT(curve: EditParams['curve']) {
    const gl = this.gl;
    const packed = packCurveLUTTexture(curve, 256);
    gl.bindTexture(gl.TEXTURE_2D, this.curveLUTTexture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 256, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, packed);
  }

  private runDevelopPass(params: EditParams, target: Surface) {
    const gl = this.gl;
    const u = this.developUniforms;
    gl.bindFramebuffer(gl.FRAMEBUFFER, target.framebuffer);
    gl.viewport(0, 0, target.width, target.height);
    gl.useProgram(this.developProgram);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.sourceTexture);
    gl.uniform1i(u.u_image, 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.blurSmallV!.texture);
    gl.uniform1i(u.u_blurSmall, 1);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, this.blurLargeV!.texture);
    gl.uniform1i(u.u_blurLarge, 2);
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, this.curveLUTTexture);
    gl.uniform1i(u.u_curveLUT, 3);

    gl.uniform2f(u.u_resolution, target.width, target.height);
    const b = params.basic;
    gl.uniform1f(u.u_exposure, b.exposure);
    gl.uniform1f(u.u_contrast, b.contrast);
    gl.uniform1f(u.u_highlights, b.highlights);
    gl.uniform1f(u.u_shadows, b.shadows);
    gl.uniform1f(u.u_whites, b.whites);
    gl.uniform1f(u.u_blacks, b.blacks);
    gl.uniform1f(u.u_temperature, b.temperature);
    gl.uniform1f(u.u_tint, b.tint);
    gl.uniform1f(u.u_vibrance, b.vibrance);
    gl.uniform1f(u.u_saturation, b.saturation);

    const fx = params.effects;
    gl.uniform1f(u.u_texture, fx.texture);
    gl.uniform1f(u.u_clarity, fx.clarity);
    gl.uniform1f(u.u_dehaze, fx.dehaze);
    gl.uniform1f(u.u_vignetteAmount, fx.vignetteAmount);
    gl.uniform1f(u.u_vignetteMidpoint, fx.vignetteMidpoint);
    gl.uniform1f(u.u_vignetteFeather, fx.vignetteFeather);
    gl.uniform1f(u.u_grain, fx.grain);
    gl.uniform1f(u.u_grainSize, fx.grainSize);

    const d = params.detail;
    gl.uniform1f(u.u_sharpenAmount, d.sharpenAmount);
    gl.uniform1f(u.u_sharpenDetail, d.sharpenDetail);
    gl.uniform1f(u.u_sharpenMasking, d.sharpenMasking);
    gl.uniform1f(u.u_noiseReduction, d.noiseReduction);
    gl.uniform1f(u.u_colorNoiseReduction, d.colorNoiseReduction);

    gl.uniform1f(u.u_chromaticAberration, params.optics.removeChromaticAberration ? params.optics.chromaticAberrationAmount : 0);

    const hslHue = new Float32Array(8);
    const hslSat = new Float32Array(8);
    const hslLum = new Float32Array(8);
    const bands: (keyof typeof params.hsl)[] = ['red', 'orange', 'yellow', 'green', 'aqua', 'blue', 'purple', 'magenta'];
    bands.forEach((band, i) => {
      hslHue[i] = params.hsl[band].hue;
      hslSat[i] = params.hsl[band].saturation;
      hslLum[i] = params.hsl[band].luminance;
    });
    gl.uniform1fv(this.hslHueLoc, hslHue);
    gl.uniform1fv(this.hslSatLoc, hslSat);
    gl.uniform1fv(this.hslLumLoc, hslLum);

    const g = params.grading;
    gl.uniform1f(u.u_gradeShadowsHue, g.shadows.hue);
    gl.uniform1f(u.u_gradeShadowsSat, g.shadows.saturation);
    gl.uniform1f(u.u_gradeMidtonesHue, g.midtones.hue);
    gl.uniform1f(u.u_gradeMidtonesSat, g.midtones.saturation);
    gl.uniform1f(u.u_gradeHighlightsHue, g.highlights.hue);
    gl.uniform1f(u.u_gradeHighlightsSat, g.highlights.saturation);
    gl.uniform1f(u.u_gradeGlobalHue, g.global.hue);
    gl.uniform1f(u.u_gradeGlobalSat, g.global.saturation);
    gl.uniform1f(u.u_gradeBlending, g.blending);
    gl.uniform1f(u.u_gradeBalance, g.balance);

    const cal = params.calibration;
    gl.uniform1f(u.u_calRedHue, cal.redHue);
    gl.uniform1f(u.u_calRedSat, cal.redSaturation);
    gl.uniform1f(u.u_calGreenHue, cal.greenHue);
    gl.uniform1f(u.u_calGreenSat, cal.greenSaturation);
    gl.uniform1f(u.u_calBlueHue, cal.blueHue);
    gl.uniform1f(u.u_calBlueSat, cal.blueSaturation);
    gl.uniform1f(u.u_calShadowHue, cal.shadowTintHue);
    gl.uniform1f(u.u_calShadowAmt, cal.shadowTintAmount);

    this.drawQuad();
  }

  private runLocalAdjustPass(layer: LocalAdjustLayer, source: Surface, target: Surface) {
    const gl = this.gl;
    const u = this.localUniforms;
    gl.bindFramebuffer(gl.FRAMEBUFFER, target.framebuffer);
    gl.viewport(0, 0, target.width, target.height);
    gl.useProgram(this.localProgram);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, source.texture);
    gl.uniform1i(u.u_base, 0);

    let maskType = 0;
    let maskTex = this.emptyMaskTexture;
    if (layer.type === 'linear') {
      maskType = 1;
      gl.uniform2f(u.u_start, layer.start.x, flipY(layer.start.y));
      gl.uniform2f(u.u_end, layer.end.x, flipY(layer.end.y));
    } else if (layer.type === 'radial') {
      maskType = 2;
      gl.uniform2f(u.u_start, layer.center.x, flipY(layer.center.y));
      gl.uniform1f(u.u_radiusX, layer.radiusX);
      gl.uniform1f(u.u_radiusY, layer.radiusY);
      gl.uniform1f(u.u_rotation, layer.rotation);
      gl.uniform1f(u.u_feather, layer.feather);
    } else if (layer.type === 'brush') {
      maskType = 3;
      maskTex = this.brushMaskTextures.get(layer.id) ?? this.emptyMaskTexture;
    }
    gl.uniform1i(u.u_maskType, maskType);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, maskTex);
    gl.uniform1i(u.u_maskTex, 1);
    gl.uniform1f(u.u_invert, layer.invert ? 1 : 0);

    const p = layer.params;
    gl.uniform1f(u.u_exposure, p.exposure);
    gl.uniform1f(u.u_contrast, p.contrast);
    gl.uniform1f(u.u_highlights, p.highlights);
    gl.uniform1f(u.u_shadows, p.shadows);
    gl.uniform1f(u.u_temperature, p.temperature);
    gl.uniform1f(u.u_saturation, p.saturation);
    gl.uniform1f(u.u_clarity, p.clarity);
    gl.uniform1f(u.u_sharpness, p.sharpness);

    this.drawQuad();
  }

  /** Runs blur + develop + local-adjustment passes. Returns the final (uncropped) developed surface. */
  private runPipeline(params: EditParams): Surface {
    const sigmaSmall = Math.min(4, Math.max(1, params.detail.sharpenRadius * 1.3));
    this.runBlurPass(this.sourceTexture!, this.blurSmallH!, [1, 0], sigmaSmall);
    this.runBlurPass(this.blurSmallH!.texture, this.blurSmallV!, [0, 1], sigmaSmall);
    this.runBlurPass(this.sourceTexture!, this.blurLargeH!, [1, 0], 5);
    this.runBlurPass(this.blurLargeH!.texture, this.blurLargeV!, [0, 1], 5);

    this.updateCurveLUT(params.curve);
    this.runDevelopPass(params, this.developA!);

    let current = this.developA!;
    let other = this.developB!;
    for (const layer of params.localAdjustments) {
      if (!layer.enabled) continue;
      this.runLocalAdjustPass(layer, current, other);
      [current, other] = [other, current];
    }
    return current;
  }

  private presentTo(source: Surface, params: EditParams, viewportWidth: number, viewportHeight: number, toDefaultFramebuffer: boolean) {
    const gl = this.gl;
    const u = this.presentUniforms;
    gl.bindFramebuffer(gl.FRAMEBUFFER, toDefaultFramebuffer ? null : this.histogramSurface!.framebuffer);
    gl.viewport(0, 0, viewportWidth, viewportHeight);
    gl.useProgram(this.presentProgram);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, source.texture);
    gl.uniform1i(u.u_source, 0);

    const crop = params.crop;
    gl.uniform2f(u.u_cropOrigin, crop.x, flipY(crop.y) - crop.height);
    gl.uniform2f(u.u_cropSize, crop.width, crop.height);
    // Positive rotation = clockwise as drawn on screen; negate for the y-up GL rotation matrix.
    gl.uniform1f(u.u_rotation, (-crop.rotation * Math.PI) / 180);
    gl.uniform2f(u.u_flip, crop.flipHorizontal ? -1 : 1, crop.flipVertical ? -1 : 1);
    this.drawQuad();
  }

  /** Renders the current edit to the on-screen canvas at `displayWidth`x`displayHeight` device pixels. */
  render(params: EditParams, displayWidth: number, displayHeight: number) {
    if (!this.sourceTexture) return;
    if (this.canvas.width !== displayWidth) this.canvas.width = displayWidth;
    if (this.canvas.height !== displayHeight) this.canvas.height = displayHeight;
    const result = this.runPipeline(params);
    this.presentTo(result, params, displayWidth, displayHeight, true);
    if (this.histogramSurface) {
      this.presentTo(result, params, this.histogramSurface.width, this.histogramSurface.height, false);
      this.lastHistogram = this.readHistogramFromSurface(this.histogramSurface);
    }
  }

  getHistogram(): HistogramResult | null {
    return this.lastHistogram;
  }

  private readHistogramFromSurface(surface: Surface): HistogramResult {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, surface.framebuffer);
    const pixels = new Uint8Array(surface.width * surface.height * 4);
    gl.readPixels(0, 0, surface.width, surface.height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);

    const red = new Uint32Array(256);
    const green = new Uint32Array(256);
    const blue = new Uint32Array(256);
    const luminance = new Uint32Array(256);
    let blackPixels = 0;
    let whitePixels = 0;
    const total = surface.width * surface.height;
    for (let i = 0; i < pixels.length; i += 4) {
      const r = pixels[i];
      const g = pixels[i + 1];
      const b = pixels[i + 2];
      red[r]++;
      green[g]++;
      blue[b]++;
      luminance[Math.round(0.2126 * r + 0.7152 * g + 0.0722 * b)]++;
      if (r <= 1 && g <= 1 && b <= 1) blackPixels++;
      if (r >= 254 && g >= 254 && b >= 254) whitePixels++;
    }
    return {
      red,
      green,
      blue,
      luminance,
      clippedBlacks: total ? blackPixels / total : 0,
      clippedWhites: total ? whitePixels / total : 0,
    };
  }

  /**
   * Renders a full pipeline pass at export resolution and returns an encoded Blob.
   * Runs on a detached canvas so it never disturbs the interactive view.
   */
  async exportImage(params: EditParams, originalBitmap: ImageBitmap, options: ExportOptions): Promise<Blob> {
    const gl = this.gl;
    const target = fitWithin(options.width, options.height, MAX_EXPORT_DIMENSION);

    const exportSource = createTexture(gl, 1, 1);
    const resized =
      target.width === originalBitmap.width && target.height === originalBitmap.height
        ? originalBitmap
        : await createImageBitmap(originalBitmap, { resizeWidth: target.width, resizeHeight: target.height, resizeQuality: 'high' });
    gl.bindTexture(gl.TEXTURE_2D, exportSource);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, resized);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.generateMipmap(gl.TEXTURE_2D);
    if (resized !== originalBitmap) resized.close();

    // Swap in the export-resolution source + surfaces, run the pipeline, then restore interactive state.
    const savedSource = this.sourceTexture;
    const savedW = this.workingWidth;
    const savedH = this.workingHeight;
    const saved = {
      blurSmallH: this.blurSmallH, blurSmallV: this.blurSmallV,
      blurLargeH: this.blurLargeH, blurLargeV: this.blurLargeV,
      developA: this.developA, developB: this.developB,
    };
    this.sourceTexture = exportSource;
    try {
      this.allocateWorkingSurfaces(target.width, target.height);
      const result = this.runPipeline(params);

      gl.bindFramebuffer(gl.FRAMEBUFFER, result.framebuffer);
      const raw = new Uint8Array(result.width * result.height * 4);
      gl.readPixels(0, 0, result.width, result.height, gl.RGBA, gl.UNSIGNED_BYTE, raw);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);

      const cropPixelW = Math.max(1, Math.round(params.crop.width * target.width));
      const cropPixelH = Math.max(1, Math.round(params.crop.height * target.height));
      const exportCanvas = document.createElement('canvas');
      exportCanvas.width = cropPixelW;
      exportCanvas.height = cropPixelH;

      return await this.compositeAndEncode(raw, result.width, result.height, params, exportCanvas, options);
    } finally {
      gl.deleteTexture(exportSource);
      destroySurface(gl, this.blurSmallH === saved.blurSmallH ? null : this.blurSmallH);
      destroySurface(gl, this.blurSmallV === saved.blurSmallV ? null : this.blurSmallV);
      destroySurface(gl, this.blurLargeH === saved.blurLargeH ? null : this.blurLargeH);
      destroySurface(gl, this.blurLargeV === saved.blurLargeV ? null : this.blurLargeV);
      destroySurface(gl, this.developA === saved.developA ? null : this.developA);
      destroySurface(gl, this.developB === saved.developB ? null : this.developB);
      this.sourceTexture = savedSource;
      this.workingWidth = savedW;
      this.workingHeight = savedH;
      this.blurSmallH = saved.blurSmallH;
      this.blurSmallV = saved.blurSmallV;
      this.blurLargeH = saved.blurLargeH;
      this.blurLargeV = saved.blurLargeV;
      this.developA = saved.developA;
      this.developB = saved.developB;
    }
  }

  /** Uploads raw developed pixels onto a scratch WebGL context, applies crop/rotate/flip, and encodes. */
  private async compositeAndEncode(
    raw: Uint8Array,
    width: number,
    height: number,
    params: EditParams,
    outputCanvas: HTMLCanvasElement,
    options: ExportOptions
  ): Promise<Blob> {
    const gl = outputCanvas.getContext('webgl2', { preserveDrawingBuffer: true, premultipliedAlpha: false })!;
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); // raw pixel array is already in our GL v-up convention
    const program = linkProgram(gl, VERTEX_SHADER, PRESENT_FRAGMENT_SHADER);
    const u = locateUniforms(gl, program, PRESENT_UNIFORM_NAMES);

    const vao = gl.createVertexArray()!;
    gl.bindVertexArray(vao);
    const vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 0, 0, 1, -1, 1, 0, -1, 1, 0, 1, -1, 1, 0, 1, 1, -1, 1, 0, 1, 1, 1, 1]),
      gl.STATIC_DRAW
    );
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 16, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 16, 8);

    const tex = createTexture(gl, width, height, raw);
    gl.useProgram(program);
    gl.viewport(0, 0, outputCanvas.width, outputCanvas.height);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform1i(u.u_source, 0);
    const crop = params.crop;
    gl.uniform2f(u.u_cropOrigin, crop.x, flipY(crop.y) - crop.height);
    gl.uniform2f(u.u_cropSize, crop.width, crop.height);
    gl.uniform1f(u.u_rotation, (-crop.rotation * Math.PI) / 180);
    gl.uniform2f(u.u_flip, crop.flipHorizontal ? -1 : 1, crop.flipVertical ? -1 : 1);
    gl.drawArrays(gl.TRIANGLES, 0, 6);

    const mime = options.format === 'jpeg' ? 'image/jpeg' : options.format === 'webp' ? 'image/webp' : 'image/png';
    const blob = await new Promise<Blob>((resolve, reject) => {
      outputCanvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error('Encoding failed.'))),
        mime,
        options.format === 'png' ? undefined : options.quality
      );
    });
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return blob;
  }

  dispose() {
    const gl = this.gl;
    destroySurface(gl, this.blurSmallH);
    destroySurface(gl, this.blurSmallV);
    destroySurface(gl, this.blurLargeH);
    destroySurface(gl, this.blurLargeV);
    destroySurface(gl, this.developA);
    destroySurface(gl, this.developB);
    destroySurface(gl, this.histogramSurface);
    if (this.sourceTexture) gl.deleteTexture(this.sourceTexture);
    gl.deleteTexture(this.curveLUTTexture);
    gl.deleteTexture(this.emptyMaskTexture);
    for (const tex of this.brushMaskTextures.values()) gl.deleteTexture(tex);
    gl.deleteProgram(this.developProgram);
    gl.deleteProgram(this.localProgram);
    gl.deleteProgram(this.blurProgram);
    gl.deleteProgram(this.presentProgram);
    gl.deleteVertexArray(this.quadVAO);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
}
