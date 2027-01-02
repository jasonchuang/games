// Cycling Trainer Physics, Web Bluetooth FTMS, GTA Mountain Combat & Web Audio Synth
import { windAt } from './routes.js';

export function sampleTrack(track, s) {
  const clamped = Math.max(0, Math.min(track.totalLength - 0.01, s));
  const idxFloat = clamped / track.stepLen;
  const i0 = Math.floor(idxFloat);
  const i1 = Math.min(track.nodes.length - 1, i0 + 1);
  const f = idxFloat - i0;
  const a = track.nodes[i0];
  const b = track.nodes[i1];

  let dh = b.heading - a.heading;
  while (dh > Math.PI) dh -= Math.PI * 2;
  while (dh < -Math.PI) dh += Math.PI * 2;
  const heading = a.heading + dh * f;
  const grade = a.grade + (b.grade - a.grade) * f;

  return {
    s: clamped,
    t: clamped / track.totalLength,
    x: a.x + (b.x - a.x) * f,
    y: a.y + (b.y - a.y) * f,
    z: a.z + (b.z - a.z) * f,
    heading,
    fx: Math.sin(heading),
    fz: -Math.cos(heading),
    rx: Math.cos(heading),
    rz: Math.sin(heading),
    grade,
    visualSlope: grade * 1.45,
    turnRate: a.turnRate + (b.turnRate - a.turnRate) * f,
    elev: a.elev + (b.elev - a.elev) * f,
    km: a.km + (b.km - a.km) * f
  };
}

export class SoundFX {
  constructor() {
    this.ctx = null;
    this.enabled = true;
  }
  init() {
    if (!this.ctx && typeof window !== 'undefined') {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }
  tone(freq, dur, type = 'triangle', vol = 0.12, slideTo = null) {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + dur);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + dur);
  }
  shift() { this.tone(540, 0.055, 'square', 0.07, 820); }
  kick() { this.tone(160, 0.13, 'sawtooth', 0.17, 50); }
  hit() {
    this.tone(115, 0.22, 'sawtooth', 0.23, 36);
    setTimeout(() => this.tone(720, 0.08, 'square', 0.09, 280), 28);
  }
  pickup() {
    this.tone(587, 0.08, 'sine', 0.13, 880);
    setTimeout(() => this.tone(880, 0.12, 'sine', 0.13, 1174), 68);
  }
  turbo() { this.tone(180, 0.42, 'sawtooth', 0.15, 640); }
  cameraFlash() { this.tone(1500, 0.06, 'sine', 0.12, 2500); }
  scooterHorn() { this.tone(330, 0.16, 'sawtooth', 0.10, 295); }
  pedalStroke(combo = 0) {
    this.tone(135 + Math.min(90, combo * 8), 0.065, 'triangle', 0.09, 82);
  }
  freehubClick() {
    this.tone(1850, 0.014, 'square', 0.025, 1200);
  }
}

const RIVAL_PROFILES = [
  { name: 'KOM 刷卡王', wkg: 4.45, lane: 1.3, torsoIdx: 0, quote: '風櫃嘴 Sub-20 借過刷卡！' },
  { name: '內湖空力哥', wkg: 4.10, lane: 2.0, torsoIdx: 1, quote: '板輪爬坡照樣輾過去！' },
  { name: '週末團練隊長', wkg: 3.75, lane: 1.0, torsoIdx: 2, quote: '跟好我的破風尾流！' },
  { name: '爬坡女武神', wkg: 4.28, lane: 1.6, torsoIdx: 3, quote: '前面 12% 陡坡快退檔！' },
  { name: '故宮晨騎阿伯', wkg: 3.30, lane: 2.5, torsoIdx: 2, quote: '少年仔踏頻轉順一點～' },
  { name: '三十萬課金戰士', wkg: 3.55, lane: 1.2, torsoIdx: 0, quote: '別刮到我的全內線碳車！' },
  { name: '你的 PR 幽靈車', wkg: 3.92, lane: 1.7, torsoIdx: 1, quote: '超越昨天的自己！' }
];

