// 《三國志III》戰略層邏輯：劇本初始化、軍師建言、六大政令(內政/軍事/人事/外交/計略/商人)、季節收支與 AI 君主行動
import { CITIES_TEMPLATE, OFFICERS_RAW, ITEMS, SCENARIOS } from './data.js';

export function affinityDiff(a, b) {
  const d = Math.abs(a - b);
  return Math.min(d, 150 - d); // 三國志經典 0..149 環狀相性
}

export function getOfficerEffectiveStats(off) {
  let land = off.land, naval = off.naval, war = off.war, int = off.int, pol = off.pol, chm = off.chm;
  for (const it of off.items) {
    if (it.type === 'war') war = Math.min(100, war + it.bonus);
    if (it.type === 'int') {
      int = Math.min(100, int + it.bonus);
      if (it.id === 'sunzi') { land = Math.min(100, land + 5); naval = Math.min(100, naval + 5); }
    }
    if (it.type === 'charm') chm = 100;
  }
  return { land, naval, war, int, pol, chm };
}

export function getMaxTroopsForRole(role) {
  if (role === '君主' || role === '將軍') return 20000;
  if (role === '武官') return 12000;
  if (role === '軍師') return 10000;
  return 6000; // 文官
}

export function initScenarioGame(scenarioId, playerRulerName) {
  const scen = SCENARIOS.find((s) => s.id === scenarioId) || SCENARIOS[0];

  // Clone cities
  const cities = CITIES_TEMPLATE.map((c) => ({
    ...c,
    faction: null,
    governor: null,
    delegated: false, // 太守委任
    pop: 110000 + ((c.id * 17300) % 140000),
    gold: 1200,
    food: 28000,
    land: 52 + ((c.id * 7) % 26),     // 開發 0-100
    farm: 54 + ((c.id * 11) % 26),    // 耕作 0-100
    flood: 50 + ((c.id * 13) % 30),   // 治水 0-100
    comm: 50 + ((c.id * 9) % 30),     // 商業 0-100
    trust: 68,                        // 民忠 0-100
    tax: 30,                          // 稅率 10-60%
    reserveSoldiers: 3000,            // 城內預備兵
    training: 62,
    morale: 65,
    crossbows: 20,                    // 強弩庫存 (每10點可編1支弩兵隊)
    horses: 20,                       // 軍馬庫存 (每10點可編1支騎兵隊)
    ricePrice: 7                      // 當月米價 (1金可買賣 5~11 糧*10)
  }));

  // Build all officers active or soon-to-appear
  const officersMap = new Map();
  for (const row of OFFICERS_RAW) {
    const [name, land, naval, war, int, pol, chm, debut, death, affinity] = row;
    if (death < scen.year) continue;
    officersMap.set(name, {
      name,
      land, naval, war, int, pol, chm,
      debut, death, affinity,
      faction: null,
      cityId: (Math.abs(name.charCodeAt(0) * 7 + debut) % cities.length),
      state: debut <= scen.year ? 'unfound' : 'unborn', // 'service' | 'free' | 'unfound' | 'unborn'
      role: war >= int ? '武官' : '文官', // 君主 / 軍師 / 將軍 / 武官 / 文官
      loyalty: 85,
      troops: 0,
      unitType: 'infantry', // 'infantry' (步兵) | 'archer' (弩兵) | 'cavalry' (騎兵)
      training: 68,
      morale: 70,
      acted: false,
      moleFor: null, // 《三國志3》經典計略「埋伏」臥底原屬君主
      items: []
    });
  }

  // Distribute treasures
  const freeItems = [];
  for (const it of ITEMS) {
    const copy = { ...it };
    if (copy.holder && officersMap.has(copy.holder)) {
      officersMap.get(copy.holder).items.push(copy);
    } else {
      freeItems.push(copy);
    }
  }

  // Build factions
  const factions = {};
  for (const fDef of scen.factions) {
    factions[fDef.ruler] = {
      ruler: fDef.ruler,
      color: fDef.color,
      isPlayer: fDef.ruler === playerRulerName,
      allies: {},      // { [otherRuler]: monthsRemaining }
      hostility: {},   // { [otherRuler]: 0..100 }
      advisor: null
    };

    // Setup faction cities
    fDef.cities.forEach((cid, idx) => {
      const city = cities[cid];
      city.faction = fDef.ruler;
      city.gold = idx === 0 ? 2600 : 1500;
      city.food = idx === 0 ? 55000 : 35000;
      city.reserveSoldiers = idx === 0 ? 6000 : 3500;
      city.crossbows = 30;
      city.horses = 30;
      city.trust = 74;
    });

    // Assign active officers across faction cities
    const rulerOff = officersMap.get(fDef.ruler);
    const rulerAff = rulerOff ? rulerOff.affinity : 75;

    fDef.officers.forEach((oName, idx) => {
      const off = officersMap.get(oName);
      if (!off) return;
      off.faction = fDef.ruler;
      off.state = 'service';
      off.cityId = fDef.cities[idx % fDef.cities.length];
      const diff = affinityDiff(off.affinity, rulerAff);
      off.loyalty = oName === fDef.ruler ? 100 : Math.max(62, Math.min(99, 96 - Math.floor(diff * 0.45)));

      if (oName === fDef.ruler) {
        off.role = '君主';
        off.cityId = fDef.cities[0];
        off.troops = 10000;
        off.unitType = off.land >= 82 ? 'cavalry' : 'infantry';
      } else if (off.int >= 90 || (off.int >= 82 && off.pol >= 82)) {
        if (!factions[fDef.ruler].advisor || off.int > officersMap.get(factions[fDef.ruler].advisor).int) {
          factions[fDef.ruler].advisor = oName;
        }
        off.role = '文官';
        off.troops = 4000;
      } else if (off.war >= 85 || off.land >= 85) {
        off.role = '將軍';
        off.troops = 8000;
        off.unitType = off.naval >= 85 ? 'archer' : (off.war >= 90 ? 'cavalry' : 'infantry');
      } else {
        off.role = off.war >= off.pol ? '武官' : '文官';
        off.troops = off.role === '武官' ? 5000 : 3000;
      }
    });

    if (factions[fDef.ruler].advisor) {
      officersMap.get(factions[fDef.ruler].advisor).role = '軍師';
    }

    // Known free/unfound officers in territory
    (fDef.free || []).forEach((oName, idx) => {
      const off = officersMap.get(oName);
      if (off && off.state !== 'service') {
        off.cityId = fDef.cities[idx % fDef.cities.length];
        off.state = off.debut <= scen.year ? 'unfound' : 'unborn';
      }
    });
  }

  refreshGovernors(cities, Array.from(officersMap.values()));

  const playerCap = cities.find((c) => c.faction === playerRulerName) || cities[0];

  return {
    scenarioId: scen.id,
    scenarioTitle: scen.title,
    year: scen.year,
    month: scen.month,
    playerFaction: playerRulerName,
    selectedCityId: playerCap.id,
    cities,
    officers: Array.from(officersMap.values()),
    factions,
    freeItems,
    logs: [
      `【${scen.year}年${scen.month}月】${scen.title}`,
      `${playerRulerName}於「${playerCap.name}」舉旗立業，天下大勢風起雲湧！`
    ],
    advisorMsg: getWelcomeAdvisorQuote(factions[playerRulerName], officersMap, playerCap),
    activeBattle: null,
    activeDuel: null,
    gameOver: null // { won: boolean, text: string }
  };
}

