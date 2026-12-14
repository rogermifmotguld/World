import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

const CHALLENGES_FILE = path.join('/tmp', 'sparta-challenges.json');
const GAME_CONFIGS = {
  sparta: {
    gameType: 'sparta',
    idPrefix: 'sp-',
    kws: ['KRIGARSTAT', 'MILITÄR', 'HELOTER', 'AGOGE', 'ATEN'],
    bloodlustKw: 'AGOGE',
    bloodlustPopup: 'STRIDSROP! (+45% fart)',
    p1DefaultName: 'Sparta',
    p2DefaultName: 'Utmanaren',
    p1Hero: 'Kung Leonidas',
    p2Hero: 'Fältherre Perikles',
    p1Worker: 'Helot',
    p2Worker: 'Arbetare',
    p1ThName: 'Spartas Rådhus',
    p2ThName: 'Utmanarens Rådhus',
    p1RaxName: 'Spartas Kasern',
    p2RaxName: 'Utmanarens Kasern',
    p1FarmName: 'Helot-åker',
    p2FarmName: 'Skördeåker',
    p1ThX: 220, p2ThX: 554,
    p1RaxX: 262, p2RaxX: 512,
    p1FarmX: 214, p2FarmX: 560,
    p1ArmyX: 294, p2ArmyX: 480,
    p1W1X: 214, p2W1X: 560,
    p1W2X: 234, p2W2X: 540,
    p1RallyX: 288, p2RallyX: 486,
    p1RaxRallyX: 306, p2RaxRallyX: 468,
    aiP2Name: 'Sparta AI-försvar',
    aiP1Name: 'Utmanarens AI-försvar',
    p1BaseLostName: 'Spartas rådhus',
    questionLabel: 'Fråga 37 • Sparta Warcraft II RTS',
    inviteSubjectLabel: 'Sparta (Fråga 37)',
    inviteHeading: '⚔️ Sparta 1v1-utmaning i Historiespelet!',
    inviteIntroName: 'Sparta Warcraft II RTS (Fråga 37)',
    inviteTips: 'Tips: Samla guld och trä, bygg Gård & Vapensmedja, dra ruta för att välja trupper och krossa motståndarens rådhus!',
    accentHex: '#dc2626',
    unitNames: { hoplite: 'Hoplit', archer: 'Skytt', agoge: 'Agoge-elit' },
    bldgNames: { farm: 'Åker', smithy: 'Vapensmedja', tower: 'Vakttorn', barracks: 'Kasern' },
    mines: [
      { id: 'm_west', x: 204, y: 60, gold: 1000, maxGold: 1000, label: 'Västgruva' },
      { id: 'm_mid', x: 387, y: 62, gold: 1400, maxGold: 1400, label: 'Mittgruva' },
      { id: 'm_east', x: 568, y: 60, gold: 1000, maxGold: 1000, label: 'Östgruva' }
    ],
    trees: [
      { id: 't_w1', x: 242, y: 49, wood: 50, maxWood: 50 },
      { id: 't_w2', x: 262, y: 50, wood: 50, maxWood: 50 },
      { id: 't_w3', x: 282, y: 51, wood: 50, maxWood: 50 },
      { id: 't_w4', x: 248, y: 193, wood: 50, maxWood: 50 },
      { id: 't_w5', x: 268, y: 195, wood: 50, maxWood: 50 },
      { id: 't_w6', x: 288, y: 192, wood: 50, maxWood: 50 },
      { id: 't_m1', x: 350, y: 51, wood: 50, maxWood: 50 },
      { id: 't_m2', x: 366, y: 194, wood: 50, maxWood: 50 },
      { id: 't_m3', x: 408, y: 194, wood: 50, maxWood: 50 },
      { id: 't_m4', x: 424, y: 51, wood: 50, maxWood: 50 },
      { id: 't_e1', x: 528, y: 49, wood: 50, maxWood: 50 },
      { id: 't_e2', x: 508, y: 50, wood: 50, maxWood: 50 },
      { id: 't_e3', x: 488, y: 51, wood: 50, maxWood: 50 },
      { id: 't_e4', x: 522, y: 193, wood: 50, maxWood: 50 },
      { id: 't_e5', x: 502, y: 195, wood: 50, maxWood: 50 },
      { id: 't_e6', x: 482, y: 192, wood: 50, maxWood: 50 }
    ]
  },
  marathon: {
    gameType: 'marathon',
    idPrefix: 'mr-',
    kws: ['PERSERRIKET', 'ATEN', 'HOPLITER', 'MARATONLOPP', '490 F.KR.'],
    bloodlustKw: 'MARATONLOPP',
    bloodlustPopup: 'SPRÅNGMARSCH! (+45% fart)',
    p1DefaultName: 'Aten (Marathon)',
    p2DefaultName: 'Persiska utmanaren',
    p1Hero: 'Fältherre Miltiades',
    p2Hero: 'General Datis',
    p1Worker: 'Atensk bonde',
    p2Worker: 'Persisk arbetare',
    p1ThName: 'Atens Fältläger',
    p2ThName: 'Persiskt Strandläger',
    p1RaxName: 'Hoplit-kasern',
    p2RaxName: 'Persiskt Härläger',
    p1FarmName: 'Olivlund',
    p2FarmName: 'Strandförråd',
    p1ThX: 220, p2ThX: 540,
    p1RaxX: 262, p2RaxX: 500,
    p1FarmX: 214, p2FarmX: 542,
    p1ArmyX: 294, p2ArmyX: 472,
    p1W1X: 214, p2W1X: 542,
    p1W2X: 234, p2W2X: 522,
    p1RallyX: 288, p2RallyX: 476,
    p1RaxRallyX: 306, p2RaxRallyX: 460,
    aiP2Name: 'Persiska invasionshären (AI)',
    aiP1Name: 'Atens hopliter (AI)',
    p1BaseLostName: 'Atens fältläger',
    questionLabel: 'Fråga 38 • Slaget vid Marathon 490 f.Kr. RTS',
    inviteSubjectLabel: 'Slaget vid Marathon (Fråga 38)',
    inviteHeading: '🏃 Marathon 1v1-utmaning i Historiespelet!',
    inviteIntroName: 'Slaget vid Marathon 490 f.Kr. RTS (Fråga 38)',
    inviteTips: 'Tips: Skörda guld & olivträ, bygg Olivlund & Vapensmedja, storma längs Marathonslätten mellan träsken och krossa strandlägret!',
    accentHex: '#d97706',
    unitNames: { hoplite: 'Atensk Hoplit', archer: 'Peltast', agoge: 'Språng-hoplit' },
    p2UnitNames: { hoplite: 'Odödlig spjutbärare', archer: 'Persisk bågskytt', agoge: 'Gardes-elit' },
    bldgNames: { farm: 'Olivlund', smithy: 'Vapensmedja', tower: 'Kusttorn', barracks: 'Kasern' },
    p2BldgNames: { farm: 'Strandförråd', smithy: 'Persisk smedja', tower: 'Strandtorn', barracks: 'Härläger' },
    mines: [
      { id: 'm_west', x: 204, y: 62, gold: 1000, maxGold: 1000, label: 'Laureion-gruva' },
      { id: 'm_mid', x: 382, y: 74, gold: 1400, maxGold: 1400, label: 'Pentelikon-malm' },
      { id: 'm_east', x: 548, y: 62, gold: 1000, maxGold: 1000, label: 'Persisk kista' }
    ],
    trees: [
      { id: 't_w1', x: 242, y: 51, wood: 50, maxWood: 50 },
      { id: 't_w2', x: 262, y: 53, wood: 50, maxWood: 50 },
      { id: 't_w3', x: 282, y: 55, wood: 50, maxWood: 50 },
      { id: 't_w4', x: 246, y: 189, wood: 50, maxWood: 50 },
      { id: 't_w5', x: 268, y: 191, wood: 50, maxWood: 50 },
      { id: 't_w6', x: 290, y: 188, wood: 50, maxWood: 50 },
      { id: 't_m1', x: 344, y: 60, wood: 50, maxWood: 50 },
      { id: 't_m2', x: 362, y: 186, wood: 50, maxWood: 50 },
      { id: 't_m3', x: 406, y: 186, wood: 50, maxWood: 50 },
      { id: 't_m4', x: 422, y: 60, wood: 50, maxWood: 50 },
      { id: 't_e1', x: 518, y: 52, wood: 50, maxWood: 50 },
      { id: 't_e2', x: 498, y: 53, wood: 50, maxWood: 50 },
      { id: 't_e3', x: 478, y: 54, wood: 50, maxWood: 50 },
      { id: 't_e4', x: 518, y: 188, wood: 50, maxWood: 50 },
      { id: 't_e5', x: 498, y: 190, wood: 50, maxWood: 50 },
      { id: 't_e6', x: 478, y: 188, wood: 50, maxWood: 50 }
    ]
  },
  salamis: {
    gameType: 'salamis',
    idPrefix: 'sl-',
    kws: ['LEONIDAS', '300 SPARTANER', 'SALAMIS', 'SJÖSLAG', 'XERXES'],
    bloodlustKw: 'SJÖSLAG',
    bloodlustPopup: 'ÅRSPURT! (+45% rodd & rammkraft)',
    p1DefaultName: 'Grekiska flottan',
    p2DefaultName: 'Persiska flottan',
    p1Hero: 'Amiral Themistokles',
    p2Hero: 'Amiral Ariabignes',
    p1Worker: 'Försörjningsbåt',
    p2Worker: 'Persisk lastbåt',
    p1ThName: 'Salamis Örlogshamn',
    p2ThName: 'Persisk Flottbas',
    p1RaxName: 'Skeppsvarv',
    p2RaxName: 'Fenikiskt Varv',
    p1FarmName: 'Hamnpir',
    p2FarmName: 'Persisk Ankarplats',
    p1ThX: 214, p2ThX: 556,
    p1RaxX: 256, p2RaxX: 510,
    p1FarmX: 210, p2FarmX: 556,
    p1ArmyX: 292, p2ArmyX: 474,
    p1W1X: 212, p2W1X: 544,
    p1W2X: 232, p2W2X: 524,
    p1RallyX: 288, p2RallyX: 478,
    p1RaxRallyX: 304, p2RaxRallyX: 460,
    aiP2Name: 'Perserflottan (AI)',
    aiP1Name: 'Grekiska flottan (AI)',
    p1BaseLostName: 'Salamis Örlogshamn',
    questionLabel: 'Fråga 39 • Sjöslaget vid Salamis 480 f.Kr. RTS',
    inviteSubjectLabel: 'Sjöslaget vid Salamis (Fråga 39)',
    inviteHeading: '⛵ Salamis 1v1-sjöslag i Historiespelet!',
    inviteIntroName: 'Sjöslaget vid Salamis 480 f.Kr. RTS (Fråga 39)',
    inviteTips: 'Tips: Bärga brons & drivtimmer, bygg Hamnpir & Bronsgjuteri, manövrera runt Psyttaleia-öarna och ramma motståndarens flottbas i sank!',
    accentHex: '#0284c7',
    unitNames: { hoplite: 'Snabb Trirem', archer: 'Brandpilsskepp', agoge: 'Tung Quinquerem' },
    p2UnitNames: { hoplite: 'Fenikisk Trirem', archer: 'Persiskt Bågskepp', agoge: 'Bronsram-galär' },
    bldgNames: { farm: 'Hamnpir', smithy: 'Bronsgjuteri', tower: 'Kustkatapult', barracks: 'Skeppsvarv' },
    p2BldgNames: { farm: 'Persisk Ankarplats', smithy: 'Fenikiskt Gjuteri', tower: 'Persisk Katapultpir', barracks: 'Fenikiskt Varv' },
    mines: [
      { id: 'm_west', x: 204, y: 62, gold: 1050, maxGold: 1050, label: 'Bronsvrak Väst' },
      { id: 'm_mid', x: 387, y: 124, gold: 1400, maxGold: 1400, label: 'Sjunken Krigskassa' },
      { id: 'm_east', x: 556, y: 66, gold: 1050, maxGold: 1050, label: 'Persisk Skattgalär' }
    ],
    trees: [
      { id: 't_w1', x: 244, y: 54, wood: 55, maxWood: 55 },
      { id: 't_w2', x: 268, y: 56, wood: 55, maxWood: 55 },
      { id: 't_w3', x: 292, y: 58, wood: 55, maxWood: 55 },
      { id: 't_w4', x: 246, y: 190, wood: 55, maxWood: 55 },
      { id: 't_w5', x: 272, y: 192, wood: 55, maxWood: 55 },
      { id: 't_w6', x: 294, y: 188, wood: 55, maxWood: 55 },
      { id: 't_m1', x: 340, y: 60, wood: 55, maxWood: 55 },
      { id: 't_m2', x: 348, y: 186, wood: 55, maxWood: 55 },
      { id: 't_m3', x: 428, y: 60, wood: 55, maxWood: 55 },
      { id: 't_m4', x: 432, y: 186, wood: 55, maxWood: 55 },
      { id: 't_e1', x: 506, y: 64, wood: 55, maxWood: 55 },
      { id: 't_e2', x: 484, y: 62, wood: 55, maxWood: 55 },
      { id: 't_e3', x: 462, y: 60, wood: 55, maxWood: 55 },
      { id: 't_e4', x: 522, y: 188, wood: 55, maxWood: 55 },
      { id: 't_e5', x: 498, y: 190, wood: 55, maxWood: 55 },
      { id: 't_e6', x: 478, y: 186, wood: 55, maxWood: 55 }
    ]
  }
};
const FOG_COLS = 17;
const FOG_ROWS = 7;