export function createInitialGameState(track, mode = 'trainer') {
  const rivals = RIVAL_PROFILES.map((p, idx) => ({
    id: `rival_${idx}`,
    type: 'cyclist',
    name: p.name,
    quote: track.route.quotes ? track.route.quotes[idx] : p.quote,
    torsoIdx: p.torsoIdx,
    s: 18 + idx * 28,
    lat: p.lane,
    targetLat: p.lane,
    vLat: 0,
    speed: 6.2,
    watts: Math.round(p.wkg * 66),
    wkg: p.wkg,
    lean: 0,
    pedalPhase: idx * 1.1,
    hp: 100,
    maxHp: 100,
    koTimer: 0,
    attackCooldown: 1.5 + idx * 0.35
  }));

  const crates = [];
  for (let s = 70; s < track.totalLength - 70; s += 80) {
    const kindList = ['turbo', 'bottle', 'gel'];
    const kind = kindList[Math.floor((s / 80) % kindList.length)];
    crates.push({
      s,
      lat: (((s * 13) % 60) / 10) - 2.6, // -2.6 .. +3.4
      kind,
      active: true,
      respawn: 0
    });
  }

  return {
    mode, // 'trainer' | 'gta'
    cameraMode: 'chase', // 'chase' | 'fpv'
    started: false,
    finished: false,
    finishRank: 1,
    elapsed: 0,
    avgWattsAccum: 0,
    avgWattsSamples: 0,
    maxWatts: 0,
    hitstop: 0,
    shake: 0,
    flashAlpha: 0,
    toast: { text: track.route.startToast, timer: 4.0, tone: 'info' },
    floatingTexts: [],
    projectiles: [],
    scooters: [],
    sparks: [],
    scooterSpawnTimer: 3.0,
    passedCameras: {},
    lastLandmarkIdx: 0,
    wind: null,
    windLabel: '',

    ble: {
      connected: false,
      deviceName: '',
      liveWatts: 0,
      liveCadence: 0
    },

    player: {
      s: 8,
      lat: 1.6, // Right-hand lane (Taiwan traffic)
      vLat: 0,
      speed: 2.2,
      autoErg: false, // Default to REAL MANUAL PEDALING!
      ergWatts: 255,
      manualWatts: 0,
      lastPedalSide: 0, // -1 left, +1 right
      pedalCombo: 0,
      freehubAccum: 0,
      pedalTapBoost: 0,
      watts: 0,
      weightKg: 68,
      gear: track.route.startGear, // 1..12
      cadence: 0,
      gearWarning: '',
      hr: 122,
      stamina: 100,
      sprinting: false,
      turboTimer: 0,
      drafting: false,
      draftTarget: '',
      lean: 0,
      pedalPhase: 0,
      kickTimer: 0,
      kickSide: 1,
      hp: 100,
      maxHp: 100,
      wastedTimer: 0,
      wanted: 0,
      kos: 0,
      cash: 0,
      bottles: 3,
      turbos: 1
    },
    rivals,
    crates
  };
}

export function triggerPedalStroke(state, side, sfx) {
  const p = state.player;
  if (!state.started || state.finished || p.wastedTimer > 0) return;
  sfx.init();

  // Alternating Left (-1) -> Right (+1) gives sweet-spot rhythm bonus!
  const alternated = p.lastPedalSide !== 0 && p.lastPedalSide !== side;
  p.lastPedalSide = side;
  if (alternated) {
    p.pedalCombo = Math.min(14, p.pedalCombo + 1);
  } else {
    p.pedalCombo = Math.max(0, p.pedalCombo - 1);
  }

  const impulse = alternated ? (145 + p.pedalCombo * 14) : 95;
  p.manualWatts = Math.min(760, Math.max(190, p.manualWatts * 0.72 + impulse));
  // Snap crank phase gently toward active foot downstroke and advance
  p.pedalPhase += alternated ? 1.45 : 0.95;
  sfx.pedalStroke(p.pedalCombo);
}

export function showToast(state, text, tone = 'info', duration = 2.8) {
  state.toast = { text, tone, timer: duration };
}

export function addFloatingText(state, x, y, z, text, color = '#fbbf24') {
  state.floatingTexts.push({ x, y, z, text, color, life: 1.25, maxLife: 1.25 });
}

export function spawnSparks(state, x, y, z, color = [1.0, 0.72, 0.15], count = 10) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const spd = 2.5 + Math.random() * 5.5;
    state.sparks.push({
      x, y, z,
      vx: Math.cos(a) * spd,
      vy: 1.8 + Math.random() * 4.2,
      vz: Math.sin(a) * spd,
      color,
      life: 0.42 + Math.random() * 0.25
    });
  }
}

