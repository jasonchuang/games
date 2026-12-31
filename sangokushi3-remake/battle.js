// 《三國志III》方格戰術戰場：水指/陸指地形加成、城門攻防、風向與火計蔓延、齊攻包圍、埋伏倒戈、一騎討單挑與戰後俘虜處置
import { getOfficerEffectiveStats, pushLog, refreshGovernors, checkVictory, advanceCalendar } from './strategy.js';

export const GRID_W = 10;
export const GRID_H = 8;

const WINDS = [
  { name: '北風 ↓', dx: 0, dy: 1 },
  { name: '東北風 ↙', dx: -1, dy: 1 },
  { name: '東風 ←', dx: -1, dy: 0 },
  { name: '東南風 ↖', dx: -1, dy: -1 },
  { name: '南風 ↑', dx: 0, dy: -1 },
  { name: '西南風 ↗', dx: 1, dy: -1 },
  { name: '西風 →', dx: 1, dy: 0 },
  { name: '西北風 ↘', dx: 1, dy: 1 }
];

export const TERRAIN_INFO = {
  plain:    { name: '平原', cost: 1, def: 1.00, color: '#4d6b3c', fireProb: 0.45 },
  forest:   { name: '森林', cost: 2, def: 1.25, color: '#2d4c24', fireProb: 0.90 },
  mountain: { name: '山地', cost: 3, def: 1.40, color: '#6b5b45', fireProb: 0.15 },
  water:    { name: '大江', cost: 2, def: 1.10, color: '#255c85', fireProb: 0.35 },
  wall:     { name: '城牆', cost: 99, def: 1.60, color: '#5c5f66', fireProb: 0.0 },
  gate:     { name: '城門', cost: 1, def: 1.35, color: '#8c5830', fireProb: 0.55 },
  hq:       { name: '政廳', cost: 1, def: 1.50, color: '#9a3412', fireProb: 0.50 },
  granary:  { name: '糧倉', cost: 1, def: 1.15, color: '#a16207', fireProb: 0.85 }
};