function getWelcomeAdvisorQuote(fac, officersMap, city) {
  if (fac && fac.advisor && officersMap.has(fac.advisor)) {
    const adv = officersMap.get(fac.advisor);
    return {
      speaker: `${adv.name} (軍師 · 智${adv.int})`,
      name: adv.name,
      text: `主公，我軍現駐「${city.name}」。當務之急宜先【搜索】在野賢才、【開發/耕作】充實府庫，並向【商人】購置軍馬強弩以備出征！`
    };
  }
  return {
    speaker: `${fac ? fac.ruler : '近侍'} (帳下議事)`,
    name: fac ? fac.ruler : '曹操',
    text: `帳下尚無智力 85 以上之軍師。請主公多派高魅力將領【搜索】並【登用】賢士，再於【任命】中冊封軍師！`
  };
}

export function refreshGovernors(cities, officers) {
  for (const c of cities) {
    if (!c.faction) {
      c.governor = null;
      c.delegated = false;
      continue;
    }
    const inCity = officers.filter((o) => o.state === 'service' && o.faction === c.faction && o.cityId === c.id);
    if (inCity.length === 0) {
      c.governor = '縣令留守';
      c.delegated = false;
      continue;
    }
    const rulerHere = inCity.find((o) => o.role === '君主');
    if (rulerHere) {
      c.governor = rulerHere.name;
      c.delegated = false; // 君主直轄城不可委任
    } else if (!c.governor || !inCity.some((o) => o.name === c.governor)) {
      inCity.sort((a, b) => (b.land + b.pol) - (a.land + a.pol));
      c.governor = inCity[0].name;
    }
  }
}

export function getSeasonName(month) {
  if (month <= 3) return '春';
  if (month <= 6) return '夏';
  if (month <= 9) return '秋';
  return '冬';
}

// 《三國志III》經典軍師預測系統：智力100諸葛亮百發百中，智力80幾偶爾看走眼！
export function askAdvisor(state, factionName, realProb, contextText) {
  const fac = state.factions[factionName];
  const adv = fac && fac.advisor
    ? state.officers.find((o) => o.name === fac.advisor && o.state === 'service' && o.faction === factionName)
    : null;

  if (!adv) {
    return {
      speaker: '帳下幕僚',
      name: factionName,
      text: `我軍尚未任命軍師，無法推算「${contextText}」之成敗，請主公聖斷。`
    };
  }

  const eff = getOfficerEffectiveStats(adv);
  // Accuracy: Int 100 -> 99%, Int 90 -> 88%, Int 80 -> 74%
  const accuracy = Math.min(0.99, 0.35 + (eff.int / 100) * 0.64);
  const truthful = Math.random() < accuracy;
  const actualWillSucceed = realProb >= 0.52;
  const predictedSuccess = truthful ? actualWillSucceed : !actualWillSucceed;

  const positiveQuotes = [
    `依亮觀天象人事，「${contextText}」必能馬到成功，主公勿疑！`,
    `主公明鑑！「${contextText}」勝算極高，宜速斷速決！`
  ];
  const negativeQuotes = [
    `「${contextText}」恐徒勞無功，依在下愚見，眼下時機未熟。`,
    `此事頗有蹊蹺，「${contextText}」多半不成，還請主公三思。`
  ];

  const quote = predictedSuccess
    ? positiveQuotes[eff.int >= 96 ? 0 : 1]
    : negativeQuotes[eff.int >= 96 ? 0 : 1];

  return {
    speaker: `${adv.name} (軍師 · 智${eff.int})`,
    name: adv.name,
    text: quote
  };
}

export function pushLog(state, msg) {
  state.logs.unshift(msg);
  if (state.logs.length > 45) state.logs.length = 45;
}

