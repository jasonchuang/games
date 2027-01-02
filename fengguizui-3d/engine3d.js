// WebGL 3D Math, Mesh Builder & Fengguizui (楓林橋 -> 風櫃嘴涼亭 -> 陽明山) Track Generator
export function createMat4() {
  const m = new Float32Array(16);
  m[0] = m[5] = m[10] = m[15] = 1;
  return m;
}

export function mat4Perspective(out, fovy, aspect, near, far) {
  const f = 1.0 / Math.tan(fovy / 2);
  out.fill(0);
  out[0] = f / aspect;
  out[5] = f;
  out[10] = (far + near) / (near - far);
  out[11] = -1;
  out[14] = (2 * far * near) / (near - far);
  return out;
}

export function mat4LookAt(out, eye, center, up) {
  let zx = eye[0] - center[0], zy = eye[1] - center[1], zz = eye[2] - center[2];
  let len = Math.hypot(zx, zy, zz) || 1;
  zx /= len; zy /= len; zz /= len;
  let xx = up[1] * zz - up[2] * zy;
  let xy = up[2] * zx - up[0] * zz;
  let xz = up[0] * zy - up[1] * zx;
  len = Math.hypot(xx, xy, xz) || 1;
  xx /= len; xy /= len; xz /= len;
  const yx = zy * xz - zz * xy;
  const yy = zz * xx - zx * xz;
  const yz = zx * xy - zy * xx;
  out[0] = xx; out[1] = yx; out[2] = zx; out[3] = 0;
  out[4] = xy; out[5] = yy; out[6] = zy; out[7] = 0;
  out[8] = xz; out[9] = yz; out[10] = zz; out[11] = 0;
  out[12] = -(xx * eye[0] + xy * eye[1] + xz * eye[2]);
  out[13] = -(yx * eye[0] + yy * eye[1] + yz * eye[2]);
  out[14] = -(zx * eye[0] + zy * eye[1] + zz * eye[2]);
  out[15] = 1;
  return out;
}

export function mat4Multiply(out, a, b) {
  const a00 = a[0], a01 = a[1], a02 = a[2], a03 = a[3];
  const a10 = a[4], a11 = a[5], a12 = a[6], a13 = a[7];
  const a20 = a[8], a21 = a[9], a22 = a[10], a23 = a[11];
  const a30 = a[12], a31 = a[13], a32 = a[14], a33 = a[15];
  for (let i = 0; i < 4; i++) {
    const b0 = b[i * 4], b1 = b[i * 4 + 1], b2 = b[i * 4 + 2], b3 = b[i * 4 + 3];
    out[i * 4] = b0 * a00 + b1 * a10 + b2 * a20 + b3 * a30;
    out[i * 4 + 1] = b0 * a01 + b1 * a11 + b2 * a21 + b3 * a31;
    out[i * 4 + 2] = b0 * a02 + b1 * a12 + b2 * a22 + b3 * a32;
    out[i * 4 + 3] = b0 * a03 + b1 * a13 + b2 * a23 + b3 * a33;
  }
  return out;
}

export function mat4FromBasis(out, ox, oy, oz, fx, fy, fz, roll = 0, scale = 1) {
  let fl = Math.hypot(fx, fy, fz) || 1;
  const F0 = fx / fl, F1 = fy / fl, F2 = fz / fl;
  // R0 = normalize(cross(F, [0,1,0])) = [-F2, 0, F0]
  let rl = Math.hypot(-F2, F0) || 1;
  const R0x = -F2 / rl, R0y = 0, R0z = F0 / rl;
  // U0 = cross(R0, F)
  const U0x = R0y * F2 - R0z * F1;
  const U0y = R0z * F0 - R0x * F2;
  const U0z = R0x * F1 - R0y * F0;

  const c = Math.cos(roll), s = Math.sin(roll);
  const Rx = (R0x * c - U0x * s) * scale;
  const Ry = (R0y * c - U0y * s) * scale;
  const Rz = (R0z * c - U0z * s) * scale;

  const Ux = (R0x * s + U0x * c) * scale;
  const Uy = (R0y * s + U0y * c) * scale;
  const Uz = (R0z * s + U0z * c) * scale;

  out[0] = Rx; out[1] = Ry; out[2] = Rz; out[3] = 0;
  out[4] = Ux; out[5] = Uy; out[6] = Uz; out[7] = 0;
  out[8] = F0 * scale; out[9] = F1 * scale; out[10] = F2 * scale; out[11] = 0;
  out[12] = ox; out[13] = oy; out[14] = oz; out[15] = 1;
  return out;
}