export function startTacticalBattle(state, fromCityId, toCityId, attackerNames, atkFood, isAIDefense = false) {
  const fromCity = state.cities[fromCityId];
  const toCity = state.cities[toCityId];
  if (!fromCity || !toCity) return null;

  fromCity.food = Math.max(0, fromCity.food - atkFood);

  // Build 10x8 Tactical Map (Left: Attackers x=0..1; Middle: River/Forest/Mountain x=2..6; Right: Walled City x=7..9)
  const grid = [];
  for (let y = 0; y < GRID_H; y++) {
    const row = [];
    for (let x = 0; x < GRID_W; x++) {
      let terrain = 'plain';
      // Walled fortress on right (x >= 7, y = 1..6)
      if (x === 7 && y >= 1 && y <= 6) {
        terrain = (y === 3 || y === 4) ? 'gate' : 'wall';
      } else if ((y === 1 || y === 6) && x >= 7 && x <= 9) {
        terrain = 'wall';
      } else if (x === 9 && y === 3) {
        terrain = 'hq';
      } else if (x === 8 && y === 5) {
        terrain = 'granary';
      } else if (x === 0 && y === 4) {
        terrain = 'granary'; // Attacker supply camp
      } else if (toCity.water && (x === 3 || x === 4)) {
        // River battle map (長江/淮水赤壁水戰地形!)
        terrain = 'water';
      } else {
        const hash = (toCityId * 17 + x * 13 + y * 29) % 11;
        if (hash <= 2 && x >= 2 && x <= 6) terrain = 'forest';
        else if (hash === 3 && x >= 2 && x <= 6) terrain = 'mountain';
      }
      row.push({
        x, y,
        terrain,
        fire: 0, // turns remaining on fire
        gateHp: terrain === 'gate' ? 100 : 0
      });
    }
    grid.push(row);
  }

  // Build Attacker & Defender Units
  const atkUnits = attackerNames
    .map((n) => state.officers.find((o) => o.name === n))
    .filter((o) => o && o.troops > 0)
    .slice(0, 5);

  const defOfficers = state.officers
    .filter((o) => o.state === 'service' && o.faction === toCity.faction && o.cityId === toCity.id)
    .sort((a, b) => b.troops - a.troops);

  // Auto-mobilize city reserve soldiers to defenders with 0 troops
  for (const d of defOfficers) {
    if (d.troops < 2500 && toCity.reserveSoldiers > 0) {
      const give = Math.min(toCity.reserveSoldiers, 4000 - d.troops);
      d.troops += give;
      toCity.reserveSoldiers -= give;
    }
  }
  const defUnits = defOfficers.filter((o) => o.troops > 0).slice(0, 5);

  if (defUnits.length === 0) {
    // Undefended city falls immediately!
    captureCityAfterBattle(state, fromCity, toCity, atkUnits, [], atkFood);
    return null;
  }

  const units = [];
  const atkSpawns = [[1, 2], [1, 4], [1, 3], [0, 2], [0, 5]];
  atkUnits.forEach((o, i) => {
    o.acted = true;
    units.push(makeBattleUnit(o, 'attacker', atkSpawns[i][0], atkSpawns[i][1], i === 0));
  });

  const defSpawns = [[9, 3], [8, 3], [8, 4], [8, 2], [9, 4]];
  defUnits.forEach((o, i) => {
    units.push(makeBattleUnit(o, 'defender', defSpawns[i][0], defSpawns[i][1], i === 0));
  });

  const windIdx = (state.month === 11 || toCity.id === 24 || toCity.id === 27) ? 3 : Math.floor(Math.random() * WINDS.length);

  state.activeBattle = {
    day: 1,
    maxDays: 30,
    fromCityId,
    toCityId,
    atkFaction: fromCity.faction,
    defFaction: toCity.faction,
    playerSide: isAIDefense ? 'defender' : 'attacker',
    isAIDefense,
    atkFood,
    defFood: Math.min(30000, Math.max(6000, toCity.food)),
    windIdx,
    wind: WINDS[windIdx],
    grid,
    units,
    selectedUnitId: null,
    reachable: {}, // "x,y" -> true
    mode: 'move',  // 'move' | 'fire' | 'plot'
    capturedPrisoners: [],
    battleLogs: [
      `⚔️ 【${toCity.name}之戰】${fromCity.faction}軍 (${atkUnits[0].name}) 攻打 ${toCity.faction}軍 (${defUnits[0].name})！`,
      toCity.water
        ? `🌊 此戰臨江涉水，大江水域將以武將【水指】決定戰力！今日風向：${WINDS[windIdx].name}`
        : `🚩 攻破城門占領【政廳】或擊潰敵方主將即可獲勝！今日風向：${WINDS[windIdx].name}`
    ],
    finished: null // { winnerSide: 'attacker'|'defender', reason: string }
  };

  // Select first player unit automatically
  const firstPlayerUnit = units.find((u) => u.side === state.activeBattle.playerSide);
  if (firstPlayerUnit) selectBattleUnit(state.activeBattle, firstPlayerUnit.id);

  // If AI is attacker, let AI move first on Day 1? Better: let player inspect and move, or run AI attacker phase when player ends day!
  return state.activeBattle;
}

function makeBattleUnit(off, side, x, y, isCommander) {
  const eff = getOfficerEffectiveStats(off);
  const hasChitu = off.items.some((i) => i.id === 'chitu');
  const hasDunjia = off.items.some((i) => i.id === '遁甲');
  let baseMove = 3;
  if (off.unitType === 'cavalry') baseMove = 5;
  if (hasChitu) baseMove += 2;

  return {
    id: off.name,
    name: off.name,
    officerRef: off,
    side, // 'attacker' | 'defender'
    isCommander,
    x, y,
    troops: off.troops,
    unitType: off.unitType, // 'infantry' | 'archer' | 'cavalry'
    land: eff.land,
    naval: eff.naval,
    war: eff.war,
    int: eff.int,
    chm: eff.chm,
    morale: off.morale,
    training: off.training,
    moveRange: baseMove,
    moved: false,
    acted: false,
    confused: 0,
    moleFor: off.moleFor,
    hasDunjia
  };
}

export function bLog(battle, text) {
  battle.battleLogs.unshift(text);
  if (battle.battleLogs.length > 25) battle.battleLogs.length = 25;
}

export function getUnitAt(battle, x, y) {
  return battle.units.find((u) => u.troops > 0 && u.x === x && u.y === y) || null;
}

export function isPassableForUnit(battle, unit, x, y) {
  if (x < 0 || x >= GRID_W || y < 0 || y >= GRID_H) return false;
  const cell = battle.grid[y][x];
  if (cell.terrain === 'wall') return false;
  if (cell.terrain === 'gate' && cell.gateHp > 0 && unit.side === 'attacker') return false;
  const occ = getUnitAt(battle, x, y);
  if (occ && occ.side !== unit.side) return false;
  return true;
}

