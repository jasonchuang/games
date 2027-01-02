// Scenery for the catalogue routes: roadside zones, landmarks and a backdrop that travels with the rider.
// The world is split into chunks so phones only draw what is near.
import { MeshBuilder, MAT, STRIDE, addMountainRange } from './engine3d.js';
import {
  addTree, addTreeFern, addBroadleaf, addBambooClump, addSilverGrass, addBuffalo, hash01
} from './world3d.js';

const CHUNK = 32;
const CONCRETE = [0.66, 0.67, 0.68, MAT.CONCRETE];
const DARK = [0.36, 0.38, 0.41];
const WHITE = [0.94, 0.95, 0.96, 0];
const WATER = [0.20, 0.38, 0.42, MAT.WATER];
const SEA = [0.07, 0.32, 0.46, MAT.WATER];
const GRASS = [0.36, 0.47, 0.25];
const FOREST = [0.15, 0.36, 0.19];

// Round beam between two points, for cables, arches and blades. Thin ones need fewer sides.
function beam(mb, p, q, w, c) {
  mb.addTube(p, q, w / 2, w / 2, c, w < 0.5 ? 4 : 9);
}

// Drawing frame at a track node: lat = metres to the right, up, fwd = metres ahead
function frame(mb, n) {
  const at = (lat, up = 0, fwd = 0) => [n.x + n.rx * lat + n.fx * fwd, n.y + up, n.z + n.rz * lat + n.fz * fwd];
  const f = {
    n, at, mb,
    // Shadow a bridge drops on the path
    shade(fwd, len) {
      const c = (v) => [v, 0, 0, MAT.SHADOW], up = [0, 1, 0];
      const v = (a, z, k) => f.decals.vert([...at(a, 0.045, z)], up, c(k));
      for (const [z0, z1, k0, k1] of [[fwd - len / 2 - 2, fwd - len / 2, 0, 0.42], [fwd - len / 2, fwd + len / 2, 0.42, 0.42], [fwd + len / 2, fwd + len / 2 + 2, 0.42, 0]]) {
        v(-f.hw - 1, z0, k0); v(f.hw + 1, z0, k0); v(f.hw + 1, z1, k1);
        v(-f.hw - 1, z0, k0); v(f.hw + 1, z1, k1); v(-f.hw - 1, z1, k1);
      }
    },
    box(lat, up, fwd, sx, sy, sz, c, yaw = 0) {
      const p = at(lat, up, fwd);
      mb.addBox(p[0], p[1], p[2], sx, sy, sz, c, n.heading + yaw);
    },
    beam(a, b, w, c, caps) { if (caps) mb.addTube(at(...a), at(...b), w / 2, w / 2, c, 9, true); else beam(mb, at(...a), at(...b), w, c); },
    cyl(lat, up, fwd, rt, rb, h, seg, c) { const p = at(lat, up, fwd); mb.addCylinder(p[0], p[1], p[2], rt, rb, h, seg, c); },
    cone(lat, up, fwd, r, h, seg, c) { const p = at(lat, up, fwd); mb.addCone(p[0], p[1], p[2], r, h, seg, c); }
  };
  return f;
}

// Windows, floor lines and balconies are painted by the facade material
function building(f, lat, base, fwd, w, h, d, seed) {
  const tones = [[0.80, 0.74, 0.66], [0.68, 0.71, 0.75], [0.84, 0.79, 0.73], [0.66, 0.55, 0.48], [0.76, 0.80, 0.81], [0.78, 0.66, 0.58]];
  const t = tones[Math.floor(hash01(seed + 3) * tones.length)];
  const c = [...t, MAT.FACADE], trim = t.map((v) => v * 0.82);
  const split = hash01(seed + 12);
  f.box(lat, base + h / 2, fwd, w, h, d, c);
  f.box(lat, base + h + 0.2, fwd, w + 0.5, 0.7, d + 0.5, trim);
  f.box(lat, base + 3.4, fwd, w + 0.7, 0.35, d + 0.7, trim);
  // Every block gets its own massing: a stepped top, a stair tower or a side wing
  if (split < 0.35) {
    f.box(lat, base + h + 2.6, fwd, w * 0.62, 4.6, d * 0.62, c);
    f.box(lat, base + h + 5, fwd, w * 0.68, 0.4, d * 0.68, trim);
  } else if (split < 0.7) {
    f.box(lat + w * 0.28, base + h * 0.5 + 1.8, fwd - d * 0.32, w * 0.5, h + 3.6, d * 0.45, c);
  } else {
    f.box(lat, base + h * 0.34, fwd + d * 0.5, w * 0.8, h * 0.68, d * 0.5, c);
  }
  // Stainless water towers, very Taiwan
  const steel = [0.80, 0.84, 0.88, MAT.GLOSS];
  for (let k = 0; k < 2; k++) f.cyl(lat - w * 0.3 + k * 2.1, base + h + 0.5, fwd + d * 0.28, 0.8, 0.8, 2, 10, steel);
}

// Hills squeezed between two stretches of road stay low instead of ending in a cliff
const hillTop = (r) => 10 + r * 0.14 + Math.max(0, r - 18) * 0.6;

// ---- Roadside zones -----------------------------------------------------------------------------
function paveRoad(mb, track, i) {
  const n0 = track.nodes[i], n1 = track.nodes[i + 1];
  const hw = track.roadHalfWidth;
  const pt = (n, lat, dy = 0) => [n.x + n.rx * lat, n.y + dy, n.z + n.rz * lat];
  const strip = (a, b, dy, c) => mb.addQuad(pt(n0, a, dy), pt(n0, b, dy), pt(n1, b, dy), pt(n1, a, dy), c);
  const style = track.route.roadStyle;
  const deck = zoneAt(track, n0.km).left === 'deck';
  strip(-hw, hw, 0, style === 'bikeway' ? [0.30, 0.31, 0.33, MAT.ASPHALT] : [0.19, 0.21, 0.24, MAT.ASPHALT]);
  strip(-hw - 1.2, -hw, -0.04, deck ? CONCRETE : [0.36, 0.40, 0.32]);
  strip(hw, hw + 1.2, -0.04, deck ? CONCRETE : [0.36, 0.40, 0.32]);
  strip(-hw + 0.2, -hw + 0.36, 0.02, WHITE);
  strip(hw - 0.36, hw - 0.2, 0.02, WHITE);
  const yellow = [0.95, 0.75, 0.12, 0];
  if (style === 'mountain') {
    strip(-0.16, -0.05, 0.022, yellow);
    strip(0.05, 0.16, 0.022, yellow);
  } else if (i % 3 !== 2) {
    strip(-0.07, 0.07, 0.022, style === 'bikeway' ? yellow : WHITE);
  }
}

// How far side geometry may reach before it would fold over the inside of a bend or another stretch of road
function sideReach(track, i, sgn, want) {
  const { nodes } = track;
  let reach = want;
  const turn = nodes[i].turnSmooth;
  if (turn * sgn > 0.001) reach = Math.min(reach, 0.85 * track.stepLen / (turn * sgn));
  const n = nodes[i];
  for (let j = 0; j < nodes.length; j += 3) {
    if (Math.abs(j - i) < 25) continue;
    const dx = nodes[j].x - n.x, dz = nodes[j].z - n.z;
    const side = (dx * n.rx + dz * n.rz) * sgn;
    const d = Math.hypot(dx, dz);
    if (side > d * 0.3) reach = Math.min(reach, d * 0.48);
  }
  return Math.max(track.roadHalfWidth + 7, reach);
}