const SALAMIS_ISLANDS = [
  { x: 376, y: 84, r: 16, name: 'Psyttaleia Nord' },
  { x: 398, y: 164, r: 16, name: 'Psyttaleia Syd' }
];

function steerOutOfSalamisIslands(ent, pad = 9) {
  if (!ent) return;
  for (const isl of SALAMIS_ISLANDS) {
    const dx = ent.x - isl.x;
    const dy = ent.y - isl.y;
    const dist = Math.hypot(dx, dy);
    const minR = isl.r + pad;
    if (dist < minR) {
      if (dist < 0.01) {
        ent.y = isl.y + minR;
      } else {
        ent.x = isl.x + (dx / dist) * minR;
        ent.y = isl.y + (dy / dist) * minR;
      }
    }
  }
  if (ent.x > 492 && ent.y < 56) {
    ent.y = 56;
  }
}

function getGameCfg(gameType) {
  if (gameType === 'salamis') return GAME_CONFIGS.salamis;
  return gameType === 'marathon' ? GAME_CONFIGS.marathon : GAME_CONFIGS.sparta;
}

const UNIT_DEFS = {
  worker: { kind: 'worker', name: 'Helot', icon: '🧑‍🌾', gold: 25, wood: 0, supply: 1, hp: 46, dmg: 5, armor: 0, range: 16, speed: 58, vision: 64, time: 0.9, building: 'townhall' },
  hoplite: { kind: 'hoplite', name: 'Hoplit', icon: '🛡️', gold: 40, wood: 10, supply: 1, hp: 96, dmg: 16, armor: 2, range: 22, speed: 55, vision: 78, time: 1.1, building: 'barracks' },
  archer: { kind: 'archer', name: 'Skytt', icon: '🏹', gold: 45, wood: 20, supply: 1, hp: 56, dmg: 14, armor: 0, range: 98, speed: 53, vision: 88, time: 1.2, building: 'barracks' },
  agoge: { kind: 'agoge', name: 'Agoge-elit', icon: '⚔️', gold: 65, wood: 25, supply: 2, hp: 138, dmg: 26, armor: 3, range: 24, speed: 66, vision: 82, time: 1.45, building: 'barracks', req: 'smithy' },
  hero: { kind: 'hero', name: 'Hjälte', icon: '👑', gold: 90, wood: 35, supply: 2, hp: 215, dmg: 34, armor: 4, range: 26, speed: 68, vision: 96, time: 1.6, building: 'barracks', req: 'smithy' }
};

const BLDG_DEFS = {
  farm: { kind: 'farm', name: 'Åker', icon: '🌾', gold: 35, wood: 20, hp: 135, supply: 4, vision: 70 },
  smithy: { kind: 'smithy', name: 'Vapensmedja', icon: '⚒️', gold: 60, wood: 35, hp: 185, supply: 0, vision: 82 },
  tower: { kind: 'tower', name: 'Vakttorn', icon: '🗼', gold: 50, wood: 35, hp: 175, supply: 0, vision: 124 },
  barracks: { kind: 'barracks', name: 'Kasern', icon: '⛺', gold: 70, wood: 45, hp: 230, supply: 0, vision: 86 }
};

const challengesMap = new Map();

function loadChallengesFromDisk() {
  try {
    if (!fs.existsSync(CHALLENGES_FILE)) return;
    const raw = JSON.parse(fs.readFileSync(CHALLENGES_FILE, 'utf8'));
    if (!Array.isArray(raw)) return;
    const now = Date.now();
    for (const item of raw) {
      if (!item || typeof item.id !== 'string') continue;
      if (now - (item.updatedAt || item.createdAt || now) > 7 * 24 * 60 * 60 * 1000) continue;
      item.clients = new Set();
      item.p1LastSeen = 0;
      item.p2LastSeen = 0;
      if (item.status === 'playing' || item.status === 'countdown') {
        // Återställ ej mitt i stängd server-loop om ingen är ansluten
        item.status = item.winner ? 'finished' : 'waiting';
      }
      challengesMap.set(item.id, item);
    }
  } catch (err) {
    console.warn('Could not load Sparta challenges:', err.message);
  }
}

function persistChallengesToDisk() {
  try {
    const list = [];
    for (const ch of challengesMap.values()) {
      const { clients: _ignored, ...serializable } = ch;
      list.push(serializable);
    }
    fs.writeFileSync(CHALLENGES_FILE, JSON.stringify(list), 'utf8');
  } catch (err) {
    console.warn('Could not persist Sparta challenges:', err.message);
  }
}

loadChallengesFromDisk();

function createSideState(side, name, gameType = 'sparta') {
  const gcfg = getGameCfg(gameType);
  const isP1 = side === 'p1';
  const thX = isP1 ? gcfg.p1ThX : gcfg.p2ThX;
  const raxX = isP1 ? gcfg.p1RaxX : gcfg.p2RaxX;
  const farmX = isP1 ? gcfg.p1FarmX : gcfg.p2FarmX;
  const armyX = isP1 ? gcfg.p1ArmyX : gcfg.p2ArmyX;
  const w1X = isP1 ? gcfg.p1W1X : gcfg.p2W1X;
  const w2X = isP1 ? gcfg.p1W2X : gcfg.p2W2X;
  const defaultMine = isP1 ? 'm_west' : 'm_east';
  const defaultTree = isP1 ? 't_w1' : 't_e1';
  const heroTitle = isP1 ? gcfg.p1Hero : gcfg.p2Hero;
  const workerTitle = isP1 ? gcfg.p1Worker : gcfg.p2Worker;
  const unitNamesMap = (!isP1 && gcfg.p2UnitNames) ? gcfg.p2UnitNames : gcfg.unitNames;
  const hopliteName = unitNamesMap.hoplite;
  const isSal = gcfg.gameType === 'salamis';
  const shipHp = isSal ? 104 : 96;
  const shipDmg = isSal ? 18 : 16;
  const shipSpeed = isSal ? 62 : 55;

  return {
    side,
    name: name || (isP1 ? gcfg.p1DefaultName : gcfg.p2DefaultName),
    gold: isSal ? 170 : 165,
    wood: isSal ? 100 : 95,
    weaponLv: 0,
    armorLv: 0,
    bloodlust: 0,
    kills: 0,
    buildingsDestroyed: 0,
    kwKillIdx: 0,
    unlockedKws: [],
    heroTitle,
    workerTitle,
    fog: new Array(FOG_COLS * FOG_ROWS).fill(0),
    buildings: [
      { id: isP1 ? 1 : 1001, kind: 'townhall', name: isP1 ? gcfg.p1ThName : gcfg.p2ThName, icon: isSal ? '⚓' : '🏛️', x: thX, y: 124, hp: 380, maxHp: 380, built: 100, supply: 4, vision: 98, queue: [], rallyX: isP1 ? gcfg.p1RallyX : gcfg.p2RallyX, rallyY: 124 },
      { id: isP1 ? 2 : 1002, kind: 'barracks', name: isP1 ? gcfg.p1RaxName : gcfg.p2RaxName, icon: isSal ? '⛵' : '⛺', x: raxX, y: 88, hp: 240, maxHp: 240, built: 100, supply: 0, vision: 86, queue: [], rallyX: isP1 ? gcfg.p1RaxRallyX : gcfg.p2RaxRallyX, rallyY: 118 },
      { id: isP1 ? 3 : 1003, kind: 'farm', name: isP1 ? gcfg.p1FarmName : gcfg.p2FarmName, icon: isSal ? '🪵' : '🌾', x: farmX, y: 174, hp: 135, maxHp: 135, built: 100, supply: 4, vision: 68, queue: [] }
    ],
    units: [
      { id: isP1 ? 101 : 201, kind: 'hoplite', name: hopliteName, icon: isSal ? (isP1 ? '🚣' : '⛵') : '🛡️', x: armyX, y: 110, hp: shipHp, maxHp: shipHp, dmg: shipDmg, armor: 2, range: isSal ? 23 : 22, speed: shipSpeed, supply: 1, vision: isSal ? 84 : 78, cd: 0, ramCd: 0, ramFlash: 0, slash: 0, hurt: 0, facing: isP1 ? 1 : -1, heading: isP1 ? 0 : Math.PI, walkPhase: 0, moving: false, order: 'guard', tx: armyX, ty: 110, focusId: null },
      { id: isP1 ? 102 : 202, kind: 'hoplite', name: hopliteName, icon: isSal ? (isP1 ? '🚣' : '⛵') : '🛡️', x: armyX, y: 138, hp: shipHp, maxHp: shipHp, dmg: shipDmg, armor: 2, range: isSal ? 23 : 22, speed: shipSpeed, supply: 1, vision: isSal ? 84 : 78, cd: 0, ramCd: 0, ramFlash: 0, slash: 0, hurt: 0, facing: isP1 ? 1 : -1, heading: isP1 ? 0 : Math.PI, walkPhase: 1.4, moving: false, order: 'guard', tx: armyX, ty: 138, focusId: null },
      { id: isP1 ? 103 : 203, kind: 'worker', name: workerTitle, icon: isSal ? '⛵' : '🧑‍🌾', x: w1X, y: 92, hp: isSal ? 50 : 46, maxHp: isSal ? 50 : 46, dmg: 5, armor: 0, range: 16, speed: isSal ? 60 : 58, supply: 1, vision: 64, task: 'mine', taskState: 'toNode', res: 'gold', mineId: defaultMine, treeId: defaultTree, buildId: null, cargo: 0, timer: 0, hurt: 0, working: false, facing: isP1 ? -1 : 1, heading: isP1 ? Math.PI : 0, walkPhase: 0, moving: false, order: 'work', tx: w1X, ty: 92 },
      { id: isP1 ? 104 : 204, kind: 'worker', name: workerTitle, icon: isSal ? '⛵' : '🧑‍🌾', x: w2X, y: 82, hp: isSal ? 50 : 46, maxHp: isSal ? 50 : 46, dmg: 5, armor: 0, range: 16, speed: isSal ? 60 : 58, supply: 1, vision: 64, task: 'chop', taskState: 'toNode', res: 'wood', mineId: defaultMine, treeId: defaultTree, buildId: null, cargo: 0, timer: 0, hurt: 0, working: false, facing: isP1 ? 1 : -1, heading: isP1 ? 0 : Math.PI, walkPhase: 0.8, moving: false, order: 'work', tx: w2X, ty: 82 }
    ]
  };
}

