import React, { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { gsap } from "gsap";

/* =========================================================
   LIQUID GLASS LOGO REVEAL (PRELOADER)
   ========================================================= */
const LIGHT = {
  tileSize: 256,
  logoScale: 0.7,
  finalScale: 0.69,
  logoOffset: [0, 0],
  iconPlate: false,
  keepPlate: false,
  originalColors: false,
  opticalDepth: 1.1,
  dispersion: 1.7,
  colorBleed: 1.25,
  doubleBevel: 1,
  bevelWidth: 0.14,
  corner: 4.8,
  cornerPull: 2.1,
  cornerWidth: 2.2,
  cornerFocus: 0.58,
  edgeSmear: 2.85,
  stretch: 0,
  tilt: 0.35,
  bulge: 1,
  specular: 1,
  halo: 0,
  shadow: 1,
  ripple: 1,
  bounce: 0,
  response: 0.42,
  startSize: 0.2,
  startZoom: 2.6,
  glide: 2.3,
  present: 2.4,
  drift: 0.12,
  swell: 0.5,
  focus: 1,
  sheen: 1,
  lightTurn: 0.9,
  hold: 1,
  background: "#e9e9eb",
  plateColor: "#ffffff",
  logoColor: "#0e1428",
};

const LOOKS = {
  light: LIGHT,
  dark: {
    ...LIGHT,
    logoScale: 0.72,
    finalScale: 1,
    iconPlate: true,
    halo: 1,
    shadow: 0,
    ripple: 0.5,
    startZoom: 1.6,
    drift: 0.05,
    opticalDepth: 0.75,
    bevelWidth: 0.22,
    dispersion: 0.9,
    colorBleed: 0.45,
    corner: 5,
    cornerPull: 1.4,
    edgeSmear: 1.2,
    tilt: 0,
    cornerWidth: 1.2,
    cornerFocus: 0.4,
    background: "#000000",
    plateColor: "#05070b",
    logoColor: "#ffffff",
  },
};

const TEX = 512;
const BOX = 0.75;

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (!src.startsWith("data:")) img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("GlassIconReveal: the logo could not be loaded"));
    img.src = src;
  });
}

function isMarkup(logo) {
  return logo.trimStart().startsWith("<");
}

function svgToUrl(text) {
  const svg = new DOMParser().parseFromString(text, "image/svg+xml").documentElement;
  if (!svg || svg.nodeName.toLowerCase() !== "svg") {
    throw new Error("GlassIconReveal: the SVG could not be read");
  }
  let w = parseFloat(svg.getAttribute("width") || "");
  let h = parseFloat(svg.getAttribute("height") || "");
  const vb = (svg.getAttribute("viewBox") || "").split(/[\s,]+/).map(Number);
  if (vb.length === 4 && vb[2] > 0 && vb[3] > 0) [w, h] = [vb[2], vb[3]];
  if (!(w > 0 && h > 0)) w = h = 100;
  const s = TEX / Math.max(w, h);
  svg.setAttribute("width", String(Math.round(w * s)));
  svg.setAttribute("height", String(Math.round(h * s)));
  const out = new XMLSerializer().serializeToString(svg).replace(/currentColor/g, "#ffffff");
  return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(out);
}

const logoUrl = (logo) => (isMarkup(logo) ? svgToUrl(logo) : logo);

function fitToTexture(source, sw, sh) {
  const tmp = document.createElement("canvas");
  tmp.width = tmp.height = TEX;
  const tc = tmp.getContext("2d", { willReadFrequently: true });
  const s0 = Math.min(TEX / sw, TEX / sh);
  const dx0 = (TEX - sw * s0) / 2;
  const dy0 = (TEX - sh * s0) / 2;
  tc.drawImage(source, dx0, dy0, sw * s0, sh * s0);
  const d = tc.getImageData(0, 0, TEX, TEX).data;

  let opaque = true;
  for (let i = 3; i < d.length; i += 4 * 97) {
    if (d[i] < 250) {
      opaque = false;
      break;
    }
  }
  const key = [d[0], d[1], d[2]];
  const keyAlpha = (r, g, b) =>
    Math.min(1, Math.max(0, (Math.hypot(r - key[0], g - key[1], b - key[2]) / 441 - 0.08) / 0.2));

  let x0 = TEX,
    y0 = TEX,
    x1 = -1,
    y1 = -1;
  for (let y = 0; y < TEX; y++) {
    for (let x = 0; x < TEX; x++) {
      const i = (y * TEX + x) * 4;
      const a = opaque ? keyAlpha(d[i], d[i + 1], d[i + 2]) * 255 : d[i + 3];
      if (a > 8) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  if (x1 < 0) throw new Error("GlassIconReveal: the logo is empty");
  const bw = x1 - x0 + 1;
  const bh = y1 - y0 + 1;
  const s = (TEX * BOX) / Math.max(bw, bh);

  const out = document.createElement("canvas");
  out.width = out.height = TEX;
  const oc = out.getContext("2d", { willReadFrequently: true });
  oc.imageSmoothingQuality = "high";
  oc.drawImage(
    source,
    TEX / 2 - (x0 + bw / 2 - dx0) * s,
    TEX / 2 - (y0 + bh / 2 - dy0) * s,
    sw * s0 * s,
    sh * s0 * s
  );
  if (opaque) {
    const im = oc.getImageData(0, 0, TEX, TEX);
    const e = im.data;
    for (let i = 0; i < e.length; i += 4) {
      e[i + 3] = Math.round(e[i + 3] * keyAlpha(e[i], e[i + 1], e[i + 2]));
    }
    oc.putImageData(im, 0, 0);
  }
  return out;
}

function edt1d(grid, offset, stride, f, v, z, INF) {
  v[0] = 0;
  z[0] = -INF;
  z[1] = INF;
  f[0] = grid[offset];
  for (let q = 1, k = 0, s = 0; q < TEX; q++) {
    f[q] = grid[offset + q * stride];
    const q2 = q * q;
    do {
      const r = v[k];
      s = (f[q] - f[r] + q2 - r * r) / (q - r) / 2;
    } while (s <= z[k] && --k > -1);
    k++;
    v[k] = q;
    z[k] = s;
    z[k + 1] = INF;
  }
  for (let q = 0, k = 0; q < TEX; q++) {
    while (z[k + 1] < q) k++;
    const r = v[k];
    const qr = q - r;
    grid[offset + q * stride] = f[r] + qr * qr;
  }
}

function edt(grid, f, v, z, INF) {
  for (let x = 0; x < TEX; x++) edt1d(grid, x, TEX, f, v, z, INF);
  for (let y = 0; y < TEX; y++) edt1d(grid, y * TEX, 1, f, v, z, INF);
}

function buildSdf(canvas) {
  const n = TEX * TEX;
  const alpha = canvas.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, TEX, TEX).data;
  const INF = 1e20;
  const outer = new Float32Array(n);
  const inner = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const a = alpha[i * 4 + 3] / 255;
    if (a >= 1) {
      outer[i] = 0;
      inner[i] = INF;
    } else if (a <= 0) {
      outer[i] = INF;
      inner[i] = 0;
    } else {
      const dd = 0.5 - a;
      outer[i] = dd > 0 ? dd * dd : 0;
      inner[i] = dd < 0 ? dd * dd : 0;
    }
  }
  const f = new Float32Array(TEX);
  const z = new Float32Array(TEX + 1);
  const v = new Uint16Array(TEX);
  edt(outer, f, v, z, INF);
  edt(inner, f, v, z, INF);
  const sdf = new Float32Array(n);
  for (let i = 0; i < n; i++) sdf[i] = (Math.sqrt(outer[i]) - Math.sqrt(inner[i])) / TEX;
  return sdf;
}

const logoCache = new Map();

function loadLogo(logo) {
  let job = logoCache.get(logo);
  if (!job) {
    job = loadImage(logoUrl(logo)).then((img) => {
      const canvas = fitToTexture(img, img.naturalWidth || TEX, img.naturalHeight || TEX);
      return { canvas, sdf: buildSdf(canvas) };
    });
    logoCache.set(logo, job);
    job.catch(() => logoCache.delete(logo));
  }
  return job;
}

const GLASS_VERT = `#version 300 es
in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }`;

const GLASS_FRAG = `#version 300 es
precision highp float;
out vec4 outColor;

uniform vec2 uCenter;
uniform float uTile;
uniform sampler2D uSdf;
uniform sampler2D uCol;
uniform float uTexSize;
uniform float uBoxFrac;

uniform float uPlateScale;
uniform float uShapeN;
uniform float uCornerN;
uniform float uOptics;
uniform float uPlateAlpha;
uniform float uLogoHalf;
uniform vec2 uLogoOff;
uniform float uBold;
uniform float uBlur;
uniform float uFrost;
uniform float uDome;
uniform float uDrop;
uniform float uPinch;
uniform float uTilt;
uniform float uRim;
uniform float uHalo;
uniform float uShadow;
uniform float uGhost;
uniform float uRipR;
uniform float uRipA;
uniform float uBare;
uniform float uReach;
uniform float uCornerPull;
uniform float uStreak;
uniform float uWiden;
uniform float uSlab;
uniform float uEtaSpread;
uniform float uFocus;
uniform float uFocusK;
uniform float uFocusSplit;
uniform float uRimLine;
uniform float uCornerOn;
uniform float uDissolve;
uniform float uGlow;
uniform float uFaceDisp;
uniform float uVivid;

uniform float uDisp;
uniform float uDouble;
uniform float uBevelW;
uniform float uSpec;
uniform float uIconPlate;
uniform float uUseColor;
uniform float uLightScene;
uniform float uLightGlass;
uniform float uKeep;
uniform float uSheen;
uniform float uSweep;
uniform float uLightAng;

uniform vec3 uBg;
uniform vec3 uPlateCol;
uniform vec3 uLogoCol;

float px;

vec4 logoAt(vec2 q, float blur, float aa) {
  float L = uLogoHalf;
  float k = 0.5 * uBoxFrac / L;
  vec2 uv = vec2(0.5 + (q.x - uLogoOff.x) * k, 0.5 - (q.y - uLogoOff.y) * k);
  float d = texture(uSdf, uv).r / k;
  float w = 0.75 * aa + blur;
  float a = 1.0 - smoothstep(-w, w, d - uBold * L);
  vec3 c = uLogoCol;
  if (uUseColor > 0.5) {
    float lod = log2(max(1.0, w * k * uTexSize));
    vec4 c0 = textureLod(uCol, uv, lod);
    vec4 c1 = textureLod(uCol, uv, lod + 3.0);
    vec4 c2 = textureLod(uCol, uv, 7.0);
    c = c2.rgb / max(c2.a, 1e-4);
    c = mix(c, c1.rgb / max(c1.a, 1e-4), smoothstep(0.0, 0.06, c1.a));
    c = mix(c, c0.rgb / max(c0.a, 1e-4), smoothstep(0.02, 0.3, c0.a));
  }
  return vec4(c, a);
}

float shape(vec2 p, float scale, float n, out vec2 nOut, out float g, out vec2 dg) {
  vec2 pp = p / scale;
  vec2 a = max(abs(pp), vec2(1e-6));
  g = pow(pow(a.x, n) + pow(a.y, n), 1.0 / n);
  dg = sign(pp) * pow(a, vec2(n - 1.0)) * pow(max(g, 1e-6), 1.0 - n);
  float dgl = max(length(dg), 1e-6);
  nOut = dg / dgl;
  return (g - 1.0) / dgl * scale;
}

float contourRadius(vec2 p, float scale, float n) {
  vec2 a = max(abs(p / scale), vec2(1e-4));
  vec2 a1 = pow(a, vec2(n - 1.0));
  vec2 a2 = pow(a, vec2(n - 2.0));
  float k = (n - 1.0) * (a2.x * a1.y * a1.y + a2.y * a1.x * a1.x) / pow(max(dot(a1, a1), 1e-30), 1.5);
  return scale / max(k, 1e-3);
}

vec2 refractSample(float x, float bwF, float eta, float R, vec2 dirOut, vec2 p, float dome, float offMul) {
  float u = clamp(1.0 - x, 0.0, 0.995);
  float th = asin(u), thr = asin(u / eta);
  float z = uSlab + bwF * sqrt(1.0 - u * u);
  float off = offMul * z * tan(th - thr);
  off = off / (1.0 + off / (6.0 * R));
  return p - (dirOut * off + p * dome) * uOptics;
}

float gauss(float x, float c, float w) { float d = (x - c) / w; return exp(-0.5 * d * d); }
float band(float x, float a, float b, float w) { return smoothstep(a - w, a, x) * (1.0 - smoothstep(b, b + w, x)); }

float bump(float x, float c, float w) { float d = (x - c) / w; return exp(-0.5 * d * d); }
vec3 spectrum(float x) {
  return vec3(bump(x, 0.34, 0.2) + 0.08 * bump(x, 0.93, 0.05), bump(x, 0.58, 0.1), bump(x, 0.8, 0.11));
}

float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }

vec2 rot2(vec2 v, float a) { float c = cos(a), s = sin(a); return vec2(c * v.x - s * v.y, s * v.x + c * v.y); }

void main() {
  px = 2.0 / uTile;
  vec2 p = (gl_FragCoord.xy - uCenter) * px;

  float bound = max(uPlateScale, uLogoHalf) * 2.1 + 0.15;
  if (max(abs(p.x), abs(p.y)) > bound && uRipA < 0.001) {
    outColor = vec4(uBg + (hash(gl_FragCoord.xy) - 0.5) / 255.0, 1.0);
    return;
  }

  vec4 lg = logoAt(p, uBlur, px);
  vec3 plain = mix(uBg, lg.rgb, lg.a * uBare);

  vec2 nOut, dg; float g;
  float sd = shape(p, uPlateScale, uShapeN, nOut, g, dg);
  float s = -sd;
  float bw = max(uBevelW, 0.004) * uPlateScale;
  float x = clamp(s / bw, 0.0, 1.0);
  float R = contourRadius(p, uPlateScale, uShapeN);
  vec2 pq = p * p;
  float diag = 4.0 * pq.x * pq.y / max((pq.x + pq.y) * (pq.x + pq.y), 1e-6);
  float tilt = mix(1.0 - uTilt, 1.0, smoothstep(-0.02, 0.02, p.x * p.y));
  float pinchPart = uPinch * min(g * g, 1.0) * diag * diag * tilt;
  float dome = uDome * (1.0 - min(g * g, 1.0)) + pinchPart;
  vec2 dirOut = normalize(mix(nOut, p / max(length(p), 1e-4), 0.2));
  float cornerness = max(smoothstep(0.1, 0.9, 4.0 * nOut.x * nOut.x * nOut.y * nOut.y), smoothstep(0.15, 0.75, diag));
  float offMul = 1.0 + 0.4 * max(uCornerPull - 1.0, 0.0) * tilt * cornerness * uCornerOn;
  vec2 focus = sign(p) * (pow(0.5, 1.0 / uShapeN) - uFocus * 0.70710678) * uPlateScale;
  float focusW = tilt * cornerness * uOptics * uCornerOn;
  float bwF = max(uReach, 0.004) * (1.0 + uWiden * tilt * cornerness * uCornerOn);
  float xf = clamp(s / bwF, 0.0, 1.0);
  vec2 qc = refractSample(xf, bwF, 1.5, R, dirOut, p, dome, offMul);
  float foot = max(max(length(dFdx(qc)), length(dFdy(qc))), 0.25 * px);

  vec3 bg = uBg;
  vec3 lift = mix(uBg + vec3(0.06), mix(uBg, vec3(1.0), 0.55), uLightScene);
  if (uGhost > 0.001) {
    vec2 gn, gdg; float gg;
    float gsd = shape(p, 1.0, uCornerN, gn, gg, gdg);
    bg = mix(bg, lift, uGhost * 0.12 * (1.0 - smoothstep(-0.16, 0.14, gsd)));
    bg *= 1.0 - uGhost * 0.03 * uLightScene * exp(-max(gsd, 0.0) / 0.12) * step(0.0, gsd);
  }
  float outside = max(sd, 0.0);
  if (uRipA > 0.001) {
    float d0 = (uRipR - 1.0) * uPlateScale;
    float rx = (sd - d0) / 0.022;
    float ring = exp(-rx * rx);
    bg += uRipA * ring * (0.04 * (0.55 + 0.45 * dot(nOut, normalize(vec2(-0.5, 0.8))))) * mix(0.5, 1.0, uLightScene);
    bg -= uRipA * 0.016 * uLightScene * exp(-(rx - 1.6) * (rx - 1.6));
  }
  float shadowFall = max(sd, 0.0) / (0.9 * uPlateScale);
  bg *= 1.0 - uShadow * 0.03 * exp(-shadowFall * shadowFall) * step(0.0, sd);
  vec3 haloCol = mix(vec3(0.62, 0.69, 0.80), vec3(1.0), uLightScene);
  bg = mix(bg, haloCol, clamp(uHalo * (0.30 * exp(-outside / (0.025 * uPlateScale)) + 0.07 * exp(-outside / (0.12 * uPlateScale))), 0.0, 1.0) * step(0.0, sd));

  vec3 col = bg;
  float soft = px + uBlur * 0.8 + 0.06 * uDissolve * (1.0 - uKeep) * uPlateScale;
  if (sd < soft) {
    float y1 = 1.0 - x;
    const float K = 2.6;
    float base1 = max(1.0 - pow(y1, K), 1e-4);
    float db = min(pow(y1, K - 1.0) * pow(base1, 1.0 / K - 1.0), 25.0);
    float s1 = bw * 0.62;
    float w2 = bw * 0.22;
    float t2 = clamp((s - s1) / w2, -1.0, 1.0);
    float dh2 = uDouble * bw * 0.16;
    float dd = dh2 * 0.5 * cos(t2 * 1.5707963) * 1.5707963 / w2 * step(abs(t2), 0.999);
    vec2 gDome = -uDome * 2.0 * g * dg * step(g, 1.0);
    vec2 grad = -(db + dd) * nOut + gDome;

    vec3 back = mix(uBg, uPlateCol, uIconPlate);
    vec3 liftG = mix(back + vec3(0.06), mix(back, vec3(1.0), 0.55), uLightGlass);
    float rblur = uBlur + 0.05 * length(qc - p) + min(uGlow * uOptics * (1.0 - xf) * foot / px, 0.04);

    float cornerW = smoothstep(0.1, 0.9, 4.0 * nOut.x * nOut.x * nOut.y * nOut.y);
    float streak = 0.35 * uStreak * bw * mix(0.15, 1.0, cornerW) * pow(1.0 - xf, 1.5) * uOptics;
    vec2 tangent = vec2(-nOut.y, nOut.x);
    vec3 acc = vec3(0.0), wsum = vec3(0.0);
    for (int i = 0; i < 10; i++) {
      float lam = (float(i) + 0.5) / 10.0;
      float c = uDisp * (1.0 - 2.0 * lam);
      vec2 along = tangent * (streak * 2.0 * (fract(float(i) * 0.618034 + 0.31) - 0.5));
      float cf = uDisp * (1.0 - 2.0 * lam) * (lam > 0.5 ? 1.0 : 0.5);
      vec2 sp = refractSample(xf, bwF, 1.5 + uEtaSpread * c, R, dirOut, p + along,
                              dome + pinchPart * 0.3 * c, offMul);
      vec2 focusL = focus - sign(p) * (0.70710678 * uFocusSplit * c * uPlateScale);
      float wFocus = pow(1.0 - xf, uFocusK) * smoothstep(0.0, uRimLine * (1.0 + 0.6 * c), xf);
      sp = mix(sp, mix(p + along, focusL, wFocus), focusW);
      float faceOnly = smoothstep(0.7, 1.0, xf) * uOptics;
      sp *= 1.0 + uFaceDisp * cf * faceOnly;
      vec4 l = logoAt(sp, rblur + 0.12 * streak + uFaceDisp * 0.5 * max(c, 0.0) * faceOnly, foot);
      vec3 w = spectrum(lam);
      acc += mix(back, l.rgb, l.a) * w;
      wsum += w;
    }
    vec3 trans = acc / wsum;
    float tl = dot(trans, vec3(0.2126, 0.7152, 0.0722));
    trans = clamp(tl + (trans - tl) * (1.0 + uVivid * uOptics), 0.0, 1.0);
    float hazeLum = dot(trans, vec3(0.2126, 0.7152, 0.0722));
    float hazeGate = mix(1.0 - smoothstep(0.25, 0.75, hazeLum), smoothstep(0.25, 0.75, hazeLum), uLightGlass);
    trans = mix(trans, liftG, uFrost * 0.45 * hazeGate);

    float glassAmt = pow(1.0 - uDissolve, 1.5);
    float lit = uSpec * glassAmt;
    vec3 rimCol = mix(vec3(0.80, 0.87, 0.97), vec3(1.0), uLightGlass);

    float sc = uPlateScale;
    float tLum = dot(trans, vec3(0.2126, 0.7152, 0.0722));
    float lightOnly = smoothstep(0.35, 0.85, tLum);
    float hw = smoothstep(-0.85, 0.5, dot(nOut, rot2(vec2(0.5, 0.866), uLightAng)));
    float tileBand = band(s, 0.016 * sc, 0.075 * sc, 0.022 * sc);
    float dropBand = (1.0 - smoothstep(0.06 * sc, 0.13 * sc, s)) * smoothstep(0.0, 0.004 * sc, s);
    float glow = mix(0.32 * tileBand, 0.75 * dropBand, uDrop) * lightOnly;
    float edgeLine = gauss(s, 0.005 * sc, 0.0045 * sc);
    float lip = gauss(s, 0.15 * sc, 0.007 * sc) * uDouble * (1.0 - uDrop);
    vec3 lightGlass = mix(trans, vec3(1.0), glow * glassAmt);
    lightGlass += (0.075 * hw * edgeLine + 0.06 * (0.4 + 0.6 * hw) * lip) * lit;
    lightGlass *= 1.0 - 0.05 * (1.0 - hw) * edgeLine * glassAmt * (1.0 - uDrop);
    lightGlass = mix(lightGlass, vec3(1.0), 0.55 * uDrop * glassAmt * edgeLine);

    vec3 Nl = normalize(vec3(-grad, 1.0));
    float edge = 1.0 - Nl.z;
    vec2 ldir = rot2(normalize(vec2(-0.62, 0.78)), uLightAng);
    float side = dot(nOut, ldir);
    float fres = pow(edge, 1.5);
    vec3 rim = rimCol * fres * (0.35 + 0.65 * max(side, -side * 0.8)) * uRim * 0.65;
    vec3 Hv = normalize(normalize(vec3(-0.45, 0.6, 0.66)) + vec3(0.0, 0.0, 1.0));
    float spc = pow(max(dot(Nl, Hv), 0.0), 140.0) * 0.8 * smoothstep(0.0, 0.25, y1);
    vec3 darkGlass = trans * (1.0 - 0.25 * fres) + (rim + vec3(spc)) * lit;
    darkGlass = mix(darkGlass, rimCol, uDrop * 0.4 * uSpec * (1.0 - smoothstep(0.0, 0.1 * uPlateScale, s)));
    vec3 glass = mix(darkGlass, lightGlass, uLightGlass);

    float sweepD = dot(p / uPlateScale, normalize(vec2(0.8, 0.6))) - uSweep;
    float sheen = uSheen * glassAmt * exp(-sweepD * sweepD / 0.03) * (0.55 + 0.45 * (1.0 - x));
    glass = mix(glass, vec3(1.0), sheen * mix(0.22, 0.42, uLightGlass));

    float cov = clamp(0.5 - sd / soft, 0.0, 1.0);
    col = mix(bg, glass, cov);
  }

  vec3 outc = mix(plain, col, uPlateAlpha);
  outc += (hash(gl_FragCoord.xy) - 0.5) / 255.0;
  outColor = vec4(outc, 1.0);
}`;

function createGlassRenderer(canvas) {
  const gl = canvas.getContext("webgl2", { antialias: false, premultipliedAlpha: false });
  if (!gl) return null;
  const compile = (type, src) => {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      throw new Error(gl.getShaderInfoLog(sh) || "shader");
    }
    return sh;
  };
  const prog = gl.createProgram();
  gl.attachShader(prog, compile(gl.VERTEX_SHADER, GLASS_VERT));
  gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, GLASS_FRAG));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(prog) || "program");
  }
  gl.useProgram(prog);

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, "aPos");
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

  const U = {};
  const count = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < count; i++) {
    const info = gl.getActiveUniform(prog, i);
    U[info.name] = gl.getUniformLocation(prog, info.name);
  }

  const sdfTex = gl.createTexture();
  const colTex = gl.createTexture();
  gl.uniform1i(U.uSdf, 0);
  gl.uniform1i(U.uCol, 1);
  let hasLogo = false;

  const params = (filter) => {
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  };

  function setLogo(logo) {
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, sdfTex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, TEX, TEX, 0, gl.RED, gl.FLOAT, logo.sdf);
    params(gl.LINEAR);

    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, colTex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, logo.canvas);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.generateMipmap(gl.TEXTURE_2D);
    params(gl.LINEAR_MIPMAP_LINEAR);
    hasLogo = true;
  }

  function render(fr, w, h, tilePx) {
    if (!hasLogo) return;
    gl.viewport(0, 0, w, h);
    gl.uniform2f(U.uCenter, w / 2, h / 2);
    gl.uniform1f(U.uTile, tilePx);
    gl.uniform1f(U.uTexSize, TEX);
    gl.uniform1f(U.uBoxFrac, BOX);
    for (const k in fr) {
      const v = fr[k];
      if (typeof v === "number" && U[k]) gl.uniform1f(U[k], v);
    }
    gl.uniform3fv(U.uBg, fr.uBg);
    gl.uniform3fv(U.uPlateCol, fr.uPlateCol);
    gl.uniform3fv(U.uLogoCol, fr.uLogoCol);
    gl.uniform2fv(U.uLogoOff, fr.uLogoOff);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function dispose() {
    gl.getExtension("WEBGL_lose_context")?.loseContext();
  }

  return { setLogo, render, dispose };
}

const TAIL = 1.3;
const OUTRO = 0.5;
const endOf = (P) => P.present + TAIL;

const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const mixVal = (a, b, t) => a + (b - a) * t;
const smoothStep = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const smootherStep = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * t * (t * (t * 6 - 15) + 10);
};

function hexToRgb(hex) {
  let h = hex.replace("#", "");
  if (h.length === 3) h = h.replace(/./g, "$&$&");
  const v = parseInt(h.slice(0, 6), 16) || 0;
  return [((v >> 16) & 255) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255];
}
const luminance = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

function springVal(t, response, damping) {
  if (t <= 0) return 0;
  const w = (2 * Math.PI) / response;
  if (damping >= 1) return 1 - Math.exp(-w * t) * (1 + w * t);
  const wd = w * Math.sqrt(1 - damping * damping);
  return 1 - Math.exp(-damping * w * t) * (Math.cos(wd * t) + ((damping * w) / wd) * Math.sin(wd * t));
}

const reachCache = new Map();
function timeToReach(level, response, damping) {
  const key = `${level}/${response}/${damping}`;
  let t = reachCache.get(key);
  if (t === undefined) {
    let lo = 0;
    let hi = 3;
    for (let i = 0; i < 40; i++) {
      const mid = (lo + hi) / 2;
      if (springVal(mid, response, damping) < level) lo = mid;
      else hi = mid;
    }
    reachCache.set(key, (t = hi));
  }
  return t;
}

function frameAt(T, P, outro = 0) {
  const tx = P.present;
  const keep = P.keepPlate ? 1 : 0;
  const damping = 1 - P.bounce;
  const grow = springVal(T + 0.01, P.response, damping);
  const tl = timeToReach(0.85, P.response, damping) - 0.01;
  const tm = timeToReach(0.92, P.response, damping) - 0.01;
  const morph = springVal(T - tm, 0.4, 1);
  const drop = 1 - smoothStep(0.05, 1, morph);
  const appear = smoothStep(0, 0.08, T);
  const drift = P.drift * springVal(T - 0.3, 2.2, 1);
  const zoomIn = 0.25 * springVal(T, 0.7, 1) + 0.75 * smootherStep(0, P.glide, T);
  const settle = springVal(T - 0.5, 2.4, 1);
  const exit = springVal(T - tx, 0.85, 1);
  const release = springVal(T - tx, 0.48, 1);
  const dome = 0.15 * P.bulge * (1 - smoothStep(0.4, 0.95, grow));
  const view =
    (1 + (P.startZoom - 1) * (1 - zoomIn)) *
    (1 - 0.045 * settle) *
    mixVal(1, P.finalScale, exit) *
    (1 - 0.04 * outro);
  const bandW = mixVal(P.bevelWidth, Math.max(P.bevelWidth, 0.4), drop);
  const plateScale =
    mixVal(P.startSize, 1, grow) *
    (1 + drift) *
    (1 + 0.14 * release * (1 - keep)) *
    (1 - keep * (0.03 * release + 0.06 * outro));
  const bg = hexToRgb(P.background);

  return {
    uPlateScale: plateScale,
    uShapeN: mixVal(2, P.corner, morph),
    uCornerN: P.corner,
    uOptics: 1 - smoothStep(0.35, 0.95, release),
    uPlateAlpha: keep ? appear * (1 - outro) : appear * (1 - smoothStep(0.2, 0.85, release)),
    uLogoHalf: P.logoScale * view,
    uLogoOff: [P.logoOffset[0] * view, P.logoOffset[1] * view],
    uKeep: keep,
    uSheen: P.sheen,
    uSweep: mixVal(-1.6, 1.6, smootherStep(0.9, tx - 0.1, T)),
    uLightAng: P.lightTurn * smootherStep(0.4, tx + 0.4, T),
    uBold: P.swell * 0.03 * (1 - zoomIn),
    uBlur: P.focus * 0.05 * (1 - smoothStep(0.3, 0.95, grow)) * (1 - smoothStep(0.2, 0.8, release)) + 0.02 * outro,
    uFrost: P.focus * (1 - smoothStep(0.5, 0.95, grow)),
    uPinch: 0.38 * P.stretch * smoothStep(0.1, 0.9, morph) * smoothStep(0.75, 0.97, zoomIn),
    uTilt: P.tilt,
    uDome: dome,
    uDrop: drop,
    uRim: 1 + 0.8 * drop,
    uHalo: P.halo * (0.5 + 0.5 * drop) * (1 - keep * release),
    uShadow: Math.max(
      P.shadow * smoothStep(0.45, 0.8, grow) * (1 - smoothStep(0, 0.6, morph)),
      0.8 * P.shadow * keep * release
    ),
    uGhost: smoothStep(0, 0.03, T) * (1 - smoothStep(0.04, 0.08, T)),
    uRipR: 1 + 0.9 * Math.max(0, T - tl),
    uRipA: P.ripple * smoothStep(tl, tl + 0.06, T) * Math.exp(-Math.max(0, T - tl) / 0.6),
    uBare: (1 - keep) * smoothStep(tx - 0.15, tx + 0.25, T),
    uReach: bandW * plateScale,
    uCornerPull: P.cornerPull,
    uStreak: P.edgeSmear,
    uWiden: P.cornerWidth,
    uSlab: 0.3 * P.opticalDepth,
    uEtaSpread: 0.06,
    uFocus: P.cornerFocus,
    uFocusK: 1.0,
    uFocusSplit: 0.056 * P.colorBleed,
    uRimLine: 0.09,
    uCornerOn: smoothStep(0.35, 1, morph),
    uGlow: 0.012 * P.colorBleed,
    uFaceDisp: 0.012 * P.dispersion,
    uVivid: 0.85,
    uDissolve: release,
    uDisp: P.dispersion * (1 - smoothStep(0.15, 0.85, release)),
    uDouble: P.doubleBevel,
    uBevelW: bandW * (1 - release),
    uSpec: P.specular,
    uIconPlate: P.iconPlate ? 1 : 0,
    uUseColor: P.originalColors ? 1 : 0,
    uLightScene: luminance(bg) > 0.5 ? 1 : 0,
    uLightGlass: luminance(P.iconPlate ? hexToRgb(P.plateColor) : bg) > 0.5 ? 1 : 0,
    uBg: bg,
    uPlateCol: hexToRgb(P.plateColor),
    uLogoCol: hexToRgb(P.logoColor),
  };
}