const ZONES = {
  // Steep hillside with retaining wall
  mountain(c) {
    const { i, hw, f, strip, reach, rnd, mb } = c;
    const wall = i % 20 < 12;
    const r = reach(46);
    if (wall) {
      strip(hw + 0.9, 0, hw + 1.4, 3, [0.52, 0.53, 0.53, MAT.CONCRETE]);
      strip(hw + 1.4, 3, hw + 1.9, 3, CONCRETE);
    }
    strip(hw + 1.2, wall ? 3 : 0, r * 0.5, 9 + r * 0.12, [0.20, 0.42, 0.22]);
    strip(r * 0.5, 9 + r * 0.12, r, hillTop(r), FOREST);
    if (i % 3 === 0) tree(mb, f, c.sgn * (hw + 3.2 + rnd * 3), wall ? 4 : 1.5, 0.9 + rnd * 0.7, i);
    if (i % 4 === 1 && r > 26) tree(mb, f, c.sgn * r * (0.5 + rnd * 0.35), 8.5 + r * 0.12 + rnd * 0.7 * (hillTop(r) - 9 - r * 0.12), 1.5 + rnd, i + 9);
  },
  valley(c) {
    const { i, hw, f, strip, reach, rnd, mb } = c;
    const r = reach(50);
    strip(hw + 1.2, -0.05, r * 0.5, -r * 0.36, [0.14, 0.32, 0.18]);
    strip(r * 0.5, -r * 0.36, r, -r * 0.75, [0.10, 0.25, 0.14]);
    guard(c);
    if (i % 3 === 0) tree(mb, f, c.sgn * (hw + 4 + rnd * 4), -3.5 - rnd * 2, 0.9 + rnd * 0.6, i);
    if (i % 6 === 2 && r > 30) tree(mb, f, c.sgn * r * 0.5, -r * 0.37, 1.6 + rnd * 0.8, i + 5);
  },
  // Open silver-grass ridge
  ridge(c) {
    const { i, hw, f, strip, reach, rnd, mb } = c;
    const r = reach(46);
    strip(hw + 1.2, -0.05, r * 0.45, 5, [0.46, 0.56, 0.28]);
    strip(r * 0.45, 5, r, 12 + r * 0.12, [0.52, 0.58, 0.32]);
    for (let k = 0; k < 2; k++) {
      const u = hash01(i * 7 + k);
      const p = f.at(c.sgn * (hw + 1.8 + u * 9), 0.1 + u * 2.6, k * 2);
      addSilverGrass(mb, p[0], p[1], p[2], 0.8 + u * 0.7);
    }
    if (i % 23 === 7) { const p = f.at(c.sgn * (hw + 8), 2.2); addBuffalo(mb, p[0], p[1], p[2], rnd * 6); }
  },
  grassvalley(c) {
    const { i, hw, f, strip, reach, mb } = c;
    const r = reach(50);
    strip(hw + 1.2, -0.05, r * 0.5, -r * 0.3, [0.42, 0.52, 0.27]);
    strip(r * 0.5, -r * 0.3, r, -r * 0.7, [0.30, 0.42, 0.22]);
    guard(c);
    if (i % 2 === 0) { const p = f.at(c.sgn * (hw + 2), -0.5); addSilverGrass(mb, p[0], p[1], p[2], 1); }
  },
  // Xiaoyoukeng: bare yellow-grey volcanic slope
  volcano(c) {
    const { i, hw, f, strip, reach, rnd } = c;
    const r = reach(46);
    strip(hw + 1.2, -0.05, r * 0.45, 7, [0.64, 0.60, 0.48]);
    strip(r * 0.45, 7, r, 26, [0.58, 0.54, 0.43]);
    if (i % 3 === 0) rock(f, c.sgn * (hw + 4 + rnd * 6), 1.4 + rnd * 2, 0, 1 + rnd * 1.1, [0.60, 0.57, 0.50]);
    if (i % 5 === 0) rock(f, c.sgn * (hw + 7 + rnd * 4), 3, 1, 0.9, [0.92, 0.84, 0.30]);
  },
  city(c) {
    const { i, hw, f, strip, rnd } = c;
    strip(hw + 1.2, -0.02, hw + 5, -0.02, [0.55, 0.55, 0.56]);
    strip(hw + 5, -0.1, 90, -0.6, [0.42, 0.45, 0.42]);
    if (i % 4 === 0) building(f, c.sgn * (hw + 11 + rnd * 2), -0.5, 0, 10, 12 + rnd * 16, 13, i);
    if (i % 5 === 0) building(f, c.sgn * (hw + 29), -0.5, 3, 13, 20 + rnd * 24, 14, i + 40);
    if (i % 6 === 3) { // street trees and lamps
      const p = f.at(c.sgn * (hw + 2.6), -0.1); addTree(c.mb, p[0], p[1], p[2], 0.75, false);
    }
    if (i % 12 === 0) lamp(f, c.sgn * (hw + 1), c.sgn);
  },
  // Flood wall with apartments behind it
  levee(c) {
    const { i, hw, f, strip, rnd } = c;
    strip(hw + 1.2, -0.05, hw + 7, 0.1, GRASS);
    strip(hw + 7, 0.1, hw + 11, 5.5, [0.62, 0.63, 0.61, MAT.CONCRETE]);
    strip(hw + 11, 5.5, hw + 16, 5.5, CONCRETE);
    strip(hw + 16, 5.5, 80, 0, [0.45, 0.47, 0.45]);
    // Painted mural panels like the Sanchong riverside
    if (i % 9 < 2) {
      const col = [[0.90, 0.58, 0.30, MAT.CONCRETE], [0.35, 0.62, 0.74, MAT.CONCRETE], [0.86, 0.77, 0.42, MAT.CONCRETE], [0.55, 0.72, 0.48, MAT.CONCRETE]][Math.floor(i / 9) % 4];
      strip(hw + 7.9, 1.45, hw + 9.9, 4.15, col, 0.06);
    }
    if (i % 4 === 0) building(f, c.sgn * (hw + 25 + rnd * 4), 0, 0, 12, 18 + rnd * 20, 13, i);
    if (i % 6 === 0) building(f, c.sgn * (hw + 46), 0, 2, 15, 26 + rnd * 34, 16, i + 70);
    if (i % 7 === 2) { const p = f.at(c.sgn * (hw + 4), 0); addBroadleaf(c.mb, p[0], p[1], p[2], 0.9 + rnd * 0.4); }
    if (i % 12 === 0) lamp(f, c.sgn * (hw + 1), c.sgn);
  },
  // Tamsui River with the Taipei bank opposite
  river(c) {
    const { i, hw, f, strip, rnd, mb } = c;
    const far = 190;
    strip(hw + 1.2, -0.05, hw + 9, -0.4, [0.38, 0.55, 0.28]);
    strip(hw + 9, -0.4, hw + 13, -2.2, [0.52, 0.50, 0.44]);
    strip(hw + 13, -2.2, far, -2.2, WATER);
    strip(far, -2.2, far + 4, 2.5, CONCRETE);
    strip(far + 4, 2.5, far + 70, 2.5, [0.40, 0.44, 0.40]);
    if (i % 3 === 0) building(f, c.sgn * (far + 16 + rnd * 8), 2, 0, 13, 20 + rnd * 42, 12, i + 200);
    if (i % 5 === 1) { const p = f.at(c.sgn * (hw + 10.5), -1.2); addSilverGrass(mb, p[0], p[1], p[2], 1.1); }
    if (i % 11 === 4) { const p = f.at(c.sgn * (hw + 5), -0.3); addTree(mb, p[0], p[1], p[2], 0.9, false); }
  },
  // Erchong Floodway park: lawns, ponds, courts and the opposite levee
  wetland(c) {
    const { i, hw, f, strip, rnd, mb } = c;
    strip(hw + 1.2, -0.05, 150, -0.6, GRASS);
    const b = Math.floor(i / 14), kind = Math.floor(hash01(b + 5) * 3), k = i % 14;
    if (kind === 0 && k > 1 && k < 12) strip(hw + 12 + Math.abs(k - 7) * 2, -0.06, 88 - Math.abs(k - 7) * 5, -0.3, WATER, 0.12);
    if (kind === 1 && k > 2 && k < 9) {
      strip(hw + 14, -0.1, hw + 36, -0.14, [0.24, 0.48, 0.62, MAT.ASPHALT], 0.14);
      if (k === 3 || k === 8) { f.box(c.sgn * (hw + 25), 1.5, 0, 0.2, 3.2, 0.2, DARK); f.box(c.sgn * (hw + 25), 3.2, 0, 1.8, 1.1, 0.1, WHITE); }
    }
    if (i % 3 === 0) { const p = f.at(c.sgn * (hw + 3 + rnd * 7), -0.15); addSilverGrass(mb, p[0], p[1], p[2], 0.8 + rnd * 0.5); }
    if (i % 8 === 3) { const p = f.at(c.sgn * (hw + 8 + rnd * 55), -0.3); addBroadleaf(mb, p[0], p[1], p[2], 1.1 + rnd * 0.6); }
    strip(150, -0.6, 157, 4.5, [0.50, 0.54, 0.46]);
    strip(157, 4.5, 230, 3, [0.42, 0.46, 0.42]);
    if (i % 4 === 0) building(f, c.sgn * (168 + rnd * 10), 2, 0, 14, 14 + rnd * 26, 13, i + 300);
  },
  sea(c) {
    const { i, hw, f, strip, rnd } = c;
    strip(hw + 1.2, -0.05, hw + 8, -2.0, [0.70, 0.64, 0.50]);
    strip(hw + 8, -2.0, hw + 15, -2.9, [0.78, 0.84, 0.83]);
    strip(hw + 15, -3, 560, -3, SEA, 0, track => track.seaY);
    if (i % 2 === 0) { // whitecaps
      const a = 30 + rnd * 150;
      const p = f.at(c.sgn * a, 0);
      c.mb.addEllipsoid(p[0], c.track.seaY + 0.02, p[2], 0.8 + rnd, 0.14, 4 + rnd * 4, [0.86, 0.92, 0.94], 7, 4);
    }
    if (i % 2 === 0) tetrapod(f, c.sgn * (hw + 8.6 + rnd * 2), -2, rnd * 6);
    guard(c);
  },
  hills(c) {
    const { i, hw, f, strip, reach, rnd, mb } = c;
    const r = reach(120);
    const h = 12 + hash01(Math.floor(i / 6)) * 5;
    strip(hw + 1.2, -0.05, Math.min(r, hw + 12), 0.5, [0.42, 0.52, 0.30]);
    if (r > hw + 20) {
      const r1 = hw + 12 + (r - hw - 12) * 0.45;
      strip(hw + 12, 0.5, r1, h, [0.28, 0.44, 0.24]);
      strip(r1, h, r, 34, [0.20, 0.38, 0.22]);
    }
    if (i % 3 === 0) tree(mb, f, c.sgn * (hw + 5 + rnd * 5), 0.1, 0.8 + rnd * 0.5, i);
    if (i % 12 === 0) lamp(f, c.sgn * (hw + 1), c.sgn);
  },
  field(c) {
    const { i, hw, f, strip, rnd, mb } = c;
    const b = Math.floor(i / 9);
    const col = [[0.44, 0.60, 0.26], [0.58, 0.62, 0.30], [0.35, 0.52, 0.24], [0.62, 0.55, 0.38]];
    strip(hw + 1.2, -0.05, 62, -0.9, i % 9 === 0 ? [0.50, 0.44, 0.32] : col[Math.floor(hash01(b) * 4)]);
    strip(62, -0.9, 320, -1.6, col[Math.floor(hash01(b + 31) * 4)]);
    if (i % 13 === 2) { const p = f.at(c.sgn * (hw + 4 + rnd * 4), -0.3); addTree(mb, p[0], p[1], p[2], 1.0 + rnd * 0.4, false); }
    if (i % 31 === 11) building(f, c.sgn * (40 + rnd * 20), -1, 0, 11, 8, 9, i);
    if (i % 12 === 0) lamp(f, c.sgn * (hw + 1), c.sgn);
  },
  // Milkfish and oyster ponds
  ponds(c) {
    const { i, hw, f, strip } = c;
    strip(hw + 1.2, -0.05, hw + 5, -0.8, [0.50, 0.50, 0.38]);
    const dyke = i % 10 === 0;
    strip(hw + 5, -0.8, 300, -1.5, dyke ? [0.55, 0.50, 0.38] : [0.26, 0.42, 0.44, MAT.WATER]);
    if (i % 10 === 5) for (const a of [18, 36, 60]) { // paddle aerators
      f.box(c.sgn * a, -0.6, 0, 2.6, 0.35, 0.6, [0.15, 0.35, 0.75]);
      f.box(c.sgn * a, -0.35, 1.2, 2.2, 0.4, 1.4, WHITE);
    }
    guard(c);
  },
  salt(c) {
    const { i, hw, f, strip, rnd } = c;
    strip(hw + 1.2, -0.05, hw + 5, -0.7, [0.52, 0.50, 0.42]);
    strip(hw + 5, -0.7, 300, -1.5, i % 5 === 0 ? [0.60, 0.54, 0.46] : [0.50, 0.62, 0.68, MAT.WATER]);
    if (i % 2 === 0) f.cone(c.sgn * (hw + 8 + rnd * 26), -0.9, 0, 1.5, 1.5, 12, WHITE);
  },
  // Long bridge over water
  deck(c) {
    const { i, hw, f, strip } = c;
    strip(hw + 1.2, -0.05, hw + 1.25, -1.6, CONCRETE);
    strip(hw + 1.2, -1.0, hw + 1.3, 0.95, CONCRETE);
    strip(hw + 1.25, -3, 560, -3, [0.18, 0.36, 0.42, MAT.WATER], 0, track => track.seaY);
    if (i % 10 === 0) lamp(f, c.sgn * (hw + 1), c.sgn);
  }
};