// --- 玩家政令執行 ---
export function cmdDomestic(state, cityId, officerName, kind) {
  const city = state.cities[cityId];
  const off = state.officers.find((o) => o.name === officerName);
  if (!city || !off || off.acted) return false;
  const eff = getOfficerEffectiveStats(off);
  const civilBonus = off.role === '文官' || off.role === '軍師' ? 1.22 : 1.0;

  if (kind === 'charity') {
    if (city.food < 3000) {
      state.advisorMsg = { speaker: off.name, name: off.name, text: '城內軍糧不足 3,000，無法開倉施捨百姓！' };
      return false;
    }
    city.food -= 3000;
    const gain = Math.max(5, Math.round((eff.chm / 11) * civilBonus));
    city.trust = Math.min(100, city.trust + gain);
    off.acted = true;
    const msg = `${off.name}於${city.name}開倉賑濟百姓，民忠上升 +${gain} (現 ${city.trust})！`;
    pushLog(state, msg);
    state.advisorMsg = { speaker: off.name, name: off.name, text: msg };
    return true;
  }

  if (city.gold < 100) {
    state.advisorMsg = { speaker: off.name, name: off.name, text: '府庫黃金不足 100 兩，無法推行內政建設！' };
    return false;
  }
  city.gold -= 100;
  off.acted = true;

  const mapProp = {
    land: ['land', '開發土地'],
    farm: ['farm', '督導耕作'],
    flood: ['flood', '修築堤防'],
    comm: ['comm', '振興商業']
  };
  const [prop, label] = mapProp[kind];
  const gain = Math.max(3, Math.round(((eff.pol * 0.75 + eff.int * 0.25) / 11) * civilBonus));
  city[prop] = Math.min(100, city[prop] + gain);
  const msg = `${off.name}於${city.name}${label}，數值提升 +${gain} (現 ${city[prop]}/100)。`;
  pushLog(state, msg);
  state.advisorMsg = { speaker: off.name, name: off.name, text: msg };
  return true;
}

export function cmdSearch(state, cityId, officerName) {
  const city = state.cities[cityId];
  const off = state.officers.find((o) => o.name === officerName);
  if (!city || !off || off.acted) return false;
  off.acted = true;
  const eff = getOfficerEffectiveStats(off);

  // 1. Check unfound officers in this city (or any unfound officer with debut <= year)
  let candidates = state.officers.filter((o) => o.state === 'unfound' && o.cityId === cityId && o.debut <= state.year);
  if (candidates.length === 0) {
    // Small chance a wandering sage is passing through this region
    candidates = state.officers.filter((o) => o.state === 'unfound' && o.debut <= state.year);
  }

  if (candidates.length > 0 && Math.random() < (0.38 + (eff.chm + eff.pol) / 340)) {
    const found = candidates[0];
    found.cityId = cityId;
    found.state = 'free';
    const ruler = state.officers.find((o) => o.name === city.faction);
    const diff = affinityDiff(found.affinity, ruler ? ruler.affinity : 75);
    const joinProb = Math.max(0.18, Math.min(0.95, 0.88 - diff * 0.011 + (eff.chm - 70) * 0.008));

    if (Math.random() < joinProb) {
      found.state = 'service';
      found.faction = city.faction;
      found.loyalty = Math.max(68, 95 - Math.floor(diff * 0.4));
      found.troops = 2000;
      const msg = `🎉 ${off.name}於${city.name}尋訪賢才，成功禮聘「${found.name}」(陸${found.land}/武${found.war}/智${found.int}/政${found.pol}) 出仕我軍！`;
      pushLog(state, msg);
      state.advisorMsg = { speaker: found.name, name: found.name, text: `蒙${city.faction}明公不棄，${found.name}願效犬馬之勞！` };
    } else {
      const msg = `${off.name}於${city.name}尋獲在野名士「${found.name}」，惜其婉拒出仕，現留居城內（可再派高魅力武將【登用】）。`;
      pushLog(state, msg);
      state.advisorMsg = { speaker: off.name, name: off.name, text: msg };
    }
    return true;
  }

  // 2. Check hidden treasure
  if (state.freeItems.length > 0 && Math.random() < 0.22) {
    const item = state.freeItems.shift();
    off.items.push(item);
    const msg = `✨ 吉兆！${off.name}於${city.name}民間尋獲稀世寶物【${item.name}】(${item.desc})！`;
    pushLog(state, msg);
    state.advisorMsg = { speaker: off.name, name: off.name, text: msg };
    return true;
  }

  // 3. Gold / Merchant donation
  const goldFound = 120 + Math.floor((eff.pol + eff.chm) * 1.4);
  city.gold += goldFound;
  const msg = `${off.name}於${city.name}巡視撫民，獲地方豪族獻金 ${goldFound} 兩。`;
  pushLog(state, msg);
  state.advisorMsg = { speaker: off.name, name: off.name, text: msg };
  return true;
}

export function calcRecruitProb(state, recruiter, target, rulerFaction) {
  if (target.role === '君主') return 0;
  const effRec = getOfficerEffectiveStats(recruiter);
  const ruler = state.officers.find((o) => o.name === rulerFaction);
  const effRuler = ruler ? getOfficerEffectiveStats(ruler) : effRec;
  const diff = affinityDiff(target.affinity, ruler ? ruler.affinity : 75);

  if (target.state === 'free') {
    return Math.max(0.15, Math.min(0.96, 0.85 - diff * 0.009 + (effRec.chm + effRuler.chm - 140) * 0.005));
  }
  // Enemy officer: loyalty >= 95 almost impossible unless affinity matches closely
  if (target.loyalty >= 96) return 0.02;
  const loyPenalty = (target.loyalty - 60) * 0.022;
  return Math.max(0.04, Math.min(0.92, 0.82 - loyPenalty - diff * 0.008 + (effRec.chm - 70) * 0.006));
}