function startGlassEngine(wrap, live) {
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block";
  wrap.appendChild(canvas);

  let renderer = null;
  try {
    renderer = createGlassRenderer(canvas);
  } catch (err) {
    console.error(err);
  }
  if (!renderer) {
    canvas.remove();
    return null;
  }

  let logo = null;
  let time = 0;
  let playing = true;
  let pauseLeft = 0;
  let holdElapsed = 0;
  let done = false;
  let outro = 0;
  let dirty = true;
  let visible = true;
  let lost = false;
  let raf = 0;
  let last = performance.now();

  function tick(now) {
    raf = 0;
    const rawDt = (now - last) / 1000;
    last = now;
    const dt = Math.min(0.05, Math.max(0, rawDt));

    const { settings: P, loop, speed, time: fixed, onComplete } = live.current;
    const end = endOf(P);

    if (fixed !== undefined) {
      playing = false;
      time = fixed;
      outro = clamp01((fixed - end - Math.max(0.05, P.hold)) / OUTRO);
      dirty = true;
    } else if (playing && logo) {
      if (pauseLeft > 0) {
        pauseLeft -= dt;
        const was = outro;
        outro = clamp01(1 - pauseLeft / OUTRO);
        if (pauseLeft <= 0) {
          pauseLeft = 0;
          outro = 0;
          time = 0;
        }
        if (outro !== was || time === 0) dirty = true;
      } else if (time < end) {
        time = Math.min(end, time + dt * speed);
        dirty = true;
      } else if (loop) {
        pauseLeft = Math.max(0.05, P.hold) + OUTRO;
      } else {
        holdElapsed += dt;
        if (holdElapsed >= Math.max(0.05, P.hold)) {
          playing = false;
          if (!done) {
            done = true;
            onComplete?.();
          }
        }
      }
    }

    if (dirty && logo && renderer && !lost) {
      const isCoarse = window.matchMedia("(pointer: coarse)").matches;
      const dpr = Math.min(window.devicePixelRatio || 1, isCoarse ? 1.1 : 1.25);
      const cw = canvas.clientWidth || window.innerWidth;
      const ch = canvas.clientHeight || window.innerHeight;
      const w = Math.max(1, Math.round(cw * dpr));
      const h = Math.max(1, Math.round(ch * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      const minDim = Math.min(cw, ch);
      const tile = Math.min(Math.max(P.tileSize, minDim * 0.36), minDim / 1.55);
      renderer.render(frameAt(Math.min(time, end), P, outro), w, h, tile * dpr);
      dirty = false;
    }

    if (visible && playing && logo && !lost) {
      raf = requestAnimationFrame(tick);
    }
  }

  function kick() {
    if (raf || !visible || lost) return;
    last = performance.now();
    raf = requestAnimationFrame(tick);
  }

  const io = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) kick();
    else if (raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
  });
  io.observe(wrap);

  const ro = new ResizeObserver(() => {
    dirty = true;
    kick();
  });
  ro.observe(wrap);

  const onLost = (e) => {
    e.preventDefault();
    lost = true;
  };
  const onRestored = () => {
    lost = false;
    try {
      renderer = createGlassRenderer(canvas);
      if (renderer && logo) renderer.setLogo(logo);
    } catch (err) {
      console.error(err);
    }
    dirty = true;
    kick();
  };
  canvas.addEventListener("webglcontextlost", onLost);
  canvas.addEventListener("webglcontextrestored", onRestored);

  return {
    setLogo(data) {
      logo = data;
      renderer?.setLogo(data);
      time = 0;
      playing = true;
      pauseLeft = 0;
      holdElapsed = 0;
      done = false;
      outro = 0;
      dirty = true;
      kick();
    },
    replay() {
      time = 0;
      playing = true;
      pauseLeft = 0;
      holdElapsed = 0;
      done = false;
      outro = 0;
      dirty = true;
      kick();
    },
    invalidate() {
      dirty = true;
      kick();
    },
    dispose() {
      if (raf) cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("webglcontextrestored", onRestored);
      renderer?.dispose();
      canvas.remove();
    },
  };
}

function GlassIconReveal({
  logo = "/bfm-clean.png",
  look = "dark",
  background,
  logoColor,
  plateColor,
  iconPlate,
  keepPlate,
  originalColors,
  tileSize,
  logoScale,
  finalScale,
  logoOffset,
  loop = false,
  hold,
  speed = 1,
  time,
  tuning,
  label = "Blank Frame Media",
  className = "",
  style,
  onComplete,
  onClick,
  ...props
}) {
  const wrapRef = useRef(null);
  const engineRef = useRef(null);
  const [fallback, setFallback] = useState(false);

  const tuningKey = JSON.stringify(tuning ?? {});
  const offsetKey = logoOffset ? logoOffset.join(",") : "";
  const settings = useMemo(() => {
    const own = {
      background,
      logoColor,
      plateColor,
      iconPlate,
      keepPlate,
      originalColors,
      tileSize,
      logoScale,
      finalScale,
      hold,
    };
    const set = Object.fromEntries(Object.entries(own).filter(([, v]) => v !== undefined));
    if (offsetKey) set.logoOffset = offsetKey.split(",").map(Number);
    return { ...LOOKS[look], ...set, ...JSON.parse(tuningKey) };
  }, [
    look,
    background,
    logoColor,
    plateColor,
    iconPlate,
    keepPlate,
    originalColors,
    tileSize,
    logoScale,
    finalScale,
    hold,
    offsetKey,
    tuningKey,
  ]);

  const live = useRef({ settings, loop, speed, time, onComplete });
  live.current = { settings, loop, speed, time, onComplete };

  useEffect(() => {
    if (!fallback) return;
    const t = setTimeout(() => live.current.onComplete?.(), 1500);
    return () => clearTimeout(t);
  }, [fallback]);

  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const engine = startGlassEngine(wrap, live);
    if (!engine) {
      setFallback(true);
      return;
    }
    engineRef.current = engine;
    return () => {
      engineRef.current = null;
      engine.dispose();
    };
  }, []);

  useEffect(() => {
    engineRef.current?.invalidate();
  }, [settings, loop, speed, time]);

  useEffect(() => {
    let cancelled = false;
    loadLogo(logo).then(
      (data) => {
        if (cancelled) return;
        engineRef.current?.setLogo(data);
      },
      (err) => {
        console.error(err);
        setFallback(true);
      }
    );
    return () => {
      cancelled = true;
    };
  }, [logo]);

  const fallbackUrl = useMemo(() => (fallback ? logoUrl(logo) : ""), [fallback, logo]);

  return (
    <div
      ref={wrapRef}
      role="img"
      aria-label={label}
      className={className}
      style={{
        position: "relative",
        isolation: "isolate",
        overflow: "hidden",
        userSelect: "none",
        backgroundColor: settings.background,
        ...style,
      }}
      onClick={(e) => {
        engineRef.current?.replay();
        onClick?.(e);
      }}
      {...props}
    >
      {fallback && (
        <span
          aria-hidden="true"
          style={{
            position: "absolute",
            inset: 0,
            margin: "auto",
            display: "block",
            width: settings.tileSize * settings.logoScale * settings.finalScale * BOX,
            height: settings.tileSize * settings.logoScale * settings.finalScale * BOX,
            maxWidth: "40%",
            maxHeight: "40%",
            backgroundColor: settings.logoColor,
            maskImage: `url("${fallbackUrl}")`,
            WebkitMaskImage: `url("${fallbackUrl}")`,
            maskSize: "contain",
            WebkitMaskSize: "contain",
            maskRepeat: "no-repeat",
            WebkitMaskRepeat: "no-repeat",
            maskPosition: "center",
            WebkitMaskPosition: "center",
          }}
        />
      )}
    </div>
  );
}

/* =========================================================
   STUDIO DATA
   ========================================================= */
const DEFAULT_ASSETS = [
  { src: "https://cdn.21st.dev/assets/mirror/05/05af951d88399d8cc432f2f9321b2937df6019d8af228755da069dffd8cc7c5e.jpg", title: "Sunset Beach" },
  { src: "https://cdn.21st.dev/assets/mirror/bd/bdd8b88267434941802099d2bde330f871b4e127ebbf36b638d2df810240570f.jpg", title: "Misty Mountains" },
  { src: "https://cdn.21st.dev/assets/mirror/bb/bbb047cd3f0c8539848ed66c57790f386be21cd37869ed84789578e4704adc20.jpg", title: "Forest Trail" },
  { src: "https://cdn.21st.dev/assets/mirror/0d/0def68746ecacd2381a33b40eadc376018986173c768ca2d3aff676b0e8c40dc.jpg", title: "Sunlight in Woods" },
  { src: "https://cdn.21st.dev/assets/mirror/ed/ed86de8142becc63e0f703b6446623de4d8148ea3f262a72b31d3b4a988be73b.jpg", title: "Green Hills" },
];

const PROJECTS = [
  {
    id: "monster",
    number: "01",
    year: "2026",
    client: "Monster Energy",
    category: "Campaign · Film",
    description: "Creative campaign / Social film / Production",
    challenge: "Cut through motorsport feed noise with visceral camera movement and zero generic energy-drink tropes.",
    deliverables: ["Hero Launch Film", "9:16 Social Cutdowns", "Color & Sound Design"],
    metric: "4.2M organic views in launch week",
    image: "/montster-energy.png",
    fit: "contain",
  },
  {
    id: "iqoo",
    number: "02",
    year: "2026",
    client: "iQOO",
    category: "Social Production",
    description: "Creative ads / Social production",
    challenge: "Turn flagship hardware specs into culture-led narratives young mobile gamers actually share.",
    deliverables: ["Creator Film Series", "Product Macro Visuals", "Paid Social Suite"],
    metric: "3.1× thumb-stop rate vs benchmark",
    image: "/iqoo.jpg",
    fit: "contain",
    imgFilter: "invert(1) hue-rotate(180deg) contrast(1.4) brightness(1.05)",
  },
  {
    id: "tlnts",
    number: "03",
    year: "2025",
    client: "TLNTS",
    category: "Culture · Identity",
    description: "Brand identity / Creator culture / Launch",
    challenge: "Build a cohesive visual language that feels equally at home on street billboards and vertical feeds.",
    deliverables: ["Identity System", "Motion Toolkit", "Launch Anthem"],
    metric: "Launched across 180+ creators",
    image: "/tlnts.png",
  },
  {
    id: "mahura",
    number: "04",
    year: "2025",
    client: "Mahura Weaves",
    category: "Identity · Editorial",
    description: "Brand identity / Campaign / Content",
    challenge: "Position centuries-old handloom craft inside contemporary luxury without losing its warmth.",
    deliverables: ["Brand Identity", "Campaign Direction", "Editorial Lookbook"],
    metric: "Sold out debut capsule in 72h",
    image: "/mahura%20weaves.jpg",
    fit: "contain",
    imgFilter: "invert(1) hue-rotate(180deg) contrast(1.18)",
  },
];

const SERVICES = [
  {
    number: "01",
    title: "Creative Ads",
    description: "Big ideas translated into campaigns people actually want to watch, share and remember.",
    deliverables: ["Campaign Concepting", "Script & Storyboard", "Hero Commercials", "Cutdown Architecture"],
  },
  {
    number: "02",
    title: "Social Production",
    description: "Concept, scripting, production and post for social first brands and always on content.",
    deliverables: ["Vertical Film Systems", "Creator Collaborations", "Rapid Turnaround Post", "Launch Sprints"],
  },
  {
    number: "03",
    title: "Brand Films",
    description: "Cinematic films built around a clear idea, not a checklist of shots.",
    deliverables: ["Narrative Direction", "Cinematography", "Sound & Score", "Theatrical Color Grade"],
  },
  {
    number: "04",
    title: "Brand Identity",
    description: "Visual systems that give brands a recognisable voice across every touchpoint.",
    deliverables: ["Art Direction", "Typography & Grid", "Motion Systems", "Brand Guidelines"],
  },
  {
    number: "05",
    title: "Creator Culture",
    description: "Creators, communities and brands brought together through culture led ideas.",
    deliverables: ["Talent Curation", "Editorial Co-Creation", "Community Activations", "Drop Campaigns"],
  },
  {
    number: "06",
    title: "Events",
    description: "Experiences designed for the room, the camera and everything that happens after.",
    deliverables: ["Stage & Spatial Design", "Live Broadcast Capture", "Aftermovies", "Launch Installations"],
  },
];

const COMPARE_MARKET = [
  "They sell services first.",
  "They start with formats before understanding the brand.",
  "Communication happens when something is delivered.",
  "The work often looks good but feels disconnected.",
  "You deal with layers of people, not decision-makers.",
];

const COMPARE_BFM = [
  "We start with intent, not formats.",
  "We understand the brand before framing the idea.",
  "Communication stays open throughout the process.",
  "The work is designed to feel right and perform naturally.",
  "You work directly with the people building the ideas.",
];
/* =========================================================
   BFM SONIC ENGINE (APPLE-TACTILE WEB AUDIO + SESSION PREF)
   ========================================================= */
class BfmSoundEngine {
  constructor() {
    this.KEY = "bfm_sound_pref"; // 'enabled' | 'disabled'
    this.ctx = null;
    this.enabled = typeof window !== "undefined" && sessionStorage.getItem(this.KEY) === "enabled";
    this.lastHover = 0;
    this.lastWheel = 0;
    this.lastGear = 0;
    this.noiseBuffer = null;

    if (typeof window !== "undefined") {
      this.bindAutoUnlock();
      this.bindGlobalClicks();
    }
  }

  hasPreference() {
    return typeof window !== "undefined" && sessionStorage.getItem(this.KEY) !== null;
  }

  isEnabled() {
    return this.enabled;
  }

