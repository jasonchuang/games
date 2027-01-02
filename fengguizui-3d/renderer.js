// Bulletproof WebGL 3D + Automatic 3D-Perspective Canvas2D Fallback Renderer, 2D Labels & GTA Radar Minimap
import {
  createMat4,
  mat4Perspective,
  mat4LookAt,
  mat4Multiply,
  mat4FromBasis,
  STRIDE,
  projectToScreen
} from './engine3d.js';
import { buildFengguizuiWorldMesh, buildDynamicActorMeshes, buildBackdropMesh } from './world3d.js';
import { buildRouteWorld, buildRouteBackdrop } from './scenery.js';
import { lerpKeys } from './routes.js';
import { sampleTrack } from './gameplay.js';

// The long routes reach thousands of metres from the origin, so positions need highp.
// No uniform is shared between the two stages, so their precisions may differ. Avoids mat3(mat4) for WebGL 1.0.
const VS_SRC = `
precision highp float;
attribute vec3 aPos;
attribute vec3 aNormal;
attribute vec4 aColor;
uniform mat4 uVP;
uniform mat4 uModel;
uniform vec3 uCamPos;
varying vec4 vColor;
varying vec3 vNormal;
varying vec3 vWorld;
varying vec3 vView;
void main() {
  vec4 wp = uModel * vec4(aPos, 1.0);
  gl_Position = uVP * wp;
  vNormal = (uModel * vec4(aNormal, 0.0)).xyz;
  vColor = aColor;
  vWorld = wp.xyz;
  vView = uCamPos - wp.xyz;
}
`;

