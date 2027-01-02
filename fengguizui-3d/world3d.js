import { MeshBuilder } from './engine3d.js';

export function buildFengguizuiWorldMesh(gl, track) {
  const mb = new MeshBuilder();
  const { nodes, roadHalfWidth } = track;
  const hw = roadHalfWidth;

  const cAsphaltA = [0.19, 0.21, 0.24];
  const cAsphaltB = [0.17, 0.19, 0.22];
  const cDoubleYellow = [0.95, 0.75, 0.12];
  const cWhiteLine = [0.88, 0.90, 0.92];
  const cWall = [0.46, 0.48, 0.50];
  const cWallDark = [0.35, 0.37, 0.39];
  const cGuard = [0.74, 0.77, 0.81];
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
      mb.addQuad(pt(n0, hw + 24.0, -15.85), pt(n0, hw + 29.0, -15.85), pt(n1, hw + 29.0, -15.85), pt(n1, hw + 24.0, -15.85), (i % 2) ? [0.30, 0.58, 0.66] : [0.36, 0.64, 0.72]);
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
  if (isBamboo) {
    mb.addBox(x, y + 1.4 * scale, z, 0.18 * scale, 2.8 * scale, 0.18 * scale, [0.32, 0.52, 0.22]);
    mb.addCone(x, y + 2.2 * scale, z, 1.25 * scale, 2.5 * scale, 6, [0.26, 0.58, 0.24]);
  } else {
    mb.addBox(x, y + 0.9 * scale, z, 0.38 * scale, 1.8 * scale, 0.38 * scale, [0.38, 0.26, 0.16]);
    mb.addCone(x, y + 1.5 * scale, z, 1.65 * scale, 2.3 * scale, 7, [0.14, 0.40, 0.19]);
    mb.addCone(x, y + 2.8 * scale, z, 1.25 * scale, 1.9 * scale, 7, [0.18, 0.48, 0.22]);
  }
}

