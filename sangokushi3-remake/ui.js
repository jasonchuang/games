// 《三國志III》復古重製版 UI 控制器：劇本選擇、九州戰略地圖繪製、六大政令面板、10x8 戰棋戰場與單挑介面
import { SCENARIOS, OFFICERS_RAW } from './data.js';
import {
  initScenarioGame,
  getSeasonName,
  getOfficerEffectiveStats,
  getMaxTroopsForRole,
  askAdvisor,
  calcRecruitProb,
  cmdDomestic,
  cmdSearch,
  cmdRecruit,
  cmdReward,
  cmdAppointRole,
  cmdConscript,
  cmdTrain,
  cmdAssignTroops,
  cmdMerchant,
  cmdDiplomacy,
  cmdPlot,
  cmdMoveOrMarchEmpty,
  endMonthTurn
} from './strategy.js';
import {
  GRID_W,
  GRID_H,
  TERRAIN_INFO,
  startTacticalBattle,
  selectBattleUnit,
  getUnitAt,
  moveBattleUnit,
  battleAttackUnit,
  battleAttackGate,
  battleFirePlot,
  battleConfuseOrMole,
  initiateDuel,
  stepDuelRound,
  endBattleDay,
  finishBattle,
  applyBattleOutcomeToWorld,
  handlePrisonerDecision
} from './battle.js';
import { getPortraitDataURL, RetroPC98Audio } from './portraits_audio.js';

const UNIT_LABELS = { infantry: '步兵', archer: '弩兵', cavalry: '騎兵' };

