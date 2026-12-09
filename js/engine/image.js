/* image.js - luminance, alpha, tone curve, blur, samplers.
 * Pure functions over Float32Array. Works as a <script> in CEP and via require() in Node.
 */
(function (root, factory) {
  var m = factory();
  if (typeof module === 'object' && module.exports) module.exports = m;
  else (root.R2V = root.R2V || {}).image = m;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  function luminance(rgba, w, h) {
    var n = w * h, L = new Float32Array(n);
    for (var i = 0, p = 0; i < n; i++, p += 4) {
      L[i] = (0.2126 * rgba[p] + 0.7152 * rgba[p + 1] + 0.0722 * rgba[p + 2]) / 255;
    }
    return L;
  }

  function alpha(rgba, w, h) {
    var n = w * h, A = new Float32Array(n);
    for (var i = 0, p = 3; i < n; i++, p += 4) A[i] = rgba[p] / 255;
    return A;
  }

  /* 3-pass box blur ~ Gaussian. Radius in pixels. */
  function blur(src, w, h, radius) {
    var r = Math.round(radius);
    if (!(r > 0)) return src;
    var tmp = new Float32Array(src.length);
    var out = new Float32Array(src.length);
    boxPass(src, tmp, w, h, r, true);
    boxPass(tmp, out, w, h, r, false);
    boxPass(out, tmp, w, h, r, true);
    boxPass(tmp, out, w, h, r, false);
    return out;
  }

  function boxPass(src, dst, w, h, r, horizontal) {
    var i, j, k, sum, inv = 1 / (2 * r + 1);
    if (horizontal) {
      for (j = 0; j < h; j++) {
        sum = 0;
        for (k = -r; k <= r; k++) sum += src[j * w + clamp(k, 0, w - 1)];
        for (i = 0; i < w; i++) {
          dst[j * w + i] = sum * inv;
          sum += src[j * w + clamp(i + r + 1, 0, w - 1)] - src[j * w + clamp(i - r, 0, w - 1)];
        }
      }
    } else {
      for (j = 0; j < w; j++) {
        sum = 0;
        for (k = -r; k <= r; k++) sum += src[clamp(k, 0, h - 1) * w + j];
        for (i = 0; i < h; i++) {
          dst[i * w + j] = sum * inv;
          sum += src[clamp(i + r + 1, 0, h - 1) * w + j] - src[clamp(i - r, 0, h - 1) * w + j];
        }
      }
    }
  }

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

  /* Darkness 0..1 from luminance, using contrast/brightness/levels/gamma/invert. */
  function tone(L, s) {
    var n = L.length, D = new Float32Array(n);
    var contrast = s.con != null ? +s.con : 1;
    var brightness = s.bri != null ? +s.bri : 0;
    var black = s.black != null ? +s.black : 0;
    var white = s.white != null ? +s.white : 1;
    var gamma = s.gam != null ? +s.gam : 1;
    var inv = !!s.inv;
    var span = Math.max(1e-3, white - black);
    var invG = 1 / Math.max(0.01, gamma);
    for (var i = 0; i < n; i++) {
      var v = (L[i] - 0.5) * contrast + 0.5 + brightness;
      v = (v - black) / span;
      v = v < 0 ? 0 : v > 1 ? 1 : v;
      v = Math.pow(v, invG);
      D[i] = inv ? v : 1 - v;
    }
    return D;
  }

  /* Summed-area table, (w+1)*(h+1). */
  function sat(src, w, h) {
    var stride = w + 1, S = new Float64Array(stride * (h + 1));
    for (var y = 0; y < h; y++) {
      var rowSum = 0;
      for (var x = 0; x < w; x++) {
        rowSum += src[y * w + x];
        S[(y + 1) * stride + (x + 1)] = S[y * stride + (x + 1)] + rowSum;
      }
    }
    return S;
  }

  function satMean(S, w, h, x0, y0, x1, y1) {
    x0 = clamp(Math.floor(x0), 0, w); x1 = clamp(Math.ceil(x1), 0, w);
    y0 = clamp(Math.floor(y0), 0, h); y1 = clamp(Math.ceil(y1), 0, h);
    if (x1 <= x0 || y1 <= y0) return 0;
    var stride = w + 1;
    var sum = S[y1 * stride + x1] - S[y0 * stride + x1] - S[y1 * stride + x0] + S[y0 * stride + x0];
    return sum / ((x1 - x0) * (y1 - y0));
  }

  function sampleBilinear(src, w, h, fx, fy) {
    if (w < 2 || h < 2) return src[0];
    var x = clamp(fx, 0, w - 1), y = clamp(fy, 0, h - 1);
    var x0 = Math.min(Math.floor(x), w - 2), y0 = Math.min(Math.floor(y), h - 2);
    var tx = x - x0, ty = y - y0, i = y0 * w + x0;
    var a = src[i], b = src[i + 1], c = src[i + w], d = src[i + w + 1];
    return (a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty;
  }

  /* Box mean around a centre in pixel coordinates. */
  function sampleBox(S, w, h, cx, cy, rx, ry) {
    return satMean(S, w, h, cx - rx, cy - ry, cx + rx, cy + ry);
  }

  function autoLevels(L, A, loPct, hiPct) {
    loPct = loPct == null ? 0.01 : loPct;
    hiPct = hiPct == null ? 0.99 : hiPct;
    var hist = new Float64Array(256), total = 0, i;
    for (i = 0; i < L.length; i++) {
      if (A && A[i] < 0.5) continue;
      hist[Math.min(255, Math.max(0, Math.round(L[i] * 255)))]++;
      total++;
    }
    if (!total) return { black: 0, white: 1 };
    var acc = 0, black = 0, white = 1;
    for (i = 0; i < 256; i++) {
      acc += hist[i];
      if (acc >= total * loPct) { black = i / 255; break; }
    }
    acc = 0;
    for (i = 0; i < 256; i++) {
      acc += hist[i];
      if (acc >= total * hiPct) { white = i / 255; break; }
    }
    if (white <= black) white = Math.min(1, black + 1 / 255);
    return { black: black, white: white };
  }

  return {
    luminance: luminance,
    alpha: alpha,
    blur: blur,
    tone: tone,
    sat: sat,
    satMean: satMean,
    sampleBilinear: sampleBilinear,
    sampleBox: sampleBox,
    autoLevels: autoLevels,
    clamp: clamp
  };
});