export function computeReachable(battle, unit) {
  const reach = {};
  if (!unit || unit.moved || unit.confused > 0) return reach;
  const queue = [{ x: unit.x, y: unit.y, rem: unit.moveRange }];
  const best = { [`${unit.x},${unit.y}`]: unit.moveRange };
  reach[`${unit.x},${unit.y}`] = true;

  while (queue.length > 0) {
    const cur = queue.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (!isPassableForUnit(battle, unit, nx, ny)) continue;
      const cell = battle.grid[ny][nx];
      let stepCost = TERRAIN_INFO[cell.terrain].cost;
      // Naval masters move swiftly on water!
      if (cell.terrain === 'water' && unit.naval >= 80) stepCost = 1;
      if (cell.terrain === 'mountain' && unit.unitType === 'cavalry') stepCost = 4;

      const rem = cur.rem - stepCost;
      if (rem >= 0 && (best[`${nx},${ny}`] === undefined || rem > best[`${nx},${ny}`])) {
        best[`${nx},${ny}`] = rem;
        if (!getUnitAt(battle, nx, ny) || (nx === unit.x && ny === unit.y)) {
          reach[`${nx},${ny}`] = true;
        }
        queue.push({ x: nx, y: ny, rem });
      }
    }
  }
  return reach;
}

export function selectBattleUnit(battle, unitId) {
  const u = battle.units.find((x) => x.id === unitId && x.troops > 0);
  if (!u) return;
  battle.selectedUnitId = u.id;
  battle.mode = 'move';
  battle.reachable = u.side === battle.playerSide ? computeReachable(battle, u) : {};
}

export function moveBattleUnit(battle, unit, tx, ty) {
  if (unit.moved || unit.confused > 0) return false;
  if (!battle.reachable[`${tx},${ty}`]) return false;
  unit.x = tx;
  unit.y = ty;
  unit.moved = true;
  battle.reachable = {};

  const cell = battle.grid[ty][tx];
  if (cell.fire > 0) {
    const burn = Math.min(unit.troops - 1, 350 + Math.floor(Math.random() * 250));
    unit.troops -= burn;
    bLog(battle, `🔥 ${unit.name}踏入火海，遭烈焰灼傷損失 ${burn} 兵！`);
  }

  // Check HQ occupation or Granary raid!
  if (unit.side === 'attacker' && cell.terrain === 'hq') {
    finishBattle(battle, 'attacker', `🚩 ${unit.name}攻占城內【政廳】，守軍全面瓦解！`);
  } else if (unit.side === 'attacker' && tx === 8 && ty === 5 && battle.defFood > 0) {
    battle.defFood = 0;
    for (const d of battle.units) if (d.side === 'defender') d.morale = Math.max(20, d.morale - 30);
    bLog(battle, `🌾 ${unit.name}奇襲奪取守軍【城內糧倉】！守軍斷糧士氣崩潰！`);
  } else if (unit.side === 'defender' && tx === 0 && ty === 4 && battle.atkFood > 0) {
    battle.atkFood = 0;
    finishBattle(battle, 'defender', `🌾 ${unit.name}奇襲焚毀攻方【野戰糧營】，攻方斷糧潰退！`);
  }
  return true;
}

// Combat Power using RTK3 signature Land vs Naval Command split!
function calcUnitCombatFactor(battle, unit) {
  const cell = battle.grid[unit.y][unit.x];
  const cmd = cell.terrain === 'water' ? unit.naval : unit.land;
  let factor = (cmd * 0.62 + unit.war * 0.38) / 100;
  if (unit.unitType === 'cavalry' && cell.terrain === 'plain') factor *= 1.24;
  if (cell.terrain === 'water' && unit.naval < 55) factor *= 0.72; // 北軍不習水戰！
  factor *= (0.7 + (unit.training / 100) * 0.35) * (0.7 + (unit.morale / 100) * 0.35);
  return factor;
}

