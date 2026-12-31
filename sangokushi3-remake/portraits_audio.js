// 《三國志III》豪華重製版 — 160x160 精細彩繪立繪肖像引擎（光榮 PC-98 / SFC 厚塗插畫風）& 五聲 FM 合成配樂

const portraitCache = new Map();

const HERO_PRESETS = {
  '關羽':   { skin: '#b94838', beard: 'long5',  hat: 'greenWrap', robe: '#14532d', accent: '#eab308', brow: 'phoenix', prop: 'glaive', armor: true },
  '張飛':   { skin: '#8c533e', beard: 'tiger',  hat: 'bandGold',  robe: '#1e293b', accent: '#dc2626', brow: 'round',   prop: 'spear',  armor: true },
  '劉備':   { skin: '#efc8a2', beard: 'gentle', hat: 'impCrown',  robe: '#166534', accent: '#facc15', brow: 'kind',    prop: 'none',   armor: false },
  '諸葛亮': { skin: '#f6dcc0', beard: 'three',  hat: 'zhuge',     robe: '#f1f5f9', accent: '#0284c7', brow: 'serene',  prop: 'fan',    armor: false },
  '龐統':   { skin: '#c89b74', beard: 'stubble',hat: 'rustic',    robe: '#3f3f46', accent: '#a16207', brow: 'clever',  prop: 'scroll', armor: false },
  '趙雲':   { skin: '#f4d3b2', beard: 'clean',  hat: 'silverHelm',robe: '#e2e8f0', accent: '#38bdf8', brow: 'hero',    prop: 'spear',  armor: true },
  '馬超':   { skin: '#f3cfa9', beard: 'clean',  hat: 'lionHelm',  robe: '#f8fafc', accent: '#eab308', brow: 'fierce',  prop: 'spear',  armor: true },
  '黃忠':   { skin: '#d8a47f', beard: 'whiteLong', hat: 'goldHelm', robe: '#9a3412', accent: '#facc15', brow: 'fierce', prop: 'bow',   armor: true },
  '魏延':   { skin: '#b47452', beard: 'goatee', hat: 'hornHelm',  robe: '#7c2d12', accent: '#ca8a04', brow: 'fierce',  prop: 'glaive', armor: true },
  '姜維':   { skin: '#f2d1ae', beard: 'clean',  hat: 'goldHelm',  robe: '#15803d', accent: '#facc15', brow: 'hero',    prop: 'spear',  armor: true },

  '曹操':   { skin: '#e8bd94', beard: 'three',  hat: 'weiCrown',  robe: '#1e3a8a', accent: '#facc15', brow: 'hawk',    prop: 'sword',  armor: false },
  '司馬懿': { skin: '#ecd3b8', beard: 'three',  hat: 'tallCourt', robe: '#312e81', accent: '#c084fc', brow: 'sly',     prop: 'scroll', armor: false },
  '荀彧':   { skin: '#f5dac0', beard: 'gentle', hat: 'tallCourt', robe: '#1e40af', accent: '#eab308', brow: 'serene',  prop: 'scroll', armor: false },
  '郭嘉':   { skin: '#f7dfd0', beard: 'clean',  hat: 'silkCap',   robe: '#1d4ed8', accent: '#93c5fd', brow: 'clever',  prop: ' wine',  armor: false },
  '夏侯惇': { skin: '#c98a63', beard: 'goatee', hat: 'ironHelm',  robe: '#1e3a8a', accent: '#eab308', brow: 'eyepatch',prop: 'spear',  armor: true },
  '張遼':   { skin: '#e2b388', beard: 'three',  hat: 'goldHelm',  robe: '#1d4ed8', accent: '#facc15', brow: 'hero',    prop: 'glaive', armor: true },
  '許褚':   { skin: '#bf825b', beard: 'tiger',  hat: 'bandGold',  robe: '#374151', accent: '#d97706', brow: 'round',   prop: 'none',   armor: true },
  '典韋':   { skin: '#a86b47', beard: 'tiger',  hat: 'bandGold',  robe: '#78350f', accent: '#ef4444', brow: 'fierce',  prop: 'none',   armor: true },

  '孫堅':   { skin: '#d89d72', beard: 'goatee', hat: 'redHelm',   robe: '#9f1239', accent: '#facc15', brow: 'fierce',  prop: 'sword',  armor: true },
  '孫策':   { skin: '#eebc92', beard: 'clean',  hat: 'redHelm',   robe: '#be123c', accent: '#fde047', brow: 'hero',    prop: 'spear',  armor: true },
  '孫權':   { skin: '#ebbf96', beard: 'purple', hat: 'weiCrown',  robe: '#881337', accent: '#facc15', brow: 'hero',    prop: 'sword',  armor: false },
  '周瑜':   { skin: '#f8dec5', beard: 'clean',  hat: 'redSilk',   robe: '#be123c', accent: '#e2e8f0', brow: 'serene',  prop: 'scroll', armor: true },
  '陸遜':   { skin: '#f6d8bc', beard: 'clean',  hat: 'redSilk',   robe: '#9f1239', accent: '#facc15', brow: 'hero',    prop: 'sword',  armor: true },
  '甘寧':   { skin: '#cf9166', beard: 'stubble',hat: 'pirateRed', robe: '#7f1d1d', accent: '#fbbf24', brow: 'fierce',  prop: 'glaive', armor: true },
  '呂布':   { skin: '#e8b68a', beard: 'clean',  hat: 'lubuCrown', robe: '#7f1d1d', accent: '#facc15', brow: 'fierce',  prop: 'halberd',armor: true },
  '董卓':   { skin: '#c48664', beard: 'tiger',  hat: 'tyrant',    robe: '#3b0712', accent: '#eab308', brow: 'round',   prop: 'none',   armor: true },
  '袁紹':   { skin: '#f0d7b8', beard: 'gentle', hat: 'goldHelm',  robe: '#a16207', accent: '#fef08a', brow: 'hero',    prop: 'sword',  armor: true },
  '貂蟬':   { skin: '#fde6d4', beard: 'female', hat: 'phoenixPin',robe: '#be185d', accent: '#fde047', brow: 'female',  prop: 'flower', armor: false },
  '祝融':   { skin: '#d8966c', beard: 'female', hat: 'featherCr', robe: '#c2410c', accent: '#fde047', brow: 'female',  prop: 'none',   armor: true },
  '甘夫人': { skin: '#fce3cf', beard: 'female', hat: 'phoenixPin',robe: '#15803d', accent: '#fde047', brow: 'female',  prop: 'none',   armor: false }
};