export function cmdRecruit(state, recruiterName, targetName) {
  const rec = state.officers.find((o) => o.name === recruiterName);
  const target = state.officers.find((o) => o.name === targetName);
  if (!rec || !target || rec.acted) return false;
  rec.acted = true;

  const prob = calcRecruitProb(state, rec, target, rec.faction);
  if (Math.random() < prob) {
    const oldFac = target.faction;
    target.faction = rec.faction;
    target.state = 'service';
    target.cityId = rec.cityId;
    target.loyalty = 78;
    target.moleFor = null;
    target.role = target.war >= target.pol ? '武官' : '文官';
    refreshGovernors(state.cities, state.officers);
    const msg = oldFac
      ? `🎯 ${rec.name}成功策反${oldFac}麾下大將「${target.name}」攜部曲來投！`
      : `🎉 ${rec.name}三顧禮聘，成功登用在野賢才「${target.name}」！`;
    pushLog(state, msg);
    state.advisorMsg = { speaker: target.name, name: target.name, text: `良禽擇木而棲，${target.name}願奉${rec.faction}為主！` };
    return true;
  } else {
    const msg = `${rec.name}前往遊說「${target.name}」，遭其嚴詞回絕！`;
    pushLog(state, msg);
    state.advisorMsg = { speaker: target.name, name: target.name, text: `忠臣不事二主，請回吧！` };
    return false;
  }
}

export function cmdReward(state, cityId, targetName) {
  const city = state.cities[cityId];
  const target = state.officers.find((o) => o.name === targetName);
  if (!city || !target || city.gold < 100) return false;
  city.gold -= 100;
  const gain = Math.min(100 - target.loyalty, 8 + Math.floor(Math.random() * 6));
  target.loyalty += gain;
  const msg = `賞賜${target.name}黃金百兩，忠誠度升至 ${target.loyalty} (+${gain})。`;
  pushLog(state, msg);
  state.advisorMsg = { speaker: target.name, name: target.name, text: `謝主公厚賜！末將定當肝腦塗地！` };
  return true;
}

export function cmdAppointRole(state, targetName, newRole) {
  const target = state.officers.find((o) => o.name === targetName);
  if (!target || target.role === '君主') return false;
  const eff = getOfficerEffectiveStats(target);
  const fac = state.factions[target.faction];

  if (newRole === '軍師') {
    if (eff.int < 85) {
      state.advisorMsg = { speaker: target.name, name: target.name, text: `任命【軍師】需智力達 85 以上（${target.name}目前智力 ${eff.int}）！` };
      return false;
    }
    // Demote previous advisor to 文官
    if (fac.advisor && fac.advisor !== target.name) {
      const prev = state.officers.find((o) => o.name === fac.advisor);
      if (prev && prev.role === '軍師') prev.role = '文官';
    }
    fac.advisor = target.name;
  } else if (newRole === '將軍') {
    if (eff.war < 78 && eff.land < 78) {
      state.advisorMsg = { speaker: target.name, name: target.name, text: `冊封【將軍】需武力或陸指達 78 以上！` };
      return false;
    }
    if (fac.advisor === target.name) fac.advisor = null;
  } else {
    if (fac.advisor === target.name) fac.advisor = null;
  }

  target.role = newRole;
  const cap = getMaxTroopsForRole(newRole);
  if (target.troops > cap) {
    const city = state.cities[target.cityId];
    if (city) city.reserveSoldiers += (target.troops - cap);
    target.troops = cap;
  }
  const msg = `冊封「${target.name}」為【${newRole}】（帶兵上限 ${cap.toLocaleString()} 人）！`;
  pushLog(state, msg);
  state.advisorMsg = { speaker: target.name, name: target.name, text: `謹奉主公號令，必不辱【${newRole}】之職！` };
  return true;
}

export function cmdConscript(state, cityId, officerName, amount) {
  const city = state.cities[cityId];
  const off = state.officers.find((o) => o.name === officerName);
  if (!city || !off || off.acted) return false;
  const costGold = Math.ceil(amount / 10);
  if (city.gold < costGold || city.pop < amount + 20000) {
    state.advisorMsg = { speaker: off.name, name: off.name, text: `徵兵 ${amount} 人需黃金 ${costGold} 兩及足夠城池人口！` };
    return false;
  }
  city.gold -= costGold;
  city.pop -= amount;
  city.trust = Math.max(15, city.trust - Math.ceil(amount / 650));
  city.reserveSoldiers += amount;
  city.training = Math.max(30, Math.round((city.training * 0.8)));
  off.acted = true;

  // Auto-distribute some troops if officer isn't full
  const maxT = getMaxTroopsForRole(off.role);
  const take = Math.min(city.reserveSoldiers, maxT - off.troops);
  if (take > 0) {
    off.troops += take;
    city.reserveSoldiers -= take;
  }

  const msg = `${off.name}於${city.name}徵募新兵 ${amount.toLocaleString()} 人（民忠降至 ${city.trust}）。`;
  pushLog(state, msg);
  state.advisorMsg = { speaker: off.name, name: off.name, text: msg };
  return true;
}

export function cmdTrain(state, cityId, officerName) {
  const city = state.cities[cityId];
  const off = state.officers.find((o) => o.name === officerName);
  if (!city || !off || off.acted) return false;
  off.acted = true;
  const eff = getOfficerEffectiveStats(off);
  const gain = Math.max(6, Math.round((eff.land * 0.5 + eff.war * 0.5) / 8));

  const cityOfficers = state.officers.filter((o) => o.state === 'service' && o.faction === city.faction && o.cityId === cityId);
  for (const o of cityOfficers) {
    o.training = Math.min(100, o.training + gain);
    o.morale = Math.min(100, o.morale + Math.round(gain * 0.8));
  }
  city.training = Math.min(100, city.training + gain);
  city.morale = Math.min(100, city.morale + Math.round(gain * 0.8));

  const msg = `${off.name}於${city.name}督率三軍操演，全城部隊訓練與士氣提升 +${gain}！`;
  pushLog(state, msg);
  state.advisorMsg = { speaker: off.name, name: off.name, text: msg };
  return true;
}