// Player Actions
export function triggerMeleeKick(state, track, sfx) {
  const p = state.player;
  if (state.mode !== 'gta' || p.wastedTimer > 0 || p.kickTimer > 0.12) return;
  sfx.init();
  sfx.kick();
  p.kickTimer = 0.36;

  // Find closest rival or scooter within melee range
  let best = null;
  let bestDist = 4.5;
  const candidates = [...state.rivals, ...state.scooters];
  for (const c of candidates) {
    if (c.koTimer > 0) continue;
    const ds = Math.abs(c.s - p.s);
    const dl = Math.abs(c.lat - p.lat);
    const d = Math.hypot(ds * 0.85, dl);
    if (ds < 4.2 && dl < 2.8 && d < bestDist) {
      bestDist = d;
      best = c;
    }
  }

  if (best) {
    p.kickSide = best.lat >= p.lat ? 1 : -1;
    const dmg = best.type === 'scooter' ? 55 : 46;
    best.hp -= dmg;
    best.vLat += p.kickSide * 8.5;
    state.hitstop = 0.055;
    state.shake = 0.38;
    sfx.hit();

    const sample = sampleTrack(track, best.s);
    const wx = sample.x + sample.rx * best.lat;
    const wy = sample.y + 1.2;
    const wz = sample.z + sample.rz * best.lat;
    spawnSparks(state, wx, wy, wz, [1.0, 0.45, 0.12], 14);

    if (best.hp <= 0) {
      best.koTimer = 3.8;
      best.trampled = false;
      best.hp = best.maxHp;
      p.kos += 1;
      const bounty = best.type === 'scooter' ? 2500 : 1200;
      p.cash += bounty;
      p.stamina = Math.min(100, p.stamina + 25);
      p.wanted = Math.min(5, Math.floor(1 + p.kos / 2));
      addFloatingText(state, wx, wy + 0.5, wz, `💥 踹飛 KO! +NT$${bounty}`, '#f97316');
      showToast(state, `擊落「${best.name}」！可直接騎過去輾壓追擊！`, 'warn', 2.8);
    } else {
      addFloatingText(state, wx, wy + 0.3, wz, `🦵 -${dmg} HP!`, '#facc15');
    }
  } else {
    p.kickSide = p.kickSide * -1;
  }
}

export function triggerItemOrTurbo(state, track, sfx) {
  const p = state.player;
  if (p.wastedTimer > 0) return;
  sfx.init();

  if (state.mode === 'gta' && p.bottles > 0) {
    p.bottles -= 1;
    sfx.kick();
    state.projectiles.push({
      s: p.s + 1.8,
      lat: p.lat,
      speed: Math.max(22, p.speed + 16),
      life: 2.4
    });
    showToast(state, `🍼 投擲高壓水壺飛彈！(剩餘 ${p.bottles})`, 'info', 1.8);
  } else if (p.turbos > 0 && p.turboTimer <= 0) {
    p.turbos -= 1;
    p.turboTimer = 3.8;
    p.stamina = Math.min(100, p.stamina + 30);
    sfx.turbo();
    showToast(state, '🔥 1200W 電輔超載氮氣啟動！！', 'warn', 2.4);
  } else if (state.mode === 'trainer' && p.stamina > 18) {
    p.turboTimer = 2.5;
    p.stamina = Math.max(0, p.stamina - 18);
    sfx.turbo();
    showToast(state, '⚡ 站立抽車瓦數爆發！', 'info', 1.8);
  }
}

export async function connectSmartTrainerBLE(state) {
  if (typeof navigator === 'undefined' || !navigator.bluetooth) {
    showToast(state, '此預覽環境不支援 Web Bluetooth，請使用下方左右踏板踩踏！', 'warn', 3.4);
    return false;
  }
  try {
    const device = await navigator.bluetooth.requestDevice({
      filters: [{ services: ['cycling_power'] }, { services: ['fitness_machine'] }]
    });
    const server = await device.gatt.connect();
    state.ble.connected = true;
    state.ble.deviceName = device.name || 'BLE 智慧訓練台';

    try {
      const cpService = await server.getPrimaryService('cycling_power');
      const cpChar = await cpService.getCharacteristic('cycling_power_measurement');
      await cpChar.startNotifications();
      cpChar.addEventListener('characteristicvaluechanged', (e) => {
        const dv = e.target.value;
        const watts = dv.getInt16(2, true);
        if (watts >= 0 && watts < 2500) state.ble.liveWatts = watts;
      });
    } catch (_) {
      const ftms = await server.getPrimaryService('fitness_machine');
      const bikeChar = await ftms.getCharacteristic('indoor_bike_data');
      await bikeChar.startNotifications();
      bikeChar.addEventListener('characteristicvaluechanged', (e) => {
        const dv = e.target.value;
        if (dv.byteLength >= 8) {
          const cad = dv.getUint16(4, true) * 0.5;
          const watts = dv.getInt16(6, true);
          if (cad > 0 && cad < 220) state.ble.liveCadence = Math.round(cad);
          if (watts >= 0 && watts < 2500) state.ble.liveWatts = watts;
        }
      });
    }
    showToast(state, `✅ 已連線藍牙訓練台：${state.ble.deviceName}`, 'info', 3.5);
    return true;
  } catch (_) {
    showToast(state, '未選取藍牙訓練台，繼續使用手動踏板控制', 'info', 2.6);
    return false;
  }
}