// Reusable Dynamic Meshes for Cyclists, Scooters (山道猴), Weapons & Pickups
export function buildDynamicActorMeshes(gl) {
  // 1. Road Bike Frame + Wheels
  const bikeBuilder = new MeshBuilder();
  // Rear & Front carbon deep-section wheels
  bikeBuilder.addCylinder(0, 0.34, -0.52, 0.34, 0.34, 0.07, 12, [0.12, 0.13, 0.15], 'x');
  bikeBuilder.addCylinder(0, 0.34, -0.52, 0.24, 0.24, 0.08, 10, [0.28, 0.30, 0.34], 'x');
  bikeBuilder.addCylinder(0, 0.34, 0.54, 0.34, 0.34, 0.07, 12, [0.12, 0.13, 0.15], 'x');
  bikeBuilder.addCylinder(0, 0.34, 0.54, 0.24, 0.24, 0.08, 10, [0.28, 0.30, 0.34], 'x');
  // Frame tubes
  bikeBuilder.addBox(0, 0.58, 0.0, 0.07, 0.07, 0.92, [0.92, 0.94, 0.96]);
  bikeBuilder.addBox(0, 0.46, -0.25, 0.07, 0.48, 0.07, [0.92, 0.94, 0.96]);
  bikeBuilder.addBox(0, 0.54, 0.45, 0.07, 0.52, 0.08, [0.92, 0.94, 0.96]);
  // Drop handlebars & saddle
  bikeBuilder.addBox(0, 0.84, 0.48, 0.46, 0.06, 0.12, [0.16, 0.17, 0.19]);
  bikeBuilder.addBox(0, 0.82, -0.28, 0.14, 0.06, 0.26, [0.14, 0.14, 0.16]);
  const bikeMesh = bikeBuilder.upload(gl);

  // 2. Cyclist Torso + Helmet builder factory (per jersey color)
  function makeRiderTorso(jerseyCol, helmetCol) {
    const rb = new MeshBuilder();
    // Shorts/hips
    rb.addBox(0, 0.92, -0.20, 0.30, 0.22, 0.28, [0.13, 0.15, 0.18]);
    // Aero leaning torso
    rb.addBox(0, 1.14, 0.02, 0.34, 0.28, 0.52, jerseyCol);
    // Arms reaching hoods
    rb.addBox(-0.18, 1.00, 0.30, 0.09, 0.34, 0.12, [0.92, 0.74, 0.60]);
    rb.addBox(0.18, 1.00, 0.30, 0.09, 0.34, 0.12, [0.92, 0.74, 0.60]);
    // Head + Aero Helmet + Cycling Visor
    rb.addBox(0, 1.33, 0.26, 0.21, 0.22, 0.22, [0.92, 0.74, 0.60]);
    rb.addBox(0, 1.43, 0.24, 0.25, 0.14, 0.32, helmetCol);
    rb.addBox(0, 1.35, 0.37, 0.22, 0.08, 0.05, [0.10, 0.75, 0.95]);
    return rb.upload(gl);
  }

  // 3. Single Leg Mesh for animated pedaling / melee kicks
  const legBuilder = new MeshBuilder();
  legBuilder.addBox(0, -0.18, 0, 0.12, 0.38, 0.13, [0.90, 0.70, 0.56]);
  legBuilder.addBox(0, -0.38, 0.04, 0.12, 0.10, 0.22, [0.96, 0.96, 0.98]); // white cycling shoe
  const legMesh = legBuilder.upload(gl);

  // 4. Mountain Monkey Scooter ("山道猴改管車")
  const scooterBuilder = new MeshBuilder();
  scooterBuilder.addCylinder(0, 0.28, -0.50, 0.28, 0.28, 0.16, 10, [0.12, 0.12, 0.14], 'x');
  scooterBuilder.addCylinder(0, 0.28, 0.52, 0.28, 0.28, 0.16, 10, [0.12, 0.12, 0.14], 'x');
  // Loud neon scooter body + exhaust pipe (改裝排氣管)
  scooterBuilder.addBox(0, 0.52, -0.05, 0.44, 0.34, 1.15, [0.92, 0.16, 0.22]);
  scooterBuilder.addBox(0, 0.78, 0.38, 0.40, 0.42, 0.28, [0.18, 0.20, 0.24]);
  scooterBuilder.addBox(0.25, 0.38, -0.45, 0.10, 0.10, 0.52, [0.78, 0.80, 0.84]); // loud pipe
  // Rider in hoodie
  scooterBuilder.addBox(0, 1.05, -0.06, 0.38, 0.48, 0.32, [0.15, 0.15, 0.18]);
  scooterBuilder.addBox(0, 1.42, 0.02, 0.28, 0.28, 0.30, [0.95, 0.85, 0.15]); // full-face helmet
  const scooterMesh = scooterBuilder.upload(gl);

  // 5. Pickup Crate / Water Bottle Projectile / Spark Cube
  const crateBuilder = new MeshBuilder();
  crateBuilder.addBox(0, 0.45, 0, 0.55, 0.55, 0.55, [0.15, 0.85, 0.55]);
  crateBuilder.addBox(0, 0.45, 0, 0.62, 0.16, 0.62, [0.98, 0.84, 0.18]);
  const crateMesh = crateBuilder.upload(gl);

  const bottleBuilder = new MeshBuilder();
  bottleBuilder.addBox(0, 0, 0, 0.24, 0.24, 0.42, [0.18, 0.78, 0.98]);
  const bottleMesh = bottleBuilder.upload(gl);

  return {
    bikeMesh,
    playerTorso: makeRiderTorso([0.96, 0.45, 0.10], [0.98, 0.98, 0.98]),
    rivalTorsos: [
      makeRiderTorso([0.12, 0.68, 0.92], [0.14, 0.22, 0.30]),
      makeRiderTorso([0.18, 0.78, 0.42], [0.95, 0.95, 0.95]),
      makeRiderTorso([0.92, 0.75, 0.12], [0.20, 0.20, 0.22]),
      makeRiderTorso([0.88, 0.22, 0.28], [0.95, 0.85, 0.18])
    ],
    legMesh,
    scooterMesh,
    crateMesh,
    bottleMesh
  };
}