export function cmdAssignTroops(state, cityId, officerName, deltaTroops, unitType) {
  const city = state.cities[cityId];
  const off = state.officers.find((o) => o.name === officerName);
  if (!city || !off) return false;
  const maxT = getMaxTroopsForRole(off.role);

  if (deltaTroops > 0) {
    const add = Math.min(deltaTroops, city.reserveSoldiers, maxT - off.troops);
    off.troops += add;
    city.reserveSoldiers -= add;
  } else if (deltaTroops < 0) {
    const rem = Math.min(-deltaTroops, off.troops);
    off.troops -= rem;
    city.reserveSoldiers += rem;
  }

  if (unitType && unitType !== off.unitType) {
    if (unitType === 'cavalry' && city.horses < 10) {
      state.advisorMsg = { speaker: off.name, name: off.name, text: '城內【軍馬】不足 10 匹，請先至【商人】購買軍馬方可編成騎兵！' };
      return false;
    }
    if (unitType === 'archer' && city.crossbows < 10) {
      state.advisorMsg = { speaker: off.name, name: off.name, text: '城內【強弩】不足 10 具，請先至【商人】購買強弩方可編成弩兵！' };
      return false;
    }
    // Refund previous equipment & consume new
    if (off.unitType === 'cavalry') city.horses += 10;
    if (off.unitType === 'archer') city.crossbows += 10;
    if (unitType === 'cavalry') city.horses -= 10;
    if (unitType === 'archer') city.crossbows -= 10;
    off.unitType = unitType;
  }
  return true;
}

// 《三國志III》經典商人：炒米 & 買馬買弩
export function cmdMerchant(state, cityId, action, amountGoldOrFood) {
  const city = state.cities[cityId];
  if (!city) return false;
  const rate = city.ricePrice * 10; // e.g. price 7 => 1 Gold = 70 Food

  if (action === 'buyFood') {
    const g = Math.min(city.gold, amountGoldOrFood);
    if (g <= 0) return false;
    city.gold -= g;
    city.food += g * rate;
    state.advisorMsg = { speaker: '西域胡商', name: city.governor || state.playerFaction, text: `謝大人關照！以 ${g} 兩黃金購得軍糧 ${(g * rate).toLocaleString()} 石。` };
    return true;
  }
  if (action === 'sellFood') {
    const f = Math.min(city.food, amountGoldOrFood);
    if (f < rate) return false;
    const g = Math.floor(f / rate);
    city.food -= g * rate;
    city.gold += g;
    state.advisorMsg = { speaker: '西域胡商', name: city.governor || state.playerFaction, text: `大人好眼光！出售軍糧換得黃金 ${g} 兩。` };
    return true;
  }
  if (action === 'buyHorse') {
    if (city.gold < 200) {
      state.advisorMsg = { speaker: '西域胡商', name: city.governor || state.playerFaction, text: '購置 10 匹良馬需黃金 200 兩！' };
      return false;
    }
    city.gold -= 200;
    city.horses += 10;
    state.advisorMsg = { speaker: '西域胡商', name: city.governor || state.playerFaction, text: `購得大宛良馬 +10（現存 ${city.horses}，可於【編成】裝備騎兵）！` };
    return true;
  }
  if (action === 'buyCrossbow') {
    if (city.gold < 160) {
      state.advisorMsg = { speaker: '西域胡商', name: city.governor || state.playerFaction, text: '購置 10 具強弩需黃金 160 兩！' };
      return false;
    }
    city.gold -= 160;
    city.crossbows += 10;
    state.advisorMsg = { speaker: '西域胡商', name: city.governor || state.playerFaction, text: `購得精製強弩 +10（現存 ${city.crossbows}，可於【編成】裝備弩兵）！` };
    return true;
  }
  return false;
}

// 《三國志III》外交與計略（含神技「埋伏」臥底！）
export function cmdDiplomacy(state, execName, targetFaction, kind) {
  const exec = state.officers.find((o) => o.name === execName);
  const city = exec ? state.cities[exec.cityId] : null;
  if (!exec || !city || exec.acted) return false;
  const eff = getOfficerEffectiveStats(exec);

  if (kind === 'gift') {
    if (city.gold < 300) return false;
    city.gold -= 300;
    exec.acted = true;
    const myFac = state.factions[exec.faction];
    const thFac = state.factions[targetFaction];
    myFac.hostility[targetFaction] = Math.max(0, (myFac.hostility[targetFaction] || 50) - 25);
    thFac.hostility[exec.faction] = Math.max(0, (thFac.hostility[exec.faction] || 50) - 25);
    const msg = `${exec.name}攜黃金三百兩出使${targetFaction}，雙方敵對度大幅緩和！`;
    pushLog(state, msg);
    state.advisorMsg = { speaker: targetFaction, name: targetFaction, text: `遠來辛苦！兩家既通好意，自當和睦相處。` };
    return true;
  }

  if (kind === 'ally') {
    if (city.gold < 200) return false;
    city.gold -= 200;
    exec.acted = true;
    const hostility = state.factions[targetFaction].hostility[exec.faction] || 45;
    const prob = Math.max(0.15, Math.min(0.92, (eff.pol + eff.chm) / 190 - hostility * 0.005));
    if (Math.random() < prob) {
      state.factions[exec.faction].allies[targetFaction] = 12;
      state.factions[targetFaction].allies[exec.faction] = 12;
      const msg = `🤝 ${exec.name}舌戰群儒，成功與「${targetFaction}」締結一年同盟之約！`;
      pushLog(state, msg);
      state.advisorMsg = { speaker: targetFaction, name: targetFaction, text: `善！今日與${exec.faction}結盟，共抗天下強敵！` };
      return true;
    } else {
      const msg = `${exec.name}出使${targetFaction}求盟未果，無功而返。`;
      pushLog(state, msg);
      state.advisorMsg = { speaker: targetFaction, name: targetFaction, text: `亂世之中唯強者居之，恕難從命！` };
      return false;
    }
  }

  if (kind === 'surrender') {
    exec.acted = true;
    const myCities = state.cities.filter((c) => c.faction === exec.faction).length;
    const thCities = state.cities.filter((c) => c.faction === targetFaction).length;
    const prob = (thCities === 1 && myCities >= thCities * 4)
      ? Math.min(0.72, (eff.chm + eff.int) / 260)
      : 0.02;
    if (Math.random() < prob) {
      // Absorb entire faction!
      for (const c of state.cities) {
        if (c.faction === targetFaction) c.faction = exec.faction;
      }
      for (const o of state.officers) {
        if (o.faction === targetFaction && o.state === 'service') {
          o.faction = exec.faction;
          o.role = o.war >= o.pol ? '武官' : '文官';
          o.loyalty = 75;
        }
      }
      delete state.factions[targetFaction];
      refreshGovernors(state.cities, state.officers);
      const msg = `🏳️ 天威浩蕩！${exec.name}奉詔勸降，「${targetFaction}」舉國獻城歸順我軍！`;
      pushLog(state, msg);
      state.advisorMsg = { speaker: exec.name, name: exec.name, text: msg };
      checkVictory(state);
      return true;
    } else {
      const msg = `${exec.name}勸降${targetFaction}遭怒斥驅逐！`;
      pushLog(state, msg);
      state.advisorMsg = { speaker: targetFaction, name: targetFaction, text: `吾豈是貪生怕死之輩！戰場上見真章吧！` };
      return false;
    }
  }
  return false;
}