function createInitialMatchWorld(p1Name, p2Name, gameType = 'sparta') {
  const gcfg = getGameCfg(gameType);
  const world = {
    gameType: gcfg.gameType,
    nextId: 500,
    elapsed: 0,
    aiTimer: 2.2,
    mines: gcfg.mines.map(m => ({ ...m })),
    trees: gcfg.trees.map(tr => ({ ...tr })),
    p1: createSideState('p1', p1Name, gcfg.gameType),
    p2: createSideState('p2', p2Name, gcfg.gameType),
    arrows: [],
    corpses: [],
    popups: []
  };
  updateSideFog(world.p1);
  updateSideFog(world.p2);
  return world;
}

function getFogCell(sideState, x, y) {
  const col = Math.max(0, Math.min(FOG_COLS - 1, Math.floor((x - 184) / 24)));
  const row = Math.max(0, Math.min(FOG_ROWS - 1, Math.floor((y - 38) / 24)));
  return sideState.fog[row * FOG_COLS + col] || 0;
}

function updateSideFog(sideState) {
  for (let i = 0; i < sideState.fog.length; i++) {
    if (sideState.fog[i] === 2) sideState.fog[i] = 1;
  }
  const reveal = (cx, cy, radius) => {
    const r2 = radius * radius;
    for (let r = 0; r < FOG_ROWS; r++) {
      const py = 38 + r * 24 + 12;
      for (let c = 0; c < FOG_COLS; c++) {
        const px = 184 + c * 24 + 12;
        const dx = px - cx;
        const dy = py - cy;
        if (dx * dx + dy * dy <= r2) {
          sideState.fog[r * FOG_COLS + c] = 2;
        }
      }
    }
  };
  for (const b of sideState.buildings) reveal(b.x, b.y, b.vision || 82);
  for (const u of sideState.units) reveal(u.x, u.y, u.vision || 72);
}

function getSideSupply(sideState) {
  let max = 0;
  for (const b of sideState.buildings) {
    if (b.built >= 100 && b.supply) max += b.supply;
  }
  let used = sideState.units.reduce((acc, u) => acc + (u.supply || 1), 0);
  for (const b of sideState.buildings) {
    if (b.queue) used += b.queue.reduce((acc, q) => acc + (q.supply || 1), 0);
  }
  return { used, max };
}

function hasSideBuilding(sideState, kind) {
  return sideState.buildings.some(b => b.kind === kind && b.built >= 100);
}

function addPopup(world, side, x, y, text, color, life = 1.0) {
  if (world.popups.length > 24) world.popups.shift();
  world.popups.push({ side, x, y, text, color, life });
}

function awardKillKeyword(killerSide, deadUnit, world) {
  const gcfg = getGameCfg(world.gameType);
  const kw = gcfg.kws[(killerSide.kwKillIdx || 0) % gcfg.kws.length];
  killerSide.kwKillIdx = ((killerSide.kwKillIdx || 0) + 1) % gcfg.kws.length;
  if (!killerSide.unlockedKws.includes(kw)) killerSide.unlockedKws.push(kw);
  killerSide.gold = Math.min(999, killerSide.gold + 10);
  killerSide.kills += 1;
  const popX = Math.max(220, Math.min(542, deadUnit.x));
  const popY = Math.max(60, Math.min(182, deadUnit.y));
  addPopup(world, killerSide.side, popX, popY - 8, `🔑 ${kw} +10🪙`, '#fde047', 1.25);
}

function findBestBuildSpot(world, sideState, kind) {
  const isP1 = sideState.side === 'p1';
  const isSal = world.gameType === 'salamis';
  const maxRightX = isSal ? 556 : (world.gameType === 'marathon' ? 548 : 574);
  const candidates = isSal
    ? (isP1
      ? (kind === 'tower'
        ? [[298, 124], [286, 86], [286, 162], [322, 124], [268, 152]]
        : kind === 'smithy'
          ? [[246, 156], [278, 156], [226, 162], [282, 86]]
          : [[204, 190], [238, 186], [198, 150], [244, 156], [278, 174]])
      : (kind === 'tower'
        ? [[470, 124], [472, 86], [472, 162], [442, 124], [492, 152]]
        : kind === 'smithy'
          ? [[514, 156], [486, 156], [536, 162], [484, 88]]
          : [[556, 186], [522, 186], [552, 150], [516, 156], [484, 174]]))
    : (isP1
      ? (kind === 'tower'
        ? [[318, 124], [308, 92], [308, 156], [354, 124], [286, 152]]
        : kind === 'smithy'
          ? [[256, 156], [288, 156], [234, 162], [292, 86]]
          : [[212, 190], [244, 186], [198, 150], [250, 156], [288, 174]])
      : (kind === 'tower'
        ? [[450, 124], [460, 92], [460, 156], [418, 124], [482, 152]]
        : kind === 'smithy'
          ? [[512, 156], [480, 156], [534, 162], [476, 86]]
          : [[Math.min(maxRightX, 552), 186], [520, 186], [Math.min(maxRightX, 548), 150], [514, 156], [482, 174]]));

  const allBldgs = [...world.p1.buildings, ...world.p2.buildings];
  for (const [cx, cy] of candidates) {
    const blocked = allBldgs.some(b => Math.hypot(b.x - cx, b.y - cy) < 26)
      || world.mines.some(m => Math.hypot(m.x - cx, m.y - cy) < 24)
      || (isSal && (SALAMIS_ISLANDS.some(isl => Math.hypot(isl.x - cx, isl.y - cy) < isl.r + 14) || (cx > 488 && cy < 60)));
    if (!blocked) return { x: cx, y: cy };
  }
  return { x: isP1 ? 282 : 486, y: 152 };
}