  getCtx() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume();
    }
    return this.ctx;
  }

  // Silently resume AudioContext after a page reload on first gesture
  bindAutoUnlock() {
    const unlock = () => {
      if (this.enabled) this.getCtx();
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
    window.addEventListener("pointerdown", unlock, { passive: true });
    window.addEventListener("keydown", unlock, { passive: true });
  }

  setEnabled(next, playCue = true) {
    this.enabled = Boolean(next);
    sessionStorage.setItem(this.KEY, this.enabled ? "enabled" : "disabled");
    if (this.enabled) {
      this.getCtx();
      if (playCue) this.unlockChime();
    } else if (playCue) {
      this.muteThud(true);
    }
    return this.enabled;
  }

  toggle() {
    return this.setEnabled(!this.enabled, true);
  }

  getNoise(ctx, dur = 0.25) {
    if (!this.noiseBuffer || this.noiseBuffer.length < ctx.sampleRate * dur) {
      const len = Math.floor(ctx.sampleRate * dur);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.noiseBuffer = buf;
    }
    return this.noiseBuffer;
  }

  // 1. Signature Apple Tactile Click
  click() {
    if (!this.enabled) return;
    const ctx = this.getCtx();
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(940, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.022);

    gain.gain.setValueAtTime(0.13, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.026);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.03);
  }
  // 1b. Subtle Spatial Micro-Tick for Idle / Empty Space Clicks (pairs with CrosshairBurst)
  idleClick() {
    if (!this.enabled) return;
    const ctx = this.getCtx();
    const now = ctx.currentTime;
    const jitter = 0.95 + Math.random() * 0.1;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(1320 * jitter, now);
    osc.frequency.exponentialRampToValueAtTime(520 * jitter, now + 0.014);

    gain.gain.setValueAtTime(0.042, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.016);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.02);
  }

  // 2. High-Intent CTA Signature (C5 + G5 warm fifth shimmer)
  cta() {
    if (!this.enabled) return;
    this.click();
    const ctx = this.getCtx();
    const now = ctx.currentTime;

    [523.25, 783.99].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t = now + i * 0.022;
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, t);

      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.052, t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.17);
    });
  }

  // 3. Delicate HaloReel Card Hover / Grab Tick
  cardHover(index = 0) {
    if (!this.enabled) return;
    const tMs = performance.now();
    if (tMs - this.lastHover < 95) return;
    this.lastHover = tMs;

    const ctx = this.getCtx();
    const now = ctx.currentTime;
    const ratio = 0.94 + ((index % 5) * 0.03);

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(560 * ratio, now);
    osc.frequency.exponentialRampToValueAtTime(340 * ratio, now + 0.015);

    gain.gain.setValueAtTime(0.028, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.017);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.02);
  }

  // 3b. Precision Mechanical Gear Ratchet (for HaloReel drag & momentum snap)
  gearTick(intensity = 1) {
    if (!this.enabled) return;
    const tMs = performance.now();
    if (tMs - this.lastGear < 28) return;
    this.lastGear = tMs;

    const ctx = this.getCtx();
    const now = ctx.currentTime;
    const pitchMod = Math.max(0.88, Math.min(1.18, 0.92 + intensity * 0.14));

    // Low-end torque body (weight of the gear tightening)
    const bodyOsc = ctx.createOscillator();
    const bodyGain = ctx.createGain();
    bodyOsc.type = "triangle";
    bodyOsc.frequency.setValueAtTime(460 * pitchMod, now);
    bodyOsc.frequency.exponentialRampToValueAtTime(115, now + 0.013);

    bodyGain.gain.setValueAtTime(0.065, now);
    bodyGain.gain.exponentialRampToValueAtTime(0.001, now + 0.016);

    bodyOsc.connect(bodyGain);
    bodyGain.connect(ctx.destination);
    bodyOsc.start(now);
    bodyOsc.stop(now + 0.018);

    // Metallic tooth engagement impulse
    const toothSrc = ctx.createBufferSource();
    toothSrc.buffer = this.getNoise(ctx, 0.02);

    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(2200 * pitchMod, now);
    filter.Q.value = 4.2;

    const toothGain = ctx.createGain();
    toothGain.gain.setValueAtTime(0.09, now);
    toothGain.gain.exponentialRampToValueAtTime(0.001, now + 0.011);

    toothSrc.connect(filter);
    filter.connect(toothGain);
    toothGain.connect(ctx.destination);
    toothSrc.start(now);
    toothSrc.stop(now + 0.014);
  }

  // 4. WorksWheel Digital Crown Detent (Pentatonic C4-D4-E4-G4)
  wheelTick(index = 0) {
    if (!this.enabled) return;
    const tMs = performance.now();
    if (tMs - this.lastWheel < 70) return;
    this.lastWheel = tMs;

    const ctx = this.getCtx();
    const now = ctx.currentTime;
    const notes = [261.63, 293.66, 329.63, 392.0];
    const freq = notes[index % notes.length];

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq * 1.4, now);
    osc.frequency.exponentialRampToValueAtTime(freq, now + 0.028);

    gain.gain.setValueAtTime(0.065, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.05);
  }

  // 5. Studio Utility Card Expand / Collapse
  cardOpen() {
    if (!this.enabled) return;
    const ctx = this.getCtx();
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(680, now + 0.05);

    gain.gain.setValueAtTime(0.075, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.075);
  }

  cardClose() {
    if (!this.enabled) return;
    const ctx = this.getCtx();
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(300, now + 0.045);

    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  // 6. Case Study Modal & Menu Curtain
  modalOpen() {
    if (!this.enabled) return;
    const ctx = this.getCtx();
    const now = ctx.currentTime;
    [523.25, 659.25].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t = now + i * 0.03;
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.055, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.19);
    });
  }

  modalClose() {
    this.cardClose();
  }

  menuOpen() {
    if (!this.enabled) return;
    this.click();
    this.sectionBreath(0.03);
  }

  menuClose() {
    this.cardClose();
  }

  // 7. Dynamic Island Pill Morph
  islandMorph() {
    if (!this.enabled) return;
    const ctx = this.getCtx();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(380, now);
    osc.frequency.exponentialRampToValueAtTime(560, now + 0.045);
    gain.gain.setValueAtTime(0.03, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  // 8. Section Air-Breath (StrokeScrollSection & Menu)
  sectionBreath(level = 0.024) {
    if (!this.enabled) return;
    const ctx = this.getCtx();
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.getNoise(ctx, 0.25);

    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(420, now);
    filter.frequency.exponentialRampToValueAtTime(860, now + 0.22);
    filter.Q.value = 1.8;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(level, now + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.25);
  }

  // 9. Frosted MarbleSprite Crystal Tap
  glassTap() {
    if (!this.enabled) return;
    const ctx = this.getCtx();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(1046.5, now); // C6 glass ping
    gain.gain.setValueAtTime(0.07, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  // 10. Sound Enable Welcome Chime & Disable Soft Thud
  unlockChime() {
    const ctx = this.getCtx();
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99, 987.77].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t = now + idx * 0.045;
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.058, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  muteThud(force = false) {
    if (!this.enabled && !force) return;
    const ctx = this.getCtx();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(300, now);
    osc.frequency.exponentialRampToValueAtTime(125, now + 0.055);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  // Automatic signature click on buttons/links + subtle spatial tick on idle spaces
  bindGlobalClicks() {
    document.addEventListener("pointerdown", (e) => {
      if (e.button !== 0 && e.pointerType === "mouse") return;

      const target = e.target.closest?.("a, button, [data-sound]");
      if (target) {
        const mode = target.dataset.sound;
        if (mode === "none") return;
        if (mode === "cta") this.cta();
        else this.click();
        return;
      }

      // Prevent double-sounds on elements that already have custom pointerdown audio
      if (e.target.closest?.('[role="dialog"], .halo-reel, .works-wheel-card, .contact-sprite-slot')) {
        return;
      }

      this.idleClick();
    });
  }
}

const bfmSound = new BfmSoundEngine();

function SoundPromptModal({ open, onEnable, onDismiss }) {
  const enableRef = useRef(null);

  useEffect(() => {
    if (open) enableRef.current?.focus();
  }, [open]);

  if (!open) return null;

  return (
    <div className="sound-prompt-backdrop" role="dialog" aria-modal="true" aria-labelledby="sound-prompt-title">
      <div className="sound-prompt-card">
        <div className="sound-prompt-icon" aria-hidden="true">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 18v-6a9 9 0 0 1 18 0v6" />
            <path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z" />
          </svg>
        </div>
        <h2 id="sound-prompt-title" className="sound-prompt-title">Enable Sound?</h2>
        <p className="sound-prompt-copy">
          Blank Frame Media uses subtle tactile audio to elevate every frame and interaction. Would you like to enable sound?
        </p>
        <div className="sound-prompt-actions">
          <button
            ref={enableRef}
            type="button"
            data-sound="none"
            className="sound-btn-primary mono"
            onClick={onEnable}
          >
            Yes, Enable
          </button>
          <button
            type="button"
            data-sound="none"
            className="sound-btn-secondary mono"
            onClick={onDismiss}
          >
            No Thanks
          </button>
        </div>
      </div>
    </div>
  );
}

function SoundToggleButton({ enabled, onToggle, darkSurface }) {
  return (
    <button
      type="button"
      data-sound="none"
      data-surface={darkSurface ? "dark" : "light"}
      className={`sound-toggle-fab ${enabled ? "is-on" : "is-muted"}`}
      onClick={onToggle}
      aria-pressed={enabled}
      aria-label={enabled ? "Mute website sound" : "Enable website sound"}
      title={enabled ? "Sound On (Click to mute)" : "Sound Off (Click to enable)"}
    >
      {enabled ? (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
          <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
          <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
        </svg>
      ) : (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
          <line x1="23" y1="9" x2="17" y2="15" />
          <line x1="17" y1="9" x2="23" y2="15" />
        </svg>
      )}
    </button>
  );
}

/* =========================================================
   WORKS WHEEL COMPONENT (SCROLL-SYNCED + ACTIONABLE)
   ========================================================= */
const WorksWheel = React.memo(({ items, onSelectProject, onActiveChange, label = "Selected Work '26" }) => {
  const outerRef = useRef(null);
  const stageRef = useRef(null);
  const wheelRef = useRef(null);
  const cardRefs = useRef([]);
  const labelRef = useRef(null);
  const infoRef = useRef(null);

  const turn = useRef(0);
  const target = useRef(0);
  const visibleRef = useRef(false);
  const prevActiveRef = useRef(0);
  const [active, setActive] = useState(0);
  const [stage, setStage] = useState({ w: 0, h: 0 });
  const [reduced, setReduced] = useState(false);

  const count = items.length;
  const last = Math.max(count - 1, 0);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const read = () => setReduced(query.matches);
    read();
    query.addEventListener("change", read);
    return () => query.removeEventListener("change", read);
  }, []);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const read = () => setStage({ w: el.clientWidth, h: el.clientHeight });
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const metrics = useMemo(() => {
    const { w, h } = stage;
    const vw = typeof window !== "undefined" ? window.innerWidth : w;
    const vh = typeof window !== "undefined" ? window.innerHeight : h;
    const isNarrow = vw <= 580 || (vw <= 860 && vh >= 540);
    const cardW = isNarrow
      ? Math.min(w * 0.72, h * 0.44 * 1.45, 520)
      : Math.min(h * 0.38 * 1.45, w * 0.32, 560);
    const cardH = cardW / 1.45;
    const drumR = cardH * 2.22;
    const ringR = cardH * 1.14;
    const ringScale = count
      ? Math.min(1, Math.max(0.18, (((2 * Math.PI * ringR) / count) * 0.82) / (cardW || 1)))
      : 1;
    return {
      isNarrow,
      cardW,
      cardH,
      ringR,
      ringScale,
      drumR,
      bow: isNarrow ? cardH * 0.48 : cardH * 1.82,
      depth: cardH * 2.7,
      titleSize: isNarrow
        ? Math.max(32, Math.min(w * 0.095, 64))
        : Math.max(36, Math.min(cardH * 0.19, w * 0.055, 84)),
    };
  }, [stage, count]);

  useEffect(() => {
    if (!stage.h || !outerRef.current) return;
    let frame = 0;
    const { ringR, ringScale, drumR, bow } = metrics;

    const draw = () => {
      frame = 0;
      const gap = target.current - turn.current;
      if (Math.abs(gap) < 0.0005) turn.current = target.current;
      else turn.current += gap * (reduced ? 1 : 0.12);

      const t = turn.current;
      const m = Math.min(1, Math.max(0, t));
      const pos = Math.max(0, t - 1);

      if (wheelRef.current) {
        wheelRef.current.style.transform = `translateZ(${-m * drumR}px)`;
      }

      for (let i = 0; i < count; i++) {
        const d = i - pos;
        const drumDeg = d * 40;
        const card = cardRefs.current[i];
        if (card) {
          const bowAt = -bow * (1 - Math.cos((drumDeg * Math.PI) / 180));
          card.style.transform =
            `translateX(${m * bowAt}px)` +
            ` rotateZ(${(1 - m) * (d * (360 / count))}deg) translateY(${-(1 - m) * ringR}px)` +
            ` rotateX(${m * drumDeg}deg) translateZ(${m * drumR}px)`;

          card.style.opacity = m > 0.5 && Math.abs(d) > 1.6 ? "0" : "1";
          card.style.pointerEvents = m > 0.5 && Math.abs(d) > 1.35 ? "none" : "auto";
          card.style.zIndex = String(Math.round(100 - Math.abs(d) * 2));
        }
        const face = card?.firstElementChild;
        if (face) face.style.transform = `scale(${ringScale + (1 - ringScale) * m})`;
      }

      if (labelRef.current) labelRef.current.style.opacity = String(1 - m);
      if (infoRef.current) infoRef.current.style.opacity = String(m);

      const near = Math.min(last, Math.max(0, Math.round(pos)));
      setActive((prev) => (prev === near ? prev : near));

      if (visibleRef.current && Math.abs(target.current - turn.current) >= 0.0005) {
        frame = requestAnimationFrame(draw);
      }
    };

    const kick = () => {
      if (!frame) frame = requestAnimationFrame(draw);
    };

    const maxTurn = last + 1;
    const syncFromScroll = () => {
      if (!outerRef.current || !visibleRef.current) return;
      const rect = outerRef.current.getBoundingClientRect();
      const scrollDistance = rect.height - window.innerHeight;
      if (scrollDistance <= 0) return;
      const progress = Math.max(0, Math.min(1, -rect.top / scrollDistance));
      target.current = progress * maxTurn;
      kick();
    };

    const io = new IntersectionObserver(
      ([entry]) => {
        visibleRef.current = entry.isIntersecting;
        if (entry.isIntersecting) {
          syncFromScroll();
          kick();
        }
      },
      { rootMargin: "240px 0px" }
    );
    io.observe(outerRef.current);

    window.addEventListener("scroll", syncFromScroll, { passive: true });
    syncFromScroll();

    return () => {
      if (frame) cancelAnimationFrame(frame);
      io.disconnect();
      window.removeEventListener("scroll", syncFromScroll);
    };
  }, [metrics, stage.h, count, last, reduced]);

  const scrollToIndex = useCallback(
    (index) => {
      if (!outerRef.current) return;
      const clamped = Math.min(last, Math.max(0, index));
      const rect = outerRef.current.getBoundingClientRect();
      const scrollDistance = rect.height - window.innerHeight;
      const maxTurn = last + 1;
      const progress = maxTurn > 0 ? (clamped + 1) / maxTurn : 0;
      const pageTop = window.scrollY + rect.top;
      window.scrollTo({
        top: pageTop + progress * scrollDistance,
        behavior: reduced ? "auto" : "smooth",
      });
    },
    [last, reduced]
  );

useEffect(() => {
    if (prevActiveRef.current !== active) {
      prevActiveRef.current = active;
      if (visibleRef.current) bfmSound.wheelTick(active);
    }
    onActiveChange?.(active);
  }, [active, onActiveChange]);

  const activeItem = items[active] || items[0];

  return (
    <section id="work" ref={outerRef} className="works-wheel-outer" aria-label="Selected Work">
      <div className="works-wheel-section">
        <div ref={stageRef} className="works-wheel-stage" style={{ perspective: `${metrics.depth}px` }}>
          <div ref={wheelRef} className="works-wheel-drum">
            {items.map((item, i) => {
              const isCurrent = i === active;
              return (
                <div
                  key={item.id}
                  ref={(el) => {
                    cardRefs.current[i] = el;
                  }}
                  className={`works-wheel-card ${isCurrent ? "is-current" : ""}`}
                  style={{
                    width: metrics.cardW,
                    height: metrics.cardH,
                    marginLeft: -metrics.cardW / 2,
                    marginTop: -metrics.cardH / 2,
                  }}
                  onClick={() => {
                    if (isCurrent) {
                      bfmSound.modalOpen();
                      onSelectProject(item);
                    } else {
                      bfmSound.click();
                      scrollToIndex(i);
                    }
                  }}
                >
                  <div className="works-wheel-card-inner">
                    <img
                      src={item.image}
                      alt={item.client}
                      loading="lazy"
                      decoding="async"
                      draggable={false}
                      style={{
                        objectFit: item.fit === "contain" ? "contain" : "cover",
                        padding: item.fit === "contain" ? "10%" : 0,
                        background: "#000000",
                        filter: item.imgFilter || "none",
                      }}
                    />
                    <span className="works-card-scrim" aria-hidden="true" />
                    <span className="works-card-num mono">{item.number}</span>
                    {isCurrent && (
                      <span className="works-card-badge mono">Open ↗</span>
                    )}
                  </div>                </div>
              );
            })}
          </div>
        </div>

        <div ref={labelRef} className="works-wheel-label" style={{ fontSize: metrics.titleSize }}>
          {label}
        </div>

        <div ref={infoRef} className="works-wheel-info" style={{ opacity: 0 }}>
          <h2 className="works-wheel-title" style={{ fontSize: metrics.titleSize }}>
            {activeItem.client}
          </h2>
          <p className="works-wheel-desc">{activeItem.description}</p>
          <button
            type="button"
            data-sound="none"
            className="works-wheel-cta mono"
            onClick={() => {
              bfmSound.modalOpen();
              onSelectProject(activeItem);
            }}
          >
            View  <Arrow size={14} />
          </button>
        </div>

        <ol className="works-wheel-index mono" aria-label="Project index">
          {items.map((item, i) => (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => scrollToIndex(i)}
                className={i === active ? "is-active" : ""}
              >
                <span>{item.client}</span>
              </button>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
});

/* =========================================================
   HERO HALO REEL (U-CURVE REEL ON RIGHT SIDE OF HERO)
   ========================================================= */
const HALO_CDN = "https://pub-940ccf6255b54fa799a9b01050e6c227.r2.dev";

const HERO_REEL_CARDS = [
  {
    src: `${HALO_CDN}/stock-images/767d99bb371a54d0d36751e8cecae43c.jpg`,
    alt: "Diver silhouetted inside a sunset seascape shaped like a profile",
  },
  {
    src: `${HALO_CDN}/gradients/hero_gradient/hero-gradients-01.png`,
    alt: "Soft multi-tone gradient wash",
  },
  {
    src: `${HALO_CDN}/stock-images/821d815affa6496c39cbdeeec7a84603.jpg`,
    alt: "Double-exposure portrait blended with a city skyline at dusk",
  },
  {
    src: `${HALO_CDN}/gradients/moon/moon-grade-03.png`,
    alt: "Moon-toned gradient",
  },
  {
    src: `${HALO_CDN}/stock-images/937438c560ada1c83317f2c11b3454b0.jpg`,
    alt: "Motion-blurred side-profile portrait against a deep orange backdrop",
  },
  {
    src: `${HALO_CDN}/gradients/shade_shiters/shade-shifters-05.png`,
    alt: "Shifting shade gradient",
  },
  {
    src: `${HALO_CDN}/stock-images/98f89cb9994f5c382ab964062c4039db.jpg`,
    alt: "Figure holding a racket that dissolves into a swirling colourful cloud",
  },
  {
    src: `${HALO_CDN}/gradients/shade_shiters/shade-shifters-09.png`,
    alt: "Shifting shade gradient",
  },
  {
    src: `${HALO_CDN}/stock-images/ddcbee38be8b7274e19e132d7ab35b53.jpg`,
    alt: "Hand gesture with a colourful cutout of a bird flying through the fingers",
  },
  {
    src: `${HALO_CDN}/gradients/moon/moon-grade-06.png`,
    alt: "Moon-toned gradient",
  },
];

const HaloReel = React.memo(({
  items,
  centerLabel = null,
  cardWidth = 130,
  cardHeight = 180,
  minScale = 0.4,
  radiusYRatio = 0.36,
  holdDuration = 1000,
  stepDuration = 700,
  side = "right",
  className = "",
  ...rest
}) => {
  const containerRef = useRef(null);
  const cardRefs = useRef([]);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [isDragging, setIsDragging] = useState(false);

  const count = items.length;
  const pausedRef = useRef(false);
  const stateRef = useRef({
    progress: 0,
    mode: "hold", // "hold" | "step" | "drag" | "snap"
    holdElapsed: 0,
    animFrom: 0,
    animTo: 0,
    animElapsed: 0,
    animDur: stepDuration,
    dragging: false,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    lastTime: 0,
    tx: 0,
    ty: -1,
    velocity: 0,
    clickedIndex: null,
    pullX: 0,
    pullY: 0,
    hoverX: 0,
    hoverY: 0,
    smoothHoverX: 0,
    smoothHoverY: 0,
    hoveredIndex: null,
    gearStep: 0,
  });

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const read = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || !size.w || !size.h || !count) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const isStacked =
      window.innerWidth <= 640 || (window.innerWidth <= 960 && window.innerHeight >= 520);
    const fit = isStacked
      ? Math.min(0.86, size.w / 390, size.h / 245)
      : Math.min(1, size.w / 460, size.h / 420);
    const cw = cardWidth * fit;
    const ch = cardHeight * fit;

    const ry = size.h * radiusYRatio;
    const apexOffset = size.w / 2 - cw * 0.68;
    const armOffset = size.w / 2 - cw * 0.36;
    const dir = side === "left" ? -1 : 1;

    const rx = size.w * 0.44;
    const apexY = -(size.h * 0.08);
    const armY = size.h * 0.2;

    const stepArcPx = isStacked
      ? Math.max(44, (Math.PI * rx) / count)
      : Math.max(46, (Math.PI * ry) / count);

    const easeInOutCubic = (t) =>
      t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);

    const getTangent = (cardIdx, prog) => {
      if (cardIdx === null || cardIdx === undefined) {
        return isStacked ? { tx: -1, ty: 0 } : { tx: 0, ty: -1 };
      }
      const raw = (((cardIdx - prog) % count) + count) % count;
      const d = raw > count / 2 ? raw - count : raw;
      const u = d / (count / 2);
      const angle = u * (Math.PI * 0.5);
      const dAngle = -Math.PI / count;
      const dx = isStacked
        ? rx * Math.cos(angle) * dAngle
        : dir * (apexOffset + armOffset) * Math.sin(angle) * dAngle;
      const dy = isStacked
        ? (armY - apexY) * Math.sin(angle) * dAngle
        : ry * Math.cos(angle) * dAngle;
      const len = Math.hypot(dx, dy) || 1;
      return { tx: dx / len, ty: dy / len };
    };

    const layout = () => {
      const st = stateRef.current;
      const effMinScale = isStacked ? Math.max(minScale, 0.48) : minScale;
      for (let i = 0; i < count; i++) {
        const card = cardRefs.current[i];
        if (!card) continue;

        const raw = (((i - st.progress) % count) + count) % count;
        const d = raw > count / 2 ? raw - count : raw;
        const u = d / (count / 2);
        const absU = Math.abs(u);

        const angle = u * (Math.PI * 0.5);
        const curve = 1 - Math.cos(angle);
        const depthWeight = Math.max(0.25, 1 - absU * 0.7);
        const isGrabbed = st.dragging && st.clickedIndex === i;
        const tugScale = isGrabbed ? 1 : Math.max(0, 1 - Math.abs(d) * 0.25) * 0.35;

        const baseX = isStacked
          ? rx * Math.sin(angle)
          : dir * (-apexOffset + (apexOffset + armOffset) * curve);
        const baseY = isStacked
          ? apexY + (armY - apexY) * curve
          : ry * Math.sin(angle);

        const x = baseX + st.smoothHoverX * 10 * depthWeight + st.pullX * tugScale;
        const y = baseY + st.smoothHoverY * 10 * depthWeight + st.pullY * tugScale;

        const baseScale = effMinScale + (1 - effMinScale) * Math.pow(Math.max(0, Math.cos(angle)), 0.88);
        const hoverBoost = st.hoveredIndex === i && !st.dragging ? 1.05 : 1;
        const scale = baseScale * hoverBoost;
        const opacity = absU > 0.8 ? Math.max(0, 1 - (absU - 0.8) / 0.2) : 1;

        card.style.width = `${cw}px`;
        card.style.height = `${ch}px`;
        card.style.marginLeft = `${-cw / 2}px`;
        card.style.marginTop = `${-ch / 2}px`;
        card.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${scale})`;
        card.style.opacity = String(opacity);
        card.style.zIndex = String(
          Math.round(100 - absU * 60 + (isGrabbed ? 10 : st.hoveredIndex === i ? 6 : 0))
        );
      }
    };

    let raf = 0;
    let visible = true;
    let last = performance.now();

    const tick = (now) => {
      raf = 0;
      const dt = Math.min(50, Math.max(0, now - last));
      last = now;

      const st = stateRef.current;

      if (!reduced) {
        st.smoothHoverX += (st.hoverX - st.smoothHoverX) * Math.min(1, dt * 0.012);
        st.smoothHoverY += (st.hoverY - st.smoothHoverY) * Math.min(1, dt * 0.012);
      }

      if (!st.dragging) {
        st.pullX *= Math.pow(0.84, dt / 16);
        st.pullY *= Math.pow(0.84, dt / 16);
        if (Math.abs(st.pullX) < 0.1) st.pullX = 0;
        if (Math.abs(st.pullY) < 0.1) st.pullY = 0;

        if (st.mode === "hold") {
          if (!reduced && !pausedRef.current) {
            st.holdElapsed += dt;
            if (st.holdElapsed >= holdDuration) {
              st.holdElapsed = 0;
              st.mode = "step";
              st.animFrom = st.progress;
              st.animTo = Math.round(st.progress) + 1;
              st.animElapsed = 0;
              st.animDur = Math.max(1, stepDuration);
            }
          }
        } else if (st.mode === "step" || st.mode === "snap") {
          st.animElapsed += dt;
          const t = Math.min(1, st.animElapsed / st.animDur);
          const eased = st.mode === "snap" ? easeOutCubic(t) : easeInOutCubic(t);
          st.progress = st.animFrom + (st.animTo - st.animFrom) * eased;

          if (st.mode === "snap") {
            const nextGear = Math.floor(st.progress * 3);
            if (nextGear !== st.gearStep) {
              st.gearStep = nextGear;
              bfmSound.gearTick(0.75 + (1 - t) * 0.45);
            }
          }

          if (t >= 1) {
            st.progress = ((st.animTo % count) + count) % count;
            st.gearStep = Math.floor(st.progress * 3);
            st.mode = "hold";
            st.holdElapsed = 0;
          }
        }
      }

      layout();

      const needsMotion =
        st.dragging ||
        st.mode === "snap" ||
        st.mode === "step" ||
        st.pullX !== 0 ||
        st.pullY !== 0 ||
        (visible && !reduced);

      if (needsMotion) {
        raf = requestAnimationFrame(tick);
      }
    };

    const kick = () => {
      if (!raf) {
        last = performance.now();
        raf = requestAnimationFrame(tick);
      }
    };

    const onWinMove = (e) => {
      const st = stateRef.current;
      if (!st.dragging) return;

      const now = performance.now();
      const dt = Math.max(1, now - st.lastTime);
      const dx = e.clientX - st.lastX;
      const dy = e.clientY - st.lastY;
      const deltaProg = (dx * st.tx + dy * st.ty) / stepArcPx;

      st.progress += deltaProg;
      st.velocity = st.velocity * 0.45 + (deltaProg / dt) * 0.55;

      const nextGear = Math.floor(st.progress * 3);
      if (nextGear !== st.gearStep) {
        st.gearStep = nextGear;
        bfmSound.gearTick(Math.min(1.6, Math.abs(st.velocity) * 40 + 0.85));
      }
      st.pullX = Math.max(-18, Math.min(18, (e.clientX - st.startX) * 0.16));
      st.pullY = Math.max(-18, Math.min(18, (e.clientY - st.startY) * 0.16));
      st.lastX = e.clientX;
      st.lastY = e.clientY;
      st.lastTime = now;

      layout();
    };

    const onWinUp = (e) => {
      const st = stateRef.current;
      if (!st.dragging) return;

      st.dragging = false;
      setIsDragging(false);

      window.removeEventListener("pointermove", onWinMove);
      window.removeEventListener("pointerup", onWinUp);
      window.removeEventListener("pointercancel", onWinUp);

      const moved = Math.hypot(e.clientX - st.startX, e.clientY - st.startY);
      let target = Math.round(st.progress);

      if (moved < 6 && st.clickedIndex !== null && !Number.isNaN(st.clickedIndex)) {
        const raw = (((st.clickedIndex - st.progress) % count) + count) % count;
        const d = raw > count / 2 ? raw - count : raw;
        target = st.progress + d;
      } else {
        const carry = Math.max(-2, Math.min(2, st.velocity * 180));
        target = Math.round(st.progress + carry);
      }

      st.mode = "snap";
      st.animFrom = st.progress;
      st.animTo = target;
      st.animElapsed = 0;
      st.animDur = Math.min(560, Math.max(220, Math.abs(target - st.progress) * 300));
      kick();
    };

    const onPointerDown = (e) => {
      if (e.button !== 0 && e.pointerType === "mouse") return;
      e.preventDefault();

      const st = stateRef.current;
      const cardEl = e.target.closest?.(".halo-reel-card");
      const clickedIndex = cardEl ? Number(cardEl.dataset.index) : null;
      if (clickedIndex !== null && !Number.isNaN(clickedIndex)) bfmSound.cardHover(clickedIndex);
      const { tx, ty } = getTangent(clickedIndex, st.progress);

      st.dragging = true;
      st.mode = "drag";
      st.gearStep = Math.floor(st.progress * 3);
      st.startX = e.clientX;
      st.startY = e.clientY;
      st.lastX = e.clientX;
      st.lastY = e.clientY;
      st.lastTime = performance.now();
      st.tx = tx;
      st.ty = ty;
      st.velocity = 0;
      st.pullX = 0;
      st.pullY = 0;
      st.clickedIndex = clickedIndex;

      setIsDragging(true);
      window.addEventListener("pointermove", onWinMove);
      window.addEventListener("pointerup", onWinUp);
      window.addEventListener("pointercancel", onWinUp);
      kick();
    };

    const onHoverMove = (e) => {
      const st = stateRef.current;
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        st.hoverX = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
        st.hoverY = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
      }
      const cardEl = e.target.closest?.(".halo-reel-card");
      const nextHovered = cardEl ? Number(cardEl.dataset.index) : null;
      if (!st.dragging && nextHovered !== null && nextHovered !== st.hoveredIndex) {
        bfmSound.cardHover(nextHovered);
      }
      st.hoveredIndex = nextHovered;
      if (reduced && !st.dragging) layout();
    };

    el.addEventListener("pointerdown", onPointerDown);
    el.addEventListener("pointermove", onHoverMove);

    const io = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        if (visible && !reduced) kick();
        else if (!visible && raf && !stateRef.current.dragging) {
          cancelAnimationFrame(raf);
          raf = 0;
        }
      },
      { rootMargin: "120px 0px" }
    );
    io.observe(el);

    layout();
    if (!reduced) kick();

    return () => {
      if (raf) cancelAnimationFrame(raf);
      io.disconnect();
      el.removeEventListener("pointerdown", onPointerDown);
      el.removeEventListener("pointermove", onHoverMove);
      window.removeEventListener("pointermove", onWinMove);
      window.removeEventListener("pointerup", onWinUp);
      window.removeEventListener("pointercancel", onWinUp);
    };
  }, [size, count, cardWidth, cardHeight, minScale, radiusYRatio, holdDuration, stepDuration, side]);

  return (
    <div
      ref={containerRef}
      className={`halo-reel ${isDragging ? "is-dragging" : ""} ${className}`}
      onDragStart={(e) => e.preventDefault()}
      onMouseEnter={() => {
        pausedRef.current = true;
      }}
      onMouseLeave={() => {
        pausedRef.current = false;
        stateRef.current.hoverX = 0;
        stateRef.current.hoverY = 0;
        stateRef.current.hoveredIndex = null;
      }}
      {...rest}
    >
      <div className="halo-reel-stage">
        {items.map((item, i) => (
          <div
            key={`${item.src}-${i}`}
            data-index={i}
            ref={(el) => {
              cardRefs.current[i] = el;
            }}
            className="halo-reel-card"
          >
            <img src={item.src} alt={item.alt || ""} decoding="async" draggable={false} />
          </div>
        ))}
      </div>
      {centerLabel && <div className="halo-reel-label">{centerLabel}</div>}
    </div>
  );
});

/* =========================================================
   UI PRIMITIVES & FEEDBACK
   ========================================================= */
const SOCIAL_LINKS = [
  {
    name: "Instagram",
    href: "https://www.instagram.com/blankframemedia/",
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
        <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
        <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
      </svg>
    ),
  },
  {
    name: "LinkedIn",
    href: "https://in.linkedin.com/company/blank-frame-media",
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z" />
        <rect x="2" y="9" width="4" height="12" />
        <circle cx="4" cy="4" r="2" />
      </svg>
    ),
  },
  {
    name: "YouTube",
    href: "https://www.youtube.com/@blankframemedia-p1o",
    icon: (
      <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M22.54 6.42a2.78 2.78 0 0 0-1.94-2C18.88 4 12 4 12 4s-6.88 0-8.6.46a2.78 2.78 0 0 0-1.94 2A29 29 0 0 0 1 11.75a29 29 0 0 0 .46 5.33A2.78 2.78 0 0 0 3.4 19c1.72.46 8.6.46 8.6.46s6.88 0 8.6-.46a2.78 2.78 0 0 0 1.94-2 29 29 0 0 0 .46-5.25 29 29 0 0 0-.46-5.33z" />
        <polygon points="9.75 15.02 15.5 11.75 9.75 8.48 9.75 15.02" />
      </svg>
    ),
  },
];

function SocialLinks({ className = "" }) {
  return (
    <div className={`social-icon-row ${className}`}>
      {SOCIAL_LINKS.map((item) => (
        <a
          key={item.name}
          href={item.href}
          target="_blank"
          rel="noreferrer"
          aria-label={item.name}
          title={item.name}
          className="social-icon-link"
        >
          {item.icon}
        </a>
      ))}
    </div>
  );
}

function Arrow({ size = 18, className = "" }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 19L19 5" />
      <path d="M7 5h12v12" />
    </svg>
  );
}

function CloseIcon({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" aria-hidden="true">
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  );
}

function MenuIcon({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" aria-hidden="true">
      <path d="M4 9h16M4 15h16" />
    </svg>
  );
}

function Cursor() {
  const cursorRef = useRef(null);
  useEffect(() => {
    const cursor = cursorRef.current;
    if (!cursor || window.matchMedia("(pointer: coarse)").matches) return;
    let mouseX = window.innerWidth / 2,
      mouseY = window.innerHeight / 2,
      currentX = mouseX,
      currentY = mouseY,
      frame = 0;

    const animate = () => {
      frame = 0;
      const dx = mouseX - currentX;
      const dy = mouseY - currentY;
      if (Math.abs(dx) < 0.15 && Math.abs(dy) < 0.15) {
        currentX = mouseX;
        currentY = mouseY;
        cursor.style.transform = `translate3d(${currentX}px, ${currentY}px, 0)`;
        return;
      }
      currentX += dx * 0.22;
      currentY += dy * 0.22;
      cursor.style.transform = `translate3d(${currentX}px, ${currentY}px, 0)`;
      frame = requestAnimationFrame(animate);
    };

    const move = (e) => {
      mouseX = e.clientX;
      mouseY = e.clientY;
      if (!frame) frame = requestAnimationFrame(animate);
    };

    const selector = "a, button, .works-wheel-card.is-current, .halo-reel";
    const onOver = (e) => {
      if (e.target.closest?.(selector)) cursor.classList.add("cursor-large");
    };
    const onOut = (e) => {
      if (e.target.closest?.(selector)) cursor.classList.remove("cursor-large");
    };
    document.body.classList.add("has-custom-cursor");
    window.addEventListener("pointermove", move, { passive: true });
    document.addEventListener("pointerover", onOver);
    document.addEventListener("pointerout", onOut);
    cursor.style.transform = `translate3d(${currentX}px, ${currentY}px, 0)`;
    return () => {
      if (frame) cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", move);
      document.removeEventListener("pointerover", onOver);
      document.removeEventListener("pointerout", onOut);
      document.body.classList.remove("has-custom-cursor");
    };
  }, []);
  return <div ref={cursorRef} className="custom-cursor" aria-hidden="true" />;
}

function CrosshairBurst({ id, x, y, color, duration, strokeWidth, effectSize, onDone }) {
  const svgRef = useRef(null);
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    const lines = el.querySelectorAll("line");
    const timelines = [];

    lines.forEach((line, index) => {
      const angle = [0, 90, 180, 270][index] * (Math.PI / 180);
      const centerX = effectSize / 2;
      const centerY = effectSize / 2;
      const lineLength = effectSize * 0.3;
      gsap.set(line, {
        attr: {
          x1: centerX + 20 * Math.cos(angle),
          y1: centerY - 20 * Math.sin(angle),
          x2: centerX,
          y2: centerY,
        },
        strokeWidth,
      });
      const tl = gsap
        .timeline()
        .to(line, {
          attr: {
            x1: centerX + (20 + lineLength) * Math.cos(angle),
            y1: centerY - (20 + lineLength) * Math.sin(angle),
            x2: centerX + (20 + lineLength) * Math.cos(angle),
            y2: centerY - (20 + lineLength) * Math.sin(angle),
          },
          duration: duration * 0.8,
          ease: "power1.out",
        })
        .to(
          line,
          {
            strokeWidth: 0,
            duration: duration * 0.6,
            ease: "linear",
            onComplete: index === 0 ? () => onDoneRef.current(id) : undefined,
          },
          duration * 0.4
        );
      timelines.push(tl);
    });

    return () => timelines.forEach((tl) => tl.kill());
  }, [id, duration, strokeWidth, effectSize]);

  return (
    <svg
      ref={svgRef}
      style={{
        position: "absolute",
        left: x - effectSize / 2,
        top: y - effectSize / 2,
        width: effectSize,
        height: effectSize,
        pointerEvents: "none",
        overflow: "visible",
        mixBlendMode: "difference",
      }}
    >
      {[0, 90, 180, 270].map((deg) => (
        <line
          key={deg}
          x1={effectSize / 2}
          y1={effectSize / 2}
          x2={effectSize / 2}
          y2={effectSize / 2}
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="square"
        />
      ))}
    </svg>
  );
}

function ClickEffects({ color = "#ffffff", duration = 0.35, strokeWidth = 2, effectSize = 90 }) {
  const [crosshairs, setCrosshairs] = useState([]);
  const remove = useCallback((id) => {
    setCrosshairs((prev) => prev.filter((c) => c.id !== id));
  }, []);

  useEffect(() => {
    if (window.matchMedia("(pointer: coarse)").matches) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const handleClick = (e) => {
      setCrosshairs((prev) => [
        ...prev.slice(-8),
        { id: `${e.timeStamp}-${Math.round(e.clientX)}`, x: e.clientX, y: e.clientY },
      ]);
    };
    document.addEventListener("click", handleClick);
    return () => document.removeEventListener("click", handleClick);
  }, []);

  return (
    <div
      aria-hidden="true"
      style={{ position: "fixed", inset: 0, pointerEvents: "none", overflow: "visible", zIndex: 9997 }}
    >
      {crosshairs.map((c) => (
        <CrosshairBurst
          key={c.id}
          {...c}
          color={color}
          duration={duration}
          strokeWidth={strokeWidth}
          effectSize={effectSize}
          onDone={remove}
        />
      ))}
    </div>
  );
}

/* =========================================================
   HERO INK BLEED WORD (CRISP AT REST, SUBTLE ON HOVER/TOUCH)
   ========================================================= */
const INK_THRESHOLD = 28;
const INK_CUTOFF = -11;
const INK_FOLLOW = 0.24;
const INK_INTENSITY_FOLLOW = 0.24;
const INK_RELEASE_FOLLOW = 0.075;
const INK_SETTLE_EPSILON = 0.4;

const InkBleedWord = React.memo(function InkBleedWord({ text, intensity = 24, className = "", inline = false }) {
  const intensityFactor = Math.max(0, Math.min(100, intensity)) / 16.67;
  const intensityRef = useRef(intensityFactor);
  intensityRef.current = intensityFactor;

  const rawId = useId();
  const filterGooId = `ink-goo-${rawId.replace(/[:]/g, "")}`;
  const chars = useMemo(() => Array.from(text || ""), [text]);

  const containerRef = useRef(null);
  const blurNodeRef = useRef(null);
  const wrapRefs = useRef([]);
  const leftRefs = useRef([]);
  const rightRefs = useRef([]);
  const metrics = useRef([]);
  const scaleRef = useRef({ spotR: 28, gooBlur: 2.0, blurAmt: 4.5, choker: 3.5 });

  const measure = useCallback(() => {
    let maxH = 0;
    metrics.current = wrapRefs.current.map((el) => {
      if (!el) return { w: 0, h: 0, left: 0, top: 0 };
      const r = el.getBoundingClientRect();
      if (r.height > maxH) maxH = r.height;
      return { w: r.width, h: r.height, left: r.left, top: r.top };
    });

    if (maxH > 0) {
      const isMobile = window.innerWidth <= 760;
      const spotR = isMobile
        ? Math.max(38, Math.min(68, maxH * 0.56 * intensityRef.current))
        : Math.max(24, Math.min(72, maxH * 0.34 * intensityRef.current));
      const gooBlur = isMobile
        ? Math.max(1.9, Math.min(3.2, maxH * 0.036))
        : Math.max(1.3, Math.min(3.4, maxH * 0.021));
      const blurAmt = isMobile
        ? Math.max(2.6, Math.min(4.6, maxH * 0.05))
        : Math.max(1.8, Math.min(5.2, maxH * 0.032));
      const choker = isMobile
        ? Math.max(2.4, Math.min(4.0, maxH * 0.044))
        : Math.max(1.8, Math.min(4.6, maxH * 0.027));
      scaleRef.current = { spotR, gooBlur, blurAmt, choker };
      const container = containerRef.current;
      if (container) {
        container.style.setProperty("--spot-r", `${spotR.toFixed(1)}px`);
        container.style.setProperty("--ink-blur", `${blurAmt.toFixed(1)}px`);
        container.style.setProperty("--choker-l", `${(-choker).toFixed(1)}px`);
        container.style.setProperty("--choker-r", `${choker.toFixed(1)}px`);
      }
    }
  }, []);

  useLayoutEffect(() => {
    measure();
    const ro = new ResizeObserver(measure);
    if (containerRef.current) ro.observe(containerRef.current);
    window.addEventListener("resize", measure);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [chars.length, measure]);

  const target = useRef({ x: -9999, y: -9999, on: 0 });
  const smooth = useRef({ x: -9999, y: -9999, on: 0 });
  const rafRef = useRef(null);
  const lingerTimerRef = useRef(null);

  const renderSpot = useCallback(() => {
    const { x: cx, y: cy, on } = smooth.current;
    const container = containerRef.current;
    const { gooBlur, choker } = scaleRef.current;
    const active = on > 0.004;

    if (container) {
      container.classList.toggle("is-ink-active", active);
      container.style.setProperty("--spot-on", active ? on.toFixed(3) : "0");
      container.style.filter = active ? `url(#${filterGooId})` : "none";
    }
    if (blurNodeRef.current) {
      blurNodeRef.current.setAttribute("stdDeviation", active ? (gooBlur * on).toFixed(2) : "0");
    }

    if (!active) return;

    const ms = metrics.current;
    for (let i = 0; i < ms.length; i++) {
      const wrapEl = wrapRefs.current[i];
      const leftEl = leftRefs.current[i];
      const rightEl = rightRefs.current[i];
      const m = ms[i];
      if (!m || m.w === 0) continue;

      const mxBase = cx - m.left;
      const myActual = cy - m.top;
      if (wrapEl) {
        wrapEl.style.setProperty("--mx", `${mxBase.toFixed(1)}px`);
        wrapEl.style.setProperty("--my", `${myActual.toFixed(1)}px`);
      }
      if (leftEl) {
        leftEl.style.setProperty("--mx", `${(mxBase + choker).toFixed(1)}px`);
        leftEl.style.setProperty("--my", `${myActual.toFixed(1)}px`);
      }
      if (rightEl) {
        rightEl.style.setProperty("--mx", `${(mxBase - choker).toFixed(1)}px`);
        rightEl.style.setProperty("--my", `${myActual.toFixed(1)}px`);
      }
    }
  }, [filterGooId]);

  const tick = useCallback(() => {
    const t = target.current;
    const s = smooth.current;
    const onSpeed = t.on === 0 ? INK_RELEASE_FOLLOW : INK_INTENSITY_FOLLOW;
    s.x += (t.x - s.x) * INK_FOLLOW;
    s.y += (t.y - s.y) * INK_FOLLOW;
    s.on += (t.on - s.on) * onSpeed;
    renderSpot();

    const settled =
      Math.abs(t.x - s.x) < INK_SETTLE_EPSILON &&
      Math.abs(t.y - s.y) < INK_SETTLE_EPSILON &&
      Math.abs(t.on - s.on) < 0.004;

    if (settled && t.on === 0) {
      s.on = 0;
      renderSpot();
      rafRef.current = null;
      return;
    }
    rafRef.current = requestAnimationFrame(tick);
  }, [renderSpot]);

  const startLoop = useCallback(() => {
    if (rafRef.current !== null) return;
    rafRef.current = requestAnimationFrame(tick);
  }, [tick]);

  useEffect(() => {
    return () => {
      if (lingerTimerRef.current) clearTimeout(lingerTimerRef.current);
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, []);

  const activateAt = (clientX, clientY, snap) => {
    if (lingerTimerRef.current) {
      clearTimeout(lingerTimerRef.current);
      lingerTimerRef.current = null;
    }
    if (snap || target.current.on === 0) {
      measure();
      smooth.current.x = clientX;
      smooth.current.y = clientY;
    }
    target.current.x = clientX;
    target.current.y = clientY;
    target.current.on = 1;
    startLoop();
  };

  const handleLeave = (lingerMs = 0) => {
    if (lingerTimerRef.current) clearTimeout(lingerTimerRef.current);
    if (lingerMs > 0) {
      lingerTimerRef.current = setTimeout(() => {
        target.current.on = 0;
        startLoop();
      }, lingerMs);
    } else {
      target.current.on = 0;
      startLoop();
    }
  };

  const sharpMask =
    "radial-gradient(circle calc(var(--spot-r, 28px) * var(--spot-on, 0)) at var(--mx, -9999px) var(--my, -9999px), transparent 0%, rgba(0,0,0,1) 100%)";
  const spotMask =
    "radial-gradient(circle calc(var(--spot-r, 28px) * var(--spot-on, 0)) at var(--mx, -9999px) var(--my, -9999px), rgba(0,0,0,1) 0%, transparent 100%)";

  const baseLayer = { display: "inline-block", whiteSpace: "pre" };
  const absLayer = { ...baseLayer, position: "absolute", top: 0, left: 0, pointerEvents: "none" };

  return (
    <span
      className={className}
      style={{
        display: inline ? "inline-block" : "block",
        width: "fit-content",
        position: "relative",
        overflow: "visible",
      }}
    >
      <svg
        style={{ position: "absolute", width: 0, height: 0, pointerEvents: "none" }}
        aria-hidden="true"
      >
        <defs>
          <filter id={filterGooId} x="-25%" y="-25%" width="150%" height="150%">
            <feGaussianBlur ref={blurNodeRef} in="SourceGraphic" stdDeviation="0" result="blur" />
            <feColorMatrix
              in="blur"
              type="matrix"
              values={`1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 ${INK_THRESHOLD} ${INK_CUTOFF}`}
              result="goo"
            />
            <feComposite in="SourceGraphic" in2="goo" operator="atop" />
          </filter>
        </defs>
      </svg>

      <span
        ref={containerRef}
        className="ink-bleed-wrap"
        onPointerMove={(e) => {
          if (e.pointerType !== "touch") activateAt(e.clientX, e.clientY, false);
        }}
        onPointerLeave={(e) => {
          if (e.pointerType !== "touch") handleLeave();
        }}
        onTouchStart={(e) => {
          const t = e.touches[0];
          if (t) activateAt(t.clientX, t.clientY - 18, true);
        }}
        onTouchMove={(e) => {
          const t = e.touches[0];
          if (t) activateAt(t.clientX, t.clientY - 18, false);
        }}
        onTouchEnd={() => handleLeave(220)}
        onTouchCancel={() => handleLeave(220)}
        style={{
          position: "relative",
          filter: "none",
          display: "inline-flex",
          alignItems: "baseline",
          "--ink-sharp-mask": sharpMask,
        }}
      >
        {chars.map((ch, i) => (
          <span
            key={i}
            ref={(el) => {
              wrapRefs.current[i] = el;
            }}
            style={{
              position: "relative",
              display: "inline-block",
              whiteSpace: "pre",
              overflow: "visible",
            }}
          >
            <span className="ink-base-layer" style={baseLayer}>
              {ch}
            </span>
            <span
              className="ink-spot-layer"
              aria-hidden="true"
              style={{
                ...absLayer,
                filter: "blur(var(--ink-blur, 4px))",
                maskImage: spotMask,
                WebkitMaskImage: spotMask,
              }}
            >
              {ch}
            </span>
            <span
              ref={(el) => {
                leftRefs.current[i] = el;
              }}
              className="ink-spot-layer"
              aria-hidden="true"
              style={{
                ...absLayer,
                left: "var(--choker-l, -3px)",
                maskImage: spotMask,
                WebkitMaskImage: spotMask,
              }}
            >
              {ch}
            </span>
            <span
              ref={(el) => {
                rightRefs.current[i] = el;
              }}
              className="ink-spot-layer"
              aria-hidden="true"
              style={{
                ...absLayer,
                left: "var(--choker-r, 3px)",
                maskImage: spotMask,
                WebkitMaskImage: spotMask,
              }}
            >
              {ch}
            </span>
          </span>
        ))}
      </span>
    </span>
  );
});

function Reveal({ children, className = "", delay = 0, ready = true, immediate = false }) {
  const [visible, setVisible] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!ready) return;
    if (immediate || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const id = requestAnimationFrame(() => setVisible(true));
      return () => cancelAnimationFrame(id);
    }
    const node = ref.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.12, rootMargin: "0px 0px -35px 0px" }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [ready, immediate]);
  return (
    <div
      ref={ref}
      style={{ "--reveal-delay": `${delay}ms` }}
      className={`reveal ${visible ? "is-visible" : ""} ${className}`}
    >
      {children}
    </div>
  );
}

/* =========================================================
   CONTACT — EXACT ORIGINAL SCROLL TEXT REVEAL
   ========================================================= */
const StrokeScrollSection = React.memo(function StrokeScrollSection() {
  const sectionRef = useRef(null);
  const pathRef = useRef(null);
  const current = useRef(0.08);
  const target = useRef(0.08);

  useEffect(() => {
    const section = sectionRef.current;
    const path = pathRef.current;
    if (!section || !path) return;

    const totalLen = path.getTotalLength();
    path.style.strokeDasharray = `${totalLen} ${totalLen}`;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      path.style.strokeDashoffset = "0";
      return;
    }

    let frame = 0;
    let inView = false;

    const applyStroke = (val) => {
      path.style.strokeDashoffset = `${totalLen * (1 - val)}`;
    };

    const draw = () => {
      frame = 0;
      const gap = target.current - current.current;
      if (Math.abs(gap) < 0.0015) current.current = target.current;
      else current.current += gap * 0.14;

      applyStroke(current.current);

      if (inView && Math.abs(target.current - current.current) >= 0.0015) {
        frame = requestAnimationFrame(draw);
      }
    };

    const kick = () => {
      if (!frame) frame = requestAnimationFrame(draw);
    };

    const syncFromScroll = () => {
      if (!inView) return;
      const rect = section.getBoundingClientRect();
      const vh = window.innerHeight || 900;
      const scrollable = Math.max(1, rect.height - vh * 0.35);
      const p = Math.max(0, Math.min(1, (vh * 0.65 - rect.top) / scrollable));
      target.current = 0.08 + p * 0.92;
      kick();
    };

    applyStroke(current.current);

    let breathed = false;
    const io = new IntersectionObserver(
      ([entry]) => {
        inView = entry.isIntersecting;
        if (inView) {
          if (!breathed) {
            breathed = true;
            bfmSound.sectionBreath();
          }
          syncFromScroll();
          kick();
        }
      },
      { rootMargin: "250px 0px" }
    );
    io.observe(section);

    window.addEventListener("scroll", syncFromScroll, { passive: true });
    syncFromScroll();

    return () => {
      if (frame) cancelAnimationFrame(frame);
      io.disconnect();
      window.removeEventListener("scroll", syncFromScroll);
    };
  }, []);

  return (
    <section ref={sectionRef} className="stroke-flow-section" aria-label="Studio Transition">
      <div className="stroke-flow-sticky">
        <div className="stroke-flow-head mono">
          <span>The Process</span>
          <span>From frame to final cut</span>
        </div>

        <h2 className="stroke-flow-title">
          EVERY FRAME
          <br />
          DRAWN WITH <span>INTENT.</span>
        </h2>

        <p className="stroke-flow-sub mono">Keep scrolling into what’s next ↓</p>
      </div>

      <svg
        className="stroke-flow-svg"
        width="1278"
        height="2319"
        viewBox="0 0 1278 2319"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <path
          ref={pathRef}
          d="M876.605 394.131C788.982 335.917 696.198 358.139 691.836 416.303C685.453 501.424 853.722 498.43 941.95 409.714C1016.1 335.156 1008.64 186.907 906.167 142.846C807.014 100.212 712.699 198.494 789.049 245.127C889.053 306.207 986.062 116.979 840.548 43.3233C743.932 -5.58141 678.027 57.1682 672.279 112.188C666.53 167.208 712.538 172.943 736.353 163.088C760.167 153.234 764.14 120.924 746.651 93.3868C717.461 47.4252 638.894 77.8642 601.018 116.979C568.164 150.908 557 201.079 576.467 246.924C593.342 286.664 630.24 310.55 671.68 302.614C756.114 286.446 729.747 206.546 681.86 186.442C630.54 164.898 492 209.318 495.026 287.644C496.837 334.494 518.402 366.466 582.455 367.287C680.013 368.538 771.538 299.456 898.634 292.434C1007.02 286.446 1192.67 309.384 1242.36 382.258C1266.99 418.39 1273.65 443.108 1247.75 474.477C1217.32 511.33 1149.4 511.259 1096.84 466.093C1044.29 420.928 1029.14 380.576 1033.97 324.172C1038.31 273.428 1069.55 228.986 1117.2 216.384C1152.2 207.128 1188.29 213.629 1194.45 245.127C1201.49 281.062 1132.22 280.104 1100.44 272.673C1065.32 264.464 1044.22 234.837 1032.77 201.413C1019.29 162.061 1029.71 131.126 1056.44 100.965C1086.19 67.4032 1143.96 54.5526 1175.78 86.1513C1207.02 117.17 1186.81 143.379 1156.22 166.691C1112.57 199.959 1052.57 186.238 999.784 155.164C957.312 130.164 899.171 63.7054 931.284 26.3214C952.068 2.12513 996.288 3.87363 1007.22 43.58C1018.15 83.2749 1003.56 122.644 975.969 163.376C948.377 204.107 907.272 255.122 913.558 321.045C919.727 385.734 990.968 497.068 1063.84 503.35C1111.46 507.456 1166.79 511.984 1175.68 464.527C1191.52 379.956 1101.26 334.985 1030.29 377.017C971.109 412.064 956.297 483.647 953.797 561.655C947.587 755.413 1197.56 941.828 936.039 1140.66C745.771 1285.32 321.926 950.737 134.536 1202.19C-6.68295 1391.68 -53.4837 1655.38 131.935 1760.5C478.381 1956.91 1124.19 1515 1201.28 1997.83C1273.66 2451.23 100.805 1864.7 303.794 2668.89"
          stroke="#C2F84F"
          strokeWidth="20"
          strokeLinecap="round"
        />
      </svg>
    </section>
  );
});
const SPRITE_DEFAULTS = {
  face: "eyes",
  background: "#f1f0eb",
  scale: 92,
  spriteColor: "#262624",
  frost: 5,
  follow: "page",
  reach: 10,
  lean: 10,
  blink: 10,
  float: 10,
};