export function cmdPlot(state, execName, targetCityId, kind, extraTargetOfficer = null) {
  const exec = state.officers.find((o) => o.name === execName);
  const tCity = state.cities[targetCityId];
  if (!exec || !tCity || !tCity.faction || exec.acted) return false;
  const eff = getOfficerEffectiveStats(exec);

  // 《三國志III》招牌計略：埋伏（派己方武將偽裝投敵，戰場上臨陣倒戈！）
  if (kind === 'mole') {
    if (exec.role === '君主' || exec.role === '軍師') {
      state.advisorMsg = { speaker: exec.name, name: exec.name, text: '君主與軍師不可親自潛入敵營擔任埋伏細作！' };
      return false;
    }
    exec.acted = true;
    const prob = Math.max(0.25, Math.min(0.90, eff.int / 110));
    if (Math.random() < prob) {
      const myFac = exec.faction;
      exec.moleFor = myFac;
      exec.faction = tCity.faction;
      exec.cityId = tCity.id;
      exec.role = exec.war >= exec.pol ? '武官' : '文官';
      exec.troops = 5000;
      refreshGovernors(state.cities, state.officers);
      const msg = `🕵️ 妙計成功！「${exec.name}」詐降潛入${tCity.faction}之${tCity.name}埋伏，日後攻打該城可於戰場一舉倒戈！`;
      pushLog(state, msg);
      state.advisorMsg = { speaker: exec.name, name: exec.name, text: msg };
      return true;
    } else {
      const msg = `${exec.name}企圖詐降${tCity.faction}被識破，狼狽逃回！`;
      pushLog(state, msg);
      state.advisorMsg = { speaker: exec.name, name: exec.name, text: msg };
      return false;
    }
  }

  exec.acted = true;
  if (kind === 'slander' && extraTargetOfficer) {
    const victim = state.officers.find((o) => o.name === extraTargetOfficer);
    if (!victim || victim.role === '君主') return false;
    const vEff = getOfficerEffectiveStats(victim);
    const prob = Math.max(0.18, Math.min(0.90, 0.55 + (eff.int - vEff.int) * 0.012));
    if (Math.random() < prob) {
      const drop = 10 + Math.floor(eff.int / 10);
      victim.loyalty = Math.max(30, victim.loyalty - drop);
      const msg = `🔥 ${exec.name}施展反間計，令${tCity.faction}大將「${victim.name}」遭君主猜忌，忠誠暴跌 -${drop} (現 ${victim.loyalty})！`;
      pushLog(state, msg);
      state.advisorMsg = { speaker: exec.name, name: exec.name, text: msg };
      return true;
    }
    const msg = `${exec.name}對${victim.name}施展離間計被識破！`;
    pushLog(state, msg);
    state.advisorMsg = { speaker: exec.name, name: exec.name, text: msg };
    return false;
  }

  if (kind === 'rumor') {
    const prob = Math.max(0.25, Math.min(0.90, eff.int / 108));
    if (Math.random() < prob) {
      tCity.trust = Math.max(10, tCity.trust - 14);
      tCity.morale = Math.max(25, tCity.morale - 12);
      const msg = `🌪️ ${exec.name}於${tCity.name}散播流言，敵城民心動搖（民忠 -14、士氣 -12）！`;
      pushLog(state, msg);
      state.advisorMsg = { speaker: exec.name, name: exec.name, text: msg };
      return true;
    }
    state.advisorMsg = { speaker: exec.name, name: exec.name, text: `散播流言未成，被${tCity.name}守衛驅離。` };
    return false;
  }

  if (kind === 'sabotage') {
    const prob = Math.max(0.25, Math.min(0.88, (eff.int + eff.war) / 210));
    if (Math.random() < prob) {
      tCity.flood = Math.max(10, tCity.flood - 15);
      tCity.land = Math.max(10, tCity.land - 10);
      const msg = `💥 ${exec.name}潛入${tCity.name}破壞城防堤壩（治水 -15、開發 -10）！`;
      pushLog(state, msg);
      state.advisorMsg = { speaker: exec.name, name: exec.name, text: msg };
      return true;
    }
    state.advisorMsg = { speaker: exec.name, name: exec.name, text: `破壞行動遭${tCity.name}巡邏隊發現而撤回。` };
    return false;
  }
  return false;
}