export function battleAttackUnit(battle, attacker, defender, isJointAttack = false) {
  if (attacker.acted || attacker.confused > 0) return;
  const dist = Math.abs(attacker.x - defender.x) + Math.abs(attacker.y - defender.y);
  const isRanged = dist > 1;
  if (isRanged && (attacker.unitType !== 'archer' || dist > 2)) return;

  attacker.acted = true;
  attacker.moved = true;

  const defCell = battle.grid[defender.y][defender.x];
  const terrainDef = TERRAIN_INFO[defCell.terrain].def * (defender.confused > 0 ? 0.68 : 1.0);

  let atkPow = calcUnitCombatFactor(battle, attacker) * Math.sqrt(attacker.troops) * (isRanged ? 11.5 : 15.5);

  // 《三國志III》齊攻 (Joint Surround Attack)!
  let helpers = [];
  if (isJointAttack && dist === 1) {
    helpers = battle.units.filter((u) =>
      u.id !== attacker.id &&
      u.side === attacker.side &&
      u.troops > 0 &&
      u.confused === 0 &&
      !u.acted &&
      Math.abs(u.x - defender.x) + Math.abs(u.y - defender.y) === 1
    );
    for (const h of helpers) {
      h.acted = true;
      h.moved = true;
      atkPow += calcUnitCombatFactor(battle, h) * Math.sqrt(h.troops) * 12.5;
    }
  }

  const dmgToDef = Math.max(180, Math.round((atkPow / terrainDef) * (0.9 + Math.random() * 0.25)));
  let dmgToAtk = 0;
  if (!isRanged && !isJointAttack && defender.confused === 0 && defender.troops > dmgToDef) {
    const defPow = calcUnitCombatFactor(battle, defender) * Math.sqrt(defender.troops - dmgToDef * 0.5) * 9.5;
    const atkCell = battle.grid[attacker.y][attacker.x];
    dmgToAtk = Math.max(80, Math.round(defPow / TERRAIN_INFO[atkCell.terrain].def));
  }

  defender.troops = Math.max(0, defender.troops - dmgToDef);
  attacker.troops = Math.max(0, attacker.troops - dmgToAtk);

  if (helpers.length > 0) {
    bLog(battle, `⚔️ 【一齊攻擊】${attacker.name}聯手${helpers.map((h) => h.name).join('、')}圍攻${defender.name}，重創敵軍 ${dmgToDef} 人！`);
  } else if (isRanged) {
    bLog(battle, `🏹 ${attacker.name}率弩兵萬箭齊發，射殺${defender.name}軍 ${dmgToDef} 人！`);
  } else {
    bLog(battle, `⚔️ ${attacker.name}猛攻${defender.name}（敵損 ${dmgToDef} / 我損 ${dmgToAtk}）！`);
  }

  checkUnitEliminated(battle, defender, attacker);
  if (attacker.troops <= 0) checkUnitEliminated(battle, attacker, defender);
}

export function battleAttackGate(battle, attacker, gx, gy) {
  const cell = battle.grid[gy][gx];
  if (!cell || cell.terrain !== 'gate' || cell.gateHp <= 0 || attacker.acted) return;
  attacker.acted = true;
  attacker.moved = true;
  const dmg = Math.max(18, Math.round((attacker.war * 0.3 + Math.sqrt(attacker.troops) * 0.35)));
  cell.gateHp = Math.max(0, cell.gateHp - dmg);
  if (cell.gateHp === 0) {
    bLog(battle, `💥 轟隆巨響！${attacker.name}攻破【城門】，大軍可長驅直入！`);
  } else {
    bLog(battle, `🔨 ${attacker.name}猛烈撞擊城門（城門耐久剩餘 ${cell.gateHp}/100）！`);
  }
}

// 《三國志III》經典火計！
export function battleFirePlot(battle, caster, tx, ty) {
  if (caster.acted || caster.confused > 0) return false;
  const dist = Math.abs(caster.x - tx) + Math.abs(caster.y - ty);
  if (dist > (caster.unitType === 'archer' ? 2 : 1)) return false;

  caster.acted = true;
  caster.moved = true;
  const cell = battle.grid[ty][tx];
  const target = getUnitAt(battle, tx, ty);
  const resistInt = target ? target.int : 45;
  const baseProb = TERRAIN_INFO[cell.terrain].fireProb;
  const prob = caster.hasDunjia
    ? 0.98
    : Math.max(0.18, Math.min(0.95, baseProb * (0.65 + (caster.int - resistInt) * 0.012)));

  if (Math.random() < prob && baseProb > 0) {
    cell.fire = 3;
    if (cell.terrain === 'gate' && cell.gateHp > 0) {
      cell.gateHp = Math.max(0, cell.gateHp - 35);
    }
    if (target) {
      const burn = Math.min(target.troops, 550 + caster.int * 6);
      target.troops -= burn;
      target.morale = Math.max(15, target.morale - 15);
      bLog(battle, `🔥 火計大成！${caster.name}縱火焚燒${target.name}，烈焰吞噬敵軍 ${burn} 人！`);
      checkUnitEliminated(battle, target, caster);
    } else {
      bLog(battle, `🔥 ${caster.name}於(${tx},${ty})縱火成功，火勢將隨【${battle.wind.name}】延燒！`);
    }
    return true;
  } else {
    bLog(battle, `💨 ${caster.name}施展火計失敗，火種被撲滅！`);
    return false;
  }
}

