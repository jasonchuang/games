// Bulletproof WebGL 3D + Automatic 3D-Perspective Canvas2D Fallback Renderer, 2D Labels & GTA Radar Minimap
import {
  createMat4,
  mat4Perspective,
  mat4LookAt,
  mat4Multiply,
  mat4FromBasis,
  projectToScreen
} from './engine3d.js';
import { buildFengguizuiWorldMesh, buildDynamicActorMeshes, buildBackdropMesh } from './world3d.js';
import { sampleTrack } from './gameplay.js';

// Both shaders explicitly declare identical precision mediump float & avoid mat3(mat4) for 100% iOS/Android WebGL 1.0 compatibility!
const VS_SRC = `
precision mediump float;
attribute vec3 aPos;
attribute vec3 aNormal;
attribute vec3 aColor;
uniform mat4 uVP;
uniform mat4 uModel;
uniform vec3 uCamPos;
varying vec3 vColor;
varying vec3 vNormal;
varying float vDist;
void main() {
  vec4 wp = uModel * vec4(aPos, 1.0);
  gl_Position = uVP * wp;
  vNormal = (uModel * vec4(aNormal, 0.0)).xyz;
  vColor = aColor;
  vDist = length(wp.xyz - uCamPos);
}
`;

const FS_SRC = `
precision mediump float;
varying vec3 vColor;
varying vec3 vNormal;
varying float vDist;
uniform vec3 uFogColor;
uniform float uFogDensity;
uniform vec3 uTint;
void main() {
  vec3 n = normalize(vNormal + vec3(0.0, 0.0001, 0.0));
  if (!gl_FrontFacing) n = -n;
  vec3 sunDir = normalize(vec3(0.45, 0.82, 0.35));
  float diff = max(0.0, dot(n, sunDir));
  float hemi = 0.54 + 0.22 * n.y;
  vec3 lit = (vColor * uTint) * (hemi + diff * 0.58);
  float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * vDist * vDist);
  fogFactor = clamp(fogFactor, 0.0, 0.94);
  gl_FragColor = vec4(mix(lit, uFogColor, fogFactor), 1.0);
}
`;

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
    this.camEye = [0, 3, 5];
    this.camTarget = [0, 1, -5];
    this.camInitialized = false;
    this.useFallback2D = false;

    try {
      const gl = glCanvas.getContext('webgl', { antialias: true, alpha: false })
        || glCanvas.getContext('experimental-webgl');
      if (!gl) throw new Error('WebGL context unavailable');

      const prog = gl.createProgram();
      gl.attachShader(prog, compileShader(gl, gl.VERTEX_SHADER, VS_SRC));
      gl.attachShader(prog, compileShader(gl, gl.FRAGMENT_SHADER, FS_SRC));
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
        throw new Error(gl.getProgramInfoLog(prog) || 'Program link failed');
      }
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
        uTint: gl.getUniformLocation(prog, 'uTint')
      };

      this.worldMesh = buildFengguizuiWorldMesh(gl, track);
      this.backdropMesh = buildBackdropMesh(gl, track);
      this.actors = buildDynamicActorMeshes(gl);
    } catch (err) {
      // Seamless 3D-Perspective Canvas2D Fallback if WebGL fails in sandboxed mobile webview!
      console.warn('WebGL fallback to 3D Canvas2D software renderer:', err);
      this.useFallback2D = true;
      this.glCanvas.style.display = 'none';
    }
  }

  resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(300, window.innerWidth || 360);
    const h = Math.max(300, window.innerHeight || 640);
    if (!this.useFallback2D && (this.glCanvas.width !== Math.floor(w * dpr) || this.glCanvas.height !== Math.floor(h * dpr))) {
      this.glCanvas.width = Math.floor(w * dpr);
      this.glCanvas.height = Math.floor(h * dpr);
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
    const stride = 9 * 4;
    gl.enableVertexAttribArray(loc.aPos);
    gl.vertexAttribPointer(loc.aPos, 3, gl.FLOAT, false, stride, 0);
    gl.enableVertexAttribArray(loc.aNormal);
    gl.vertexAttribPointer(loc.aNormal, 3, gl.FLOAT, false, stride, 12);
    gl.enableVertexAttribArray(loc.aColor);
    gl.vertexAttribPointer(loc.aColor, 3, gl.FLOAT, false, stride, 24);

    gl.uniformMatrix4fv(loc.uModel, false, modelMat);
    gl.uniform3f(loc.uTint, tint[0], tint[1], tint[2]);
    gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
  }

  drawCyclist(sample, lat, lean, pedalPhase, torsoMesh, opts = {}) {
    const wx = sample.x + sample.rx * lat;
    const wy = sample.y;
    const wz = sample.z + sample.rz * lat;
    const standing = opts.sprinting || opts.turbo;
    const sway = standing ? Math.sin(pedalPhase) * 0.14 : 0;
    const totalRoll = lean + sway;
    const tint = opts.wasted ? [0.55, 0.25, 0.25] : (opts.turbo ? [1.18, 1.05, 0.88] : [1, 1, 1]);

    mat4FromBasis(this.matActor, wx, wy, wz, sample.fx, sample.visualSlope, sample.fz, totalRoll, 1.0);
    this.bindAndDraw(this.actors.bikeMesh, this.matActor, tint);

    const torsoLift = standing ? 0.09 : 0;
    mat4FromBasis(this.matActor, wx, wy + torsoLift, wz, sample.fx, sample.visualSlope, sample.fz, lean * 0.82, 1.0);
    this.bindAndDraw(torsoMesh, this.matActor, tint);

    for (const side of [-1, 1]) {
      const phase = side === -1 ? pedalPhase : pedalPhase + Math.PI;
      let lx = side * 0.14;
      let ly = 0.75 + Math.sin(phase) * 0.13 + torsoLift * 0.6;
      let lz = -0.08 + Math.cos(phase) * 0.14;
      let legRoll = lean;

      if (opts.kickTimer > 0 && side === opts.kickSide) {
        const k = Math.sin((opts.kickTimer / 0.36) * Math.PI);
        lx = side * (0.18 + k * 0.68);
        ly = 0.86 + k * 0.16;
        lz = 0.14;
        legRoll = lean - side * k * 1.15;
      }

      const lxWorld = wx + sample.rx * lx + sample.fx * lz;
      const lyWorld = wy + ly + sample.visualSlope * lz;
      const lzWorld = wz + sample.rz * lx + sample.fz * lz;
      mat4FromBasis(this.matActor, lxWorld, lyWorld, lzWorld, sample.fx, sample.visualSlope, sample.fz, legRoll, 1.0);
      this.bindAndDraw(this.actors.legMesh, this.matActor, tint);
    }

    if (opts.turbo) {
      const pulse = 0.75 + Math.sin(pedalPhase * 3.5) * 0.3;
      const fxW = wx - sample.fx * 0.85;
      const fyW = wy + 0.38 - sample.visualSlope * 0.85;
      const fzW = wz - sample.fz * 0.85;
      mat4FromBasis(this.matActor, fxW, fyW, fzW, sample.fx, sample.visualSlope, sample.fz, 0, pulse);
      this.bindAndDraw(this.actors.bottleMesh, this.matActor, [2.2, 0.95, 0.25]);
    }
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
    const mist = Math.max(0, (pSample.t - 0.55) / 0.45);
    const fogR = 0.56 + mist * 0.22;
    const fogG = 0.73 + mist * 0.10;
    const fogB = 0.88 - mist * 0.03;

    gl.viewport(0, 0, this.glCanvas.width, this.glCanvas.height);
    gl.clearColor(fogR, fogG, fogB, 1.0);
    gl.enable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    gl.useProgram(this.prog);
    gl.uniformMatrix4fv(loc.uVP, false, this.matVP);
    gl.uniform3f(loc.uCamPos, this.camEye[0], this.camEye[1], this.camEye[2]);
    gl.uniform3f(loc.uFogColor, fogR, fogG, fogB);
    gl.uniform1f(loc.uFogDensity, 0.0068 + mist * 0.0055);

    // Hazy distant 陽明山 ranges & north-coast sea drawn with lighter fog
    gl.uniform1f(loc.uFogDensity, 0.0011 + mist * 0.0009);
    this.bindAndDraw(this.backdropMesh, this.matIdentity);
    gl.uniform1f(loc.uFogDensity, 0.0068 + mist * 0.0055);
    this.bindAndDraw(this.worldMesh, this.matIdentity);

    if (state.cameraMode !== 'fpv') {
      this.drawCyclist(pSample, p.lat, p.wastedTimer > 0 ? 1.25 : p.lean, p.pedalPhase, this.actors.playerTorso, {
        sprinting: p.sprinting,
        turbo: p.turboTimer > 0,
        kickTimer: p.kickTimer,
        kickSide: p.kickSide,
        wasted: p.wastedTimer > 0
      });
    }

    for (const r of state.rivals) {
      if (Math.abs(r.s - p.s) > 165) continue;
      const rs = sampleTrack(track, r.s);
      const torso = this.actors.rivalTorsos[r.torsoIdx % this.actors.rivalTorsos.length];
      this.drawCyclist(rs, r.lat, r.koTimer > 0 ? 1.35 : r.lean, r.pedalPhase, torso, {
        wasted: r.koTimer > 0
      });
    }

    for (const sc of state.scooters) {
      const scSample = sampleTrack(track, Math.max(0, Math.min(track.totalLength - 1, sc.s)));
      const wx = scSample.x + scSample.rx * sc.lat;
      const wy = scSample.y;
      const wz = scSample.z + scSample.rz * sc.lat;
      const dirSign = sc.oncoming ? -1 : 1;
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
      mat4FromBasis(this.matActor, wx, wy, wz, Math.sin(spin), 0, -Math.cos(spin), 0, 0.85);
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
      mat4FromBasis(this.matActor, sp.x, sp.y, sp.z, 0, 0, -1, 0, 0.36);
      this.bindAndDraw(this.actors.bottleMesh, this.matActor, sp.color.map((v) => v * 1.6));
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
    if (p.turboTimer > 0 || p.speed > 11.5) {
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
    for (const r of state.rivals) {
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
      ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
      ctx.fillRect(scr.x - tw * 0.5, scr.y - 18, tw, 20);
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
      const tag = sc.koTimer > 0 ? '💥 摔車倒地(可輾壓!)' : (sc.oncoming ? '⚠️ 逆向山道猴！' : '🛵 改管猴刷卡！');
      ctx.font = '700 12px system-ui, -apple-system, sans-serif';
      const tw = ctx.measureText(tag).width + 14;
      ctx.fillStyle = sc.koTimer > 0 ? 'rgba(120, 53, 15, 0.88)' : 'rgba(153, 27, 27, 0.86)';
      ctx.fillRect(scr.x - tw * 0.5, scr.y - 18, tw, 20);
      ctx.fillStyle = '#fef08a';
      ctx.fillText(tag, scr.x, scr.y - 4);
    }

    const endNode = track.nodes[track.nodes.length - 8];
    if (endNode.s - p.s < 320 && endNode.s - p.s > 0) {
      const scr = projectToScreen(this.matVP, endNode.x, endNode.y + 7.2, endNode.z, cssW, cssH);
      if (scr) {
        const remKm = (((endNode.s - p.s) / track.totalLength) * 6.1).toFixed(2);
        const txt = `⛩️ 風櫃嘴涼亭 ${remKm} km`;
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