const SPRITE_ADV = {
  restX: 12,
  restY: 10,
  roll: -10,
  maxTurn: 38,
  seamAngle: 55,
  seamTilt: 64,
  seamOffset: -5,
  shell: 4.5,
  lip: 6,
  spriteSize: 59.3,
  eyeGap: 45,
  eyeLength: 34,
  eyeWidth: 10,
  eyeColor: "#FFFFFF",
  lightAngle: 0,
  gloss: 100,
  glow: 0,
  grain: 100,
  followMs: 90,
  blinkMs: 150,
};

const SPRITE_VERT = `
attribute vec2 aPos;
void main() {
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

const SPRITE_FRAG = `
uniform vec2  uCenter;
uniform float uRadius;
uniform vec3  uSeamN;
uniform float uSeamD;
uniform float uRi;
uniform float uLip;
uniform vec3  uBallC;
uniform float uBallR;
uniform mat3  uRot;
uniform vec4  uEye;
uniform float uFace;
uniform vec3  uBall;
uniform vec3  uEyeCol;
uniform vec3  uBg;
uniform float uFrost;
uniform float uGloss;
uniform float uGlow;
uniform float uGrain;
uniform vec2  uLight;
uniform float uDpr;
uniform float uTime;

const float IOR = 1.5;

float hash13(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.zyx + 31.32);
  return fract((p.x + p.y) * p.z);
}

float stad(vec2 m, vec2 c, float a, float hl, float hw, float blur) {
  vec2 d = m - c;
  float ca = cos(a), sa = sin(a);
  vec2 q = vec2(ca * d.x + sa * d.y, -sa * d.x + ca * d.y);
  q.x = max(abs(q.x) - hl, 0.0);
  float w = hw + blur;
  float k = length(q) / w;
  float v = smoothstep(1.0, 0.6, k) * 0.8 + exp(-k * k * 0.9) * 0.2;
  return v * (hw / w) * ((hl + hw) / (hl + w));
}

vec2 polar(float r, float deg) {
  float a = radians(deg);
  return r * vec2(cos(a), sin(a));
}

vec3 env(vec3 R, float blur, float ring, float mz, float upper) {
  vec3 h = R + vec3(0.0, 0.0, 1.0);
  float lh = length(h);
  vec2 m = lh > 1e-4 ? h.xy / lh : normalize(R.xy + 1e-6);
  m *= mz;
  m = vec2(uLight.x * m.x + uLight.y * m.y, -uLight.y * m.x + uLight.x * m.y);
  float rm = length(m);

  vec3 c = vec3(0.0);
  float mg = 0.3 + blur * 3.0;
  if (m.x > -0.25 - mg && m.y > 0.25 - mg) {
    float s = 0.0;
    s += stad(m, polar(0.884, 92.7), radians(161.0), 0.040, 0.024, blur) * upper;
    s += stad(m, polar(0.839, 73.1), radians(149.0), 0.130, 0.040, blur) * upper;
    s += stad(m, polar(0.892, 61.1), radians(144.0), 0.145, 0.033, blur) * upper;
    s += stad(m, polar(0.884, 33.4), radians(120.0), 0.160, 0.036, blur) * 0.9;
    s += stad(m, polar(0.825, 34.2), radians(116.0), 0.105, 0.040, blur);
    c = vec3(1.0, 0.99, 0.98) * 30.0 * s;
  }

  c += vec3(0.93, 0.95, 1.0) * 3.2 * smoothstep(0.982, 0.999, rm) * ring;
  c += vec3(0.9, 0.93, 1.0) * 0.05 * smoothstep(-0.2, 0.9, m.y) * (1.0 - rm * rm * 0.5);
  return c;
}

float fres(float c) {
  c = clamp(c, 0.0, 1.0);
  return 0.04 + 0.96 * pow(1.0 - c, 5.0);
}

float frostLight(vec3 P, float ext) {
  vec3 n = normalize(P);
  float kl = max(dot(n, normalize(vec3(-0.95, -0.15, 0.30))), 0.0);
  float kb = max(dot(n, normalize(vec3(0.55, -0.60, -0.60))), 0.0);
  vec3 Lo = normalize(vec3(-0.10, 0.15, 0.98));
  vec3 oc = uBallC - P;
  float tc = max(dot(oc, Lo), 0.0);
  float dist = length(oc - Lo * tc);
  float shade = smoothstep(uBallR * 0.95, uBallR * 1.12, dist);
  return 0.02 + ext * 1.1 * kl * kl * kl + (0.85 * kb * kb + 0.05) * shade;
}

vec2 sphereHit(vec3 ro, vec3 rd, vec3 c, float r) {
  vec3 oc = ro - c;
  float b = dot(oc, rd);
  float h = b * b - (dot(oc, oc) - r * r);
  if (h < 0.0) return vec2(-1.0);
  h = sqrt(h);
  return vec2(-b - h, -b + h);
}

vec4 pill(vec2 q, float px) {
  float open = max(uEye.w, 0.12);
  float hl = uEye.y * open;
  float hw = uEye.z * mix(0.7, 1.0, open);
  vec2 a = vec2(q.x, max(abs(q.y) - hl, 0.0) * sign(q.y));
  a.y /= mix(0.45, 1.0, open);
  float dd = length(a);
  float cov = smoothstep(hw + px, hw - px, dd);
  float hgt = sqrt(max(hw * hw - dd * dd, 0.0));
  vec2 dir = dd > 1e-5 ? a / dd : vec2(0.0);
  return vec4(cov, dir * dd, hgt);
}

vec3 shadeBall(vec3 P, vec3 rd, float px) {
  vec3 N = normalize(P - uBallC);
  vec3 nl = N * uRot;
  vec3 albedo = uBall;
  float eye = 0.0;
  vec3 Ns = N;

  if (uFace > 0.5 && nl.z > cos(min(uEye.x + uEye.y + uEye.z + 0.05, 3.0))) {
    float lon = atan(nl.x, nl.z);
    float lat = asin(clamp(nl.y, -1.0, 1.0));
    float cl = cos(lat);
    float pa = px / uBallR * 1.2;
    float side = lon < 0.0 ? -1.0 : 1.0;
    vec2 q = vec2((lon - side * uEye.x) * cl, lat);
    vec4 e = pill(q, pa);
    if (e.x > 0.0) {
      vec3 tu = vec3(cos(lon), 0.0, -sin(lon));
      vec3 tv = vec3(-sin(lat) * sin(lon), cl, -sin(lat) * cos(lon));
      vec3 bent = normalize(nl * max(e.w, 1e-4) + (tu * e.y + tv * e.z) * 0.85);
      Ns = normalize(uRot * bent);
      eye = e.x;
      albedo = mix(albedo, uEyeCol, e.x);
    }
  }

  vec3 n = normalize(mix(N, Ns, eye));
  vec3 Lk = normalize(vec3(0.62, 0.62, 0.48));
  float d = clamp((dot(n, Lk) + 0.6) / 1.6, 0.0, 1.0);
  vec3 c = albedo * (0.80 + 0.30 * d);
  float rimLift = pow(1.0 - clamp(n.z, 0.0, 1.0), 1.6) *
                  smoothstep(-0.5, 0.7, dot(n.xy, vec2(0.55, 0.83)));
  c += vec3(0.30, 0.31, 0.29) * rimLift * (1.0 - eye);
  float wash = pow(max(dot(n, normalize(vec3(0.62, 0.62, 0.35))), 0.0), 1.5);
  c += vec3(0.45, 0.46, 0.42) * wash * (1.0 - eye);
  c += vec3(0.30) * pow(max(dot(n, normalize(vec3(0.58, 0.50, 0.64))), 0.0), 2.2) * eye;
  vec3 R = reflect(rd, n);
  float F = 0.04 + 0.96 * pow(1.0 - max(dot(-rd, n), 0.0), 5.0);
  c += env(R, mix(0.06, 0.04, eye), 0.10, 1.15, 0.15) * mix(F * 1.2, F * 1.8 + 0.03, eye) * uGloss;
  c = mix(c, c * vec3(0.88, 0.88, 0.87), eye * (1.0 - d));
  return c;
}

vec3 backWall(vec3 Pw, vec3 rd, float px) {
  vec3 Nin = -Pw / uRi;
  float side = dot(uSeamN, Pw) - uSeamD;
  float fm = smoothstep(0.012, -0.012, side) * min(uFrost, 1.0);

  float F = fres(dot(-rd, Nin));
  vec3 clear = mix(uBg * 0.18, vec3(0.06, 0.06, 0.06), 0.72) + env(reflect(rd, Nin), 0.02, 0.45, 1.0, 1.0) * F * 0.65 * uGloss;
  float g = smoothstep(0.25, 0.8, 1.0 - abs(dot(rd, Nin)));
  clear += vec3(0.006) + vec3(0.05, 0.05, 0.048) * g * g;

  if (fm <= 0.0) return clear;
  vec3 frosted = vec3(0.92, 0.92, 0.90) * 0.42 * frostLight(Pw, 0.25);
  return mix(clear, frosted, fm);
}

vec4 seamBand(vec2 p, float px) {
  if (abs(uSeamN.z) < 1e-3) return vec4(0.0, 0.0, -9.0, 0.0);
  float zp = (uSeamD - uSeamN.x * p.x - uSeamN.y * p.y) / uSeamN.z;
  vec3 P = vec3(p, zp);
  float rp = length(P);
  if (rp < uLip - 0.02 || rp > 1.0) return vec4(0.0, 0.0, zp, 0.0);
  vec2 g = (P.xy - P.z * uSeamN.xy / uSeamN.z) / max(rp, 1e-4);
  float sw = 1.0 - uLip;
  float s = (rp - uLip) / sw;
  float ds = length(g) * px / sw;
  float body = smoothstep(-ds, ds, s) * smoothstep(1.0 + ds, 1.0 - ds, s);
  float w = max(1.3 * ds, 0.07);
  float lines = 0.0;
  lines += 1.00 * smoothstep(max(1.8 * ds, 0.14), 0.0, abs(s - 0.90));
  lines += 0.70 * smoothstep(w, 0.0, abs(s - 0.50));
  lines += 0.85 * smoothstep(w, 0.0, abs(s - 0.08));
  float dark = 0.0;
  dark += smoothstep(w * 1.3, 0.0, abs(s - 0.70));
  dark += smoothstep(w * 1.1, 0.0, abs(s - 0.29));
  return vec4(body, clamp(lines, 0.0, 1.0), zp, clamp(dark, 0.0, 1.0));
}

float tone(float x) {
  return x < 0.8 ? x : 0.8 + 0.2 * (1.0 - exp(-(x - 0.8) / 0.2));
}