// 混亂計略 & 《三國志III》埋伏臥底臨陣倒戈！
export function battleConfuseOrMole(battle, caster, target) {
  if (caster.acted || caster.confused > 0) return false;

  // 若目標是我方事先「埋伏」的臥底細作，一聲令下直接倒戈！
  const myFaction = caster.side === 'attacker' ? battle.atkFaction : battle.defFaction;
  if (target.moleFor === myFaction && target.side !== caster.side) {
    caster.acted = true;
    target.side = caster.side;
    target.moleFor = null;
    target.officerRef.faction = myFaction;
    target.officerRef.moleFor = null;
    // Open city gates from inside!
    for (const row of battle.grid) {
      for (const c of row) if (c.terrain === 'gate') c.gateHp = 0;
    }
    bLog(battle, `🕵️ 【內應倒戈】臥底大將「${target.name}」於敵陣中反戈一擊並大開城門！！`);
    return true;
  }

  const dist = Math.abs(caster.x - target.x) + Math.abs(caster.y - target.y);
  if (dist > 2) return false;
  caster.acted = true;
  caster.moved = true;

  const prob = Math.max(0.15, Math.min(0.90, 0.50 + (caster.int - target.int) * 0.015));
  if (Math.random() < prob) {
    target.confused = 2;
    bLog(battle, `💫 妙計！${caster.name}施展疑兵之計，令${target.name}軍陷入【混亂】無法動彈！`);
    return true;
  } else {
    bLog(battle, `${caster.name}對${target.name}施展混亂計被識破！`);
    return false;
  }
}

// 《三國志III》一騎討（武將單挑）！
export function initiateDuel(state, challenger, defender) {
  const battle = state.activeBattle;
  if (!battle || challenger.acted) return false;
  challenger.acted = true;
  challenger.moved = true;

  // Civil scholars with low war decline duels unless cornered or reckless
  const acceptProb = defender.war >= 78 ? 0.92 : (defender.war >= 60 ? 0.55 : 0.20);
  if (Math.random() > acceptProb) {
    defender.morale = Math.max(20, defender.morale - 12);
    bLog(battle, `🐎 ${challenger.name}陣前搦戰，${defender.name}怯戰不出，敵軍士氣下降 -12！`);
    return false;
  }

  state.activeDuel = {
    round: 1,
    maxRounds: 8,
    left: {
      unit: challenger,
      name: challenger.name,
      war: challenger.war,
      hp: 100
    },
    right: {
      unit: defender,
      name: defender.name,
      war: defender.war,
      hp: 100
    },
    logs: [`🥁 戰鼓雷鳴！「${challenger.name}」(武${challenger.war}) 單挑 「${defender.name}」(武${defender.war})！`],
    finished: false,
    winner: null
  };
  return true;
}

export function stepDuelRound(state, tactic = 'attack') {
  const duel = state.activeDuel;
  const battle = state.activeBattle;
  if (!duel || duel.finished) return;

  const L = duel.left, R = duel.right;
  const multL = tactic === 'fierce' ? 1.35 : (tactic === 'defend' ? 0.72 : 1.0);
  const defL = tactic === 'fierce' ? 0.75 : (tactic === 'defend' ? 1.35 : 1.0);

  const dmgToR = Math.max(6, Math.round(((L.war * 0.28 + Math.random() * 14) * multL) / (R.war / 85)));
  const dmgToL = Math.max(5, Math.round(((R.war * 0.28 + Math.random() * 14)) / ((L.war / 85) * defL)));

  const specialR = L.war - R.war >= 12 && Math.random() < 0.35;
  const actualDmgR = specialR ? Math.round(dmgToR * 1.65) : dmgToR;

  R.hp = Math.max(0, R.hp - actualDmgR);
  if (R.hp > 0) L.hp = Math.max(0, L.hp - dmgToL);

  if (specialR) {
    duel.logs.unshift(`⚡ 第${duel.round}合：${L.name}大喝一聲施展無雙必殺斬，重創${R.name} (-${actualDmgR})！`);
  } else {
    duel.logs.unshift(`⚔️ 第${duel.round}合：雙騎交鋒！${R.name}受創 -${actualDmgR}，${L.name}受創 -${R.hp > 0 ? dmgToL : 0}。`);
  }

  if (R.hp <= 0 || L.hp <= 0 || duel.round >= duel.maxRounds) {
    duel.finished = true;
    if (R.hp <= 0) {
      duel.winner = L;
      R.unit.troops = 0;
      duel.logs.unshift(`🏆 ${L.name}於馬下生擒敵將「${R.name}」！敵部曲瞬間潰散！`);
      bLog(battle, `🏆 【一騎討大捷】${L.name}單挑擊敗並生擒「${R.name}」！`);
      if (L.unit.side === battle.playerSide && R.unit.officerRef.role !== '君主') {
        battle.capturedPrisoners.push(R.unit.officerRef);
      }
      checkUnitEliminated(battle, R.unit, L.unit, true);
    } else if (L.hp <= 0) {
      duel.winner = R;
      L.unit.troops = 0;
      duel.logs.unshift(`💀 惜哉！${L.name}不敵${R.name}落馬敗退！`);
      bLog(battle, `💀 ${L.name}單挑敗於${R.name}，部隊潰散！`);
      checkUnitEliminated(battle, L.unit, R.unit, true);
    } else {
      duel.logs.unshift(`🔔 兩人酣戰 ${duel.maxRounds} 合不分勝負，各自鳴金回陣！`);
      bLog(battle, `🐎 ${L.name}與${R.name}大戰百合不分軒輊！`);
    }
  } else {
    duel.round += 1;
  }
}