function tree(mb, f, lat, up, s, seed) {
  const p = f.at(lat, up);
  const k = Math.floor(hash01(seed + 17) * 4);
  (k === 0 ? addTreeFern : k === 1 ? addBambooClump : k === 2 ? addTree : addBroadleaf)(mb, p[0], p[1], p[2], s);
}

function guard(c) {
  const { i, hw, f, n0, n1, sgn, mb } = c;
  const pt = (n, dy) => [n.x + n.rx * sgn * (hw + 0.7), n.y + dy, n.z + n.rz * sgn * (hw + 0.7)];
  mb.addQuad(pt(n0, 0.45), pt(n1, 0.45), pt(n1, 0.78), pt(n0, 0.78), [0.74, 0.77, 0.81, MAT.GLOSS]);
  if (i % 2 === 0) f.box(sgn * (hw + 0.75), 0.35, 0, 0.14, 0.85, 0.14, [0.45, 0.48, 0.52]);
}

function lamp(f, lat, sgn) {
  const grey = [0.62, 0.65, 0.68, MAT.GLOSS];
  f.beam([lat, -0.3, 0], [lat, 6.2, 0], 0.15, grey);
  f.beam([lat, 6.2, 0], [lat - sgn * 0.5, 7, 0], 0.12, grey);
  f.beam([lat - sgn * 0.5, 7, 0], [lat - sgn * 2.2, 7.25, 0], 0.11, grey);
  const p = f.at(lat - sgn * 2.3, 7.2);
  f.mb.addEllipsoid(p[0], p[1], p[2], 0.42, 0.1, 0.42, [0.95, 0.95, 0.90], 8, 4);
}

