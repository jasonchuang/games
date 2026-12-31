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

    // Left side: Mountain slope + concrete retaining wall (山壁擋土牆)
    const hasWall = (i % 18 < 13);
    if (hasWall) {
      mb.addQuad(pt(n0, -hw - 0.2, 0), pt(n1, -hw - 0.2, 0), pt(n1, -hw - 0.7, 3.2), pt(n0, -hw - 0.7, 3.2), (i % 2 === 0) ? cWall : cWallDark);
      mb.addQuad(pt(n0, -hw - 0.7, 3.2), pt(n1, -hw - 0.7, 3.2), pt(n1, -hw - 14.0, 14.5), pt(n0, -hw - 14.0, 14.5), cSlopeHigh);
    } else {
      mb.addQuad(pt(n0, -hw, 0), pt(n1, -hw, 0), pt(n1, -hw - 15.0, 13.0), pt(n0, -hw - 15.0, 13.0), cSlopeMid);
    }

    // Right side: Valley drop-off + W-beam Guardrail (山谷護欄)
    mb.addQuad(pt(n0, hw, 0), pt(n0, hw + 1.2, -0.3), pt(n1, hw + 1.2, -0.3), pt(n1, hw, 0), [0.32, 0.34, 0.32]);
    mb.addQuad(pt(n0, hw + 1.2, -0.3), pt(n0, hw + 22.0, -16.0), pt(n1, hw + 22.0, -16.0), pt(n1, hw + 1.2, -0.3), cValley);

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

    // Lush Yangmingshan Trees & Bamboo Groves
    if (i % 3 === 0) {
      const treeL = pt(n0, -hw - 2.6 - (i % 5) * 1.4, hasWall ? 3.5 + (i % 4) * 1.1 : 1.5 + (i % 4));
      addTree(mb, treeL[0], treeL[1], treeL[2], 0.85 + (i % 4) * 0.28, i % 2 === 0);
    }
    if (i % 4 === 0) {
      const treeR = pt(n0, hw + 2.4 + (i % 4) * 1.3, -1.6 - (i % 3) * 0.9);
      addTree(mb, treeR[0], treeR[1], treeR[2], 0.9 + (i % 3) * 0.25, i % 3 === 0);
    }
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

function addTree(mb, x, y, z, scale, isBamboo) {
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
