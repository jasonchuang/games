import { MeshBuilder, MAT, addMountainRange } from './engine3d.js';

export function buildFengguizuiWorldMesh(gl, track) {
  const mb = new MeshBuilder();
  mb.quadMat = MAT.GROUND;
  const { nodes, roadHalfWidth } = track;
  const hw = roadHalfWidth;

  const cAsphaltA = [0.19, 0.21, 0.24, MAT.ASPHALT];
  const cAsphaltB = cAsphaltA;
  const cDoubleYellow = [0.95, 0.75, 0.12, 0];
  const cWhiteLine = [0.88, 0.90, 0.92, 0];
  const cWall = [0.50, 0.52, 0.53, MAT.CONCRETE];
  const cWallDark = cWall;
  const cGuard = [0.74, 0.77, 0.81, MAT.GLOSS];
  const cSlopeHigh = [0.17, 0.38, 0.21];
  const cSlopeMid = [0.22, 0.45, 0.24];
  const cValley = [0.12, 0.28, 0.16];
  const cMirrorOrange = [0.96, 0.40, 0.08];
  const cPoleYellow = [0.94, 0.78, 0.10];

  for (let i = 0; i < nodes.length - 1; i++) {
    const n0 = nodes[i];
    const n1 = nodes[i + 1];
    const pt = (n, lat, dy = 0) => [n.x + n.rx * lat, n.y + dy, n.z + n.rz * lat];

    // Asphalt road ribbon
    const roadCol = (i % 2 === 0) ? cAsphaltA : cAsphaltB;
    mb.addQuad(pt(n0, -hw), pt(n0, hw), pt(n1, hw), pt(n1, -hw), roadCol);

    // White edge lines
    mb.addQuad(pt(n0, -hw + 0.22, 0.015), pt(n0, -hw + 0.38, 0.015), pt(n1, -hw + 0.38, 0.015), pt(n1, -hw + 0.22, 0.015), cWhiteLine);
    mb.addQuad(pt(n0, hw - 0.38, 0.015), pt(n0, hw - 0.22, 0.015), pt(n1, hw - 0.22, 0.015), pt(n1, hw - 0.38, 0.015), cWhiteLine);

    // Taiwan mountain double-yellow centerline (雙黃線)
    mb.addQuad(pt(n0, -0.16, 0.018), pt(n0, -0.05, 0.018), pt(n1, -0.05, 0.018), pt(n1, -0.16, 0.018), cDoubleYellow);
    mb.addQuad(pt(n0, 0.05, 0.018), pt(n0, 0.16, 0.018), pt(n1, 0.16, 0.018), pt(n1, 0.05, 0.018), cDoubleYellow);

    const t = n0.t;
    const isStream = t < 0.36;          // 外雙溪溪谷段
    const isRidge = t > 0.8;            // 風櫃嘴稜線芒草原
    const rnd = hash01(i);

    // Left side: Mountain slope + concrete retaining wall (山壁擋土牆)
    const hasWall = !isRidge && (i % 18 < 13);
    const slopeCol = isRidge ? [0.46, 0.56, 0.28] : cSlopeHigh;
    // Far upper slope so no sky holes appear behind trees
    mb.addQuad(pt(n0, -hw - 14.0, hasWall ? 14.5 : 13.0), pt(n1, -hw - 14.0, hasWall ? 14.5 : 13.0),
      pt(n1, -hw - 46.0, isRidge ? 22.0 : 38.0), pt(n0, -hw - 46.0, isRidge ? 22.0 : 38.0), isRidge ? [0.52, 0.58, 0.32] : [0.13, 0.31, 0.17]);
    if (isRidge && !hasWall) {
      mb.addQuad(pt(n0, -hw, 0), pt(n1, -hw, 0), pt(n1, -hw - 14.0, 13.0), pt(n0, -hw - 14.0, 13.0), slopeCol);
      // 芒草 silver-grass tufts on the summit ridge
      for (let k = 0; k < 3; k++) {
        const g = pt(n0, -hw - 1.5 - k * 3.2 - rnd * 2, 1.2 + k * 2.8);
        addSilverGrass(mb, g[0], g[1], g[2], 0.8 + hash01(i * 3 + k) * 0.7);
      }
      const g2 = pt(n0, hw + 1.6 + rnd * 3, -0.6 - rnd * 1.5);
      addSilverGrass(mb, g2[0], g2[1], g2[2], 0.9 + rnd * 0.6);
    }
    if (isRidge) {
      // skip forest generation below; use grassland instead
    }
    if (hasWall) {
      mb.addQuad(pt(n0, -hw - 0.2, 0), pt(n1, -hw - 0.2, 0), pt(n1, -hw - 0.7, 3.2), pt(n0, -hw - 0.7, 3.2), (i % 2 === 0) ? cWall : cWallDark);
      mb.addQuad(pt(n0, -hw - 0.7, 3.2), pt(n1, -hw - 0.7, 3.2), pt(n1, -hw - 14.0, 14.5), pt(n0, -hw - 14.0, 14.5), cSlopeHigh);
      // Moss streaks on the concrete wall
      if (i % 5 === 0) mb.addQuad(pt(n0, -hw - 0.25, 0.4), pt(n1, -hw - 0.25, 0.4), pt(n1, -hw - 0.62, 2.9), pt(n0, -hw - 0.62, 2.9), [0.30, 0.40, 0.26]);
    } else if (!isRidge) {
      mb.addQuad(pt(n0, -hw, 0), pt(n1, -hw, 0), pt(n1, -hw - 15.0, 13.0), pt(n0, -hw - 15.0, 13.0), cSlopeMid);
    }

    // Right side: Valley drop-off + W-beam Guardrail (山谷護欄)
    mb.addQuad(pt(n0, hw, 0), pt(n0, hw + 1.2, -0.3), pt(n1, hw + 1.2, -0.3), pt(n1, hw, 0), [0.32, 0.34, 0.32]);
    mb.addQuad(pt(n0, hw + 1.2, -0.3), pt(n0, hw + 22.0, -16.0), pt(n1, hw + 22.0, -16.0), pt(n1, hw + 1.2, -0.3), isRidge ? [0.40, 0.50, 0.26] : cValley);
    if (isStream) {
      // 外雙溪: rocky stream bed, water ribbon and far forested bank
      mb.addQuad(pt(n0, hw + 22.0, -16.0), pt(n0, hw + 31.0, -16.2), pt(n1, hw + 31.0, -16.2), pt(n1, hw + 22.0, -16.0), [0.48, 0.47, 0.42]);
      mb.addQuad(pt(n0, hw + 24.0, -15.85), pt(n0, hw + 29.0, -15.85), pt(n1, hw + 29.0, -15.85), pt(n1, hw + 24.0, -15.85), [0.24, 0.50, 0.56, MAT.WATER]);
      mb.addQuad(pt(n0, hw + 31.0, -16.2), pt(n0, hw + 52.0, 8.0), pt(n1, hw + 52.0, 8.0), pt(n1, hw + 31.0, -16.2), [0.14, 0.34, 0.18]);
      if (i % 3 === 0) {
        const r1 = pt(n0, hw + 23.5 + rnd * 6, -15.7);
        mb.addBox(r1[0], r1[1], r1[2], 1.0 + rnd, 0.7 + rnd * 0.5, 0.9 + rnd * 0.8, [0.62, 0.61, 0.56], rnd * 3);
      }
      if (i % 4 === 1) {
        const fb = pt(n0, hw + 36 + rnd * 10, -10 + rnd * 8);
        addBroadleaf(mb, fb[0], fb[1], fb[2], 1.4 + rnd * 0.8);
      }
    } else {
      mb.addQuad(pt(n0, hw + 22.0, -16.0), pt(n0, hw + 50.0, -40.0), pt(n1, hw + 50.0, -40.0), pt(n1, hw + 22.0, -16.0), isRidge ? [0.36, 0.46, 0.24] : [0.10, 0.25, 0.14]);
    }

    // Guardrail beam
    mb.addQuad(pt(n0, hw + 0.15, 0.45), pt(n1, hw + 0.15, 0.45), pt(n1, hw + 0.15, 0.78), pt(n0, hw + 0.15, 0.78), cGuard);
    if (i % 2 === 0) {
      const pPost = pt(n0, hw + 0.2, 0.4);
      mb.addBox(pPost[0], pPost[1], pPost[2], 0.14, 0.85, 0.14, [0.45, 0.48, 0.52], n0.heading);
      // Red/white reflector on steep curves
      if (Math.abs(n0.turnRate) > 0.04) {
        mb.addBox(pPost[0], pPost[1] + 0.46, pPost[2], 0.18, 0.14, 0.18, [0.95, 0.18, 0.15], n0.heading);
      }
    }

    // Taiwan Mountain Convex Mirror (橘色山道反光鏡) on sharp bends
    if (Math.abs(n0.turnRate) > 0.048 && i % 7 === 0) {
      const side = n0.turnRate > 0 ? -hw - 0.35 : hw + 0.45;
      const mp = pt(n0, side, 0);
      mb.addBox(mp[0], mp[1] + 1.35, mp[2], 0.12, 2.7, 0.12, cPoleYellow, n0.heading);
      mb.addBox(mp[0], mp[1] + 2.7, mp[2], 0.82, 0.82, 0.16, cMirrorOrange, n0.heading + 0.4);
      mb.addBox(mp[0], mp[1] + 2.7, mp[2], 0.62, 0.62, 0.20, [0.72, 0.84, 0.92], n0.heading + 0.4);
    }

    // Taiwan Speed Camera (區間測速 / 國家級追焦照相桿) at select spots
    if (i === 95 || i === 245 || i === 345) {
      const sp = pt(n0, hw + 0.55, 0);
      mb.addBox(sp[0], sp[1] + 1.7, sp[2], 0.18, 3.4, 0.18, cPoleYellow, n0.heading);
      mb.addBox(sp[0], sp[1] + 3.3, sp[2], 0.65, 0.78, 0.55, [0.85, 0.87, 0.90], n0.heading);
      mb.addBox(sp[0], sp[1] + 2.4, sp[2], 0.55, 0.55, 0.08, [0.95, 0.80, 0.10], n0.heading);
    }

    // 路邊土地公廟 (roadside earth-god shrines)
    if (i === 48 || i === 214) {
      const sh = pt(n0, -hw - 1.6, 0);
      mb.addBox(sh[0], sh[1] + 0.25, sh[2], 1.9, 0.5, 1.6, [0.62, 0.62, 0.60], n0.heading);
      mb.addBox(sh[0], sh[1] + 1.1, sh[2], 1.4, 1.2, 1.2, [0.80, 0.16, 0.12], n0.heading);
      mb.addBox(sh[0], sh[1] + 1.0, sh[2], 0.6, 0.7, 1.25, [0.18, 0.10, 0.08], n0.heading);
      mb.addCone(sh[0], sh[1] + 1.7, sh[2], 1.25, 0.7, 4, [0.92, 0.48, 0.12]);
      mb.addBox(sh[0] + n0.fx * 0.2, sh[1] + 0.9, sh[2] + n0.fz * 0.2, 0.25, 0.25, 0.25, [0.98, 0.80, 0.20], n0.heading);
    }

    // Yangmingshan forest: 筆筒樹 tree ferns, 樟樹/相思樹 broadleaf and 竹林 bamboo clumps
    if (!isRidge) {
      if (i % 3 === 0) {
        const treeL = pt(n0, -hw - 2.6 - (i % 5) * 1.4, hasWall ? 3.5 + (i % 4) * 1.1 : 1.5 + (i % 4));
        const kind = Math.floor(rnd * 3);
        const sc = 0.85 + (i % 4) * 0.28;
        if (kind === 0) addTreeFern(mb, treeL[0], treeL[1], treeL[2], sc);
        else if (kind === 1) addBambooClump(mb, treeL[0], treeL[1], treeL[2], sc);
        else addBroadleaf(mb, treeL[0], treeL[1], treeL[2], sc);
      }
      if (i % 6 === 2) {
        const treeL2 = pt(n0, -hw - 18 - rnd * 20, 16 + rnd * 14);
        addBroadleaf(mb, treeL2[0], treeL2[1], treeL2[2], 1.6 + rnd);
      }
      if (i % 4 === 0) {
        const treeR = pt(n0, hw + 2.4 + (i % 4) * 1.3, -1.6 - (i % 3) * 0.9);
        if (rnd > 0.5) addTreeFern(mb, treeR[0], treeR[1], treeR[2], 0.9 + (i % 3) * 0.25);
        else addTree(mb, treeR[0], treeR[1], treeR[2], 0.9 + (i % 3) * 0.25, i % 3 === 0);
      }
    } else if (i % 9 === 0) {
      // sparse wind-bent shrubs on the ridge
      const sb = pt(n0, -hw - 6 - rnd * 8, 5 + rnd * 6);
      addBroadleaf(mb, sb[0], sb[1], sb[2], 0.7 + rnd * 0.4);
    }
  }

  // 擎天崗-style water buffalo grazing on the summit grassland
  for (let k = 0; k < 4; k++) {
    const bn = nodes[nodes.length - 40 + k * 9];
    const lat = (k % 2 === 0) ? -hw - 7 - k * 2 : hw + 6 + k;
    const by = bn.y + (lat < 0 ? 6.5 + k : -4.5);
    addBuffalo(mb, bn.x + bn.rx * lat, by, bn.z + bn.rz * lat, bn.heading + k * 1.3);
  }

  // Summit food stalls / blue tarps (風櫃嘴 涼亭旁攤販) and stone marker
  {
    const sn = nodes[nodes.length - 14];
    for (let k = 0; k < 2; k++) {
      const lat = -hw - 2.2;
      const off = k * 3.2;
      const sx = sn.x + sn.rx * lat + sn.fx * off, sz = sn.z + sn.rz * lat + sn.fz * off;
      mb.addBox(sx, sn.y + 0.5, sz, 2.4, 1.0, 1.6, [0.85, 0.80, 0.70], sn.heading);
      mb.addBox(sx, sn.y + 2.1, sz, 2.8, 0.12, 2.2, [0.15, 0.45, 0.85], sn.heading);
      for (const dx of [-1.2, 1.2]) mb.addBox(sx + sn.rx * dx, sn.y + 1.05, sz + sn.rz * dx, 0.08, 2.1, 0.08, [0.7, 0.7, 0.72], sn.heading);
    }
    const mk = nodes[nodes.length - 5];
    const mx = mk.x + mk.rx * (hw + 1.4), mz = mk.z + mk.rz * (hw + 1.4);
    mb.addBox(mx, mk.y + 0.9, mz, 1.6, 1.8, 0.5, [0.55, 0.55, 0.52], mk.heading);
    mb.addBox(mx, mk.y + 1.2, mz, 0.9, 0.9, 0.52, [0.75, 0.18, 0.14], mk.heading);
  }

  // Start Landmark: 楓林橋 Red Steel Arch Bridge (0.0K, 175m)
  const sNode = nodes[2];
  for (let side of [-1, 1]) {
    const bx = sNode.x + sNode.rx * side * (hw + 0.3);
    const bz = sNode.z + sNode.rz * side * (hw + 0.3);
    mb.addBox(bx, sNode.y + 2.5, bz, 0.55, 5.0, 0.55, [0.84, 0.18, 0.16], sNode.heading);
  }
  mb.addBox(sNode.x, sNode.y + 5.1, sNode.z, hw * 2.2, 0.75, 0.65, [0.86, 0.20, 0.16], sNode.heading);
  mb.addBox(sNode.x, sNode.y + 5.85, sNode.z, hw * 1.6, 0.5, 0.4, [0.95, 0.78, 0.15], sNode.heading);

  // Summit Landmark: 風櫃嘴經典橘頂雙層圓形涼亭 (Fengguizui Iconic Two-Tier Pavilion, 6.1K, 600m)
  const endNode = nodes[nodes.length - 8];
  const px = endNode.x + endNode.rx * (hw + 3.8);
  const py = endNode.y;
  const pz = endNode.z + endNode.rz * (hw + 3.8);
  // Base platform
  mb.addCylinder(px, py - 0.3, pz, 4.2, 4.5, 0.7, 10, [0.65, 0.66, 0.68]);
  // 6 Red/Concrete pillars
  for (let k = 0; k < 6; k++) {
    const ang = (k / 6) * Math.PI * 2;
    mb.addBox(px + Math.cos(ang) * 3.0, py + 1.8, pz + Math.sin(ang) * 3.0, 0.35, 3.2, 0.35, [0.85, 0.82, 0.78]);
  }
  // Lower & upper iconic orange tiled pagoda roofs
  mb.addCone(px, py + 3.3, pz, 4.8, 1.45, 10, [0.92, 0.38, 0.10]);
  mb.addCylinder(px, py + 4.3, pz, 2.1, 2.1, 1.1, 8, [0.88, 0.85, 0.80]);
  mb.addCone(px, py + 5.3, pz, 3.1, 1.35, 10, [0.95, 0.42, 0.12]);
  // KOM Finish Arch right next to Fengguizui Pavilion
  for (let side of [-1, 1]) {
    const fx = endNode.x + endNode.rx * side * (hw + 0.25);
    const fz = endNode.z + endNode.rz * side * (hw + 0.25);
    mb.addBox(fx, endNode.y + 2.7, fz, 0.5, 5.4, 0.5, [0.14, 0.18, 0.24], endNode.heading);
  }
  mb.addBox(endNode.x, endNode.y + 5.3, endNode.z, hw * 2.2, 0.9, 0.5, [0.95, 0.46, 0.10], endNode.heading);

  return mb.upload(gl);
}