function rock(f, lat, up, fwd, s, c) {
  const p = f.at(lat, up, fwd);
  f.mb.addEllipsoid(p[0], p[1], p[2], s * 1.2, s * 0.8, s, [...c, MAT.CONCRETE], 7, 5, 0.45, 0.4);
}

function tetrapod(f, lat, up, turn) {
  const c = [0.60, 0.61, 0.60, MAT.CONCRETE], o = f.at(lat, up);
  for (const [x, y, z] of [[0, 1.1, 0], [1, -0.4, 0], [-0.5, -0.4, 0.87], [-0.5, -0.4, -0.87]]) {
    const ca = Math.cos(turn), sa = Math.sin(turn);
    f.mb.addTube(o, [o[0] + x * ca - z * sa, o[1] + y, o[2] + x * sa + z * ca], 0.34, 0.22, c, 7);
  }
}

function zoneAt(track, km) {
  const z = track.route.zones;
  return z.find((v) => km <= v.to) || z[z.length - 1];
}

// ---- Landmarks ----------------------------------------------------------------------------------
const BRIDGES = {
  market: { deck: [0.62, 0.63, 0.62], w: 15, h: 8.5, sign: [0.15, 0.45, 0.30], cars: true },
  mrt: { deck: [0.74, 0.76, 0.79], w: 9, h: 13, train: true },
  plain: { deck: [0.58, 0.60, 0.62], w: 17, h: 9, cars: true },
  blue: { deck: [0.38, 0.56, 0.70], w: 14, h: 8.5, cars: true },
  freeway: { deck: [0.62, 0.62, 0.60], w: 24, h: 9, cars: true, upper: 17 },
  freeway1: { deck: [0.62, 0.62, 0.60], w: 24, h: 9.5, cars: true },
  wide: { deck: [0.68, 0.66, 0.62], w: 20, h: 10, cars: true },
  taipei: { deck: [0.30, 0.50, 0.66], w: 20, h: 9, scooters: true },
  zhongxiao: { deck: [0.60, 0.57, 0.53], w: 22, h: 9, cars: true },
  zhongxing: { deck: [0.72, 0.68, 0.60], w: 15, h: 8, cars: true, duck: true }
};

// Deck passes over the path: lat -210 (far bank) to +62 (over the levee)
function crossBridge(f, o, L = -212, R = 62) {
  const mid = (L + R) / 2, len = R - L;
  const deckAt = (h, w) => {
    f.box(mid, h, 0, len, 1.5, w, o.deck);
    f.box(mid, h - 1.1, 0, len, 1.0, w * 0.6, o.deck.map((v) => v * 0.72));
    for (const s of [-1, 1]) f.box(mid, h + 1.2, s * w / 2, len, 0.9, 0.3, [0.80, 0.82, 0.84]);
  };
  deckAt(o.h, o.w);
  const piers = [-190, -155, -120, -85, -50, -15, 17, 50].filter((a) => a > L && a < R);
  for (const a of piers) {
    for (const s of [-1, 1]) f.cyl(a, -3, s * o.w * 0.22, 1.1, 1.25, o.h + 1.2, 12, CONCRETE);
    f.box(a, o.h - 1.9, 0, 3, 1.2, o.w * 0.85, CONCRETE);
  }
  if (o.upper) {
    deckAt(o.upper, o.w * 0.55);
    for (const a of piers) f.box(a + 8, o.upper / 2 - 1, o.w * 0.62, 2, o.upper, 2, CONCRETE);
  }
  const colors = [[0.80, 0.16, 0.16], [0.93, 0.94, 0.95], [0.95, 0.72, 0.1], [0.18, 0.32, 0.58], [0.13, 0.14, 0.16]].map((c) => [...c, MAT.GLOSS]);
  if (o.cars) for (let k = 0; k < 16; k++) {
    const a = L + 12 + hash01(k + f.n.s) * (len - 24), lane = (k % 4 - 1.5) * o.w * 0.2;
    f.beam([a - 1.5, o.h + 1.35, lane], [a + 1.5, o.h + 1.35, lane], 1.5, colors[k % 5], true);
    f.beam([a - 0.9, o.h + 1.95, lane], [a + 0.7, o.h + 1.95, lane], 1.2, [0.14, 0.18, 0.22, MAT.GLOSS], true);
  }
  if (o.train) for (let k = 0; k < 4; k++) {
    f.box(-60 + k * 15, o.h + 2.5, 0, 14.4, 3.2, 3, k % 2 ? [0.45, 0.25, 0.62] : [0.50, 0.28, 0.68]);
    f.box(-60 + k * 15, o.h + 3, 0, 13, 1, 3.1, [0.12, 0.14, 0.2]);
  }
  if (o.scooters) {
    // The rush-hour scooter waterfall pouring down the Sanchong ramp
    const ramp = (a) => Math.max(0, (a - 12)) / 46 * 6.5;
    for (let k = 0; k < 24; k++) { // ramp deck
      const a = 13 + k * 2;
      f.box(a, o.h - ramp(a), -o.w / 2 - 3.2, 2.1, 1.3, 5.4, [0.42, 0.44, 0.47, MAT.CONCRETE]);
    }
    f.box((L + 12) / 2, o.h, -o.w / 2 - 3.2, 12 - L, 1.3, 5.4, [0.42, 0.44, 0.47, MAT.CONCRETE]);
    for (let k = 0; k < 90; k++) {
      const a = -70 + k * 1.42, z = -o.w / 2 - 3.2 + (hash01(k) - 0.5) * 4.2;
      const y = o.h + 1.05 - ramp(a);
      f.beam([a - 0.45, y, z], [a + 0.45, y + 0.05, z], 0.38, colors[k % 5], true);
      f.beam([a, y + 0.4, z], [a, y + 1, z], 0.45, colors[(k + 2) % 5]);
      const p = f.at(a, y + 1.3, z);
      f.mb.addEllipsoid(p[0], p[1], p[2], 0.24, 0.24, 0.24, colors[(k + 1) % 5], 6, 4);
    }
  }
  if (o.sign) { // flea-market stalls under the bridge
    for (let k = 0; k < 12; k++) {
      const s = k % 2 ? 1 : -1, a = s * (f.hw + 3.6 + (k % 3) * 3.4), z = -9 + Math.floor(k / 2) * 3.6;
      f.box(a, 0.6, z, 2.4, 1.1, 1.8, [0.80, 0.74, 0.62]);
      f.box(a, 2.7, z, 3, 0.15, 2.6, [[0.85, 0.22, 0.2], [0.15, 0.45, 0.85], [0.95, 0.75, 0.2]][k % 3]);
      f.box(a - 1.3, 1.3, z, 0.08, 2.7, 0.08, WHITE);
      f.box(a + 1.3, 1.3, z, 0.08, 2.7, 0.08, WHITE);
    }
  }
  if (o.duck) { // Yaya park rubber duck
    f.cyl(f.hw + 5, 0.1, -12, 2.2, 1.6, 1.8, 10, [0.98, 0.82, 0.15]);
    f.cyl(f.hw + 5, 1.9, -12.8, 0.9, 1.2, 1.5, 10, [0.98, 0.82, 0.15]);
    f.box(f.hw + 5, 2.6, -14.1, 0.9, 0.3, 0.8, [0.95, 0.45, 0.1]);
  }
  f.shade(-3, o.w + 1.5);
  // Green overhead name plate across the path
  f.box(0, o.h - 0.1, -o.w / 2 - 0.35, 7.5, 1.5, 0.2, [0.05, 0.42, 0.28]);
}