function applyCommand(ch, role, body) {
  const world = ch.world;
  if (!world || !body || typeof body !== 'object') return { ok: false, message: 'Ogiltigt kommando.' };
  const gcfg = getGameCfg(ch.gameType || world.gameType);

  if (body.type === 'heartbeat') {
    if (role === 'p1') ch.p1LastSeen = Date.now();
    if (role === 'p2') ch.p2LastSeen = Date.now();
    return { ok: true };
  }

  if (body.type === 'start_vs_ai') {
    if (ch.status === 'waiting') {
      ch.aiSide = role === 'p1' ? 'p2' : 'p1';
      if (ch.aiSide === 'p2' && !ch.p2Name) ch.p2Name = gcfg.aiP2Name;
      if (ch.aiSide === 'p1' && !ch.p1Name) ch.p1Name = gcfg.aiP1Name;
      ch.status = 'countdown';
      ch.countdownUntil = Date.now() + 2000;
      ch.updatedAt = Date.now();
      broadcastChallengeState(ch);
    }
    return { ok: true };
  }

  if (body.type === 'rematch') {
    ch.world = createInitialMatchWorld(ch.p1Name, ch.p2Name || gcfg.p2DefaultName, gcfg.gameType);
    ch.winner = null;
    ch.winReason = '';
    ch.aiSide = null;
    ch.finishedAt = null;
    ch.status = ch.p2Joined ? 'countdown' : 'waiting';
    ch.countdownUntil = ch.p2Joined ? Date.now() + 2500 : 0;
    ch.updatedAt = Date.now();
    persistChallengesToDisk();
    broadcastChallengeState(ch);
    return { ok: true };
  }

  if (ch.status !== 'playing') {
    return { ok: false, message: 'Matchen pågår inte just nu.' };
  }

  const sideState = role === 'p1' ? world.p1 : world.p2;
  const enemyState = role === 'p1' ? world.p2 : world.p1;
  const action = String(body.type || '');

  const isSal = gcfg.gameType === 'salamis';

  if (UNIT_DEFS[action]) {
    const def = UNIT_DEFS[action];
    if (def.req && !hasSideBuilding(sideState, def.req)) {
      addPopup(world, role, sideState.buildings[0]?.x || 300, 92, isSal ? 'Bygg ⚒️ Bronsgjuteri först!' : 'Bygg ⚒️ Smedja först!', '#fca5a5', 1.0);
      return { ok: false, message: isSal ? 'Bygg Bronsgjuteri först.' : 'Bygg Vapensmedja först.' };
    }
    if (action === 'hero' && (sideState.units.some(u => u.kind === 'hero') || sideState.buildings.some(b => b.queue?.some(q => q.kind === 'hero')))) {
      addPopup(world, role, sideState.buildings[0]?.x || 300, 92, isSal ? '👑 Amiral redan till sjöss!' : '👑 Hjälte redan aktiv!', '#fde68a', 0.9);
      return { ok: false, message: 'Hjälte redan aktiv.' };
    }
    const prod = sideState.buildings.find(b => b.kind === def.building && b.built >= 100 && (!b.queue || b.queue.length < 4));
    if (!prod) {
      const missMsg = isSal
        ? (def.building === 'townhall' ? '⚓ Flottbas saknas/full!' : '⛵ Skeppsvarv saknas/fullt!')
        : (def.building === 'townhall' ? '🏛️ Rådhus saknas/fullt!' : '⛺ Kasern saknas/full!');
      addPopup(world, role, sideState.buildings[0]?.x || 300, 92, missMsg, '#fca5a5', 0.9);
      return { ok: false, message: 'Produktionsbyggnad full eller saknas.' };
    }
    const sup = getSideSupply(sideState);
    if (sup.used + def.supply > sup.max) {
      addPopup(world, role, prod.x, 94, isSal ? `⚓ Fullt (${sup.used}/${sup.max})! Bygg Hamnpir!` : `🌾 Fullt (${sup.used}/${sup.max})! Bygg Åker!`, '#fca5a5', 1.0);
      return { ok: false, message: 'För lite mat/supply.' };
    }
    if (sideState.gold < def.gold || sideState.wood < def.wood) {
      addPopup(world, role, prod.x, 96, `Kräver ${def.gold}🪙 ${def.wood > 0 ? def.wood + '🪵' : ''}!`, '#fca5a5', 0.9);
      return { ok: false, message: 'För lite resurser.' };
    }
    sideState.gold -= def.gold;
    sideState.wood -= def.wood;
    const unitNamesMap = (role === 'p2' && gcfg.p2UnitNames) ? gcfg.p2UnitNames : gcfg.unitNames;
    const unitName = action === 'hero'
      ? sideState.heroTitle
      : (action === 'worker' ? sideState.workerTitle : (unitNamesMap[action] || def.name));
    const unitIcon = isSal
      ? (action === 'worker' ? '⛵' : (action === 'hoplite' ? (role === 'p2' ? '⛵' : '🚣') : (action === 'archer' ? '🔥' : (action === 'agoge' ? '🛡️' : '👑'))))
      : def.icon;
    prod.queue.push({ ...def, name: unitName, icon: unitIcon, elapsed: 0 });
    return { ok: true };
  }

  if (action === 'build') {
    const kind = String(body.kind || '');
    const def = BLDG_DEFS[kind];
    if (!def) return { ok: false, message: 'Okänd byggnad.' };
    const bldgNamesMap = (role === 'p2' && gcfg.p2BldgNames) ? gcfg.p2BldgNames : gcfg.bldgNames;
    const bldgDisplayName = bldgNamesMap[kind] || def.name;
    if (sideState.gold < def.gold || sideState.wood < def.wood) {
      addPopup(world, role, sideState.buildings[0]?.x || 300, 96, `Kräver ${def.gold}🪙 ${def.wood}🪵!`, '#fca5a5', 0.9);
      return { ok: false, message: 'För lite resurser.' };
    }
    let bx = Number(body.x);
    let by = Number(body.y);
    const maxBx = isSal ? 556 : (gcfg.gameType === 'marathon' ? 548 : 572);
    if (!Number.isFinite(bx) || !Number.isFinite(by)) {
      const spot = findBestBuildSpot(world, sideState, kind);
      bx = spot.x;
      by = spot.y;
    } else {
      bx = Math.max(202, Math.min(maxBx, bx));
      by = Math.max(54, Math.min(194, by));
    }
    const allBldgs = [...world.p1.buildings, ...world.p2.buildings];
    const salBlocked = isSal && (SALAMIS_ISLANDS.some(isl => Math.hypot(isl.x - bx, isl.y - by) < isl.r + 14) || (bx > 488 && by < 60));
    if (allBldgs.some(b => Math.hypot(b.x - bx, b.y - by) < 24) || world.mines.some(m => Math.hypot(m.x - bx, m.y - by) < 22) || salBlocked) {
      addPopup(world, role, bx, by - 10, salBlocked ? 'Klippa i vägen!' : 'Plats blockerad!', '#fca5a5', 0.8);
      return { ok: false, message: 'Plats blockerad.' };
    }
    sideState.gold -= def.gold;
    sideState.wood -= def.wood;
    const bldgIcon = isSal
      ? (kind === 'farm' ? '⚓' : (kind === 'tower' ? '🏹' : (kind === 'barracks' ? '⛵' : def.icon)))
      : def.icon;
    const nb = {
      id: world.nextId++,
      kind: def.kind,
      name: bldgDisplayName,
      icon: bldgIcon,
      x: bx,
      y: by,
      hp: Math.round(def.hp * 0.35),
      maxHp: def.hp,
      built: 10,
      supply: def.supply,
      vision: def.vision,
      queue: [],
      cd: 0
    };
    sideState.buildings.push(nb);
    const workers = sideState.units.filter(u => u.kind === 'worker');
    if (workers.length) {
      workers.sort((a, b) => Math.hypot(a.x - bx, a.y - by) - Math.hypot(b.x - bx, b.y - by));
      workers[0].task = 'build';
      workers[0].buildId = nb.id;
      workers[0].taskState = 'toBuild';
    }
    addPopup(world, role, bx, by - 14, `🔨 Bygger ${bldgDisplayName}`, '#fde68a', 1.0);
    return { ok: true };
  }

  if (action === 'upgrade_arms') {
    if (!hasSideBuilding(sideState, 'smithy')) {
      addPopup(world, role, sideState.buildings[0]?.x || 300, 92, 'Bygg ⚒️ Vapensmedja först!', '#fca5a5', 0.95);
      return { ok: false };
    }
    if (sideState.weaponLv >= 2 && sideState.armorLv >= 2) return { ok: false };
    const tier = sideState.weaponLv + 1;
    const cg = tier === 1 ? 55 : 80;
    const cw = tier === 1 ? 25 : 40;
    if (sideState.gold < cg || sideState.wood < cw) {
      addPopup(world, role, sideState.buildings[0]?.x || 300, 92, `Smide Lv${tier}: ${cg}🪙 ${cw}🪵!`, '#fca5a5', 0.9);
      return { ok: false };
    }
    sideState.gold -= cg;
    sideState.wood -= cw;
    sideState.weaponLv = Math.min(2, sideState.weaponLv + 1);
    sideState.armorLv = Math.min(2, sideState.armorLv + 1);
    for (const u of sideState.units) {
      if (u.kind !== 'worker') {
        u.dmg += 4;
        u.armor += 2;
      }
    }
    addPopup(world, role, sideState.buildings[0]?.x || 300, 92, `⚒️ +4 ⚔️ & +2 🛡️ (Lv${sideState.weaponLv})!`, '#fef08a', 1.15);
    return { ok: true };
  }

  if (action === 'bloodlust') {
    if (sideState.bloodlust > 0 || sideState.gold < 35) {
      if (sideState.gold < 35) addPopup(world, role, sideState.buildings[0]?.x || 300, 92, 'Kräver 35🪙!', '#fca5a5', 0.85);
      return { ok: false };
    }
    sideState.gold -= 35;
    sideState.bloodlust = 9.0;
    if (!sideState.unlockedKws.includes(gcfg.bloodlustKw)) sideState.unlockedKws.push(gcfg.bloodlustKw);
    addPopup(world, role, 387, 84, `🔥 ${sideState.name}: ${gcfg.bloodlustPopup}`, '#fef08a', 1.2);
    return { ok: true };
  }

  if (action === 'toggle_helot') {
    const unitIds = Array.isArray(body.unitIds) ? body.unitIds.map(Number) : [];
    const workers = sideState.units.filter(u => u.kind === 'worker');
    if (!workers.length) return { ok: false };
    const selected = workers.filter(w => unitIds.includes(w.id));
    const list = selected.length ? selected : [workers[0]];
    for (const w of list) {
      w.res = w.res === 'gold' ? 'wood' : 'gold';
      w.task = w.res === 'gold' ? 'mine' : 'chop';
      w.taskState = 'toNode';
      w.cargo = 0;
      w.timer = 0;
      addPopup(world, role, Math.max(220, Math.min(550, w.x)), Math.max(66, w.y - 10), w.res === 'gold' ? (isSal ? '⚓ Bronsvrak' : '⛏️ Gruva') : (isSal ? '🪵 Drivtimmer' : '🪵 Skog'), '#fde68a', 0.8);
    }
    return { ok: true };
  }

  if (action === 'order') {
    const maxOrderX = isSal ? 560 : (gcfg.gameType === 'marathon' ? 554 : 578);
    const tx = Math.max(194, Math.min(maxOrderX, Number(body.x) || 387));
    const ty = Math.max(46, Math.min(198, Number(body.y) || 124));
    const unitIds = Array.isArray(body.unitIds) ? body.unitIds.map(Number) : [];
    let selected = sideState.units.filter(u => unitIds.includes(u.id));
    if (!selected.length) {
      selected = sideState.units.filter(u => u.kind !== 'worker');
    }
    if (!selected.length) return { ok: false };

    const clickedMine = world.mines.find(m => m.gold > 0 && Math.hypot(m.x - tx, m.y - ty) <= 18);
    const clickedTree = world.trees.find(tr => tr.wood > 0 && Math.hypot(tr.x - tx, tr.y - ty) <= 15);
    const clickedBuild = sideState.buildings.find(b => (b.built < 100 || b.hp < b.maxHp) && Math.hypot(b.x - tx, b.y - ty) <= 22);

    const workers = selected.filter(u => u.kind === 'worker');
    const warriors = selected.filter(u => u.kind !== 'worker');

    if (workers.length && (clickedMine || clickedTree || clickedBuild)) {
      for (const w of workers) {
        if (clickedBuild) {
          w.task = 'build'; w.buildId = clickedBuild.id; w.taskState = 'toBuild';
        } else if (clickedMine) {
          w.task = 'mine'; w.res = 'gold'; w.mineId = clickedMine.id; w.taskState = 'toNode'; w.cargo = 0; w.timer = 0;
        } else if (clickedTree) {
          w.task = 'chop'; w.res = 'wood'; w.treeId = clickedTree.id; w.taskState = 'toNode'; w.cargo = 0; w.timer = 0;
        }
      }
      if (!warriors.length) return { ok: true };
    } else if (workers.length && !warriors.length) {
      for (const w of workers) {
        w.task = 'move'; w.tx = tx; w.ty = ty;
      }
      return { ok: true };
    }

    const focusEnemy = enemyState.units.find(en => Math.hypot(en.x - tx, en.y - ty) <= 16 && getFogCell(sideState, en.x, en.y) === 2);
    const focusBldg = enemyState.buildings.find(eb => Math.hypot(eb.x - tx, eb.y - ty) <= 22 && getFogCell(sideState, eb.x, eb.y) >= 1);

    const cols = Math.ceil(Math.sqrt(warriors.length));
    warriors.forEach((u, idx) => {
      const row = Math.floor(idx / cols) - (Math.ceil(warriors.length / cols) - 1) / 2;
      const col = (idx % cols) - (cols - 1) / 2;
      u.tx = Math.max(194, Math.min(maxOrderX, tx + col * 15));
      u.ty = Math.max(48, Math.min(198, ty + row * 15));
      if (focusEnemy) {
        u.order = 'focusEnemy';
        u.focusId = focusEnemy.id;
      } else if (focusBldg) {
        u.order = 'focusBldg';
        u.focusId = focusBldg.id;
      } else {
        u.order = body.attackMove === false ? 'move' : 'attackMove';
        u.focusId = null;
      }
    });
    return { ok: true };
  }

  return { ok: false, message: 'Okänt kommando.' };
}