export function getPortraitDataURL(officer) {
  const key = typeof officer === 'string' ? officer : officer.name;
  if (portraitCache.has(key)) return portraitCache.get(key);

  const S = 160;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d');

  const h = hashName(key);
  const war = officer && officer.war ? officer.war : 70;
  const int = officer && officer.int ? officer.int : 70;
  const isWarrior = war >= int;

  const p = HERO_PRESETS[key] || {
    skin: ['#ecc198', '#dfb084', '#cf966c', '#f2cda7', '#c58962'][h % 5],
    beard: war >= 84 ? (h % 2 === 0 ? 'tiger' : 'goatee') : (int >= 84 ? 'three' : (h % 3 === 0 ? 'clean' : 'gentle')),
    hat: isWarrior ? (war >= 85 ? 'goldHelm' : 'ironHelm') : (int >= 88 ? 'tallCourt' : 'silkCap'),
    robe: ['#1e3a8a', '#166534', '#7c2d12', '#334155', '#78350f', '#881337'][h % 6],
    accent: ['#eab308', '#cbd5e1', '#f59e0b'][h % 3],
    brow: war >= 85 ? 'fierce' : (int >= 85 ? 'serene' : 'hero'),
    prop: isWarrior ? (h % 2 === 0 ? 'spear' : 'none') : (int >= 88 ? 'scroll' : 'none'),
    armor: isWarrior && war >= 72
  };

  // 1. Rich Dramatic Atmospheric Backdrop (Koei oil-painted portrait vignette)
  const bg = ctx.createRadialGradient(S * 0.5, S * 0.42, 12, S * 0.5, S * 0.5, S * 0.72);
  bg.addColorStop(0, '#3e3326');
  bg.addColorStop(0.6, '#231d17');
  bg.addColorStop(1, '#100d0a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, S, S);

  // Subtle classical silk brocade lattice in background
  ctx.strokeStyle = 'rgba(212, 175, 55, 0.08)';
  ctx.lineWidth = 1;
  for (let i = -S; i < S * 2; i += 18) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + S, S); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(i + S, 0); ctx.lineTo(i, S); ctx.stroke();
  }

  // Weapon silhouette behind shoulder
  drawBackWeapon(ctx, p.prop);

  // 2. Torso, Robes & Shaded Lamellar Armor (魚鱗鎧 / 漢服錦袍)
  const robeGrad = ctx.createLinearGradient(30, 102, 130, 160);
  robeGrad.addColorStop(0, p.robe);
  robeGrad.addColorStop(1, '#090b10');
  ctx.fillStyle = robeGrad;
  ctx.beginPath();
  ctx.moveTo(16, 160);
  ctx.quadraticCurveTo(22, 112, 56, 106);
  ctx.lineTo(104, 106);
  ctx.quadraticCurveTo(138, 112, 144, 160);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#111';
  ctx.lineWidth = 2;
  ctx.stroke();

  if (p.armor) {
    // Metallic armor breastplate & scale pattern + monster-mask pauldrons
    const armGrad = ctx.createLinearGradient(40, 110, 120, 160);
    armGrad.addColorStop(0, '#94a3b8');
    armGrad.addColorStop(0.5, '#475569');
    armGrad.addColorStop(1, '#1e293b');
    ctx.fillStyle = armGrad;
    ctx.beginPath();
    ctx.moveTo(38, 160);
    ctx.lineTo(46, 114);
    ctx.lineTo(114, 114);
    ctx.lineTo(122, 160);
    ctx.closePath();
    ctx.fill();

    // Scale armor arcs
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.35)';
    ctx.lineWidth = 1.1;
    for (let y = 122; y < 158; y += 8) {
      for (let x = 48; x < 112; x += 10) {
        ctx.beginPath();
        ctx.arc(x + ((y % 16 === 0) ? 4 : 0), y, 4.5, 0, Math.PI);
        ctx.stroke();
      }
    }
    // Golden pauldrons (吞肩獸首)
    for (const sx of [27, 133]) {
      ctx.fillStyle = p.accent;
      ctx.beginPath();
      ctx.arc(sx, 128, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#422006';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
  }

  // Embroidered Cross-Collar (交領)
  ctx.strokeStyle = p.accent;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(58, 105);
  ctx.lineTo(80, 134);
  ctx.lineTo(102, 105);
  ctx.stroke();

  // 3. Neck & Shaded Anatomical Face
  ctx.fillStyle = shadeHex(p.skin, -18);
  ctx.fillRect(65, 92, 30, 20);

  // Ears
  ctx.fillStyle = shadeHex(p.skin, -10);
  ctx.beginPath();
  ctx.ellipse(45, 76, 6, 12, -0.1, 0, Math.PI * 2);
  ctx.ellipse(115, 76, 6, 12, 0.1, 0, Math.PI * 2);
  ctx.fill();

  // Head contour (wider strong jaw for warriors, refined oval for scholars/ladies)
  const jawW = p.beard === 'female' ? 24 : (p.brow === 'round' ? 33 : 29);
  const faceGrad = ctx.createRadialGradient(72, 66, 8, 80, 74, 44);
  faceGrad.addColorStop(0, shadeHex(p.skin, 14));
  faceGrad.addColorStop(0.7, p.skin);
  faceGrad.addColorStop(1, shadeHex(p.skin, -24));
  ctx.fillStyle = faceGrad;
  ctx.beginPath();
  ctx.moveTo(47, 52);
  ctx.quadraticCurveTo(46, 86, 80 - jawW * 0.55, 101);
  ctx.quadraticCurveTo(80, 107, 80 + jawW * 0.55, 101);
  ctx.quadraticCurveTo(114, 86, 113, 52);
  ctx.quadraticCurveTo(80, 36, 47, 52);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(30, 15, 8, 0.65)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // 4. Facial Features (Brows, Expressive Eyes, Shaded Nose, Mouth & Iconic Beards)
  drawEyesAndBrows(ctx, p.brow);

  // Shaded Nose Bridge
  ctx.strokeStyle = 'rgba(60, 28, 12, 0.48)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(79, 66);
  ctx.lineTo(77, 81);
  ctx.quadraticCurveTo(80, 84, 84, 81);
  ctx.stroke();

  drawDetailedBeard(ctx, p.beard);

  // 5. Detailed Helmets, Crowns, Headwraps & Pheasant Plumes
  drawDetailedHeadgear(ctx, p.hat, p.accent);

  // Foreground Iconic Prop (諸葛亮白羽扇 / 貂蟬牡丹)
  if (p.prop === 'fan') {
    // Zhuge Liang's Crane Feather Fan
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(112, 155);
    ctx.quadraticCurveTo(92, 124, 110, 108);
    ctx.quadraticCurveTo(126, 98, 138, 114);
    ctx.quadraticCurveTo(144, 134, 118, 155);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(115, 146); ctx.lineTo(108, 160); ctx.stroke();
  }

  // Classic Koei Double-Bevel Bronze Portrait Frame
  ctx.strokeStyle = '#b48a3e';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, S - 4, S - 4);
  ctx.strokeStyle = '#3b2a14';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(5, 5, S - 10, S - 10);

  const url = canvas.toDataURL();
  portraitCache.set(key, url);
  return url;
}