const LANDMARKS = {
  bridge(f, l) { crossBridge(f, BRIDGES[l.style]); },

  chongyang(f) {
    crossBridge(f, { deck: [0.80, 0.82, 0.84], w: 18, h: 9.5, cars: true });
    for (const a of [-44, -140]) {
      for (const s of [-1, 1]) f.box(a, 20, s * 10.5, 3, 46, 2.4, WHITE);
      for (const y of [7.5, 27, 39]) f.box(a, y, 0, 2.6, 2.4, 21, WHITE);
      for (const s of [-1, 1]) for (let k = 1; k <= 6; k++) for (const d of [-1, 1]) {
        f.beam([a, 41 - k * 1.6, s * 10.5], [a + d * k * 7, 10.5, s * 9], 0.28, [0.90, 0.92, 0.95]);
      }
    }
  },

  // 135.75 m inverted-Y pylon, scaled to the same compressed world
  newtaipei(f) {
    crossBridge(f, { deck: [0.84, 0.85, 0.87], w: 24, h: 10.5, cars: true });
    const a = -48, H = 76, join = 50;
    for (const s of [-1, 1]) f.beam([a, -2, s * 17], [a, join, s * 2], 4, WHITE);
    f.box(a, (join + H) / 2, 0, 3.8, H - join, 5, WHITE);
    f.box(a, H, 0, 4.2, 1.2, 5.4, [0.35, 0.65, 0.85]);
    f.box(a, 8.5, 0, 3.4, 2, 30, WHITE);
    for (let k = 1; k <= 11; k++) for (const d of [-1, 1]) for (const s of [-1, 1]) {
      f.beam([a, H - 1 - (11 - k) * 2, s * 1.6], [a + d * (8 + k * 8.2), 11.4, s * 2.5], 0.34, [0.96, 0.97, 0.99]);
    }
  },

  chenguang(f) {
    const pink = [0.90, 0.55, 0.62];
    let prev = null;
    for (let k = 0; k <= 26; k++) {
      const u = k / 26, a = -120 + u * 176;
      const z = Math.sin(u * Math.PI * 2) * 7, y = 7.5 + Math.sin(u * Math.PI) * 2.2;
      if (prev) {
        f.beam([prev[0], prev[1], prev[2] - 3], [a, y, z - 3], 2.6, WHITE);
        f.beam([prev[0], prev[1] + 2.6, -prev[2] + 3], [a, y + 2.6, -z + 3], 2.2, pink);
      }
      if (k % 5 === 2 && Math.abs(a) > 9) f.box(a, y / 2 - 1, z - 3, 1, y + 1.5, 1, CONCRETE);
      if (k % 2 === 0) f.box(a, y + 4.4, -z + 3, 0.35, 0.35, 0.35, [1, 0.9, 0.45]);
      prev = [a, y, z];
    }
    for (const a of [-44]) { // small mast and stays
      f.beam([a, -1, 0], [a, 27, 0], 1.3, WHITE);
      for (let k = 1; k <= 5; k++) for (const d of [-1, 1]) f.beam([a, 26 - k, 0], [a + d * k * 7, 10, 0], 0.2, WHITE);
    }
  },

  // Seen across the water where the Keelung and Tamsui rivers meet
  guanduView(f) {
    const at = (x, y) => [-150 + x * 0.35, y, 120 + x * 0.55];
    redArches(f, at, [-75, 0, 75], 70);
    f.beam(at(-150, 6), at(150, 6), 4, [0.80, 0.24, 0.18]);
  },
  // The road bends here, so every rib is placed on the track itself instead of on a straight frame
  guanduRide(f, l, extra, track) {
    const { nodes } = track, W = f.hw + 1.9;
    const place = (lat, y, x) => {
      const u = Math.max(0, Math.min(nodes.length - 1.001, l.i + x / track.stepLen));
      const i = Math.floor(u), t = u - i, p = nodes[i], q = nodes[i + 1];
      return [0, 1, 2].map((k) => {
        const e = (n) => [n.x + n.rx * lat, n.y + y, n.z + n.rz * lat][k];
        return e(p) + (e(q) - e(p)) * t;
      });
    };
    const g = { beam: (a, b, w, c) => beam(f.mb, a, b, w, c) };
    for (const s of [-1, 1]) redArches(g, (x, y) => place(s * W, y - 5.5, x), [-52, 0, 52], 50);
    for (const c of [-52, 0, 52]) for (const d of [-9, 0, 9]) {
      const y = archY(d / 25, c === 0 ? 26 : 20) + 0.5;
      g.beam(place(-W, y, c + d), place(W, y, c + d), 0.6, [0.82, 0.20, 0.15]);
    }
  },

  gate(f, l) { arch(f, l.color || [0.9, 0.4, 0.1]); },

  flowerClock(f) {
    const s = f.hw + 9;
    f.cyl(s, -0.5, 0, 5, 6.2, 2.2, 20, [0.30, 0.55, 0.25]);
    for (let k = 0; k < 12; k++) {
      const a = k / 12 * Math.PI * 2;
      const p = f.at(s + Math.cos(a) * 4, 1.9, Math.sin(a) * 4);
      f.mb.addEllipsoid(p[0], p[1], p[2], 0.85, 0.5, 0.85, k % 3 ? [0.95, 0.45, 0.6, MAT.LEAF] : [0.98, 0.85, 0.2, MAT.LEAF], 8, 5, 0.3);
    }
    f.beam([s, 2.1, 0], [s + 2.8, 2.1, 1.5], 0.3, WHITE);
    f.beam([s, 2.1, 0], [s - 0.6, 2.1, -3.4], 0.25, WHITE);
  },
  lily(f) {
    for (let k = 0; k < 70; k++) {
      const a = -(f.hw + 2.5 + hash01(k) * 13), z = (hash01(k + 99) - 0.5) * 46;
      const y = 0.3 + (-a - f.hw) * 0.36;
      f.cone(a, y - 0.2, z, 0.5, 0.6, 5, [0.22, 0.50, 0.24]);
      const p = f.at(a, y + 0.4, z);
      f.mb.addCylinder(p[0], p[1], p[2], 0.2, 0.03, 0.5, 7, WHITE);
    }
  },
  xiaoyoukeng(f, l, extra) {
    arch(f, [0.86, 0.72, 0.12]);
    for (let k = 0; k < 7; k++) extra.steam.push(f.at(-(f.hw + 9 + k * 2.6), 4 + k * 0.8, -26 + k * 10));
  },
  hotspring(f, l, extra) {
    if (l.gate) arch(f, [0.16, 0.50, 0.62]);
    const s = l.gate ? -1 : 1, a = s * (f.hw + 6.5);
    f.box(a, 1.4, 0, 7, 3.6, 9, [0.72, 0.60, 0.46]);
    f.box(a, 3.7, 0, 8.6, 0.9, 10.6, [0.28, 0.30, 0.33]);
    f.box(a, 0.3, -9, 6, 0.8, 5, [0.55, 0.56, 0.54]);
    f.box(a, 0.72, -9, 5.2, 0.1, 4.2, [0.62, 0.84, 0.82]);
    extra.steam.push(f.at(a, 1, -9), f.at(a, 4, 3));
  },
  candle(f) { // twin candle rocks off Jinshan
    for (const [z, h] of [[0, 30], [13, 25]]) {
      const a = -125;
      f.cyl(a, -4, z, 3, 5.5, h * 0.6, 8, [0.45, 0.42, 0.36]);
      f.cyl(a, h * 0.6 - 4, z, 1.8, 3, h * 0.4, 8, [0.50, 0.46, 0.38]);
      f.cone(a, h - 4, z, 2.2, 3, 7, [0.28, 0.42, 0.22]);
    }
  },
  school(f) {
    const a = -(f.hw + 9);
    f.box(a, -1, 0, 13, 2.6, 26, CONCRETE);
    f.box(a, 3.6, 0, 8, 6.6, 20, [0.92, 0.78, 0.52]);
    for (const y of [2.2, 5.2]) f.box(a, y, 0, 8.2, 1.2, 18, [0.30, 0.42, 0.50]);
    f.box(a, 7.2, 0, 9, 0.6, 21, [0.75, 0.30, 0.22]);
    f.box(a + 5.5, 4.2, -11, 0.14, 8, 0.14, WHITE);
    f.box(a + 5.5, 7.5, -10, 0.06, 1.2, 1.9, [0.85, 0.12, 0.15]);
  },
  farm(f) {
    for (let k = 0; k < 5; k++) for (let j = 0; j < 6; j++) {
      f.box(f.hw + 4 + k * 3, 0.8 + k * 1.5, -18 + j * 6, 2.4, 0.5, 5.2, (k + j) % 2 ? [0.45, 0.68, 0.28] : [0.60, 0.38, 0.52]);
    }
  },

  pavilion(f) {
    arch(f, [0.95, 0.46, 0.10]);
    const a = f.hw + 5.5;
    f.cyl(a, -0.6, 0, 4.2, 4.5, 1, 10, CONCRETE);
    for (let k = 0; k < 6; k++) { const t = k / 6 * Math.PI * 2; f.box(a + Math.cos(t) * 3, 1.8, Math.sin(t) * 3, 0.35, 3.2, 0.35, [0.85, 0.82, 0.78]); }
    f.cone(a, 3.3, 0, 4.8, 1.45, 10, [0.92, 0.38, 0.10]);
    f.cyl(a, 4.3, 0, 2.1, 2.1, 1.1, 8, [0.88, 0.85, 0.80]);
    f.cone(a, 5.3, 0, 3.1, 1.35, 10, [0.95, 0.42, 0.12]);
  },
  fenglin(f) {
    for (const s of [-1, 1]) f.box(s * (f.hw + 0.5), 2.5, 0, 0.55, 5, 0.55, [0.84, 0.18, 0.16]);
    f.box(0, 5.1, 0, f.hw * 2.3, 0.75, 0.65, [0.86, 0.20, 0.16]);
    f.box(0, 5.85, 0, f.hw * 1.6, 0.5, 0.4, [0.95, 0.78, 0.15]);
    for (const s of [-1, 1]) f.box(s * (f.hw + 0.5), 0.6, 8, 0.3, 1, 26, [0.84, 0.18, 0.16]);
  },

  fuguiLighthouse(f) {
    const a = f.hw + 13;
    f.cyl(a, -3, 0, 6, 9, 3.4, 9, [0.48, 0.52, 0.36]);
    for (let k = 0; k < 7; k++) f.cyl(a, 0.4 + k * 2, 0, 1.9 - k * 0.07, 1.97 - k * 0.07, 2, 8, k % 2 ? [0.08, 0.09, 0.10] : WHITE);
    f.cyl(a, 14.4, 0, 2.1, 2.1, 0.4, 8, DARK);
    f.cyl(a, 14.8, 0, 1.1, 1.1, 1.8, 8, [1, 0.92, 0.55]);
    f.cone(a, 16.6, 0, 1.5, 1.3, 8, [0.10, 0.11, 0.12]);
  },
  eluanbiLighthouse(f) {
    arch(f, [0.14, 0.45, 0.72]);
    const a = -(f.hw + 15);
    f.box(a, 0.6, 0, 16, 2.8, 16, WHITE);
    for (let k = 0; k < 8; k++) f.box(a + (k % 4 - 1.5) * 4.6, 2.5, k < 4 ? -8 : 8, 1.6, 1.2, 0.5, WHITE);
    f.cyl(a, 2, 0, 2.5, 3.5, 16, 14, [0.98, 0.98, 0.98]);
    f.cyl(a, 18, 0, 3.3, 3.3, 0.5, 14, [0.25, 0.27, 0.30]);
    f.cyl(a, 18.5, 0, 1.7, 1.7, 2.6, 12, [1, 0.93, 0.55]);
    f.cone(a, 21.1, 0, 2.3, 1.9, 12, [0.16, 0.18, 0.20]);
  },
  harbor(f) {
    for (let k = 0; k < 6; k++) {
      const a = f.hw + 20 + (k % 3) * 9, z = -25 + Math.floor(k / 3) * 26 + (k % 3) * 4;
      f.beam([a, -1.7, z - 3], [a, -1.5, z + 4.5], 2.8, k % 2 ? [0.15, 0.40, 0.65, MAT.GLOSS] : WHITE, true);
      f.box(a, 0, z - 1.5, 2.2, 2.4, 3, WHITE);
      f.box(a, 3, z + 1, 0.15, 5, 0.15, DARK);
    }
    // kite-festival kites over the fishing harbour
    for (let k = 0; k < 7; k++) f.box(f.hw + 14 + k * 5, 15 + hash01(k) * 12, -30 + k * 10, 2, 1.4, 0.15, [[0.95, 0.25, 0.2], [0.98, 0.8, 0.15], [0.3, 0.7, 0.95]][k % 3], k);
  },
  turbines(f, l, extra) { for (let k = 0; k < l.count; k++) turbine(f, extra, f.hw + 30 + (k % 2) * 34, (k - l.count / 2) * 52); },
  temple(f) {
    const a = -(f.hw + 10), red = [0.80, 0.16, 0.12], roof = [0.94, 0.50, 0.12];
    f.box(a, 0.2, 0, 12, 1.2, 18, CONCRETE);
    f.box(a, 3, 0, 8, 4.6, 14, red);
    for (let k = 0; k < 5; k++) f.box(a + 4.6, 2.8, -6 + k * 3, 0.6, 4.4, 0.6, [0.92, 0.75, 0.30]);
    f.box(a, 5.8, 0, 11, 0.9, 17, roof);
    f.box(a, 7.2, 0, 7, 2, 11, red);
    f.box(a, 8.6, 0, 9.4, 0.9, 13, roof);
    for (const s of [-1, 1]) { f.beam([a, 9, s * 4], [a, 11.2, s * 7.6], 0.6, roof); f.beam([a, 6.2, s * 6.5], [a, 8, s * 9.8], 0.6, roof); }
    f.box(a, 9.6, 0, 1, 1.2, 1, [0.20, 0.60, 0.50]);
  },
  powerplant(f, l, extra) {
    const a = f.hw + 120;
    for (let k = 0; k < 4; k++) {
      for (let j = 0; j < 7; j++) f.cyl(a, -3 + j * 10, -60 + k * 38, 3.1 - j * 0.16, 3.26 - j * 0.16, 10, 9, j % 2 ? [0.82, 0.22, 0.18] : WHITE);
      f.box(a - 18, 7, -60 + k * 38, 20, 22, 22, [0.62, 0.66, 0.72]);
    }
    for (let k = 0; k < 5; k++) turbine(f, extra, f.hw + 34, 30 + k * 50);
  },
  saltHill(f) {
    for (let k = 0; k < 5; k++) f.cone(f.hw + 16 + (k % 2) * 11, -1.2, -24 + k * 12, 6, 5.5 + (k % 3), 12, [0.97, 0.98, 0.99]);
  },
  loverPier(f) {
    const a = f.hw + 22;
    for (const s of [-1, 1]) {
      let p = null;
      for (let k = 0; k <= 10; k++) {
        const u = k / 10, q = [a + s * Math.sin(u * Math.PI) * 6, -2 + u * 15, 0];
        if (p) f.beam(p, q, 0.9, [0.92, 0.30, 0.42]);
        p = q;
      }
    }
    f.box(a, -1.6, 0, 20, 0.6, 7, [0.72, 0.58, 0.42]);
  },
  kaohsiung(f) { // 85 Sky Tower: two legs joined below the spire
    const a = f.hw + 52, c = [0.55, 0.66, 0.70, MAT.FACADE];
    for (const s of [-1, 1]) f.box(a, 20, s * 9, 15, 40, 9, c);
    f.box(a, 55, 0, 17, 32, 27, c);
    f.box(a, 80, 0, 13, 20, 15, c);
    f.box(a, 93, 0, 8, 8, 8, [0.45, 0.58, 0.64]);
    f.beam([a, 97, 0], [a, 112, 0], 1.2, WHITE);
  },
  southGate(f) {
    const brick = [0.66, 0.50, 0.40, MAT.CONCRETE];
    for (const s of [-1, 1]) f.box(s * (f.hw + 5.5), 3.2, 0, 9, 7.2, 7, brick);
    f.box(0, 7.6, 0, f.hw * 2 + 20, 1.8, 7, brick);
    for (let k = 0; k < 9; k++) f.box(-12 + k * 3, 9, -3.2, 1.6, 1.2, 0.6, brick);
    f.box(0, 10.4, 0, 9, 3, 4.5, [0.80, 0.30, 0.22]);
    f.box(0, 12.3, 0, 12, 0.9, 6.4, [0.90, 0.45, 0.15]);
  },
  sailRock(f) {
    const a = f.hw + 42, c = [0.45, 0.42, 0.34];
    f.cyl(a, -4, 0, 4.5, 7.5, 9, 7, c);
    f.cyl(a + 0.8, 5, 0.6, 3, 5, 9, 7, [0.50, 0.46, 0.37]);
    f.cone(a + 1.4, 14, 1, 3.2, 6, 7, [0.38, 0.44, 0.28]);
  }
};

