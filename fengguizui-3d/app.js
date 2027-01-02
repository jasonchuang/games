import { ROUTES, getTrack, routeShapeSvg } from './routes.js';
import {
  createInitialGameState,
  sampleTrack,
  stepSimulation,
  triggerPedalStroke,
  triggerMeleeKick,
  triggerItemOrTurbo,
  connectSmartTrainerBLE,
  showToast,
  SoundFX
} from './gameplay.js';
import { FengguizuiRenderer } from './renderer.js';

export function initFengguizuiApp() {
  const glCanvas = document.getElementById('gl-canvas');
  const overlayCanvas = document.getElementById('overlay-canvas');
  const minimapCanvas = document.getElementById('minimap-canvas');

  const wanted = new URLSearchParams(window.location.search).get('route');
  let track = getTrack(ROUTES.find((r) => r.id === wanted) || ROUTES[0]);
  const sfx = new SoundFX();
  const renderer = new FengguizuiRenderer(glCanvas, overlayCanvas, minimapCanvas, track);
  let state = createInitialGameState(track, 'gta');

  const input = {
    left: false,
    right: false,
    accel: false,
    brake: false,
    sprint: false,
    holdPedalL: false,
    holdPedalR: false,
    dragSteer: 0
  };

  const el = {
    startTitle: document.getElementById('start-title'),
    startIntro: document.getElementById('start-intro'),
    routeCards: document.getElementById('route-cards'),
    btnRoutes: document.getElementById('btn-routes'),
    btnPickRoute: document.getElementById('btn-pick-route'),
    windPill: document.getElementById('hud-wind'),
    startModal: document.getElementById('start-modal'),
    finishModal: document.getElementById('finish-modal'),
    btnStartTrainer: document.getElementById('btn-start-trainer'),
    btnStartGta: document.getElementById('btn-start-gta'),
    btnModeTrainer: document.getElementById('btn-mode-trainer'),
    btnModeGta: document.getElementById('btn-mode-gta'),
    btnCamera: document.getElementById('btn-camera'),
    btnAutoErg: document.getElementById('btn-auto-erg'),
    btnBle: document.getElementById('btn-ble'),
    btnSound: document.getElementById('btn-sound'),

    rankBadge: document.getElementById('hud-rank'),
    timerText: document.getElementById('hud-timer'),
    distText: document.getElementById('hud-dist'),
    elevFill: document.getElementById('hud-elev-fill'),

    gtaStats: document.getElementById('hud-gta-stats'),
    wantedStars: document.getElementById('hud-stars'),
    cashText: document.getElementById('hud-cash'),
    hpFill: document.getElementById('hud-hp-fill'),

    wattsVal: document.getElementById('hud-watts'),
    wkgVal: document.getElementById('hud-wkg'),
    speedVal: document.getElementById('hud-speed'),
    gradeVal: document.getElementById('hud-grade'),
    rpmVal: document.getElementById('hud-rpm'),
    hrVal: document.getElementById('hud-hr'),

    toastBanner: document.getElementById('hud-toast'),
    draftBadge: document.getElementById('hud-draft'),
    warnBadge: document.getElementById('hud-warn'),

    staminaText: document.getElementById('hud-stamina-text'),
    staminaFill: document.getElementById('hud-stamina-fill'),

    combatPad: document.getElementById('combat-pad'),
    btnKick: document.getElementById('btn-kick'),
    btnItem: document.getElementById('btn-item'),

    btnLeft: document.getElementById('btn-steer-left'),
    btnRight: document.getElementById('btn-steer-right'),
    btnPedalL: document.getElementById('btn-pedal-left'),
    btnPedalR: document.getElementById('btn-pedal-right'),
    manualBox: document.getElementById('manual-pedal-box'),
    ergBox: document.getElementById('erg-slider-box'),
    comboText: document.getElementById('hud-combo-text'),
    btnGearDown: document.getElementById('btn-gear-down'),
    btnGearUp: document.getElementById('btn-gear-up'),
    gearReadout: document.getElementById('hud-gear'),
    ergLabel: document.getElementById('hud-erg-label'),
    ergSlider: document.getElementById('erg-slider'),
    btnSprint: document.getElementById('btn-sprint'),

    sumTitle: document.getElementById('sum-title'),
    sumSub: document.getElementById('sum-sub'),
    sumRank: document.getElementById('sum-rank'),
    sumTime: document.getElementById('sum-time'),
    sumWatts: document.getElementById('sum-watts'),
    sumExtraLabel: document.getElementById('sum-extra-label'),
    sumExtraVal: document.getElementById('sum-extra-val'),
    btnReplaySame: document.getElementById('btn-replay-same'),
    btnReplayOther: document.getElementById('btn-replay-other')
  };

  // Reliable mobile tap + desktop click helper (immune to touch-action quirks on iOS/Android WebViews)
  function onTap(elem, fn) {
    if (!elem) return;
    let lastTs = 0;
    const handler = (e) => {
      const now = performance.now();
      if (now - lastTs < 220) return;
      lastTs = now;
      if (e.type === 'touchend') e.preventDefault();
      fn(e);
    };
    elem.addEventListener('click', handler);
    elem.addEventListener('touchend', handler, { passive: false });
  }

  function applyModeUI() {
    const isGta = state.mode === 'gta';
    el.btnModeTrainer.className = `mode-btn ${!isGta ? 'active-trainer' : ''}`;
    el.btnModeGta.className = `mode-btn ${isGta ? 'active-gta' : ''}`;
    el.gtaStats.classList.toggle('hidden', !isGta);
    el.combatPad.classList.toggle('hidden', !isGta);

    const auto = state.player.autoErg;
    el.btnAutoErg.textContent = auto ? '⚙️ 巡航:開' : '👟 手動踩';
    el.manualBox.classList.toggle('hidden', auto);
    el.ergBox.classList.toggle('hidden', !auto);
  }

  // Route picker: choosing a card swaps the world behind the menu right away
  const cards = ROUTES.map((route) => {
    const card = document.createElement('button');
    card.type = 'button';
    card.innerHTML = `${routeShapeSvg(getTrack(route))}<span><b>${route.icon} ${route.name}</b><small>${route.tag}</small></span>`;
    onTap(card, () => selectRoute(route));
    el.routeCards.appendChild(card);
    return card;
  });

  function selectRoute(route) {
    track = getTrack(route);
    renderer.setTrack(track);
    state = createInitialGameState(track, state.mode);
    cards.forEach((card, i) => {
      card.className = `route-card ${ROUTES[i] === route ? 'selected' : ''}`;
      card.setAttribute('aria-pressed', String(ROUTES[i] === route));
    });
    el.startTitle.textContent = route.title;
    el.startIntro.innerHTML = route.intro;
    document.title = `${route.title}｜3D 單車 GTA`;
    applyModeUI();
    updateHUD();
  }

  function openRoutePicker() {
    el.finishModal.classList.add('hidden');
    el.startModal.classList.remove('hidden');
    selectRoute(track.route);
  }
  onTap(el.btnRoutes, openRoutePicker);
  onTap(el.btnPickRoute, openRoutePicker);

  function startGame(mode) {
    sfx.init();
    state = createInitialGameState(track, mode);
    state.started = true;
    if (mode === 'gta') state.player.wanted = 1;
    el.ergSlider.value = String(state.player.ergWatts);
    el.startModal.classList.add('hidden');
    el.finishModal.classList.add('hidden');
    applyModeUI();
    showToast(
      state,
      mode === 'gta'
        ? '💥 連點【👟左踩 / 右踩👟】(或按 Z/X/W) 衝刺！靠近按【🦵踹車】擊倒還能騎過去輾壓！'
        : '🏔️ 連點【👟左踩 / 右踩👟】交替畫圓衝高瓦數！陡坡記得按 [-] 退輕檔！',
      mode === 'gta' ? 'warn' : 'info',
      4.2
    );
  }

  function switchModeLive(newMode) {
    if (state.mode === newMode) return;
    sfx.init();
    sfx.shift();
    state.mode = newMode;
    if (newMode === 'gta' && state.player.wanted === 0) state.player.wanted = 1;
    applyModeUI();
    showToast(
      state,
      newMode === 'gta' ? '🔀 已切換為 GTA 山道大亂鬥模式！武器與輾壓解鎖！' : '🔀 已切換為擬真智慧訓練台競速模式！',
      'warn',
      2.6
    );
  }

  onTap(el.btnStartTrainer, () => startGame('trainer'));
  onTap(el.btnStartGta, () => startGame('gta'));
  onTap(el.btnModeTrainer, () => switchModeLive('trainer'));
  onTap(el.btnModeGta, () => switchModeLive('gta'));

  onTap(el.btnCamera, () => {
    state.cameraMode = state.cameraMode === 'chase' ? 'fpv' : 'chase';
    el.btnCamera.textContent = state.cameraMode === 'chase' ? '🎥 追尾' : '🎥 車把';
  });

  onTap(el.btnAutoErg, () => {
    state.player.autoErg = !state.player.autoErg;
    sfx.shift();
    applyModeUI();
    showToast(
      state,
      state.player.autoErg ? '⚙️ 已開啟 ERG 定瓦巡航模式（拉動滑桿控瓦）' : '👟 已切換為真實手動左右踩踏模式！',
      'info',
      2.4
    );
  });

  onTap(el.btnBle, () => connectSmartTrainerBLE(state));

  onTap(el.btnSound, () => {
    sfx.init();
    sfx.enabled = !sfx.enabled;
    el.btnSound.textContent = sfx.enabled ? '🔊' : '🔇';
  });

  function shiftGear(delta) {
    sfx.init();
    const next = Math.max(1, Math.min(12, state.player.gear + delta));
    if (next !== state.player.gear) {
      state.player.gear = next;
      sfx.shift();
    }
  }

  onTap(el.btnGearDown, () => shiftGear(-1));
  onTap(el.btnGearUp, () => shiftGear(1));

  el.ergSlider.addEventListener('input', () => {
    state.player.ergWatts = Number(el.ergSlider.value);
  });

  function bindHoldButton(button, keyName, onPress) {
    if (!button) return;
    const down = (e) => {
      e.preventDefault();
      sfx.init();
      input[keyName] = true;
      button.classList.add('held');
      if (onPress) onPress();
    };
    const up = () => {
      input[keyName] = false;
      button.classList.remove('held');
    };
    button.addEventListener('pointerdown', down);
    button.addEventListener('pointerup', up);
    button.addEventListener('pointercancel', up);
    button.addEventListener('pointerleave', up);
  }

  bindHoldButton(el.btnLeft, 'left');
  bindHoldButton(el.btnRight, 'right');
  bindHoldButton(el.btnPedalL, 'holdPedalL', () => triggerPedalStroke(state, -1, sfx));
  bindHoldButton(el.btnPedalR, 'holdPedalR', () => triggerPedalStroke(state, 1, sfx));
  bindHoldButton(el.btnSprint, 'sprint', () => {
    state.player.pedalTapBoost = Math.min(180, state.player.pedalTapBoost + 65);
    if (!state.player.autoErg && state.player.manualWatts < 260) {
      state.player.manualWatts = 280;
    }
  });

  el.btnKick.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    triggerMeleeKick(state, track, sfx);
  });

  el.btnItem.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    triggerItemOrTurbo(state, track, sfx);
  });

  // Touch Drag Steering directly on the 3D Road Canvas
  let dragPointerId = null;
  let dragStartX = 0;
  glCanvas.addEventListener('pointerdown', (e) => {
    dragPointerId = e.pointerId;
    dragStartX = e.clientX;
    sfx.init();
  });
  overlayCanvas.addEventListener('pointerdown', (e) => {
    dragPointerId = e.pointerId;
    dragStartX = e.clientX;
    sfx.init();
  });
  window.addEventListener('pointermove', (e) => {
    if (e.pointerId !== dragPointerId) return;
    const dx = e.clientX - dragStartX;
    input.dragSteer = Math.max(-1.1, Math.min(1.1, dx / 65));
  });
  const endDrag = (e) => {
    if (e.pointerId === dragPointerId) {
      dragPointerId = null;
      input.dragSteer = 0;
    }
  };
  window.addEventListener('pointerup', endDrag);
  window.addEventListener('pointercancel', endDrag);

  // Keyboard Controls
  window.addEventListener('keydown', (e) => {
    if (e.repeat && ['KeyQ', 'KeyE', 'KeyJ', 'KeyK', 'KeyZ', 'KeyX', 'Comma', 'Period'].includes(e.code)) return;
    switch (e.code) {
      case 'ArrowLeft':
      case 'KeyA':
        input.left = true;
        break;
      case 'ArrowRight':
      case 'KeyD':
        input.right = true;
        break;
      case 'ArrowUp':
      case 'KeyW':
        input.accel = true;
        break;
      case 'KeyZ':
      case 'Comma':
        input.holdPedalL = true;
        triggerPedalStroke(state, -1, sfx);
        break;
      case 'KeyX':
      case 'Period':
        input.holdPedalR = true;
        triggerPedalStroke(state, 1, sfx);
        break;
      case 'ArrowDown':
      case 'KeyS':
        input.brake = true;
        break;
      case 'Space':
      case 'ShiftLeft':
      case 'ShiftRight':
        input.sprint = true;
        state.player.pedalTapBoost = Math.min(180, state.player.pedalTapBoost + 45);
        break;
      case 'KeyQ':
      case 'BracketLeft':
        shiftGear(-1);
        break;
      case 'KeyE':
      case 'BracketRight':
        shiftGear(1);
        break;
      case 'KeyJ':
      case 'KeyF':
        triggerMeleeKick(state, track, sfx);
        break;
      case 'KeyK':
      case 'KeyG':
        triggerItemOrTurbo(state, track, sfx);
        break;
      case 'KeyC':
        state.cameraMode = state.cameraMode === 'chase' ? 'fpv' : 'chase';
        el.btnCamera.textContent = state.cameraMode === 'chase' ? '🎥 追尾' : '🎥 車把';
        break;
      case 'KeyM':
        switchModeLive(state.mode === 'trainer' ? 'gta' : 'trainer');
        break;
    }
  });

  window.addEventListener('keyup', (e) => {
    switch (e.code) {
      case 'ArrowLeft':
      case 'KeyA':
        input.left = false;
        break;
      case 'ArrowRight':
      case 'KeyD':
        input.right = false;
        break;
      case 'ArrowUp':
      case 'KeyW':
        input.accel = false;
        break;
      case 'KeyZ':
      case 'Comma':
        input.holdPedalL = false;
        break;
      case 'KeyX':
      case 'Period':
        input.holdPedalR = false;
        break;
      case 'ArrowDown':
      case 'KeyS':
        input.brake = false;
        break;
      case 'Space':
      case 'ShiftLeft':
      case 'ShiftRight':
        input.sprint = false;
        break;
    }
  });

  onTap(el.btnReplaySame, () => startGame(state.mode));
  onTap(el.btnReplayOther, () => startGame(state.mode === 'trainer' ? 'gta' : 'trainer'));

  function formatTime(sec) {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    const tenth = Math.floor((sec * 10) % 10);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${tenth}`;
  }

  function updateHUD() {
    const p = state.player;
    const sample = sampleTrack(track, p.s);

    let rank = 1;
    for (const r of state.rivals) {
      if (r.s > p.s) rank++;
    }
    el.rankBadge.textContent = `P${rank} / 8`;
    el.timerText.textContent = formatTime(state.elapsed);

    const kmDone = sample.km.toFixed(track.route.km > 100 ? 0 : track.route.km > 50 ? 1 : 2);
    el.distText.textContent = `${kmDone} / ${track.route.km} km · 海拔 ${Math.round(sample.elev)}m`;
    el.elevFill.style.width = `${Math.min(100, sample.t * 100).toFixed(1)}%`;

    el.wattsVal.textContent = `${p.watts}`;
    el.wkgVal.textContent = `${(p.watts / p.weightKg).toFixed(1)} W/kg`;
    el.speedVal.textContent = `${(p.speed * 3.6).toFixed(1)}`;
    const gradePct = (sample.grade * 100).toFixed(1);
    el.gradeVal.textContent = `${gradePct}%`;
    el.gradeVal.className = `grade-pill ${sample.grade > 0.10 ? 'wall' : (sample.grade > 0.07 ? 'steep' : '')}`;
    el.rpmVal.textContent = `${p.cadence}`;
    el.hrVal.textContent = `${Math.round(p.hr)}`;

    el.gearReadout.textContent = `G${p.gear}`;
    if (p.autoErg) {
      el.ergLabel.textContent = state.ble.connected
        ? `📡 ${state.ble.deviceName}`
        : `巡航 ${Math.round(p.ergWatts)}W`;
      if (document.activeElement !== el.ergSlider) {
        el.ergSlider.value = String(Math.round(p.ergWatts));
      }
    } else {
      el.comboText.textContent = p.pedalCombo >= 2
        ? `⚡ 順踩連擊 x${p.pedalCombo} (+${p.pedalCombo * 14}W)`
        : (p.watts === 0 && p.speed > 2 ? '🛞 棘輪滑行中 (快交替左右踩!)' : '👟 左右交替點按衝瓦數');
    }

    el.staminaText.textContent = p.turboTimer > 0
      ? `🔥 氮氣 ${p.turboTimer.toFixed(1)}s`
      : `體力 ${Math.round(p.stamina)}%`;
    el.staminaFill.style.width = `${Math.max(0, Math.min(100, p.stamina))}%`;
    el.staminaFill.style.background = p.turboTimer > 0 ? '#f97316' : (p.stamina < 22 ? '#ef4444' : '#38bdf8');

    if (state.mode === 'gta') {
      el.wantedStars.textContent = '★'.repeat(p.wanted) + '☆'.repeat(5 - p.wanted);
      el.cashText.textContent = `NT$${p.cash.toLocaleString()}`;
      el.hpFill.style.width = `${p.hp}%`;
      el.btnItem.textContent = p.bottles > 0
        ? `🍼 水壺彈 (${p.bottles})`
        : (p.turbos > 0 ? `🔥 氮氣 (${p.turbos})` : '🍼 空');
    }

    el.windPill.classList.toggle('hidden', !state.wind);
    if (state.wind) {
      const { wx, wz, speed, tail, cross, label } = state.wind;
      // Arrow points where the wind blows relative to the rider: up means tailwind
      const deg = Math.round(Math.atan2(wx * sample.rx + wz * sample.rz, wx * sample.fx + wz * sample.fz) * 180 / Math.PI);
      const feel = Math.abs(cross) > Math.abs(tail) ? '側風' : (tail > 0 ? '順風' : '逆風');
      el.windPill.innerHTML = `<i style="transform:rotate(${deg}deg)">⬆</i> ${label} ${speed.toFixed(0)} m/s ${feel}`;
      el.windPill.dataset.feel = feel;
    }

    el.toastBanner.classList.toggle('hidden', state.toast.timer <= 0);
    if (state.toast.timer > 0) el.toastBanner.textContent = state.toast.text;

    el.draftBadge.classList.toggle('hidden', !p.drafting);
    if (p.drafting) el.draftBadge.textContent = `💨 緊跟「${p.draftTarget}」破風減阻 -26%`;

    el.warnBadge.classList.toggle('hidden', !p.gearWarning && p.wastedTimer <= 0);
    if (p.wastedTimer > 0) {
      el.warnBadge.textContent = `💀 摔車重整上卡中 (${p.wastedTimer.toFixed(1)}s)...`;
    } else if (p.gearWarning) {
      el.warnBadge.textContent = p.gearWarning;
    }

    if (state.finished && el.finishModal.classList.contains('hidden')) {
      const avgW = state.avgWattsSamples > 0 ? Math.round(state.avgWattsAccum / state.avgWattsSamples) : p.watts;
      el.sumTitle.textContent = track.route.finishTitle;
      el.sumSub.textContent = state.mode === 'gta'
        ? track.route.finishSubGta
        : track.route.finishSubTrainer;
      el.sumRank.textContent = `第 ${state.finishRank} 名 / 8`;
      el.sumTime.textContent = formatTime(state.elapsed);
      el.sumWatts.textContent = `${avgW}W (${(avgW / p.weightKg).toFixed(2)} W/kg)`;
      if (state.mode === 'gta') {
        el.sumExtraLabel.textContent = '擊落戰績 / 賞金';
        el.sumExtraVal.textContent = `${p.kos} KO · NT$${p.cash.toLocaleString()}`;
      } else {
        el.sumExtraLabel.textContent = '最大爆發瓦數';
        el.sumExtraVal.textContent = `${state.maxWatts} W`;
      }
      el.btnReplayOther.textContent = state.mode === 'trainer'
        ? '💥 改玩 GTA 山道亂鬥'
        : '🏔️ 改玩擬真訓練台競速';
      el.finishModal.classList.remove('hidden');
    }
  }

  let lastTime = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;

    if (!state.started) {
      state.elapsed += dt;
      state.player.s = 6 + (state.elapsed * 4.5) % 160;
      state.wind = null;
      state.player.pedalPhase += dt * 7.5;
    } else {
      stepSimulation(state, track, input, dt, sfx);
      updateHUD();
    }

    renderer.adaptQuality(dt);
    renderer.render(state);
    requestAnimationFrame(frame);
  }

  selectRoute(track.route);
  requestAnimationFrame(frame);
}