export function stepSimulation(state, track, input, dtRaw, sfx) {
  if (!state.started || state.finished) return;
  const dt = Math.min(0.05, dtRaw);

  if (state.hitstop > 0) {
    state.hitstop -= dt;
    return;
  }

  state.elapsed += dt;
  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 1.4);
  if (state.flashAlpha > 0) state.flashAlpha = Math.max(0, state.flashAlpha - dt * 1.8);
  if (state.toast.timer > 0) state.toast.timer = Math.max(0, state.toast.timer - dt);

  const p = state.player;
  const hw = track.roadHalfWidth - 0.55;
  const pNode = sampleTrack(track, p.s);

  // Check Landmarks
  for (let i = state.lastLandmarkIdx + 1; i < track.landmarks.length; i++) {
    if (pNode.t >= track.landmarks[i].t) {
      state.lastLandmarkIdx = i;
      showToast(state, `📍 ${track.landmarks[i].name}${track.landmarks[i].note ? `｜${track.landmarks[i].note}` : ''}`, 'info', 3.0);
    }
  }

  // Northeast monsoon (only on routes that define wind)
  const wind = windAt(track, pNode, state.elapsed);
  state.wind = wind;
  if (wind && wind.label !== state.windLabel) {
    state.windLabel = wind.label;
    const text = {
      '東北季風': '🌬️ 東北季風順風！進重檔，開抽！',
      '大安大甲強側風': '⚠️ 大安大甲強側風！壓住車把，別被吹去外線',
      '西濱超級順風': '🚀 西濱超級順風！全程最快的一段！',
      '落山風': '⚠️ 落山風來襲！陣風忽大忽小，抓穩車把'
    }[wind.label];
    if (text && state.elapsed > 5) showToast(state, text, 'warn', 3.4);
  }

  // Speed Camera Flash (區間測速國家級追焦)
  for (const camIdx of track.route.cameraNodes) {
    const camS = camIdx * track.stepLen;
    if (!state.passedCameras[camIdx] && p.s >= camS) {
      state.passedCameras[camIdx] = true;
      const kmh = p.speed * 3.6;
      if (state.mode === 'gta' || kmh > 28) {
        state.flashAlpha = 0.82;
        sfx.cameraFlash();
        const bonus = Math.round(kmh * 35);
        p.cash += bonus;
        showToast(state, `📸 ${track.route.cameraText || '國家級區間追焦'}閃光！時速 ${kmh.toFixed(1)} km/h (+NT$${bonus})`, 'warn', 2.8);
      }
    }
  }

  // Wasted recovery in GTA mode
  if (p.wastedTimer > 0) {
    p.wastedTimer -= dt;
    p.speed *= 0.90;
    if (p.wastedTimer <= 0) {
      p.hp = 100;
      p.lat = 1.5;
      p.speed = 4.0;
      showToast(state, '💪 重新上卡回到賽道！快踩踏板加速！', 'info', 2.2);
    }
  } else {
    // 1. Real Manual Pedaling vs Auto-ERG Drivetrain
    p.pedalTapBoost = Math.max(0, p.pedalTapBoost - dt * 140);
    // Holding W / Up / holding either pedal button sustains smooth 245W pedaling; releasing coasts down to 0W!
    const holdingPedal = input.accel || input.holdPedalL || input.holdPedalR;
    if (p.autoErg) {
      if (input.accel) p.ergWatts = Math.min(460, p.ergWatts + dt * 140);
      if (input.brake) p.ergWatts = Math.max(100, p.ergWatts - dt * 190);
    } else {
      if (holdingPedal && p.manualWatts < 245) {
        p.manualWatts = Math.min(245, p.manualWatts + dt * 520);
      } else {
        // Natural crank momentum decay when you stop pedaling
        p.manualWatts = Math.max(0, p.manualWatts - dt * (holdingPedal ? 75 : 225));
      }
      if (p.manualWatts < 35) p.pedalCombo = 0;
    }

    let targetWatts = state.ble.connected
      ? state.ble.liveWatts
      : (p.autoErg ? (p.ergWatts + p.pedalTapBoost) : (p.manualWatts + p.pedalTapBoost));

    p.sprinting = Boolean((input.sprint && p.stamina > 4) || (!p.autoErg && targetWatts > 380 && p.stamina > 4));

    if (p.turboTimer > 0) {
      p.turboTimer -= dt;
      targetWatts = state.mode === 'gta' ? 1180 : 680;
    } else if (input.sprint && p.stamina > 4) {
      targetWatts += 220;
      p.stamina = Math.max(0, p.stamina - dt * 18);
    } else {
      const diff = targetWatts - 255;
      if (diff > 0) p.stamina = Math.max(0, p.stamina - (diff / 190) * dt * 7.2);
      else p.stamina = Math.min(100, p.stamina + dt * (10.0 - diff * 0.03));

      if (p.stamina < 5 && targetWatts > 210) {
        targetWatts = 195;
      }
    }

    // 12-Speed Gear Ratio & Cadence Efficiency
    const gearRatio = 0.58 + (p.gear - 1) * 0.145;
    const wheelCadence = (p.speed / gearRatio) * 19.5;
    const isCoasting = targetWatts < 15 && p.turboTimer <= 0;

    p.cadence = state.ble.connected && state.ble.liveCadence > 0
      ? state.ble.liveCadence
      : (isCoasting ? 0 : Math.round(Math.max(32, Math.min(138, wheelCadence * (0.75 + Math.min(0.45, targetWatts / 650))))));

    // Freehub ratchet clicking sound when coasting at speed!
    if (isCoasting && p.speed > 2.2) {
      p.freehubAccum += p.speed * dt * 3.4;
      if (p.freehubAccum >= 1) {
        p.freehubAccum = 0;
        sfx.freehubClick();
      }
    }

    let gearEfficiency = 1.0;
    p.gearWarning = '';
    if (p.turboTimer <= 0) {
      if (isCoasting && p.speed < 1.8) {
        p.gearWarning = '👟 請連點【左踩 / 右踩】(或按住踏板 / Z·X·W) 踩動曲柄爬坡！';
      } else if (!isCoasting && wheelCadence < 54 && pNode.grade > 0.06 && p.gear > 2) {
        gearEfficiency = 0.74;
        p.gearWarning = '⚠️ 陡坡齒比太重踩不動！快按 [-] 退輕檔！';
        p.stamina = Math.max(0, p.stamina - dt * 4);
      } else if (!isCoasting && wheelCadence > 118 && p.gear < 12) {
        gearEfficiency = 0.82;
        p.gearWarning = '⚙️ 踏頻空轉！請按 [+] 進重檔衝刺';
      }
    }

    p.watts = Math.round(targetWatts * gearEfficiency);
    state.avgWattsAccum += p.watts * dt;
    state.avgWattsSamples += dt;
    if (p.watts > state.maxWatts) state.maxWatts = p.watts;

    const targetHr = Math.min(196, 95 + (p.watts / p.weightKg) * 18 + (100 - p.stamina) * 0.25);
    p.hr += (targetHr - p.hr) * dt * 0.8;

    p.drafting = false;
    p.draftTarget = '';
    for (const r of state.rivals) {
      const ds = r.s - p.s;
      if (ds > 1.3 && ds < 9.5 && Math.abs(r.lat - p.lat) < 1.15 && p.speed > 3.0) {
        p.drafting = true;
        p.draftTarget = r.name;
        break;
      }
    }

    // Real Hill Stop Physics: if watts == 0 on a steep slope, bike slows right down to 0.0 km/h!
    const totalMass = p.weightKg + 7.5;
    const fGravity = totalMass * 9.81 * pNode.grade;
    const fRoll = p.speed > 0.05 ? totalMass * 9.81 * 0.0045 : 0;
    const cda = (p.sprinting ? 0.36 : 0.29) * (p.drafting ? 0.74 : 1.0);
    // Drag follows the air speed the rider feels, so a tailwind faster than the bike pushes it along
    const air = p.speed - (wind ? wind.tail : 0);
    const fDrag = 0.5 * 1.18 * cda * air * Math.abs(air);
    const fDrive = p.watts > 5 ? (p.watts * 1.12) / Math.max(2.1, p.speed) : 0;
    const fBrake = input.brake ? 165 : 0;

    const accel = (fDrive - fGravity * 0.76 - fRoll - fDrag - fBrake) / totalMass;
    p.speed = Math.max(0.0, Math.min(25.0, p.speed + accel * dt));
    p.s += p.speed * dt;

    const steerInput = (input.right ? 1 : 0) - (input.left ? 1 : 0) + input.dragSteer;
    const steerScale = Math.min(1, p.speed / 2.2);
    const centrifugal = -pNode.turnRate * p.speed * 1.55;
    const gust = wind ? wind.cross * 0.16 * steerScale * (p.drafting ? 0.5 : 1) : 0;
    const targetVLat = steerInput * 6.8 * steerScale + centrifugal + gust;
    p.vLat += (targetVLat - p.vLat) * Math.min(1, dt * 10);
    p.lat += p.vLat * dt;

    if (p.lat > hw) { p.lat = hw; p.vLat *= -0.3; p.speed *= 0.96; }
    else if (p.lat < -hw) { p.lat = -hw; p.vLat *= -0.3; p.speed *= 0.96; }

    const targetLean = Math.max(-0.48, Math.min(0.48, (steerInput * 0.34 + pNode.turnRate * p.speed * 0.25) * steerScale));
    p.lean += (targetLean - p.lean) * Math.min(1, dt * 11);
    if (p.cadence > 0) {
      p.pedalPhase += (p.cadence / 60) * Math.PI * 2 * dt;
    }
    if (p.kickTimer > 0) p.kickTimer = Math.max(0, p.kickTimer - dt);
  }

  // GTA Trample Mechanic ("踩過去！" — ride over knocked-down rivals or scooters!)
  if (state.mode === 'gta' && p.wastedTimer <= 0 && p.speed > 2.5) {
    for (const fallen of [...state.rivals, ...state.scooters]) {
      if (fallen.koTimer > 0.4 && !fallen.trampled) {
        if (Math.abs(fallen.s - p.s) < 1.9 && Math.abs(fallen.lat - p.lat) < 1.25) {
          fallen.trampled = true;
          p.cash += 1800;
          p.stamina = Math.min(100, p.stamina + 20);
          state.shake = 0.35;
          sfx.hit();
          const fn = sampleTrack(track, fallen.s);
          const wx = fn.x + fn.rx * fallen.lat;
          const wz = fn.z + fn.rz * fallen.lat;
          spawnSparks(state, wx, fn.y + 0.6, wz, [1.0, 0.85, 0.2], 14);
          addFloatingText(state, wx, fn.y + 1.5, wz, '🚴 無情輾壓踩過去！+NT$1800', '#facc15');
          showToast(state, `🚴 公路車直接從「${fallen.name}」身上刷卡輾過去！賞金 +NT$1,800`, 'warn', 2.5);
        }
      }
    }
  }

  // 2. Update AI Rivals
  for (const r of state.rivals) {
    if (r.koTimer > 0) {
      r.koTimer -= dt;
      r.speed *= 0.90;
      if (r.koTimer <= 0) r.trampled = false;
      continue;
    }
    const rNode = sampleTrack(track, r.s);
    const wave = 1.0 + Math.sin(state.elapsed * 0.9 + r.pedalPhase) * 0.08;
    // Slight rubber-banding in GTA mode to keep packs lively
    let rubber = 1.0;
    if (state.mode === 'gta') {
      if (r.s < p.s - 35) rubber = 1.18;
      else if (r.s > p.s + 65) rubber = 0.90;
    }
    r.watts = Math.round(r.wkg * 66 * wave * rubber);
    const mass = 73.5;
    const fG = mass * 9.81 * rNode.grade * 0.78;
    const rWind = windAt(track, rNode, state.elapsed);
    const rAir = r.speed - (rWind ? rWind.tail : 0);
    const fD = 0.5 * 1.18 * 0.29 * rAir * Math.abs(rAir);
    const fDrv = (r.watts * 1.08) / Math.max(2.4, r.speed);
    r.speed = Math.max(2.2, Math.min(20, r.speed + ((fDrv - fG - 3.2 - fD) / mass) * dt));
    r.s = Math.min(track.totalLength, r.s + r.speed * dt);

    // Lane keeping & GTA Rival Aggression
    let desiredLat = r.targetLat;
    if (state.mode === 'gta' && Math.abs(r.s - p.s) < 9.0 && p.wastedTimer <= 0) {
      desiredLat = p.lat + (r.lat >= p.lat ? 0.85 : -0.85);
      r.attackCooldown -= dt;
      if (r.attackCooldown <= 0 && Math.abs(r.s - p.s) < 2.4 && Math.abs(r.lat - p.lat) < 1.35) {
        r.attackCooldown = 2.6;
        damagePlayer(state, track, 14, r.lat > p.lat ? -4.5 : 4.5, `${r.name} 側撞偷襲！`, sfx);
      }
    }
    r.vLat += ((desiredLat - r.lat) * 2.5 - r.vLat * 3.5) * dt;
    r.lat = Math.max(-hw, Math.min(hw, r.lat + r.vLat * dt));
    r.lean = rNode.turnRate * r.speed * 0.22;
    r.pedalPhase += (1.35 + r.speed * 0.12) * Math.PI * 2 * dt;
  }

  // 3. GTA Mode: Mountain Monkey Scooters ("山道猴改管機車"), Crates & Projectiles
  if (state.mode === 'gta') {
    state.scooterSpawnTimer -= dt;
    const spawnInterval = Math.max(2.2, 4.8 - p.wanted * 0.55);
    if (state.scooterSpawnTimer <= 0 && state.scooters.length < 4) {
      state.scooterSpawnTimer = spawnInterval;
      const oncoming = Math.random() < (0.45 + p.wanted * 0.08);
      state.scooters.push({
        id: `scooter_${Date.now()}_${Math.random()}`,
        type: 'scooter',
        name: oncoming ? (track.route.traffic?.oncoming || '逆向山道猴改管車') : (track.route.traffic?.same || '刷卡山道猴重機'),
        oncoming,
        s: oncoming ? Math.min(track.totalLength - 15, p.s + 95) : Math.max(2, p.s - 32),
        lat: oncoming ? (-1.2 + (Math.random() - 0.5) * 1.6) : (0.5 + (Math.random() - 0.5) * 2.2),
        vLat: 0,
        speed: oncoming ? 13.5 : Math.max(12.5, p.speed + 4.8),
        hp: 55,
        maxHp: 55,
        koTimer: 0,
        lean: 0,
        horned: false
      });
    }

    for (let i = state.scooters.length - 1; i >= 0; i--) {
      const sc = state.scooters[i];
      if (sc.koTimer > 0) {
        sc.koTimer -= dt;
        if (sc.koTimer <= 0) state.scooters.splice(i, 1);
        continue;
      }
      sc.s += (sc.oncoming ? -sc.speed : sc.speed) * dt;
      sc.lat = Math.max(-hw, Math.min(hw, sc.lat + sc.vLat * dt));
      sc.vLat *= 0.92;
      const scNode = sampleTrack(track, Math.max(0, Math.min(track.totalLength - 1, sc.s)));
      sc.lean = (sc.oncoming ? -1 : 1) * scNode.turnRate * sc.speed * 0.28;

      if (!sc.horned && Math.abs(sc.s - p.s) < 22) {
        sc.horned = true;
        sfx.scooterHorn();
      }

      // Collision with player
      if (p.wastedTimer <= 0 && Math.abs(sc.s - p.s) < 1.9 && Math.abs(sc.lat - p.lat) < 1.05) {
        if (p.turboTimer > 0) {
          // Player in 1200W Turbo rams right through the scooter!
          sc.koTimer = 2.0;
          p.kos += 1;
          p.cash += 2500;
          const wx = scNode.x + scNode.rx * sc.lat;
          const wz = scNode.z + scNode.rz * sc.lat;
          spawnSparks(state, wx, scNode.y + 1.1, wz, [1, 0.5, 0.1], 16);
          addFloatingText(state, wx, scNode.y + 1.6, wz, `🔥 ${track.route.traffic?.hitText || '氮氣撞飛山道猴'} +NT$2500`, '#f97316');
          sfx.hit();
        } else {
          sc.koTimer = 1.6;
          damagePlayer(state, track, 26, sc.lat > p.lat ? -6 : 6, `💥 遭「${sc.name}」外拋擦撞！`, sfx);
        }
      }

      if (sc.s < p.s - 45 || sc.s > p.s + 135 || sc.s <= 1 || sc.s >= track.totalLength - 2) {
        state.scooters.splice(i, 1);
      }
    }
  }

  // Supply Crates (Available in GTA mode & energy gels in Trainer mode)
  for (const c of state.crates) {
    if (!c.active) {
      c.respawn -= dt;
      if (c.respawn <= 0) c.active = true;
      continue;
    }
    if (state.mode === 'trainer' && c.kind === 'bottle') continue;
    if (Math.abs(c.s - p.s) < 2.2 && Math.abs(c.lat - p.lat) < 1.35) {
      c.active = false;
      c.respawn = 12;
      sfx.pickup();
      if (c.kind === 'gel') {
        p.stamina = Math.min(100, p.stamina + 38);
        p.hp = Math.min(100, p.hp + 25);
        showToast(state, '🍯 取得山道能量膠！體力 +38% · HP +25', 'info', 2.2);
      } else if (c.kind === 'turbo') {
        p.turbos += 1;
        showToast(state, `⚡ 取得 1200W 電輔氮氣罐！(持有 ${p.turbos})`, 'warn', 2.2);
      } else {
        p.bottles += 2;
        showToast(state, `🍼 補給高壓水壺飛彈 +2！(持有 ${p.bottles})`, 'info', 2.2);
      }
    }
  }

  // Water Bottle Projectiles
  for (let i = state.projectiles.length - 1; i >= 0; i--) {
    const b = state.projectiles[i];
    b.s += b.speed * dt;
    b.life -= dt;
    let hitTarget = null;
    for (const target of [...state.rivals, ...state.scooters]) {
      if (target.koTimer > 0) continue;
      if (Math.abs(target.s - b.s) < 2.2 && Math.abs(target.lat - b.lat) < 1.45) {
        hitTarget = target;
        break;
      }
    }
    if (hitTarget) {
      hitTarget.koTimer = 3.2;
      p.kos += 1;
      p.cash += 1500;
      p.wanted = Math.min(5, Math.floor(1 + p.kos / 2));
      const tn = sampleTrack(track, hitTarget.s);
      const wx = tn.x + tn.rx * hitTarget.lat;
      const wz = tn.z + tn.rz * hitTarget.lat;
      spawnSparks(state, wx, tn.y + 1.1, wz, [0.2, 0.85, 1.0], 14);
      addFloatingText(state, wx, tn.y + 1.6, wz, `🍼 水壺爆頭 KO! +NT$1500`, '#38bdf8');
      sfx.hit();
      state.projectiles.splice(i, 1);
      continue;
    }
    if (b.life <= 0 || b.s >= track.totalLength) state.projectiles.splice(i, 1);
  }

  // Floating 3D Texts & Sparks
  for (let i = state.floatingTexts.length - 1; i >= 0; i--) {
    const ft = state.floatingTexts[i];
    ft.y += dt * 1.1;
    ft.life -= dt;
    if (ft.life <= 0) state.floatingTexts.splice(i, 1);
  }
  for (let i = state.sparks.length - 1; i >= 0; i--) {
    const sp = state.sparks[i];
    sp.x += sp.vx * dt;
    sp.y += sp.vy * dt;
    sp.z += sp.vz * dt;
    sp.vy -= 12.0 * dt;
    sp.life -= dt;
    if (sp.life <= 0) state.sparks.splice(i, 1);
  }

  // Check Finish
  const finishS = track.nodes[track.nodes.length - 8].s;
  if (p.s >= finishS) {
    state.finished = true;
    let rank = 1;
    for (const r of state.rivals) {
      if (r.s > p.s) rank++;
    }
    state.finishRank = rank;
    sfx.pickup();
    showToast(state, `🏆 ${track.route.finishToast}！總排名第 ${rank} 名！`, 'warn', 8.0);
  }
}

function damagePlayer(state, track, dmg, knockLat, msg, sfx) {
  const p = state.player;
  p.hp = Math.max(0, p.hp - dmg);
  p.vLat += knockLat;
  state.shake = 0.45;
  sfx.hit();
  const pn = sampleTrack(track, p.s);
  const wx = pn.x + pn.rx * p.lat;
  const wz = pn.z + pn.rz * p.lat;
  spawnSparks(state, wx, pn.y + 1.0, wz, [1.0, 0.25, 0.25], 12);
  addFloatingText(state, wx, pn.y + 1.7, wz, `-${dmg} HP`, '#ef4444');
  if (p.hp <= 0) {
    p.wastedTimer = 2.6;
    p.wanted = Math.max(0, p.wanted - 1);
    showToast(state, '💀 摔車定竿 (WASTED)！緊急重整上卡中...', 'danger', 2.6);
  } else {
    showToast(state, msg, 'danger', 2.0);
  }
}