function arch(f, c) {
  for (const s of [-1, 1]) f.box(s * (f.hw + 0.5), 2.8, 0, 0.55, 5.8, 0.55, [0.14, 0.18, 0.24]);
  f.box(0, 5.6, 0, f.hw * 2 + 1.8, 1.2, 0.5, c);
  f.box(0, 6.35, 0, f.hw * 2 + 1.8, 0.2, 0.6, WHITE);
}

const archY = (u, rise) => (1 - u * u) * rise;
function redArches(f, at, centres, span) {
  const red = [0.84, 0.20, 0.15];
  for (const c of centres) {
    const rise = c === 0 ? 26 : 20;
    let p = null;
    for (let k = -8; k <= 8; k++) {
      const u = k / 8, x = c + u * span / 2, y = 6 + archY(u, rise);
      const q = at(x, y);
      if (p) f.beam(p, q, 1.3, red);
      if (k % 2 === 0 && Math.abs(k) < 8) f.beam(q, at(x, 6), 0.28, [0.90, 0.45, 0.38]);
      p = q;
    }
  }
}

function turbine(f, extra, lat, fwd) {
  const H = 34;
  f.cyl(lat, -4, fwd, 0.8, 1.5, H + 4, 9, WHITE);
  f.box(lat, H, fwd, 1.8, 1.8, 4.2, WHITE);
  const p = f.at(lat, H, fwd);
  extra.turbines.push({ x: p[0], y: p[1], z: p[2] });
}