export function cmdMoveOrMarchEmpty(state, fromCityId, toCityId, officerNames, goldSend = 0, foodSend = 0) {
  const fromC = state.cities[fromCityId];
  const toC = state.cities[toCityId];
  if (!fromC || !toC || officerNames.length === 0) return false;
  const wasEmpty = !toC.faction;

  fromC.gold -= goldSend;
  fromC.food -= foodSend;
  toC.gold += goldSend;
  toC.food += foodSend;
  if (wasEmpty) toC.faction = fromC.faction;

  for (const name of officerNames) {
    const o = state.officers.find((x) => x.name === name);
    if (o) {
      o.cityId = toCityId;
      o.acted = true;
    }
  }
  refreshGovernors(state.cities, state.officers);
  const msg = wasEmpty
    ? `🚩 ${officerNames[0]}率軍進駐無主之城「${toC.name}」，版圖擴張！`
    : `🐎 ${officerNames.join('、')}調防至「${toC.name}」。`;
  pushLog(state, msg);
  state.advisorMsg = { speaker: officerNames[0], name: officerNames[0], text: msg };
  checkVictory(state);
  return true;
}

// --- 回合推進（太守委任、AI 君主決策、1月稅收俸祿、7月秋收、隨機災害） ---
export function endMonthTurn(state, startBattleCallback) {
  // 1. 執行玩家「委任太守」城市自動內政軍備
  for (const city of state.cities) {
    if (city.faction === state.playerFaction && city.delegated) {
      runAICityTurn(state, city, false, null);
    }
  }

  // 2. 執行各 AI 君主行動（可能主動進攻玩家城市觸發防衛戰！）
  const aiFactions = Object.keys(state.factions).filter((f) => f !== state.playerFaction);
  for (const facName of aiFactions) {
    const facCities = state.cities.filter((c) => c.faction === facName);
    if (facCities.length === 0) {
      delete state.factions[facName];
      continue;
    }
    for (const city of facCities) {
      const triggeredDefenseBattle = runAICityTurn(state, city, true, startBattleCallback);
      if (triggeredDefenseBattle) return; // Pause month end inside active defensive battle!
    }
  }

  advanceCalendar(state);
}

export function advanceCalendar(state) {
  state.month += 1;
  if (state.month > 12) {
    state.month = 1;
    state.year += 1;
  }

  // Reset acted flags & awaken newly debuting historical officers
  for (const off of state.officers) {
    off.acted = false;
    if (off.state === 'unborn' && off.debut <= state.year) {
      off.state = 'unfound';
    }
  }

  // Fluctuate monthly rice market prices (5..11) & decay alliance timers
  for (const c of state.cities) {
    c.ricePrice = Math.max(5, Math.min(11, c.ricePrice + (Math.floor(Math.random() * 3) - 1)));
  }
  for (const fac of Object.values(state.factions)) {
    for (const ally of Object.keys(fac.allies)) {
      fac.allies[ally] -= 1;
      if (fac.allies[ally] <= 0) delete fac.allies[ally];
    }
  }

  // January & July: Gold Tax Collection & Officer Stipends
  if (state.month === 1 || state.month === 7) {
    for (const c of state.cities) {
      if (!c.faction) continue;
      const goldGain = Math.round((c.pop / 1000) * (c.comm / 100) * (c.tax / 30) * 6.5);
      c.gold += goldGain;
      // High tax lowers trust, low tax raises trust
      if (c.tax > 35) c.trust = Math.max(15, c.trust - Math.round((c.tax - 30) / 5));
      else if (c.tax < 28) c.trust = Math.min(100, c.trust + 2);

      // Pay officer salaries (20 gold each)
      const offs = state.officers.filter((o) => o.state === 'service' && o.faction === c.faction && o.cityId === c.id);
      const salary = offs.length * 20;
      if (c.gold >= salary) {
        c.gold -= salary;
      } else {
        c.gold = 0;
        for (const o of offs) {
          if (o.role !== '君主') o.loyalty = Math.max(30, o.loyalty - 8);
        }
      }
    }
    pushLog(state, `💰 【${state.year}年${state.month}月】各城徵收賦稅並發放百官俸祿。`);
  }

  // July Autumn Harvest (秋收軍糧) & Soldier Upkeep
  if (state.month === 7) {
    for (const c of state.cities) {
      if (!c.faction) continue;
      const harvest = Math.round((c.pop / 1000) * (c.farm / 100) * (c.land / 100) * 195);
      c.food += harvest;
      c.pop = Math.min(480000, Math.round(c.pop * (1 + c.trust / 2500)));
    }
    pushLog(state, `🌾 【${state.year}年7月 · 秋收】天下各州郡收割新糧入倉！`);
  }

  // Monthly army food consumption
  for (const c of state.cities) {
    if (!c.faction) continue;
    const offs = state.officers.filter((o) => o.state === 'service' && o.faction === c.faction && o.cityId === c.id);
    const totalTroops = c.reserveSoldiers + offs.reduce((s, o) => s + o.troops, 0);
    const upkeep = Math.round(totalTroops * 0.08);
    c.food = Math.max(0, c.food - upkeep);
  }

  // Seasonal Event (Flood / Locusts / Bumper Harvest)
  if (Math.random() < 0.22) {
    const populated = state.cities.filter((c) => c.faction);
    if (populated.length > 0) {
      const targetC = populated[Math.floor(Math.random() * populated.length)];
      if (state.month >= 6 && state.month <= 8 && targetC.flood < 78) {
        targetC.land = Math.max(20, targetC.land - 8);
        targetC.farm = Math.max(20, targetC.farm - 8);
        targetC.trust = Math.max(20, targetC.trust - 8);
        pushLog(state, `🌊 【水患】豪雨成災，「${targetC.name}」因治水不足（${targetC.flood}）遭受洪水侵襲！`);
      } else {
        targetC.food += 9000;
        targetC.trust = Math.min(100, targetC.trust + 5);
        pushLog(state, `☀️ 【瑞兆】「${targetC.name}」風調雨順、五穀豐登，獲額外存糧 9,000 石！`);
      }
    }
  }

  refreshGovernors(state.cities, state.officers);
  checkVictory(state);
}