function checkUnitEliminated(battle, victim, killer, fromDuel = false) {
  if (victim.troops > 0) return;
  victim.troops = 0;
  if (!fromDuel) {
    bLog(battle, `💥 ${victim.name}部隊全軍覆沒！`);
    // Chance to capture defeated officer
    if (killer && killer.side === battle.playerSide && victim.officerRef.role !== '君主' && Math.random() < 0.48) {
      if (!battle.capturedPrisoners.includes(victim.officerRef)) {
        battle.capturedPrisoners.push(victim.officerRef);
        bLog(battle, `⛓️ 我軍於亂軍之中生擒敵將「${victim.name}」！`);
      }
    }
  }

  // If Commander falls or all units on one side fall, battle ends!
  const remSameSide = battle.units.filter((u) => u.side === victim.side && u.troops > 0);
  if (victim.isCommander || remSameSide.length === 0) {
    const winner = victim.side === 'attacker' ? 'defender' : 'attacker';
    const msg = victim.isCommander
      ? `🏆 敵方主將「${victim.name}」潰敗，${winner === 'attacker' ? battle.atkFaction : battle.defFaction}軍大獲全勝！`
      : `🏆 敵軍全數潰滅，${winner === 'attacker' ? battle.atkFaction : battle.defFaction}軍贏得大捷！`;
    finishBattle(battle, winner, msg);
  }
}

export function finishBattle(battle, winnerSide, reason) {
  if (battle.finished) return;
  battle.finished = { winnerSide, reason };
  bLog(battle, reason);
}