// ---- Assembly -----------------------------------------------------------------------------------
function upload(gl, mb) {
  const v = mb.verts;
  let cx = 0, cz = 0;
  for (let i = 0; i < v.length; i += STRIDE) { cx += v[i]; cz += v[i + 2]; }
  cx /= v.length / STRIDE; cz /= v.length / STRIDE;
  let r = 0;
  for (let i = 0; i < v.length; i += STRIDE) r = Math.max(r, Math.hypot(v[i] - cx, v[i + 2] - cz));
  return { ...mb.upload(gl), cx, cz, r };
}

export function buildRouteWorld(gl, track) {
  const { nodes, roadHalfWidth: hw } = track;
  const N = nodes.length;
  for (let i = 0; i < N; i++) {
    let s = 0, c = 0;
    for (let k = -3; k <= 3; k++) if (nodes[i + k]) { s += nodes[i + k].turnRate; c++; }
    nodes[i].turnSmooth = s / c;
  }
  // Sea level sits just below the lowest coastal stretch of road
  track.seaY = Infinity;
  for (const n of nodes) {
    const z = zoneAt(track, n.km);
    if (['sea', 'deck'].some((k) => z.left === k || z.right === k)) track.seaY = Math.min(track.seaY, n.y - 3);
  }

  // Smooth how far the slopes reach, so neighbouring strips line up instead of forming spikes
  const caps = {};
  for (const sgn of [-1, 1]) {
    const raw = nodes.map((_, i) => sideReach(track, i, sgn, 120));
    const low = raw.map((_, i) => Math.min(...raw.slice(Math.max(0, i - 7), i + 8)));
    caps[sgn] = low.map((_, i) => { const w = low.slice(Math.max(0, i - 7), i + 8); return w.reduce((a, b) => a + b) / w.length; });
  }

  const chunks = [];
  for (let c0 = 0; c0 < N - 1; c0 += CHUNK) {
    const mb = new MeshBuilder();
    mb.quadMat = MAT.GROUND;
    for (let i = c0; i < Math.min(N - 1, c0 + CHUNK); i++) {
      const n0 = nodes[i], n1 = nodes[i + 1];
      paveRoad(mb, track, i);
      const zone = zoneAt(track, n0.km);
      const f = frame(mb, n0);
      f.hw = hw;
      for (const sgn of [-1, 1]) {
        const reachAt = (j, want) => Math.min(want, caps[sgn][j]);
        let r0 = null, r1 = null;
        const ctx = {
          i, n0, n1, sgn, hw, f, mb, track, rnd: hash01(i * 2 + (sgn > 0 ? 1 : 0)),
          reach(want) { r0 = reachAt(i, want); r1 = reachAt(i + 1, want); return r0; },
          // Quad strip along the road between two lateral offsets; far offsets follow the reach limit
          strip(a, ya, b, yb, col, lift = 0, farY = null) {
            const fix = (v) => (r0 !== null && v > hw + 2) ? v * (r1 / r0) : v;
            const a1 = fix(a), b1 = fix(b);
            const abs = farY ? farY(track) : null;
            const p = (n, lat, up) => [n.x + n.rx * lat * sgn, (abs !== null ? abs : n.y + up) + lift, n.z + n.rz * lat * sgn];
            mb.addQuad(p(n0, a, ya), p(n0, b, yb), p(n1, b1, yb), p(n1, a1, ya), col);
          }
        };
        ZONES[sgn < 0 ? zone.left : zone.right](ctx);
        // Close the outer edge so hillsides seen from another part of the route are solid
        // (inside a tight bend the slopes already meet in the middle)
        const bend = n0.turnSmooth * sgn;
        if (r0 !== null && !(bend > 0.02)) {
          const kind = sgn < 0 ? zone.left : zone.right;
          const top = { mountain: hillTop(r0), ridge: 12 + r0 * 0.12, volcano: 26, valley: -r0 * 0.75, grassvalley: -r0 * 0.7, hills: 34 }[kind];
          if (top > 0) { // far side of the hill rolls down instead of dropping off
            ctx.strip(r0, top, r0 * 1.5, top * 0.3, FOREST);
            ctx.strip(r0 * 1.5, top * 0.3, r0 * 1.8, -34, FOREST);
          } else {
            ctx.strip(r0, top, r0 * 1.4, top - 34, FOREST);
          }
        }
      }
      if (track.route.cameraNodes.includes(i)) {
        f.box(hw + 1, 1.7, 0, 0.18, 3.4, 0.18, [0.94, 0.78, 0.10]);
        f.box(hw + 1, 3.3, 0, 0.65, 0.78, 0.55, [0.85, 0.87, 0.90]);
      }
      if (i % 50 === 25) { // kilometre stone
        f.box(hw + 0.9, 0.5, 0, 0.5, 1, 0.22, [0.10, 0.45, 0.28]);
        f.box(hw + 0.9, 1.05, 0, 0.5, 0.14, 0.24, WHITE);
      }
    }
    chunks.push(upload(gl, mb));
  }

  const extra = { turbines: [], steam: [] };
  const landmarks = [];
  const decals = new MeshBuilder();
  for (const l of track.landmarks) {
    if (!l.kind) continue;
    const mb = new MeshBuilder();
    const f = frame(mb, nodes[l.i]);
    f.hw = hw;
    f.decals = decals;
    LANDMARKS[l.kind](f, l, extra, track);
    landmarks.push(upload(gl, mb));
  }
  // Start and finish lines
  const mb = new MeshBuilder();
  for (const [i, c] of [[4, [0.10, 0.55, 0.30]], [N - 8, [0.85, 0.16, 0.14]]]) {
    const f = frame(mb, nodes[i]);
    f.hw = hw;
    for (let k = 0; k < 10; k++) for (let j = 0; j < 2; j++) {
      f.box(-hw + (k + 0.5) * hw / 5, 0.02, j * 0.8, hw / 5, 0.04, 0.8, (k + j) % 2 ? WHITE : [0.1, 0.1, 0.12]);
    }
    if (track.route.closed || i === 4) arch(f, c);
  }
  landmarks.push({ ...upload(gl, mb), r: 1e9 });

  const rb = new MeshBuilder();
  for (let k = 0; k < 3; k++) {
    const a = k / 3 * Math.PI * 2;
    beam(rb, [0, 0, 2.6], [Math.cos(a) * 9, Math.sin(a) * 9, 2.6], 1.1, WHITE);
    beam(rb, [Math.cos(a) * 9, Math.sin(a) * 9, 2.6], [Math.cos(a) * 18, Math.sin(a) * 18, 2.6], 0.6, WHITE);
  }
  rb.addBox(0, 0, 2.5, 1.6, 1.6, 1.6, WHITE);
  return { chunks, landmarks, decalMesh: decals.verts.length ? decals.upload(gl) : null, rotorMesh: rb.upload(gl), turbines: extra.turbines, steam: extra.steam };
}