function runAICityTurn(state, city, allowAttack, startBattleCallback) {
  const offs = state.officers.filter((o) => o.state === 'service' && o.faction === city.faction && o.cityId === city.id && !o.acted);
  if (offs.length === 0) return false;

  // Develop & recruit troops steadily
  for (const o of offs) {
    if (city.gold > 500 && o.troops < getMaxTroopsForRole(o.role) * 0.7 && city.pop > 75000) {
      city.gold -= 200;
      city.pop -= 2000;
      o.troops += 2000;
      o.acted = true;
    } else if (o.training < 78) {
      o.training = Math.min(100, o.training + 9);
      o.morale = Math.min(100, o.morale + 8);
      o.acted = true;
    } else if (city.gold > 300) {
      city.gold -= 100;
      if (city.flood < 80) city.flood = Math.min(100, city.flood + 6);
      else if (city.farm < 85) city.farm = Math.min(100, city.farm + 6);
      else city.comm = Math.min(100, city.comm + 6);
      o.acted = true;
    }
  }

  if (!allowAttack) return false;

  // AI expansion: claim adjacent empty city or attack player/AI neighbor
  const totalReady = offs.filter((o) => o.troops >= 4500);
  if (totalReady.length >= 2 && city.food > 18000 && Math.random() < 0.16) {
    const emptyAdj = city.links.map((id) => state.cities[id]).find((c) => !c.faction);
    if (emptyAdj && offs.length >= 3) {
      const mover = totalReady[totalReady.length - 1];
      emptyAdj.faction = city.faction;
      emptyAdj.gold += 300;
      emptyAdj.food += 6000;
      city.food -= 6000;
      mover.cityId = emptyAdj.id;
      refreshGovernors(state.cities, state.officers);
      pushLog(state, `🚩 ${city.faction}遣${mover.name}進占空城「${emptyAdj.name}」。`);
      return false;
    }

    // Check adjacent enemy city (not allied)
    const fac = state.factions[city.faction];
    const enemyAdj = city.links
      .map((id) => state.cities[id])
      .filter((c) => c.faction && c.faction !== city.faction && !(fac && fac.allies[c.faction]));

    if (enemyAdj.length > 0) {
      const targetC = enemyAdj[Math.floor(Math.random() * enemyAdj.length)];
      const attackers = totalReady.slice(0, Math.min(3, offs.length - 1));
      if (attackers.length >= 1) {
        if (targetC.faction === state.playerFaction && startBattleCallback) {
          pushLog(state, `⚔️ 警報！${city.faction}自${city.name}發兵進犯我方「${targetC.name}」！`);
          startBattleCallback(city.id, targetC.id, attackers.map((o) => o.name), Math.min(18000, Math.floor(city.food * 0.4)), true);
          return true;
        } else if (targetC.faction !== state.playerFaction) {
          // Auto-resolve AI vs AI battle quickly
          resolveAIBattle(state, city, targetC, attackers);
        }
      }
    }
  }
  return false;
}

function resolveAIBattle(state, fromCity, toCity, attackers) {
  const defenders = state.officers.filter((o) => o.state === 'service' && o.faction === toCity.faction && o.cityId === toCity.id);
  const atkPow = attackers.reduce((s, o) => s + o.troops * ((o.land + o.war) / 140), 0);
  const defPow = defenders.reduce((s, o) => s + o.troops * ((o.land + o.war) / 130), 0) + toCity.reserveSoldiers * 0.7 + 2500;

  if (atkPow > defPow * 1.15) {
    const oldFac = toCity.faction;
    // Retreat surviving defenders to another friendly city or become free
    const retreatCity = state.cities.find((c) => c.faction === oldFac && c.id !== toCity.id);
    for (const d of defenders) {
      d.troops = Math.floor(d.troops * 0.35);
      if (retreatCity) d.cityId = retreatCity.id;
      else if (d.role === '君主') { d.state = 'free'; d.faction = null; }
      else { d.faction = fromCity.faction; d.loyalty = 68; }
    }
    toCity.faction = fromCity.faction;
    for (const a of attackers) {
      a.troops = Math.floor(a.troops * 0.72);
      a.cityId = toCity.id;
    }
    if (!retreatCity && state.factions[oldFac]) {
      delete state.factions[oldFac];
      pushLog(state, `💀 【勢力滅亡】${fromCity.faction}攻陷${toCity.name}，「${oldFac}」勢力滅亡！`);
    } else {
      pushLog(state, `⚔️ ${fromCity.faction}大軍攻克${oldFac}之「${toCity.name}」！`);
    }
    refreshGovernors(state.cities, state.officers);
  } else {
    for (const a of attackers) a.troops = Math.floor(a.troops * 0.55);
    for (const d of defenders) d.troops = Math.floor(d.troops * 0.78);
    pushLog(state, `🛡️ ${toCity.faction}成功擊退進犯「${toCity.name}」之${fromCity.faction}軍。`);
  }
}

export function checkVictory(state) {
  const playerCities = state.cities.filter((c) => c.faction === state.playerFaction).length;
  const enemyCities = state.cities.filter((c) => c.faction && c.faction !== state.playerFaction).length;
  if (playerCities === 0) {
    state.gameOver = {
      won: false,
      text: `嗚呼！${state.playerFaction}失去最後一座城池，霸業中道崩殂……`
    };
  } else if (enemyCities === 0) {
    state.gameOver = {
      won: true,
      text: `🎉 天下一統！【${state.year}年${state.month}月】${state.playerFaction}平定九州群雄，開創萬世太平盛世！`
    };
  }
}
