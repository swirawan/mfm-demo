/* Maddy Lens page curl.
   Vanilla-JS port of the Bible Adventures "Read With Me" PageFlip:
     src/lib/read/page-curl.ts    (fold geometry: computeFold, restTarget, autoTurnTarget)
     src/lib/read/curl-renderer.ts (WebGL bent-sheet + cast-shadow renderer)
   Geometry and shaders are unchanged; only the TypeScript was removed and the
   paper colour retuned to MFM stock. Loaded lazily the first time the reader
   opens, so it never costs the initial page load. */
(function () {
  'use strict';
  const clamp01 = (v) => Math.min(1, Math.max(0, v));

  /* ---------- page-curl.ts ---------- */
  function constrainTarget(grabY, qx, qy, w, h) {
    let x = qx;
    let y = Math.min(h * 1.25, Math.max(-h * 0.25, qy));
    for (let pass = 0; pass < 3; pass++) {
      for (const ay of [0, grabY, h]) {
        const reach = Math.hypot(w, ay - grabY);
        const dx = x;
        const dy = y - ay;
        const dist = Math.hypot(dx, dy);
        if (dist > reach) { x = (dx * reach) / dist; y = ay + (dy * reach) / dist; }
      }
    }
    return [x, y];
  }

  function computeFold(grabY, qx, qy, w, h, maxRadius) {
    const [tx, ty] = constrainTarget(grabY, qx, qy, w, h);
    const dx = w - tx;
    const dy = grabY - ty;
    const length = Math.hypot(dx, dy);
    if (length < 0.5) return null;
    const nx = dx / length;
    const ny = dy / length;
    const progress = clamp01((w - tx) / (2 * w));
    let r = maxRadius * Math.sin(Math.PI * progress) ** 0.7;
    r = Math.min(r, (length * 0.9) / Math.PI);
    const s = (length - Math.PI * r) / 2;
    return { px: tx + nx * s, py: ty + ny * s, nx, ny, r, tipX: tx, tipY: ty, progress };
  }

  const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
  function autoTurnTarget(t, w, h, grabY) {
    const e = easeInOut(clamp01(t));
    return [w - 2 * w * e, grabY - h * 0.1 * Math.sin(Math.PI * e)];
  }
  function restTarget(turned, w, grabY) { return [turned ? -w : w, grabY]; }

  /* ---------- curl-renderer.ts ---------- */
  const SHEET_VS = `
precision highp float;
attribute vec2 aGrid;
uniform vec2 uPage, uSpine, uCanvas, uP, uN;
uniform float uR, uFlat, uCam;
varying vec2 vUv;
varying float vTheta, vNz, vD;
const float PI = 3.14159265;
void main() {
  vec2 p = aGrid * uPage;
  float d = dot(p - uP, uN);
  vec3 pos = vec3(p, 0.0);
  float theta = 0.0;
  float nz = 1.0;
  if (uFlat < 0.5 && d > 0.0) {
    vec2 base = p - uN * d;
    if (d < PI * uR) {
      theta = d / uR;
      pos = vec3(base + uN * (uR * sin(theta)), uR * (1.0 - cos(theta)));
      nz = cos(theta);
    } else {
      theta = PI;
      pos = vec3(base + uN * (PI * uR - d), 2.0 * uR + 0.75);
      nz = -1.0;
    }
  }
  vUv = aGrid;
  vTheta = theta;
  vNz = nz;
  vD = uFlat < 0.5 ? d : -100000.0;
  vec2 c = uCanvas * 0.5;
  vec2 s = uSpine + pos.xy;
  float w = (uCam - pos.z) / uCam;
  gl_Position = vec4((s.x - c.x) / c.x, -(s.y - c.y) / c.y, -pos.z / 4000.0 * w, w);
}`;

  const SHEET_FS = `
precision mediump float;
uniform sampler2D uFront, uBack;
uniform float uBackPaper, uCurlR;
varying vec2 vUv;
varying float vTheta, vNz, vD;
const vec3 PAPER = vec3(0.973, 0.957, 0.925);
void main() {
  vec3 col;
  float shade;
  if (vNz >= 0.0) {
    col = texture2D(uFront, vUv).rgb;
    shade = 1.0 - 0.28 * smoothstep(0.0, 1.5708, vTheta);
    shade += 0.08 * exp(-pow((vTheta - 0.55) / 0.22, 2.0)) * step(0.001, vTheta);
    if (vD < 0.0 && uCurlR > 0.0) {
      float k = clamp(1.0 + vD / (uCurlR * 1.4 + 8.0), 0.0, 1.0);
      shade *= 1.0 - 0.2 * k * k;
    }
  } else {
    col = uBackPaper > 0.5
      ? mix(PAPER, texture2D(uFront, vUv).rgb, 0.06)
      : texture2D(uBack, vec2(1.0 - vUv.x, vUv.y)).rgb;
    shade = 0.72 + 0.28 * smoothstep(1.5708, 3.1416, vTheta);
  }
  gl_FragColor = vec4(col * shade, 1.0);
}`;

  const SHADOW_VS = `
precision highp float;
attribute vec2 aGrid;
uniform vec2 uSpine, uCanvas, uRectX, uPage;
varying vec2 vP;
void main() {
  vP = vec2(mix(uRectX.x, uRectX.y, aGrid.x), aGrid.y * uPage.y);
  vec2 c = uCanvas * 0.5;
  vec2 s = uSpine + vP;
  gl_Position = vec4((s.x - c.x) / c.x, -(s.y - c.y) / c.y, 0.0, 1.0);
}`;

  const SHADOW_FS = `
precision mediump float;
uniform vec2 uP, uN, uTip, uM;
uniform float uR, uStrength;
varying vec2 vP;
void main() {
  float d = dot(vP - uP, uN);
  float a = 0.0;
  if (d > uR) {
    a = 0.4 * exp(-(d - uR) / (10.0 + 0.7 * uR));
  } else if (d < 0.0) {
    float e = dot(vP - uTip, uM);
    if (e > 0.0) a = 0.26 * exp(-e / (8.0 + 0.5 * uR));
  }
  gl_FragColor = vec4(0.0, 0.0, 0.0, a * uStrength);
}`;

  const GRID_X = 36;
  const GRID_Y = 46;

  function compile(gl, vs, fs) {
    const program = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, src);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) || 'shader');
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) || 'link');
    return program;
  }

  class CurlRenderer {
    /** null when WebGL is unavailable (the caller keeps its CSS turn). */
    static create(canvas) {
      try {
        const opts = { alpha: true, premultipliedAlpha: true, antialias: true, depth: true };
        const gl2 = canvas.getContext('webgl2', opts);
        const gl = gl2 || canvas.getContext('webgl', opts);
        return gl ? new CurlRenderer(canvas, gl, !!gl2) : null;
      } catch (error) {
        console.warn('Maddy Lens: page curl unavailable, using the simple turn.', error);
        return null;
      }
    }

    constructor(canvas, gl, webgl2) {
      this.canvas = canvas;
      this.gl = gl;
      this.mipmaps = webgl2;
      this.textures = new Map();
      this.cssWidth = 1;
      this.cssHeight = 1;
      this.sheet = compile(gl, SHEET_VS, SHEET_FS);
      this.shadow = compile(gl, SHADOW_VS, SHADOW_FS);
      const verts = [];
      for (let j = 0; j <= GRID_Y; j++) for (let i = 0; i <= GRID_X; i++) verts.push(i / GRID_X, j / GRID_Y);
      const idx = [];
      for (let j = 0; j < GRID_Y; j++) for (let i = 0; i < GRID_X; i++) {
        const a = j * (GRID_X + 1) + i;
        const b = a + GRID_X + 1;
        idx.push(a, b, a + 1, a + 1, b, b + 1);
      }
      this.indexCount = idx.length;
      this.grid = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.grid);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.STATIC_DRAW);
      this.index = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.index);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
      this.quad = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    }

    get lost() { return this.gl.isContextLost(); }

    resize(cssWidth, cssHeight) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.cssWidth = cssWidth;
      this.cssHeight = cssHeight;
      this.canvas.width = Math.max(1, Math.round(cssWidth * dpr));
      this.canvas.height = Math.max(1, Math.round(cssHeight * dpr));
      this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    }

    texture(source) {
      const cached = this.textures.get(source);
      if (cached) return cached;
      const gl = this.gl;
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      if (this.mipmaps) {
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      } else {
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      }
      this.textures.set(source, tex);
      if (this.textures.size > 8) {
        const [oldest, oldTex] = this.textures.entries().next().value;
        if (oldest !== source) { gl.deleteTexture(oldTex); this.textures.delete(oldest); }
      }
      return tex;
    }

    prepare(faces) { this.texture(faces.front); if (faces.back) this.texture(faces.back); }

    clear() {
      const gl = this.gl;
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    }

    draw(geometry, faces, fold, camera) {
      const gl = this.gl;
      this.clear();
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      const { spineX, topY, width, height } = geometry;
      const U = (p, n) => gl.getUniformLocation(p, n);

      if (fold && fold.r > 0) {
        const p = this.shadow;
        gl.useProgram(p);
        gl.disable(gl.DEPTH_TEST);
        const strength = Math.min(1, fold.r / 10) * (1 - Math.max(0, fold.progress - 0.9) * 10);
        gl.uniform2f(U(p, 'uSpine'), spineX, topY);
        gl.uniform2f(U(p, 'uCanvas'), this.cssWidth, this.cssHeight);
        gl.uniform2f(U(p, 'uRectX'), geometry.shadowFrom, geometry.shadowTo);
        gl.uniform2f(U(p, 'uPage'), width, height);
        gl.uniform2f(U(p, 'uP'), fold.px, fold.py);
        gl.uniform2f(U(p, 'uN'), fold.nx, fold.ny);
        gl.uniform2f(U(p, 'uTip'), fold.tipX, fold.tipY);
        gl.uniform2f(U(p, 'uM'), 1 - 2 * fold.nx * fold.nx, -2 * fold.nx * fold.ny);
        gl.uniform1f(U(p, 'uR'), fold.r);
        gl.uniform1f(U(p, 'uStrength'), Math.max(0, strength));
        const loc = gl.getAttribLocation(p, 'aGrid');
        gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }

      const p = this.sheet;
      gl.useProgram(p);
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.texture(faces.front));
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, this.texture(faces.back || faces.front));
      gl.uniform1i(U(p, 'uFront'), 0);
      gl.uniform1i(U(p, 'uBack'), 1);
      gl.uniform1f(U(p, 'uBackPaper'), faces.back ? 0 : 1);
      gl.uniform2f(U(p, 'uPage'), width, height);
      gl.uniform2f(U(p, 'uSpine'), spineX, topY);
      gl.uniform2f(U(p, 'uCanvas'), this.cssWidth, this.cssHeight);
      gl.uniform1f(U(p, 'uCam'), camera);
      gl.uniform1f(U(p, 'uFlat'), fold ? 0 : 1);
      gl.uniform2f(U(p, 'uP'), fold ? fold.px : 0, fold ? fold.py : 0);
      gl.uniform2f(U(p, 'uN'), fold ? fold.nx : 1, fold ? fold.ny : 0);
      gl.uniform1f(U(p, 'uR'), fold ? fold.r : 0);
      gl.uniform1f(U(p, 'uCurlR'), fold ? fold.r : 0);
      const loc = gl.getAttribLocation(p, 'aGrid');
      gl.bindBuffer(gl.ARRAY_BUFFER, this.grid);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.index);
      gl.drawElements(gl.TRIANGLES, this.indexCount, gl.UNSIGNED_SHORT, 0);
    }

    dispose() {
      for (const tex of this.textures.values()) this.gl.deleteTexture(tex);
      this.textures.clear();
      const ext = this.gl.getExtension('WEBGL_lose_context');
      if (ext) ext.loseContext();
    }
  }

  window.MFMPageCurl = { computeFold, restTarget, autoTurnTarget, CurlRenderer };
  window.dispatchEvent(new Event('mfm-page-curl-ready'));
})();