export function initRTK3App() {
  const audio = new RetroPC98Audio();
  let chosenScenarioId = 1;
  let chosenRuler = '曹操';
  let state = null;
  let activeTab = 'domestic';

  const worldCanvas = document.getElementById('world-canvas');
  const worldCtx = worldCanvas.getContext('2d');
  const battleCanvas = document.getElementById('battle-canvas');
  const battleCtx = battleCanvas.getContext('2d');

  const dom = {
    scenModal: document.getElementById('scenario-modal'),
    scenList: document.getElementById('scen-list'),
    scenDesc: document.getElementById('scen-desc'),
    rulerGrid: document.getElementById('ruler-grid'),
    btnStartGame: document.getElementById('btn-start-campaign'),

    eraBadge: document.getElementById('era-badge'),
    rulerDot: document.getElementById('ruler-dot'),
    rulerName: document.getElementById('ruler-name'),
    btnBgm: document.getElementById('btn-bgm'),
    btnNewScen: document.getElementById('btn-open-scen'),
    btnEndTurn: document.getElementById('btn-end-turn'),

    advImg: document.getElementById('advisor-img'),
    advSpeaker: document.getElementById('advisor-speaker'),
    advText: document.getElementById('advisor-text'),

    cityName: document.getElementById('city-name'),
    cityRegion: document.getElementById('city-region'),
    cityOwnerBadge: document.getElementById('city-owner-badge'),
    cityStatsGrid: document.getElementById('city-stats-grid'),

    cmdTabs: document.getElementById('cmd-tabs'),
    cmdBody: document.getElementById('cmd-body'),
    logPanel: document.getElementById('log-panel'),

    battleModal: document.getElementById('battle-modal'),
    battleTitle: document.getElementById('battle-title'),
    battleMeta: document.getElementById('battle-meta'),
    battleUnitInfo: document.getElementById('battle-unit-info'),
    battleActionBtns: document.getElementById('battle-action-btns'),
    battleLogBox: document.getElementById('battle-log-box'),

    duelModal: document.getElementById('duel-modal'),
    duelBody: document.getElementById('duel-body'),

    prisonerModal: document.getElementById('prisoner-modal'),
    prisonerBody: document.getElementById('prisoner-body'),

    gameoverModal: document.getElementById('gameover-modal'),
    gameoverTitle: document.getElementById('gameover-title'),
    gameoverText: document.getElementById('gameover-text'),
    btnGameoverRestart: document.getElementById('btn-gameover-restart')
  };

  // --- 1. Scenario & Ruler Picker ---
  function renderScenarioModal() {
    const scen = SCENARIOS.find((s) => s.id === chosenScenarioId) || SCENARIOS[0];
    if (!scen.factions.some((f) => f.ruler === chosenRuler)) {
      chosenRuler = scen.factions[0].ruler;
    }

    dom.scenList.innerHTML = '';
    for (const s of SCENARIOS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `scen-btn ${s.id === chosenScenarioId ? 'active' : ''}`;
      btn.innerHTML = `<div class="scen-title">${s.title}</div>`;
      btn.addEventListener('click', () => {
        audio.click();
        chosenScenarioId = s.id;
        renderScenarioModal();
      });
      dom.scenList.appendChild(btn);
    }

    dom.scenDesc.textContent = scen.subtitle;
    dom.rulerGrid.innerHTML = '';

    for (const f of scen.factions) {
      const raw = OFFICERS_RAW.find((r) => r[0] === f.ruler);
      const offMock = raw ? { name: raw[0], land: raw[1], war: raw[3], int: raw[4], chm: raw[6] } : { name: f.ruler };
      const card = document.createElement('div');
      card.className = `ruler-card ${f.ruler === chosenRuler ? 'active' : ''}`;
      card.innerHTML = `
        <img class="portrait-img" src="${getPortraitDataURL(offMock)}" alt="${f.ruler}" />
        <div>
          <div style="font-weight:800;font-size:14px;color:#f7dba0;">
            <span class="color-dot" style="background:${f.color};margin-right:4px;"></span>${f.ruler}
          </div>
          <div style="font-size:12px;color:#bfb39b;">領地 ${f.cities.length} 城 · 將領 ${f.officers.length} 人</div>
        </div>
      `;
      card.addEventListener('click', () => {
        audio.click();
        chosenRuler = f.ruler;
        renderScenarioModal();
      });
      dom.rulerGrid.appendChild(card);
    }
  }

  dom.btnStartGame.addEventListener('click', () => {
    audio.confirm();
    state = initScenarioGame(chosenScenarioId, chosenRuler);
    dom.scenModal.classList.add('hidden');
    activeTab = 'domestic';
    refreshAllUI();
  });

  dom.btnNewScen.addEventListener('click', () => {
    audio.click();
    renderScenarioModal();
    dom.scenModal.classList.remove('hidden');
  });

  dom.btnBgm.addEventListener('click', () => {
    const on = audio.toggleBgm();
    dom.btnBgm.textContent = on ? '🎵 樂:開' : '🎵 樂:關';
  });

  dom.btnEndTurn.addEventListener('click', () => {
    if (!state || state.activeBattle) return;
    audio.confirm();
    endMonthTurn(state, (fromId, toId, atkNames, food, isAIDef) => {
      audio.horn();
      audio.battleMode = true;
      startTacticalBattle(state, fromId, toId, atkNames, food, isAIDef);
      refreshAllUI();
    });
    refreshAllUI();
  });

  dom.btnGameoverRestart.addEventListener('click', () => {
    dom.gameoverModal.classList.add('hidden');
    renderScenarioModal();
    dom.scenModal.classList.remove('hidden');
  });

  // --- 2. Ancient China 36-City Rich Topographic Strategic Map Canvas ---
  function drawWorldMap() {
    if (!state) return;
    const rect = worldCanvas.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(300, rect.width || 480);
    const h = Math.max(225, rect.height || 360);
    if (worldCanvas.width !== Math.floor(w * dpr) || worldCanvas.height !== Math.floor(h * dpr)) {
      worldCanvas.width = Math.floor(w * dpr);
      worldCanvas.height = Math.floor(h * dpr);
    }

    const ctx = worldCtx;
    ctx.save();
    ctx.scale(dpr, dpr);

    // 1. Deep Ocean Base (Bohai, Yellow Sea, East China Sea)
    const seaGrad = ctx.createLinearGradient(0, 0, w, h);
    seaGrad.addColorStop(0, '#132a3e');
    seaGrad.addColorStop(1, '#0e2233');
    ctx.fillStyle = seaGrad;
    ctx.fillRect(0, 0, w, h);

    // Subtle sea wave lines on eastern ocean
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.14)';
    ctx.lineWidth = 1;
    for (let wy = 18; wy < h; wy += 22) {
      ctx.beginPath();
      ctx.moveTo(w * 0.78, wy);
      ctx.quadraticCurveTo(w * 0.84, wy - 3, w * 0.90, wy);
      ctx.quadraticCurveTo(w * 0.95, wy + 3, w, wy);
      ctx.stroke();
    }

    // 2. Mainland China Coastline Polygon with Topographic Biome Shading
    ctx.save();
    ctx.beginPath();
    const coast = [
      [0, 0], [98, 0], [96, 15], [84, 19], [79, 23], [84, 27],
      [91, 31], [87, 38], [86, 48], [92, 58], [95, 70], [88, 84],
      [74, 95], [55, 100], [0, 100]
    ];
    coast.forEach(([px, py], i) => {
      if (i === 0) ctx.moveTo((px / 100) * w, (py / 100) * h);
      else ctx.lineTo((px / 100) * w, (py / 100) * h);
    });
    ctx.closePath();

    const landGrad = ctx.createLinearGradient(0, 0, w * 0.9, h);
    landGrad.addColorStop(0, '#4a412a');    // Xiliang arid ochre northwest
    landGrad.addColorStop(0.38, '#384628'); // Central Plains olive green
    landGrad.addColorStop(0.75, '#2b4729'); // Lush Jiangnan /荊揚 emerald
    landGrad.addColorStop(1, '#233c26');
    ctx.fillStyle = landGrad;
    ctx.fill();
    ctx.strokeStyle = '#8c7343';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.clip();

    // Western Xiliang Desert & Sichuan Basin Topographic Shading Blobs
    const westGlow = ctx.createRadialGradient(w * 0.14, h * 0.25, 10, w * 0.18, h * 0.28, w * 0.26);
    westGlow.addColorStop(0, 'rgba(180, 138, 78, 0.36)');
    westGlow.addColorStop(1, 'rgba(180, 138, 78, 0)');
    ctx.fillStyle = westGlow;
    ctx.fillRect(0, 0, w * 0.5, h * 0.6);

    // Seasonal Tint Overlay (Winter northern snow frost!)
    if (state.month >= 10 || state.month <= 1) {
      const snow = ctx.createLinearGradient(0, 0, 0, h * 0.38);
      snow.addColorStop(0, 'rgba(226, 232, 240, 0.24)');
      snow.addColorStop(1, 'rgba(226, 232, 240, 0)');
      ctx.fillStyle = snow;
      ctx.fillRect(0, 0, w, h * 0.4);
    }

    // 3. Hand-Drawn Craggy Mountain Ranges (秦嶺、巴蜀劍門、太行山、祁連山、南蠻群山)
    const mountains = [
      [29, 48], [33, 47], [38, 48], [42, 47], // Qinling (秦嶺)
      [22, 56], [25, 58], [35, 60], [42, 63], // Bashu / Daba Mountains (蜀道)
      [57, 20], [58, 25], [57, 31],           // Taihang Mountains (太行山)
      [8, 32],  [12, 35], [18, 36],           // Qilian Mountains (祁連山)
      [15, 79], [28, 82], [42, 85]            // Southern Crags
    ];
    for (const [mx, my] of mountains) {
      const px = (mx / 100) * w, py = (my / 100) * h;
      const ms = Math.max(8, w * 0.022);
      ctx.fillStyle = 'rgba(92, 77, 56, 0.72)';
      ctx.beginPath();
      ctx.moveTo(px - ms, py + ms * 0.55);
      ctx.lineTo(px, py - ms * 0.65);
      ctx.lineTo(px + ms, py + ms * 0.55);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(226, 232, 240, 0.25)';
      ctx.beginPath();
      ctx.moveTo(px - ms * 0.32, py - ms * 0.22);
      ctx.lineTo(px, py - ms * 0.65);
      ctx.lineTo(px + ms * 0.32, py - ms * 0.22);
      ctx.closePath();
      ctx.fill();
    }

    // 4. Major Rivers & Lakes (黃河、長江、洞庭湖、鄱陽湖)
    ctx.strokeStyle = 'rgba(38, 118, 178, 0.72)';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(4.5, w * 0.011);
    ctx.beginPath();
    for (const [px, py] of [[16, 37], [28, 27], [43, 24], [45, 39], [59, 38], [73, 28], [81, 23]]) {
      if (px === 16) ctx.moveTo((px / 100) * w, (py / 100) * h);
      else ctx.lineTo((px / 100) * w, (py / 100) * h);
    }
    ctx.stroke();

    ctx.lineWidth = Math.max(6, w * 0.015);
    ctx.beginPath();
    for (const [px, py] of [[14, 78], [28, 75], [42, 71], [54, 71], [64, 68], [74, 69], [85, 60], [92, 59]]) {
      if (px === 14) ctx.moveTo((px / 100) * w, (py / 100) * h);
      else ctx.lineTo((px / 100) * w, (py / 100) * h);
    }
    ctx.stroke();

    // Dongting & Poyang Lakes
    ctx.fillStyle = 'rgba(38, 118, 178, 0.65)';
    ctx.beginPath();
    ctx.ellipse(w * 0.58, h * 0.74, w * 0.026, h * 0.018, 0.2, 0, Math.PI * 2);
    ctx.ellipse(w * 0.73, h * 0.73, w * 0.022, h * 0.020, -0.2, 0, Math.PI * 2);
    ctx.fill();

    // 5. Faction Territory Aura Glows + Ancient Imperial Roads
    for (const c of state.cities) {
      if (!c.faction) continue;
      const fac = state.factions[c.faction];
      if (!fac) continue;
      const cx = (c.x / 100) * w, cy = (c.y / 100) * h;
      ctx.fillStyle = fac.color;
      ctx.globalAlpha = 0.13;
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(18, w * 0.048), 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    ctx.strokeStyle = 'rgba(232, 213, 172, 0.36)';
    ctx.setLineDash([4, 3]);
    ctx.lineWidth = 1.6;
    for (const c of state.cities) {
      const cx = (c.x / 100) * w, cy = (c.y / 100) * h;
      for (const lid of c.links) {
        if (lid < c.id) continue;
        const nb = state.cities[lid];
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo((nb.x / 100) * w, (nb.y / 100) * h);
        ctx.stroke();
      }
    }
    ctx.setLineDash([]);
    ctx.restore(); // Release landmass clip

    // 6. Draw 36 Miniature Walled Castle Fortresses + Faction Pennant Banners
    const s = w < 440 ? 15 : 19;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (const c of state.cities) {
      const cx = (c.x / 100) * w;
      const cy = (c.y / 100) * h;
      const fac = c.faction ? state.factions[c.faction] : null;
      const col = fac ? fac.color : '#52525b';
      const isSel = c.id === state.selectedCityId;

      if (isSel) {
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(cx, cy, s * 0.95, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Stone Fortress Wall Base + Battlements
      ctx.fillStyle = '#1f242d';
      ctx.fillRect(cx - s * 0.56, cy - s * 0.36, s * 1.12, s * 0.78);
      ctx.fillStyle = col;
      ctx.fillRect(cx - s * 0.48, cy - s * 0.28, s * 0.96, s * 0.64);

      // Pagoda Gatehouse Roof
      ctx.fillStyle = c.faction === state.playerFaction ? '#facc15' : '#d6cbb8';
      ctx.beginPath();
      ctx.moveTo(cx - s * 0.64, cy - s * 0.26);
      ctx.lineTo(cx, cy - s * 0.62);
      ctx.lineTo(cx + s * 0.64, cy - s * 0.26);
      ctx.closePath();
      ctx.fill();

      // Faction Surname Seal
      ctx.fillStyle = '#ffffff';
      ctx.font = `900 ${w < 440 ? 9 : 10}px serif`;
      ctx.fillText(c.faction ? c.faction[0] : '空', cx, cy + s * 0.06);

      // City Name Plate
      ctx.font = `700 ${w < 440 ? 10 : 12}px system-ui, sans-serif`;
      const tw = ctx.measureText(c.name).width + 6;
      ctx.fillStyle = 'rgba(15, 12, 9, 0.78)';
      ctx.fillRect(cx - tw * 0.5, cy + s * 0.48, tw, 13);
      ctx.fillStyle = isSel ? '#fde047' : '#f5eedc';
      ctx.fillText(c.name, cx, cy + s * 0.48 + 6.5);
    }

    ctx.restore();
  }

  worldCanvas.addEventListener('click', (e) => {
    if (!state) return;
    const rect = worldCanvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    let best = null, bestD = 30;
    for (const c of state.cities) {
      const cx = (c.x / 100) * rect.width;
      const cy = (c.y / 100) * rect.height;
      const d = Math.hypot(cx - mx, cy - my);
      if (d < bestD) { bestD = d; best = c; }
    }
    if (best) {
      audio.click();
      state.selectedCityId = best.id;
      refreshAllUI();
    }
  });

  // --- 3. Strategic Info & Six Command Panels ---
  function refreshAllUI() {
    if (!state) return;
    drawWorldMap();

    // Header
    dom.eraBadge.textContent = `${state.year}年 ${state.month}月 (${getSeasonName(state.month)})`;
    const pFac = state.factions[state.playerFaction];
    dom.rulerDot.style.background = pFac ? pFac.color : '#16a34a';
    const pCityCount = state.cities.filter((c) => c.faction === state.playerFaction).length;
    dom.rulerName.textContent = `君主：${state.playerFaction} (${pCityCount}城)`;

    // Advisor Dialogue Bar
    const advName = state.advisorMsg.name || state.playerFaction;
    const advOff = state.officers.find((o) => o.name === advName) || { name: advName };
    dom.advImg.src = getPortraitDataURL(advOff);
    dom.advSpeaker.textContent = state.advisorMsg.speaker;
    dom.advText.textContent = state.advisorMsg.text;

    // Selected City Card
    const city = state.cities[state.selectedCityId];
    dom.cityName.textContent = `${city.name}${city.water ? ' 🌊' : ''}`;
    dom.cityRegion.textContent = `【${city.region}】`;

    const cFac = city.faction ? state.factions[city.faction] : null;
    dom.cityOwnerBadge.innerHTML = city.faction
      ? `<span class="color-dot" style="background:${cFac ? cFac.color : '#888'};margin-right:5px;"></span>${city.faction}領 · 太守：${city.governor || '-'}`
      : `<span style="color:#9ca3af;">無主空城</span>`;

    const cityOffs = state.officers.filter((o) => o.state === 'service' && o.faction === city.faction && o.cityId === city.id);
    const stationedTroops = cityOffs.reduce((s, o) => s + o.troops, 0) + (city.faction ? city.reserveSoldiers : 0);
    const freeCount = state.officers.filter((o) => o.state === 'free' && o.cityId === city.id).length;

    const cells = [
      ['黃金', city.faction ? city.gold.toLocaleString() : '-'],
      ['軍糧', city.faction ? city.food.toLocaleString() : '-'],
      ['總兵力', city.faction ? stationedTroops.toLocaleString() : '0'],
      ['武將', city.faction ? `${cityOffs.length} (野${freeCount})` : `在野${freeCount}`],
      ['預備兵', city.faction ? city.reserveSoldiers.toLocaleString() : '-'],
      ['人口', `${Math.round(city.pop / 1000)}千`],
      ['開發', `${city.land}/100`],
      ['耕作', `${city.farm}/100`],
      ['治水', `${city.flood}/100`],
      ['商業', `${city.comm}/100`],
      ['民忠/稅', `${city.trust} / ${city.tax}%`],
      ['馬/強弩', `${city.horses} / ${city.crossbows}`]
    ];
    dom.cityStatsGrid.innerHTML = cells
      .map(([l, v]) => `<div class="stat-cell"><span class="stat-label">${l}</span><span class="stat-val">${v}</span></div>`)
      .join('');

    renderCommandTabs(city, cityOffs);

    // Logs
    dom.logPanel.innerHTML = state.logs.map((l) => `<div class="log-entry">${l}</div>`).join('');

    // Overlays
    if (state.activeBattle) {
      dom.battleModal.classList.remove('hidden');
      renderBattleScreen();
    } else {
      audio.battleMode = false;
      dom.battleModal.classList.add('hidden');
    }

    if (state.activeDuel) {
      dom.duelModal.classList.remove('hidden');
      renderDuelModal();
    } else {
      dom.duelModal.classList.add('hidden');
    }

    if (state.activeBattle && state.activeBattle.finished && state.activeBattle.capturedPrisoners.length > 0 && state.activeBattle.finished.winnerSide === state.activeBattle.playerSide) {
      dom.prisonerModal.classList.remove('hidden');
      renderPrisonerModal();
    } else {
      dom.prisonerModal.classList.add('hidden');
    }

    if (state.gameOver) {
      dom.gameoverTitle.textContent = state.gameOver.won ? '👑 天下一統 · 萬世霸業' : '🍂 霸業未竟';
      dom.gameoverText.textContent = state.gameOver.text;
      dom.gameoverModal.classList.remove('hidden');
    }
  }

  function renderCommandTabs(city, cityOffs) {
    const isMine = city.faction === state.playerFaction;
    const tabs = isMine
      ? [
          ['domestic', '內政'],
          ['military', '軍事'],
          ['personnel', '人事'],
          ['diplomacy', '外交'],
          ['plot', '計略'],
          ['merchant', '商人'],
          ['officers', '武將']
        ]
      : [['inspect', '敵城情報 / 快速出征']];

    if (!tabs.some(([id]) => id === activeTab)) activeTab = tabs[0][0];

    dom.cmdTabs.innerHTML = '';
    for (const [id, label] of tabs) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `tab-btn ${activeTab === id ? 'active' : ''}`;
      b.textContent = label;
      b.addEventListener('click', () => {
        audio.click();
        activeTab = id;
        refreshAllUI();
      });
      dom.cmdTabs.appendChild(b);
    }

    dom.cmdBody.innerHTML = '';
    if (!isMine) {
      renderEnemyOrEmptyInspect(city, cityOffs);
      return;
    }

    const readyOffs = cityOffs.filter((o) => !o.acted);

    if (activeTab === 'domestic') {
      const hasRuler = cityOffs.some((o) => o.role === '君主');
      const wrap = document.createElement('div');
      wrap.innerHTML = `
        <div class="form-row" style="justify-content:space-between;">
          <span>執行官：<select id="dom-off" class="koei-select">${readyOffs.map((o) => `<option value="${o.name}">${o.name} (政${o.pol}/魅${o.chm}·${o.role})</option>`).join('') || '<option value="">無未行動武將</option>'}</select></span>
          ${!hasRuler ? `<button id="btn-toggle-del" class="koei-btn ${city.delegated ? 'gold' : ''}" type="button">太守委任：${city.delegated ? '委任中' : '直轄'}</button>` : '<span style="font-size:12px;color:#d6ba73;">★ 君主直轄本城</span>'}
        </div>
        <div class="sub-actions" style="margin-top:6px;">
          <button data-dom="land" class="koei-btn" type="button">🌱 開發土地 (100金)</button>
          <button data-dom="farm" class="koei-btn" type="button">🌾 督導耕作 (100金)</button>
          <button data-dom="flood" class="koei-btn" type="button">🌊 修築治水 (100金)</button>
          <button data-dom="comm" class="koei-btn" type="button">🏮 振興商業 (100金)</button>
          <button data-dom="charity" class="koei-btn" type="button">🍚 開倉施捨 (3000糧)</button>
        </div>
        <div class="form-row" style="margin-top:8px;">
          <label>調整稅率 (現 ${city.tax}%，影響 1/7 月金收入與民忠)：</label>
          <input id="tax-range" type="range" min="15" max="55" step="5" value="${city.tax}" />
          <span id="tax-val" style="font-weight:800;color:#f3cf7a;">${city.tax}%</span>
        </div>
      `;
      dom.cmdBody.appendChild(wrap);

      const delBtn = wrap.querySelector('#btn-toggle-del');
      if (delBtn) {
        delBtn.addEventListener('click', () => {
          audio.click();
          city.delegated = !city.delegated;
          refreshAllUI();
        });
      }
      wrap.querySelectorAll('[data-dom]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const oName = wrap.querySelector('#dom-off').value;
          if (!oName) return;
          audio.confirm();
          cmdDomestic(state, city.id, oName, btn.dataset.dom);
          refreshAllUI();
        });
      });
      const taxR = wrap.querySelector('#tax-range');
      taxR.addEventListener('input', () => {
        city.tax = Number(taxR.value);
        wrap.querySelector('#tax-val').textContent = `${city.tax}%`;
      });
    } else if (activeTab === 'military') {
      const adjTargets = city.links.map((id) => state.cities[id]);
      const enemyOrEmptyAdj = adjTargets.filter((c) => c.faction !== state.playerFaction && !(state.factions[state.playerFaction].allies[c.faction]));
      const friendlyAdj = state.cities.filter((c) => c.faction === state.playerFaction && c.id !== city.id);

      const wrap = document.createElement('div');
      wrap.innerHTML = `
        <div class="form-row">
          <span>執行將領：<select id="mil-off" class="koei-select">${readyOffs.map((o) => `<option value="${o.name}">${o.name} (陸${o.land}/水${o.naval}/武${o.war}·兵${o.troops})</option>`).join('') || '<option value="">無未行動武將</option>'}</select></span>
          <button id="btn-conscript" class="koei-btn" type="button">📯 徵兵 3,000 (300金)</button>
          <button id="btn-train" class="koei-btn" type="button">🛡️ 操演訓練</button>
        </div>

        <div style="border-top:1px solid #3a2e21;padding-top:8px;margin-top:4px;">
          <div style="font-weight:800;color:#f3cf7a;margin-bottom:4px;">⚔️ 【出征討伐 / 進占空城】（攜帶軍糧出兵相鄰城池）</div>
          <div class="form-row">
            <span>目標：<select id="march-target" class="koei-select">${enemyOrEmptyAdj.map((c) => `<option value="${c.id}">${c.name} (${c.faction || '空城'}${c.water ? '·水戰' : ''})</option>`).join('') || '<option value="">無相鄰可攻城池</option>'}</select></span>
            <span>軍糧：<input id="march-food" class="koei-input" type="number" min="2000" max="${city.food}" step="2000" value="${Math.min(city.food, 15000)}" style="width:92px;" /></span>
            <button id="btn-launch-march" class="koei-btn primary" type="button" ${enemyOrEmptyAdj.length === 0 || readyOffs.length === 0 ? 'disabled' : ''}>🚩 發兵出征</button>
          </div>
          <div id="march-roster" style="display:flex;flex-wrap:wrap;gap:6px;margin-top:6px;font-size:12px;">
            ${readyOffs.map((o, idx) => `<label style="background:#14110e;padding:3px 7px;border:1px solid #4a3a22;border-radius:3px;"><input type="checkbox" value="${o.name}" ${idx < 3 && o.troops > 0 ? 'checked' : ''} /> ${o.name}(${o.troops})</label>`).join('')}
          </div>
        </div>

        <div style="border-top:1px solid #3a2e21;padding-top:8px;margin-top:4px;">
          <div style="font-weight:800;color:#f3cf7a;margin-bottom:4px;">⚙️ 【部隊編成】（預備兵：${city.reserveSoldiers} · 馬：${city.horses} · 弩：${city.crossbows}）</div>
          <div style="display:flex;flex-direction:column;gap:4px;">
            ${cityOffs.map((o) => `
              <div class="form-row" style="justify-content:space-between;background:#15110d;padding:4px 6px;border-radius:3px;">
                <span><strong>${o.name}</strong> (${o.role}) 兵:${o.troops}/${getMaxTroopsForRole(o.role)}</span>
                <span style="display:flex;gap:4px;align-items:center;">
                  <button data-sub="${o.name}" class="koei-btn" style="padding:2px 7px;" type="button">-1千</button>
                  <button data-add="${o.name}" class="koei-btn" style="padding:2px 7px;" type="button">+1千</button>
                  <select data-utype="${o.name}" class="koei-select" style="padding:2px 4px;font-size:12px;">
                    <option value="infantry" ${o.unitType === 'infantry' ? 'selected' : ''}>步兵</option>
                    <option value="archer" ${o.unitType === 'archer' ? 'selected' : ''}>弩兵</option>
                    <option value="cavalry" ${o.unitType === 'cavalry' ? 'selected' : ''}>騎兵</option>
                  </select>
                </span>
              </div>
            `).join('')}
          </div>
        </div>

        ${friendlyAdj.length > 0 && readyOffs.length > 0 ? `
        <div style="border-top:1px solid #3a2e21;padding-top:8px;margin-top:4px;">
          <div class="form-row">
            <span>🐎 調防移動：將上述選中執行將領調往</span>
            <select id="move-dest" class="koei-select">${friendlyAdj.map((c) => `<option value="${c.id}">${c.name}</option>`).join('')}</select>
            <button id="btn-move-off" class="koei-btn" type="button">調遣</button>
          </div>
        </div>` : ''}
      `;
      dom.cmdBody.appendChild(wrap);

      wrap.querySelector('#btn-conscript').addEventListener('click', () => {
        const oName = wrap.querySelector('#mil-off').value;
        if (!oName) return;
        audio.confirm();
        cmdConscript(state, city.id, oName, 3000);
        refreshAllUI();
      });
      wrap.querySelector('#btn-train').addEventListener('click', () => {
        const oName = wrap.querySelector('#mil-off').value;
        if (!oName) return;
        audio.confirm();
        cmdTrain(state, city.id, oName);
        refreshAllUI();
      });
      wrap.querySelectorAll('[data-add]').forEach((b) => b.addEventListener('click', () => {
        audio.click();
        cmdAssignTroops(state, city.id, b.dataset.add, 1000, null);
        refreshAllUI();
      }));
      wrap.querySelectorAll('[data-sub]').forEach((b) => b.addEventListener('click', () => {
        audio.click();
        cmdAssignTroops(state, city.id, b.dataset.sub, -1000, null);
        refreshAllUI();
      }));
      wrap.querySelectorAll('[data-utype]').forEach((sel) => sel.addEventListener('change', () => {
        audio.click();
        cmdAssignTroops(state, city.id, sel.dataset.utype, 0, sel.value);
        refreshAllUI();
      }));

      const moveBtn = wrap.querySelector('#btn-move-off');
      if (moveBtn) {
        moveBtn.addEventListener('click', () => {
          const oName = wrap.querySelector('#mil-off').value;
          const destId = Number(wrap.querySelector('#move-dest').value);
          if (!oName) return;
          audio.confirm();
          cmdMoveOrMarchEmpty(state, city.id, destId, [oName], 0, 0);
          refreshAllUI();
        });
      }

      wrap.querySelector('#btn-launch-march').addEventListener('click', () => {
        const tVal = wrap.querySelector('#march-target').value;
        if (tVal === '') return;
        const toId = Number(tVal);
        const checked = Array.from(wrap.querySelectorAll('#march-roster input:checked')).map((el) => el.value);
        if (checked.length === 0) {
          state.advisorMsg = { speaker: state.playerFaction, name: state.playerFaction, text: '請至少勾選一名領兵將領出征！' };
          refreshAllUI();
          return;
        }
        const food = Math.max(1000, Math.min(city.food, Number(wrap.querySelector('#march-food').value) || 10000));
        const targetCity = state.cities[toId];
        if (!targetCity.faction) {
          audio.confirm();
          cmdMoveOrMarchEmpty(state, city.id, toId, checked, 0, food);
          refreshAllUI();
        } else {
          const withTroops = checked.filter((n) => state.officers.find((o) => o.name === n).troops > 0);
          if (withTroops.length === 0) {
            state.advisorMsg = { speaker: state.playerFaction, name: state.playerFaction, text: '出征將領麾下兵力為 0，請先於下方【部隊編成】配兵！' };
            refreshAllUI();
            return;
          }
          audio.horn();
          audio.battleMode = true;
          startTacticalBattle(state, city.id, toId, withTroops, food, false);
          refreshAllUI();
        }
      });
    } else if (activeTab === 'personnel') {
      // Recruitable pool: free officers anywhere/here + enemy officers with loyalty <= 88
      const recruitTargets = state.officers
        .filter((o) =>
          (o.state === 'free' && o.cityId === city.id) ||
          (o.state === 'service' && o.faction !== state.playerFaction && o.role !== '君主' && o.loyalty <= 88)
        )
        .sort((a, b) => (a.state === 'free' ? -1 : 1) || a.loyalty - b.loyalty);

      const lowLoyMine = cityOffs.filter((o) => o.role !== '君主' && o.loyalty < 100);

      const wrap = document.createElement('div');
      wrap.innerHTML = `
        <div class="form-row">
          <span>執行官：<select id="per-off" class="koei-select">${readyOffs.map((o) => `<option value="${o.name}">${o.name} (魅${o.chm}/政${o.pol})</option>`).join('') || '<option value="">無未行動武將</option>'}</select></span>
          <button id="btn-search" class="koei-btn gold" type="button">🔍 搜索在野人才 / 寶物</button>
        </div>

        <div style="border-top:1px solid #3a2e21;padding-top:8px;margin-top:4px;">
          <div style="font-weight:800;color:#f3cf7a;margin-bottom:4px;">📜 【登用招攬】（本城在野名士與天下動搖敵將）</div>
          <div class="form-row">
            <select id="rec-target" class="koei-select">
              ${recruitTargets.map((o) => `<option value="${o.name}">${o.name} (${o.state === 'free' ? '在野' : `${o.faction}·忠${o.loyalty}`} · 武${o.war}/智${o.int})</option>`).join('') || '<option value="">目前無可登用對象（請先搜索或離間敵將）</option>'}
            </select>
            <button id="btn-ask-rec" class="koei-btn" type="button" ${recruitTargets.length === 0 ? 'disabled' : ''}>🔮 問軍師</button>
            <button id="btn-do-rec" class="koei-btn primary" type="button" ${recruitTargets.length === 0 || readyOffs.length === 0 ? 'disabled' : ''}>禮聘登用</button>
          </div>
        </div>

        <div style="border-top:1px solid #3a2e21;padding-top:8px;margin-top:4px;">
          <div style="font-weight:800;color:#f3cf7a;margin-bottom:4px;">💰 【褒賞】與【官職身分任命】（《三國志3》軍師/將軍制）</div>
          <div class="form-row">
            <select id="rew-target" class="koei-select">
              ${cityOffs.filter((o) => o.role !== '君主').map((o) => `<option value="${o.name}">${o.name} (現職:${o.role} · 忠${o.loyalty} · 武${o.war}/智${o.int})</option>`).join('') || '<option value="">無麾下臣屬</option>'}
            </select>
            <button id="btn-reward" class="koei-btn" type="button" ${lowLoyMine.length === 0 ? 'disabled' : ''}>賞金百兩</button>
          </div>
          <div class="sub-actions" style="margin-top:6px;">
            <button data-role="軍師" class="koei-btn gold" type="button">封【軍師】(需智85)</button>
            <button data-role="將軍" class="koei-btn" type="button">封【將軍】(帶兵2萬)</button>
            <button data-role="武官" class="koei-btn" type="button">任【武官】</button>
            <button data-role="文官" class="koei-btn" type="button">任【文官】</button>
          </div>
        </div>
      `;
      dom.cmdBody.appendChild(wrap);

      wrap.querySelector('#btn-search').addEventListener('click', () => {
        const oName = wrap.querySelector('#per-off').value;
        if (!oName) return;
        audio.confirm();
        cmdSearch(state, city.id, oName);
        refreshAllUI();
      });

      wrap.querySelector('#btn-ask-rec').addEventListener('click', () => {
        const oName = wrap.querySelector('#per-off').value || cityOffs[0]?.name;
        const tName = wrap.querySelector('#rec-target').value;
        if (!oName || !tName) return;
        audio.click();
        const rec = state.officers.find((o) => o.name === oName);
        const tar = state.officers.find((o) => o.name === tName);
        const prob = calcRecruitProb(state, rec, tar, state.playerFaction);
        state.advisorMsg = askAdvisor(state, state.playerFaction, prob, `派${rec.name}登用${tar.name}`);
        refreshAllUI();
      });

      wrap.querySelector('#btn-do-rec').addEventListener('click', () => {
        const oName = wrap.querySelector('#per-off').value;
        const tName = wrap.querySelector('#rec-target').value;
        if (!oName || !tName) return;
        audio.confirm();
        cmdRecruit(state, oName, tName);
        refreshAllUI();
      });

      wrap.querySelector('#btn-reward').addEventListener('click', () => {
        const tName = wrap.querySelector('#rew-target').value;
        if (!tName) return;
        audio.confirm();
        cmdReward(state, city.id, tName);
        refreshAllUI();
      });

      wrap.querySelectorAll('[data-role]').forEach((b) => b.addEventListener('click', () => {
        const tName = wrap.querySelector('#rew-target').value;
        if (!tName) return;
        audio.confirm();
        cmdAppointRole(state, tName, b.dataset.role);
        refreshAllUI();
      }));
    } else if (activeTab === 'diplomacy') {
      const otherFactions = Object.keys(state.factions).filter((f) => f !== state.playerFaction);
      const myAllies = state.factions[state.playerFaction].allies;
      const wrap = document.createElement('div');
      wrap.innerHTML = `
        <div class="form-row">
          <span>使節：<select id="dip-off" class="koei-select">${readyOffs.map((o) => `<option value="${o.name}">${o.name} (政${o.pol}/魅${o.chm})</option>`).join('') || '<option value="">無未行動武將</option>'}</select></span>
          <span>對象勢力：<select id="dip-fac" class="koei-select">${otherFactions.map((f) => `<option value="${f}">${f} (${myAllies[f] ? `同盟剩${myAllies[f]}月` : '非同盟'})</option>`).join('')}</select></span>
        </div>
        <div class="sub-actions" style="margin-top:6px;">
          <button data-dip="ally" class="koei-btn gold" type="button">🤝 締結同盟 (200金)</button>
          <button data-dip="gift" class="koei-btn" type="button">🎁 贈金修好 (300金)</button>
          <button data-dip="surrender" class="koei-btn primary" type="button">🏳️ 奉詔勸降</button>
        </div>
      `;
      dom.cmdBody.appendChild(wrap);
      wrap.querySelectorAll('[data-dip]').forEach((b) => b.addEventListener('click', () => {
        const oName = wrap.querySelector('#dip-off').value;
        const tFac = wrap.querySelector('#dip-fac').value;
        if (!oName || !tFac) return;
        audio.confirm();
        cmdDiplomacy(state, oName, tFac, b.dataset.dip);
        refreshAllUI();
      }));
    } else if (activeTab === 'plot') {
      const enemyCities = state.cities.filter((c) => c.faction && c.faction !== state.playerFaction);
      const wrap = document.createElement('div');
      wrap.innerHTML = `
        <div class="form-row">
          <span>密使：<select id="plot-off" class="koei-select">${readyOffs.map((o) => `<option value="${o.name}">${o.name} (智${o.int}/武${o.war}·${o.role})</option>`).join('') || '<option value="">無未行動武將</option>'}</select></span>
          <span>目標敵城：<select id="plot-city" class="koei-select">${enemyCities.map((c) => `<option value="${c.id}">${c.name} (${c.faction})</option>`).join('')}</select></span>
        </div>
        <div class="form-row" style="margin-top:4px;">
          <span>離間敵將：<select id="plot-victim" class="koei-select"></select></span>
          <button id="btn-ask-plot" class="koei-btn" type="button">🔮 問軍師</button>
        </div>
        <div class="sub-actions" style="margin-top:6px;">
          <button data-plot="slander" class="koei-btn primary" type="button">🔥 二虎離間 (降敵將忠誠)</button>
          <button data-plot="mole" class="koei-btn gold" type="button">🕵️ 詐降埋伏 (戰場內應開城門!)</button>
          <button data-plot="rumor" class="koei-btn" type="button">🌪️ 散播流言 (降民忠士氣)</button>
          <button data-plot="sabotage" class="koei-btn" type="button">💥 潛入破壞 (毀敵城防)</button>
        </div>
      `;
      dom.cmdBody.appendChild(wrap);

      const citySel = wrap.querySelector('#plot-city');
      const vicSel = wrap.querySelector('#plot-victim');
      const syncVictims = () => {
        const cid = Number(citySel.value);
        const vics = state.officers.filter((o) => o.state === 'service' && o.cityId === cid && o.role !== '君主');
        vicSel.innerHTML = vics.map((o) => `<option value="${o.name}">${o.name} (忠${o.loyalty}·智${o.int})</option>`).join('') || '<option value="">無可離間敵將</option>';
      };
      citySel.addEventListener('change', syncVictims);
      syncVictims();

      wrap.querySelector('#btn-ask-plot').addEventListener('click', () => {
        const oName = wrap.querySelector('#plot-off').value || cityOffs[0]?.name;
        if (!oName) return;
        audio.click();
        const ex = state.officers.find((o) => o.name === oName);
        state.advisorMsg = askAdvisor(state, state.playerFaction, Math.min(0.9, ex.int / 108), `派${ex.name}施展奇謀`);
        refreshAllUI();
      });

      wrap.querySelectorAll('[data-plot]').forEach((b) => b.addEventListener('click', () => {
        const oName = wrap.querySelector('#plot-off').value;
        const cid = Number(citySel.value);
        if (!oName || Number.isNaN(cid)) return;
        if (b.dataset.plot === 'mole' && cityOffs.length <= 1) {
          state.advisorMsg = { speaker: oName, name: oName, text: '城內僅剩一人留守，不可派去敵營臥底！' };
          refreshAllUI();
          return;
        }
        audio.confirm();
        cmdPlot(state, oName, cid, b.dataset.plot, vicSel.value);
        refreshAllUI();
      }));
    } else if (activeTab === 'merchant') {
      const rate = city.ricePrice * 10;
      const hint = city.ricePrice >= 9 ? '（米賤宜買進！）' : (city.ricePrice <= 6 ? '（米貴宜賣出套利！）' : '（行情平穩）');
      const wrap = document.createElement('div');
      wrap.innerHTML = `
        <div style="font-size:13px;color:#f3cf7a;font-weight:700;">
          🐪 本月西域商隊行情：1 兩黃金 ⇄ ${rate} 石軍糧 ${hint}
        </div>
        <div class="sub-actions" style="margin-top:6px;">
          <button data-mer="buyFood" class="koei-btn" type="button">🌾 買糧 (耗 300 金 → +${(300 * rate).toLocaleString()} 糧)</button>
          <button data-mer="sellFood" class="koei-btn" type="button">💰 賣糧 (耗 ${(300 * rate).toLocaleString()} 糧 → +300 金)</button>
          <button data-mer="buyHorse" class="koei-btn gold" type="button">🐎 購大宛軍馬 +10 (200 金)</button>
          <button data-mer="buyCrossbow" class="koei-btn gold" type="button">🏹 購精製強弩 +10 (160 金)</button>
        </div>
      `;
      dom.cmdBody.appendChild(wrap);
      wrap.querySelectorAll('[data-mer]').forEach((b) => b.addEventListener('click', () => {
        audio.confirm();
        const act = b.dataset.mer;
        cmdMerchant(state, city.id, act, act === 'buyFood' ? 300 : 300 * rate);
        refreshAllUI();
      }));
    } else if (activeTab === 'officers') {
      dom.cmdBody.innerHTML = renderOfficerTableHTML(cityOffs);
    }
  }

  function renderEnemyOrEmptyInspect(city, cityOffs) {
    // Check if any player city is adjacent to this city!
    const myAdjCities = city.links
      .map((id) => state.cities[id])
      .filter((c) => c.faction === state.playerFaction);

    const wrap = document.createElement('div');
    let quickBtnHTML = '';
    if (myAdjCities.length > 0 && !(city.faction && state.factions[state.playerFaction].allies[city.faction])) {
      quickBtnHTML = `
        <div class="form-row" style="margin-bottom:8px;">
          <button id="btn-jump-attack" class="koei-btn primary" type="button">
            ⚔️ 切換至我方「${myAdjCities[0].name}」整備出征攻打${city.name}
          </button>
        </div>
      `;
    }
    wrap.innerHTML = quickBtnHTML + (cityOffs.length > 0
      ? renderOfficerTableHTML(cityOffs)
      : '<div style="font-size:13px;color:#a89b84;">此城目前無駐軍將領，可由相鄰我方城池派將直接進駐占領！</div>');
    dom.cmdBody.appendChild(wrap);

    const jumpBtn = wrap.querySelector('#btn-jump-attack');
    if (jumpBtn) {
      jumpBtn.addEventListener('click', () => {
        audio.click();
        state.selectedCityId = myAdjCities[0].id;
        activeTab = 'military';
        refreshAllUI();
      });
    }
  }

  function renderOfficerTableHTML(offs) {
    return `
      <table class="officer-table">
        <thead>
          <tr><th>武將</th><th>職/兵種</th><th>兵力</th><th>陸/水</th><th>武/智/政/魅</th><th>忠</th><th>狀態</th></tr>
        </thead>
        <tbody>
          ${offs.map((o) => {
            const eff = getOfficerEffectiveStats(o);
            const itemBadge = o.items.length > 0 ? ` <span title="${o.items.map((i) => i.name).join(',')}">✨</span>` : '';
            const moleBadge = o.moleFor === state.playerFaction ? ' <span style="color:#4ade80;">[我方臥底]</span>' : '';
            return `
              <tr>
                <td><strong>${o.name}</strong>${itemBadge}${moleBadge}</td>
                <td>${o.role}·${UNIT_LABELS[o.unitType]}</td>
                <td>${o.troops.toLocaleString()}</td>
                <td>${eff.land}/${eff.naval}</td>
                <td>${eff.war}/${eff.int}/${eff.pol}/${eff.chm}</td>
                <td style="color:${o.loyalty < 78 ? '#f87171' : '#f5eedc'};">${o.loyalty}</td>
                <td>${o.acted ? '<span style="color:#9ca3af;">已行動</span>' : '<span style="color:#4ade80;">待命</span>'}</td>
              </tr>
            `;
          }).join('')}
        </tbody>
      </table>
    `;
  }

  // --- 4. 10x8 Tactical Battle Screen Renderer & Controls ---
  function renderBattleScreen() {
    const b = state.activeBattle;
    if (!b) return;
    const toCity = state.cities[b.toCityId];
    dom.battleTitle.textContent = `⚔️ 【${toCity.name}攻防戰】第 ${b.day}/${b.maxDays} 日 · 風向：${b.wind.name}`;
    dom.battleMeta.textContent = `攻方(${b.atkFaction}) 糧:${b.atkFood.toLocaleString()} ｜ 守方(${b.defFaction}) 糧:${b.defFood.toLocaleString()}`;

    drawBattleGrid(b);

    const sel = b.units.find((u) => u.id === b.selectedUnitId && u.troops > 0);
    if (sel) {
      const cell = b.grid[sel.y][sel.x];
      const cmdUsed = cell.terrain === 'water' ? `水指${sel.naval}` : `陸指${sel.land}`;
      dom.battleUnitInfo.textContent = `選中：${sel.name} (${UNIT_LABELS[sel.unitType]} · 兵${sel.troops} · ${cmdUsed}/武${sel.war}/智${sel.int}) ${sel.confused > 0 ? '【混亂中】' : (sel.acted ? '【已行動】' : '【可行動：點綠格移動、點紅敵攻擊】')}`;
    } else {
      dom.battleUnitInfo.textContent = '請點選戰場上我方部隊下達指令';
    }

    dom.battleActionBtns.innerHTML = '';
    if (b.finished) {
      const btnDone = document.createElement('button');
      btnDone.type = 'button';
      btnDone.className = 'koei-btn primary';
      btnDone.textContent = '📜 戰事結束 · 結算戰果返回九州地圖';
      btnDone.addEventListener('click', () => {
        audio.confirm();
        applyBattleOutcomeToWorld(state);
        refreshAllUI();
      });
      dom.battleActionBtns.appendChild(btnDone);
    } else {
      const modes = [
        ['move', '🚶 移動/攻擊'],
        ['joint', '⚔️ 齊攻(包圍)'],
        ['fire', '🔥 火計'],
        ['plot', '💫 混亂/🕵️內應'],
        ['duel', '🐎 單挑']
      ];
      for (const [m, label] of modes) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `koei-btn ${b.mode === m ? 'gold' : ''}`;
        btn.textContent = label;
        btn.disabled = !sel || sel.side !== b.playerSide || sel.acted || sel.confused > 0;
        btn.addEventListener('click', () => {
          audio.click();
          b.mode = m;
          renderBattleScreen();
        });
        dom.battleActionBtns.appendChild(btn);
      }

      const btnNextDay = document.createElement('button');
      btnNextDay.type = 'button';
      btnNextDay.className = 'koei-btn primary';
      btnNextDay.textContent = '🌙 結束本日';
      btnNextDay.addEventListener('click', () => {
        audio.confirm();
        endBattleDay(b);
        refreshAllUI();
      });
      dom.battleActionBtns.appendChild(btnNextDay);

      const btnRetreat = document.createElement('button');
      btnRetreat.type = 'button';
      btnRetreat.className = 'koei-btn';
      btnRetreat.textContent = '🏳️ 全軍撤退';
      btnRetreat.addEventListener('click', () => {
        audio.click();
        const winner = b.playerSide === 'attacker' ? 'defender' : 'attacker';
        finishBattle(b, winner, `${state.playerFaction}下令鳴金收兵，全軍撤離戰場。`);
        refreshAllUI();
      });
      dom.battleActionBtns.appendChild(btnRetreat);
    }

    dom.battleLogBox.innerHTML = b.battleLogs.map((l) => `<div class="log-entry">${l}</div>`).join('');
  }

  function drawBattleGrid(b) {
    const rect = battleCanvas.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(300, rect.width);
    const h = Math.max(240, rect.height);
    if (battleCanvas.width !== Math.floor(w * dpr) || battleCanvas.height !== Math.floor(h * dpr)) {
      battleCanvas.width = Math.floor(w * dpr);
      battleCanvas.height = Math.floor(h * dpr);
    }
    const cw = w / GRID_W;
    const ch = h / GRID_H;
    const ctx = battleCtx;
    ctx.save();
    ctx.scale(dpr, dpr);

    const sel = b.units.find((u) => u.id === b.selectedUnitId && u.troops > 0);

    for (let y = 0; y < GRID_H; y++) {
      for (let x = 0; x < GRID_W; x++) {
        const cell = b.grid[y][x];
        const info = TERRAIN_INFO[cell.terrain];
        ctx.fillStyle = info.color;
        if (cell.terrain === 'gate' && cell.gateHp <= 0) ctx.fillStyle = '#5c4b37';
        ctx.fillRect(x * cw, y * ch, cw, ch);

        // Reachable move overlay
        if (b.mode === 'move' && b.reachable[`${x},${y}`]) {
          ctx.fillStyle = 'rgba(250, 204, 21, 0.24)';
          ctx.fillRect(x * cw, y * ch, cw, ch);
        }

        // Grid border
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.32)';
        ctx.lineWidth = 1;
        ctx.strokeRect(x * cw, y * ch, cw, ch);

        // Terrain icons / labels
        ctx.font = `${Math.max(10, Math.floor(cw * 0.22))}px system-ui, sans-serif`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        if (cell.terrain === 'forest') ctx.fillText('林', x * cw + 3, y * ch + 2);
        else if (cell.terrain === 'mountain') ctx.fillText('山', x * cw + 3, y * ch + 2);
        else if (cell.terrain === 'water') ctx.fillText('江', x * cw + 3, y * ch + 2);
        else if (cell.terrain === 'wall') ctx.fillText('牆', x * cw + 3, y * ch + 2);
        else if (cell.terrain === 'gate') ctx.fillText(cell.gateHp > 0 ? `門${cell.gateHp}` : '破門', x * cw + 2, y * ch + 2);
        else if (cell.terrain === 'hq') { ctx.fillStyle = '#fde047'; ctx.fillText('🏯政廳', x * cw + 2, y * ch + 2); }
        else if (cell.terrain === 'granary') { ctx.fillStyle = '#fde68a'; ctx.fillText('🌾糧', x * cw + 2, y * ch + 2); }

        // Burning Fire Tile!
        if (cell.fire > 0) {
          ctx.fillStyle = 'rgba(239, 68, 68, 0.48)';
          ctx.fillRect(x * cw, y * ch, cw, ch);
          ctx.font = `${Math.floor(ch * 0.45)}px sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('🔥', (x + 0.5) * cw, (y + 0.5) * ch);
        }
      }
    }

    // Draw Units
    for (const u of b.units) {
      if (u.troops <= 0) continue;
      const ux = u.x * cw, uy = u.y * ch;
      const facName = u.side === 'attacker' ? b.atkFaction : b.defFaction;
      const facCol = state.factions[facName] ? state.factions[facName].color : (u.side === 'attacker' ? '#2563eb' : '#dc2626');

      // Highlight attackable enemies in red outline
      if (sel && sel.side === b.playerSide && !sel.acted && u.side !== b.playerSide) {
        const dist = Math.abs(sel.x - u.x) + Math.abs(sel.y - u.y);
        const maxR = (b.mode === 'move' || b.mode === 'fire') && sel.unitType === 'archer' ? 2 : (b.mode === 'plot' ? 2 : 1);
        if (dist <= maxR || (b.mode === 'plot' && u.moleFor === state.playerFaction)) {
          ctx.strokeStyle = '#f87171';
          ctx.lineWidth = 3;
          ctx.strokeRect(ux + 2, uy + 2, cw - 4, ch - 4);
        }
      }

      // Selected unit gold ring
      if (sel && sel.id === u.id) {
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 3;
        ctx.strokeRect(ux + 2, uy + 2, cw - 4, ch - 4);
      }

      // Unit token box
      ctx.fillStyle = facCol;
      ctx.globalAlpha = u.acted && u.side === b.playerSide ? 0.62 : 0.94;
      ctx.fillRect(ux + cw * 0.1, uy + ch * 0.16, cw * 0.8, ch * 0.70);
      ctx.globalAlpha = 1;
      ctx.strokeStyle = u.isCommander ? '#fde047' : '#111827';
      ctx.lineWidth = u.isCommander ? 2 : 1;
      ctx.strokeRect(ux + cw * 0.1, uy + ch * 0.16, cw * 0.8, ch * 0.70);

      const onWater = b.grid[u.y][u.x].terrain === 'water';
      const typeChar = onWater ? '船' : (u.unitType === 'cavalry' ? '騎' : (u.unitType === 'archer' ? '弩' : '步'));
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `800 ${Math.max(11, Math.floor(cw * 0.22))}px sans-serif`;
      ctx.fillText(`${u.name.slice(0, 2)}${u.isCommander ? '★' : ''}`, ux + cw * 0.5, uy + ch * 0.38);

      ctx.font = `700 ${Math.max(10, Math.floor(cw * 0.18))}px monospace`;
      ctx.fillStyle = '#fef08a';
      const statusSuffix = u.confused > 0 ? '混' : (u.moleFor === state.playerFaction ? '臥' : typeChar);
      ctx.fillText(`${(u.troops / 1000).toFixed(1)}k·${statusSuffix}`, ux + cw * 0.5, uy + ch * 0.68);
    }

    ctx.restore();
  }

  battleCanvas.addEventListener('click', (e) => {
    const b = state && state.activeBattle;
    if (!b || b.finished) return;
    const rect = battleCanvas.getBoundingClientRect();
    const gx = Math.floor(((e.clientX - rect.left) / rect.width) * GRID_W);
    const gy = Math.floor(((e.clientY - rect.top) / rect.height) * GRID_H);
    if (gx < 0 || gx >= GRID_W || gy < 0 || gy >= GRID_H) return;

    const clickedUnit = getUnitAt(b, gx, gy);
    const sel = b.units.find((u) => u.id === b.selectedUnitId && u.troops > 0);

    // Click friendly unit -> select it
    if (clickedUnit && clickedUnit.side === b.playerSide) {
      audio.click();
      selectBattleUnit(b, clickedUnit.id);
      renderBattleScreen();
      return;
    }

    if (!sel || sel.side !== b.playerSide || sel.confused > 0) return;

    const dist = Math.abs(sel.x - gx) + Math.abs(sel.y - gy);
    const cell = b.grid[gy][gx];

    if (b.mode === 'move') {
      if (!clickedUnit && cell.terrain === 'gate' && cell.gateHp > 0 && sel.side === 'attacker' && dist === 1 && !sel.acted) {
        audio.sword();
        battleAttackGate(b, sel, gx, gy);
      } else if (clickedUnit && clickedUnit.side !== b.playerSide && !sel.acted) {
        const maxR = sel.unitType === 'archer' ? 2 : 1;
        if (dist <= maxR) {
          audio.sword();
          battleAttackUnit(b, sel, clickedUnit, false);
        }
      } else if (!clickedUnit && b.reachable[`${gx},${gy}`] && !sel.moved) {
        audio.click();
        moveBattleUnit(b, sel, gx, gy);
      }
    } else if (b.mode === 'joint' && clickedUnit && clickedUnit.side !== b.playerSide && dist === 1 && !sel.acted) {
      audio.sword();
      battleAttackUnit(b, sel, clickedUnit, true);
      b.mode = 'move';
    } else if (b.mode === 'fire' && !sel.acted) {
      if (dist <= (sel.unitType === 'archer' ? 2 : 1)) {
        audio.fire();
        battleFirePlot(b, sel, gx, gy);
        b.mode = 'move';
      }
    } else if (b.mode === 'plot' && clickedUnit && clickedUnit.side !== b.playerSide && !sel.acted) {
      audio.confirm();
      battleConfuseOrMole(b, sel, clickedUnit);
      b.mode = 'move';
    } else if (b.mode === 'duel' && clickedUnit && clickedUnit.side !== b.playerSide && dist === 1 && !sel.acted) {
      audio.horn();
      initiateDuel(state, sel, clickedUnit);
      b.mode = 'move';
    }

    refreshAllUI();
  });

  // --- 5. 1v1 Duel Modal (一騎討) & Prisoner Fate Modal ---
  function renderDuelModal() {
    const d = state.activeDuel;
    if (!d) return;
    dom.duelBody.innerHTML = `
      <div class="duel-stage">
        <div class="duel-fighter">
          <img class="portrait-img" style="width:72px;height:72px;" src="${getPortraitDataURL(d.left.unit.officerRef)}" alt="${d.left.name}" />
          <div style="font-weight:900;font-size:16px;color:#f3cf7a;margin-top:4px;">${d.left.name} (武${d.left.war})</div>
          <div class="hp-track"><div class="hp-fill" style="width:${d.left.hp}%;background:#22c55e;"></div></div>
          <div style="font-size:12px;margin-top:2px;">體力 ${d.left.hp}/100</div>
        </div>
        <div style="font-size:24px;font-weight:900;color:#f87171;">VS</div>
        <div class="duel-fighter">
          <img class="portrait-img" style="width:72px;height:72px;" src="${getPortraitDataURL(d.right.unit.officerRef)}" alt="${d.right.name}" />
          <div style="font-weight:900;font-size:16px;color:#fca5a5;margin-top:4px;">${d.right.name} (武${d.right.war})</div>
          <div class="hp-track"><div class="hp-fill" style="width:${d.right.hp}%;"></div></div>
          <div style="font-size:12px;margin-top:2px;">體力 ${d.right.hp}/100</div>
        </div>
      </div>
      <div class="log-panel koei-frame" style="margin-bottom:10px;">
        ${d.logs.map((l) => `<div class="log-entry">${l}</div>`).join('')}
      </div>
      <div class="sub-actions" style="justify-content:center;">
        ${!d.finished ? `
          <button data-duel="attack" class="koei-btn gold" type="button">⚔️ 正面交鋒</button>
          <button data-duel="fierce" class="koei-btn primary" type="button">⚡ 捨身必殺斬</button>
          <button data-duel="defend" class="koei-btn" type="button">🛡️ 穩守反擊</button>
        ` : `<button id="btn-close-duel" class="koei-btn primary" type="button">返回戰場</button>`}
      </div>
    `;
    dom.duelBody.querySelectorAll('[data-duel]').forEach((btn) => {
      btn.addEventListener('click', () => {
        audio.sword();
        stepDuelRound(state, btn.dataset.duel);
        renderDuelModal();
      });
    });
    const closeBtn = dom.duelBody.querySelector('#btn-close-duel');
    if (closeBtn) {
      closeBtn.addEventListener('click', () => {
        audio.confirm();
        state.activeDuel = null;
        refreshAllUI();
      });
    }
  }

  function renderPrisonerModal() {
    const b = state.activeBattle;
    if (!b || b.capturedPrisoners.length === 0) return;
    const p = b.capturedPrisoners[0];
    const itemsStr = p.items.length > 0 ? `（持有寶物：${p.items.map((i) => i.name).join('、')}）` : '';

    dom.prisonerBody.innerHTML = `
      <div style="display:flex;align-items:center;gap:12px;margin:10px 0;">
        <img class="portrait-img" style="width:68px;height:68px;" src="${getPortraitDataURL(p)}" alt="${p.name}" />
        <div>
          <div style="font-size:17px;font-weight:900;color:#f3cf7a;">階下之囚：${p.name} ${itemsStr}</div>
          <div style="font-size:13px;color:#d6cbb8;margin-top:4px;">
            陸指 ${p.land} · 水指 ${p.naval} · 武力 ${p.war} · 智力 ${p.int} · 政治 ${p.pol} · 魅力 ${p.chm}（原忠誠 ${p.loyalty}）
          </div>
        </div>
      </div>
      <div class="sub-actions">
        <button data-pris="recruit" class="koei-btn gold" type="button">🤝 好言登用招降</button>
        <button data-pris="release" class="koei-btn" type="button">🕊️ 義釋放歸</button>
        <button data-pris="execute" class="koei-btn primary" type="button">🗡️ 推出轅門斬首${p.items.length > 0 ? '（奪取寶物！）' : ''}</button>
      </div>
    `;
    dom.prisonerBody.querySelectorAll('[data-pris]').forEach((btn) => {
      btn.addEventListener('click', () => {
        audio.confirm();
        handlePrisonerDecision(state, p.name, btn.dataset.pris);
        refreshAllUI();
      });
    });
  }

  window.addEventListener('resize', () => {
    drawWorldMap();
    if (state && state.activeBattle) drawBattleGrid(state.activeBattle);
  });

  // Boot into Scenario 1 preview + background initialized map
  state = initScenarioGame(1, '曹操');
  renderScenarioModal();
  refreshAllUI();
}