export function hash01(i) {
  const s = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

// 筆筒樹 (Yangmingshan tree fern): slim dark trunk with drooping fronds
export function addTreeFern(mb, x, y, z, s) {
  const h = 3.2 * s;
  mb.addBox(x, y + h * 0.5, z, 0.22 * s, h, 0.22 * s, [0.24, 0.17, 0.12]);
  const top = [x, y + h + 0.15 * s, z];
  const N = 7;
  for (let k = 0; k < N; k++) {
    const a = (k / N) * Math.PI * 2 + s;
    const ca = Math.cos(a), sa = Math.sin(a);
    const L = 2.0 * s;
    const mid = [x + ca * L * 0.55, y + h + 0.35 * s, z + sa * L * 0.55];
    const tip = [x + ca * L, y + h - 0.7 * s, z + sa * L];
    const w = 0.42 * s;
    const px = -sa * w, pz = ca * w;
    const col = (k % 2) ? [0.22, 0.52, 0.20] : [0.28, 0.60, 0.24];
    mb.addTri(top, [mid[0] + px, mid[1], mid[2] + pz], [mid[0] - px, mid[1], mid[2] - pz], col);
    mb.addTri([mid[0] + px, mid[1], mid[2] + pz], tip, [mid[0] - px, mid[1], mid[2] - pz], col);
  }
}

// 樟樹 / 相思樹: rounded broadleaf canopy
export function addBroadleaf(mb, x, y, z, s) {
  mb.addBox(x, y + 1.0 * s, z, 0.4 * s, 2.0 * s, 0.4 * s, [0.36, 0.25, 0.16]);
  mb.addCylinder(x, y + 1.7 * s, z, 2.0 * s, 1.3 * s, 1.0 * s, 8, [0.16, 0.40, 0.18]);
  mb.addCylinder(x, y + 2.7 * s, z, 1.2 * s, 2.0 * s, 0.9 * s, 8, [0.20, 0.47, 0.21]);
  mb.addCone(x, y + 3.6 * s, z, 1.2 * s, 0.7 * s, 8, [0.24, 0.52, 0.24]);
}

// 竹林: clump of tall swaying bamboo stalks
export function addBambooClump(mb, x, y, z, s) {
  for (let k = 0; k < 5; k++) {
    const a = k * 1.256;
    const r = 0.45 * s;
    const bx = x + Math.cos(a) * r, bz = z + Math.sin(a) * r;
    const h = (4.2 + (k % 3) * 0.9) * s;
    mb.addBox(bx, y + h * 0.5, bz, 0.13 * s, h, 0.13 * s, [0.46, 0.62, 0.26]);
    mb.addCone(bx + Math.cos(a) * 0.4 * s, y + h * 0.72, bz + Math.sin(a) * 0.4 * s, 0.9 * s, h * 0.42, 5, [0.30, 0.56, 0.22]);
  }
}

// 芒草: pale silver-grass tufts typical of the Fengguizui ridge
export function addSilverGrass(mb, x, y, z, s) {
  mb.addCone(x, y, z, 0.7 * s, 1.0 * s, 5, [0.50, 0.58, 0.30]);
  for (let k = 0; k < 4; k++) {
    const a = k * 1.6 + s;
    mb.addCone(x + Math.cos(a) * 0.35 * s, y + 0.8 * s, z + Math.sin(a) * 0.35 * s, 0.16 * s, 0.9 * s, 4, [0.90, 0.86, 0.74]);
  }
}

// 水牛: grazing water buffalo like on nearby 擎天崗
export function addBuffalo(mb, x, y, z, yaw) {
  const c = Math.cos(yaw), sn = Math.sin(yaw);
  const at = (f, u) => [x + sn * f, y + u, z - c * f];
  const dark = [0.20, 0.19, 0.20];
  mb.addBox(x, y + 1.0, z, 1.0, 0.9, 2.0, dark, yaw);
  const hd = at(1.15, 0.85);
  mb.addBox(hd[0], hd[1], hd[2], 0.6, 0.55, 0.7, dark, yaw);
  for (const side of [-1, 1]) {
    const hx = hd[0] + c * side * 0.45, hz = hd[2] + sn * side * 0.45;
    mb.addBox(hx, hd[1] + 0.3, hz, 0.55, 0.12, 0.14, [0.75, 0.70, 0.60], yaw);
    for (const f of [-0.7, 0.7]) {
      const lg = at(f, 0.3);
      mb.addBox(lg[0] + c * side * 0.35, lg[1], lg[2] + sn * side * 0.35, 0.2, 0.6, 0.2, dark, yaw);
    }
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
  mb.addQuad([cx - F, baseY, cz - F], [cx + F, baseY, cz - F], [cx + F, baseY, cz + F], [cx - F, baseY, cz + F], [0.12, 0.28, 0.16]);
  // Sea toward the north coast (金山・萬里), seen from the summit
  const seaDir = Math.atan2(track.nodes[track.nodes.length - 1].z - cz, track.nodes[track.nodes.length - 1].x - cx);
  const sx = cx + Math.cos(seaDir) * R * 1.25, sz = cz + Math.sin(seaDir) * R * 1.25;
  const S = R * 0.9;
  mb.addQuad([sx - S, baseY + 3, sz - S], [sx + S, baseY + 3, sz - S], [sx + S, baseY + 3, sz + S], [sx - S, baseY + 3, sz + S], [0.28, 0.50, 0.70]);
  // Mountain ring
  const M = 22;
  for (let k = 0; k < M; k++) {
    const a = (k / M) * Math.PI * 2 + hash01(k) * 0.2;
    let da = Math.abs(((a - seaDir + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
    const nearSea = da < 0.6;
    const dist = R + hash01(k + 50) * 160 + (nearSea ? 120 : 0);
    const mx = cx + Math.cos(a) * dist, mz = cz + Math.sin(a) * dist;
    let h = nearSea ? 50 + hash01(k + 9) * 40 : 150 + hash01(k + 7) * 160;
    let r = 140 + hash01(k + 3) * 120;
    if (k === 5) { h = 420; r = 260; } // 七星山 — tallest volcanic cone
    if (k === 9) { h = 340; r = 230; } // 大屯山
    const shade = 0.85 + hash01(k + 21) * 0.3;
    mb.addCone(mx, baseY, mz, r, h, 9, [0.20 * shade, 0.36 * shade, 0.30 * shade]);
    mb.addCone(mx + 40, baseY, mz - 30, r * 0.7, h * 0.65, 8, [0.16 * shade, 0.32 * shade, 0.24 * shade]);
  }
  return mb.upload(gl);
}