export function addTree(mb, x, y, z, scale, isBamboo) {
  if (isBamboo) { addBambooClump(mb, x, y, z, scale * 0.7); return; }
  // Tapering evergreen: overlapping leafy tiers instead of hard cones
  mb.addTube([x, y - 0.4, z], [x, y + 2.2 * scale, z], 0.2 * scale, 0.12 * scale, BARK, 6);
  const tone = 0.9 + hash01(x + z) * 0.25;
  for (let k = 0; k < 4; k++) {
    const r = (1.55 - k * 0.36) * scale;
    mb.addEllipsoid(x, y + (1.5 + k * 0.85) * scale, z, r, 0.85 * scale, r, leaf(0.15 * tone, (0.37 + k * 0.03) * tone, 0.19 * tone), 8, 4, 0.3, 0.55);
  }
}

const BARK = [0.34, 0.25, 0.17];
const leaf = (r, g, b) => [r, g, b, MAT.LEAF];

// Reusable Dynamic Meshes for Cyclists, Scooters (山道猴), Weapons & Pickups
export function buildDynamicActorMeshes(gl) {
  const mesh = (build) => { const mb = new MeshBuilder(); build(mb); return mb.upload(gl); };
  const gloss = (r, g, b) => [r, g, b, MAT.GLOSS];
  const BLACK = gloss(0.07, 0.075, 0.085);
  const SKIN = [0.86, 0.65, 0.50];
  const SILVER = gloss(0.75, 0.78, 0.82);

  // Frame: round carbon tubes around bottom bracket (0, .30, -.04)
  const bikeMesh = mesh((b) => {
    const PAINT = gloss(0.93, 0.95, 0.97), ACCENT = gloss(0.95, 0.38, 0.08);
    const bb = [0, 0.30, -0.04], seat = [0, 0.80, -0.20], head = [0, 0.80, 0.37], headLow = [0, 0.66, 0.41];
    b.addTube(bb, seat, 0.026, 0.02, PAINT, 8);
    b.addTube([0, 0.74, -0.18], head, 0.022, 0.024, PAINT, 8);
    b.addTube(bb, headLow, 0.036, 0.032, ACCENT, 8);
    b.addTube(headLow, head, 0.03, 0.028, PAINT, 8);
    for (const s of [-1, 1]) {
      b.addTube(bb, [s * 0.055, 0.34, -0.52], 0.015, 0.012, PAINT, 6);
      b.addTube([0, 0.70, -0.17], [s * 0.055, 0.34, -0.52], 0.012, 0.01, PAINT, 6);
      b.addTube([0, 0.67, 0.41], [s * 0.055, 0.34, 0.54], 0.018, 0.012, BLACK, 6);
      // Drop bars: tops, hood, curve, drop
      const pts = [[0, 0.87, 0.44], [s * 0.19, 0.87, 0.45], [s * 0.205, 0.86, 0.55], [s * 0.21, 0.79, 0.58], [s * 0.21, 0.73, 0.53], [s * 0.215, 0.72, 0.44]];
      for (let k = 1; k < pts.length; k++) b.addTube(pts[k - 1], pts[k], 0.014, 0.014, BLACK, 6, true);
      b.addTube([s * 0.205, 0.86, 0.53], [s * 0.205, 0.93, 0.59], 0.022, 0.016, BLACK, 6, true);
    }
    b.addTube([0, 0.80, 0.37], [0, 0.87, 0.44], 0.018, 0.018, BLACK, 6);
    b.addTube(seat, [0, 0.89, -0.23], 0.016, 0.016, BLACK, 6);
    b.addEllipsoid(0, 0.905, -0.27, 0.072, 0.022, 0.12, BLACK, 10, 5);
    b.addEllipsoid(0, 0.905, -0.14, 0.026, 0.018, 0.11, BLACK, 8, 5);
    b.addTorus(0.05, 0.30, -0.04, 0.085, 0.01, SILVER, 18, 5);
    b.addTube([0.05, 0.385, -0.04], [0.05, 0.38, -0.52], 0.006, 0.006, BLACK, 4);
    b.addTube([0.05, 0.215, -0.04], [0.05, 0.30, -0.52], 0.006, 0.006, BLACK, 4);
    b.addTube([0, 0.40, 0.03], [0, 0.56, 0.20], 0.034, 0.034, gloss(0.16, 0.62, 0.86), 8, true); // bottle
    b.addEllipsoid(0, 0.80, -0.30, 0.025, 0.03, 0.02, [1.6, 0.15, 0.1], 6, 4); // tail light
  });

  const wheelMesh = mesh((b) => {
    b.addTorus(0, 0, 0, 0.325, 0.016, [0.05, 0.05, 0.06], 32, 7);
    b.addTorus(0, 0, 0, 0.285, 0.030, gloss(0.13, 0.14, 0.16), 32, 7, 0.45);
    b.addTube([-0.04, 0, 0], [0.04, 0, 0], 0.022, 0.022, SILVER, 8, true);
    for (let k = 0; k < 14; k++) {
      const a = (k / 14) * Math.PI * 2;
      b.addTube([k % 2 ? 0.025 : -0.025, 0, 0], [0, Math.cos(a) * 0.265, Math.sin(a) * 0.265], 0.0035, 0.0035, SILVER, 3);
    }
    // Rim decals make the spin readable
    for (const a of [0.3, 0.3 + Math.PI]) for (let k = 0; k < 5; k++) {
      const t = a + k * 0.11;
      for (const s of [-1, 1]) b.addEllipsoid(s * 0.014, Math.cos(t) * 0.285, Math.sin(t) * 0.285, 0.003, 0.014, 0.014, [0.95, 0.95, 0.95], 5, 3);
    }
  });

  // Rider above the hips, hands on the hoods. Legs are posed separately every frame.
  function makeRiderTorso(jersey, helmet) {
    const J = jersey, H = gloss(...helmet), BIB = [0.07, 0.08, 0.10];
    return mesh((b) => {
      b.addEllipsoid(0, 0.97, -0.21, 0.155, 0.12, 0.15, BIB, 12, 7);
      b.addTube([0, 1.00, -0.17], [0, 1.18, 0.06], 0.135, 0.155, J, 12);
      b.addEllipsoid(0, 1.19, 0.08, 0.185, 0.135, 0.165, J, 14, 8);
      b.addTube([0, 1.10, -0.08], [0, 1.02, -0.17], 0.148, 0.14, J.map((v) => v * 0.72), 12); // rear pockets
      b.addEllipsoid(0, 1.30, 0.03, 0.05, 0.012, 0.09, [0.95, 0.95, 0.95], 6, 4);
      for (const s of [-1, 1]) {
        const sh = [s * 0.175, 1.22, 0.13], el = [s * 0.235, 1.02, 0.30], ha = [s * 0.205, 0.95, 0.55];
        b.addEllipsoid(...sh, 0.07, 0.07, 0.075, J, 10, 6);
        const mid = sh.map((v, k) => v + (el[k] - v) * 0.6);
        b.addTube(sh, mid, 0.058, 0.05, J, 9);
        b.addTube(mid, el, 0.043, 0.037, SKIN, 9);
        b.addTube(el, ha, 0.037, 0.026, SKIN, 9, true);
        b.addEllipsoid(s * 0.205, 0.955, 0.56, 0.032, 0.03, 0.045, [0.10, 0.10, 0.12], 8, 5);
      }
      b.addTube([0, 1.26, 0.16], [0, 1.37, 0.25], 0.055, 0.05, SKIN, 9);
      b.addEllipsoid(0, 1.42, 0.29, 0.085, 0.11, 0.098, SKIN, 12, 8);
      b.addEllipsoid(0, 1.475, 0.265, 0.108, 0.085, 0.150, H, 14, 8);
      for (const x of [-0.05, 0, 0.05]) b.addEllipsoid(x, 1.535, 0.25, 0.011, 0.028, 0.10, [0.08, 0.08, 0.1], 6, 5); // vents
      b.addEllipsoid(0, 1.43, 0.365, 0.078, 0.026, 0.028, gloss(0.12, 0.55, 0.75), 10, 5); // glasses
    });
  }

  // Unit limbs along +y from 0 to 1; the renderer stretches them between joints
  const limb = (r0, r1, c, c2 = c, split = 1) => mesh((b) => {
    b.addTube([0, 0, 0], [0, split, 0], r0, r0 + (r1 - r0) * split, c, 10);
    if (split < 1) b.addTube([0, split, 0], [0, 1, 0], r0 + (r1 - r0) * split, r1, c2, 10);
  });
  const shoeMesh = mesh((b) => {
    b.addEllipsoid(0, 0.02, 0.04, 0.045, 0.045, 0.125, gloss(0.95, 0.96, 0.98), 10, 6);
    b.addEllipsoid(0, -0.02, 0.04, 0.04, 0.014, 0.11, BLACK, 8, 4);
  });
  const jointMesh = mesh((b) => b.addEllipsoid(0, 0, 0, 1, 1, 1, SKIN, 10, 7));

  const scooterMesh = mesh((b) => {
    const RED = gloss(0.86, 0.12, 0.16), HOOD = [0.13, 0.14, 0.18];
    for (const z of [-0.55, 0.58]) {
      b.addTorus(0, 0.25, z, 0.19, 0.065, [0.06, 0.06, 0.07], 20, 8, 0.9);
      b.addTube([-0.05, 0.25, z], [0.05, 0.25, z], 0.12, 0.12, SILVER, 12, true);
    }
    b.addEllipsoid(0, 0.58, -0.42, 0.19, 0.20, 0.42, RED, 14, 8);           // tail fairing
    b.addTube([0, 0.33, -0.25], [0, 0.33, 0.30], 0.17, 0.15, gloss(0.16, 0.17, 0.20), 10, true); // floorboard
    b.addTube([0, 0.38, 0.33], [0, 0.90, 0.38], 0.19, 0.13, RED, 12, true);  // leg shield
    b.addEllipsoid(0, 0.43, 0.56, 0.10, 0.07, 0.24, RED, 10, 6);            // front fender
    b.addTube([0, 0.30, 0.56], [0, 0.95, 0.40], 0.035, 0.035, BLACK, 8);
    b.addTube([-0.30, 1.0, 0.33], [0.30, 1.0, 0.33], 0.022, 0.022, BLACK, 8, true);
    b.addEllipsoid(0, 0.92, 0.47, 0.10, 0.085, 0.06, [1.6, 1.5, 1.2], 10, 6); // headlight
    b.addEllipsoid(0, 0.60, -0.83, 0.11, 0.05, 0.04, [1.7, 0.15, 0.1], 8, 5);
    b.addEllipsoid(0, 0.79, -0.28, 0.15, 0.06, 0.36, BLACK, 10, 6);         // seat
    b.addTube([0.20, 0.30, -0.30], [0.24, 0.44, -0.92], 0.05, 0.075, SILVER, 10, true); // loud pipe
    for (const s of [-1, 1]) {
      b.addTube([s * 0.10, 0.88, -0.20], [s * 0.15, 0.78, 0.18], 0.085, 0.07, [0.16, 0.22, 0.36], 9, true);
      b.addTube([s * 0.15, 0.78, 0.18], [s * 0.14, 0.42, 0.14], 0.065, 0.05, [0.16, 0.22, 0.36], 9, true);
      b.addTube([s * 0.19, 1.36, -0.12], [s * 0.27, 1.12, 0.08], 0.065, 0.055, HOOD, 9, true);
      b.addTube([s * 0.27, 1.12, 0.08], [s * 0.26, 1.02, 0.32], 0.052, 0.04, HOOD, 9, true);
    }
    b.addTube([0, 0.90, -0.24], [0, 1.34, -0.14], 0.16, 0.19, HOOD, 12, true);
    b.addEllipsoid(0, 1.62, -0.06, 0.145, 0.155, 0.165, gloss(0.96, 0.80, 0.12), 14, 9);
    b.addEllipsoid(0, 1.62, 0.055, 0.115, 0.065, 0.065, gloss(0.06, 0.08, 0.12), 12, 6);
  });

  // Pickup: glowing capsule inside a golden ring
  const crateMesh = mesh((b) => {
    b.addTorus(0, 0.55, 0, 0.48, 0.045, gloss(0.98, 0.82, 0.25), 32, 8);
    b.addEllipsoid(0, 0.55, 0, 0.24, 0.30, 0.24, gloss(0.55, 0.95, 0.80), 16, 10);
    b.addTube([0, 0.82, 0], [0, 0.92, 0], 0.09, 0.07, gloss(0.95, 0.96, 0.98), 10, true);
  });
  const bottleMesh = mesh((b) => {
    b.addTube([0, 0, -0.16], [0, 0, 0.12], 0.10, 0.10, gloss(0.20, 0.72, 0.94), 12, true);
    b.addTube([0, 0, 0.18], [0, 0, 0.27], 0.06, 0.035, gloss(0.96, 0.97, 0.98), 10, true);
  });

  // Soft contact shadow: darkness is stored in the red channel and fades to the rim
  const shadowMesh = mesh((b) => {
    const N = 20;
    for (let k = 0; k < N; k++) {
      const a = (k / N) * Math.PI * 2, c = ((k + 1) / N) * Math.PI * 2, up = [0, 1, 0];
      b.vert([0, 0, 0], up, [0.62, 0, 0, MAT.SHADOW]);
      b.vert([Math.cos(a), 0, Math.sin(a)], up, [0, 0, 0, MAT.SHADOW]);
      b.vert([Math.cos(c), 0, Math.sin(c)], up, [0, 0, 0, MAT.SHADOW]);
    }
  });

  return {
    bikeMesh, wheelMesh, shoeMesh, jointMesh, shadowMesh, scooterMesh, crateMesh, bottleMesh,
    thighMesh: limb(0.082, 0.055, [0.07, 0.08, 0.10], SKIN, 0.72),
    shinMesh: limb(0.054, 0.034, SKIN, [0.94, 0.95, 0.96], 0.74),
    crankMesh: limb(0.014, 0.011, BLACK),
    playerTorso: makeRiderTorso([0.96, 0.42, 0.07], [0.97, 0.97, 0.98]),
    rivalTorsos: [
      makeRiderTorso([0.10, 0.55, 0.85], [0.12, 0.18, 0.28]),
      makeRiderTorso([0.13, 0.66, 0.38], [0.95, 0.95, 0.95]),
      makeRiderTorso([0.92, 0.72, 0.10], [0.14, 0.14, 0.17]),
      makeRiderTorso([0.84, 0.16, 0.30], [0.95, 0.82, 0.16])
    ]
  };
}