function stepSideAi(ch, aiRole, dt) {
  const world = ch.world;
  const ai = aiRole === 'p1' ? world.p1 : world.p2;
  const human = aiRole === 'p1' ? world.p2 : world.p1;
  world.aiTimer -= dt;
  if (world.aiTimer > 0) return;
  world.aiTimer = 2.0;

  const sup = getSideSupply(ai);
  if (sup.used >= sup.max - 1 && ai.gold >= 35 && ai.wood >= 20 && ai.buildings.length < 7) {
    applyCommand(ch, aiRole, { type: 'build', kind: 'farm' });
    return;
  }
  if (!hasSideBuilding(ai, 'smithy') && !ai.buildings.some(b => b.kind === 'smithy') && ai.gold >= 60 && ai.wood >= 35) {
    applyCommand(ch, aiRole, { type: 'build', kind: 'smithy' });
    return;
  }
  if (ai.units.filter(u => u.kind === 'worker').length < 3 && ai.gold >= 25 && sup.used < sup.max) {
    applyCommand(ch, aiRole, { type: 'worker' });
    return;
  }
  if (hasSideBuilding(ai, 'smithy') && ai.gold >= 65 && ai.wood >= 25 && sup.used + 2 <= sup.max) {
    applyCommand(ch, aiRole, { type: 'agoge' });
  } else if (ai.gold >= 45 && ai.wood >= 20 && Math.random() < 0.45) {
    applyCommand(ch, aiRole, { type: 'archer' });
  } else if (ai.gold >= 40 && ai.wood >= 10) {
    applyCommand(ch, aiRole, { type: 'hoplite' });
  }

  const warriors = ai.units.filter(u => u.kind !== 'worker');
  const humanTh = human.buildings.find(b => b.kind === 'townhall') || human.buildings[0];
  if (warriors.length >= 4 && humanTh) {
    applyCommand(ch, aiRole, {
      type: 'order',
      unitIds: warriors.map(u => u.id),
      x: humanTh.x,
      y: humanTh.y,
      attackMove: true
    });
  }
}

function stepSideSimulation(world, sideState, enemyState, dt) {
  const isSal = world.gameType === 'salamis';
  sideState.gold = Math.min(999, sideState.gold + 1.1 * dt);
  if (sideState.bloodlust > 0) sideState.bloodlust = Math.max(0, sideState.bloodlust - dt);

  const townHall = sideState.buildings.find(b => b.kind === 'townhall') || sideState.buildings[0];
  const heroPresent = sideState.units.some(u => u.kind === 'hero');

  // Byggnader: träningskö + vakttorn / katapultpir
  for (const b of sideState.buildings) {
    if (b.built >= 100 && b.queue && b.queue.length > 0) {
      const q = b.queue[0];
      q.elapsed += dt;
      if (q.elapsed >= q.time) {
        b.queue.shift();
        const isP1 = sideState.side === 'p1';
        const nu = {
          id: world.nextId++,
          kind: q.kind,
          name: q.name,
          icon: q.icon,
          x: b.x + (isP1 ? 22 : -22) + (Math.random() - 0.5) * 10,
          y: b.y + (Math.random() - 0.5) * 16,
          hp: isSal && q.kind === 'hoplite' ? 104 : q.hp,
          maxHp: isSal && q.kind === 'hoplite' ? 104 : q.hp,
          dmg: q.kind === 'worker' ? q.dmg : (isSal && q.kind === 'hoplite' ? 18 : q.dmg) + sideState.weaponLv * 4,
          armor: q.kind === 'worker' ? 0 : q.armor + sideState.armorLv * 2,
          range: isSal && q.kind === 'hoplite' ? 23 : q.range,
          speed: isSal && q.kind === 'hoplite' ? 62 : q.speed,
          supply: q.supply,
          vision: isSal ? (q.vision + 6) : q.vision,
          cd: 0, ramCd: 0, ramFlash: 0, slash: 0, hurt: 0, working: false,
          facing: isP1 ? 1 : -1,
          heading: isP1 ? 0 : Math.PI,
          walkPhase: Math.random() * 6,
          moving: false,
          order: q.kind === 'worker' ? 'work' : 'attackMove',
          tx: b.rallyX || (b.x + (isP1 ? 44 : -44)),
          ty: b.rallyY || b.y,
          focusId: null,
          task: q.kind === 'worker' ? 'mine' : null,
          taskState: 'toNode',
          res: 'gold',
          mineId: isP1 ? 'm_west' : 'm_east',
          treeId: isP1 ? 't_w1' : 't_e1',
          buildId: null,
          cargo: 0,
          timer: 0
        };
        if (isSal) steerOutOfSalamisIslands(nu, 9);
        sideState.units.push(nu);
        addPopup(world, sideState.side, Math.max(220, Math.min(550, nu.x)), Math.max(62, nu.y - 12), `${nu.icon} ${nu.name} redo!`, '#bbf7d0', 0.8);
      }
    }
    if (b.kind === 'tower' && b.built >= 100) {
      b.cd = Math.max(0, (b.cd || 0) - dt);
      if (b.cd <= 0 && enemyState.units.length) {
        let best = null;
        let bd = 122;
        for (const en of enemyState.units) {
          const d = Math.hypot(en.x - b.x, en.y - b.y);
          if (d < bd) { bd = d; best = en; }
        }
        if (best) {
          b.cd = 0.72;
          const d = Math.max(1, bd);
          world.arrows.push({
            ownerSide: sideState.side,
            fire: isSal,
            x: b.x,
            y: b.y - 6,
            vx: ((best.x - b.x) / d) * 260,
            vy: ((best.y - (b.y - 6)) / d) * 260,
            dmg: 19 + sideState.weaponLv * 3
          });
        }
      }
    }
  }

  // Enheter
  for (let i = 0; i < sideState.units.length; i++) {
    const u = sideState.units[i];
    const prevX = u.x;
    const prevY = u.y;
    if (u.cd > 0) u.cd = Math.max(0, u.cd - dt);
    if (u.ramCd > 0) u.ramCd = Math.max(0, u.ramCd - dt);
    if (u.ramFlash > 0) u.ramFlash = Math.max(0, u.ramFlash - dt);
    if (u.slash > 0) u.slash = Math.max(0, u.slash - dt);
    if (u.hurt > 0) u.hurt = Math.max(0, u.hurt - dt);

    if (u.kind === 'worker') {
      u.working = false;
      if (u.task === 'move') {
        const dx = u.tx - u.x;
        const dy = u.ty - u.y;
        const d = Math.hypot(dx, dy);
        if (d > 6) { u.x += (dx / d) * u.speed * dt; u.y += (dy / d) * u.speed * dt; }
        else u.task = 'idle';
      } else if (u.task === 'build') {
        const b = sideState.buildings.find(bb => bb.id === u.buildId);
        if (!b || (b.built >= 100 && b.hp >= b.maxHp)) {
          u.task = u.res === 'wood' ? 'chop' : 'mine';
          u.taskState = 'toNode';
        } else {
          const d = Math.hypot(b.x - u.x, b.y - u.y);
          if (d > 18) {
            u.x += ((b.x - u.x) / d) * u.speed * dt;
            u.y += ((b.y - u.y) / d) * u.speed * dt;
          } else {
            u.working = true;
            u.facing = b.x >= u.x ? 1 : -1;
            if (b.built < 100) {
              b.built = Math.min(100, b.built + 36 * dt);
              b.hp = Math.min(b.maxHp, b.hp + (b.maxHp * 0.65 / 2.6) * dt);
            } else {
              b.hp = Math.min(b.maxHp, b.hp + 22 * dt);
            }
          }
        }
      } else if (u.task === 'mine' || u.task === 'chop') {
        const dropX = townHall ? townHall.x : (sideState.side === 'p1' ? 220 : 554);
        const dropY = townHall ? townHall.y : 124;
        if (u.taskState === 'toNode') {
          const node = u.task === 'mine'
            ? world.mines.find(m => m.id === u.mineId && m.gold > 0) || world.mines.find(m => m.gold > 0)
            : world.trees.find(tr => tr.id === u.treeId && tr.wood > 0) || world.trees.find(tr => tr.wood > 0);
          if (!node) {
            u.task = u.task === 'mine' ? 'chop' : 'mine';
            u.res = u.task === 'mine' ? 'gold' : 'wood';
            continue;
          }
          if (u.task === 'mine') u.mineId = node.id;
          else u.treeId = node.id;
          const d = Math.hypot(node.x - u.x, node.y - u.y);
          if (d > 12) {
            u.x += ((node.x - u.x) / d) * u.speed * dt;
            u.y += ((node.y - u.y) / d) * u.speed * dt;
          } else {
            u.working = true;
            u.facing = node.x >= u.x ? 1 : -1;
            u.timer += dt;
            if (u.timer >= 0.72) {
              u.timer = 0;
              u.cargo = u.task === 'mine' ? 14 : 11;
              if (u.task === 'mine') node.gold = Math.max(0, node.gold - u.cargo);
              else node.wood = Math.max(0, node.wood - u.cargo);
              u.taskState = 'toBase';
            }
          }
        } else {
          const d = Math.hypot(dropX - u.x, dropY - u.y);
          if (d > 14) {
            u.x += ((dropX - u.x) / d) * u.speed * dt;
            u.y += ((dropY - u.y) / d) * u.speed * dt;
          } else {
            if (u.res === 'gold') sideState.gold = Math.min(999, sideState.gold + u.cargo);
            else sideState.wood = Math.min(999, sideState.wood + u.cargo);
            u.cargo = 0;
            u.taskState = 'toNode';
          }
        }
      }
      if (isSal) steerOutOfSalamisIslands(u, 7);
      const wdx = u.x - prevX;
      const wdy = u.y - prevY;
      const wd = Math.hypot(wdx, wdy);
      if (Math.abs(wdx) > 0.12) u.facing = wdx >= 0 ? 1 : -1;
      if (wd > 0.12) u.heading = Math.atan2(wdy, wdx);
      u.moving = wd > 0.12;
      if (u.moving) u.walkPhase = (u.walkPhase || 0) + wd * 0.45;
      continue;
    }

    // Mjuk separation mellan stridsenheter / krigsskepp
    const sepDist = isSal ? 16 : 13;
    for (let j = 0; j < sideState.units.length; j++) {
      if (i === j || sideState.units[j].kind === 'worker') continue;
      const o = sideState.units[j];
      const sdx = u.x - o.x;
      const sdy = u.y - o.y;
      const sd = Math.hypot(sdx, sdy);
      if (sd > 0.1 && sd < sepDist) {
        u.x += (sdx / sd) * 28 * dt;
        u.y += (sdy / sd) * 28 * dt;
      }
    }
    u.x = Math.max(192, Math.min(580, u.x));
    u.y = Math.max(46, Math.min(200, u.y));

    const speedMul = (sideState.bloodlust > 0 ? 1.38 : 1.0) * (heroPresent && u.kind !== 'hero' ? 1.12 : 1.0);
    const cdMul = (sideState.bloodlust > 0 ? 0.58 : 1.0) * (heroPresent && u.kind !== 'hero' ? 0.85 : 1.0);

    let targetUnit = u.order === 'focusEnemy' ? enemyState.units.find(e => e.id === u.focusId) : null;
    let targetBldg = u.order === 'focusBldg' ? enemyState.buildings.find(b => b.id === u.focusId) : null;
    if (u.order !== 'move') {
      let bestD = 9999;
      if (!targetUnit) {
        for (const en of enemyState.units) {
          const d = Math.hypot(en.x - u.x, en.y - u.y);
          if (d < bestD && d <= (u.order === 'guard' ? 96 : 118)) {
            bestD = d;
            targetUnit = en;
          }
        }
      }
      if (!targetUnit && !targetBldg) {
        let bd = 9999;
        for (const eb of enemyState.buildings) {
          const d = Math.hypot(eb.x - u.x, eb.y - u.y);
          if (d < bd && d <= 102) {
            bd = d;
            targetBldg = eb;
          }
        }
      }
    }

    const activeTarget = targetUnit || targetBldg;
    if (activeTarget) {
      const d = Math.hypot(activeTarget.x - u.x, activeTarget.y - u.y);
      const hitRange = targetBldg ? (u.range + 12) : u.range;
      if (Math.abs(activeTarget.x - u.x) > 1) u.facing = activeTarget.x >= u.x ? 1 : -1;
      if (isSal) u.heading = Math.atan2(activeTarget.y - u.y, activeTarget.x - u.x);
      if (d > hitRange) {
        u.x += ((activeTarget.x - u.x) / d) * u.speed * speedMul * dt;
        u.y += ((activeTarget.y - u.y) / d) * u.speed * speedMul * dt;
      } else if (u.cd <= 0) {
        u.cd = 0.72 * cdMul;
        u.slash = 0.22;
        if (u.range > 40) {
          world.arrows.push({
            ownerSide: sideState.side,
            fire: isSal,
            x: u.x,
            y: u.y - 2,
            vx: ((activeTarget.x - u.x) / Math.max(1, d)) * 240,
            vy: ((activeTarget.y - u.y) / Math.max(1, d)) * 240,
            dmg: u.dmg
          });
        } else {
          let effDmg = Math.max(4, u.dmg - (targetUnit ? (targetUnit.armor || 0) : 0));
          if (isSal && (u.ramCd || 0) <= 0 && targetUnit) {
            u.ramCd = 4.2;
            u.ramFlash = 0.35;
            effDmg = Math.round(effDmg * 1.45);
            const nd = Math.max(1, d);
            targetUnit.x = Math.max(194, Math.min(572, targetUnit.x + ((targetUnit.x - u.x) / nd) * 8));
            targetUnit.y = Math.max(48, Math.min(198, targetUnit.y + ((targetUnit.y - u.y) / nd) * 8));
            steerOutOfSalamisIslands(targetUnit, 9);
            addPopup(world, 'both', Math.max(220, Math.min(550, activeTarget.x)), Math.max(58, activeTarget.y - 12), '💥 RAMMAD!', '#bae6fd', 0.75);
          }
          activeTarget.hp -= effDmg;
          if (targetUnit) targetUnit.hurt = 0.14;
        }
      }
    } else {
      const dx = u.tx - u.x;
      const dy = u.ty - u.y;
      const d = Math.hypot(dx, dy);
      if (d > 10) {
        u.x += (dx / d) * u.speed * speedMul * dt;
        u.y += (dy / d) * u.speed * speedMul * dt;
      } else if (u.order === 'move') {
        u.order = 'guard';
      }
    }

    if (isSal) steerOutOfSalamisIslands(u, 9);
    const adx = u.x - prevX;
    const ady = u.y - prevY;
    const ad = Math.hypot(adx, ady);
    if (!activeTarget && Math.abs(adx) > 0.12) u.facing = adx >= 0 ? 1 : -1;
    if (!activeTarget && ad > 0.12) u.heading = Math.atan2(ady, adx);
    u.moving = ad > 0.12;
    if (u.moving) u.walkPhase = (u.walkPhase || 0) + ad * 0.42;
  }
}