// Distant skyline placed by compass bearing. It follows the rider, so it always stays on the horizon.
export function buildRouteBackdrop(gl, track) {
  const mb = new MeshBuilder();
  const plain = new MeshBuilder(); // drawn with the same haze as the nearby world
  const id = track.route.id;
  const polar = (deg, d) => [Math.sin(deg * Math.PI / 180) * d, -Math.cos(deg * Math.PI / 180) * d];
  const base = id === 'pshan' ? -60 : -9;
  const F = 1500;
  const ground = id === 'sanchong' ? [0.40, 0.47, 0.40] : id === 'pshan' ? [0.13, 0.30, 0.18] : [0.34, 0.47, 0.30];
  plain.addQuad([-F, base, -F], [F, base, -F], [F, base, F], [-F, base, F], [...ground, MAT.LEAF]);
  const range = (a, b, d, lo, hi, c, seed) => addMountainRange(mb, 0, 0, base, a, b, d, lo, hi, c, seed);
  const blue = [0.32, 0.47, 0.50];
  if (id === 'sanchong') {
    range(-20, 75, 1150, 120, 290, blue, 1);                     // Datun and Qixing
    range(130, 260, 1200, 60, 160, blue, 4);
    range(282, 332, 1000, 120, 250, [0.27, 0.45, 0.38], 7);      // Guanyinshan
    for (let k = 0; k < 46; k++) { // Taipei skyline
      const [x, z] = polar(60 + k * 2.6, 760 + hash01(k) * 120), h = 30 + hash01(k + 9) * 70, t = 0.9 + hash01(k + 2) * 0.2;
      mb.addBox(x, h / 2 - 8, z, 16 + hash01(k + 4) * 14, h, 20, [0.56 * t, 0.62 * t, 0.68 * t, MAT.FACADE], k);
    }
    const [x, z] = polar(122, 740), glass = [0.36, 0.58, 0.60]; // Taipei 101
    mb.addCylinder(x, -9, z, 16, 21, 60, 4, glass);
    for (let k = 0; k < 8; k++) mb.addCylinder(x, 50 + k * 15, z, 17, 12, 15, 4, glass);
    mb.addCylinder(x, 170, z, 4, 7, 16, 8, glass);
    mb.addCone(x, 186, z, 2.5, 34, 7, WHITE);
  } else if (id === 'pshan') {
    mb.addQuad([-200, base + 2, -F], [F, base + 2, -F], [F, base + 2, -560], [-200, base + 2, -760], SEA);
    range(78, 338, 1180, 150, 330, [0.25, 0.42, 0.37], 3);
    range(90, 325, 900, 70, 190, [0.20, 0.38, 0.28], 6);
  } else {
    // Central Mountain Range to the east, Taiwan Strait to the west
    range(25, 172, 1250, 170, 360, [0.38, 0.51, 0.57], 2);
    range(35, 165, 950, 50, 140, [0.30, 0.46, 0.42], 8);
    mb.addQuad([-F, base + 1, -F], [-300, base + 1, -F], [-300, base + 1, F], [-F, base + 1, F], SEA);
  }
  return { ...mb.upload(gl), plain: plain.upload(gl) };
}