export function projectToScreen(vp, x, y, z, width, height) {
  const cx = vp[0] * x + vp[4] * y + vp[8] * z + vp[12];
  const cy = vp[1] * x + vp[5] * y + vp[9] * z + vp[13];
  const cw = vp[3] * x + vp[7] * y + vp[11] * z + vp[15];
  if (cw <= 0.1) return null;
  const ndcX = cx / cw;
  const ndcY = cy / cw;
  return {
    x: (ndcX * 0.5 + 0.5) * width,
    y: (-ndcY * 0.5 + 0.5) * height,
    w: cw
  };
}

// Surface materials, carried per vertex as an optional 4th colour component. The fragment shader paints the detail.
export const MAT = { PLAIN: 0, WATER: 1, FACADE: 2, LEAF: 3, GROUND: 4, CONCRETE: 5, ASPHALT: 6, SHADOW: 7, GLOSS: 8 };
export const STRIDE = 10; // x,y,z, nx,ny,nz, r,g,b, material

const jitter = (a, b, c) => {
  const s = Math.sin(a * 12.9898 + b * 78.233 + c * 37.719) * 43758.5453;
  return s - Math.floor(s);
};

export class MeshBuilder {
  constructor() {
    this.verts = [];
    this.quadMat = 0; // material for terrain quads whose colour does not name one
  }
  vert(p, n, c) {
    this.verts.push(p[0], p[1], p[2], n[0], n[1], n[2], c[0], c[1], c[2], c[3] || 0);
  }
  addTri(p1, p2, p3, c) {
    const ux = p2[0] - p1[0], uy = p2[1] - p1[1], uz = p2[2] - p1[2];
    const vx = p3[0] - p1[0], vy = p3[1] - p1[1], vz = p3[2] - p1[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz) || 1;
    const n = [nx / len, ny / len, nz / len];
    this.vert(p1, n, c); this.vert(p2, n, c); this.vert(p3, n, c);
  }
  flatQuad(p1, p2, p3, p4, c) {
    this.addTri(p1, p2, p3, c);
    this.addTri(p1, p3, p4, c);
  }
  addQuad(p1, p2, p3, p4, c) {
    this.flatQuad(p1, p2, p3, p4, c[3] === undefined && this.quadMat ? [c[0], c[1], c[2], this.quadMat] : c);
  }
  addBox(cx, cy, cz, sx, sy, sz, c, yaw = 0) {
    const hx = sx * 0.5, hy = sy * 0.5, hz = sz * 0.5;
    const cos = Math.cos(yaw), sin = Math.sin(yaw);
    const pts = [
      [-hx, -hy, -hz], [hx, -hy, -hz], [hx, hy, -hz], [-hx, hy, -hz],
      [-hx, -hy, hz],  [hx, -hy, hz],  [hx, hy, hz],  [-hx, hy, hz]
    ].map(([x, y, z]) => [
      cx + x * cos - z * sin,
      cy + y,
      cz + x * sin + z * cos
    ]);
    this.flatQuad(pts[4], pts[5], pts[6], pts[7], c); // front
    this.flatQuad(pts[1], pts[0], pts[3], pts[2], c); // back
    this.flatQuad(pts[0], pts[4], pts[7], pts[3], c); // left
    this.flatQuad(pts[5], pts[1], pts[2], pts[6], c); // right
    this.flatQuad(pts[3], pts[7], pts[6], pts[2], c); // top
    this.flatQuad(pts[0], pts[1], pts[5], pts[4], c); // bottom
  }
  // Grid of points with shared, smooth normals. rows[i][j] = [x,y,z]; col(i,j) gives the colour.
  addSurface(rows, col, wrap = false) {
    const R = rows.length, C = rows[0].length;
    const at = (i, j) => rows[Math.max(0, Math.min(R - 1, i))][wrap ? (j + C - 1) % (C - 1) : Math.max(0, Math.min(C - 1, j))];
    const normals = rows.map((row, i) => row.map((_, j) => {
      const a = at(i - 1, j), b = at(i + 1, j), c = at(i, j - 1), d = at(i, j + 1);
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
      const vx = d[0] - c[0], vy = d[1] - c[1], vz = d[2] - c[2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const l = Math.hypot(nx, ny, nz) || 1;
      return [nx / l, ny / l, nz / l];
    }));
    const put = (i, j) => this.vert(rows[i][j], normals[i][j], col(i, j));
    for (let i = 0; i < R - 1; i++) for (let j = 0; j < C - 1; j++) {
      put(i, j); put(i, j + 1); put(i + 1, j + 1);
      put(i, j); put(i + 1, j + 1); put(i + 1, j);
    }
  }
  // Smooth ball. rough > 0 makes an organic, leafy outline; shade darkens the underside.
  addEllipsoid(cx, cy, cz, rx, ry, rz, c, segs = 10, rings = 6, rough = 0, shade = 0) {
    const point = (i, j) => {
      const v = (i / rings) * Math.PI, u = ((j % segs) / segs) * Math.PI * 2;
      const n = [Math.sin(v) * Math.cos(u), Math.cos(v), Math.sin(v) * Math.sin(u)];
      const k = rough && i > 0 && i < rings ? 1 + (jitter(i + cx, (j % segs) + cz, cy) - 0.5) * rough : 1;
      const t = 1 - shade * (1 - n[1]) * 0.5;
      const l = Math.hypot(n[0] / rx, n[1] / ry, n[2] / rz) || 1;
      return [
        [cx + n[0] * rx * k, cy + n[1] * ry * k, cz + n[2] * rz * k],
        [n[0] / rx / l, n[1] / ry / l, n[2] / rz / l],
        [c[0] * t, c[1] * t, c[2] * t, c[3]]
      ];
    };
    for (let i = 0; i < rings; i++) for (let j = 0; j < segs; j++) {
      const a = point(i, j), b = point(i, j + 1), d = point(i + 1, j + 1), e = point(i + 1, j);
      if (i > 0) { this.vert(...a); this.vert(...b); this.vert(...d); }
      if (i < rings - 1) { this.vert(...a); this.vert(...d); this.vert(...e); }
    }
  }
  // Smooth round tube between two points, optionally tapered and with rounded ends
  addTube(p, q, r0, r1, c, segs = 8, caps = false) {
    const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
    const len = Math.hypot(...d) || 1;
    const f = d.map((v) => v / len);
    const up = Math.abs(f[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    let a = [f[1] * up[2] - f[2] * up[1], f[2] * up[0] - f[0] * up[2], f[0] * up[1] - f[1] * up[0]];
    const al = Math.hypot(...a);
    a = a.map((v) => v / al);
    const b = [f[1] * a[2] - f[2] * a[1], f[2] * a[0] - f[0] * a[2], f[0] * a[1] - f[1] * a[0]];
    const ring = (o, r, k) => {
      const t = (k / segs) * Math.PI * 2, x = Math.cos(t), y = Math.sin(t);
      const n = [0, 1, 2].map((m) => a[m] * x + b[m] * y);
      return [[0, 1, 2].map((m) => o[m] + n[m] * r), n];
    };
    for (let k = 0; k < segs; k++) {
      const [p0, n0] = ring(p, r0, k), [p1, n1] = ring(p, r0, k + 1);
      const [q0] = ring(q, r1, k), [q1] = ring(q, r1, k + 1);
      this.vert(p0, n0, c); this.vert(p1, n1, c); this.vert(q1, n1, c);
      this.vert(p0, n0, c); this.vert(q1, n1, c); this.vert(q0, n0, c);
    }
    if (caps) {
      this.addEllipsoid(p[0], p[1], p[2], r0, r0, r0, c, segs, 4);
      this.addEllipsoid(q[0], q[1], q[2], r1, r1, r1, c, segs, 4);
    }
  }
  // Ring standing in the y-z plane, like a wheel seen from the side
  addTorus(cx, cy, cz, R, r, c, segs = 28, sides = 7, squash = 1) {
    const point = (i, j) => {
      const u = (i / segs) * Math.PI * 2, v = (j / sides) * Math.PI * 2;
      const k = R + Math.cos(v) * r;
      return [
        [cx + Math.sin(v) * r * squash, cy + Math.cos(u) * k, cz + Math.sin(u) * k],
        [Math.sin(v), Math.cos(v) * Math.cos(u), Math.cos(v) * Math.sin(u)], c
      ];
    };
    for (let i = 0; i < segs; i++) for (let j = 0; j < sides; j++) {
      const a = point(i, j), b = point(i + 1, j), d = point(i + 1, j + 1), e = point(i, j + 1);
      this.vert(...a); this.vert(...b); this.vert(...d);
      this.vert(...a); this.vert(...d); this.vert(...e);
    }
  }
  addCone(cx, cy, cz, radius, height, segs, c) {
    const top = [cx, cy + height, cz];
    const l = Math.hypot(radius, height), ny = radius / l, nr = height / l;
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2;
      const a1 = ((i + 1) / segs) * Math.PI * 2;
      const p0 = [cx + Math.cos(a0) * radius, cy, cz + Math.sin(a0) * radius];
      const p1 = [cx + Math.cos(a1) * radius, cy, cz + Math.sin(a1) * radius];
      if (segs < 7) { this.addTri(p0, top, p1, c); continue; }
      const n = (a) => [Math.cos(a) * nr, ny, Math.sin(a) * nr];
      this.vert(p0, n(a0), c); this.vert(top, n((a0 + a1) / 2), c); this.vert(p1, n(a1), c);
    }
  }
  addCylinder(cx, cy, cz, rTop, rBot, height, segs, c) {
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2;
      const a1 = ((i + 1) / segs) * Math.PI * 2;
      const c0 = Math.cos(a0), s0 = Math.sin(a0);
      const c1 = Math.cos(a1), s1 = Math.sin(a1);
      const b0 = [cx + c0 * rBot, cy, cz + s0 * rBot];
      const b1 = [cx + c1 * rBot, cy, cz + s1 * rBot];
      const t0 = [cx + c0 * rTop, cy + height, cz + s0 * rTop];
      const t1 = [cx + c1 * rTop, cy + height, cz + s1 * rTop];
      if (segs < 7) {
        this.flatQuad(b0, b1, t1, t0, c);
      } else {
        const ny = (rBot - rTop) / (Math.hypot(height, rBot - rTop) || 1);
        const n0 = [c0, ny, s0], n1 = [c1, ny, s1];
        this.vert(b0, n0, c); this.vert(b1, n1, c); this.vert(t1, n1, c);
        this.vert(b0, n0, c); this.vert(t1, n1, c); this.vert(t0, n0, c);
      }
      this.addTri([cx, cy + height, cz], t0, t1, c);
    }
  }
  upload(gl) {
    const data = new Float32Array(this.verts);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    return { buffer: buf, count: this.verts.length / STRIDE };
  }
}

// Ridge line of mountains around a centre, between two compass bearings, with slopes that catch the light
export function addMountainRange(mb, cx, cz, base, degA, degB, dist, hMin, hMax, c, seed = 0) {
  const cols = Math.max(12, Math.round(Math.abs(degB - degA) / 1.5)), ROWS = 7;
  const wave = (d, k) => Math.sin(d * 0.055 * k + seed * 1.7) * 0.5 + Math.sin(d * 0.131 * k + seed * 3.1) * 0.3 + Math.sin(d * 0.317 * k + seed) * 0.2;
  const rows = [];
  for (let i = 0; i <= ROWS; i++) {
    const v = i / ROWS, row = [];
    for (let j = 0; j <= cols; j++) {
      const deg = degA + (degB - degA) * j / cols;
      const edge = degB - degA >= 360 ? 1 : Math.min(1, Math.min(j, cols - j) / (cols * 0.14));
      const ridge = hMin + (hMax - hMin) * (0.5 + 0.5 * wave(deg, 1));
      const spur = Math.sin(deg * 0.9 + seed + v * 1.5) * 26 * Math.sin(v * Math.PI);
      const r = dist - (1 - v) * (hMax * 1.15) + spur;
      const h = ridge * Math.pow(v, 1.25) * edge + wave(deg * 3 + v * 40, 1.3) * 7 * v;
      const a = deg * Math.PI / 180;
      row.push([cx + Math.sin(a) * r, base + h, cz - Math.cos(a) * r]);
    }
    rows.push(row);
  }
  mb.addSurface(rows, (i) => {
    const k = 0.82 + 0.26 * (i / ROWS);
    return [c[0] * k, c[1] * k, c[2] * k, MAT.LEAF];
  });
}

// Generate authentic Fengguizui -> Yangmingshan spline (1600m physical 3D track representing 6.1km climb, 175m -> 600m elevation)
export function generateFengguizuiTrack() {
  const N = 420;
  const stepLen = 4.0; // 1680m physical 3D spline -> 6.1km display scale
  const nodes = [];
  let x = 0, y = 0, z = 0, heading = 0;

  for (let i = 0; i <= N; i++) {
    const t = i / N; // 0..1 (0.0 km Fenglin Bridge -> 6.1 km Fengguizui Pavilion)
    // Curvature profile: winding mountain stream -> dramatic hairpins -> ridge S-curves
    let turnRate = 0;
    if (t < 0.16) {
      turnRate = Math.sin(t * 28) * 0.025;
    } else if (t < 0.30) {
      // Hairpin 1 & 2 (萬溪髮夾彎)
      turnRate = Math.sin((t - 0.16) * 45) * 0.072;
    } else if (t < 0.48) {
      // Forest winding section
      turnRate = Math.cos((t - 0.30) * 32) * 0.038;
    } else if (t < 0.68) {
      // Steep Switchbacks (連續陡坡髮夾彎)
      turnRate = Math.sin((t - 0.48) * 52) * 0.082;
    } else if (t < 0.86) {
      // Final steep wall before summit (藍鵲咖啡魔王坡)
      turnRate = Math.cos((t - 0.68) * 42) * 0.058;
    } else {
      // Summit ridge approach to Fengguizui Pavilion
      turnRate = Math.sin((t - 0.86) * 20) * 0.02;
    }

    // Authentic Fengguizui Grade (%) profile: avg ~7%, peaks at 13.2%
    let grade = 0.045;
    if (t < 0.15) grade = 0.042 + Math.sin(t * 20) * 0.012;
    else if (t < 0.35) grade = 0.072 + Math.sin(t * 35) * 0.022;
    else if (t < 0.50) grade = 0.038 + Math.cos(t * 25) * 0.012; // brief recovery
    else if (t < 0.72) grade = 0.085 + Math.sin(t * 40) * 0.025;
    else if (t < 0.88) grade = 0.108 + Math.sin((t - 0.72) * 38) * 0.026; // 13.4% wall!
    else if (t < 0.96) grade = 0.055;
    else grade = 0.015; // summit plateau

    // Exaggerate visual 3D vertical climb slightly (1.45x) so 10% slopes look genuinely steep in perspective!
    const visualSlope = grade * 1.45;
    const fx = Math.sin(heading);
    const fz = -Math.cos(heading);
    const rx = Math.cos(heading);
    const rz = Math.sin(heading);

    nodes.push({
      s: i * stepLen,
      t,
      x, y, z,
      heading,
      fx,
      fz,
      rx,
      rz,
      grade, // e.g. 0.08 = 8.0%
      visualSlope,
      turnRate,
      elev: 175 + t * 425 // 175m Fenglin Bridge -> 600m Fengguizui Pavilion
    });

    heading += turnRate;
    x += Math.sin(heading) * stepLen;
    z += -Math.cos(heading) * stepLen;
    y += visualSlope * stepLen;
  }

  return {
    nodes,
    stepLen,
    totalLength: N * stepLen,
    roadHalfWidth: 4.6,
    landmarks: [
      { t: 0.01, name: '楓林橋起點 (0.0K · 175m)' },
      { t: 0.22, name: '萬溪一號髮夾彎 (1.3K)' },
      { t: 0.42, name: '香樟林蔭緩坡段 (2.6K)' },
      { t: 0.60, name: '聖人橋連續陡彎 (3.7K)' },
      { t: 0.78, name: '最後魔王牆 13% (4.8K)' },
      { t: 0.97, name: '風櫃嘴涼亭 KOM 終點 (6.1K · 600m)' }
    ]
  };
}