function stepChallengeWorld(ch, dt) {
  const world = ch.world;
  if (!world) return;

  if (ch.status === 'countdown') {
    if (Date.now() >= ch.countdownUntil) {
      ch.status = 'playing';
      ch.startedAt = Date.now();
      ch.updatedAt = Date.now();
    }
    return;
  }
  if (ch.status !== 'playing') return;

  world.elapsed += dt;
  world.popups = world.popups.filter(p => { p.y -= 20 * dt; p.life -= dt; return p.life > 0; });
  world.corpses = world.corpses.filter(c => { c.life -= dt; return c.life > 0; });

  if (ch.aiSide === 'p1' || ch.aiSide === 'p2') {
    stepSideAi(ch, ch.aiSide, dt);
  }

  stepSideSimulation(world, world.p1, world.p2, dt);
  stepSideSimulation(world, world.p2, world.p1, dt);

  // Pilar & projektilkollisioner
  const nextArrows = [];
  for (const ar of world.arrows) {
    ar.x += ar.vx * dt;
    ar.y += ar.vy * dt;
    if (ar.x < 184 || ar.x > 590 || ar.y < 38 || ar.y > 208) continue;
    const targetSide = ar.ownerSide === 'p1' ? world.p2 : world.p1;
    let hit = false;
    for (const en of targetSide.units) {
      if (Math.hypot(en.x - ar.x, en.y - ar.y) <= 13) {
        en.hp -= Math.max(3, ar.dmg - (en.armor || 0));
        en.hurt = 0.14;
        hit = true;
        break;
      }
    }
    if (!hit) {
      for (const eb of targetSide.buildings) {
        if (Math.hypot(eb.x - ar.x, eb.y - ar.y) <= 18) {
          eb.hp -= ar.dmg;
          hit = true;
          break;
        }
      }
    }
    if (!hit) nextArrows.push(ar);
  }
  world.arrows = nextArrows;

  // Dödsfall & nyckelord
  world.p1.units = world.p1.units.filter(u => {
    if (u.hp <= 0) {
      world.corpses.push({ x: u.x, y: u.y, facing: u.facing || 1, side: 'p1', kind: u.kind, life: 2.0 });
      awardKillKeyword(world.p2, u, world);
      return false;
    }
    return true;
  });
  world.p2.units = world.p2.units.filter(u => {
    if (u.hp <= 0) {
      world.corpses.push({ x: u.x, y: u.y, facing: u.facing || -1, side: 'p2', kind: u.kind, life: 2.0 });
      awardKillKeyword(world.p1, u, world);
      return false;
    }
    return true;
  });

  // Raserade byggnader
  world.p1.buildings = world.p1.buildings.filter(b => {
    if (b.hp <= 0) {
      world.p2.gold = Math.min(999, world.p2.gold + 30);
      world.p2.buildingsDestroyed += 1;
      addPopup(world, 'both', Math.max(220, Math.min(550, b.x)), Math.max(66, b.y - 12), `💥 ${b.name} föll!`, '#fca5a5', 1.2);
      return false;
    }
    return true;
  });
  world.p2.buildings = world.p2.buildings.filter(b => {
    if (b.hp <= 0) {
      world.p1.gold = Math.min(999, world.p1.gold + 30);
      world.p1.buildingsDestroyed += 1;
      addPopup(world, 'both', Math.max(220, Math.min(550, b.x)), Math.max(66, b.y - 12), `💥 ${b.name} föll!`, '#fde047', 1.2);
      return false;
    }
    return true;
  });

  updateSideFog(world.p1);
  updateSideFog(world.p2);

  const p1Th = world.p1.buildings.find(b => b.kind === 'townhall');
  const p2Th = world.p2.buildings.find(b => b.kind === 'townhall');
  if (!p1Th || !p2Th || world.p1.buildings.length === 0 || world.p2.buildings.length === 0) {
    const gcfg = getGameCfg(ch.gameType || world.gameType);
    ch.status = 'finished';
    ch.finishedAt = Date.now();
    if (!p2Th || world.p2.buildings.length === 0) {
      ch.winner = 'p1';
      ch.winReason = `${ch.p1Name} krossade motståndarens högkvarter!`;
      gcfg.kws.forEach(k => { if (!world.p1.unlockedKws.includes(k)) world.p1.unlockedKws.push(k); });
    } else {
      ch.winner = 'p2';
      ch.winReason = `${ch.p2Name || gcfg.p2DefaultName} krossade ${gcfg.p1BaseLostName}!`;
      gcfg.kws.forEach(k => { if (!world.p2.unlockedKws.includes(k)) world.p2.unlockedKws.push(k); });
    }
    ch.updatedAt = Date.now();
    persistChallengesToDisk();
  }
}