void main() {
  float px = 1.0 / uRadius;
  vec2 p = (gl_FragCoord.xy - uCenter) * px;
  float r = length(p);
  vec3 rd = vec3(0.0, 0.0, -1.0);

  vec3 col = uBg;
  float cov = 1.0 - smoothstep(1.0 - px, 1.0 + px, r);
  if (cov > 0.0) {
    float rr = min(r, 0.99999);
    vec3 P0 = vec3(p, sqrt(1.0 - rr * rr));
    vec3 N0 = P0;
    float Fo = fres(N0.z);
    vec3 refl = env(reflect(rd, N0), 0.0, 1.0, 1.0, 1.0) * Fo * uGloss;
    float frontSide = dot(uSeamN, P0) - uSeamD;
    float fm = smoothstep(0.012, -0.012, frontSide) * min(uFrost, 1.0);
    float thick = max(uFrost - 1.0, 0.0);

    vec3 r1 = refract(rd, N0, 1.0 / IOR);
    vec2 hi = sphereHit(P0, r1, vec3(0.0), uRi);
    vec3 Pi = P0 + r1 * hi.x;
    vec3 Ni = Pi / uRi;
    vec3 r2 = refract(r1, Ni, IOR);
    vec3 inner;
    float ballZ = -9.0;
    float tir = 1.0 - step(0.0, hi.x) * step(1e-4, dot(r2, r2));

    if (tir < 0.5) {
      vec2 hb = sphereHit(Pi, r2, uBallC, uBallR);
      if (hb.x > 0.0) {
        vec3 Pb = Pi + r2 * hb.x;
        ballZ = Pb.z;
        inner = shadeBall(Pb, r2, px);
      } else {
        vec2 hw = sphereHit(Pi, r2, vec3(0.0), uRi);
        inner = backWall(Pi + r2 * hw.y, r2, px);
      }
      inner *= vec3(0.96, 0.975, 0.985);

      if (fm > 0.0) {
        vec3 oc = uBallC - Pi;
        float tc = max(dot(oc, r2), 0.0);
        float dist = length(oc - r2 * tc);
        float bc = smoothstep(uBallR + 0.24, uBallR - 0.22, dist);
        vec3 behind = mix(inner * 0.35, uBall * 0.60, bc);
        float milk = pow(smoothstep(0.80 + 0.2 * thick, 0.22, N0.z), 1.8 - 1.0 * thick);
        float sharp = smoothstep(0.75, 0.95, N0.z) * (1.0 - thick);
        behind = mix(behind, inner, sharp * 0.3);
        float scatter = (0.55 + frostLight(P0, 0.85)) * (0.02 + 0.98 * milk);
        vec3 frosted = behind * (1.0 - milk * 0.8) + vec3(0.94, 0.94, 0.92) * scatter;
        inner = mix(inner, frosted, fm);
      }
    } else {
      vec3 rt = reflect(r1, normalize(Pi));
      if (hi.x <= 0.0) rt = r1;
      vec2 ho = sphereHit(P0 + r1 * max(hi.x, 0.0), rt, vec3(0.0), 1.0);
      vec3 P2 = P0 + r1 * max(hi.x, 0.0) + rt * ho.y;
      vec3 r3 = refract(rt, -normalize(P2), IOR);
      if (dot(r3, r3) < 1e-4) r3 = rt;
      float b = (r - uRi) / (1.0 - uRi);
      vec3 clearRim = vec3(0.06, 0.06, 0.06) + env(r3, 0.03, 0.08, 1.0, 1.0) * 0.25 + vec3(0.05, 0.05, 0.048) * (0.8 + 0.6 * b);
      clearRim += vec3(0.95, 0.95, 0.93) * 0.6 * exp(-pow(b / 0.12, 2.0)) * smoothstep(-0.1, 0.8, p.y);
      inner = clearRim;
      if (fm > 0.0) {
        vec3 frostRim = vec3(0.94, 0.94, 0.92) * (0.55 + frostLight(P0, 0.85)) * 1.15;
        inner = mix(clearRim, frostRim, fm);
      }
    }

    col = inner * (1.0 - Fo) + refl;

    vec4 sb = seamBand(p, px);
    if (sb.x > 0.0 && sb.z > ballZ) {
      float hidden = sb.z < 0.0 ? fm * 0.85 : 0.0;
      float a = sb.x * (1.0 - hidden);
      vec3 edge = vec3(0.97, 0.97, 0.96) * 1.6;
      vec3 c2 = col * 0.62 + vec3(0.14, 0.14, 0.135) * (0.6 + 0.6 * min(uFrost, 1.0));
      c2 = mix(c2, c2 * 0.35, sb.w * 0.8);
      c2 = mix(c2, edge, sb.y);
      col = mix(col, c2, a);
    }
  }

  col = mix(col, vec3(0.05, 0.05, 0.05), smoothstep(0.965, 1.0, r) * 0.42);
  col = vec3(tone(col.r), tone(col.g), tone(col.b));
  col = pow(clamp(col, 0.0, 1.0), vec3(1.0 / 2.2));
  vec2 gp = floor(gl_FragCoord.xy / max(uDpr, 1.0));
  col += (hash13(vec3(gp, uTime)) - 0.5) * (4.0 / 255.0) * uGrain * cov;
  gl_FragColor = vec4(col, cov);
}
`;

let spriteParseCtx;

function spriteToRGB(css) {
  if (!css) return [0, 0, 0];
  const s = css.trim();
  const hex = /^#([0-9a-f]{3,8})$/i.exec(s);
  if (hex) {
    let h = hex[1];
    if (h.length === 3 || h.length === 4) {
      h = h.split("").map((c) => c + c).join("");
    }
    const n = parseInt(h.slice(0, 6), 16);
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  }
  const fn = /^rgba?\(([^)]+)\)$/i.exec(s);
  if (fn) {
    const v = fn[1]
      .split(/[\s,/]+/)
      .filter(Boolean)
      .slice(0, 3)
      .map((x) => (x.indexOf("%") >= 0 ? parseFloat(x) * 2.55 : parseFloat(x)));
    return [(v[0] || 0) / 255, (v[1] || 0) / 255, (v[2] || 0) / 255];
  }
  if (typeof document !== "undefined") {
    if (spriteParseCtx === undefined) {
      spriteParseCtx = document.createElement("canvas").getContext("2d");
    }
    if (spriteParseCtx) {
      spriteParseCtx.fillStyle = "#000000";
      spriteParseCtx.fillStyle = s;
      const out = spriteParseCtx.fillStyle;
      if (typeof out === "string" && out.charAt(0) === "#" && out !== s) {
        return spriteToRGB(out);
      }
    }
  }
  return [0, 0, 0];
}

function spriteLin(css) {
  const c = spriteToRGB(css);
  return [Math.pow(c[0], 2.2), Math.pow(c[1], 2.2), Math.pow(c[2], 2.2)];
}

function spriteCompile(gl, type, src) {
  const sh = gl.createShader(type);
  if (!sh) return null;
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    gl.deleteShader(sh);
    return null;
  }
  return sh;
}

function spriteRotX(v, a) {
  const c = Math.cos(a), s = Math.sin(a);
  return [v[0], c * v[1] - s * v[2], s * v[1] + c * v[2]];
}

function spriteRotY(v, a) {
  const c = Math.cos(a), s = Math.sin(a);
  return [c * v[0] + s * v[2], v[1], -s * v[0] + c * v[2]];
}

const SPRITE_DEG = Math.PI / 180;
const SPRITE_FIT = 0.709;
const SPRITE_DPR_CAP = 1.5;
const SPRITE_PX = 900;

const MarbleSprite = React.memo(function MarbleSprite({
  face = SPRITE_DEFAULTS.face,
  background = SPRITE_DEFAULTS.background,
  scale = SPRITE_DEFAULTS.scale,
  spriteColor = SPRITE_DEFAULTS.spriteColor,
  frost = SPRITE_DEFAULTS.frost,
  follow = SPRITE_DEFAULTS.follow,
  reach = SPRITE_DEFAULTS.reach,
  lean = SPRITE_DEFAULTS.lean,
  blink = SPRITE_DEFAULTS.blink,
  float = SPRITE_DEFAULTS.float,
  advanced,
  style,
}) {
  const hostRef = useRef(null);
  const [failed, setFailed] = useState(false);

  const props = {
    face,
    background,
    scale,
    spriteColor,
    frost,
    follow,
    reach,
    lean,
    blink,
    float,
    adv: { ...SPRITE_ADV, ...advanced },
  };
  const propsRef = useRef(props);
  propsRef.current = props;

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    setFailed(false);

    const canvas = document.createElement("canvas");
    canvas.style.cssText = "position:absolute;inset:0;z-index:1;width:100%;height:100%;display:block;";
    host.prepend(canvas);

    let disposed = false;
    let raf = 0;
    let gl = null;
    let program = null;
    let buffer = null;
    let uni = {};
    let onScreen = true;
    let pageVisible = true;
    let reduceMotion = false;

    let cssW = Math.max(1, host.clientWidth);
    let cssH = Math.max(1, host.clientHeight);
    let dpr = 1;
    let quality = 1;

    const pointer = { x: 0, y: 0, u: 0.5, v: 0.5, active: false, down: false, moved: false, lastMove: -1e9 };
    let rectDirty = true;

    let yaw = SPRITE_ADV.restX * SPRITE_DEG;
    let pitch = SPRITE_ADV.restY * SPRITE_DEG;
    let leanX = 0;
    let leanY = 0;
    let open = 1;
    let squint = 0;
    let nextBlink = 1.6;
    let blinkT = -1;
    let doubleBlink = false;
    let clock = 0;
    let lastNow = 0;

    let lastDraw = -1e9;
    let drawnProps = null;
    let forceDraw = true;
    let frameMs = 16.7;
    let postDrawMs = 16.7;
    let slowFor = 0;
    let fastFor = 0;
    let justDrew = false;

    const rot = new Float32Array(9);
    const colorCache = new Map();
    const linC = (css) => {
      let c = colorCache.get(css);
      if (!c) {
        if (colorCache.size > 32) colorCache.clear();
        c = spriteLin(css);
        colorCache.set(css, c);
      }
      return c;
    };

    function init() {
      const ctx = canvas.getContext("webgl", {
        alpha: true,
        premultipliedAlpha: false,
        antialias: false,
        depth: false,
        stencil: false,
        powerPreference: "low-power",
      });
      if (!ctx) return false;
      gl = ctx;
      const hp = gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT);
      const prelude = "precision " + (hp && hp.precision > 0 ? "highp" : "mediump") + " float;\n";
      const vs = spriteCompile(gl, gl.VERTEX_SHADER, SPRITE_VERT);
      const fs = spriteCompile(gl, gl.FRAGMENT_SHADER, prelude + SPRITE_FRAG);
      if (!vs || !fs) return false;
      const prog = gl.createProgram();
      if (!prog) return false;
      gl.attachShader(prog, vs);
      gl.attachShader(prog, fs);
      gl.bindAttribLocation(prog, 0, "aPos");
      gl.linkProgram(prog);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return false;
      program = prog;
      gl.useProgram(prog);

      buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

      uni = {};
      for (const n of [
        "uCenter", "uRadius", "uSeamN", "uSeamD", "uRi", "uLip", "uBallC", "uBallR", "uRot",
        "uEye", "uFace", "uBall", "uEyeCol", "uBg", "uFrost", "uGloss", "uGlow", "uGrain",
        "uLight", "uDpr", "uTime",
      ]) {
        uni[n] = gl.getUniformLocation(prog, n);
      }
      forceDraw = true;
      return true;
    }

    function applySize() {
      if (!gl) return false;
      const p = propsRef.current;
      const isCoarse = window.matchMedia("(pointer: coarse)").matches;
      const cap = isCoarse ? 1.2 : SPRITE_DPR_CAP;
      const device = Math.min(window.devicePixelRatio || 1, cap);
      const diam = SPRITE_FIT * (Math.max(1, p.scale) / 100) * Math.min(cssW, cssH);
      const budget = diam > 0 ? SPRITE_PX / diam : device;
      dpr = Math.max(0.5, Math.min(device, budget) * quality);
      const w = Math.max(1, Math.round(cssW * dpr));
      const h = Math.max(1, Math.round(cssH * dpr));
      if (canvas.width === w && canvas.height === h) return false;
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0, 0, w, h);
      return true;
    }

    function step(dt, now) {
      const p = propsRef.current;
      const a = p.adv;
      const still = reduceMotion;
      clock += dt;

      const radius = SPRITE_FIT * (Math.max(1, p.scale) / 100) * Math.min(cssW, cssH) * 0.5;
      const fl = still ? 0 : p.float / 10;
      const cx = cssW * 0.5 + Math.sin(clock * 0.53) * fl * 0.035 * radius;
      const cy = cssH * 0.5 + Math.sin(clock * 0.8) * fl * 0.07 * radius;

      if (pointer.active && (pointer.moved || rectDirty)) {
        const r = host.getBoundingClientRect();
        if (r.width > 0 && r.height > 0) {
          pointer.u = (pointer.x - r.left) / r.width;
          pointer.v = (pointer.y - r.top) / r.height;
        }
        pointer.moved = false;
        rectDirty = false;
      }

      let tx = a.restX * SPRITE_DEG;
      let ty = a.restY * SPRITE_DEG;
      let lx = 0;
      let ly = 0;
      const following = p.follow !== "off" && pointer.active;
      if (following) {
        const dx = (pointer.u * cssW - cx) / radius;
        const dy = -(pointer.v * cssH - cy) / radius;
        if (p.reach > 0) {
          const D = 16 / p.reach;
          const lim = a.maxTurn * SPRITE_DEG;
          tx = Math.max(-lim, Math.min(lim, Math.atan2(dx, D)));
          ty = Math.max(-lim, Math.min(lim, Math.atan2(dy, Math.hypot(dx, D))));
        }
        const k = (p.lean / 10) * 22 * SPRITE_DEG;
        lx = Math.max(-1, Math.min(1, dx / 2.5)) * k;
        ly = Math.max(-1, Math.min(1, dy / 2.5)) * k;
      } else if (!still) {
        tx += Math.sin(clock * 0.37) * 6 * SPRITE_DEG * fl + Math.sin(clock * 0.91) * 2 * SPRITE_DEG * fl;
        ty += Math.sin(clock * 0.29 + 1.3) * 4 * SPRITE_DEG * fl;
      }
      if (!still) {
        lx += Math.sin(clock * 0.53) * 3 * SPRITE_DEG * fl;
        ly += Math.sin(clock * 0.41 + 0.7) * 2 * SPRITE_DEG * fl;
      }

      const y0 = yaw, p0 = pitch, lx0 = leanX, ly0 = leanY;
      const k = 1 - Math.exp(-dt / Math.max(0.005, a.followMs / 1000));
      yaw += (tx - yaw) * k;
      pitch += (ty - pitch) * k;
      const kl = 1 - Math.exp(-dt / 0.35);
      leanX += (lx - leanX) * kl;
      leanY += (ly - leanY) * kl;

      const bd = Math.max(0.04, a.blinkMs / 1000);
      if (!still && p.blink > 0) {
        nextBlink -= dt;
        if (nextBlink <= 0 && blinkT < 0) {
          blinkT = 0;
          const gap = (11 - p.blink) * (0.5 + Math.random());
          if (doubleBlink) doubleBlink = false;
          else doubleBlink = Math.random() < 0.25;
          nextBlink = doubleBlink ? bd + 0.12 : gap;
        }
      }
      let o = 1;
      if (blinkT >= 0) {
        blinkT += dt;
        const u = blinkT / bd;
        o = u < 0.4 ? 1 - u / 0.4 : Math.min(1, (u - 0.4) / 0.6);
        if (u >= 1) blinkT = -1;
      }
      const sq = pointer.down ? 1 : 0;
      squint += (sq - squint) * (1 - Math.exp(-dt / 0.06));
      open = Math.min(o, 1 - squint * 0.8);

      const turn = Math.abs(yaw - y0) + Math.abs(pitch - p0) + Math.abs(leanX - lx0) + Math.abs(leanY - ly0);
      const speed = (turn / Math.max(dt, 1e-3)) * radius;
      if (speed > 12 || blinkT >= 0 || Math.abs(sq - squint) > 1e-3 || now - pointer.lastMove < 300) {
        return "active";
      }
      const rest = (Math.abs(tx - yaw) + Math.abs(ty - pitch) + Math.abs(lx - leanX) + Math.abs(ly - leanY)) * radius;
      return fl > 0 || rest > 0.25 ? "idle" : "still";
    }

    function draw() {
      if (!gl || !program) return;
      const p = propsRef.current;
      const a = p.adv;
      const still = reduceMotion;

      const W = canvas.width;
      const H = canvas.height;
      const radius = SPRITE_FIT * (Math.max(1, p.scale) / 100) * Math.min(W, H) * 0.5;
      const fl = still ? 0 : p.float / 10;
      const cx = W * 0.5 + Math.sin(clock * 0.53) * fl * 0.035 * radius;
      const cy = H * 0.5 + Math.sin(clock * 0.8) * fl * 0.07 * radius;

      const cp = Math.cos(pitch);
      const fx = Math.sin(yaw) * cp, fy = Math.sin(pitch), fz = Math.cos(yaw) * cp;
      const rl = Math.hypot(fz, fx) || 1;
      const rx = fz / rl, rz = -fx / rl;
      const ux = fy * rz, uy = fz * rx - fx * rz, uz = -fy * rx;
      const cr = Math.cos(a.roll * SPRITE_DEG), sr = Math.sin(a.roll * SPRITE_DEG);
      rot[0] = rx * cr + ux * sr;
      rot[1] = uy * sr;
      rot[2] = rz * cr + uz * sr;
      rot[3] = ux * cr - rx * sr;
      rot[4] = uy * cr;
      rot[5] = uz * cr - rz * sr;
      rot[6] = fx;
      rot[7] = fy;
      rot[8] = fz;

      const sa = a.seamAngle * SPRITE_DEG;
      const st = a.seamTilt * SPRITE_DEG;
      let n = [Math.cos(sa) * Math.sin(st), Math.sin(sa) * Math.sin(st), Math.cos(st)];
      n = spriteRotY(n, leanX);
      n = spriteRotX(n, -leanY);

      const ri = 1 - Math.max(0.01, Math.min(0.3, a.shell / 100));
      const lip = Math.max(0.3, ri - Math.max(0, a.lip / 100));
      const br = Math.max(0.1, Math.min(ri - 0.02, a.spriteSize / 100));
      const by = still ? 0 : Math.sin(clock * 0.8 - 0.9) * fl * 0.045;

      gl.uniform2f(uni.uCenter, cx, H - cy);
      gl.uniform1f(uni.uRadius, radius);
      gl.uniform3f(uni.uSeamN, n[0], n[1], n[2]);
      gl.uniform1f(uni.uSeamD, a.seamOffset / 100);
      gl.uniform1f(uni.uRi, ri);
      gl.uniform1f(uni.uLip, lip);
      gl.uniform3f(uni.uBallC, 0, by, 0);
      gl.uniform1f(uni.uBallR, br);
      gl.uniformMatrix3fv(uni.uRot, false, rot);
      gl.uniform4f(
        uni.uEye,
        (a.eyeGap / 2) * SPRITE_DEG,
        Math.max(0, (a.eyeLength - a.eyeWidth) / 2) * SPRITE_DEG,
        (a.eyeWidth / 2) * SPRITE_DEG,
        open
      );
      gl.uniform1f(uni.uFace, p.face === "eyes" ? 1 : 0);
      const bc = linC(p.spriteColor);
      const ec = linC(a.eyeColor);
      const bg = linC(p.background);
      gl.uniform3f(uni.uBall, bc[0], bc[1], bc[2]);
      gl.uniform3f(uni.uEyeCol, ec[0], ec[1], ec[2]);
      gl.uniform3f(uni.uBg, bg[0], bg[1], bg[2]);
      gl.uniform1f(uni.uFrost, Math.max(0, Math.min(2, p.frost / 5)));
      gl.uniform1f(uni.uGloss, a.gloss / 100);
      gl.uniform1f(uni.uGlow, a.glow / 100);
      gl.uniform1f(uni.uGrain, a.grain / 100);
      gl.uniform2f(uni.uLight, Math.cos(a.lightAngle * SPRITE_DEG), Math.sin(a.lightAngle * SPRITE_DEG));
      gl.uniform1f(uni.uDpr, Math.max(dpr, 1));
      gl.uniform1f(uni.uTime, still ? 0 : clock % 100);

      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    function adapt(ms) {
      postDrawMs += (ms - postDrawMs) * 0.1;
      if (postDrawMs > 26) {
        slowFor += ms;
        fastFor = 0;
      } else if (postDrawMs < 19) {
        fastFor += ms;
        slowFor = 0;
      }
      if (slowFor > 600 && quality > 0.6) {
        quality = Math.max(0.6, quality * 0.85);
        slowFor = 0;
        postDrawMs = 16.7;
      } else if (fastFor > 4000 && quality < 1) {
        quality = Math.min(1, quality / 0.85);
        fastFor = 0;
      }
    }

    function kick() {
      if (!disposed && !raf && onScreen && pageVisible) {
        raf = requestAnimationFrame(loop);
      }
    }

    function loop(now) {
      raf = 0;
      if (disposed || !onScreen || !pageVisible) {
        lastNow = 0;
        return;
      }
      const ms = lastNow ? now - lastNow : 0;
      lastNow = now;
      if (ms > 0) {
        frameMs += (Math.min(ms, 100) - frameMs) * 0.1;
        if (justDrew) adapt(ms);
      }
      justDrew = false;
      const mode = step(Math.min(ms / 1000, 0.1), now);

      const p = propsRef.current;
      const resized = applySize();
      const changed = forceDraw || resized || p !== drawnProps;
      const interval = changed ? 1000 / 60 : mode === "active" ? 1000 / 60 : mode === "idle" ? 1000 / 30 : Infinity;

      if (now - lastDraw >= interval - frameMs * 0.5) {
        lastDraw = now;
        drawnProps = p;
        forceDraw = false;
        draw();
        justDrew = true;
      }

      if (mode !== "still" || changed) {
        raf = requestAnimationFrame(loop);
      }
    }

    if (!init()) {
      setFailed(true);
      return;
    }

    const record = (e) => {
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.moved = true;
      pointer.active = true;
      pointer.lastMove = performance.now();
      kick();
    };
    const onRootMove = (e) => {
      if (propsRef.current.follow === "frame") record(e);
    };
    const onRootLeave = () => {
      if (propsRef.current.follow === "frame") {
        pointer.active = false;
        pointer.lastMove = performance.now();
        kick();
      }
      pointer.down = false;
    };
    const onWinMove = (e) => {
      if (propsRef.current.follow === "page") record(e);
    };
    const onWinOut = (e) => {
      if (!e.relatedTarget && propsRef.current.follow === "page") {
        pointer.active = false;
        pointer.lastMove = performance.now();
        kick();
      }
    };
    const onDown = (e) => {
      record(e);
      pointer.down = true;
      bfmSound.glassTap();
      kick();
    };
    const onUp = (e) => {
      pointer.down = false;
      pointer.lastMove = performance.now();
      if (e.pointerType === "touch") pointer.active = false;
      kick();
    };
    const onScroll = () => {
      if (onScreen) rectDirty = true;
    };

    const passive = { passive: true };
    host.addEventListener("pointermove", onRootMove, passive);
    host.addEventListener("pointerleave", onRootLeave, passive);
    host.addEventListener("pointerdown", onDown, passive);
    window.addEventListener("pointermove", onWinMove, passive);
    window.addEventListener("pointerout", onWinOut, passive);
    window.addEventListener("pointerup", onUp, passive);
    window.addEventListener("pointercancel", onUp, passive);
    window.addEventListener("scroll", onScroll, { passive: true, capture: true });

    const ro =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver((entries) => {
            const r = entries[entries.length - 1].contentRect;
            cssW = Math.max(1, r.width);
            cssH = Math.max(1, r.height);
            rectDirty = true;
            forceDraw = true;
            kick();
          })
        : null;
    if (ro) ro.observe(host);

    const io =
      typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver(
            (en) => {
              onScreen = en.some((e) => e.isIntersecting);
              if (onScreen) {
                forceDraw = true;
                lastNow = 0;
                kick();
              } else if (raf) {
                cancelAnimationFrame(raf);
                raf = 0;
                lastNow = 0;
              }
            },
            { rootMargin: "160px" }
          )
        : null;
    if (io) io.observe(host);

    const onVisibility = () => {
      pageVisible = document.visibilityState !== "hidden";
      if (pageVisible && onScreen) {
        forceDraw = true;
        lastNow = 0;
        kick();
      } else if (!pageVisible && raf) {
        cancelAnimationFrame(raf);
        raf = 0;
        lastNow = 0;
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    reduceMotion = mq.matches;
    const onMQ = (e) => {
      reduceMotion = e.matches;
      forceDraw = true;
      kick();
    };
    mq.addEventListener("change", onMQ);

    const onLost = (e) => {
      e.preventDefault();
      if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    };
    const onRestored = () => {
      if (disposed) return;
      lastNow = 0;
      if (init()) kick();
      else setFailed(true);
    };
    canvas.addEventListener("webglcontextlost", onLost);
    canvas.addEventListener("webglcontextrestored", onRestored);

    kick();

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      host.removeEventListener("pointermove", onRootMove);
      host.removeEventListener("pointerleave", onRootLeave);
      host.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onWinMove);
      window.removeEventListener("pointerout", onWinOut);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      window.removeEventListener("scroll", onScroll, { capture: true });
      if (ro) ro.disconnect();
      if (io) io.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      mq.removeEventListener("change", onMQ);
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("webglcontextrestored", onRestored);
      if (gl) {
        if (buffer) gl.deleteBuffer(buffer);
        if (program) gl.deleteProgram(program);
        gl.getExtension("WEBGL_lose_context")?.loseContext();
      }
      canvas.remove();
    };
  }, []);

  const fallback = failed
    ? {
        width: SPRITE_FIT * scale + "%",
        aspectRatio: "1",
        maxHeight: SPRITE_FIT * scale + "%",
        margin: "auto",
        borderRadius: "50%",
        boxShadow: "inset 0 0 0 3px rgba(255,255,255,0.85), 0 0 12px rgba(255,255,255,0.25)",
        background:
          "radial-gradient(circle at 50% 50%, " +
          spriteColor +
          " 0 58%, transparent 59.5%), linear-gradient(35deg, #e8ecf6 0 38%, rgba(255,255,255,0.06) 52%)",
      }
    : { display: "none" };

  return (
    <div
      ref={hostRef}
      style={{
        position: "relative",
        width: "100%",
        height: "100%",
        overflow: "hidden",
        display: "flex",
        background: "transparent",
        ...style,
      }}
    >
      <div style={fallback} />
    </div>
  );
});

function useCurrentYear() {
  const [year, setYear] = useState(() => new Date().getFullYear());

  useEffect(() => {
    let cancelled = false;
    fetch(window.location.href, { method: "HEAD", cache: "no-store" })
      .then((res) => {
        const headerDate = res.headers.get("date");
        if (!headerDate || cancelled) return;
        const serverYear = new Date(headerDate).getFullYear();
        if (Number.isFinite(serverYear) && serverYear >= 2026) {
          setYear(serverYear);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  return year;
}

function openContactEmail(e) {
  e?.preventDefault();
  const addr = String.fromCharCode(
    99, 111, 110, 110, 101, 99, 116, 46,
    98, 108, 97, 110, 107, 102, 114, 97, 109, 101,
    109, 101, 100, 105, 97, 64,
    103, 109, 97, 105, 108, 46, 99, 111, 109
  );
  window.location.href = `mailto:${addr}`;
}

const ContactScrollReveal = React.memo(function ContactScrollReveal({ year = new Date().getFullYear() }) {
  const outerRef = useRef(null);
  const charRefs = useRef([]);
  const solidRefs = useRef([]);
  const hollowRefs = useRef([]);
  const linkRef = useRef(null);
  const arrowRef = useRef(null);
  const underlineRef = useRef(null);
  const spriteRef = useRef(null);
  const footerRef = useRef(null);
  const turn = useRef(0);
  const reduced = useRef(false);
  const [bursts, setBursts] = useState([]);
  const [sentPhase, setSentPhase] = useState("idle");
  const launchTimersRef = useRef([]);
  const hoverRef = useRef({
    active: false,
    pointerX: 0,
    linkLeft: 0,
    linkWidth: 1,
    centers: [],
    values: [],
    scrub: 0.5,
    scrubOn: 0,
    raf: 0,
    burst: { active: false, originX: 0, start: 0 },
  });

  const linesData = useMemo(() => {
    const lines = [
      { text: "LET'S", delay: 0 },
      { text: "FRAME CREATE.", delay: 0.16, link: true, href: "#contact-email" },
    ];
    let gi = 0;
    return lines.map((line) => {
      const chars = line.text.split("");
      const center = Math.floor(chars.length / 2);
      return {
        link: !!line.link,
        href: line.href,
        delay: line.delay,
        chars: chars.map((c, i) => ({ c, d: i - center, space: c === " ", gi: gi++ })),
      };
    });
  }, []);

  useEffect(() => {
    const outer = outerRef.current;
    if (!outer) return;
    reduced.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = 0;
    let inView = false;
    let targetProgress = 0;
    const clamp = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
    const smooth = (a, b, x) => {
      const t = clamp((x - a) / (b - a));
      return t * t * (3 - 2 * t);
    };

    const draw = () => {
      frame = 0;
      const gap = targetProgress - turn.current;
      if (reduced.current || Math.abs(gap) < 0.0008) turn.current = targetProgress;
      else turn.current += gap * 0.12;

      const t = turn.current;

      linesData.forEach((line) => {
        line.chars.forEach((ch) => {
          const el = charRefs.current[ch.gi];
          if (!el) return;
          const lag = line.delay + Math.abs(ch.d) * 0.02;
          const cp = smooth(0, 0.42, t - lag);
          const spread = reduced.current ? 0 : 56;
          const x = ch.d * spread * (1 - cp);
          const y = Math.abs(ch.d) * 14 * (1 - cp);
          const z = reduced.current ? 0 : (1 - cp) * -320;
          const rx = ch.d * 14 * (1 - cp);
          const ry = -ch.d * 6 * (1 - cp);
          const sc = 0.6 + 0.4 * cp;
          el.style.transform = cp >= 0.999 ? "none" : `translate3d(${x}px, ${y}px, ${z}px) rotateX(${rx}deg) rotateY(${ry}deg) scale(${sc})`;
          el.style.opacity = String(cp);
        });
      });

      if (underlineRef.current) {
        const up = smooth(0.46, 0.74, t);
        const rise = (1 - up) * 120;
        const z = reduced.current ? 0 : (1 - up) * -260;
        const rx = reduced.current ? 0 : (1 - up) * 38;
        underlineRef.current.style.transform = `translate3d(0, ${rise}px, ${z}px) rotateX(${rx}deg)`;
        underlineRef.current.style.opacity = String(up);
      }

      if (arrowRef.current) {
        const ap = smooth(0.6, 0.8, t);
        arrowRef.current.style.opacity = String(ap);
        arrowRef.current.style.transform = `translate3d(${(1 - ap) * 24}px, ${(1 - ap) * 10}px, 0)`;
      }

      if (spriteRef.current) {
        const sp = smooth(0.18, 0.68, t);
        spriteRef.current.style.opacity = String(sp);
        spriteRef.current.style.transform = `translate3d(0, ${(1 - sp) * 24}px, 0) scale(${0.86 + 0.14 * sp})`;
      }

      if (footerRef.current) {
        const bp = smooth(0.78, 0.98, t);
        footerRef.current.style.opacity = String(bp);
        footerRef.current.style.transform = `translate3d(0, ${(1 - bp) * 30}px, 0)`;
      }

      if (inView && Math.abs(targetProgress - turn.current) >= 0.0008) {
        frame = requestAnimationFrame(draw);
      }
    };

    const sync = () => {
      if (!inView) return;
      const rect = outer.getBoundingClientRect();
      const distance = rect.height - window.innerHeight;
      targetProgress = clamp(distance > 0 ? -rect.top / distance : 1);
      if (!frame) frame = requestAnimationFrame(draw);
    };

    const io = new IntersectionObserver(
      ([entry]) => {
        inView = entry.isIntersecting;
        if (inView) sync();
      },
      { rootMargin: "240px 0px" }
    );
    io.observe(outer);

    window.addEventListener("scroll", sync, { passive: true });
    sync();

    const onSingularityDone = () => setSentPhase("idle");
    window.addEventListener("bfm:singularity-done", onSingularityDone);

    return () => {
      if (frame) cancelAnimationFrame(frame);
      if (hoverRef.current.raf) cancelAnimationFrame(hoverRef.current.raf);
      launchTimersRef.current.forEach(clearTimeout);
      window.removeEventListener("bfm:singularity-done", onSingularityDone);
      io.disconnect();
      window.removeEventListener("scroll", sync);
    };
  }, [linesData]);

  const measureHover = useCallback(() => {
    const linkEl = linkRef.current;
    if (!linkEl) return;
    const lr = linkEl.getBoundingClientRect();
    const h = hoverRef.current;
    h.linkLeft = lr.left;
    h.linkWidth = Math.max(1, lr.width);
    const linkLine = linesData[1]?.chars || [];
    h.centers = linkLine
      .filter((ch) => !ch.space && charRefs.current[ch.gi])
      .map((ch) => {
        const r = charRefs.current[ch.gi].getBoundingClientRect();
        return { gi: ch.gi, cx: r.left - lr.left + r.width / 2 };
      });
  }, [linesData]);

  const tickHover = useCallback((now = performance.now()) => {
    const h = hoverRef.current;
    h.raf = 0;
    const radius = Math.max(85, h.linkWidth * 0.17);
    let moving = false;

    const burstElapsed = h.burst.active ? now - h.burst.start : 0;
    if (h.burst.active && burstElapsed >= 560) {
      h.burst.active = false;
    }
    const waveDist = burstElapsed * 1.45;
    const waveFade = h.burst.active ? Math.max(0, 1 - burstElapsed / 560) : 0;

    for (let i = 0; i < h.centers.length; i++) {
      const { gi, cx } = h.centers[i];
      const dx = h.pointerX - cx;
      const target = h.active ? Math.exp(-(dx * dx) / (radius * radius)) : 0;
      const cur = h.values[gi] || 0;
      const next = cur + (target - cur) * (h.active ? 0.22 : 0.11);
      h.values[gi] = next;

      const bd = Math.abs(cx - h.burst.originX);
      const wave = h.burst.active ? Math.exp(-Math.pow((bd - waveDist) / 76, 2)) * waveFade : 0;
      if (Math.abs(target - next) > 0.002 || next > 0.002 || h.burst.active) moving = true;

      const p = Math.min(1, Math.max(next < 0.002 ? 0 : next > 0.998 ? 1 : next, wave));
      const sEl = solidRefs.current[gi];
      const hEl = hollowRefs.current[gi];
      const slot = sEl?.parentElement;
      if (slot) {
        slot.style.transform =
          p === 0 && wave === 0
            ? "none"
            : `translate3d(0, ${(-p * 5 - wave * 8).toFixed(1)}px, 0) scale(${(1 + wave * 0.06).toFixed(3)})`;
      }
      if (sEl) sEl.style.transform = p === 0 ? "none" : `translate3d(0, ${(-p * 108).toFixed(2)}%, 0)`;
      if (hEl) {
        hEl.style.transform = `translate3d(0, ${((1 - p) * 108).toFixed(2)}%, 0)`;
        hEl.style.webkitTextStrokeColor = wave > 0.35 ? "#C2F84F" : "var(--foreground)";
      }
    }

    const targetScrub = h.burst.active ? Math.max(0, Math.min(1, h.burst.originX / h.linkWidth)) : Math.max(0, Math.min(1, h.pointerX / h.linkWidth));
    const targetOn = h.active || h.burst.active ? 1 : 0;
    h.scrub += (targetScrub - h.scrub) * 0.24;
    h.scrubOn += (targetOn - h.scrubOn) * (targetOn ? 0.24 : 0.12);
    if (Math.abs(targetOn - h.scrubOn) > 0.002) moving = true;

    if (underlineRef.current) {
      underlineRef.current.style.setProperty("--scrub-x", `${(h.scrub * 100).toFixed(2)}%`);
      underlineRef.current.style.setProperty("--scrub-on", h.scrubOn.toFixed(3));
    }

    if (h.active || h.burst.active || moving) {
      h.raf = requestAnimationFrame(tickHover);
    }
  }, []);

  const startHover = useCallback(() => {
    if (!hoverRef.current.raf) {
      hoverRef.current.raf = requestAnimationFrame(tickHover);
    }
  }, [tickHover]);

  const handleLinkClick = useCallback((e) => {
    e.preventDefault();
    if (sentPhase !== "idle") return;

    if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
      navigator.vibrate([14, 24, 42]);
    }

    const linkEl = linkRef.current;
    if (linkEl) {
      measureHover();
      const lr = linkEl.getBoundingClientRect();
      const localX = e.clientX ? e.clientX - lr.left : lr.width / 2;
      const localY = e.clientY ? e.clientY - lr.top : lr.height / 2;

      hoverRef.current.active = false;
      hoverRef.current.burst.active = false;
      for (const { gi } of hoverRef.current.centers) {
        hoverRef.current.values[gi] = 0;
        const sEl = solidRefs.current[gi];
        const hEl = hollowRefs.current[gi];
        if (sEl?.parentElement) sEl.parentElement.style.transform = "";
        if (sEl) sEl.style.transform = "";
        if (hEl) {
          hEl.style.transform = "";
          hEl.style.webkitTextStrokeColor = "";
        }
      }

      const id = `${Date.now()}-${Math.round(localX)}`;
      setBursts((prev) => [...prev.slice(-2), { id, x: localX, y: localY }]);
      setSentPhase("launch");

      window.dispatchEvent(
        new CustomEvent("bfm:singularity", {
          detail: {
            x: e.clientX || lr.left + lr.width / 2,
            y: e.clientY || lr.top + lr.height / 2,
          },
        })
      );

      launchTimersRef.current.forEach(clearTimeout);
      launchTimersRef.current = [
        setTimeout(() => setSentPhase("idle"), 12000),
        setTimeout(() => setBursts((prev) => prev.filter((b) => b.id !== id)), 650),
      ];    } else {
      openContactEmail();
    }
  }, [sentPhase, measureHover]);

  return (
    <div ref={outerRef} className="contact-scroll-outer" id="contact">
      <div className="contact-scroll-stage">
        <div className="contact-scroll-main">
          <h2 className="contact-scroll-title">
            {linesData.map((line, li) => {
              const inner = line.chars.map((ch, ci) => (
                <span
                  key={ch.gi}
                  ref={(el) => {
                    charRefs.current[ch.gi] = el;
                  }}
                  className={ch.space ? "cs-char cs-space" : "cs-char"}
                  style={{ opacity: 0 }}
                >
                  {line.link && !ch.space ? (
                    <span className="cs-frame-slot" style={{ "--ci": ci }}>
                      <span
                        className="cs-frame-solid"
                        ref={(el) => {
                          solidRefs.current[ch.gi] = el;
                        }}
                      >
                        {ch.c}
                      </span>
                      <span
                        className="cs-frame-hollow"
                        aria-hidden="true"
                        ref={(el) => {
                          hollowRefs.current[ch.gi] = el;
                        }}
                      >
                        {ch.c}
                      </span>
                    </span>
                  ) : ch.space ? (
                    "\u00A0"
                  ) : (
                    ch.c
                  )}
                </span>
              ));
              return (
                <React.Fragment key={li}>
                  {li > 0 && <br />}
                  {line.link ? (
                    <a
                      ref={linkRef}
                      href={line.href}
                      data-sound="cta"
                      className={`contact-scroll-link ${sentPhase === "launch" ? "is-launching" : sentPhase === "return" ? "is-returning" : ""}`}
                      onClick={handleLinkClick}
                      onPointerEnter={(e) => {
                        if (e.pointerType === "touch" || sentPhase !== "idle") return;
                        measureHover();
                        hoverRef.current.active = true;
                        hoverRef.current.pointerX = e.clientX - hoverRef.current.linkLeft;
                        startHover();
                      }}
                      onPointerMove={(e) => {
                        if (e.pointerType === "touch" || sentPhase !== "idle") return;
                        if (!hoverRef.current.centers.length) measureHover();
                        const lr = linkRef.current?.getBoundingClientRect();
                        if (lr) hoverRef.current.linkLeft = lr.left;
                        hoverRef.current.active = true;
                        hoverRef.current.pointerX = e.clientX - hoverRef.current.linkLeft;
                        startHover();
                      }}
                      onPointerLeave={() => {
                        hoverRef.current.active = false;
                        startHover();
                      }}
                    >
                      {bursts.map((b) => (
                        <span key={b.id} className="cs-burst" style={{ left: b.x, top: b.y }} aria-hidden="true">
                          <span className="cs-burst-flash" />
                          <span className="cs-burst-ring" />
                          {[45, 135, 225, 315].map((ang) => (
                            <span key={ang} className="cs-burst-tick" style={{ "--ang": `${ang}deg` }} />
                          ))}
                        </span>
                      ))}
                      <span className="cs-line">{inner}</span>
                      <span ref={underlineRef} className="cs-underline" aria-hidden="true" style={{ opacity: 0 }}>
                        <span className="cs-underline-bar" />
                      </span>
                      <span ref={arrowRef} className="cs-arrow" style={{ opacity: 0 }}>
                        <span className="cs-arrow-vfx">
                          <Arrow size={40} />
                        </span>
                      </span>
                    </a>
                  ) : (
                    inner
                  )}
                </React.Fragment>
              );
            })}
          </h2>

          <div ref={spriteRef} className="contact-sprite-slot" style={{ opacity: 0 }} aria-hidden="true">
            <MarbleSprite
              background="#f1f0eb"
              spriteColor="#262624"
              scale={92}
              frost={5}
              follow="page"
              reach={10}
              lean={10}
              blink={10}
              float={10}
            />
          </div>
        </div>

        <div ref={footerRef} className="contact-bottom mono" style={{ opacity: 0 }}>
          <span>Blank Frame Media © {year}, Made with ❤️</span>
          <span></span>
          <SocialLinks className="contact-socials" />
        </div>
      </div>
    </div>
  );
});

/* =========================================================
   BLACK-HOLE SINGULARITY OVERLAY (EMAIL LAUNCH SEQUENCE)
   ========================================================= */
function makeDustSprite(coreRgb, haloRgb) {
  const c = document.createElement("canvas");
  c.width = c.height = 16;
  const g = c.getContext("2d");
  const grad = g.createRadialGradient(8, 8, 0, 8, 8, 8);
  grad.addColorStop(0, `rgba(${coreRgb}, 1)`);
  grad.addColorStop(0.32, `rgba(${coreRgb}, 0.72)`);
  grad.addColorStop(0.68, `rgba(${haloRgb}, 0.18)`);
  grad.addColorStop(1, `rgba(${haloRgb}, 0)`);
  g.fillStyle = grad;
  g.fillRect(0, 0, 16, 16);
  return c;
}

function SingularityOverlay() {
  const [active, setActive] = useState(false);
  const canvasRef = useRef(null);
  const runningRef = useRef(false);
  const originRef = useRef({ x: 0, y: 0 });

  useEffect(() => {
    const onTrigger = (e) => {
      if (runningRef.current) return;
      runningRef.current = true;
      originRef.current = {
        x: e?.detail?.x ?? window.innerWidth / 2,
        y: e?.detail?.y ?? window.innerHeight / 2,
      };
      setActive(true);
    };
    window.addEventListener("bfm:singularity", onTrigger);
    return () => window.removeEventListener("bfm:singularity", onTrigger);
  }, []);

  useEffect(() => {
    if (!active) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 1.35);
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    canvas.width = Math.round(vw * dpr);
    canvas.height = Math.round(vh * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const cx = vw / 2;
    const cy = vh / 2;
    const clickX = originRef.current.x || cx;
    const clickY = originRef.current.y || cy;
    const spinDir = clickX >= cx ? 1 : -1;
    const maxR = Math.hypot(cx, cy);
    const orbMax = Math.min(97, Math.min(vw, vh) * 0.2);

    // Unique per-run turbulence field seeded on every trigger
    const seedA = Math.random() * Math.PI * 2;
    const seedB = Math.random() * Math.PI * 2;
    const freq1 = 0.0055 + Math.random() * 0.005;
    const freq2 = 0.009 + Math.random() * 0.007;

    const sprites = [
      makeDustSprite("255, 255, 255", "200, 230, 255"), // 0: hot white-blue plasma
      makeDustSprite("255, 232, 168", "255, 168, 64"),  // 1: blazing gold accretion
      makeDustSprite("255, 145, 58", "220, 62, 18"),    // 2: superheated orange
      makeDustSprite("215, 38, 18", "110, 8, 4"),       // 3: gravitational redshift crimson
    ];

    const selectors = [
      ".site-header",
      ".sound-toggle-fab",
      ".contact-scroll-title",
      ".contact-sprite-slot",
      ".contact-bottom",
    ];
    const domTargets = selectors
      .map((sel) => document.querySelector(sel))
      .filter(Boolean);

    const rects = domTargets.map((el) => el.getBoundingClientRect());
    const count = vw < 760 ? 1100 : 2000;
    const particles = [];

    for (let i = 0; i < count; i++) {
      let px, py, tint = 0;
      if (i < count * 0.82 && rects.length) {
        const r = rects[i % rects.length];
        if (r && r.width > 2 && r.height > 2) {
          px = r.left + Math.random() * r.width;
          py = r.top + Math.random() * r.height;
        } else {
          px = Math.random() * vw;
          py = Math.random() * vh;
        }
        const roll = Math.random();
        tint = roll < 0.58 ? 0 : roll < 0.88 ? 1 : 2;
      } else {
        const a = Math.random() * Math.PI * 2;
        const rr = (0.18 + Math.random() * 0.82) * maxR;
        px = cx + Math.cos(a) * rr;
        py = cy + Math.sin(a) * rr;
        tint = Math.random() < 0.5 ? 1 : 2;
      }

      // Shockwave & wake order ripple outward from exact click point
      const cdx = px - clickX;
      const cdy = py - clickY;
      const clickDist = Math.max(12, Math.hypot(cdx, cdy));
      const clickWake = Math.min(1.2, (clickDist / maxR) * 1.15);
      const shock = Math.exp(-clickDist / 260) * 150;

      const dx = cx - px;
      const dy = cy - py;
      const dist = Math.max(1, Math.hypot(dx, dy));
      const tx = (-dy / dist) * spinDir;
      const ty = (dx / dist) * spinDir;
      const v0 = 24 + Math.random() * 48;

      const size = 1.4 + Math.random() * 2.5;
      particles.push({
        id: i,
        x: px,
        y: py,
        vx: tx * v0 + (cdx / clickDist) * shock + (Math.random() - 0.5) * 32,
        vy: ty * v0 + (cdy / clickDist) * shock + (Math.random() - 0.5) * 32,
        mass: 0.65 + Math.random() * 0.85,
        size,
        radius: 3.2 + size * 1.35,
        restitution: 0.72 + Math.random() * 0.24,
        delay: clickWake * 0.75 + Math.random() * 0.65,
        tint,
        alpha: 0,
        alive: true,
      });
    }

    // Real tidal spaghettification on the UI components themselves
    domTargets.forEach((el, idx) => {
      const r = rects[idx];
      const ex = r.left + r.width / 2;
      const ey = r.top + r.height / 2;
      const dx = cx - ex;
      const dy = cy - ey;
      const horiz = Math.abs(dx) > Math.abs(dy);

      gsap
        .timeline()
        .to(el, {
          x: dx * 0.42 + (dy > 0 ? -18 : 18),
          y: dy * 0.42 + (dx > 0 ? 18 : -18),
          scaleX: horiz ? 2.25 : 0.25,
          scaleY: horiz ? 0.25 : 2.25,
          skewX: horiz ? (dy > 0 ? 12 : -12) : 0,
          skewY: horiz ? 0 : (dx > 0 ? -12 : 12),
          filter: "blur(6px)",
          opacity: 0.78,
          duration: 1.85,
          ease: "power2.in",
        })
        .to(el, {
          x: dx * 0.98,
          y: dy * 0.98,
          scaleX: 0.015,
          scaleY: 0.015,
          rotation: (idx % 2 === 0 ? 1 : -1) * 42,
          filter: "blur(24px)",
          opacity: 0,
          duration: 1.55,
          ease: "power3.in",
        });
    });

    const state = {
      voidAlpha: 0,
      orbR: 0,
      lensAlpha: 0,
      coreGlow: 0,
      coreFill: 0,
      whiteout: 0,
      elapsed: 0,
      absorbed: 0,
    };

    let leaveTimer = 0;
    let fallbackTimer = 0;
    let fallbackTween = null;
    let resetArmed = false;

    const finishSilently = () => {
      clearTimeout(leaveTimer);
      clearTimeout(fallbackTimer);
      window.removeEventListener("blur", onLeave);
      document.removeEventListener("visibilitychange", onVis);
      gsap.set(domTargets, {
        clearProps: "x,y,scaleX,scaleY,skewX,skewY,rotation,filter,opacity",
      });
      runningRef.current = false;
      window.dispatchEvent(new CustomEvent("bfm:singularity-done"));
      setActive(false);
    };

    const onLeave = () => {
      if (!resetArmed) return;
      clearTimeout(fallbackTimer);
      clearTimeout(leaveTimer);
      // Wait 250ms so the email app / new window is already in front, then reset invisibly
      leaveTimer = setTimeout(finishSilently, 250);
    };

    const onVis = () => {
      if (document.hidden) onLeave();
    };

    const armReset = () => {
      resetArmed = true;
      window.addEventListener("blur", onLeave);
      document.addEventListener("visibilitychange", onVis);
      // Safety net if the visitor has no mail app configured (stays white ~4.5s, then fades cleanly)
      fallbackTimer = setTimeout(() => {
        window.removeEventListener("blur", onLeave);
        document.removeEventListener("visibilitychange", onVis);
        fallbackTween = gsap.to(state, {
          whiteout: 0,
          voidAlpha: 0,
          orbR: 0,
          lensAlpha: 0,
          coreGlow: 0,
          duration: 0.85,
          ease: "power2.out",
          onComplete: finishSilently,
        });
      }, 4500);
    };

    const tl = gsap.timeline();

    tl.to(state, { voidAlpha: 0.97, duration: 1.9, ease: "power2.inOut" }, 0)
      .to(state, { orbR: orbMax * 0.56, lensAlpha: 1, duration: 1.8, ease: "power2.out" }, 0.15)
      .to(state, { orbR: orbMax, coreGlow: 1, coreFill: 1, duration: 2.0, ease: "power2.inOut" }, 2.75)
      .to(state, { whiteout: 1, duration: 0.85, ease: "power2.in" }, 4.78)
      .call(() => {
        openContactEmail();
        armReset();
      }, null, 5.62);

    // Spatial hash grid for fast particle-to-particle collision & braided stream cohesion
    const cellSize = 26;
    const grid = new Map();
    let raf = 0;
    let lastNow = performance.now();

    const draw = (now) => {
      raf = requestAnimationFrame(draw);
      const dt = Math.min(0.032, Math.max(0.001, (now - lastNow) / 1000));
      lastNow = now;
      state.elapsed += dt;
      const t = state.elapsed;

      ctx.clearRect(0, 0, vw, vh);

      // 1. Deep gravitational void
      if (state.voidAlpha > 0.002) {
        ctx.fillStyle = `rgba(5, 5, 7, ${state.voidAlpha.toFixed(3)})`;
        ctx.fillRect(0, 0, vw, vh);
      }

      // 2. Relativistic halo + soft Frame 1 outer bloom
      if (state.orbR > 2 && state.whiteout < 0.99) {
        const energyBoost = Math.min(0.3, state.absorbed * 0.00025);
        const lensStrength = Math.max(state.lensAlpha * 0.42 + energyBoost, state.coreGlow);
        const haloR = state.orbR * (2.5 + state.coreGlow * 0.95);
        const halo = ctx.createRadialGradient(cx, cy, state.orbR * 0.65, cx, cy, haloR);
        halo.addColorStop(0, `rgba(255, 255, 255, ${(0.88 * lensStrength).toFixed(3)})`);
        halo.addColorStop(0.24, `rgba(225, 232, 240, ${(0.36 * lensStrength).toFixed(3)})`);
        halo.addColorStop(0.62, `rgba(165, 175, 190, ${(0.09 * lensStrength).toFixed(3)})`);
        halo.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(cx, cy, haloR, 0, Math.PI * 2);
        ctx.fill();
      }

      // 3. Build spatial hash of active particles for neighbor collision & stream cohesion
      grid.clear();
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        if (!p.alive || t < p.delay) continue;
        const key = ((Math.floor(p.x / cellSize) + 200) << 12) | (Math.floor(p.y / cellSize) + 200);
        let bucket = grid.get(key);
        if (!bucket) {
          bucket = [];
          grid.set(key, bucket);
        }
        if (bucket.length < 10) bucket.push(p);
      }

      // 4. Integrate spherical dust grains in fluid curved streams & draw with soft additive glow
      if (state.whiteout < 0.97) {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";

        for (let i = 0; i < particles.length; i++) {
          const p = particles[i];
          if (!p.alive) continue;

          const activeT = t - p.delay;
          if (activeT < 0) continue;

          const wake = Math.min(1, activeT / 0.55);
          const dx = cx - p.x;
          const dy = cy - p.y;
          const dist = Math.max(1, Math.hypot(dx, dy));
          const nx = dx / dist;
          const ny = dy / dist;

          // Absorbed when crossing the Schwarzschild event horizon
          const horizonR = Math.max(10, state.orbR * 0.94);
          if (dist <= horizonR) {
            p.alive = false;
            state.absorbed++;
            continue;
          }

          // Keplerian tornado physics: angular whip scales with 1/sqrt(r)
          const rNorm = Math.min(1.5, dist / Math.max(1, maxR * 0.55));
          const prox = 1 - Math.min(1, rNorm);
          const kepler = 1 / Math.sqrt(Math.max(0.06, dist / Math.max(40, state.orbR * 2.2)));
          const gravAccel = (140 + prox * 820) * p.mass;
          const curveAccel = (160 + kepler * 720) * p.mass * spinDir;

          // Per-run multi-octave turbulence + micro-jitter so paths never repeat
          const w1 = Math.sin(p.x * freq1 + seedA + t * 1.9) + Math.cos(p.y * freq1 + seedB - t * 1.5);
          const w2 = Math.sin((p.x - p.y) * freq2 - t * 2.4 + seedB);
          const turbX = Math.cos(w1 + w2 * 0.65) * 85 + (Math.random() - 0.5) * 40;
          const turbY = Math.sin(w1 - w2 * 0.65) * 85 + (Math.random() - 0.5) * 40;

          p.vx += (nx * gravAccel - ny * curveAccel + turbX) * wake * dt;
          p.vy += (ny * gravAccel + nx * curveAccel + turbY) * wake * dt;

          // 3x3 neighborhood elastic collision (true momentum exchange + separation)
          const gx = Math.floor(p.x / cellSize) + 200;
          const gy = Math.floor(p.y / cellSize) + 200;
          for (let ox = -1; ox <= 1; ox++) {
            for (let oy = -1; oy <= 1; oy++) {
              const bucket = grid.get(((gx + ox) << 12) | (gy + oy));
              if (!bucket) continue;
              for (let j = 0; j < bucket.length; j++) {
                const q = bucket[j];
                if (q.id <= p.id) continue;
                const rx = p.x - q.x;
                const ry = p.y - q.y;
                const minDist = p.radius + q.radius;
                const d2 = rx * rx + ry * ry;
                if (d2 > 0.04 && d2 < minDist * minDist) {
                  const d = Math.sqrt(d2);
                  const cnx = rx / d;
                  const cny = ry / d;

                  // Separate overlapping particles proportionally
                  const overlap = (minDist - d) * 0.5;
                  p.x += cnx * overlap;
                  p.y += cny * overlap;
                  q.x -= cnx * overlap;
                  q.y -= cny * overlap;

                  // Elastic impulse along collision normal
                  const rvx = p.vx - q.vx;
                  const rvy = p.vy - q.vy;
                  const vn = rvx * cnx + rvy * cny;
                  if (vn < 0) {
                    const e = Math.min(p.restitution, q.restitution);
                    const invMassSum = 1 / p.mass + 1 / q.mass;
                    const imp = (-(1 + e) * vn) / invMassSum;
                    p.vx += (imp / p.mass) * cnx;
                    p.vy += (imp / p.mass) * cny;
                    q.vx -= (imp / q.mass) * cnx;
                    q.vy -= (imp / q.mass) * cny;
                  }
                }
              }
            }
          }

          // Fluid damping & speed cap
          const damp = Math.pow(0.986, dt * 60);
          p.vx *= damp;
          p.vy *= damp;
          const spd = Math.hypot(p.vx, p.vy);
          if (spd > 1050) {
            p.vx = (p.vx / spd) * 1050;
            p.vy = (p.vy / spd) * 1050;
          }

          // Act 2: Time Dilation — particles visibly slow near the Event Horizon edge
          const edgeGap = Math.max(0, dist - horizonR);
          const dilation = state.orbR > 8 && edgeGap < state.orbR * 0.45
            ? 0.28 + 0.72 * (edgeGap / (state.orbR * 0.45))
            : 1;

          p.x += p.vx * dt * dilation;
          p.y += p.vy * dt * dilation;

          // Act 1: Accretion Disk Glow (hot white-blue/gold) -> Act 2: Gravitational Redshift (orange -> crimson fade)
          const accretionZone = Math.max(0, 1 - (dist - state.orbR * 1.15) / (maxR * 0.48));
          const redshiftZone = state.orbR > 6 ? Math.max(0, 1 - edgeGap / Math.max(18, state.orbR * 0.42)) : 0;

          // Doppler beaming: side spinning toward viewer glows hotter & brighter
          const doppler = Math.max(0.65, Math.min(1.45, 1 + ((-p.vx * spinDir) / 700) * 0.45));

          p.alpha = wake * (0.48 + 0.52 * accretionZone) * doppler * (1 - redshiftZone * 0.72);
          if (p.alpha <= 0.015) continue;

          let spriteIdx = p.tint;
          if (redshiftZone > 0.55) spriteIdx = 3; // deep infrared crimson fade
          else if (redshiftZone > 0.22) spriteIdx = 2; // superheated orange
          else if (accretionZone > 0.52) spriteIdx = doppler > 1.05 ? 0 : 1; // blazing white-blue / gold ring

          // Gravitational lensing: bend particle position & tangent around the Einstein radius
          let drawX = p.x;
          let drawY = p.y;
          let lensBoost = 0;
          if (state.orbR > 6 && dist < state.orbR * 2.1) {
            const lensPull = Math.pow(Math.max(0, 1 - dist / (state.orbR * 2.1)), 1.6);
            lensBoost = lensPull;
            const deflect = (state.orbR * 0.34) * lensPull;
            drawX += (-nx * deflect * 0.35) + (-ny * spinDir * deflect * 0.65);
            drawY += (-ny * deflect * 0.35) + (nx * spinDir * deflect * 0.65);
          }

          // Stretch fast-orbiting & lensed particles into curved glass-like light arcs
          const rDraw = p.size * (1.15 + accretionZone * 0.9 + lensBoost * 0.65);
          const stretch = Math.min(5.2, 1 + (spd / 240) * (0.45 + accretionZone + lensBoost * 1.2));
          ctx.globalAlpha = Math.min(1, p.alpha * (1 + lensBoost * 0.35));

          if (stretch > 1.2) {
            const velAng = Math.atan2(p.vy, p.vx);
            const tanAng = Math.atan2(dx * spinDir, -dy * spinDir);
            const ang = velAng + Math.atan2(Math.sin(tanAng - velAng), Math.cos(tanAng - velAng)) * (lensBoost * 0.55);
            ctx.save();
            ctx.translate(drawX, drawY);
            ctx.rotate(ang);
            ctx.drawImage(sprites[spriteIdx], -rDraw * stretch, -rDraw * 0.85, rDraw * 2 * stretch, rDraw * 1.7);
            ctx.restore();
          } else {
            ctx.drawImage(sprites[spriteIdx], drawX - rDraw, drawY - rDraw, rDraw * 2, rDraw * 2);
          }
        }

        ctx.restore();
      }

      // 5. Frame 1 White-Core Singularity + Liquid Glass Bevel & Chromatic Dispersion
      if (state.orbR > 1 && state.whiteout < 0.99) {
        const glassGlow = Math.min(1, 0.55 + state.coreGlow * 0.45 + state.absorbed * 0.0003);
        const lightAng = t * 1.15 * spinDir - 0.8;

        // A. Frame 1 Luminous White Core (soft radial sphere)
        const whiteCore = ctx.createRadialGradient(cx, cy, state.orbR * 0.12, cx, cy, state.orbR * 1.28);
        whiteCore.addColorStop(0, "rgba(248, 248, 250, 1)");
        whiteCore.addColorStop(0.54, "rgba(236, 238, 242, 0.96)");
        whiteCore.addColorStop(0.76, `rgba(255, 255, 255, ${(0.58 + state.coreGlow * 0.25).toFixed(3)})`);
        whiteCore.addColorStop(0.92, `rgba(205, 228, 255, ${(0.18 * glassGlow).toFixed(3)})`);
        whiteCore.addColorStop(1, "rgba(255, 255, 255, 0)");
        ctx.fillStyle = whiteCore;
        ctx.beginPath();
        ctx.arc(cx, cy, state.orbR * 1.28, 0, Math.PI * 2);
        ctx.fill();

        // B. Liquid Glass spherical bevel & chromatic dispersion (matches preloader optics)
        ctx.save();
        ctx.globalCompositeOperation = "lighter";

        // Inner glass bevel caustic (warm amber -> ice cyan dispersion)
        const bevel = ctx.createRadialGradient(cx, cy, state.orbR * 0.68, cx, cy, state.orbR * 1.14);
        bevel.addColorStop(0, "rgba(255, 255, 255, 0)");
        bevel.addColorStop(0.42, `rgba(175, 225, 255, ${(0.34 * glassGlow).toFixed(3)})`);
        bevel.addColorStop(0.68, `rgba(255, 210, 150, ${(0.28 * glassGlow).toFixed(3)})`);
        bevel.addColorStop(0.86, `rgba(195, 175, 255, ${(0.18 * glassGlow).toFixed(3)})`);
        bevel.addColorStop(1, "rgba(255, 255, 255, 0)");
        ctx.fillStyle = bevel;
        ctx.beginPath();
        ctx.arc(cx, cy, state.orbR * 1.14, 0, Math.PI * 2);
        ctx.fill();

        // Crisp curved Fresnel rim & rotating specular glass lip
        ctx.strokeStyle = `rgba(235, 246, 255, ${(0.65 * glassGlow).toFixed(3)})`;
        ctx.lineWidth = Math.max(1.4, state.orbR * 0.032);
        ctx.beginPath();
        ctx.arc(cx, cy, state.orbR * 0.96, lightAng - 1.15, lightAng + 1.15);
        ctx.stroke();

        ctx.strokeStyle = `rgba(255, 224, 175, ${(0.42 * glassGlow).toFixed(3)})`;
        ctx.lineWidth = Math.max(1.2, state.orbR * 0.025);
        ctx.beginPath();
        ctx.arc(cx, cy, state.orbR * 1.03, lightAng + Math.PI - 0.9, lightAng + Math.PI + 0.9);
        ctx.stroke();

        ctx.restore();
      }

      // 6. Radial whiteout burst erupting outward from the center orb
      if (state.whiteout > 0.002) {
        const w = state.whiteout;
        const blastR = Math.max(state.orbR, 8) + Math.pow(w, 1.35) * (maxR * 1.58);
        const solidStop = Math.min(0.94, 0.18 + w * 0.76);
        const burst = ctx.createRadialGradient(cx, cy, 0, cx, cy, blastR);
        burst.addColorStop(0, `rgba(255, 255, 255, ${Math.min(1, w * 2.2).toFixed(3)})`);
        burst.addColorStop(solidStop, `rgba(255, 255, 255, ${Math.min(1, w * 1.65).toFixed(3)})`);
        burst.addColorStop(1, "rgba(255, 255, 255, 0)");
        ctx.fillStyle = burst;
        ctx.fillRect(0, 0, vw, vh);
      }
    };

    raf = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(leaveTimer);
      clearTimeout(fallbackTimer);
      window.removeEventListener("blur", onLeave);
      document.removeEventListener("visibilitychange", onVis);
      tl.kill();
      if (fallbackTween) fallbackTween.kill();
      gsap.killTweensOf(domTargets);
      gsap.set(domTargets, {
        clearProps: "x,y,scaleX,scaleY,skewX,skewY,rotation,filter,opacity",
      });
    };
  }, [active]);

  if (!active) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      style={{
        position: "fixed",
        inset: 0,
        width: "100%",
        height: "100%",
        zIndex: 1000000,
        pointerEvents: "all",
      }}
    />
  );
}

/* =========================================================
   CASE STUDY MODAL
   ========================================================= */
function ProjectModal({ project, onClose, onInquire }) {
  const closeRef = useRef(null);

  useEffect(() => {
    if (!project) return;
    closeRef.current?.focus();
    const onKey = (e) => {
      if (e.key === "Escape") {
        bfmSound.modalClose();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [project, onClose]);

  if (!project) return null;

  const handleClose = () => {
    bfmSound.modalClose();
    onClose();
  };

  return (
    <div
      className="case-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="case-modal-title"
      onClick={handleClose}
    >
      <div className="case-dialog" onClick={(e) => e.stopPropagation()}>
        <div className="case-topbar">
          <span className="mono case-tag">
            {project.year} · {project.category}
          </span>
          <button
            ref={closeRef}
            type="button"
            data-sound="none"
            className="case-close-btn mono"
            onClick={handleClose}
            aria-label="Close case study"
          >            <span>Close</span>
            <CloseIcon size={15} />
          </button>
        </div>

        <div className="case-hero-media" style={{ background: "#000000" }}>
          <img
            src={project.image}
            alt={project.client}
            style={{
              objectFit: project.fit === "contain" ? "contain" : "cover",
              padding: project.fit === "contain" ? "5%" : 0,
              background: "#000000",
              filter: project.imgFilter || "none",
            }}
          />
          <div className="case-metric mono">{project.metric}</div>
        </div>
        <div className="case-body">
          <h2 id="case-modal-title" className="case-title">
            {project.client}
          </h2>
          <p className="case-lead">{project.description}</p>

          <div className="case-grid">
            <div>
              <h3 className="mono case-label">The Brief & Approach</h3>
              <p className="case-copy">{project.challenge}</p>
            </div>
            <div>
              <h3 className="mono case-label">Deliverables</h3>
              <ul className="case-deliverables">
                {project.deliverables.map((d) => (
                  <li key={d}>{d}</li>
                ))}
              </ul>
            </div>
          </div>

          <div className="case-actions">
            <a
              href="#contact"
              data-sound="cta"
              className="case-cta mono"
              onClick={(e) => {
                e.preventDefault();
                onClose();
                onInquire();
              }}
            >
              Commission a similar project <Arrow size={15} />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}

function Logo({ onClick }) {
  return (
    <a
      href="#top"
      className="logo"
      onClick={(e) => {
        e.preventDefault();
        window.scrollTo({ top: 0, behavior: "smooth" });
        onClick?.();
      }}
      aria-label="Blank Frame Media home"
    >
      <img src="/bfm-clean.png" alt="Blank Frame Media" draggable={false} />
    </a>
  );
}

function GlassFilter() {
  return (
    <svg className="glass-filter-defs" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">
      <filter id="liquid-glass-distortion" x="-15%" y="-15%" width="130%" height="130%" colorInterpolationFilters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency="0.012 0.018" numOctaves="2" seed="7" result="noise" />
        <feGaussianBlur in="noise" stdDeviation="1.1" result="softNoise" />
        <feDisplacementMap in="SourceGraphic" in2="softNoise" scale="5" xChannelSelector="R" yChannelSelector="G" />
      </filter>
    </svg>
  );
}

/* =========================================================
   PRELOADER — EXACT ORIGINAL TIMING & TUNING
   ========================================================= */
function Preloader({ onFadeStart, onComplete }) {
  const [hidden, setHidden] = useState(false);
  const [revealDone, setRevealDone] = useState(false);
  const [pageReady, setPageReady] = useState(() => document.readyState === "complete");
  const onFadeStartRef = useRef(onFadeStart);
  const onCompleteRef = useRef(onComplete);
  onFadeStartRef.current = onFadeStart;
  onCompleteRef.current = onComplete;

  useEffect(() => {
    if (pageReady) return;
    const done = () => setPageReady(true);
    window.addEventListener("load", done, { once: true });
    const cap = setTimeout(done, 10000);
    return () => {
      window.removeEventListener("load", done);
      clearTimeout(cap);
    };
  }, [pageReady]);

  useEffect(() => {
    if (!revealDone || !pageReady) return;
    const FADE_OUT = 1300;
    setHidden(true);
    onFadeStartRef.current?.();
    const t = setTimeout(() => onCompleteRef.current?.(), FADE_OUT);
    return () => clearTimeout(t);
  }, [revealDone, pageReady]);

  return (
    <div
      className={`preloader ${hidden ? "is-hidden" : ""}`}
      aria-hidden="true"
      style={{
        opacity: hidden ? 0 : 1,
        transition: "opacity 1.3s cubic-bezier(0.16, 1, 0.3, 1)",
      }}
    >
      <GlassIconReveal
        logo="/bfm-clean.png"
        label="Blank Frame Media"
        look="dark"
        background="#0b0b0b"
        logoColor="#ffffff"
        iconPlate={false}
        keepPlate={false}
        tileSize={360}
        logoScale={0.74}
        finalScale={1.0}
        loop={false}
        hold={0.8}
        speed={1.0}
        onComplete={() => setRevealDone(true)}
        style={{ width: "100%", height: "100%" }}
        tuning={{
          startZoom: 2.3,
          glide: 2.0,
          present: 2.6,
        }}
      />
    </div>
  );
}

/* =========================================================
   MAIN APPLICATION
   ========================================================= */
function App() {
  const currentYear = useCurrentYear();
  const [menuOpen, setMenuOpen] = useState(false);
  const [preloading, setPreloading] = useState(true);
  const [heroReady, setHeroReady] = useState(false);
  const [selectedProject, setSelectedProject] = useState(null);
  const [openService, setOpenService] = useState(null);
  const [compareOn, setCompareOn] = useState(false);
  const [activeSection, setActiveSection] = useState(null);
  const [lastLiveSection, setLastLiveSection] = useState("work");
  const [activeWorkIndex, setActiveWorkIndex] = useState(0);
  const [islandHovered, setIslandHovered] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(() => bfmSound.isEnabled());
  const [soundPromptOpen, setSoundPromptOpen] = useState(false);
  const [overDarkSurface, setOverDarkSurface] = useState(false);

  useEffect(() => {
    if (!preloading && !bfmSound.hasPreference()) {
      setSoundPromptOpen(true);
    }
  }, [preloading]);

  const handleEnableSound = useCallback(() => {
    setSoundEnabled(bfmSound.setEnabled(true, true));
    setSoundPromptOpen(false);
  }, []);

  const handleDismissSound = useCallback(() => {
    setSoundEnabled(bfmSound.setEnabled(false, true));
    setSoundPromptOpen(false);
  }, []);

  const handleToggleSound = useCallback(() => {
    setSoundEnabled(bfmSound.toggle());
  }, []);

  const headerRef = useRef(null);
  const islandRef = useRef(null);
  const activeSectionRef = useRef(null);
  const kickJiggleRef = useRef(null);

  useEffect(() => {
    if (window.scrollY > 90) kickJiggleRef.current?.(0.9);
  }, [activeWorkIndex, openService, islandHovered]);
  const overlayRef = useRef(null);
  const closeBtnRef = useRef(null);
  const menuTriggerRef = useRef(null);
  const mobileTriggerRef = useRef(null);

  const closeMenu = useCallback(() => {
    setMenuOpen(false);
    requestAnimationFrame(() => {
      const isMobile = window.innerWidth <= 760;
      (isMobile ? mobileTriggerRef.current : menuTriggerRef.current)?.focus();
    });
  }, []);

  // Scroll straight to revealed state of #contact when clicking Contact links
  const scrollToContact = useCallback((e) => {
    e?.preventDefault();
    const el = document.getElementById("contact");
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const targetY = window.scrollY + rect.top + Math.max(0, rect.height - window.innerHeight);
    window.scrollTo({ top: targetY, behavior: "smooth" });
  }, []);

  useEffect(() => {
    const header = headerRef.current;
    const island = islandRef.current;
    if (!header || !island) return;

    let rafId = 0,
      lastTime = 0,
      current = 0,
      velocity = 0,
      target = 0,
      liveMix = 0,
      liveVel = 0,
      liveMixTarget = 0,
      jiggle = 0,
      jiggleVel = 0;
    const STIFFNESS = 170,
      DAMPING = 23,
      MASS = 1,
      REST_THRESHOLD = 0.0008;
    const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
    const getTarget = () => clamp(window.scrollY / 120, 0, 1);

const updateSurfaceContrast = () => {
      const workEl = document.getElementById("work");
      const studioEl = document.getElementById("studio");
      const contactEl = document.getElementById("contact");
      const vh = window.innerHeight || 900;
      const workR = workEl?.getBoundingClientRect();
      const studioR = studioEl?.getBoundingClientRect();
      const contactR = contactEl?.getBoundingClientRect();

      const overDark = !!(workR && workR.top <= 64 && workR.bottom >= 64);
      island.dataset.surface = overDark ? "dark" : "light";
      const fabOverDark = !!(workR && workR.top <= vh - 40 && workR.bottom >= vh - 40);
      setOverDarkSurface((prev) => (prev === fabOverDark ? prev : fabOverDark));

      let nextSection = null;
      if (window.scrollY > 90) {
        if (workR && workR.top <= 140 && workR.bottom >= 180) {
          nextSection = "work";
        } else if (studioR && studioR.top <= 160 && studioR.bottom >= 180) {
          nextSection = "studio";
        } else if (contactR && contactR.top <= vh * 0.55 && contactR.bottom >= 160) {
          nextSection = "contact";
        }
      }

      if (activeSectionRef.current !== nextSection) {
        activeSectionRef.current = nextSection;
        liveMixTarget = nextSection ? 1 : 0;
        jiggleVel += nextSection ? 1.55 : -1.25;
        if (nextSection) {
          setLastLiveSection(nextSection);
          bfmSound.islandMorph();
        }
        setActiveSection(nextSection);
        if (!rafId) {
          lastTime = 0;
          rafId = requestAnimationFrame(tick);
        }
      }
    };

    const render = (progress) => {
      const p = clamp(progress, 0, 1);
      const vw = window.innerWidth;
      const mobile = vw <= 760;
      const pagePadding = clamp(vw * 0.03, 16, 44);
      const availableWidth = Math.min(vw - pagePadding * 2, 1600);
      const basePill = 532 + 68 * liveMix;
      const pillWidth = Math.min(mobile ? 336 : basePill, availableWidth);
      const width = availableWidth + (pillWidth - availableWidth) * p;

      const normalizedVelocity = clamp(velocity / 3.8, -1, 1);
      const stretch = Math.abs(normalizedVelocity) * 0.014;
      const squash = stretch * 0.5;
      const jiggleScaleX = 1 + jiggle * 0.048 * p;
      const jiggleScaleY = 1 - jiggle * 0.034 * p;

      const compactPadX = Math.min(22, availableWidth * 0.055);
      const logoStart = vw < 380 ? 92 : mobile ? 108 : 154;
      const logoDelta = vw < 380 ? 24 : mobile ? 32 : 74;

      const styles = {
        "--header-pad-y": `${clamp(vw * 0.014, 12, 20) - 7 * p}px`,
        "--island-width": `${width}px`,
        "--island-gap": `${80 - 52 * p}px`,
        "--island-pad-x": `${compactPadX * p}px`,
        "--island-pad-y": `${11 * p}px`,
        "--island-bg-alpha": `${0.68 * p}`,
        "--island-shadow-alpha": `${0.13 * p}`,
        "--glass-highlight": `${p}`,
        "--glass-reflection": `${p}`,
        "--glass-edge": `${0.1 + 0.3 * p}`,
        "--logo-width": `${logoStart - logoDelta * p}px`,
        "--nav-gap": `${48 - 32 * p}px`,
      };

      Object.entries(styles).forEach(([name, value]) => {
        header.style.setProperty(name, value);
      });
      island.style.setProperty(
        "--spring-transform",
        `translate3d(${normalizedVelocity * 2.4}px, ${Math.abs(jiggle) * 1.6 * p}px, 0) scale(${(1 + stretch) * jiggleScaleX}, ${(1 - squash) * jiggleScaleY})`
      );
      island.dataset.compact = p > 0.04 ? "true" : "false";
    };

    const tick = (time) => {
      rafId = 0;
      const dt = lastTime ? Math.min((time - lastTime) / 1000, 0.032) : 1 / 60;
      lastTime = time;

      const force = (target - current) * STIFFNESS;
      const dampingForce = velocity * DAMPING;
      velocity += ((force - dampingForce) / MASS) * dt;
      current += velocity * dt;

      // Underdamped spring for Dynamic Island width morph
      const liveForce = (liveMixTarget - liveMix) * 260;
      const liveDamp = liveVel * 14.5;
      liveVel += (liveForce - liveDamp) * dt;
      liveMix += liveVel * dt;

      // Elastic squash-and-stretch jiggle impulse
      const jiggleForce = -jiggle * 340;
      const jiggleDamp = jiggleVel * 12.5;
      jiggleVel += (jiggleForce - jiggleDamp) * dt;
      jiggle += jiggleVel * dt;

      render(current);
      if (
        Math.abs(target - current) > REST_THRESHOLD ||
        Math.abs(velocity) > REST_THRESHOLD ||
        Math.abs(liveMixTarget - liveMix) > 0.001 ||
        Math.abs(liveVel) > 0.002 ||
        Math.abs(jiggle) > 0.001 ||
        Math.abs(jiggleVel) > 0.002
      ) {
        rafId = requestAnimationFrame(tick);
      } else {
        current = target;
        liveMix = liveMixTarget;
        liveVel = 0;
        jiggle = 0;
        jiggleVel = 0;
        velocity = 0;
        lastTime = 0;
        render(current);
      }
    };

    kickJiggleRef.current = (strength = 1) => {
      jiggleVel += 1.25 * strength;
      if (!rafId) {
        lastTime = 0;
        rafId = requestAnimationFrame(tick);
      }
    };

    const startSpring = () => {
      target = getTarget();
      updateSurfaceContrast();
      if (!rafId) {
        lastTime = 0;
        rafId = requestAnimationFrame(tick);
      }
    };
    target = getTarget();
    current = target;
    render(current);

    window.addEventListener("scroll", startSpring, { passive: true });
    window.addEventListener("resize", startSpring);

    return () => {
      window.removeEventListener("scroll", startSpring);
      window.removeEventListener("resize", startSpring);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, []);

  useEffect(() => {
    document.body.style.overflow = preloading || menuOpen || selectedProject || soundPromptOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [preloading, menuOpen, selectedProject, soundPromptOpen]);

  useEffect(() => {
    if (overlayRef.current) overlayRef.current.inert = !menuOpen;
    if (menuOpen) closeBtnRef.current?.focus();
  }, [menuOpen]);

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === "Escape" && menuOpen) closeMenu();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [menuOpen, closeMenu]);

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Bebas+Neue&family=DM+Mono:wght@400;500&family=Montserrat:wght@400;500;600;700;800;900&display=swap');

        :root {
          --background: #f1f0eb;
          --surface: #e7e5de;
          --foreground: #0b0b0b;
          --muted: #5c5a54;
          --line: rgba(11, 11, 11, .14);
          --dark: #0b0b0b;
          --dark-muted: #a19e96;
          --dark-line: rgba(241, 240, 235, 0.15);
          --padding: clamp(16px, 3vw, 44px);
          --gutter: max(var(--padding), calc((100vw - 1600px) / 2));
        }

        * { box-sizing: border-box; margin: 0; padding: 0; }

        html {
          scroll-behavior: smooth;
          background: var(--background);
          scroll-padding-top: 90px;
          -webkit-text-size-adjust: 100%;
        }

        body {
          background: var(--background);
          color: var(--foreground);
          font-family: 'Montserrat', Arial, sans-serif;
          overflow-x: clip;
          text-align: left;
        }

        #root { width: 100%; min-height: 100vh; min-height: 100svh; margin: 0; padding: 0; max-width: none; text-align: left; }
        body.has-custom-cursor, body.has-custom-cursor a, body.has-custom-cursor button { cursor: none; }
        a { color: inherit; text-decoration: none; }
        button { border: 0; background: transparent; color: inherit; font: inherit; cursor: pointer; }
        ::selection { background: #0b0b0b; color: #f1f0eb; }

        .glass-filter-defs { position: absolute; width: 0; height: 0; overflow: hidden; pointer-events: none; }

        /* MODIFIED CURSOR */
        .custom-cursor {
          position: fixed; z-index: 999999; top: 0; left: 0; width: 12px; height: 12px;
          margin: -6px 0 0 -6px; border-radius: 50%; background: #fff;
          mix-blend-mode: difference;
          pointer-events: none; will-change: transform;
          transition: width .24s cubic-bezier(.2,.7,.2,1), height .24s cubic-bezier(.2,.7,.2,1), margin .24s cubic-bezier(.2,.7,.2,1);
        }
        .custom-cursor.cursor-large { width: 54px; height: 54px; margin: -27px 0 0 -27px; }

        .noise {
          position: fixed; inset: 0; z-index: 9998; pointer-events: none; opacity: .025;
          contain: strict; background-size: 128px 128px;
          transform: translateZ(0);
          background-image: url("data:image/svg+xml,%3Csvg viewBox='0 0 128 128' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='128' height='128' filter='url(%23n)' opacity='.8'/%3E%3C/svg%3E");
        }
        .ink-spot-layer { display: none; }
        .ink-bleed-wrap.is-ink-active .ink-spot-layer { display: inline-block; }
        .ink-base-layer { mask-image: none; -webkit-mask-image: none; }
        .ink-bleed-wrap.is-ink-active .ink-base-layer {
          mask-image: var(--ink-sharp-mask);
          -webkit-mask-image: var(--ink-sharp-mask);
        }

        /* =========================================================
           ADAPTIVE DYNAMIC ISLAND HEADER
           ========================================================= */
        .site-header {
          position: fixed; z-index: 500; top: 0; left: 0; width: 100%;
          padding: var(--header-pad-y, 20px) var(--padding);
          display: flex; align-items: center; justify-content: center; pointer-events: none;
        }
        .site-header > * { pointer-events: auto; }

        .header-island {
          position: relative; isolation: isolate; overflow: hidden;
          display: flex; align-items: center; justify-content: space-between;
          width: var(--island-width, 100%); max-width: 100%; gap: var(--island-gap, 76px);
          padding: var(--island-pad-y, 0px) var(--island-pad-x, 0px);
          border: 1px solid transparent; border-radius: 999px;
          background: rgba(241, 240, 235, var(--island-bg-alpha, 0));
          color: var(--foreground);
          box-shadow: 0 8px 30px rgba(0, 0, 0, var(--island-shadow-alpha, 0)), 0 1px 1px rgba(255, 255, 255, calc(var(--glass-edge, 0) * .8)), inset 0 1px 0 rgba(255, 255, 255, calc(var(--glass-edge, 0) * .9)), inset 0 -1px 0 rgba(0, 0, 0, calc(var(--glass-edge, 0) * .12));
          transform: var(--spring-transform, translate3d(0,0,0)); transform-origin: center top;
          will-change: width, transform;
          transition: color 0.48s cubic-bezier(0.22, 1, 0.36, 1), background-color 0.48s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.48s cubic-bezier(0.22, 1, 0.36, 1);
        }
        .header-island[data-compact="true"] {
          backdrop-filter: blur(18px) saturate(1.4) contrast(1.06);
          -webkit-backdrop-filter: blur(18px) saturate(1.4) contrast(1.06);
        }
        .header-island[data-surface="dark"][data-compact="true"] {
          background: rgba(18, 18, 16, 0.72);
          color: var(--background);
          box-shadow: 0 12px 36px rgba(0, 0, 0, 0.42), inset 0 1px 0 rgba(255, 255, 255, 0.16), inset 0 -1px 0 rgba(0, 0, 0, 0.4);
        }
        .header-island[data-surface="dark"][data-compact="true"] .logo img {
          filter: invert(1);
        }
        .header-island::before {
          content: ""; position: absolute; z-index: -1; inset: 0; border-radius: inherit; pointer-events: none;
          opacity: var(--glass-highlight, 0);
          background: radial-gradient(ellipse at 28% -20%, rgba(255,255,255,.75) 0%, rgba(255,255,255,.2) 35%, transparent 67%), linear-gradient(115deg, rgba(255,255,255,.2) 0%, rgba(255,255,255,.04) 35%, rgba(255,255,255,.15) 68%, rgba(255,255,255,.32) 100%);
        }
        .header-island[data-surface="dark"]::before {
          background: radial-gradient(ellipse at 28% -20%, rgba(255,255,255,.16) 0%, rgba(255,255,255,.04) 36%, transparent 67%);
        }
        .header-island::after {
          content: ""; position: absolute; z-index: 3; inset: 0; border-radius: inherit; padding: 1px; pointer-events: none;
          opacity: var(--glass-reflection, 0);
          background: linear-gradient(120deg, rgba(255,255,255,.82), rgba(255,255,255,.12) 23%, rgba(255,255,255,.04) 48%, rgba(255,255,255,.54) 74%, rgba(255,255,255,.18));
          -webkit-mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0); -webkit-mask-composite: xor; mask-composite: exclude;
        }

        .logo { position: relative; z-index: 2; display: block; width: var(--logo-width, 154px); line-height: 0; flex-shrink: 0; will-change: width; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; -webkit-user-drag: none; }
        .logo img { display: block; width: 100%; height: auto; transition: filter 0.3s ease; pointer-events: none; user-select: none; -webkit-user-select: none; -webkit-user-drag: none; }

        .header-navigation { position: relative; z-index: 2; display: flex; align-items: center; gap: 18px; margin-left: auto; }
        .island-morph-slot { position: relative; display: grid; align-items: center; }
        .island-nav-layer, .island-live-layer {
          grid-area: 1 / 1; display: flex; align-items: center; justify-content: flex-end;
          transition:
            opacity 0.44s cubic-bezier(0.22, 1, 0.36, 1),
            transform 0.58s cubic-bezier(0.34, 1.48, 0.64, 1);
          white-space: nowrap;
        }
        .island-nav-layer { gap: var(--nav-gap, 46px); will-change: gap; }
        .island-live-layer { gap: 12px; opacity: 0; transform: scale(0.84) translateY(6px); pointer-events: none; }

        .header-island[data-live="true"] .island-nav-layer { opacity: 0; transform: scale(0.86) translateY(-5px); pointer-events: none; }
        .header-island[data-live="true"] .island-live-layer { opacity: 1; transform: scale(1) translateY(0); pointer-events: auto; }

        .island-live-swap {
          display: inline-flex; align-items: center; gap: 12px;
          animation: islandSwap 0.52s cubic-bezier(0.34, 1.52, 0.64, 1);
        }
        .island-live-swap .island-live-action {
          animation: islandPop 0.56s cubic-bezier(0.34, 1.62, 0.64, 1);
        }
        @keyframes islandSwap {
          0% { opacity: 0; transform: translateY(8px) scale(0.86); }
          65% { opacity: 1; transform: translateY(-1.5px) scale(1.025); }
          100% { opacity: 1; transform: translateY(0) scale(1); }
        }
        @keyframes islandPop {
          0% { opacity: 0; transform: scale(0.75); }
          65% { opacity: 1; transform: scale(1.06); }
          100% { opacity: 1; transform: scale(1); }
        }

        .island-live-status { display: inline-flex; align-items: center; gap: 8px; font-family: "DM Mono", monospace; font-size: 10.5px; letter-spacing: 0.055em; text-transform: uppercase; }
        .island-live-dot { width: 6px; height: 6px; border-radius: 50%; background: currentColor; animation: islandPulse 1.8s ease-in-out infinite; flex-shrink: 0; }
        @keyframes islandPulse { 0%, 100% { opacity: 0.35; transform: scale(0.85); } 50% { opacity: 1; transform: scale(1.15); } }
        .island-live-label { opacity: 0.58; }
        .island-live-value { font-weight: 600; max-width: 155px; overflow: hidden; text-overflow: ellipsis; }
        .island-live-action {
          display: inline-flex; align-items: center; gap: 4px;
          padding: 6px 11px; border-radius: 999px;
          background: currentColor;
          transition: transform 0.25s ease, opacity 0.25s ease;
        }
        .island-live-action span { color: var(--background); font-family: "DM Mono", monospace; font-size: 10px; font-weight: 500; letter-spacing: 0.05em; text-transform: uppercase; }
        .header-island[data-surface="dark"][data-compact="true"] .island-live-action span { color: var(--dark); }
        .island-live-action:hover { transform: scale(1.04); opacity: 0.9; }

        .island-mobile-pill {
          display: none; align-items: center; gap: 7px; margin: 0 auto; min-width: 0;
          font-family: "DM Mono", monospace; font-size: 10px; letter-spacing: 0.05em; text-transform: uppercase;
          max-width: 160px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
        }
        .island-mobile-pill > span:last-child { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

        .mono { font-family: "DM Mono", monospace; font-size: 11px; font-weight: 500; text-transform: uppercase; letter-spacing: .055em; line-height: 1.4; }
        .nav-link, .menu-button, .mobile-menu-button, .close-button { font-family: "Montserrat", sans-serif; font-size: clamp(11px, 0.88vw, 13px); font-weight: 700; text-transform: uppercase; letter-spacing: 0.07em; line-height: 1; white-space: nowrap; flex-shrink: 0; }
        .nav-link { position: relative; }
        .nav-link::after { content: ""; position: absolute; left: 0; bottom: -5px; width: 100%; height: 1px; background: currentColor; transform: scaleX(0); transform-origin: right; transition: transform .35s ease; }
        .nav-link:hover::after, .nav-link.is-current::after { transform: scaleX(1); transform-origin: left; }
        .menu-button { display: flex; align-items: center; gap: 8px; padding-left: 14px; border-left: 1px solid rgba(128, 128, 120, 0.3); }
        .mobile-menu-button { position: relative; z-index: 2; display: none; align-items: center; justify-content: center; flex-shrink: 0; width: 38px; height: 38px; border: 1px solid currentColor; border-radius: 50%; opacity: 0.85; }

        /* =========================================================
           HERO (FLUID WIDTH + HEIGHT CLAMPING)
           ========================================================= */
        .hero {
          position: relative;
          min-height: 100vh;
          min-height: 100svh;
          padding: clamp(76px, 15svh, 165px) var(--gutter) clamp(16px, 2.5svh, 23px);
          display: flex; flex-direction: column; justify-content: space-between;
          gap: clamp(12px, 2svh, 24px);
          overflow: hidden;
          background: #f5f3ee; color: #090909;
        }
        .hero-main {
          position: relative; z-index: 2; width: 100%;
          display: grid; grid-template-columns: minmax(0, 1.05fr) minmax(0, 0.95fr);
          align-items: center; gap: clamp(18px, 3.5vw, 56px);
          margin: auto 0;
        }
        .hero-heading-block { position: relative; z-index: 1; width: 100%; min-width: 0; }
        h1.hero-title, .hero-title {
          display: flex; flex-direction: column; width: fit-content; max-width: 100%;
          color: #090909;
          font-family: "Bebas Neue", sans-serif;
          font-size: clamp(54px, min(12.6vw, 27svh), 206px);
          line-height: .78; letter-spacing: -.018em; font-weight: 400; text-transform: uppercase;
          user-select: none;
          -webkit-user-select: none;
          -webkit-touch-callout: none;
        }
        .hero-title > span { display: block; color: #090909; }
        .hero-title .hero-it { margin-left: .52em; }
        .hero-title .hero-period { display: inline; margin-left: -.02em; color: #8a8a7d; }

        .hero-carousel-slot {
          width: 100%; display: flex; justify-content: flex-end; align-items: center;
          position: relative; z-index: 5;
        }

        .hero-footer { position: relative; z-index: 3; width: 100%; display: flex; align-items: center; justify-content: space-between; color: #090909; gap: 16px; padding-top: 14px; border-top: 1px solid var(--line); }
        .scroll-cue { display: flex; align-items: center; gap: 10px; }
        .scroll-line { display: inline-block; width: 28px; height: 1px; background: currentColor; transform-origin: left center; animation: line-pulse 2.2s ease-in-out infinite; }
        .hero-mobile-meta { display: none; }
        @keyframes line-pulse { 0%, 100% { transform: scaleX(.55); opacity: .45; } 50% { transform: scaleX(1); opacity: 1; } }

        /* HERO HALO REEL */
        .halo-reel {
          position: relative; width: 100%; max-width: 660px; height: clamp(220px, 52svh, 540px);
          overflow: hidden; user-select: none;
          touch-action: pan-y; cursor: grab;
        }
        .halo-reel.is-dragging, .halo-reel.is-dragging * { cursor: grabbing !important; }
        .halo-reel-stage { position: absolute; inset: 0; }
        .halo-reel-card {
          position: absolute; top: 50%; left: 50%;
          border-radius: 4px; overflow: hidden;
          background: #141412;
          border: 1px solid rgba(11, 11, 11, 0.08);
          box-shadow: 0 22px 44px -18px rgba(0, 0, 0, 0.28);
          will-change: transform, opacity;
          touch-action: none;
        }
        .halo-reel-card img {
          width: 100%; height: 100%; object-fit: cover; display: block; pointer-events: none;
        }
        .halo-reel-label {
          position: relative; z-index: 120; pointer-events: none;
          height: 100%; display: flex; align-items: center; justify-content: flex-end;
          padding-right: clamp(12px, 2vw, 28px);
        }

        /* =========================================================
           WORKS WHEEL
           ========================================================= */
        .works-wheel-outer { position: relative; width: 100%; height: clamp(1800px, 340svh, 3600px); background: var(--dark); }
        .works-wheel-section { position: sticky; top: 0; width: 100%; height: 100vh; height: 100svh; overflow: hidden; contain: layout style paint; background: var(--dark); color: var(--background); user-select: none; }
        .works-wheel-stage { position: absolute; inset: 0; }
        .works-wheel-drum { position: absolute; top: 50%; left: 50%; transform-style: preserve-3d; }
        .works-wheel-card { position: absolute; backface-visibility: hidden; cursor: pointer; }
        .works-wheel-card-inner {
          position: relative; display: block; width: 100%; height: 100%; overflow: hidden;
          border-radius: 12px;
          box-shadow: 0 28px 65px -18px rgba(0, 0, 0, 0.78), inset 0 1px 0 rgba(255, 255, 255, 0.14);
          background: #000000; border: 1px solid rgba(255, 255, 255, 0.14);
          transition: border-color 0.3s ease, box-shadow 0.3s ease;
        }
        .works-wheel-card.is-current .works-wheel-card-inner {
          border-color: rgba(255, 255, 255, 0.45);
          box-shadow: 0 32px 80px -16px rgba(0, 0, 0, 0.9), inset 0 1px 0 rgba(255, 255, 255, 0.28);
        }
        .works-wheel-card-inner img { width: 100%; height: 100%; pointer-events: none; display: block; }
        .works-card-scrim {
          position: absolute; inset: 0; pointer-events: none;
          background: linear-gradient(180deg, rgba(0,0,0,0.32) 0%, transparent 28%, transparent 70%, rgba(0,0,0,0.52) 100%);
        }
        .works-card-num {
          position: absolute; top: 12px; left: 14px;
          color: rgba(241, 240, 235, 0.55); font-size: 10px; letter-spacing: 0.08em;
        }
        .works-card-badge {
          position: absolute; bottom: 12px; right: 12px; padding: 6px 11px; border-radius: 999px;
          background: rgba(11, 11, 11, 0.82); color: var(--background);
          backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px);
          border: 1px solid rgba(241, 240, 235, 0.22);
        }
        .works-wheel-label { position: absolute; inset: 0; display: grid; place-items: center; letter-spacing: -0.02em; pointer-events: none; font-family: "Bebas Neue", sans-serif; color: var(--background); text-align: center; padding: 0 16px; }
        .works-wheel-info { position: absolute; top: 50%; left: var(--gutter); transform: translateY(-50%); max-width: min(340px, 28vw); z-index: 120; pointer-events: none; }
        .works-wheel-meta { display: block; color: var(--dark-muted); margin-bottom: 8px; }
        h2.works-wheel-title, .works-wheel-title { font-family: "Bebas Neue", sans-serif; line-height: 0.9; letter-spacing: -0.015em; font-weight: 400; color: var(--background); }
        .works-wheel-desc { margin-top: 12px; font-size: clamp(12px, 1vw, 14px); line-height: 1.5; color: var(--dark-muted); font-weight: 500; }
        .works-wheel-cta {
          pointer-events: auto; margin-top: 16px; display: inline-flex; align-items: center; gap: 8px;
          padding: 10px 18px; border-radius: 999px; background: var(--background); color: var(--dark);
          transition: transform 0.25s ease, opacity 0.25s ease;
        }
        .works-wheel-cta:hover { transform: translateY(-2px); opacity: 0.92; }
        .works-wheel-index { position: absolute; top: 50%; right: var(--gutter); transform: translateY(-50%); text-align: right; list-style: none; color: var(--dark-muted); z-index: 120; display: flex; flex-direction: column; gap: 10px; }
        .works-wheel-index button { display: inline-flex; align-items: center; gap: 10px; padding: 4px 0; opacity: 0.48; transition: color 0.25s ease, opacity 0.25s ease, transform 0.25s ease; }
        .works-wheel-index button:hover { color: var(--background); opacity: 0.85; transform: translateX(-3px); }
        .works-wheel-index button.is-active { color: var(--background); opacity: 1; font-weight: 600; }
        /* =========================================================
           WHAT WE DO SECTION (#studio — GRID STACK PREVENTS CLIPPING)
           ========================================================= */
        .section { padding: clamp(56px, 7.5vw, 112px) var(--gutter); color: #1d1d1f; }
        .section-heading-row { max-width: 1600px; margin: 0 auto clamp(24px, 3.6vw, 44px); }
        .section-heading-row--spaced { margin-top: clamp(52px, 7vw, 96px); }
        h2.studio-heading, .studio-heading {
          font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "Montserrat", sans-serif;
          font-size: clamp(30px, 4vw, 56px);
          font-weight: 600;
          line-height: 1.07;
          letter-spacing: -0.025em;
          color: #1d1d1f;
        }

        .about-bento {
          max-width: 1600px; margin: 0 auto;
          display: grid; grid-template-columns: 1.25fr 0.95fr;
          gap: clamp(14px, 1.8vw, 24px);
          align-items: stretch;
        }
        .about-card {
          background: #ffffff;
          border: 1px solid rgba(0, 0, 0, 0.08);
          border-radius: 18px;
          padding: clamp(22px, 2.8vw, 38px);
          display: flex; flex-direction: column; justify-content: space-between;
          gap: clamp(20px, 2.6vw, 32px);
        }
        h3.about-lead {
          font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "Montserrat", sans-serif;
          font-size: clamp(24px, 2.5vw, 36px);
          font-weight: 600; line-height: 1.12; letter-spacing: -0.025em;
          color: #1d1d1f; max-width: 18ch;
        }
        .about-copy {
          font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "Montserrat", sans-serif;
          font-size: clamp(14.5px, 1.12vw, 16.5px);
          line-height: 1.54; letter-spacing: -0.015em;
          color: #5c5a54; max-width: 54ch;
        }
        .about-cta {
          width: fit-content; display: inline-flex; align-items: center; gap: 8px;
          padding: 11px 18px; border-radius: 9999px;
          background: #1d1d1f; color: #ffffff;
          font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "Montserrat", sans-serif;
          font-size: 13.5px; font-weight: 600; letter-spacing: -0.014em;
          transition: transform 0.2s cubic-bezier(0.2, 0.7, 0.2, 1), opacity 0.2s ease;
        }
        .about-cta:hover { opacity: 0.88; transform: translateY(-1px); }
        .about-cta:active { transform: scale(0.96); }
        .about-subnote {
          font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "Montserrat", sans-serif;
          font-size: clamp(15px, 1.2vw, 18px);
          font-weight: 500; line-height: 1.42; letter-spacing: -0.02em;
          color: #1d1d1f;
        }
        .about-stats {
          display: grid; grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 14px; padding-top: 20px; border-top: 1px solid rgba(0, 0, 0, 0.08);
        }
        .about-stat-val {
          display: block;
          font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "Montserrat", sans-serif;
          font-size: clamp(24px, 2.4vw, 36px);
          font-weight: 600; line-height: 1; letter-spacing: -0.03em;
          color: #1d1d1f; font-variant-numeric: tabular-nums;
        }
        .about-stat-label {
          display: block; margin-top: 6px;
          font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "Montserrat", sans-serif;
          font-size: 12.5px; line-height: 1.3; color: #5c5a54; font-weight: 500;
        }
        .about-values {
          padding-top: 16px; border-top: 1px solid rgba(0, 0, 0, 0.08);
          color: #7a7a7a; font-size: 10.5px;
        }
        @media (max-width: 960px) {
          .about-bento { grid-template-columns: 1fr; }
        }

        .services-grid {
          max-width: 1600px; margin: 0 auto;
          display: grid; grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: clamp(14px, 1.8vw, 24px);
          align-items: stretch;
        }
        .service-cell {
          position: relative; overflow: hidden;
          display: grid;
          min-height: 248px;
          background: #ffffff;
          border: 1px solid rgba(0, 0, 0, 0.08);
          border-radius: 18px;
          transition:
            background-color 0.42s cubic-bezier(0.22, 1, 0.36, 1),
            border-color 0.42s cubic-bezier(0.22, 1, 0.36, 1);
        }
        .service-cell.is-open {
          background: #1d1d1f;
          border-color: rgba(29, 29, 31, 0.9);
        }

        .service-row {
          grid-area: 1 / 1;
          width: 100%; height: 100%; padding: clamp(20px, 2.2vw, 28px);
          display: flex; flex-direction: column; justify-content: space-between; gap: 22px;
          text-align: left;
          opacity: 1; transform: translate3d(0, 0, 0) scale(1);
          transition:
            opacity 0.34s cubic-bezier(0.4, 0, 0.2, 1),
            transform 0.42s cubic-bezier(0.22, 1, 0.36, 1),
            visibility 0.42s ease;
        }
        .service-row:active { transform: scale(0.985); }
        .service-cell.is-open .service-row {
          opacity: 0;
          transform: translate3d(0, -10px, 0) scale(0.96);
          visibility: hidden;
          pointer-events: none;
        }

        .service-card-top { width: 100%; display: flex; align-items: center; justify-content: flex-end; gap: 12px; }
        .service-card-body { display: flex; flex-direction: column; gap: 10px; }
        h3.service-title, .service-title {
          font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "Montserrat", sans-serif;
          font-size: clamp(21px, 1.9vw, 28px); line-height: 1.14; letter-spacing: -0.022em; font-weight: 600; color: #1d1d1f;
        }
        .service-description {
          font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "Montserrat", sans-serif;
          color: #5c5a54; font-size: clamp(15px, 1.15vw, 17px); line-height: 1.44; letter-spacing: -0.022em; font-weight: 400;
        }

        .service-toggle {
          width: 36px; height: 36px; flex-shrink: 0; border-radius: 9999px;
          background: rgba(210, 210, 215, 0.42); color: #1d1d1f;
          display: inline-flex; align-items: center; justify-content: center;
          font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif;
          font-size: 20px; font-weight: 400; line-height: 1;
          transition:
            transform 0.36s cubic-bezier(0.22, 1, 0.36, 1),
            background-color 0.25s ease,
            color 0.25s ease;
        }
        .service-row:hover .service-toggle { background: rgba(210, 210, 215, 0.72); }

        .service-panel {
          grid-area: 1 / 1;
          position: relative;
          padding: clamp(20px, 2.2vw, 28px);
          display: flex; flex-direction: column; justify-content: space-between; gap: 14px;
          opacity: 0; visibility: hidden; pointer-events: none;
          transform: translate3d(0, 14px, 0) scale(0.97);
          transition:
            opacity 0.34s cubic-bezier(0.4, 0, 0.2, 1),
            transform 0.44s cubic-bezier(0.22, 1, 0.36, 1),
            visibility 0.44s ease;
          will-change: transform, opacity;
        }
        .service-cell.is-open .service-panel {
          opacity: 1; visibility: visible; pointer-events: auto;
          transform: translate3d(0, 0, 0) scale(1);
          transition-delay: 0.05s;
        }

        .service-panel-top {
          display: flex; align-items: center; justify-content: space-between; gap: 12px;
        }
        .service-panel-title {
          font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "Montserrat", sans-serif;
          font-size: clamp(18px, 1.6vw, 22px); font-weight: 600; line-height: 1.18; letter-spacing: -0.02em;
          color: #ffffff;
        }
        .service-close {
          width: 36px; height: 36px; flex-shrink: 0; border-radius: 9999px;
          background: rgba(255, 255, 255, 0.14); color: #ffffff;
          display: inline-flex; align-items: center; justify-content: center;
          font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif;
          font-size: 20px; font-weight: 400; line-height: 1;
          transform: rotate(0deg);
          transition:
            transform 0.42s cubic-bezier(0.22, 1, 0.36, 1),
            background-color 0.25s ease;
        }
        .service-cell.is-open .service-close { transform: rotate(45deg); }
        .service-close:hover { background: rgba(255, 255, 255, 0.24); }
        .service-close:active { transform: rotate(45deg) scale(0.92); }

        .service-deliverables { display: flex; flex-wrap: wrap; gap: 7px; list-style: none; }
        .service-deliverables li {
          font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "Montserrat", sans-serif;
          font-size: 13px; font-weight: 400; line-height: 1.25; letter-spacing: -0.014em;
          padding: 6px 12px; border-radius: 9999px;
          background: rgba(255, 255, 255, 0.1);
          border: 1px solid rgba(255, 255, 255, 0.12);
          color: #f5f5f7;
          opacity: 0; transform: translate3d(0, 6px, 0);
          transition: opacity 0.32s ease, transform 0.38s cubic-bezier(0.22, 1, 0.36, 1);
        }
        .service-cell.is-open .service-deliverables li { opacity: 1; transform: translate3d(0, 0, 0); }
        .service-cell.is-open .service-deliverables li:nth-child(1) { transition-delay: 0.08s; }
        .service-cell.is-open .service-deliverables li:nth-child(2) { transition-delay: 0.12s; }
        .service-cell.is-open .service-deliverables li:nth-child(3) { transition-delay: 0.16s; }
        .service-cell.is-open .service-deliverables li:nth-child(4) { transition-delay: 0.20s; }

        // .service-brief-link {
        //   width: fit-content; max-width: 100%; display: inline-flex; align-items: center; gap: 7px;
        //   padding: 9px 16px; border-radius: 9999px;
        //   background: #ffffff; color: #1d1d1f;
        //   font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "Montserrat", sans-serif;
        //   font-size: 13.5px; font-weight: 600; line-height: 1.29; letter-spacing: -0.016em;
        //   transition: transform 0.2s cubic-bezier(0.2, 0.7, 0.2, 1), opacity 0.2s ease;
        // }
        // .service-brief-link:hover { opacity: 0.9; }
        // .service-brief-link:active { transform: scale(0.95); }

        /* =========================================================
           APPLE-MINIMAL COMPARISON TOGGLE (#studio)
           ========================================================= */
        .compare-wrap {
          max-width: 1600px;
          margin: clamp(44px, 6vw, 80px) auto 0;
        }
        .compare-intro {
          max-width: 680px;
          margin-bottom: clamp(24px, 3vw, 36px);
          display: flex;
          flex-direction: column;
          gap: 18px;
        }
        .compare-lead {
          font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "Montserrat", sans-serif;
          font-size: clamp(22px, 2.3vw, 32px);
          font-weight: 600;
          line-height: 1.18;
          letter-spacing: -0.022em;
          color: #7a7a7a;
        }
        .compare-lead strong {
          color: #1d1d1f;
          font-weight: 600;
        }
        .compare-switch {
          position: relative;
          display: inline-flex;
          align-items: center;
          vertical-align: middle;
          width: 48px;
          height: 28px;
          margin: 0 6px;
          padding: 3px;
          border-radius: 9999px;
          background: #d2d2d7;
          transition: background-color 0.32s cubic-bezier(0.22, 1, 0.36, 1), transform 0.16s ease;
        }
        .compare-switch:active { transform: scale(0.95); }
        .compare-switch:focus-visible { outline: 2px solid #0071e3; outline-offset: 2px; }
        .compare-switch[aria-checked="true"] { background: #0066cc; }
        .compare-switch-knob {
          width: 22px;
          height: 22px;
          border-radius: 50%;
          background: #ffffff;
          transform: translateX(0);
          transition: transform 0.34s cubic-bezier(0.22, 1, 0.36, 1);
        }
        .compare-switch[aria-checked="true"] .compare-switch-knob {
          transform: translateX(20px);
        }

        .compare-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: clamp(14px, 1.8vw, 24px);
          align-items: stretch;
        }
        .compare-card {
          border-radius: 18px;
          padding: clamp(22px, 2.8vw, 34px);
          border: 1px solid #e0e0e0;
          background: #ffffff;
          color: #1d1d1f;
        }
        .compare-card--bfm {
          background: #fafafc;
          border-color: #e0e0e0;
          transition:
            background-color 0.48s cubic-bezier(0.22, 1, 0.36, 1),
            border-color 0.48s cubic-bezier(0.22, 1, 0.36, 1);
        }
        .compare-card--bfm.is-on {
          background: #272729;
          border-color: #272729;
          color: #ffffff;
        }
        .compare-card-head {
          min-height: 28px;
          padding-bottom: 16px;
          border-bottom: 1px solid rgba(0, 0, 0, 0.08);
          font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "Montserrat", sans-serif;
          font-size: clamp(19px, 1.6vw, 24px);
          font-weight: 600;
          letter-spacing: -0.02em;
          line-height: 1.15;
        }
        .compare-card--bfm .compare-card-head {
          border-bottom-color: rgba(0, 0, 0, 0.06);
          opacity: 0;
          transform: translateY(6px);
          transition:
            opacity 0.42s cubic-bezier(0.22, 1, 0.36, 1),
            transform 0.46s cubic-bezier(0.22, 1, 0.36, 1),
            border-color 0.42s ease;
        }
        .compare-card--bfm.is-on .compare-card-head {
          opacity: 1;
          transform: translateY(0);
          border-bottom-color: rgba(255, 255, 255, 0.12);
        }

        .compare-list {
          list-style: none;
          display: flex;
          flex-direction: column;
        }
        .compare-list li {
          display: flex;
          align-items: baseline;
          gap: 10px;
          padding: 15px 0;
          border-bottom: 1px solid rgba(0, 0, 0, 0.06);
          font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "Montserrat", sans-serif;
          font-size: clamp(15px, 1.12vw, 17px);
          line-height: 1.44;
          letter-spacing: -0.022em;
          color: #5c5a54;
        }
        .compare-list li:last-child { border-bottom: 0; padding-bottom: 0; }
        .compare-chevron { color: #7a7a7a; flex-shrink: 0; font-size: 14px; }

        .compare-card--bfm .compare-list li {
          border-bottom-color: rgba(0, 0, 0, 0.05);
        }
        .compare-card--bfm.is-on .compare-list li {
          border-bottom-color: rgba(255, 255, 255, 0.1);
        }
        .compare-bfm-text {
          color: #ffffff;
          opacity: 0;
          transform: translateY(6px);
          transition:
            opacity 0.44s cubic-bezier(0.22, 1, 0.36, 1),
            transform 0.48s cubic-bezier(0.22, 1, 0.36, 1);
          transition-delay: calc(var(--row-i, 0) * 45ms);
        }
        .compare-card--bfm.is-on .compare-bfm-text {
          opacity: 1;
          transform: translateY(0);
        }
        .compare-card--bfm.is-on .compare-chevron {
          color: #cccccc;
        }

        @media (max-width: 820px) {
          .compare-grid { grid-template-columns: 1fr; }
        }

        @media (max-width: 1068px) {
          .services-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
        }

        /* =========================================================
           STROKE FLOW TRANSITION
           ========================================================= */
        .stroke-flow-section {
          position: relative; width: 100%; min-height: clamp(1050px, 200svh, 2300px);
          padding: clamp(72px, 12svh, 150px) var(--gutter) clamp(56px, 8svh, 100px);
          background: var(--background); color: var(--foreground);
          overflow: clip;
        }
        .stroke-flow-sticky {
          position: sticky; top: clamp(76px, 14svh, 165px); z-index: 2;
          max-width: min(560px, 90vw); pointer-events: none;
        }
        .stroke-flow-head {
          display: flex; justify-content: space-between; gap: 20px;
          padding-top: 11px; margin-bottom: clamp(20px, 3.5vw, 42px);
          border-top: 1px solid var(--line); color: var(--muted);
        }
        h2.stroke-flow-title, .stroke-flow-title {
          font-family: "Bebas Neue", sans-serif;
          font-size: clamp(46px, min(7.6vw, 18svh), 116px);
          line-height: 0.84; letter-spacing: -0.018em; font-weight: 400;
          color: var(--foreground);
        }
        .stroke-flow-title span { color: var(--muted); }
        .stroke-flow-sub { margin-top: 18px; color: var(--muted); }
        .stroke-flow-svg {
          position: absolute; top: 80px; right: max(-4vw, calc((100vw - 1720px) / 2));
          width: min(920px, 68vw); height: auto;
          z-index: 1; pointer-events: none; overflow: visible;
        }

        /* =========================================================
           CONTACT SCROLL REVEAL
           ========================================================= */
        .contact-scroll-outer { position: relative; width: 100%; height: clamp(1250px, 200svh, 2300px); background: var(--background); }
        .contact-scroll-stage { position: sticky; top: 0; height: 100vh; height: 100svh; display: flex; flex-direction: column; justify-content: space-between; align-items: flex-start; padding: clamp(72px, 11svh, 118px) var(--gutter) clamp(16px, 2.8svh, 28px); color: var(--foreground); overflow: hidden; }
        .contact-scroll-main { width: 100%; margin: auto 0; display: grid; grid-template-columns: minmax(0, 1.35fr) minmax(180px, 0.78fr); align-items: center; gap: clamp(16px, 3vw, 48px); }
        .contact-sprite-slot { width: 100%; max-width: clamp(220px, min(32vw, 62svh), 440px); aspect-ratio: 1; justify-self: end; position: relative; will-change: transform, opacity; }
        .contact-sprite-slot::after {
          content: ""; position: absolute; left: 18%; right: 18%; bottom: 6%; height: 10%;
          border-radius: 50%; pointer-events: none; z-index: 0;
          background: radial-gradient(ellipse at center, rgba(11, 11, 11, 0.22) 0%, rgba(11, 11, 11, 0) 72%);
          filter: blur(8px);
        }
        h2.contact-scroll-title, .contact-scroll-title { font-family: "Bebas Neue", sans-serif; font-size: clamp(46px, min(10.6vw, 24svh), 168px); line-height: .78; letter-spacing: -.018em; font-weight: 400; color: var(--foreground); text-align: left; perspective: 900px; transform-style: preserve-3d; }
        .contact-scroll-link { position: relative; display: inline-flex; align-items: flex-end; gap: .12em; line-height: .98; padding-bottom: .045em; color: var(--foreground); transform-style: preserve-3d; transition: opacity .25s ease; max-width: 100%; -webkit-tap-highlight-color: transparent; }
        .contact-scroll-link:hover .cs-arrow { transform: translate3d(8px, -8px, 0) !important; transition: transform 0.25s cubic-bezier(0.2, 0.7, 0.2, 1); }
        .contact-scroll-link:hover .cs-underline { transform: scaleY(1.6) !important; transition: transform 0.25s cubic-bezier(0.2, 0.7, 0.2, 1); }
        .cs-line { display: inline-flex; align-items: flex-end; transform-style: preserve-3d; }
        .cs-char { display: inline-block; transform-style: preserve-3d; will-change: transform, opacity; }
        .cs-frame-slot { position: relative; display: block; overflow: hidden; line-height: 0.92; padding: 0.04em 2px 0.04em 0; }
        .cs-frame-solid { display: block; will-change: transform, opacity; }
        .cs-frame-hollow {
          position: absolute; left: 0; top: 0.04em; width: 100%; display: block;
          color: transparent;
          -webkit-text-stroke: clamp(1.2px, 0.12vw, 2px) var(--foreground);
          transform: translate3d(0, 108%, 0);
          pointer-events: none; will-change: transform;
        }

        /* LAUNCH / SENT VFX */
        .contact-scroll-link.is-launching .cs-frame-solid {
          opacity: 0;
          transition: opacity 0.12s ease;
        }
        .contact-scroll-link.is-launching .cs-frame-hollow {
          transform: translate3d(0, 0, 0) !important;
          -webkit-text-stroke-color: #C2F84F;
          transition: transform 0.14s cubic-bezier(0.16, 1, 0.3, 1);
        }
        .contact-scroll-link.is-launching .cs-frame-slot {
          animation: csVfxLaunch 0.44s cubic-bezier(0.55, 0.05, 0.3, 1) calc(var(--ci, 0) * 15ms) forwards;
        }
        .contact-scroll-link.is-returning .cs-frame-slot {
          animation: csVfxReturn 0.52s cubic-bezier(0.16, 1, 0.3, 1) calc(var(--ci, 0) * 14ms) both;
        }
        .cs-arrow-vfx { display: inline-flex; align-items: flex-end; }
        .contact-scroll-link.is-launching .cs-arrow-vfx {
          animation: csArrowLaunch 0.42s cubic-bezier(0.5, 0, 0.2, 1) 0.06s forwards;
        }
        .contact-scroll-link.is-returning .cs-arrow-vfx {
          animation: csArrowReturn 0.48s cubic-bezier(0.16, 1, 0.3, 1) 0.14s both;
        }
        .cs-underline-bar {
          position: relative; display: block; width: 100%; height: 100%;
          background: var(--foreground); overflow: hidden;
        }
        .cs-underline-bar::after {
          content: ""; position: absolute; top: 0; bottom: 0;
          background: linear-gradient(90deg, transparent 0%, #f1f0eb 42%, #C2F84F 50%, #f1f0eb 58%, transparent 100%);
          width: 34%; left: var(--scrub-x, 50%); transform: translateX(-50%);
          opacity: var(--scrub-on, 0); pointer-events: none;
        }
        .contact-scroll-link.is-launching .cs-underline-bar {
          transform-origin: 100% 50%;
          animation: csLineZip 0.38s cubic-bezier(0.65, 0, 0.25, 1) 0.05s forwards;
        }
        .contact-scroll-link.is-returning .cs-underline-bar {
          transform-origin: 0% 50%;
          animation: csLineReturn 0.5s cubic-bezier(0.16, 1, 0.3, 1) 0.08s both;
        }

        .cs-burst { position: absolute; pointer-events: none; z-index: 5; width: 0; height: 0; }
        .cs-burst-ring {
          position: absolute; left: 0; top: 0;
          width: 140px; height: 140px; margin: -70px 0 0 -70px;
          border-radius: 50%; border: 1.5px solid var(--foreground);
          box-shadow: 0 0 24px rgba(194, 248, 79, 0.55), inset 0 0 18px rgba(194, 248, 79, 0.28);
          animation: csRingBlast 0.54s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
        .cs-burst-flash {
          position: absolute; left: 0; top: 0;
          width: 64px; height: 64px; margin: -32px 0 0 -32px;
          border-radius: 50%;
          background: radial-gradient(circle, rgba(194, 248, 79, 0.72) 0%, rgba(194, 248, 79, 0) 70%);
          animation: csFlashBlast 0.42s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
        .cs-burst-tick {
          position: absolute; left: 0; top: 0;
          width: 16px; height: 1.5px; margin: -0.75px 0 0 -8px;
          background: var(--foreground);
          animation: csTickBlast 0.48s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
        @keyframes csVfxLaunch {
          0% { transform: translate3d(0, 0, 0) scale(1); opacity: 1; filter: blur(0px); }
          26% { transform: translate3d(0, -10px, 0) scale(1.06, 1.14); opacity: 1; filter: blur(0px); }
          100% { transform: translate3d(0, -68px, 0) scale(0.88, 1.44); opacity: 0; filter: blur(6px); }
        }
        @keyframes csVfxReturn {
          0% { transform: translate3d(0, 18px, 0) scale(0.95); opacity: 0; filter: blur(4px); }
          100% { transform: translate3d(0, 0, 0) scale(1); opacity: 1; filter: blur(0px); }
        }
        @keyframes csArrowLaunch {
          0% { transform: translate3d(0, 0, 0) scale(1); opacity: 1; filter: blur(0px); }
          25% { transform: translate3d(-4px, 4px, 0) scale(0.9); opacity: 1; filter: blur(0px); }
          100% { transform: translate3d(54px, -54px, 0) scale(1.3); opacity: 0; filter: blur(2.5px); }
        }
        @keyframes csArrowReturn {
          0% { transform: translate3d(-12px, 12px, 0) scale(0.85); opacity: 0; }
          100% { transform: translate3d(0, 0, 0) scale(1); opacity: 1; }
        }
        @keyframes csLineZip {
          0% { transform: scaleX(1); background: var(--foreground); opacity: 1; }
          35% { transform: scaleX(1); background: #C2F84F; opacity: 1; }
          100% { transform: scaleX(0); background: #C2F84F; opacity: 0; }
        }
        @keyframes csLineReturn {
          0% { transform: scaleX(0); opacity: 0; }
          100% { transform: scaleX(1); opacity: 1; }
        }
        @keyframes csRingBlast {
          0% { transform: scale(0.08); opacity: 0.95; }
          100% { transform: scale(1.65); opacity: 0; }
        }
        @keyframes csFlashBlast {
          0% { transform: scale(0.2); opacity: 1; }
          100% { transform: scale(2.6); opacity: 0; }
        }
        @keyframes csTickBlast {
          0% { transform: rotate(var(--ang)) translateX(6px) scaleX(0.5); opacity: 1; }
          100% { transform: rotate(var(--ang)) translateX(84px) scaleX(1.3); opacity: 0; }
        }
        .cs-space { width: .32em; }
        .cs-arrow { display: inline-flex; align-items: flex-end; margin-bottom: .08em; }
        .cs-arrow svg { width: clamp(22px, 3vw, 40px); height: clamp(22px, 3vw, 40px); }
        .cs-underline { position: absolute; left: 0; right: 0; bottom: -2px; height: clamp(2px, 0.3vw, 4px); transform-origin: 50% 100%; will-change: transform, opacity; }
        .contact-bottom { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 20px; align-items: center; padding-top: 12px; border-top: 1px solid var(--line); width: 100%; color: var(--muted); }
        .social-icon-row { display: flex; align-items: center; gap: 12px; }
        .social-icon-link { display: inline-flex; align-items: center; justify-content: center; width: 38px; height: 38px; flex-shrink: 0; border-radius: 50%; border: 1px solid rgba(128, 128, 120, 0.34); transition: transform 0.25s ease, opacity 0.25s ease, border-color 0.25s ease; }
        .social-icon-link:hover { transform: translateY(-2px); opacity: 0.78; border-color: currentColor; }
        .contact-socials { justify-content: flex-end; color: var(--foreground); }
        .overlay-social-row { justify-content: flex-end; margin-top: 10px; color: #d6d5cf; }

        /* CASE STUDY MODAL */
        .case-backdrop { position: fixed; inset: 0; z-index: 1100; background: rgba(11, 11, 11, 0.72); backdrop-filter: blur(10px); display: flex; align-items: center; justify-content: center; padding: clamp(12px, 3vw, 40px); }
        .case-dialog { width: 100%; max-width: 820px; max-height: 90svh; overflow-y: auto; background: var(--background); color: var(--foreground); border-radius: 14px; border: 1px solid var(--line); padding: clamp(18px, 3vw, 36px); box-shadow: 0 32px 80px rgba(0, 0, 0, 0.45); }
        .case-topbar { display: flex; justify-content: space-between; align-items: center; gap: 16px; padding-bottom: 16px; border-bottom: 1px solid var(--line); }
        .case-tag { color: var(--muted); }
        .case-close-btn { display: inline-flex; align-items: center; gap: 8px; padding: 8px 14px; border-radius: 999px; border: 1px solid var(--line); transition: background-color 0.2s ease, color 0.2s ease; }
        .case-close-btn:hover { background: var(--foreground); color: var(--background); }
        .case-hero-media { position: relative; margin-top: 20px; border-radius: 8px; overflow: hidden; aspect-ratio: 16 / 9; background: var(--surface); }
        .case-hero-media img { width: 100%; height: 100%; object-fit: cover; display: block; }
        .case-metric { position: absolute; bottom: 12px; left: 12px; padding: 7px 12px; border-radius: 999px; background: rgba(11, 11, 11, 0.85); color: var(--background); }
        .case-body { margin-top: 24px; }
        h2.case-title { font-family: "Bebas Neue", sans-serif; font-size: clamp(38px, 6vw, 72px); line-height: 0.9; font-weight: 400; color: var(--foreground); }
        .case-lead { margin-top: 10px; font-size: clamp(14px, 1.4vw, 16px); line-height: 1.5; font-weight: 600; }
        .case-grid { margin-top: 24px; padding-top: 20px; border-top: 1px solid var(--line); display: grid; grid-template-columns: 1.2fr 0.8fr; gap: 24px; }
        .case-label { display: block; color: var(--muted); margin-bottom: 8px; }
        .case-copy { font-size: 14px; line-height: 1.6; color: var(--muted); font-weight: 500; }
        .case-deliverables { list-style: none; display: flex; flex-direction: column; gap: 6px; font-size: 13.5px; font-weight: 600; }
        .case-actions { margin-top: 26px; padding-top: 18px; border-top: 1px solid var(--line); }
        .case-cta { display: inline-flex; align-items: center; gap: 8px; padding: 12px 22px; border-radius: 999px; background: var(--foreground); color: var(--background); }

        .reveal { opacity: 0; transform: translateY(30px); transition: opacity .8s ease, transform .95s cubic-bezier(.2,.7,.2,1); transition-delay: var(--reveal-delay, 0ms); }
        .reveal.is-visible { opacity: 1; transform: translateY(0); }

        /* MENU OVERLAY */
        .menu-overlay {
          position: fixed; inset: 0; z-index: 1000;
          display: flex; flex-direction: column; justify-content: space-between;
          overflow-y: auto; -webkit-overflow-scrolling: touch; overscroll-behavior: contain;
          padding: max(20px, env(safe-area-inset-top)) var(--gutter) max(24px, env(safe-area-inset-bottom));
          background: #0b0b0b; color: var(--background); text-align: left;
          opacity: 0; visibility: hidden;
          clip-path: inset(0 0 100% 0);
          transition: clip-path .65s cubic-bezier(.76, 0, .24, 1), opacity .38s ease, visibility .65s ease;
        }
        .menu-overlay.open { opacity: 1; visibility: visible; clip-path: inset(0 0 0% 0); }

        .overlay-top { flex-shrink: 0; display: flex; align-items: center; justify-content: space-between; padding-bottom: 18px; border-bottom: 1px solid var(--dark-line); opacity: 0; transform: translateY(-10px); transition: opacity .45s ease .15s, transform .55s cubic-bezier(.2, .7, .2, 1) .15s; }
        .menu-overlay.open .overlay-top { opacity: 1; transform: translateY(0); }
        .overlay-top .logo img { filter: invert(1); }

        .close-button {
          display: inline-flex; align-items: center; gap: 8px;
          padding: 10px 18px; border-radius: 999px;
          border: 1px solid rgba(241, 240, 235, 0.35);
          background: transparent; color: var(--background);
          transition: background-color 0.25s ease, color 0.25s ease, border-color 0.25s ease;
        }
        .close-button:hover { background: var(--background); color: var(--dark); border-color: var(--background); }

        .overlay-navigation { flex: 1 0 auto; width: 100%; display: grid; grid-template-columns: 1.05fr 0.95fr; align-items: center; gap: clamp(24px, 5vw, 72px); padding: clamp(20px, 4vh, 48px) 0; }
        .overlay-links-col { display: flex; flex-direction: column; justify-content: center; }
        .overlay-links { display: flex; flex-direction: column; gap: clamp(6px, 1.2vh, 14px); }
        .overlay-link-mask { overflow: hidden; }
        .overlay-link-enter { transform: translateY(115%); opacity: 0; transition: transform .72s cubic-bezier(.16, 1, .3, 1) var(--link-delay, .18s), opacity .45s ease var(--link-delay, .18s); }
        .menu-overlay.open .overlay-link-enter { transform: translateY(0); opacity: 1; }

        .overlay-link { display: inline-flex; align-items: baseline; gap: clamp(14px, 1.8vw, 26px); width: fit-content; font-family: "Bebas Neue", sans-serif; font-size: clamp(46px, min(9.8vw, 22svh), 144px); line-height: .82; letter-spacing: -.018em; font-weight: 400; transition: transform .38s cubic-bezier(.2, .7, .2, 1), opacity .32s ease; }
        .overlay-link-arrow { opacity: 0; transform: translate(-10px, 10px); color: #f1f0eb; transition: opacity .32s ease, transform .38s cubic-bezier(.2, .7, .2, 1); }
        .overlay-links:hover .overlay-link:not(:hover) { opacity: .34; }
        .overlay-link:hover { transform: translateX(14px); }
        .overlay-link:hover .overlay-link-arrow { opacity: 1; transform: translate(0, 0); }

        .overlay-side { display: flex; flex-direction: column; justify-content: space-between; gap: clamp(20px, 4vh, 48px); padding-left: clamp(24px, 4vw, 64px); border-left: 1px solid var(--dark-line); opacity: 0; transform: translateY(24px); transition: opacity .6s ease .26s, transform .75s cubic-bezier(.16, 1, .3, 1) .26s; }
        .menu-overlay.open .overlay-side { opacity: 1; transform: translateY(0); }

        h2.overlay-manifesto-title, .overlay-manifesto-title { font-family: "Bebas Neue", sans-serif; font-size: clamp(30px, min(3.6vw, 7svh), 60px); line-height: .9; letter-spacing: -.015em; font-weight: 400; color: var(--background); text-align: left; }
        .overlay-manifesto-title span { color: var(--dark-muted); transition: color .45s ease; }
        .overlay-manifesto-title:hover span { color: #f5f5f7; }

        .overlay-meta-grid { display: grid; grid-template-columns: 1.25fr 0.75fr; gap: 24px; align-items: start; padding-top: 24px; border-top: 1px solid var(--dark-line); }
        .overlay-about p { color: #cccccc; font-size: clamp(13.5px, 1.1vw, 16px); line-height: 1.5; letter-spacing: -.01em; font-weight: 400; text-align: left; }
        .overlay-about strong { color: #ffffff; font-weight: 600; }
        .overlay-connect { display: flex; flex-direction: column; gap: 8px; text-align: right; }
        .overlay-connect > a { width: fit-content; margin-left: auto; color: #d6d5cf; transition: color .25s ease, transform .25s ease; }
        .overlay-connect > a:hover { color: #ffffff; transform: translateX(4px); }
        .overlay-footer { flex-shrink: 0; display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 16px; align-items: center; margin-top: 8px; padding-top: 18px; border-top: 1px solid var(--dark-line); color: var(--dark-muted); opacity: 0; transform: translateY(8px); transition: opacity .45s ease .34s, transform .55s cubic-bezier(.2, .7, .2, 1) .34s; }
        .menu-overlay.open .overlay-footer { opacity: 1; transform: translateY(0); }
        .overlay-footer > :nth-child(2) { text-align: center; }
        .overlay-footer > :last-child { text-align: right; }

        .preloader { position: fixed; inset: 0; z-index: 10000; display: flex; align-items: center; justify-content: center; overflow: hidden; background: #0b0b0b; opacity: 1; pointer-events: auto; will-change: opacity; transition: opacity 1.3s cubic-bezier(0.16, 1, 0.3, 1); }
        .preloader.is-hidden { opacity: 0; pointer-events: none; }

        /* =========================================================
           RESPONSIVE BREAKPOINTS (PORTRAIT, LANDSCAPE, ZOOM-SAFE)
           ========================================================= */
        @media (max-width: 960px) and (min-height: 520px), (max-width: 640px) {
          .hero-main { grid-template-columns: 1fr; gap: clamp(12px, 2.6svh, 26px); }
          .hero-carousel-slot {
            width: calc(100% + var(--gutter) * 2);
            margin-inline: calc(var(--gutter) * -1);
            justify-content: center;
          }
          .halo-reel { max-width: none; height: clamp(185px, 31svh, 290px); }
          h1.hero-title, .hero-title { font-size: clamp(46px, min(16.5vw, 13.5svh), 116px); line-height: 0.8; }
          .hero-title .hero-it { margin-left: 0.36em; }

          .contact-scroll-main { grid-template-columns: 1fr; gap: clamp(14px, 2.6svh, 28px); }
          .contact-sprite-slot { justify-self: center; max-width: clamp(135px, min(42vw, 27svh), 260px); }
          h2.contact-scroll-title, .contact-scroll-title { font-size: clamp(38px, min(13vw, 11.5svh), 108px); line-height: 0.9; }

          .menu-overlay { overflow-y: auto; }
          .overlay-navigation { grid-template-columns: 1fr; align-items: start; gap: 22px; padding: 20px 0; }
          .overlay-side { gap: 18px; padding-left: 0; border-left: 0; padding-top: 18px; border-top: 1px solid var(--dark-line); }
          .overlay-meta-grid { grid-template-columns: 1fr; gap: 18px; padding-top: 18px; }
          .overlay-connect { flex-direction: row; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 14px; text-align: left; }
          .overlay-connect > a { margin-left: 0; }
          .overlay-social-row { justify-content: flex-end; margin-top: 0; }
        }

        /* WorksWheel stacked bottom card ONLY when tall enough or very narrow */
        @media (max-width: 860px) and (min-height: 540px), (max-width: 580px) {
          .works-wheel-stage, .works-wheel-label { bottom: clamp(148px, 23svh, 210px); }
          .works-wheel-info {
            top: auto; bottom: clamp(14px, 2.6svh, 28px); left: var(--gutter); right: var(--gutter);
            transform: none; max-width: none;
            background: rgba(11, 11, 11, 0.88);
            padding: clamp(12px, 2vw, 16px); border-radius: 10px; border: 1px solid var(--dark-line);
          }
          .works-wheel-desc { margin-top: 6px; }
          .works-wheel-cta { margin-top: 10px; padding: 8px 14px; }
          .works-wheel-index { display: none; }
        }

        /* Short landscape viewports (phones in landscape / 200%+ desktop zoom) */
        @media (max-height: 520px) {
          .works-wheel-index { display: none; }
          .works-wheel-info { max-width: min(300px, 32vw); }
          .sound-toggle-fab { bottom: 16px; }
        }

        @media (max-width: 760px) {
          .noise { display: none; }
          body.has-custom-cursor, body.has-custom-cursor a, body.has-custom-cursor button { cursor: auto; }
          .custom-cursor { display: none; }
          .header-navigation { display: none; }
          .island-mobile-pill { display: inline-flex; }
          .mobile-menu-button { display: flex; }
          .header-island { gap: 10px; }

          .hero-heading-block { position: relative; }
          .hero-mobile-meta {
            position: absolute; top: 4px; right: 0;
            display: flex; flex-direction: column; align-items: flex-end; text-align: right;
            gap: 5px; padding: 10px 10px 0 0;
          }
          .hero-vf-corner {
            position: absolute; top: 0; right: 0;
            width: 12px; height: 12px;
            border-top: 1.5px solid rgba(11, 11, 11, 0.35);
            border-right: 1.5px solid rgba(11, 11, 11, 0.35);
          }
          .hero-mobile-tag {
            display: inline-flex; align-items: center; gap: 6px;
            font-size: 9.5px; color: #090909; letter-spacing: 0.06em;
          }
          .hero-mobile-sub {
            font-size: 9px; color: var(--muted); letter-spacing: 0.05em;
          }
          .hero-mobile-cta {
            margin-top: 6px;
            display: inline-flex; align-items: center; gap: 5px;
            padding: 7px 12px; border-radius: 999px;
            background: #0b0b0b; color: #f5f3ee;
            font-size: 9.5px; letter-spacing: 0.06em;
            box-shadow: 0 8px 20px rgba(0, 0, 0, 0.14);
            transition: transform 0.2s ease, opacity 0.2s ease;
          }
          .hero-mobile-cta:active { transform: scale(0.94); }

          .about-stats { gap: 10px; }
          .about-stat-label { font-size: 11.5px; }
          .services-grid { grid-template-columns: 1fr; gap: 14px; }
          .service-cell { min-height: 224px; }
          .service-row { gap: 18px; }
          h2.studio-heading, .studio-heading { font-size: clamp(28px, 8.5vw, 44px); }

          .stroke-flow-section { min-height: clamp(820px, 165svh, 1500px); }
          .stroke-flow-svg { right: -22vw; width: 115vw; top: 140px; }

          .case-grid { grid-template-columns: 1fr; }
          .contact-bottom { grid-template-columns: 1fr; gap: 10px; }
          .contact-socials { justify-content: flex-start; }
          .contact-scroll-link { gap: .08em; }
          .overlay-link-arrow { display: none; }
          .overlay-footer { grid-template-columns: 1fr auto; margin-top: 14px; padding-top: 14px; font-size: 9.5px; }
          .overlay-footer > :nth-child(2) { display: none; }        }

        /* Ultra-narrow screens (320px / 400% zoom) */
        @media (max-width: 380px) {
          .hero-mobile-meta { display: none; }
          .mobile-menu-button { width: 34px; height: 34px; }
        }

        /* SOUND PROMPT MODAL & FLOATING TOGGLE */
        .sound-prompt-backdrop {
          position: fixed; inset: 0; z-index: 1200;
          background: rgba(11, 11, 11, 0.72);
          backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px);
          display: flex; align-items: center; justify-content: center;
          padding: 20px;
          animation: soundFadeIn 0.28s cubic-bezier(0.22, 1, 0.36, 1);
        }
        .sound-prompt-card {
          width: 100%; max-width: 400px; max-height: 90svh; overflow-y: auto;
          padding: clamp(22px, 4vw, 36px) clamp(20px, 4vw, 30px) clamp(20px, 4vw, 30px);
          border-radius: 22px;
          background: #141412;
          color: #f1f0eb;
          border: 1px solid rgba(241, 240, 235, 0.14);
          box-shadow: 0 32px 80px rgba(0, 0, 0, 0.55);
          text-align: center;
          display: flex; flex-direction: column; align-items: center; gap: 14px;
        }
        .sound-prompt-icon {
          width: 52px; height: 52px; flex-shrink: 0; border-radius: 50%;
          display: inline-flex; align-items: center; justify-content: center;
          background: rgba(194, 248, 79, 0.12);
          color: #C2F84F;
          border: 1px solid rgba(194, 248, 79, 0.28);
          margin-bottom: 2px;
        }
        h2.sound-prompt-title {
          font-family: "Bebas Neue", sans-serif;
          font-size: clamp(32px, 6vw, 42px); line-height: 0.9; letter-spacing: 0.01em; font-weight: 400;
          color: #f1f0eb;
        }
        .sound-prompt-copy {
          font-size: 13.5px; line-height: 1.55; color: #a19e96; font-weight: 500;
          max-width: 310px;
        }
        .sound-prompt-actions {
          display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 12px;
          width: 100%; margin-top: 8px;
        }
        .sound-btn-primary, .sound-btn-secondary {
          flex: 1 1 130px; padding: 13px 16px; border-radius: 999px;
          transition: transform 0.2s ease, background-color 0.2s ease, border-color 0.2s ease, opacity 0.2s ease;
        }
        .sound-btn-primary { background: #C2F84F; color: #0b0b0b; font-weight: 600; }
        .sound-btn-primary:hover { transform: translateY(-1px); opacity: 0.92; }
        .sound-btn-secondary {
          background: rgba(241, 240, 235, 0.05);
          color: #f1f0eb;
          border: 1px solid rgba(241, 240, 235, 0.18);
        }
        .sound-btn-secondary:hover { background: rgba(241, 240, 235, 0.12); }

        .sound-toggle-fab {
          position: fixed; z-index: 490;
          bottom: clamp(78px, 7vw, 96px); right: var(--gutter);
          width: 44px; height: 44px; border-radius: 50%;
          display: inline-flex; align-items: center; justify-content: center;
          background: rgba(241, 240, 235, 0.72);
          color: #0b0b0b;
          border: 1px solid rgba(11, 11, 11, 0.14);
          backdrop-filter: blur(18px) saturate(1.4); -webkit-backdrop-filter: blur(18px) saturate(1.4);
          box-shadow: 0 8px 26px rgba(0, 0, 0, 0.12), inset 0 1px 0 rgba(255, 255, 255, 0.85);
          transition: transform 0.25s cubic-bezier(0.22, 1, 0.36, 1), background-color 0.35s ease, color 0.35s ease, opacity 0.25s ease;
        }
        .sound-toggle-fab[data-surface="dark"] {
          background: rgba(20, 20, 18, 0.78);
          color: #f1f0eb;
          border-color: rgba(241, 240, 235, 0.18);
          box-shadow: 0 10px 30px rgba(0, 0, 0, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.16);
        }
        .sound-toggle-fab.is-muted { opacity: 0.65; }
        .sound-toggle-fab:hover { transform: scale(1.07); opacity: 1; }
        .sound-toggle-fab:active { transform: scale(0.94); }
        @keyframes soundFadeIn { from { opacity: 0; } to { opacity: 1; } }
        @media (prefers-reduced-motion: reduce) {
          html { scroll-behavior: auto; }
          .scroll-line, .island-live-dot { animation: none !important; }
          .reveal { opacity: 1; transform: none; transition: none !important; }
        }
      `}</style>

      <div className="noise" aria-hidden="true" />

      <header ref={headerRef} className="site-header">
        {(() => {
          const activeProject = PROJECTS[activeWorkIndex] || PROJECTS[0];
          const activeServiceObj = SERVICES.find((s) => s.number === openService);
          const showLive = Boolean(activeSection);
          const displaySection = activeSection || lastLiveSection;
          const swapKey = `${displaySection}-${displaySection === "work" ? activeWorkIndex : displaySection === "studio" ? (openService || "all") : "contact"}`;

          return (
            <div
              ref={islandRef}
              className="header-island"
              data-live={showLive ? "true" : "false"}
              onMouseEnter={() => setIslandHovered(true)}
              onMouseLeave={() => setIslandHovered(false)}
            >
              <Logo onClick={closeMenu} />

              {activeSection && (
                <div key={swapKey} className="island-mobile-pill island-live-swap" aria-hidden="true">
                  <span className="island-live-dot" />
                  <span>
                    {activeSection === "work" && activeProject.client}
                    {activeSection === "studio" && (activeServiceObj ? activeServiceObj.title : "Capabilities")}
                    {activeSection === "contact" && "New Project"}
                  </span>
                </div>
              )}

              <nav className="header-navigation" aria-label="Main navigation">
                <div className="island-morph-slot">
                  <div className="island-nav-layer">
                    <a href="#work" className={`nav-link ${activeSection === "work" ? "is-current" : ""}`}>Work</a>
                    <a href="#studio" className={`nav-link ${activeSection === "studio" ? "is-current" : ""}`}>Studio</a>
                    <a href="#contact" className={`nav-link ${activeSection === "contact" ? "is-current" : ""}`} onClick={scrollToContact}>Contact</a>
                  </div>

                  <div className="island-live-layer" aria-hidden={!showLive}>
                    <div key={swapKey} className="island-live-swap">
                      {displaySection === "work" && (
                        <>
                          <span className="island-live-status">
                            <span className="island-live-dot" />
                            <span className="island-live-value">{activeProject.client}</span>
                          </span>
                          <button
                            type="button"
                            className="island-live-action"
                            onClick={() => setSelectedProject(activeProject)}
                          >
                            <span>Case ↗</span>
                          </button>
                        </>
                      )}

                      {displaySection === "studio" && (
                        <>
                          <span className="island-live-status">
                            <span className="island-live-dot" />
                            {activeServiceObj ? (
                              <>
                                <span className="island-live-label">Studio</span>
                                <span className="island-live-value">{activeServiceObj.title}</span>
                              </>
                            ) : (
                              <span className="island-live-value">Studio</span>
                            )}
                          </span>
                          <a href="#contact" className="island-live-action" onClick={scrollToContact}>
                            <span>Brief us ↗</span>
                          </a>
                        </>
                      )}

                      {displaySection === "contact" && (
                        <>
                          <span className="island-live-status">
                            <span className="island-live-dot" />
                            <span className="island-live-label">Available</span>
                            <span className="island-live-value">New Project</span>
                          </span>
                          <a
                            href="#contact-email"
                            data-sound="cta"
                            className="island-live-action"
                            onClick={openContactEmail}
                          >
                            <span>Email ↗</span>
                          </a>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <button
                  ref={menuTriggerRef}
                  className="menu-button"
                  onClick={() => setMenuOpen(true)}
                  type="button"
                  aria-label="Open menu"
                  aria-expanded={menuOpen}
                >
                  About
                </button>
              </nav>

              <button
                ref={mobileTriggerRef}
                className="mobile-menu-button"
                onClick={() => setMenuOpen(true)}
                type="button"
                aria-label="Open menu"
                aria-expanded={menuOpen}
              >
                <MenuIcon size={18} />
              </button>
            </div>
          );
        })()}
      </header>

      <main id="top">
        <section className="hero">
          <div className="hero-main">
            <Reveal className="hero-heading-block" ready={heroReady} immediate>
              <h1 className="hero-title">
                <InkBleedWord text="FRAME" intensity={24} />
                <InkBleedWord text="CREATE" className="hero-it" intensity={24} />
                <span>
                  <InkBleedWord text="CONVERT" inline intensity={24} />
                  <span className="hero-period">.</span>
                </span>
              </h1>

              <div className="hero-mobile-meta">
                <span className="hero-vf-corner" aria-hidden="true" />
                <span className="hero-mobile-tag mono">
                  <span className="island-live-dot" />
                  <span>Creative Studio</span>
                </span>
                <span className="hero-mobile-sub mono">Films · Ads · Culture</span>
                <a
                  href="#contact"
                  data-sound="cta"
                  className="hero-mobile-cta mono"
                  onClick={scrollToContact}
                >
                  Contact <Arrow size={12} />
                </a>
              </div>
            </Reveal>

            <div className="hero-carousel-slot">
              <HaloReel
                items={HERO_REEL_CARDS}
                aria-label="Recent work"
                side="right"
                cardWidth={130}
                cardHeight={180}
                minScale={0.4}
                radiusYRatio={0.36}
                holdDuration={1000}
                stepDuration={700}
              />
            </div>
          </div>

          <div className="hero-footer mono">
            <span className="scroll-cue">
              <i className="scroll-line" /> Scroll to explore
            </span>
          </div>
        </section>

        <WorksWheel
          items={PROJECTS}
          onSelectProject={setSelectedProject}
          onActiveChange={setActiveWorkIndex}
          label="Selected Work '26"
        />

        <section className="section" id="studio">
          <div className="section-heading-row">
            <h2 className="studio-heading">Who we Are</h2>
          </div>

          <div className="about-bento">
            <article className="about-card">
              <h3 className="about-lead">Every great brand starts as an empty slate.</h3>
              <p className="about-copy">
                We’re a creative studio where branding, design, social production, and animation collide turning a mess of ideas, a thousand keyframes, and late-night magic into stories that stick, visually, emotionally, and sometimes sarcastically.
              </p>
              <a
                href="#contact"
                data-sound="cta"
                className="about-cta"
                onClick={scrollToContact}
              >
                Start a project <Arrow size={14} />
              </a>
            </article>

            <article className="about-card">
              <p className="about-subnote">
                From logos that actually feel like you to brand films that make your competitors nervous.
              </p>

              <div className="about-stats">
                <div>
                  <span className="about-stat-val">98%</span>
                  <span className="about-stat-label">Client Satisfaction</span>
                </div>
                <div>
                  <span className="about-stat-val">25+</span>
                  <span className="about-stat-label">Projects Shipped</span>
                </div>
                <div>
                  <span className="about-stat-val">7+</span>
                  <span className="about-stat-label">Years of Craft</span>
                </div>
              </div>

              <div className="about-values mono">
                Strategy-Led · Detail-Driven · Built to Get Noticed
              </div>
            </article>
          </div>

          <div className="compare-wrap">
            <div className="compare-intro">
              <p className="compare-lead">
                We know choosing the right agency is hard because few <strong>truly deliver</strong>.
              </p>
              <p className="compare-lead">
                So we made it simple <strong>to compare</strong> how we work
                <button
                  type="button"
                  role="switch"
                  aria-checked={compareOn}
                  aria-label="Toggle Blank Frame Media comparison"
                  data-sound="none"
                  className="compare-switch"
                  onClick={() => {
                    setCompareOn((prev) => {
                      const next = !prev;
                      if (next) bfmSound.cardOpen();
                      else bfmSound.cardClose();
                      return next;
                    });
                  }}
                >
                  <span className="compare-switch-knob" aria-hidden="true" />
                </button>
                versus what you usually get <strong>in the market</strong>.
              </p>
            </div>

            <div className="compare-grid">
              <div className="compare-card">
                <div className="compare-card-head">Other agencies</div>
                <ul className="compare-list">
                  {COMPARE_MARKET.map((line) => (
                    <li key={line}>
                      <span className="compare-chevron" aria-hidden="true">›</span>
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className={`compare-card compare-card--bfm ${compareOn ? "is-on" : ""}`}>
                <div className="compare-card-head" aria-hidden={!compareOn}>
                  Blank Frame Media
                </div>
                <ul className="compare-list" aria-hidden={!compareOn}>
                  {COMPARE_BFM.map((line, i) => (
                    <li key={line}>
                      <span className="compare-chevron" aria-hidden="true">›</span>
                      <span className="compare-bfm-text" style={{ "--row-i": i }}>
                        {line}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          <div className="section-heading-row section-heading-row--spaced">
            <h2 className="studio-heading">What we Do</h2>
          </div>

          <div className="services-grid">            {SERVICES.map((service) => {
              const isOpen = openService === service.number;
              return (
                <article key={service.number} className={`service-cell ${isOpen ? "is-open" : ""}`}>
                  <button
                    type="button"
                    className="service-row"
                    aria-expanded={isOpen}
                    aria-hidden={isOpen}
                    tabIndex={isOpen ? -1 : 0}
                    onClick={() => setOpenService(service.number)}
                  >
                    <div className="service-card-top">
                      <span className="service-toggle" aria-hidden="true">+</span>
                    </div>

                    <div className="service-card-body">
                      <h3 className="service-title">{service.title}</h3>
                      <p className="service-description">{service.description}</p>
                    </div>
                  </button>

                  <div className="service-panel" aria-hidden={!isOpen}>
                    <div className="service-panel-top">
                      <span className="service-panel-title">{service.title}</span>
                      <button
                        type="button"
                        className="service-close"
                        aria-label={`Close ${service.title}`}
                        tabIndex={isOpen ? 0 : -1}
                        onClick={() => setOpenService(null)}
                      >
                        +
                      </button>
                    </div>

                    <ul className="service-deliverables">
                      {service.deliverables.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        <StrokeScrollSection />

        <ContactScrollReveal year={currentYear} />
      </main>
      <div ref={overlayRef} className={`menu-overlay ${menuOpen ? "open" : ""}`} aria-hidden={!menuOpen}>
        <div className="overlay-top">
          <Logo onClick={closeMenu} />
          <button
            ref={closeBtnRef}
            className="close-button mono"
            onClick={closeMenu}
            type="button"
            aria-label="Close menu"
          >
            <span>Close</span>
            <CloseIcon size={15} />
          </button>
        </div>

        <nav className="overlay-navigation" aria-label="Menu navigation">
          <div className="overlay-links-col">
            <div className="overlay-links">
              {[
                { label: "Work", href: "#work", delay: "0.16s" },
                { label: "Studio", href: "#studio", delay: "0.23s" },
                { label: "Contact", href: "#contact", delay: "0.30s", isContact: true },
              ].map((item) => (
                <div key={item.label} className="overlay-link-mask">
                  <div className="overlay-link-enter" style={{ "--link-delay": item.delay }}>
                    <a
                      href={item.href}
                      className="overlay-link"
                      onClick={(e) => {
                        closeMenu();
                        if (item.isContact) scrollToContact(e);
                      }}
                    >
                      <span>{item.label}</span>
                      <Arrow className="overlay-link-arrow" size={32} />
                    </a>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="overlay-side">
            <div className="overlay-manifesto">
              <h2 className="overlay-manifesto-title">
                We don't make <span>content.</span>
                <br />
                We make things <span>worth watching.</span>
              </h2>
            </div>

            <div className="overlay-meta-grid">
              <div className="overlay-about">
                <p>
                  <strong>Blank Frame Media</strong> is where branding, design, social production, and animation collide—turning empty slates and a thousand keyframes into stories that stick.
                </p>
              </div>

              <div className="overlay-connect mono">
                <a
                  href="#contact-email"
                  data-sound="cta"
                  onClick={(e) => {
                    closeMenu();
                    openContactEmail(e);
                  }}
                >
                  Email Us ↗
                </a>
                <SocialLinks className="overlay-social-row" />
              </div>
            </div>
          </div>
        </nav>

        <div className="overlay-footer mono">
          <span>Creative production studio</span>
          <span>Frame · Create · Convert</span>
          <span>© {currentYear}</span>
        </div>
      </div>

      <ProjectModal
        project={selectedProject}
        onClose={() => setSelectedProject(null)}
        onInquire={scrollToContact}
      />

      {preloading && (
        <Preloader
          onFadeStart={() => setHeroReady(true)}
          onComplete={() => setPreloading(false)}
        />
      )}
      {!preloading && (
        <SoundToggleButton
          enabled={soundEnabled}
          onToggle={handleToggleSound}
          darkSurface={overDarkSurface}
        />
      )}
      <SoundPromptModal
        open={soundPromptOpen}
        onEnable={handleEnableSound}
        onDismiss={handleDismissSound}
      />
      <Cursor />
      <ClickEffects />
      <SingularityOverlay />
    </>  );
}

export default App;