function drawBackWeapon(ctx, prop) {
  ctx.save();
  ctx.lineCap = 'round';
  if (prop === 'glaive' || prop === 'halberd' || prop === 'spear') {
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 4.5;
    ctx.beginPath(); ctx.moveTo(136, 18); ctx.lineTo(118, 155); ctx.stroke();
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.moveTo(136, 8);
    ctx.quadraticCurveTo(150, 20, 139, 36);
    ctx.lineTo(132, 30);
    ctx.closePath();
    ctx.fill();
    if (prop === 'halberd') {
      // 方天畫戟月牙刃
      ctx.beginPath();
      ctx.arc(141, 24, 10, -1.1, 1.1);
      ctx.strokeStyle = '#f1f5f9';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawEyesAndBrows(ctx, brow) {
  ctx.save();
  ctx.strokeStyle = '#18120e';
  ctx.fillStyle = '#18120e';

  if (brow === 'eyepatch') {
    // 夏侯惇霸氣獨眼龍皮眼罩
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(46, 59); ctx.lineTo(114, 71); ctx.stroke();
    ctx.fillStyle = '#111827';
    ctx.beginPath(); ctx.ellipse(64, 68, 11, 8, 0.1, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#d97706'; ctx.lineWidth = 1.4; ctx.stroke();
    drawSingleEye(ctx, 96, 68, false);
    ctx.strokeStyle = '#111'; ctx.lineWidth = 3.2;
    ctx.beginPath(); ctx.moveTo(86, 62); ctx.lineTo(107, 57); ctx.stroke();
    ctx.restore();
    return;
  }

  const isFemale = brow === 'female';
  drawSingleEye(ctx, 64, 69, isFemale);
  drawSingleEye(ctx, 96, 69, isFemale);

  // Expressive Eyebrows
  ctx.strokeStyle = '#17120e';
  ctx.lineWidth = isFemale ? 1.8 : 3.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  if (brow === 'fierce' || brow === 'phoenix' || brow === 'round') {
    ctx.moveTo(52, 57); ctx.lineTo(73, 63);
    ctx.moveTo(108, 57); ctx.lineTo(87, 63);
  } else if (brow === 'hawk' || brow === 'sly') {
    ctx.moveTo(53, 59); ctx.quadraticCurveTo(64, 56, 73, 63);
    ctx.moveTo(107, 59); ctx.quadraticCurveTo(96, 56, 87, 63);
  } else if (isFemale) {
    ctx.moveTo(54, 61); ctx.quadraticCurveTo(64, 57, 72, 61);
    ctx.moveTo(106, 61); ctx.quadraticCurveTo(96, 57, 88, 61);
    // Blush & Crimson Lips
    ctx.fillStyle = 'rgba(244, 114, 182, 0.28)';
    ctx.beginPath(); ctx.arc(57, 79, 7, 0, Math.PI * 2); ctx.arc(103, 79, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e11d48';
    ctx.beginPath(); ctx.ellipse(80, 91, 6, 3, 0, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.moveTo(53, 61); ctx.quadraticCurveTo(63, 58, 73, 61);
    ctx.moveTo(107, 61); ctx.quadraticCurveTo(97, 58, 87, 61);
  }
  ctx.stroke();
  ctx.restore();
}

function drawSingleEye(ctx, cx, cy, isFemale) {
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.ellipse(cx, cy, 7.5, isFemale ? 4.5 : 3.8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1e1510';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  ctx.fillStyle = '#1c130d';
  ctx.beginPath();
  ctx.arc(cx, cy, 3.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(cx - 1.1, cy - 1.1, 1.1, 0, Math.PI * 2);
  ctx.fill();
}

function drawDetailedBeard(ctx, beard) {
  if (beard === 'female') return;
  // Mouth line
  ctx.strokeStyle = '#5c2818';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(72, 91); ctx.quadraticCurveTo(80, 93, 88, 91); ctx.stroke();
  if (beard === 'clean') return;

  const col = beard === 'whiteLong' ? '#e2e8f0' : (beard === 'purple' ? '#6b2816' : '#171310');
  ctx.fillStyle = col;
  ctx.strokeStyle = col;

  if (beard === 'long5' || beard === 'whiteLong') {
    // 關羽/黃忠五綹飄逸長髯
    ctx.beginPath();
    ctx.moveTo(66, 88); ctx.quadraticCurveTo(80, 84, 94, 88);
    ctx.lineTo(90, 148); ctx.quadraticCurveTo(80, 158, 70, 148);
    ctx.closePath();
    ctx.fill();
  } else if (beard === 'tiger') {
    // 張飛/董卓炸裂燕頷虎鬚
    ctx.beginPath();
    ctx.moveTo(49, 82);
    ctx.quadraticCurveTo(80, 93, 111, 82);
    ctx.lineTo(116, 102);
    ctx.lineTo(98, 114);
    ctx.lineTo(80, 118);
    ctx.lineTo(62, 114);
    ctx.lineTo(44, 102);
    ctx.closePath();
    ctx.fill();
  } else if (beard === 'three') {
    // 諸葛亮/曹操/張遼三縷雅髯
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(68, 88); ctx.quadraticCurveTo(80, 85, 92, 88);
    ctx.moveTo(68, 89); ctx.quadraticCurveTo(64, 108, 66, 122);
    ctx.moveTo(80, 95); ctx.quadraticCurveTo(80, 114, 80, 130);
    ctx.moveTo(92, 89); ctx.quadraticCurveTo(96, 108, 94, 122);
    ctx.stroke();
  } else {
    // 短鬚 / 山羊鬍
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(70, 88); ctx.quadraticCurveTo(80, 85, 90, 88);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(74, 96); ctx.lineTo(80, 110); ctx.lineTo(86, 96);
    ctx.closePath();
    ctx.fill();
  }
}

function drawDetailedHeadgear(ctx, hat, accent) {
  ctx.save();
  if (hat === 'lubuCrown') {
    // 呂布紫金冠 + 雙長赤雉尾翎
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(74, 24); ctx.quadraticCurveTo(34, 2, 8, 18);
    ctx.moveTo(86, 24); ctx.quadraticCurveTo(126, 2, 152, 18);
    ctx.stroke();
    drawHelmetDome(ctx, '#d97706', '#fef08a', true);
  } else if (hat === 'zhuge') {
    // 諸葛亮高聳逍遙綸巾
    const g = ctx.createLinearGradient(50, 12, 110, 52);
    g.addColorStop(0, '#f1f5f9'); g.addColorStop(1, '#94a3b8');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(46, 52); ctx.lineTo(54, 15); ctx.quadraticCurveTo(80, 8, 106, 15); ctx.lineTo(114, 52);
    ctx.quadraticCurveTo(80, 44, 46, 52);
    ctx.fill();
    ctx.fillStyle = '#0284c7';
    ctx.beginPath(); ctx.arc(80, 38, 6, 0, Math.PI * 2); ctx.fill();
  } else if (hat === 'impCrown' || hat === 'weiCrown' || hat === 'tyrant') {
    // 君主冕冠 / 金冠
    const baseCol = hat === 'tyrant' ? '#1f2937' : '#b45309';
    ctx.fillStyle = baseCol;
    ctx.beginPath();
    ctx.moveTo(45, 50); ctx.lineTo(50, 22); ctx.lineTo(110, 22); ctx.lineTo(115, 50);
    ctx.quadraticCurveTo(80, 43, 45, 50);
    ctx.fill();
    ctx.fillStyle = '#facc15';
    ctx.fillRect(42, 16, 76, 7);
    ctx.fillRect(62, 9, 36, 8);
  } else if (hat === 'tallCourt' || hat === 'silkCap' || hat === 'rustic') {
    // 漢代文官進賢冠
    ctx.fillStyle = hat === 'rustic' ? '#44403c' : '#1e293b';
    ctx.beginPath();
    ctx.moveTo(46, 51); ctx.lineTo(49, 28); ctx.lineTo(111, 28); ctx.lineTo(114, 51);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(62, 12, 36, 18);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(47, 45, 66, 4);
  } else if (hat === 'greenWrap' || hat === 'redSilk' || hat === 'pirateRed') {
    const c = hat === 'greenWrap' ? '#15803d' : '#be123c';
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.moveTo(44, 53); ctx.quadraticCurveTo(46, 18, 80, 18); ctx.quadraticCurveTo(114, 18, 116, 53);
    ctx.quadraticCurveTo(80, 44, 44, 53);
    ctx.fill();
    ctx.fillStyle = '#facc15';
    ctx.beginPath(); ctx.arc(80, 42, 5, 0, Math.PI * 2); ctx.fill();
  } else if (hat === 'phoenixPin' || hat === 'featherCr') {
    // 古典仕女雲鬢 + 金步搖
    ctx.fillStyle = '#14110f';
    ctx.beginPath();
    ctx.arc(80, 42, 36, Math.PI, 0);
    ctx.arc(50, 62, 12, 0, Math.PI * 2);
    ctx.arc(110, 62, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#facc15';
    ctx.beginPath(); ctx.arc(80, 18, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f43f5e';
    ctx.beginPath(); ctx.arc(68, 22, 5, 0, Math.PI * 2); ctx.arc(92, 22, 5, 0, Math.PI * 2); ctx.fill();
  } else {
    // 武將兜鍪戰盔 (金盔 / 銀盔 / 鐵盔 / 紅纓盔)
    const helmCol = hat === 'goldHelm' ? '#ca8a04'
      : (hat === 'silverHelm' || hat === 'lionHelm' ? '#cbd5e1'
      : (hat === 'redHelm' ? '#991b1b' : '#475569'));
    drawHelmetDome(ctx, helmCol, accent, true);
  }
  ctx.restore();
}

function drawHelmetDome(ctx, mainCol, trimCol, withPlume) {
  if (withPlume) {
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.moveTo(80, 4); ctx.quadraticCurveTo(98, 8, 86, 24); ctx.lineTo(74, 24); ctx.quadraticCurveTo(64, 10, 80, 4);
    ctx.fill();
  }
  const g = ctx.createLinearGradient(45, 18, 115, 55);
  g.addColorStop(0, shadeHex(mainCol, 28));
  g.addColorStop(0.5, mainCol);
  g.addColorStop(1, shadeHex(mainCol, -30));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(43, 53);
  ctx.quadraticCurveTo(46, 18, 80, 18);
  ctx.quadraticCurveTo(114, 18, 117, 53);
  ctx.quadraticCurveTo(80, 43, 43, 53);
  ctx.fill();

  // Cheek guards (頓項護耳)
  ctx.fillRect(41, 51, 7, 26);
  ctx.fillRect(112, 51, 7, 26);

  ctx.strokeStyle = trimCol;
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(43, 51); ctx.quadraticCurveTo(80, 42, 117, 51); ctx.stroke();
}

function shadeHex(hex, amt) {
  const num = parseInt(hex.replace('#', ''), 16);
  const r = Math.max(0, Math.min(255, (num >> 16) + amt));
  const g = Math.max(0, Math.min(255, ((num >> 8) & 0xff) + amt));
  const b = Math.max(0, Math.min(255, (num & 0xff) + amt));
  return `rgb(${r},${g},${b})`;
}

function hashName(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) >>> 0;
  return h;
}

export class RetroPC98Audio {
  constructor() {
    this.ctx = null;
    this.bgmOn = false;
    this.sfxOn = true;
    this.timer = null;
    this.step = 0;
    this.battleMode = false;
  }
  init() {
    if (!this.ctx && typeof window !== 'undefined') {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  }
  note(freq, dur = 0.18, type = 'triangle', vol = 0.08, slide = null) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slide) osc.frequency.exponentialRampToValueAtTime(slide, now + dur);
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + dur);
  }
  click() { if (this.sfxOn) { this.init(); this.note(660, 0.045, 'square', 0.05, 880); } }
  confirm() {
    if (!this.sfxOn) return;
    this.init();
    this.note(523.25, 0.07, 'triangle', 0.09);
    setTimeout(() => this.note(659.25, 0.11, 'triangle', 0.09), 65);
  }
  sword() { if (this.sfxOn) { this.init(); this.note(920, 0.09, 'sawtooth', 0.11, 210); } }
  fire() { if (this.sfxOn) { this.init(); this.note(190, 0.28, 'sawtooth', 0.12, 75); } }
  horn() {
    if (!this.sfxOn) return;
    this.init();
    this.note(293.66, 0.16, 'sawtooth', 0.10);
    setTimeout(() => this.note(440, 0.34, 'sawtooth', 0.11), 150);
  }
  toggleBgm() {
    this.init();
    this.bgmOn = !this.bgmOn;
    if (this.bgmOn) {
      if (this.timer) clearInterval(this.timer);
      const calmMelody = [293.66, 329.63, 369.99, 440.0, 493.88, 440.0, 369.99, 329.63, 246.94, 293.66, 329.63, 293.66];
      const warMelody = [220.0, 220.0, 293.66, 329.63, 392.0, 329.63, 293.66, 261.63];
      this.timer = setInterval(() => {
        if (!this.bgmOn) return;
        const seq = this.battleMode ? warMelody : calmMelody;
        const f = seq[this.step % seq.length];
        this.note(f, this.battleMode ? 0.20 : 0.36, this.battleMode ? 'sawtooth' : 'triangle', 0.045);
        if (this.step % 4 === 0) this.note(f * 0.5, 0.35, 'sine', 0.04);
        this.step++;
      }, 340);
    } else if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    return this.bgmOn;
  }
}