export function hash01(i) {
  const s = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

// 筆筒樹 (Yangmingshan tree fern): slim dark trunk with drooping fronds
export function addTreeFern(mb, x, y, z, s) {
  const h = 3.2 * s;
  mb.addTube([x, y - 0.4, z], [x, y + h, z], 0.13 * s, 0.09 * s, [0.24, 0.17, 0.12], 6);
  const N = 10;
  for (let k = 0; k < N; k++) {
    const a = (k / N) * Math.PI * 2 + s, ca = Math.cos(a), sa = Math.sin(a);
    const L = (1.9 + hash01(k + x) * 0.5) * s;
    const g = 0.5 + hash01(k * 3 + z) * 0.14;
    const col = leaf(g * 0.46, g, g * 0.38);
    // Each frond arches up, then droops to a point
    const spine = [[0, 0, 0.1], [0.35, 0.38, 0.30], [0.7, 0.22, 0.24], [1, -0.42, 0.02]].map(([d, up, w]) => {
      const c = [x + ca * L * d, y + h + up * s, z + sa * L * d];
      return [[c[0] - sa * w * s, c[1] - 0.06 * s, c[2] + ca * w * s], c, [c[0] + sa * w * s, c[1] - 0.06 * s, c[2] - ca * w * s]];
    });
    for (let j = 0; j < 3; j++) for (let m = 0; m < 2; m++) mb.flatQuad(spine[j][m], spine[j][m + 1], spine[j + 1][m + 1], spine[j + 1][m], col);
  }
}

// 樟樹 / 相思樹: rounded broadleaf canopy
export function addBroadleaf(mb, x, y, z, s) {
  const r = hash01(x * 1.3 + z), tone = 0.88 + r * 0.3;
  mb.addTube([x, y - 0.5, z], [x + 0.15 * s, y + 2.1 * s, z], 0.24 * s, 0.13 * s, BARK, 7);
  mb.addTube([x, y + 1.3 * s, z], [x - 0.8 * s, y + 2.4 * s, z + 0.3 * s], 0.1 * s, 0.05 * s, BARK, 5);
  const blob = (dx, dy, dz, w, h, g) => mb.addEllipsoid(x + dx * s, y + dy * s, z + dz * s, w * s, h * s, w * s,
    leaf(0.19 * tone + r * 0.05, g * tone, 0.17 * tone), 8, 5, 0.32, 0.55);
  const a = r * 6.28;
  blob(Math.cos(a) * 0.85, 2.5, Math.sin(a) * 0.85, 1.25, 0.95, 0.40);
  blob(Math.cos(a + 2.1) * 0.9, 2.7, Math.sin(a + 2.1) * 0.9, 1.2, 0.95, 0.43);
  blob(Math.cos(a + 4.2) * 0.8, 2.6, Math.sin(a + 4.2) * 0.8, 1.15, 0.9, 0.41);
  blob(0, 3.45, 0, 1.25, 1.0, 0.47);
}

// 竹林: clump of tall swaying bamboo stalks
export function addBambooClump(mb, x, y, z, s) {
  for (let k = 0; k < 5; k++) {
    const a = k * 1.256 + x, ca = Math.cos(a), sa = Math.sin(a);
    const h = (4.4 + (k % 3) * 0.9) * s;
    const foot = [x + ca * 0.35 * s, y - 0.3, z + sa * 0.35 * s];
    const mid = [x + ca * 0.6 * s, y + h * 0.65, z + sa * 0.6 * s];
    const tip = [x + ca * 1.5 * s, y + h, z + sa * 1.5 * s];
    mb.addTube(foot, mid, 0.07 * s, 0.055 * s, [0.50, 0.64, 0.28], 5);
    mb.addTube(mid, tip, 0.055 * s, 0.02 * s, [0.46, 0.60, 0.26], 5);
    for (const [u, w] of [[0.15, 0.75], [0.75, 0.6]]) {
      const c = mid.map((v, m) => v + (tip[m] - v) * u);
      mb.addEllipsoid(c[0], c[1], c[2], w * s, 0.62 * s, w * s, leaf(0.34, 0.58 - k * 0.02, 0.22), 6, 4, 0.5, 0.5);
    }
  }
}

// 芒草: pale silver-grass tufts typical of the Fengguizui ridge
export function addSilverGrass(mb, x, y, z, s) {
  for (let k = 0; k < 9; k++) {
    const a = k * 0.72 + x, ca = Math.cos(a), sa = Math.sin(a), lean = 0.35 + hash01(k + z) * 0.5;
    const h = (0.9 + hash01(k * 5 + x) * 0.6) * s, w = 0.07 * s;
    const foot = (d) => [x + ca * 0.12 * s - sa * d, y - 0.1, z + sa * 0.12 * s + ca * d];
    mb.addTri(foot(-w), foot(w), [x + ca * lean * s, y + h, z + sa * lean * s], [0.50, 0.58, 0.28]);
    if (k % 2 === 0) { // feathery plume on a bending stalk
      const b = [x + ca * 0.2 * s, y + h * 1.15, z + sa * 0.2 * s], t = [x + ca * 0.55 * s, y + h * 1.75, z + sa * 0.55 * s];
      mb.addTube([x, y, z], b, 0.012 * s, 0.012 * s, [0.66, 0.62, 0.40], 3);
      mb.addTube(b, t, 0.075 * s, 0.01 * s, [0.93, 0.89, 0.80], 5);
    }
  }
}

// 水牛: grazing water buffalo like on nearby 擎天崗
export function addBuffalo(mb, x, y, z, yaw) {
  const c = Math.cos(yaw), sn = Math.sin(yaw);
  const at = (side, up, f) => [x + sn * f + c * side, y + up, z - c * f + sn * side];
  const dark = [0.20, 0.19, 0.20], horn = [0.72, 0.68, 0.58];
  mb.addTube(at(0, 1.05, -0.75), at(0, 1.1, 0.65), 0.52, 0.48, dark, 10, true);
  mb.addTube(at(0, 1.1, 0.8), at(0, 0.95, 1.45), 0.3, 0.17, dark, 9, true);
  for (const s of [-1, 1]) {
    mb.addTube(at(s * 0.18, 1.2, 1.2), at(s * 0.6, 1.3, 1.0), 0.07, 0.05, horn, 6);
    mb.addTube(at(s * 0.6, 1.3, 1.0), at(s * 0.72, 1.55, 0.75), 0.05, 0.015, horn, 6);
    for (const f of [-0.75, 0.65]) mb.addTube(at(s * 0.3, 0.8, f), at(s * 0.3, -0.05, f), 0.14, 0.09, dark, 7);
  }
}

// Distant backdrop: 七星山/大屯山 ring of hazy mountains, basin floor and the 北海岸 sea
export function buildBackdropMesh(gl, track) {
  const mb = new MeshBuilder();
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const n of track.nodes) {
    minX = Math.min(minX, n.x); maxX = Math.max(maxX, n.x);
    minZ = Math.min(minZ, n.z); maxZ = Math.max(maxZ, n.z);
  }
  const cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2;
  const R = Math.max(maxX - minX, maxZ - minZ) / 2 + 260;
  const baseY = -45;
  // Basin floor
  const F = R * 1.6;
  mb.addQuad([cx - F, baseY, cz - F], [cx + F, baseY, cz - F], [cx + F, baseY, cz + F], [cx - F, baseY, cz + F], [0.14, 0.30, 0.18, MAT.LEAF]);
  // Sea toward the north coast (金山・萬里), seen from the summit
  const seaDir = Math.atan2(track.nodes[track.nodes.length - 1].z - cz, track.nodes[track.nodes.length - 1].x - cx);
  const sx = cx + Math.cos(seaDir) * R * 1.25, sz = cz + Math.sin(seaDir) * R * 1.25;
  const S = R * 0.9;
  mb.addQuad([sx - S, baseY + 3, sz - S], [sx + S, baseY + 3, sz - S], [sx + S, baseY + 3, sz + S], [sx - S, baseY + 3, sz + S], [0.16, 0.42, 0.58, MAT.WATER]);
  // Mountain ring, lower where the sea shows through
  const seaDeg = Math.atan2(Math.cos(seaDir), -Math.sin(seaDir)) * 180 / Math.PI;
  addMountainRange(mb, cx, cz, baseY, seaDeg + 32, seaDeg + 328, R + 260, 150, 330, [0.22, 0.38, 0.32], 2);
  addMountainRange(mb, cx, cz, baseY, seaDeg + 40, seaDeg + 320, R + 90, 60, 170, [0.18, 0.36, 0.25], 5);
  // 七星山 — tallest volcanic cone
  addMountainRange(mb, cx, cz, baseY, seaDeg + 80, seaDeg + 125, R + 330, 330, 450, [0.24, 0.40, 0.35], 9);
  return mb.upload(gl);
}