function serializeSideUnits(units) {
  return units.map(u => ({
    id: u.id,
    kind: u.kind,
    name: u.name,
    icon: u.icon,
    x: Math.round(u.x * 10) / 10,
    y: Math.round(u.y * 10) / 10,
    hp: Math.ceil(u.hp),
    maxHp: u.maxHp,
    supply: u.supply || 1,
    facing: u.facing || 1,
    heading: typeof u.heading === 'number' ? Math.round(u.heading * 1000) / 1000 : (u.facing < 0 ? Math.PI : 0),
    ramFlash: Math.round((u.ramFlash || 0) * 100) / 100,
    moving: Boolean(u.moving),
    walkPhase: Math.round((u.walkPhase || 0) * 100) / 100,
    slash: Math.round((u.slash || 0) * 100) / 100,
    hurt: Math.round((u.hurt || 0) * 100) / 100,
    working: Boolean(u.working),
    cargo: u.cargo || 0,
    res: u.res || 'gold'
  }));
}

function serializeSideBuildings(buildings) {
  return buildings.map(b => ({
    id: b.id,
    kind: b.kind,
    name: b.name,
    icon: b.icon,
    x: b.x,
    y: b.y,
    hp: Math.ceil(b.hp),
    maxHp: b.maxHp,
    built: Math.round(b.built),
    supply: b.supply || 0,
    queue: (b.queue || []).map(q => ({
      kind: q.kind,
      supply: q.supply || 1,
      elapsed: Math.round(q.elapsed * 100) / 100,
      time: q.time
    }))
  }));
}

function buildSnapshotForRole(ch, role) {
  const world = ch.world;
  const now = Date.now();
  const isP1 = role === 'p1';
  const me = isP1 ? world.p1 : world.p2;
  const opp = isP1 ? world.p2 : world.p1;
  const p1Online = ch.aiSide === 'p1' || (now - (ch.p1LastSeen || 0) < 20000);
  const p2Online = ch.aiSide === 'p2' || (ch.p2Joined && (now - (ch.p2LastSeen || 0) < 20000));

  // Filtrera motståndarens enheter & byggnader enligt spelarens Fog of War
  const visibleEnemyUnits = opp.units.filter(u => getFogCell(me, u.x, u.y) === 2);
  const visibleEnemyBuildings = opp.buildings.filter(b => getFogCell(me, b.x, b.y) >= 1);

  return {
    challengeId: ch.id,
    gameType: ch.gameType || world.gameType || 'sparta',
    role,
    status: ch.status,
    countdownMs: ch.status === 'countdown' ? Math.max(0, ch.countdownUntil - now) : 0,
    elapsed: Math.round((world.elapsed || 0) * 10) / 10,
    winner: ch.winner,
    winReason: ch.winReason || '',
    aiSide: ch.aiSide || null,
    p1Name: ch.p1Name,
    p2Name: ch.p2Name || 'Väntar...',
    p1Online,
    p2Online,
    p2Joined: Boolean(ch.p2Joined),
    message: ch.message || '',
    fog: me.fog,
    mines: world.mines.map(m => ({ id: m.id, x: m.x, y: m.y, gold: m.gold, maxGold: m.maxGold, label: m.label })),
    trees: world.trees.map(tr => ({ id: tr.id, x: tr.x, y: tr.y, wood: tr.wood })),
    myPlayer: {
      side: me.side,
      name: me.name,
      gold: Math.floor(me.gold),
      wood: Math.floor(me.wood),
      weaponLv: me.weaponLv,
      armorLv: me.armorLv,
      bloodlust: Math.round(me.bloodlust * 10) / 10,
      kills: me.kills,
      buildingsDestroyed: me.buildingsDestroyed,
      unlockedKws: me.unlockedKws,
      buildings: serializeSideBuildings(me.buildings),
      units: serializeSideUnits(me.units)
    },
    enemyPlayer: {
      side: opp.side,
      name: opp.name,
      kills: opp.kills,
      buildingsDestroyed: opp.buildingsDestroyed,
      buildings: serializeSideBuildings(visibleEnemyBuildings),
      units: serializeSideUnits(visibleEnemyUnits)
    },
    arrows: world.arrows.map(a => ({
      fromEnemy: a.ownerSide !== me.side,
      fire: Boolean(a.fire),
      x: Math.round(a.x * 10) / 10,
      y: Math.round(a.y * 10) / 10,
      vx: Math.round(a.vx),
      vy: Math.round(a.vy)
    })),
    corpses: world.corpses
      .filter(c => getFogCell(me, c.x, c.y) >= 1)
      .map(c => ({ x: c.x, y: c.y, facing: c.facing, wasEnemy: c.side !== me.side, life: Math.round(c.life * 10) / 10 })),
    popups: world.popups
      .filter(p => p.side === 'both' || p.side === me.side)
      .map(p => ({ x: p.x, y: p.y, text: p.text, color: p.color, life: Math.round(p.life * 10) / 10 }))
  };
}

function broadcastChallengeState(ch) {
  if (!ch.clients || ch.clients.size === 0) return;
  const dead = [];
  for (const client of ch.clients) {
    try {
      const snap = buildSnapshotForRole(ch, client.role);
      client.res.write(`data: ${JSON.stringify(snap)}\n\n`);
    } catch (_err) {
      dead.push(client);
    }
  }
  for (const d of dead) ch.clients.delete(d);
}

// 15 Hz server-tick för aktiva PvP-dueller
setInterval(() => {
  const now = Date.now();
  for (const ch of challengesMap.values()) {
    const hasClients = ch.clients && ch.clients.size > 0;
    if ((ch.status === 'playing' || ch.status === 'countdown') && (hasClients || now - ch.updatedAt < 30000)) {
      const prevStatus = ch.status;
      stepChallengeWorld(ch, 1 / 15);
      if (hasClients || prevStatus !== ch.status) {
        broadcastChallengeState(ch);
      }
    }
  }
}, 66);