// End Player's Tactical Day -> Enemy AI moves -> Wind & Fire Spread -> Food Consumption
export function endBattleDay(battle) {
  if (!battle || battle.finished) return;

  // 1. Run AI Side Turn
  const aiSide = battle.playerSide === 'attacker' ? 'defender' : 'attacker';
  const aiUnits = battle.units.filter((u) => u.side === aiSide && u.troops > 0);

  for (const u of aiUnits) {
    if (battle.finished) break;
    if (u.confused > 0) continue;

    const enemies = battle.units.filter((e) => e.side !== aiSide && e.troops > 0);
    if (enemies.length === 0) break;

    // Sort closest enemy
    enemies.sort((a, b) => (Math.abs(a.x - u.x) + Math.abs(a.y - u.y)) - (Math.abs(b.x - u.x) + Math.abs(b.y - u.y)));
    const target = enemies[0];

    // Move toward target (defenders hold HQ/Gates unless enemy is close!)
    if (!(aiSide === 'defender' && u.isCommander && battle.grid[u.y][u.x].terrain === 'hq')) {
      const reach = computeReachable(battle, u);
      let bestPos = [u.x, u.y];
      let bestScore = Math.abs(target.x - u.x) + Math.abs(target.y - u.y);
      for (const key of Object.keys(reach)) {
        const [rx, ry] = key.split(',').map(Number);
        if (aiSide === 'defender' && rx < 6 && Math.abs(target.x - u.x) > 4) continue; // stay inside city walls until attackers approach
        const d = Math.abs(target.x - rx) + Math.abs(target.y - ry);
        if (d < bestScore && d >= 1) {
          bestScore = d;
          bestPos = [rx, ry];
        }
      }
      u.x = bestPos[0];
      u.y = bestPos[1];
      u.moved = true;
    }

    // Attack adjacent gate if AI is attacker and blocked by gate
    if (aiSide === 'attacker') {
      for (const [dx, dy] of [[1, 0], [0, 1], [0, -1]]) {
        const gx = u.x + dx, gy = u.y + dy;
        if (gx < GRID_W && gy >= 0 && gy < GRID_H && battle.grid[gy][gx].terrain === 'gate' && battle.grid[gy][gx].gateHp > 0) {
          battleAttackGate(battle, u, gx, gy);
          break;
        }
      }
    }

    if (!u.acted) {
      const dist = Math.abs(target.x - u.x) + Math.abs(target.y - u.y);
      if (dist === 1 || (u.unitType === 'archer' && dist <= 2)) {
        if (u.int >= 90 && dist === 1 && Math.random() < 0.35) {
          battleFirePlot(battle, u, target.x, target.y);
        } else {
          battleAttackUnit(battle, u, target, false);
        }
      }
    }

    if (aiSide === 'attacker' && battle.grid[u.y][u.x].terrain === 'hq') {
      finishBattle(battle, 'attacker', `💀 敵將${u.name}攻占我方【政廳】，城池失守！`);
      return;
    }
  }

  if (battle.finished) return;

  // 2. Wind Change & Fire Spread (順風火勢蔓延！)
  if (Math.random() < 0.35) {
    battle.windIdx = (battle.windIdx + (Math.random() < 0.5 ? 1 : 7)) % WINDS.length;
    battle.wind = WINDS[battle.windIdx];
  }

  const newFires = [];
  for (let y = 0; y < GRID_H; y++) {
    for (let x = 0; x < GRID_W; x++) {
      const cell = battle.grid[y][x];
      if (cell.fire > 0) {
        const u = getUnitAt(battle, x, y);
        if (u) {
          const burn = Math.min(u.troops, 380);
          u.troops -= burn;
          bLog(battle, `🔥 ${u.name}受火海波及，折損 ${burn} 兵！`);
          checkUnitEliminated(battle, u, null);
        }
        // Spread downwind!
        const nx = x + battle.wind.dx, ny = y + battle.wind.dy;
        if (nx >= 0 && nx < GRID_W && ny >= 0 && ny < GRID_H) {
          const nextCell = battle.grid[ny][nx];
          if (nextCell.fire === 0 && Math.random() < TERRAIN_INFO[nextCell.terrain].fireProb * 0.55) {
            newFires.push([nx, ny]);
          }
        }
        cell.fire -= 1;
      }
    }
  }
  for (const [fx, fy] of newFires) {
    battle.grid[fy][fx].fire = 2;
  }

  // 3. Advance Day, Recover Confusion & Consume Daily Rations
  battle.day += 1;
  const atkTroops = battle.units.filter((u) => u.side === 'attacker').reduce((s, u) => s + u.troops, 0);
  const defTroops = battle.units.filter((u) => u.side === 'defender').reduce((s, u) => s + u.troops, 0);
  battle.atkFood = Math.max(0, battle.atkFood - Math.ceil(atkTroops * 0.04));
  battle.defFood = Math.max(0, battle.defFood - Math.ceil(defTroops * 0.03));

  if (battle.atkFood <= 0) {
    finishBattle(battle, 'defender', '🌾 攻城軍糧耗盡，攻方被迫全軍撤退！');
    return;
  }
  if (battle.day > battle.maxDays) {
    finishBattle(battle, 'defender', '⏳ 攻城逾三十日久攻不下，守軍成功堅守城池！');
    return;
  }

  for (const u of battle.units) {
    u.moved = false;
    u.acted = false;
    if (u.confused > 0) u.confused -= 1;
  }

  const firstP = battle.units.find((u) => u.side === battle.playerSide && u.troops > 0);
  if (firstP) selectBattleUnit(battle, firstP.id);
}

// Apply battle outcome back to strategic world map
export function applyBattleOutcomeToWorld(state) {
  const battle = state.activeBattle;
  if (!battle || !battle.finished) return;

  const fromCity = state.cities[battle.fromCityId];
  const toCity = state.cities[battle.toCityId];

  // Sync surviving troop counts back to officers
  for (const u of battle.units) {
    u.officerRef.troops = Math.max(0, u.troops);
  }

  const atkOfficers = battle.units.filter((u) => u.side === 'attacker').map((u) => u.officerRef);
  const defOfficers = battle.units.filter((u) => u.side === 'defender').map((u) => u.officerRef);

  if (battle.finished.winnerSide === 'attacker') {
    captureCityAfterBattle(state, fromCity, toCity, atkOfficers, defOfficers, battle.atkFood, battle.capturedPrisoners);
  } else {
    // Attackers retreat to fromCity
    fromCity.food += battle.atkFood;
    pushLog(state, `🛡️ 【${toCity.name}防衛成功】${toCity.faction}擊退了${fromCity.faction}的進攻！`);
  }

  const wasAIDefense = battle.isAIDefense;
  if (battle.capturedPrisoners.length === 0 || battle.finished.winnerSide !== battle.playerSide) {
    state.activeBattle = null;
    if (wasAIDefense) advanceCalendar(state);
  }
  checkVictory(state);
}