const FS_COMMON = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec3 uFogColor;
uniform float uTime;
const vec3 SUN = vec3(0.450, 0.821, 0.350);
float hash(vec2 p) {
  p = fract(p * vec2(0.1031, 0.1130));
  p += dot(p, p.yx + 33.33);
  return fract((p.x + p.y) * p.x * 7.13);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
vec3 skyColor(vec3 d) {
  float h = max(0.0, d.y);
  vec3 zenith = uFogColor * vec3(0.42, 0.66, 0.92);
  vec3 c = mix(uFogColor, zenith, 1.0 - exp(-h * 2.6));
  float s = max(0.0, dot(d, SUN));
  return c + vec3(1.0, 0.82, 0.55) * (pow(s, 8.0) * 0.10 + pow(s, 90.0) * 0.25);
}
`;

const FS_SRC = FS_COMMON + `
varying vec4 vColor;
varying vec3 vNormal;
varying vec3 vWorld;
varying vec3 vView;
uniform float uFogDensity;
uniform vec3 uTint;
void main() {
  float mat = floor(vColor.a + 0.5);
  float dist = length(vView);
  vec3 v = vView / max(dist, 0.001);
  if (mat == 7.0) { // contact shadow
    gl_FragColor = vec4(0.02, 0.03, 0.06, vColor.r * exp(-dist * 0.006));
    return;
  }
  vec3 n = normalize(vNormal + vec3(0.0, 0.0001, 0.0));
  if (dot(n, v) < 0.0) n = -n;
  vec3 base = vColor.rgb * uTint;
  float near = clamp(1.0 - dist / 70.0, 0.0, 1.0);
  float gloss = 0.0;
  // Horizontal coordinate along a wall, so its texture follows any heading
  float along = dot(vWorld.xz, normalize(vec2(-n.z, n.x) + vec2(0.0001, 0.0)));

  if (mat == 1.0) { // water: moving ripples, sky reflection and sun glitter
    float far = clamp(dist / 420.0, 0.0, 1.0);
    vec2 p = vWorld.xz;
    float a = noise(p * 0.35 + uTime * vec2(0.55, 0.32)) + noise(p * 0.9 - uTime * vec2(0.4, 0.7)) * 0.6;
    float b = noise(p * 0.35 + uTime * vec2(0.55, 0.32) + 0.6) + noise(p * 0.9 - uTime * vec2(0.4, 0.7) + 0.6) * 0.6;
    float big = noise(p * 0.02 + uTime * 0.02);
    n = normalize(vec3((b - a) * 0.45 * (1.0 - far * 0.7), 1.0, (big - 0.5) * 0.12 + (a - 0.8) * 0.16 * (1.0 - far * 0.7)));
    float fres = 0.10 + 0.75 * pow(1.0 - max(0.0, dot(n, v)), 4.0);
    vec3 rd = reflect(-v, n);
    vec3 c = mix(base * (0.72 + big * 0.5), skyColor(vec3(rd.x, abs(rd.y), rd.z)), fres);
    c += vec3(1.0, 0.92, 0.75) * pow(max(0.0, dot(rd, SUN)), 70.0) * 0.55;
    float fogW = clamp(1.0 - exp(-uFogDensity * uFogDensity * dist * dist), 0.0, 0.96);
    gl_FragColor = vec4(mix(c, uFogColor, fogW), 1.0);
    return;
  }
  if (mat == 2.0 && abs(n.y) < 0.5) { // apartment facade: floors, windows, balconies
    vec2 g = vec2(along / 2.7, vWorld.y / 3.3);
    vec2 cell = floor(g), f = fract(g);
    float fade = clamp(1.0 - dist / 480.0, 0.0, 1.0);
    float soft = 0.02 + dist * 0.0006;
    float win = smoothstep(0.16, 0.16 + soft, f.x) * (1.0 - smoothstep(0.84 - soft, 0.84, f.x))
              * smoothstep(0.30, 0.30 + soft, f.y) * (1.0 - smoothstep(0.82 - soft, 0.82, f.y));
    float r = hash(cell);
    vec3 glass = mix(vec3(0.16, 0.22, 0.28), uFogColor * 0.85, 0.25 + 0.45 * r);
    glass = mix(glass, vec3(0.95, 0.80, 0.52), step(0.90, r) * 0.6);
    float mull = 1.0 - smoothstep(0.02, 0.05, abs(f.x - 0.5));
    glass = mix(glass, base * 0.9, mull * near);
    vec3 wall = base * (0.93 + 0.10 * noise(vec2(along * 0.4, vWorld.y * 0.12)));
    wall *= 1.0 - 0.18 * (1.0 - smoothstep(0.0, 0.10, f.y));                          // floor slab shadow
    wall = mix(wall, base * 0.72, step(0.55, hash(cell + 7.0)) * step(f.y, 0.30) * step(0.10, f.x) * step(f.x, 0.90) * 0.6); // railings
    base = mix(mix(wall, glass, 0.38), mix(wall, glass, win), fade);
    gloss = win * 0.25 * fade;
  } else if (mat == 3.0) { // leaves: dappled light
    float l = noise(vWorld.xz * 2.6 + vWorld.y * 1.9) * 0.6 + noise(vWorld.xz * 7.0 - vWorld.y * 5.0) * 0.4;
    base *= mix(0.98, 0.66 + 0.68 * l, clamp(1.0 - dist / 130.0, 0.0, 1.0));
    base *= 0.90 + 0.2 * noise(vWorld.xz * 0.05);
    base += vec3(0.05, 0.06, 0.0) * l * near;
  } else if (mat == 4.0) { // soil and grass
    vec2 p = vWorld.xz;
    float big = noise(p * 0.045) * 0.6 + noise(p * 0.16) * 0.4;
    float fine = noise(p * 1.5 + vWorld.y) * 0.5 + noise(p * 5.5) * 0.5;
    base *= 0.80 + 0.40 * big;
    base *= mix(1.0, 0.76 + 0.48 * fine, near);
    base = mix(base, base * vec3(1.16, 1.06, 0.72), smoothstep(0.55, 0.85, big) * 0.6);
  } else if (mat == 5.0) { // weathered concrete
    vec2 p = vec2(along + n.y * vWorld.x, vWorld.y + n.y * vWorld.z);
    float stain = noise(vec2(p.x * 0.9, p.y * 0.18));
    base *= 0.86 + 0.16 * stain + 0.10 * (noise(p * 4.0) - 0.5) * near;
    float joint = 1.0 - smoothstep(0.0, 0.035, abs(fract(p.x / 4.0) - 0.5));
    base *= 1.0 - 0.16 * joint * clamp(1.0 - dist / 110.0, 0.0, 1.0);
  } else if (mat == 6.0) { // asphalt
    vec2 p = vWorld.xz;
    base *= 0.92 + 0.16 * noise(p * 0.22) + (noise(p * 9.0) - 0.5) * 0.30 * near + (hash(floor(p * 38.0)) - 0.5) * 0.16 * clamp(1.0 - dist / 14.0, 0.0, 1.0);
    gloss = 0.10;
  } else if (mat == 8.0) {
    gloss = 0.7;
  }

  float diff = max(0.0, dot(n, SUN));
  vec3 ambient = mix(vec3(0.34, 0.33, 0.30), vec3(0.52, 0.59, 0.68), n.y * 0.5 + 0.5);
  vec3 lit = base * (ambient + vec3(0.78, 0.71, 0.58) * diff);
  if (mat == 3.0) lit += base * vec3(0.30, 0.34, 0.10) * pow(max(0.0, dot(-v, SUN)), 2.0); // light through leaves
  if (gloss > 0.0) {
    vec3 h = normalize(v + SUN);
    float fr = pow(1.0 - max(0.0, dot(n, v)), 4.0);
    lit += vec3(1.0, 0.95, 0.85) * pow(max(0.0, dot(n, h)), 42.0) * gloss * 0.75;
    lit = mix(lit, skyColor(reflect(-v, n)), fr * gloss * 0.55);
  }
  // Gentle contrast curve
  lit = clamp(lit, 0.0, 1.0);
  lit = mix(lit, lit * lit * (3.0 - 2.0 * lit), 0.22);
  lit = mix(vec3(dot(lit, vec3(0.30, 0.59, 0.11))), lit, 0.88);
  float fog = clamp(1.0 - exp(-uFogDensity * uFogDensity * dist * dist), 0.0, 0.96);
  vec3 fogCol = uFogColor + vec3(0.10, 0.07, 0.02) * pow(max(0.0, dot(-v, SUN)), 4.0);
  gl_FragColor = vec4(mix(lit, fogCol, fog), 1.0);
}
`;

// Sky: gradient, sun and drifting clouds on a full-screen triangle
const SKY_VS = `
attribute vec2 aXY;
varying vec2 vXY;
void main() { vXY = aXY; gl_Position = vec4(aXY, 0.999, 1.0); }
`;
const SKY_FS = FS_COMMON + `
varying vec2 vXY;
uniform vec3 uRight;
uniform vec3 uUp;
uniform vec3 uFwd;
uniform vec2 uWind;
void main() {
  vec3 d = normalize(uFwd + uRight * vXY.x + uUp * vXY.y);
  vec3 c = skyColor(d);
  if (d.y > 0.02) {
    vec2 p = d.xz / (d.y + 0.12) * 1.5 + uWind * uTime * 0.0016;
    float n = noise(p) * 0.50 + noise(p * 2.1 + 3.7) * 0.27 + noise(p * 4.3 + 9.1) * 0.15 + noise(p * 9.0) * 0.08;
    float cover = smoothstep(0.50, 0.74, n);
    float shade = smoothstep(0.50, 0.95, n);
    vec3 cloud = mix(vec3(1.0, 0.99, 0.96), uFogColor * 0.90, shade * 0.55);
    c = mix(c, cloud, cover * 0.86 * smoothstep(0.02, 0.22, d.y));
  }
  float s = max(0.0, dot(d, SUN));
  c += vec3(1.0, 0.95, 0.80) * smoothstep(0.9988, 0.9994, s);
  gl_FragColor = vec4(c, 1.0);
}
`;

function linkProgram(gl, vs, fs) {
  const prog = gl.createProgram();
  gl.attachShader(prog, compileShader(gl, gl.VERTEX_SHADER, vs));
  gl.attachShader(prog, compileShader(gl, gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(prog) || 'Program link failed');
  }
  return prog;
}

function compileShader(gl, type, src) {
  const sh = gl.createShader(type);
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    throw new Error(gl.getShaderInfoLog(sh) || 'Shader compile error');
  }
  return sh;
}

export class FengguizuiRenderer {
  constructor(glCanvas, overlayCanvas, minimapCanvas, track) {
    this.glCanvas = glCanvas;
    this.overlayCanvas = overlayCanvas;
    this.overlayCtx = overlayCanvas.getContext('2d');
    this.minimapCanvas = minimapCanvas;
    this.minimapCtx = minimapCanvas.getContext('2d');
    this.track = track;

    this.matProj = createMat4();
    this.matView = createMat4();
    this.matVP = createMat4();
    this.matIdentity = createMat4();
    this.matActor = createMat4();
    this.matBody = createMat4();
    this.matLocal = createMat4();
    this.matPart = createMat4();
    this.camEye = [0, 3, 5];
    this.camTarget = [0, 1, -5];
    this.camInitialized = false;
    this.useFallback2D = false;
    this.quality = 1;
    this.slowFrames = 0;

    try {
      const gl = glCanvas.getContext('webgl', { antialias: true, alpha: false })
        || glCanvas.getContext('experimental-webgl');
      if (!gl) throw new Error('WebGL context unavailable');

      const prog = linkProgram(gl, VS_SRC, FS_SRC);
      gl.useProgram(prog);

      this.gl = gl;
      this.prog = prog;
      this.loc = {
        aPos: gl.getAttribLocation(prog, 'aPos'),
        aNormal: gl.getAttribLocation(prog, 'aNormal'),
        aColor: gl.getAttribLocation(prog, 'aColor'),
        uVP: gl.getUniformLocation(prog, 'uVP'),
        uModel: gl.getUniformLocation(prog, 'uModel'),
        uCamPos: gl.getUniformLocation(prog, 'uCamPos'),
        uFogColor: gl.getUniformLocation(prog, 'uFogColor'),
        uFogDensity: gl.getUniformLocation(prog, 'uFogDensity'),
        uTint: gl.getUniformLocation(prog, 'uTint'),
        uTime: gl.getUniformLocation(prog, 'uTime')
      };
      const sky = linkProgram(gl, SKY_VS, SKY_FS);
      this.sky = { prog: sky, aXY: gl.getAttribLocation(sky, 'aXY'), buffer: gl.createBuffer() };
      for (const u of ['uFogColor', 'uTime', 'uRight', 'uUp', 'uFwd', 'uWind']) this.sky[u] = gl.getUniformLocation(sky, u);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.sky.buffer);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);

      this.actors = buildDynamicActorMeshes(gl);
      this.buildWorld();
    } catch (err) {
      // Seamless 3D-Perspective Canvas2D Fallback if WebGL fails in sandboxed mobile webview!
      console.warn('WebGL fallback to 3D Canvas2D software renderer:', err);
      this.useFallback2D = true;
      this.glCanvas.style.display = 'none';
    }
  }

  buildWorld() {
    const { gl, track } = this;
    if (track.route.zones) {
      this.world = buildRouteWorld(gl, track);
      this.backdropMesh = buildRouteBackdrop(gl, track);
    } else {
      this.world = { chunks: [buildFengguizuiWorldMesh(gl, track)], landmarks: [], turbines: [], steam: [] };
      this.backdropMesh = buildBackdropMesh(gl, track);
    }
  }

  setTrack(track) {
    if (track === this.track) return;
    this.track = track;
    this.camInitialized = false;
    this.streaks = null;
    if (this.useFallback2D) return;
    const old = this.world;
    for (const m of [...old.chunks, ...old.landmarks, this.backdropMesh, this.backdropMesh.plain, old.rotorMesh, old.decalMesh]) if (m) this.gl.deleteBuffer(m.buffer);
    this.buildWorld();
  }

  // Phones that cannot hold about 40 fps render the 3D layer a little softer; text stays sharp
  adaptQuality(dt) {
    this.slowFrames = Math.max(0, this.slowFrames + (dt > 0.026 ? 1 : -1));
    if (this.slowFrames > 50 && this.quality > 0.5) {
      this.quality -= 0.17;
      this.slowFrames = 0;
    }
  }

  resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(300, window.innerWidth || 360);
    const h = Math.max(300, window.innerHeight || 640);
    const glScale = Math.max(1, dpr * this.quality);
    if (!this.useFallback2D && (this.glCanvas.width !== Math.floor(w * glScale) || this.glCanvas.height !== Math.floor(h * glScale))) {
      this.glCanvas.width = Math.floor(w * glScale);
      this.glCanvas.height = Math.floor(h * glScale);
    }
    if (this.overlayCanvas.width !== Math.floor(w * dpr) || this.overlayCanvas.height !== Math.floor(h * dpr)) {
      this.overlayCanvas.width = Math.floor(w * dpr);
      this.overlayCanvas.height = Math.floor(h * dpr);
    }
    this.cssW = w;
    this.cssH = h;
    this.dpr = dpr;
  }

  bindAndDraw(mesh, modelMat, tint = [1, 1, 1]) {
    const { gl, loc } = this;
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.buffer);
    const stride = STRIDE * 4;
    gl.enableVertexAttribArray(loc.aPos);
    gl.vertexAttribPointer(loc.aPos, 3, gl.FLOAT, false, stride, 0);
    gl.enableVertexAttribArray(loc.aNormal);
    gl.vertexAttribPointer(loc.aNormal, 3, gl.FLOAT, false, stride, 12);
    gl.enableVertexAttribArray(loc.aColor);
    gl.vertexAttribPointer(loc.aColor, 4, gl.FLOAT, false, stride, 24);

    gl.uniformMatrix4fv(loc.uModel, false, modelMat);
    gl.uniform3f(loc.uTint, tint[0], tint[1], tint[2]);
    gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
  }

  // Draw a unit mesh (0..1 along y) stretched between two points of the rider's own space
  drawLimb(mesh, p, q, tint) {
    const y = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
    const l = Math.hypot(...y) || 1;
    // z axis = x axis crossed with the limb, so knees and shoes keep facing forward
    const zl = Math.hypot(y[1], y[2]) || 1;
    const z = [0, -y[2] / zl, y[1] / zl];
    const x = [(y[1] * z[2] - y[2] * z[1]) / l, (y[2] * z[0] - y[0] * z[2]) / l, (y[0] * z[1] - y[1] * z[0]) / l];
    this.matLocal.set([...x, 0, ...y, 0, ...z, 0, ...p, 1]);
    mat4Multiply(this.matPart, this.matBody, this.matLocal);
    this.bindAndDraw(mesh, this.matPart, tint);
  }

  // Draw a mesh placed in the rider's space, spun around its x axis and scaled
  drawPart(mesh, x, y, z, spin, scale, tint) {
    const c = Math.cos(spin) * scale, s = Math.sin(spin) * scale;
    this.matLocal.set([scale, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, x, y, z, 1]);
    mat4Multiply(this.matPart, this.matBody, this.matLocal);
    this.bindAndDraw(mesh, this.matPart, tint);
  }

  drawShadow(sample, lat, width, length) {
    const { gl } = this;
    // Pulled towards the side away from the sun and laid on the road
    const x = sample.x + sample.rx * lat - 0.14, z = sample.z + sample.rz * lat - 0.1;
    mat4FromBasis(this.matActor, x, sample.y + 0.05, z, sample.fx, sample.visualSlope, sample.fz, 0, 1);
    for (let k = 0; k < 3; k++) { this.matActor[k] *= width; this.matActor[8 + k] *= length; }
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    this.bindAndDraw(this.actors.shadowMesh, this.matActor);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
  }

  drawCyclist(sample, lat, lean, pedalPhase, torsoMesh, opts = {}) {
    const wx = sample.x + sample.rx * lat;
    const wy = sample.y;
    const wz = sample.z + sample.rz * lat;
    const A = this.actors;
    const standing = (opts.sprinting || opts.turbo) && !opts.wasted;
    const sway = standing ? Math.sin(pedalPhase) * 0.14 : 0;
    const tint = opts.wasted ? [0.55, 0.25, 0.25] : (opts.turbo ? [1.18, 1.05, 0.88] : [1, 1, 1]);
    this.drawShadow(sample, lat, opts.wasted ? 0.95 : 0.42, 1.0);

    mat4FromBasis(this.matBody, wx, wy, wz, sample.fx, sample.visualSlope, sample.fz, lean + sway, 1.0);
    this.bindAndDraw(A.bikeMesh, this.matBody, tint);
    const roll = opts.distance / 0.34;
    this.drawPart(A.wheelMesh, 0, 0.34, -0.52, roll, 1, tint);
    this.drawPart(A.wheelMesh, 0, 0.34, 0.54, roll, 1, tint);

    const lift = standing ? 0.10 : 0;
    const shift = standing ? 0.12 : 0;
    const crank = pedalPhase;
    const feet = [-1, 1].map((side) => {
      const ph = side === -1 ? crank : crank + Math.PI;
      const axle = [side * 0.075, 0.30, -0.04];
      const pedal = [side * 0.105, 0.30 + Math.cos(ph) * 0.17, -0.04 + Math.sin(ph) * 0.17];
      this.drawLimb(A.crankMesh, axle, pedal, tint);
      return pedal;
    });

    // The body stays steadier than the bike when it rocks
    mat4FromBasis(this.matBody, wx + sample.fx * shift, wy + lift, wz + sample.fz * shift, sample.fx, sample.visualSlope, sample.fz, lean * 0.9 + sway * 0.2, 1.0);
    this.bindAndDraw(torsoMesh, this.matBody, tint);

    feet.forEach((pedal, k) => {
      const side = k ? 1 : -1;
      const hip = [side * 0.085, 0.95, -0.19];
      let ankle = [pedal[0], pedal[1] + 0.09 - lift, pedal[2] - 0.05 - shift];
      if (opts.kickTimer > 0 && side === opts.kickSide) {
        const u = Math.sin((opts.kickTimer / 0.36) * Math.PI);
        const aim = [side * 0.92, 0.92, 0.12];
        ankle = ankle.map((v, m) => v + (aim[m] - v) * u);
      }
      // Two-bone IK: knee bends forward
      const T = 0.44, S = 0.44;
      const d = [0, 1, 2].map((m) => ankle[m] - hip[m]);
      const len = Math.hypot(...d) || 1;
      const reach = Math.min(len, T + S - 0.005);
      const h = Math.sqrt(Math.max(0, T * T - reach * reach / 4));
      const fwd = [0, -d[2], d[1]].map((v) => -v / (Math.hypot(d[1], d[2]) || 1));
      const knee = [0, 1, 2].map((m) => hip[m] + d[m] * 0.5 + fwd[m] * h);
      this.drawLimb(A.thighMesh, hip, knee, tint);
      this.drawLimb(A.shinMesh, knee, ankle, tint);
      this.drawPart(A.jointMesh, knee[0], knee[1], knee[2], 0, 0.056, tint);
      this.drawPart(A.shoeMesh, ankle[0], ankle[1] - 0.06, ankle[2] + 0.02, 0.15, 1, tint);
    });

    if (opts.turbo) {
      for (let k = 0; k < 3; k++) {
        const back = 0.95 + k * 0.35, pulse = (1.5 - k * 0.35) * (0.8 + Math.sin(pedalPhase * 3.5 + k * 2) * 0.25);
        mat4FromBasis(this.matActor, wx - sample.fx * back, wy + 0.38 - sample.visualSlope * back, wz - sample.fz * back,
          sample.fx, sample.visualSlope, sample.fz, 0, pulse);
        this.bindAndDraw(A.bottleMesh, this.matActor, [6, 1.1 - k * 0.25, 0.25]);
      }
    }
  }

  drawSky(state, fog, time) {
    const { gl, sky, matView: v } = this;
    const t = Math.tan(this.fov / 2), a = t * this.cssW / this.cssH;
    gl.useProgram(sky.prog);
    gl.disable(gl.DEPTH_TEST);
    gl.bindBuffer(gl.ARRAY_BUFFER, sky.buffer);
    gl.enableVertexAttribArray(sky.aXY);
    gl.vertexAttribPointer(sky.aXY, 2, gl.FLOAT, false, 0, 0);
    gl.uniform3f(sky.uRight, v[0] * a, v[4] * a, v[8] * a);
    gl.uniform3f(sky.uUp, v[1] * t, v[5] * t, v[9] * t);
    gl.uniform3f(sky.uFwd, -v[2], -v[6], -v[10]);
    gl.uniform3f(sky.uFogColor, fog[0], fog[1], fog[2]);
    gl.uniform1f(sky.uTime, time);
    const w = state.wind;
    gl.uniform2f(sky.uWind, w ? -w.wx : -3, w ? -w.wz : 2);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.DEPTH_TEST);
  }

  updateCamera(state, pSample) {
    const p = state.player;
    const px = pSample.x + pSample.rx * p.lat;
    const py = pSample.y;
    const pz = pSample.z + pSample.rz * p.lat;

    const shakeX = state.shake > 0 ? (Math.random() - 0.5) * state.shake * 0.65 : 0;
    const shakeY = state.shake > 0 ? (Math.random() - 0.5) * state.shake * 0.45 : 0;
    let desiredEye, desiredTarget;

    if (state.cameraMode === 'fpv') {
      desiredEye = [
        px + pSample.fx * 0.36 + shakeX,
        py + 1.38 + pSample.visualSlope * 0.36 + shakeY,
        pz + pSample.fz * 0.36
      ];
      desiredTarget = [
        px + pSample.fx * 14.0,
        py + 1.2 + pSample.visualSlope * 14.0,
        pz + pSample.fz * 14.0
      ];
    } else {
      const camDist = 4.6 + Math.min(1.6, p.speed * 0.08) + (p.turboTimer > 0 ? 0.8 : 0);
      desiredEye = [
        px - pSample.fx * camDist + pSample.rx * (p.lean * 0.6) + shakeX,
        py + 2.25 - pSample.visualSlope * (camDist * 0.55) + shakeY,
        pz - pSample.fz * camDist + pSample.rz * (p.lean * 0.6)
      ];
      desiredTarget = [
        px + pSample.fx * 6.5,
        py + 1.15 + pSample.visualSlope * 6.5,
        pz + pSample.fz * 6.5
      ];
    }

    if (!this.camInitialized || state.cameraMode === 'fpv') {
      this.camEye = [...desiredEye];
      this.camTarget = [...desiredTarget];
      this.camInitialized = true;
    } else {
      for (let k = 0; k < 3; k++) {
        this.camEye[k] += (desiredEye[k] - this.camEye[k]) * 0.22;
        this.camTarget[k] += (desiredTarget[k] - this.camTarget[k]) * 0.26;
      }
    }

    const fov = (p.turboTimer > 0 ? 68 : 60) * (Math.PI / 180);
    this.fov = fov;
    mat4Perspective(this.matProj, fov, this.cssW / this.cssH, 0.4, 1600.0);
    mat4LookAt(this.matView, this.camEye, this.camTarget, [0, 1, 0]);
    mat4Multiply(this.matVP, this.matProj, this.matView);
  }

  render(state) {
    this.resize();
    const { track } = this;
    const p = state.player;
    const pSample = sampleTrack(track, p.s);
    this.updateCamera(state, pSample);

    if (this.useFallback2D) {
      this.renderSoftware3DFallback(state, pSample);
      this.render2DOverlay(state, pSample, false);
      this.renderMinimap(state, pSample);
      return;
    }

    const { gl, loc } = this;
    const route = track.route;
    const mist = Math.max(0, (pSample.t - 0.55) / 0.45);
    let fogR = 0.56 + mist * 0.22;
    let fogG = 0.73 + mist * 0.10;
    let fogB = 0.88 - mist * 0.03;
    let fogNear = 0.0058 + mist * 0.0032, fogFar = 0.0011 + mist * 0.0009;
    if (route.fog) {
      [fogR, fogG, fogB] = [1, 2, 3].map((c) => lerpKeys(route.fog, pSample.t, c));
      fogNear = route.fogDensity;
      fogFar = 0.0009;
    }

    gl.viewport(0, 0, this.glCanvas.width, this.glCanvas.height);
    gl.clearColor(fogR, fogG, fogB, 1.0);
    gl.enable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    const time = (performance.now() / 1000) % 3600;
    this.drawSky(state, [fogR, fogG, fogB], time);
    gl.useProgram(this.prog);
    gl.uniform1f(loc.uTime, time);
    gl.uniformMatrix4fv(loc.uVP, false, this.matVP);
    gl.uniform3f(loc.uCamPos, this.camEye[0], this.camEye[1], this.camEye[2]);
    gl.uniform3f(loc.uFogColor, fogR, fogG, fogB);

    // Hazy distant 陽明山 ranges & north-coast sea drawn with lighter fog
    gl.uniform1f(loc.uFogDensity, fogFar);
    if (route.zones) {
      // The horizon travels with the rider and never hides the world in front of it
      mat4FromBasis(this.matActor, pSample.x, pSample.y, pSample.z, 0, 0, 1, 0, 1);
      this.matActor[0] = 1;
      gl.uniform1f(loc.uFogDensity, fogNear);
      this.bindAndDraw(this.backdropMesh.plain, this.matActor);
      gl.uniform1f(loc.uFogDensity, fogFar);
      this.bindAndDraw(this.backdropMesh, this.matActor);
      gl.clear(gl.DEPTH_BUFFER_BIT);
    } else {
      this.bindAndDraw(this.backdropMesh, this.matIdentity);
    }
    const near = (m, range) => m.r === undefined || Math.hypot(m.cx - pSample.x, m.cz - pSample.z) - m.r < range;
    gl.uniform1f(loc.uFogDensity, fogNear);
    for (const m of this.world.chunks) if (near(m, 2.1 / fogNear)) this.bindAndDraw(m, this.matIdentity);
    // Landmarks get thinner haze so the big bridges and towers show up early
    gl.uniform1f(loc.uFogDensity, fogNear * 0.55);
    for (const m of this.world.landmarks) if (near(m, 3 / fogNear)) this.bindAndDraw(m, this.matIdentity);
    if (this.world.decalMesh) {
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      this.bindAndDraw(this.world.decalMesh, this.matIdentity);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }
    for (const t of this.world.turbines) {
      if (Math.hypot(t.x - pSample.x, t.z - pSample.z) > 800) continue;
      const w = state.wind || { wx: 0, wz: 1, speed: 6 };
      mat4FromBasis(this.matActor, t.x, t.y, t.z, -w.wx || 0.01, 0, -w.wz, performance.now() * 0.0016 + t.x, 1);
      this.bindAndDraw(this.world.rotorMesh, this.matActor);
    }
    gl.uniform1f(loc.uFogDensity, fogNear);

    if (state.cameraMode !== 'fpv') {
      this.drawCyclist(pSample, p.lat, p.wastedTimer > 0 ? 1.25 : p.lean, p.pedalPhase, this.actors.playerTorso, {
        sprinting: p.sprinting,
        turbo: p.turboTimer > 0,
        kickTimer: p.kickTimer,
        kickSide: p.kickSide,
        distance: p.s,
        wasted: p.wastedTimer > 0
      });
    }

    for (const r of state.rivals) {
      if (Math.abs(r.s - p.s) > 165) continue;
      const rs = sampleTrack(track, r.s);
      const torso = this.actors.rivalTorsos[r.torsoIdx % this.actors.rivalTorsos.length];
      this.drawCyclist(rs, r.lat, r.koTimer > 0 ? 1.35 : r.lean, r.pedalPhase, torso, {
        wasted: r.koTimer > 0,
        distance: r.s
      });
    }

    for (const sc of state.scooters) {
      const scSample = sampleTrack(track, Math.max(0, Math.min(track.totalLength - 1, sc.s)));
      const wx = scSample.x + scSample.rx * sc.lat;
      const wy = scSample.y;
      const wz = scSample.z + scSample.rz * sc.lat;
      const dirSign = sc.oncoming ? -1 : 1;
      this.drawShadow(scSample, sc.lat, 0.6, 1.25);
      mat4FromBasis(
        this.matActor,
        wx, wy, wz,
        scSample.fx * dirSign,
        scSample.visualSlope * dirSign,
        scSample.fz * dirSign,
        sc.koTimer > 0 ? 1.3 : sc.lean,
        1.08
      );
      this.bindAndDraw(this.actors.scooterMesh, this.matActor, sc.koTimer > 0 ? [0.5, 0.3, 0.3] : [1, 1, 1]);
    }

    const spin = state.elapsed * 2.4;
    for (const c of state.crates) {
      if (!c.active || Math.abs(c.s - p.s) > 135) continue;
      if (state.mode === 'trainer' && c.kind === 'bottle') continue;
      const cs = sampleTrack(track, c.s);
      const wx = cs.x + cs.rx * c.lat;
      const wy = cs.y + 0.15 + Math.sin(state.elapsed * 3.5 + c.s) * 0.14;
      const wz = cs.z + cs.rz * c.lat;
      mat4FromBasis(this.matActor, wx, wy, wz, Math.sin(spin), 0, -Math.cos(spin), 0, 1.15);
      const tint = c.kind === 'turbo' ? [1.25, 0.75, 0.25] : (c.kind === 'bottle' ? [0.45, 0.95, 1.3] : [0.45, 1.25, 0.65]);
      this.bindAndDraw(this.actors.crateMesh, this.matActor, tint);
    }

    for (const b of state.projectiles) {
      const bs = sampleTrack(track, b.s);
      mat4FromBasis(
        this.matActor,
        bs.x + bs.rx * b.lat,
        bs.y + 0.95,
        bs.z + bs.rz * b.lat,
        bs.fx, bs.visualSlope, bs.fz,
        state.elapsed * 10,
        1.15
      );
      this.bindAndDraw(this.actors.bottleMesh, this.matActor, [0.7, 1.1, 1.4]);
    }

    for (const sp of state.sparks) {
      mat4FromBasis(this.matActor, sp.x, sp.y, sp.z, sp.vx, sp.vy, sp.vz, 0, 0.5);
      this.bindAndDraw(this.actors.bottleMesh, this.matActor, sp.color.map((v, k) => v * [7, 2, 1.6][k]));
    }

    this.render2DOverlay(state, pSample, true);
    this.renderMinimap(state, pSample);
  }

  // Software 3D projection fallback so the game still plays in full 3D even if a mobile webview disables WebGL!
  renderSoftware3DFallback(state, pSample) {
    const ctx = this.overlayCtx;
    const { cssW, cssH, dpr, track } = this;
    ctx.save();
    ctx.scale(dpr, dpr);

    // Sky & Yangmingshan Mountain Silhouette
    const sky = ctx.createLinearGradient(0, 0, 0, cssH * 0.6);
    sky.addColorStop(0, '#3b82f6');
    sky.addColorStop(1, '#bae6fd');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, cssW, cssH);
    ctx.fillStyle = '#1e3a29';
    ctx.fillRect(0, cssH * 0.48, cssW, cssH * 0.52);

    const hw = track.roadHalfWidth;
    const startIdx = Math.max(0, Math.floor(state.player.s / track.stepLen) - 3);
    const endIdx = Math.min(track.nodes.length - 2, startIdx + 52);

    // Painter's algorithm from far to near
    for (let i = endIdx; i >= startIdx; i--) {
      const n0 = track.nodes[i], n1 = track.nodes[i + 1];
      const p0L = projectToScreen(this.matVP, n0.x - n0.rx * hw, n0.y, n0.z - n0.rz * hw, cssW, cssH);
      const p0R = projectToScreen(this.matVP, n0.x + n0.rx * hw, n0.y, n0.z + n0.rz * hw, cssW, cssH);
      const p1L = projectToScreen(this.matVP, n1.x - n1.rx * hw, n1.y, n1.z - n1.rz * hw, cssW, cssH);
      const p1R = projectToScreen(this.matVP, n1.x + n1.rx * hw, n1.y, n1.z + n1.rz * hw, cssW, cssH);
      if (!p0L || !p0R || !p1L || !p1R) continue;

      ctx.fillStyle = i % 2 === 0 ? '#334155' : '#293548';
      ctx.beginPath();
      ctx.moveTo(p0L.x, p0L.y); ctx.lineTo(p0R.x, p0R.y);
      ctx.lineTo(p1R.x, p1R.y); ctx.lineTo(p1L.x, p1L.y);
      ctx.closePath();
      ctx.fill();

      const c0 = projectToScreen(this.matVP, n0.x, n0.y + 0.02, n0.z, cssW, cssH);
      const c1 = projectToScreen(this.matVP, n1.x, n1.y + 0.02, n1.z, cssW, cssH);
      if (c0 && c1) {
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = Math.max(1.5, 16 / c0.w);
        ctx.beginPath(); ctx.moveTo(c0.x, c0.y); ctx.lineTo(c1.x, c1.y); ctx.stroke();
      }
    }

    // Draw Cyclists & Scooters in 3D perspective
    const actorsList = [
      ...state.rivals.map((r) => ({ s: r.s, lat: r.lat, col: '#38bdf8', ko: r.koTimer > 0 })),
      ...state.scooters.map((sc) => ({ s: sc.s, lat: sc.lat, col: '#ef4444', ko: sc.koTimer > 0 }))
    ];
    if (state.cameraMode !== 'fpv') {
      actorsList.push({ s: state.player.s, lat: state.player.lat, col: '#f97316', ko: state.player.wastedTimer > 0, isPlayer: true });
    }
    actorsList.sort((a, b) => b.s - a.s);
    for (const a of actorsList) {
      if (Math.abs(a.s - state.player.s) > 150) continue;
      const sn = sampleTrack(track, Math.max(0, Math.min(track.totalLength - 1, a.s)));
      const sp = projectToScreen(this.matVP, sn.x + sn.rx * a.lat, sn.y + 0.8, sn.z + sn.rz * a.lat, cssW, cssH);
      if (!sp) continue;
      const rad = Math.max(6, Math.min(38, 130 / sp.w));
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(sp.x - rad * 0.22, sp.y, rad * 0.44, rad * 1.1);
      ctx.fillStyle = a.ko ? '#64748b' : a.col;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y - rad * 0.2, rad * 0.55, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  render2DOverlay(state, _pSample, clearFirst = true) {
    const ctx = this.overlayCtx;
    const { cssW, cssH, dpr, track } = this;
    ctx.save();
    ctx.scale(dpr, dpr);
    if (clearFirst) ctx.clearRect(0, 0, cssW, cssH);

    const p = state.player;
    this.drawSteam(ctx, state);
    this.drawWind(ctx, state, _pSample);
    if (p.turboTimer > 0 || p.speed > (track.route.zones ? 16 : 11.5)) {
      ctx.strokeStyle = p.turboTimer > 0 ? 'rgba(251, 146, 60, 0.34)' : 'rgba(226, 232, 240, 0.22)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 14; i++) {
        const ang = (i / 14) * Math.PI * 2 + (state.elapsed * 3.1) % 0.5;
        const r0 = Math.min(cssW, cssH) * 0.34;
        const r1 = Math.max(cssW, cssH) * 0.68;
        ctx.beginPath();
        ctx.moveTo(cssW * 0.5 + Math.cos(ang) * r0, cssH * 0.5 + Math.sin(ang) * r0);
        ctx.lineTo(cssW * 0.5 + Math.cos(ang) * r1, cssH * 0.5 + Math.sin(ang) * r1);
        ctx.stroke();
      }
    }

    ctx.textAlign = 'center';
    // Nearest riders get a name tag; farther tags that would overlap are dropped
    const taken = [];
    for (const r of [...state.rivals].sort((a, b) => Math.abs(a.s - p.s) - Math.abs(b.s - p.s))) {
      const dist = Math.abs(r.s - p.s);
      if (dist > 48) continue;
      const rs = sampleTrack(track, r.s);
      const scr = projectToScreen(this.matVP, rs.x + rs.rx * r.lat, rs.y + 1.82, rs.z + rs.rz * r.lat, cssW, cssH);
      if (!scr || scr.x < 10 || scr.x > cssW - 10 || scr.y < 30 || scr.y > cssH - 40) continue;

      const label = state.mode === 'gta'
        ? `${r.name} · ${r.koTimer > 0 ? '倒地(可輾壓!)' : `${r.hp}HP`}`
        : `${r.name} · ${r.wkg.toFixed(1)}W/kg`;

      ctx.font = '600 12px system-ui, -apple-system, sans-serif';
      const tw = ctx.measureText(label).width + 14;
      if (taken.some((t) => Math.abs(t.x - scr.x) < (t.w + tw) / 2 && Math.abs(t.y - scr.y) < 42)) continue;
      taken.push({ x: scr.x, y: scr.y, w: tw });
      ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(scr.x - tw * 0.5, scr.y - 18, tw, 20, 10); else ctx.rect(scr.x - tw * 0.5, scr.y - 18, tw, 20);
      ctx.fill();
      ctx.fillStyle = r.koTimer > 0 ? '#facc15' : '#e2e8f0';
      ctx.fillText(label, scr.x, scr.y - 4);

      if (dist < 11 && r.koTimer <= 0) {
        ctx.font = '500 12px system-ui, -apple-system, sans-serif';
        ctx.fillStyle = '#fde68a';
        ctx.fillText(`「${r.quote}」`, scr.x, scr.y - 24);
      }
    }

    for (const sc of state.scooters) {
      const dist = Math.abs(sc.s - p.s);
      if (dist > 55) continue;
      const ss = sampleTrack(track, Math.max(0, Math.min(track.totalLength - 1, sc.s)));
      const scr = projectToScreen(this.matVP, ss.x + ss.rx * sc.lat, ss.y + 1.85, ss.z + ss.rz * sc.lat, cssW, cssH);
      if (!scr) continue;
      const traffic = track.route.traffic || { oncomingTag: '⚠️ 逆向山道猴！', sameTag: '🛵 改管猴刷卡！' };
      const tag = sc.koTimer > 0 ? '💥 摔車倒地(可輾壓!)' : (sc.oncoming ? traffic.oncomingTag : traffic.sameTag);
      ctx.font = '700 12px system-ui, -apple-system, sans-serif';
      const tw = ctx.measureText(tag).width + 14;
      ctx.fillStyle = sc.koTimer > 0 ? 'rgba(120, 53, 15, 0.88)' : 'rgba(153, 27, 27, 0.86)';
      ctx.fillRect(scr.x - tw * 0.5, scr.y - 18, tw, 20);
      ctx.fillStyle = '#fef08a';
      ctx.fillText(tag, scr.x, scr.y - 4);
    }

    const next = track.landmarks.find((l) => l.kind && l.s > p.s + 4);
    if (next && next.s - p.s < (next.show || 160)) {
      const n = track.nodes[next.i];
      const scr = projectToScreen(this.matVP, n.x, n.y + 7.6, n.z, cssW, cssH);
      if (scr && scr.x > 0 && scr.x < cssW) {
        ctx.font = '700 13px system-ui, -apple-system, sans-serif';
        const tw = ctx.measureText(next.name).width + 18;
        const x = Math.max(tw / 2 + 4, Math.min(cssW - tw / 2 - 4, scr.x));
        // Keep the plate below the HUD panels
        const y = Math.max(cssW < 640 ? 290 : 240, scr.y);
        ctx.fillStyle = 'rgba(4, 107, 71, 0.92)';
        ctx.fillRect(x - tw / 2, y - 20, tw, 24);
        ctx.fillStyle = '#ffffff';
        ctx.fillText(next.name, x, y - 4);
      }
    }

    const endNode = track.nodes[track.nodes.length - 8];
    if (!(next && next.s - p.s < 160) && endNode.s - p.s < 320 && endNode.s - p.s > 0) {
      const scr = projectToScreen(this.matVP, endNode.x, endNode.y + 7.2, endNode.z, cssW, cssH);
      if (scr) {
        const remKm = (endNode.km - _pSample.km).toFixed(track.route.km > 100 ? 0 : 2);
        const txt = `${track.route.finishLabel} ${remKm} km`;
        ctx.font = '700 13px system-ui, -apple-system, sans-serif';
        const tw = ctx.measureText(txt).width + 18;
        ctx.fillStyle = 'rgba(234, 88, 12, 0.9)';
        ctx.fillRect(scr.x - tw * 0.5, scr.y - 20, tw, 24);
        ctx.fillStyle = '#ffffff';
        ctx.fillText(txt, scr.x, scr.y - 4);
      }
    }

    for (const ft of state.floatingTexts) {
      const scr = projectToScreen(this.matVP, ft.x, ft.y, ft.z, cssW, cssH);
      if (!scr) continue;
      ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
      ctx.font = '800 15px system-ui, -apple-system, sans-serif';
      ctx.fillStyle = '#0f172a';
      ctx.fillText(ft.text, scr.x + 1, scr.y + 1);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, scr.x, scr.y);
      ctx.globalAlpha = 1;
    }

    if (state.flashAlpha > 0) {
      ctx.fillStyle = `rgba(255, 255, 255, ${state.flashAlpha})`;
      ctx.fillRect(0, 0, cssW, cssH);
    }

    ctx.restore();
  }

  // Fumarole and hot-spring steam
  drawSteam(ctx, state) {
    if (!this.world) return;
    for (const [x, y, z] of this.world.steam) {
      if (Math.hypot(x - this.camEye[0], z - this.camEye[2]) > 190) continue;
      for (let k = 0; k < 5; k++) {
        const u = ((performance.now() * 0.00028 + k / 5 + x * 0.13) % 1 + 1) % 1;
        const scr = projectToScreen(this.matVP, x + u * 2.5, y + u * 9, z, this.cssW, this.cssH);
        if (!scr || scr.w < 2) continue;
        ctx.fillStyle = `rgba(250, 250, 245, ${0.34 * (1 - u) * Math.min(1, u * 6)})`;
        ctx.beginPath();
        ctx.arc(scr.x, scr.y, (1 + u * 3.2) * this.cssH / scr.w * 0.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Wind streaks drift through the world at the true wind velocity, so riding as fast as a tailwind makes them hang still
  drawWind(ctx, state, sample) {
    const w = state.wind;
    if (!w || w.speed < 1) return;
    const now = performance.now();
    const dt = Math.min(0.05, (now - (this.windTime || now)) / 1000);
    this.windTime = now;
    const spawn = () => {
      const f = 4 + Math.random() * 42, r = (Math.random() - 0.5) * 34;
      return {
        x: sample.x + sample.fx * f + sample.rx * r,
        y: sample.y + 0.4 + Math.random() * 6,
        z: sample.z + sample.fz * f + sample.rz * r,
        life: Math.random() * 1.6
      };
    };
    if (!this.streaks) this.streaks = Array.from({ length: 44 }, spawn);
    const len = 0.1 + w.speed * 0.012;
    ctx.lineCap = 'round';
    this.streaks.forEach((s, i) => {
      s.x += w.wx * dt; s.z += w.wz * dt; s.life -= dt;
      const ahead = (s.x - sample.x) * sample.fx + (s.z - sample.z) * sample.fz;
      if (s.life <= 0 || ahead < -1 || ahead > 60) { this.streaks[i] = spawn(); return; }
      const a = projectToScreen(this.matVP, s.x, s.y, s.z, this.cssW, this.cssH);
      const b = projectToScreen(this.matVP, s.x - w.wx * len, s.y, s.z - w.wz * len, this.cssW, this.cssH);
      if (!a || !b) return;
      ctx.strokeStyle = `rgba(255, 255, 255, ${Math.min(0.62, 0.16 + w.speed * 0.03) * Math.min(1, s.life * 3)})`;
      ctx.lineWidth = Math.max(0.8, Math.min(3, 22 / a.w));
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    });
  }

  renderMinimap(state, pSample) {
    const ctx = this.minimapCtx;
    const w = this.minimapCanvas.width;
    const h = this.minimapCanvas.height;
    const cx = w * 0.5;
    const cy = h * 0.56;
    const scale = w / 210;

    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.5, w * 0.47, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(12, 18, 28, 0.86)';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = state.mode === 'gta' && state.player.wanted > 0
      ? (Math.floor(state.elapsed * 4) % 2 === 0 ? '#ef4444' : '#3b82f6')
      : 'rgba(148, 163, 184, 0.55)';
    ctx.stroke();
    ctx.clip();

    const px = pSample.x + pSample.rx * state.player.lat;
    const pz = pSample.z + pSample.rz * state.player.lat;
    ctx.translate(cx, cy);
    ctx.rotate(-pSample.heading);

    const nodes = this.track.nodes;
    for (let i = 0; i < nodes.length - 1; i += 2) {
      const n0 = nodes[i];
      const n1 = nodes[Math.min(nodes.length - 1, i + 2)];
      if (Math.hypot(n0.x - px, n0.z - pz) > 160) continue;
      ctx.beginPath();
      ctx.moveTo((n0.x - px) * scale, (n0.z - pz) * scale);
      ctx.lineTo((n1.x - px) * scale, (n1.z - pz) * scale);
      ctx.lineWidth = 6.5;
      ctx.strokeStyle = n0.grade > 0.095 ? '#f97316' : '#64748b';
      ctx.lineCap = 'round';
      ctx.stroke();
    }

    const endN = nodes[nodes.length - 8];
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc((endN.x - px) * scale, (endN.z - pz) * scale, 5, 0, Math.PI * 2);
    ctx.fill();

    for (const r of state.rivals) {
      const rs = sampleTrack(this.track, r.s);
      ctx.fillStyle = r.koTimer > 0 ? '#64748b' : '#38bdf8';
      ctx.beginPath();
      ctx.arc((rs.x + rs.rx * r.lat - px) * scale, (rs.z + rs.rz * r.lat - pz) * scale, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }

    for (const sc of state.scooters) {
      const ss = sampleTrack(this.track, Math.max(0, Math.min(this.track.totalLength - 1, sc.s)));
      ctx.fillStyle = '#ef4444';
      ctx.fillRect((ss.x + ss.rx * sc.lat - px) * scale - 3.5, (ss.z + ss.rz * sc.lat - pz) * scale - 3.5, 7, 7);
    }

    ctx.restore();

    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = '#f97316';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -7);
    ctx.lineTo(5.5, 6);
    ctx.lineTo(0, 3);
    ctx.lineTo(-5.5, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    const northAngle = -Math.PI * 0.5 - pSample.heading;
    const nr = w * 0.41;
    const nx = w * 0.5 + Math.cos(northAngle) * nr;
    const ny = h * 0.5 + Math.sin(northAngle) * nr;
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(nx, ny, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('N', nx, ny);
  }
}