export function registerSpartaPvpRoutes(app, helpers) {
  const { getMailTransportConfig, isValidEmail, sanitizeHeader, escapeHtml, truncateStr, nodemailer } = helpers;

  function resolveRoleByToken(ch, token) {
    if (!token || typeof token !== 'string') return null;
    if (token === ch.p1Token) return 'p1';
    if (ch.p2Token && token === ch.p2Token) return 'p2';
    return null;
  }

  function createChallengeResponse(rawName, rawMessage, rawGameType) {
    const gcfg = getGameCfg(rawGameType);
    const fallbackName = gcfg.gameType === 'salamis'
      ? 'Salamis-amiral'
      : (gcfg.gameType === 'marathon' ? 'Marathon-utmanare' : 'Sparta-utmanare');
    const p1Name = truncateStr(String(rawName || fallbackName).replace(/[\r\n<>]/g, ' '), 40) || fallbackName;
    const message = truncateStr(String(rawMessage || '').replace(/[\r\n]/g, ' '), 240);
    const id = gcfg.idPrefix + crypto.randomBytes(5).toString('hex');
    const p1Token = crypto.randomBytes(16).toString('hex');

    const ch = {
      id,
      gameType: gcfg.gameType,
      p1Name,
      p2Name: '',
      p1Token,
      p2Token: null,
      p2Joined: false,
      status: 'waiting',
      countdownUntil: 0,
      startedAt: null,
      finishedAt: null,
      winner: null,
      winReason: '',
      aiSide: null,
      message,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      p1LastSeen: Date.now(),
      p2LastSeen: 0,
      world: createInitialMatchWorld(p1Name, gcfg.p2DefaultName, gcfg.gameType),
      clients: new Set()
    };

    challengesMap.set(id, ch);
    persistChallengesToDisk();

    return {
      ok: true,
      challengeId: id,
      gameType: gcfg.gameType,
      role: 'p1',
      playerToken: p1Token,
      state: buildSnapshotForRole(ch, 'p1')
    };
  }

  // Skapa ny 1v1-utmaning i Sparta/Marathon (Fråga 37/38) - POST + GET-reserv
  app.post('/api/sparta/challenges', (req, res) => {
    try {
      const body = req.body && typeof req.body === 'object' ? req.body : {};
      return res.json(createChallengeResponse(body.challengerName, body.message, body.gameType));
    } catch (err) {
      console.error('Sparta create error (POST):', err);
      return res.status(500).json({ ok: false, message: 'Serverfel vid skapande av utmaning.' });
    }
  });

  app.get('/api/sparta/challenges/create', (req, res) => {
    try {
      res.set('Cache-Control', 'no-cache, no-store, must-revalidate');
      return res.json(createChallengeResponse(req.query.challengerName, req.query.message, req.query.gameType));
    } catch (err) {
      console.error('Sparta create error (GET):', err);
      return res.status(500).json({ ok: false, message: 'Serverfel vid skapande av utmaning.' });
    }
  });

  // Hämta status/lobbyinfo för en utmaning
  app.get('/api/sparta/challenges/:id', (req, res) => {
    const ch = challengesMap.get(String(req.params.id || '').trim());
    if (!ch) {
      return res.status(404).json({ ok: false, message: 'Utmaningslänken hittades inte eller har gått ut.' });
    }
    const now = Date.now();
    res.set('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.json({
      ok: true,
      challengeId: ch.id,
      gameType: ch.gameType || ch.world?.gameType || 'sparta',
      p1Name: ch.p1Name,
      p2Name: ch.p2Name,
      p2Joined: Boolean(ch.p2Joined),
      status: ch.status,
      winner: ch.winner,
      winReason: ch.winReason,
      message: ch.message,
      p1Online: now - (ch.p1LastSeen || 0) < 20000,
      p2Online: ch.p2Joined && (now - (ch.p2LastSeen || 0) < 20000)
    });
  });

  function handleJoinChallenge(ch, params, res) {
    const existingRole = resolveRoleByToken(ch, params.playerToken);
    const resolvedGameType = ch.gameType || ch.world?.gameType || 'sparta';

    if (existingRole === 'p1') {
      ch.p1LastSeen = Date.now();
      return res.json({ ok: true, gameType: resolvedGameType, role: 'p1', playerToken: ch.p1Token, state: buildSnapshotForRole(ch, 'p1') });
    }
    if (existingRole === 'p2') {
      ch.p2LastSeen = Date.now();
      return res.json({ ok: true, gameType: resolvedGameType, role: 'p2', playerToken: ch.p2Token, state: buildSnapshotForRole(ch, 'p2') });
    }

    const gcfg = getGameCfg(resolvedGameType);
    const p2Name = truncateStr(String(params.playerName || gcfg.p2DefaultName).replace(/[\r\n<>]/g, ' '), 40) || gcfg.p2DefaultName;
    if (!ch.p2Joined) {
      ch.p2Joined = true;
      ch.p2Name = p2Name;
      ch.p2Token = crypto.randomBytes(16).toString('hex');
      ch.world.p2.name = p2Name;
      ch.p2LastSeen = Date.now();

      const p1RecentlyActive = Date.now() - (ch.p1LastSeen || 0) < 25000;
      if (ch.status === 'waiting' && p1RecentlyActive) {
        ch.aiSide = null;
        ch.status = 'countdown';
        ch.countdownUntil = Date.now() + 2500;
      } else if (ch.aiSide === 'p2') {
        // Om värden övade mot AI medan den väntade: starta riktig 1v1 direkt!
        ch.aiSide = null;
        ch.world = createInitialMatchWorld(ch.p1Name, p2Name, gcfg.gameType);
        ch.status = 'countdown';
        ch.countdownUntil = Date.now() + 2500;
      }
      ch.updatedAt = Date.now();
      persistChallengesToDisk();
      broadcastChallengeState(ch);
      return res.json({ ok: true, gameType: resolvedGameType, role: 'p2', playerToken: ch.p2Token, state: buildSnapshotForRole(ch, 'p2') });
    }

    // Om p2 redan anslutit tidigare och inte skickade token (t.ex. omladdning), tillåt återanslutning om gamla p2 varit inaktiv > 30s
    if (Date.now() - (ch.p2LastSeen || 0) > 30000) {
      ch.p2Name = p2Name;
      ch.world.p2.name = p2Name;
      ch.p2Token = crypto.randomBytes(16).toString('hex');
      ch.p2LastSeen = Date.now();
      ch.updatedAt = Date.now();
      persistChallengesToDisk();
      broadcastChallengeState(ch);
      return res.json({ ok: true, gameType: resolvedGameType, role: 'p2', playerToken: ch.p2Token, state: buildSnapshotForRole(ch, 'p2') });
    }

    return res.status(409).json({ ok: false, message: 'Den här utmaningen har redan två aktiva spelare.' });
  }

  // Gå med i en utmaning via länk (som motståndare p2, eller återanslut med token)
  app.post('/api/sparta/challenges/:id/join', (req, res) => {
    const ch = challengesMap.get(String(req.params.id || '').trim());
    if (!ch) {
      return res.status(404).json({ ok: false, message: 'Utmaningslänken hittades inte eller har gått ut.' });
    }
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    return handleJoinChallenge(ch, body, res);
  });

  app.get('/api/sparta/challenges/:id/join', (req, res) => {
    const ch = challengesMap.get(String(req.params.id || '').trim());
    if (!ch) {
      return res.status(404).json({ ok: false, message: 'Utmaningslänken hittades inte eller har gått ut.' });
    }
    res.set('Cache-Control', 'no-cache, no-store, must-revalidate');
    return handleJoinChallenge(ch, {
      playerName: req.query.playerName,
      playerToken: req.query.playerToken
    }, res);
  });

  // Realtidsström (SSE) för live 1v1-duellen
  app.get('/api/sparta/challenges/:id/stream', (req, res) => {
    const ch = challengesMap.get(String(req.params.id || '').trim());
    if (!ch) return res.status(404).end();
    const role = resolveRoleByToken(ch, String(req.query.token || ''));
    if (!role) return res.status(403).end();

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    if (typeof res.flushHeaders === 'function') res.flushHeaders();

    if (role === 'p1') ch.p1LastSeen = Date.now();
    else ch.p2LastSeen = Date.now();

    const client = { role, res };
    ch.clients.add(client);

    // Om p2 redan hade anslutit medan p1 kom tillbaka: starta matchen direkt om den väntar
    if (role === 'p1' && ch.p2Joined && ch.status === 'waiting' && (Date.now() - ch.p2LastSeen < 25000)) {
      ch.aiSide = null;
      ch.status = 'countdown';
      ch.countdownUntil = Date.now() + 2500;
    }

    res.write(`data: ${JSON.stringify(buildSnapshotForRole(ch, role))}\n\n`);
    broadcastChallengeState(ch);

    req.on('close', () => {
      ch.clients.delete(client);
    });
  });

  // Polling-reserv om SSE inte når fram
  app.get('/api/sparta/challenges/:id/state', (req, res) => {
    const ch = challengesMap.get(String(req.params.id || '').trim());
    if (!ch) return res.status(404).json({ ok: false, message: 'Utmaning saknas.' });
    const role = resolveRoleByToken(ch, String(req.query.token || ''));
    if (!role) return res.status(403).json({ ok: false, message: 'Ogiltig spelartoken.' });
    if (role === 'p1') ch.p1LastSeen = Date.now();
    else ch.p2LastSeen = Date.now();
    res.json({ ok: true, state: buildSnapshotForRole(ch, role) });
  });

  // Spelarorder i 1v1-matchen
  app.post('/api/sparta/challenges/:id/command', (req, res) => {
    const ch = challengesMap.get(String(req.params.id || '').trim());
    if (!ch) return res.status(404).json({ ok: false, message: 'Utmaningen hittades inte.' });
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const role = resolveRoleByToken(ch, body.playerToken);
    if (!role) return res.status(403).json({ ok: false, message: 'Ogiltig spelartoken.' });

    if (role === 'p1') ch.p1LastSeen = Date.now();
    else ch.p2LastSeen = Date.now();

    const result = applyCommand(ch, role, body);
    ch.updatedAt = Date.now();
    if (body.type !== 'heartbeat') {
      broadcastChallengeState(ch);
    }
    res.json({ ...result, state: buildSnapshotForRole(ch, role) });
  });

  // Skicka utmaning via e-post (med länk)
  app.post('/api/sparta/challenges/:id/invite', async (req, res) => {
    const ch = challengesMap.get(String(req.params.id || '').trim());
    if (!ch) return res.status(404).json({ ok: false, message: 'Utmaningen hittades inte.' });
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const toEmail = sanitizeHeader(body.toEmail || '');
    if (!isValidEmail(toEmail)) {
      return res.status(400).json({ ok: false, message: 'Ange en giltig e-postadress till din motståndare.' });
    }
    const challengerName = truncateStr(String(body.challengerName || ch.p1Name || 'En spelare').replace(/[\r\n<>]/g, ' '), 50);
    const customMsg = truncateStr(String(body.message || ch.message || '').replace(/[\r\n]/g, ' '), 240);
    const rawUrl = String(body.challengeUrl || '').trim();
    const safeUrl = /^https?:\/\/[^\s<>"]+$/i.test(rawUrl) ? rawUrl : '';
    if (!safeUrl) {
      return res.status(400).json({ ok: false, message: 'Ogiltig utmaningslänk.' });
    }

    const gcfg = getGameCfg(ch.gameType || ch.world?.gameType);
    const subject = `⚔️ ${challengerName} utmanar dig i ${gcfg.inviteSubjectLabel} – Historiespelet!`;
    const textLines = [
      `Hej!`,
      '',
      `${challengerName} utmanar dig på en riktig 1v1-duell i ${gcfg.inviteIntroName} i Historiespelet!`,
      customMsg ? `\nMeddelande från ${challengerName}: "${customMsg}"` : '',
      '',
      `Klicka på länken nedan för att gå direkt in i striden som motståndare:`,
      safeUrl,
      '',
      gcfg.inviteTips
    ].filter(l => l !== null);
    const textBody = textLines.join('\n');

    const htmlBody = `
      <div style="font-family:Verdana,Arial,sans-serif;max-width:640px;margin:0 auto;padding:20px;background:#0f172a;color:#f8fafc;border-radius:14px;border:2px solid ${gcfg.accentHex};">
        <div style="background:linear-gradient(135deg,#7f1d1d,#1e293b);padding:18px 20px;border-radius:10px;border-bottom:3px solid #fbbf24;margin-bottom:18px;">
          <h2 style="margin:0 0 6px 0;color:#fde68a;font-size:20px;">${gcfg.inviteHeading}</h2>
          <div style="font-size:14px;color:#e2e8f0;">${gcfg.questionLabel}</div>
        </div>
        <p style="font-size:15px;line-height:1.65;color:#f1f5f9;">
          <strong>${escapeHtml(challengerName)}</strong> utmanar dig på en direktsänd duell mot en riktig motståndare!
        </p>
        ${customMsg ? `
          <div style="margin:14px 0;padding:12px 14px;background:#1e293b;border-left:4px solid #fbbf24;border-radius:8px;font-size:14px;color:#fde68a;">
            "${escapeHtml(customMsg)}"
          </div>
        ` : ''}
        <div style="margin:22px 0;text-align:center;">
          <a href="${escapeHtml(safeUrl)}" style="display:inline-block;padding:13px 24px;background:linear-gradient(135deg,${gcfg.accentHex},#b45309);color:#ffffff;text-decoration:none;font-weight:700;font-size:15px;border-radius:10px;border:1px solid #fca5a5;">
            🛡️ Acceptera utmaningen &amp; spela nu
          </a>
        </div>
        <p style="font-size:13px;color:#94a3b8;line-height:1.6;">
          Fungerar inte knappen? Kopiera denna länk till webbläsaren:<br>
          <a href="${escapeHtml(safeUrl)}" style="color:#38bdf8;word-break:break-all;">${escapeHtml(safeUrl)}</a>
        </p>
      </div>
    `;

    const cfg = getMailTransportConfig();
    if (!cfg.configured) {
      return res.json({
        ok: true,
        sentViaServer: false,
        configured: false,
        subject,
        textBody,
        htmlBody
      });
    }

    try {
      if (cfg.provider === 'resend') {
        const resp = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${cfg.resendKey}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            from: cfg.from,
            to: [toEmail],
            subject,
            html: htmlBody,
            text: textBody
          })
        });
        if (!resp.ok) {
          const errText = await resp.text().catch(() => '');
          throw new Error(`Resend API ${resp.status}: ${errText.slice(0, 160)}`);
        }
      } else {
        const transporter = cfg.provider === 'gmail-smtp'
          ? nodemailer.createTransport({
              service: 'gmail',
              auth: { user: cfg.gmailUser, pass: cfg.gmailPass }
            })
          : nodemailer.createTransport({
              host: cfg.smtpHost,
              port: cfg.smtpPort,
              secure: cfg.smtpSecure,
              auth: { user: cfg.smtpUser, pass: cfg.smtpPass }
            });
        await transporter.sendMail({
          from: cfg.from,
          to: toEmail,
          subject,
          text: textBody,
          html: htmlBody
        });
      }
      return res.json({ ok: true, sentViaServer: true, configured: true });
    } catch (err) {
      return res.json({
        ok: true,
        sentViaServer: false,
        configured: true,
        serverError: err && err.message ? err.message : 'Kunde inte skicka via servern',
        subject,
        textBody,
        htmlBody
      });
    }
  });
}