function captureCityAfterBattle(state, fromCity, toCity, atkOfficers, defOfficers, remFood, prisoners = []) {
  const oldFaction = toCity.faction;
  const newFaction = fromCity.faction;
  const retreatCity = oldFaction
    ? state.cities.find((c) => c.faction === oldFaction && c.id !== toCity.id)
    : null;

  for (const d of defOfficers) {
    if (prisoners.includes(d)) continue;
    if (retreatCity) {
      d.cityId = retreatCity.id;
    } else if (d.role === '君主') {
      // Ruler's last city fell!
      d.state = 'free';
      d.faction = null;
      d.troops = 0;
    } else {
      d.state = 'free';
      d.faction = null;
      d.cityId = toCity.id;
      d.troops = 0;
    }
  }

  toCity.faction = newFaction;
  toCity.food += remFood;
  toCity.trust = Math.max(35, toCity.trust - 12);
  for (const a of atkOfficers) {
    a.cityId = toCity.id;
  }

  if (oldFaction && !retreatCity && state.factions[oldFaction]) {
    delete state.factions[oldFaction];
    pushLog(state, `👑 【勢力滅亡】${newFaction}攻克「${toCity.name}」，「${oldFaction}」勢力徹底滅亡！`);
  } else {
    pushLog(state, `🚩 捷報！${newFaction}軍攻占戰略重鎮「${toCity.name}」！`);
  }

  refreshGovernors(state.cities, state.officers);
}

// Prisoner handling after winning battle: 'recruit' | 'release' | 'execute'
export function handlePrisonerDecision(state, officerName, decision) {
  const battle = state.activeBattle;
  if (!battle) return;
  const idx = battle.capturedPrisoners.findIndex((o) => o.name === officerName);
  if (idx === -1) return;
  const pris = battle.capturedPrisoners.splice(idx, 1)[0];
  const winCityId = battle.finished.winnerSide === 'attacker' ? battle.toCityId : battle.fromCityId;

  if (decision === 'recruit') {
    const ruler = state.officers.find((o) => o.name === state.playerFaction);
    const accept = pris.loyalty < 93 || Math.random() < 0.45;
    if (accept) {
      pris.faction = state.playerFaction;
      pris.state = 'service';
      pris.cityId = winCityId;
      pris.loyalty = 76;
      pris.role = pris.war >= pris.pol ? '武官' : '文官';
      pris.troops = 2000;
      pushLog(state, `🤝 俘虜大將「${pris.name}」感念主公大義，歸順我軍！`);
    } else {
      // Loyal unto rejection -> released free or back to old faction
      const oldCity = state.cities.find((c) => c.faction === pris.faction);
      if (oldCity) pris.cityId = oldCity.id;
      else { pris.state = 'free'; pris.faction = null; pris.cityId = winCityId; }
      pushLog(state, `「${pris.name}」寧死不降，主公感其忠義釋放之。`);
    }
  } else if (decision === 'release') {
    const oldCity = state.cities.find((c) => c.faction === pris.faction);
    if (oldCity) pris.cityId = oldCity.id;
    else { pris.state = 'free'; pris.faction = null; pris.cityId = winCityId; }
    pushLog(state, `主公寬宏大量，釋放敵將「${pris.name}」，天下傳頌仁德！`);
  } else if (decision === 'execute') {
    // Confiscate treasures (e.g. 赤兔馬 / 青龍偃月刀)!
    const ruler = state.officers.find((o) => o.name === state.playerFaction);
    for (const it of pris.items) {
      if (ruler) ruler.items.push(it);
      pushLog(state, `🗡️ 斬首「${pris.name}」，奪獲稀世寶物【${it.name}】！`);
    }
    pris.items = [];
    pris.state = 'dead';
    pris.faction = null;
    pris.troops = 0;
    pushLog(state, `⚔️ 推出轅門斬首敵將「${pris.name}」，三軍震怖！`);
  }

  refreshGovernors(state.cities, state.officers);
  if (battle.capturedPrisoners.length === 0) {
    const wasAIDefense = battle.isAIDefense;
    state.activeBattle = null;
    if (wasAIDefense) advanceCalendar(state);
  }
}
