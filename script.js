"use strict";

const canvas = document.getElementById("game");
const context = canvas.getContext("2d");

const ui = {
  stability: document.getElementById("stability"),
  coins: document.getElementById("coins"),
  medals: document.getElementById("medals"),
  wave: document.getElementById("wave"),
  score: document.getElementById("score"),
  towerbar: document.getElementById("towerbar"),
  startWave: document.getElementById("startWave"),
  refineryButton: document.getElementById("refineryButton"),
  deleteButton: document.getElementById("deleteButton"),
  speedToggle: document.getElementById("speedToggle"),
  baseButton: document.getElementById("baseButton"),
  mainMenu: document.getElementById("mainMenu"),
  modeList: document.getElementById("modeList"),
  difficultyList: document.getElementById("difficultyList"),
  selectedMapKicker: document.getElementById("selectedMapKicker"),
  selectedMapName: document.getElementById("selectedMapName"),
  selectedMapReward: document.getElementById("selectedMapReward"),
  playButton: document.getElementById("playButton"),
  arsenalButton: document.getElementById("arsenalButton"),
  arsenalScreen: document.getElementById("arsenalScreen"),
  arsenalGrid: document.getElementById("arsenalGrid"),
  backToMenuButton: document.getElementById("backToMenuButton"),
  perkModal: document.getElementById("perkModal"),
  perkTitle: document.getElementById("perkTitle"),
  perkChoices: document.getElementById("perkChoices"),
  towerInspector: document.getElementById("towerInspector"),
  runResult: document.getElementById("runResult"),
  resultKicker: document.getElementById("resultKicker"),
  resultTitle: document.getElementById("resultTitle"),
  resultText: document.getElementById("resultText"),
  resultMenuButton: document.getElementById("resultMenuButton"),
  resultReplayButton: document.getElementById("resultReplayButton"),
  campaignScreen: document.getElementById("campaignScreen"),
  campaignTitle: document.getElementById("campaignTitle"),
  campaignMap: document.getElementById("campaignMap"),
  campaignKicker: document.getElementById("campaignKicker"),
  campaignMapName: document.getElementById("campaignMapName"),
  campaignMapText: document.getElementById("campaignMapText"),
  campaignStartButton: document.getElementById("campaignStartButton"),
  campaignArsenalButton: document.getElementById("campaignArsenalButton"),
  campaignBackButton: document.getElementById("campaignBackButton"),
  storyModal: document.getElementById("storyModal"),
  storyText: document.getElementById("storyText"),
  storyStartButton: document.getElementById("storyStartButton"),
  storySkipButton: document.getElementById("storySkipButton")
};

const WORLD = { width: 1280, height: 780 };
const STORAGE_KEY = "cityflow-td-profile-v2";
const palette = {
  ground: "#0d1924",
  groundGrid: "rgba(105,170,215,0.075)",
  road: "#1e2d3b",
  roadSide: "#101925",
  roadMark: "rgba(255,185,72,0.88)",
  coral: "#f39752",
  buildingShadow: "rgba(2,8,14,0.56)",
  towerStroke: "#f6e1bd",
  range: "rgba(90,167,216,0.12)",
  invalid: "#d95f63"
};
const path = [
  { x: -80, y: 410 },
  { x: 140, y: 410 },
  { x: 230, y: 310 },
  { x: 365, y: 310 },
  { x: 470, y: 470 },
  { x: 650, y: 470 },
  { x: 760, y: 275 },
  { x: 910, y: 275 },
  { x: 1025, y: 500 },
  { x: 1360, y: 500 }
];

const buildingDefinitions = [
  { id: "hab-01", x: 74, y: 212, width: 128, height: 92, levels: 2, rangeBonus: 1.1, sideColor: "#3d4b50", topColor: "#566873" },
  { id: "relay-02", x: 286, y: 134, width: 102, height: 114, levels: 3, rangeBonus: 1.16, sideColor: "#504552", topColor: "#725f70" },
  { id: "bastion-04", x: 542, y: 214, width: 132, height: 94, levels: 2, rangeBonus: 1.12, sideColor: "#3c4d5d", topColor: "#566b7d" },
  { id: "towerblock-05", x: 754, y: 92, width: 122, height: 112, levels: 3, rangeBonus: 1.18, sideColor: "#514a44", topColor: "#736755" },
  { id: "green-09", x: 1048, y: 584, width: 148, height: 92, levels: 2, rangeBonus: 1.11, sideColor: "#424e47", topColor: "#607060" },
  { id: "ruin-01", x: 152, y: 542, width: 124, height: 82, levels: 1, rangeBonus: 1, ruined: true, sideColor: "#464653", topColor: "#665b64" },
  { id: "ruin-02", x: 600, y: 582, width: 142, height: 78, levels: 1, rangeBonus: 1, ruined: true, sideColor: "#45414d", topColor: "#625764" }
];

const battleThemeDefinitions = {
  harbor: { ground0: "#202632", ground1: "#252a35", ground2: "#302b36", grid: "rgba(242,188,100,0.034)", road: "#3f4656", roadSide: "#2b303c", roadMark: "rgba(242,188,100,0.62)", warm: "rgba(243,151,82,0.065)", cool: "rgba(137,185,242,0.045)" },
  factory: { ground0: "#202b29", ground1: "#26302d", ground2: "#33302d", grid: "rgba(155,215,182,0.034)", road: "#465044", roadSide: "#29342f", roadMark: "rgba(155,215,182,0.58)", warm: "rgba(242,188,100,0.06)", cool: "rgba(96,210,174,0.06)" },
  urban: { ground0: "#222733", ground1: "#282d3a", ground2: "#342d3a", grid: "rgba(246,225,189,0.028)", road: "#4e5363", roadSide: "#2d3240", roadMark: "rgba(242,188,100,0.56)", warm: "rgba(243,151,82,0.05)", cool: "rgba(137,185,242,0.052)" },
  frozen: { ground0: "#1f2b34", ground1: "#253441", ground2: "#2e3744", grid: "rgba(173,199,207,0.04)", road: "#465869", roadSide: "#283642", roadMark: "rgba(191,233,242,0.62)", warm: "rgba(242,188,100,0.035)", cool: "rgba(191,233,242,0.11)" },
  convoy: { ground0: "#29272d", ground1: "#322d33", ground2: "#3a3036", grid: "rgba(243,151,82,0.034)", road: "#514957", roadSide: "#312c36", roadMark: "rgba(243,151,82,0.64)", warm: "rgba(243,151,82,0.09)", cool: "rgba(161,115,148,0.05)" },
  energy: { ground0: "#24263a", ground1: "#2c2d45", ground2: "#302b44", grid: "rgba(197,185,255,0.038)", road: "#46446a", roadSide: "#2b2a45", roadMark: "rgba(197,185,255,0.65)", warm: "rgba(242,188,100,0.045)", cool: "rgba(144,130,216,0.11)" },
  corrupted: { ground0: "#281f29", ground1: "#302632", ground2: "#3c2935", grid: "rgba(217,95,99,0.038)", road: "#51404f", roadSide: "#352a35", roadMark: "rgba(217,95,99,0.62)", warm: "rgba(217,95,99,0.12)", cool: "rgba(96,210,174,0.035)" },
  orbital: { ground0: "#1f2530", ground1: "#252b37", ground2: "#2b2937", grid: "rgba(242,188,100,0.028)", road: "#4a5060", roadSide: "#262c37", roadMark: "rgba(246,225,189,0.6)", warm: "rgba(242,188,100,0.055)", cool: "rgba(137,185,242,0.075)" },
  final: { ground0: "#211f29", ground1: "#292532", ground2: "#382834", grid: "rgba(217,95,99,0.04)", road: "#4c4258", roadSide: "#2c2734", roadMark: "rgba(243,151,82,0.66)", warm: "rgba(217,95,99,0.13)", cool: "rgba(242,188,100,0.04)" }
};

const mapDefinitions = [
  {
    id: "harbor",
    name: "Old Harbor Loop",
    wavesToWin: 8,
    difficulty: 1,
    medalReward: 5,
    type: "Defense Point",
    biome: "Harbor Ruins",
    battleTheme: "harbor",
    risk: "Low",
    reward: "5 medals, first safe biomass route",
    terrain: "Harbor ruins at the lower edge of the last free region.",
    threats: "Rush cars, cargo vans, first convoy boss.",
    planetX: 12,
    planetY: 82,
    links: ["refinerySite", "midtown"]
  },
  {
    id: "refinerySite",
    name: "First Refinery Site",
    wavesToWin: 8,
    difficulty: 1.08,
    medalReward: 6,
    type: "Factory Site",
    biome: "Industrial Wasteworks",
    battleTheme: "factory",
    risk: "Low",
    reward: "6 medals, refinery upgrade route",
    terrain: "Collapsed waste-processing district with clean build pads.",
    threats: "Light rush waves and slow armored harvesters.",
    planetX: 24,
    planetY: 70,
    links: ["harbor", "factoryPermit", "frozenUnderpass"]
  },
  {
    id: "midtown",
    name: "Midtown Switchback",
    wavesToWin: 10,
    difficulty: 1.18,
    medalReward: 8,
    type: "Research Ruins",
    biome: "Ruined Megacity",
    battleTheme: "urban",
    risk: "Medium",
    reward: "8 medals, sniper research lead",
    terrain: "Broken midtown switchbacks with long firing angles.",
    threats: "Courier swarms, breakers, armored vans.",
    planetX: 30,
    planetY: 58,
    links: ["harbor", "convoyBoss", "sniperRuins"]
  },
  {
    id: "frozenUnderpass",
    name: "Frozen Underpass",
    wavesToWin: 9,
    difficulty: 1.22,
    medalReward: 8,
    type: "Control Route",
    biome: "Frozen Transit",
    battleTheme: "frozen",
    risk: "Medium",
    reward: "8 medals, frost branch pressure test",
    terrain: "Cold transit tunnels where enemy engines lose traction.",
    threats: "Fast couriers, long packs and shielded vans.",
    planetX: 36,
    planetY: 76,
    links: ["refinerySite", "bioNest", "factoryPermit"]
  },
  {
    id: "factoryPermit",
    name: "Factory Permit Station",
    wavesToWin: 10,
    difficulty: 1.28,
    medalReward: 10,
    type: "Factory Site",
    biome: "Deep Infrastructure",
    battleTheme: "factory",
    risk: "Medium",
    reward: "10 medals, Factory Permit priority",
    terrain: "Old license bunker with intact refinery schematics.",
    threats: "Medium armor columns and timed courier bursts.",
    planetX: 44,
    planetY: 62,
    links: ["refinerySite", "frozenUnderpass", "teslaSubstation", "brokenDistrict"]
  },
  {
    id: "convoyBoss",
    name: "Convoy Boss I",
    wavesToWin: 11,
    difficulty: 1.34,
    medalReward: 12,
    type: "Boss Convoy",
    biome: "Military Causeway",
    battleTheme: "convoy",
    risk: "High",
    reward: "12 medals, boss salvage route",
    terrain: "A straight military causeway into occupied territory.",
    threats: "Heavy convoy boss escorted by dense rush cars.",
    planetX: 48,
    planetY: 44,
    links: ["midtown", "sniperRuins", "nightline"]
  },
  {
    id: "sniperRuins",
    name: "Sniper Ruins",
    wavesToWin: 10,
    difficulty: 1.42,
    medalReward: 12,
    type: "Research Ruins",
    biome: "High Observatory",
    battleTheme: "urban",
    risk: "High",
    reward: "12 medals, Sniper Rail priority",
    terrain: "A ruined observatory with long open approach lanes.",
    threats: "Breakers, vans and early boss pressure.",
    planetX: 60,
    planetY: 56,
    links: ["midtown", "convoyBoss", "orbitalRoad"]
  },
  {
    id: "teslaSubstation",
    name: "Tesla Substation",
    wavesToWin: 11,
    difficulty: 1.5,
    medalReward: 14,
    type: "Research Ruins",
    biome: "Energy Substation",
    battleTheme: "energy",
    risk: "High",
    reward: "14 medals, Tesla Relay priority",
    terrain: "An unstable energy junction with tight pack movement.",
    threats: "Dense courier groups, breakers and chain-friendly swarms.",
    planetX: 62,
    planetY: 34,
    links: ["factoryPermit", "nightline", "orbitalRoad"]
  },
  {
    id: "brokenDistrict",
    name: "Broken District Challenge",
    wavesToWin: 12,
    difficulty: 1.58,
    medalReward: 15,
    type: "Hazard Zone",
    biome: "Broken District",
    battleTheme: "corrupted",
    risk: "Very High",
    reward: "15 medals, rare commander draft seed",
    terrain: "Unstable streets with fewer clean build areas.",
    threats: "Mixed armor, fast packs and pressure from short lanes.",
    planetX: 54,
    planetY: 80,
    links: ["factoryPermit", "bioNest"]
  },
  {
    id: "nightline",
    name: "Nightline Express",
    wavesToWin: 12,
    difficulty: 1.66,
    medalReward: 16,
    type: "Defense Point",
    biome: "Night Transit",
    battleTheme: "orbital",
    risk: "Very High",
    reward: "16 medals, high-speed endless arena seed",
    terrain: "High-speed nightline corridor near enemy signal territory.",
    threats: "Dense rush waves, breakers, heavy convoy pressure.",
    planetX: 72,
    planetY: 26,
    links: ["convoyBoss", "teslaSubstation", "orbitalRoad"]
  },
  {
    id: "bioNest",
    name: "Biomass Nest Boss",
    wavesToWin: 13,
    difficulty: 1.76,
    medalReward: 18,
    type: "Boss Nest",
    biome: "Biomass Growth",
    battleTheme: "corrupted",
    risk: "Extreme",
    reward: "18 medals, biomass economy keystone route",
    terrain: "Enemy-grown biomass towers choke the lower approach.",
    threats: "Boss nest, regeneration packs and armored harvesters.",
    planetX: 72,
    planetY: 70,
    links: ["frozenUnderpass", "brokenDistrict", "finalGate"]
  },
  {
    id: "orbitalRoad",
    name: "Orbital Road",
    wavesToWin: 14,
    difficulty: 1.9,
    medalReward: 20,
    type: "Final Approach",
    biome: "Orbital Road",
    battleTheme: "orbital",
    risk: "Extreme",
    reward: "20 medals, final region access route",
    terrain: "A rising road toward the occupied orbital lift.",
    threats: "Elite convoys, couriers and long boss windows.",
    planetX: 82,
    planetY: 46,
    links: ["sniperRuins", "teslaSubstation", "nightline", "finalGate"]
  },
  {
    id: "finalGate",
    name: "Final Bastion Gate",
    wavesToWin: 15,
    difficulty: 2.05,
    medalReward: 25,
    type: "Story Gate",
    biome: "Black Horizon",
    battleTheme: "final",
    risk: "Apocalyptic",
    reward: "25 medals, campaign finale path",
    terrain: "The last gate before the enemy planetary command spine.",
    threats: "Boss chain, elite armor and overwhelming rush support.",
    planetX: 92,
    planetY: 58,
    links: ["bioNest", "orbitalRoad"]
  }
];

const difficultyDefinitions = [
  {
    id: "survivor",
    name: "Survivor",
    multiplier: 1,
    unlockAt: 0,
    reward: "Frost Tower enters Endless drafts.",
    endlessUnlock: "frost"
  },
  {
    id: "veteran",
    name: "Veteran",
    multiplier: 1.22,
    unlockAt: 1,
    reward: "Sniper Rail enters Endless drafts.",
    endlessUnlock: "sniper"
  },
  {
    id: "apocalypse",
    name: "Apocalypse",
    multiplier: 1.5,
    unlockAt: 2,
    reward: "Tesla Relay enters Endless drafts.",
    endlessUnlock: "tesla"
  }
];

const modeDefinitions = [
  {
    id: "campaign",
    name: "Campaign",
    text: "Planet campaign. Arsenal upgrades, medals, bosses and permanent technology unlocks."
  },
  {
    id: "endless",
    name: "Endless Rating",
    text: "Survival formats with ranked fair rules or free Arsenal-enabled runs."
  }
];

const endlessVariantDefinitions = [
  {
    id: "ranked",
    name: "Ranked",
    text: "No Arsenal. Fair leaderboard rules.",
    scoreKey: "bestEndlessRankedScore"
  },
  {
    id: "casual",
    name: "No Rating",
    text: "Arsenal enabled. Free survival sandbox.",
    scoreKey: "bestEndlessCasualScore"
  }
];

const towerDefinitions = {
  plasma: {
    id: "plasma",
    name: "Plasma Cannon",
    slot: "1",
    role: "Core DPS",
    cost: 52,
    color: "#5aa7d8",
    topColor: "#9fd7ff",
    bodyColor: "#3f5366",
    barrelColor: "#b8e4ff",
    projectileColor: "#75cfff",
    range: 142,
    fireRate: 0.52,
    damage: 13,
    effect: "direct",
    style: "plasma",
    barrels: [
      { side: -4, forward: 7, length: 39, width: 7 },
      { side: 4, forward: 7, length: 39, width: 7 }
    ],
    description: "Two barrels alternate shots. Cheap, flexible, not enough alone."
  },
  frost: {
    id: "frost",
    name: "Frost Tower",
    slot: "2",
    role: "Control",
    cost: 78,
    color: "#63d9ff",
    topColor: "#bfefff",
    bodyColor: "#283f52",
    barrelColor: "#d6e8ee",
    projectileColor: "#bfe9f2",
    range: 118,
    fireRate: 1.15,
    damage: 1.8,
    slow: 0.55,
    slowDuration: 0.72,
    effect: "auraSlow",
    style: "control",
    barrels: [
      { side: 0, forward: 0, length: 0, width: 0 }
    ],
    description: "Aura tower. Slows enemies around itself and chips armor."
  },
  sniper: {
    id: "sniper",
    name: "Sniper Rail",
    slot: "3",
    role: "Boss Killer",
    cost: 132,
    color: "#a17394",
    topColor: "#d6a9c0",
    bodyColor: "#5c4860",
    barrelColor: "#e9cadd",
    projectileColor: "#e9cadd",
    range: 245,
    fireRate: 1.85,
    damage: 86,
    effect: "direct",
    style: "sniper",
    barrels: [
      { side: 0, forward: 18, length: 62, width: 10 }
    ],
    description: "One huge barrel. Expensive, slow, excellent vs heavy targets."
  },
  tesla: {
    id: "tesla",
    name: "Tesla Relay",
    slot: "4",
    role: "Chain",
    cost: 118,
    color: "#9082d8",
    topColor: "#c0b6ef",
    bodyColor: "#514b78",
    barrelColor: "#dcd4ff",
    projectileColor: "#c5b9ff",
    range: 165,
    fireRate: 1.1,
    damage: 18,
    chains: 4,
    effect: "chain",
    style: "tesla",
    barrels: [
      { side: 0, forward: 15, length: 39, width: 9 }
    ],
    description: "Unlocked in Arsenal. One charging core fires chain lightning."
  },
  refinery: {
    id: "refinery",
    name: "Bio Refinery",
    slot: "5",
    role: "Engineering",
    kind: "infrastructure",
    cost: 0,
    color: "#6aa889",
    topColor: "#9bd7b6",
    bodyColor: "#425b52",
    barrelColor: "#c8ead7",
    projectileColor: "#86ddc0",
    range: 0,
    fireRate: 0,
    damage: 0,
    effect: "refinery",
    style: "refinery",
    canPlaceOnRooftop: false,
    barrels: [],
    description: "Free engineering structure. Converts biomass into materials."
  }
};

const arsenalDefinitions = [
  { id: "plasmaCore", name: "Plasma Core", branch: "Core", type: "Start", unlocked: true, cost: 0, x: 50, y: 50, parents: [], text: "Starting city defense technology. Unlocks the central Plasma Cannon." },

  { id: "plasmaDamageI", name: "Hotter Plasma", branch: "Plasma", type: "Plasma Stat", cost: 3, x: 62, y: 46, parents: ["plasmaCore"], text: "Plasma Cannon damage +4." },
  { id: "plasmaDamageII", name: "Dense Bolts", branch: "Plasma", type: "Plasma Stat", cost: 6, x: 74, y: 43, parents: ["plasmaDamageI"], text: "Plasma Cannon damage +5 more." },
  { id: "plasmaPiercer", name: "Piercing Heat", branch: "Plasma", type: "Plasma Unique", cost: 9, x: 86, y: 40, parents: ["plasmaDamageII"], unlockAt: 1, text: "Every fourth Plasma shot deals bonus heat damage." },

  { id: "plasmaAlternator", name: "Alternating Barrels", branch: "Speed", type: "Plasma Stat", cost: 4, x: 62, y: 57, parents: ["plasmaCore"], text: "Plasma Cannon attack interval -10%." },
  { id: "rapidCapacitors", name: "Rapid Capacitors", branch: "Speed", type: "Plasma Stat", cost: 6, x: 74, y: 60, parents: ["plasmaAlternator"], text: "Plasma Cannon attack interval -10% more." },
  { id: "plasmaOverdrive", name: "Overdrive Cycle", branch: "Speed", type: "Plasma Keystone", cost: 10, x: 86, y: 63, parents: ["rapidCapacitors"], unlockAt: 2, text: "Plasma Cannon attack interval -12% and tower cost scaling hurts less." },

  { id: "cryoLattice", name: "Frost Tower", branch: "Frost", type: "Tower Unlock", cost: 5, x: 38, y: 40, parents: ["plasmaCore"], text: "Unlocks Frost Tower and increases its cold aura radius." },
  { id: "frostRadius", name: "Wider Vapor", branch: "Frost", type: "Frost Stat", cost: 5, x: 28, y: 33, parents: ["cryoLattice"], text: "Frost Tower range +10%." },
  { id: "frostDuration", name: "Long Chill", branch: "Frost", type: "Frost Stat", cost: 6, x: 18, y: 29, parents: ["frostRadius"], text: "Frost slow duration +25%." },
  { id: "darkAsphalt", name: "Dark Asphalt", branch: "Frost", type: "Frost Synergy", cost: 7, x: 28, y: 47, parents: ["cryoLattice"], text: "Slowed enemies take decay damage while controlled." },
  { id: "absoluteZero", name: "Absolute Zero", branch: "Frost", type: "Frost Keystone", cost: 11, x: 14, y: 43, parents: ["darkAsphalt"], unlockAt: 2, text: "Frost bursts become stronger and slow enemies more aggressively." },

  { id: "sniperRailUnlock", name: "Sniper Rail", branch: "Sniper", type: "Tower Unlock", cost: 7, x: 38, y: 64, parents: ["plasmaCore"], unlockAt: 1, text: "Unlocks the Sniper Rail, a single-barrel boss killer." },
  { id: "sniperCaliber", name: "Heavy Caliber", branch: "Sniper", type: "Sniper Stat", cost: 6, x: 28, y: 70, parents: ["sniperRailUnlock"], text: "Sniper Rail damage +18." },
  { id: "sniperReload", name: "Smooth Reload", branch: "Sniper", type: "Sniper Stat", cost: 7, x: 18, y: 76, parents: ["sniperCaliber"], text: "Sniper Rail reload time -14%." },
  { id: "sniperStabilizer", name: "Opening Lock", branch: "Sniper", type: "Sniper Unique", cost: 9, x: 10, y: 82, parents: ["sniperReload"], unlockAt: 2, text: "The first Sniper shot from each tower deals heavy bonus damage." },

  { id: "rangeOptics", name: "Range Optics", branch: "Utility", type: "Global Stat", cost: 5, x: 50, y: 34, parents: ["plasmaCore"], text: "All towers gain +8% range." },
  { id: "cityFunding", name: "City Funding", branch: "Utility", type: "Economy Stat", cost: 4, x: 50, y: 66, parents: ["plasmaCore"], text: "Tower construction costs are reduced between runs." },
  { id: "refineryFlow", name: "Refinery Flow", branch: "Utility", type: "Factory Stat", cost: 5, x: 40, y: 78, parents: ["cityFunding"], text: "Biomass Refinery converts biomass into materials 25% faster." },
  { id: "refineryPermit", name: "Factory Permit", branch: "Utility", type: "Factory Slot", cost: 6, x: 38, y: 88, parents: ["refineryFlow"], unlockAt: 1, text: "Allows one additional Biomass Refinery in campaign and Arsenal-enabled runs." },
  { id: "refineryCatalyst", name: "Bio Catalyst", branch: "Utility", type: "Factory Stat", cost: 7, x: 28, y: 86, parents: ["refineryFlow"], unlockAt: 1, text: "Biomass conversion produces 15% more materials." },
  { id: "bossSalvage", name: "Boss Salvage", branch: "Utility", type: "Economy Perk", cost: 8, x: 52, y: 86, parents: ["refineryFlow"], unlockAt: 2, text: "Boss kills grant extra medals and make retreating more profitable." },

  { id: "teslaRelay", name: "Tesla Relay", branch: "Tesla", type: "Tower Unlock", cost: 10, x: 62, y: 28, parents: ["rangeOptics"], unlockAt: 2, text: "Unlocks a single-core electric tower that chains through dense waves." },
  { id: "teslaCore", name: "Charged Core", branch: "Tesla", type: "Tesla Stat", cost: 7, x: 74, y: 24, parents: ["teslaRelay"], text: "Tesla Relay damage +5." },
  { id: "teslaChain", name: "Branching Arc", branch: "Tesla", type: "Tesla Stat", cost: 8, x: 86, y: 20, parents: ["teslaCore"], text: "Tesla Relay chains to one extra target." },
  { id: "stormNetwork", name: "Storm Network", branch: "Tesla", type: "Tesla Keystone", cost: 12, x: 94, y: 16, parents: ["teslaChain"], unlockAt: 3, text: "Tesla chains hit harder and reward high-density waves." },

  { id: "dronePadUnlock", name: "Drone Pad", branch: "Future", type: "Future Tower", cost: 9, x: 64, y: 86, parents: ["bossSalvage"], unlockAt: 3, future: true, text: "Future content hook: unlocks a map-wide drone tower branch." }
];

const enemyDefinitions = {
  rush: { radius: 10, hp: 42, speed: 105, reward: 8, color: "#c7785d", damage: 4 },
  van: { radius: 14, hp: 95, speed: 65, reward: 15, color: "#c89b58", damage: 8 },
  courier: { radius: 8, hp: 26, speed: 128, reward: 6, color: "#8f9ad6", damage: 3 },
  breaker: { radius: 12, hp: 72, speed: 82, reward: 12, color: "#7f889b", damage: 6 },
  convoy: { radius: 20, hp: 360, speed: 42, reward: 55, color: "#aa819c", damage: 18, boss: true }
};

function loadProfile() {
  const fallback = {
    medals: 0,
    completedMaps: 0,
    completedDifficulties: 0,
    completedDifficultyMaps: { survivor: 0 },
    currentCampaignNodeId: "harbor",
    bestEndlessRankedScore: 0,
    bestEndlessCasualScore: 0,
    purchased: {
      plasmaCore: true,
      plasmaAlternator: false,
      rapidCapacitors: false,
      plasmaDamageI: false,
      plasmaDamageII: false,
      plasmaPiercer: false,
      plasmaOverdrive: false,
      sniperRailUnlock: false,
      sniperCaliber: false,
      sniperReload: false,
      cryoLattice: false,
      frostRadius: false,
      frostDuration: false,
      absoluteZero: false,
      rangeOptics: false,
      dronePadUnlock: false,
      cityFunding: false,
      refineryFlow: false,
      refineryPermit: false,
      refineryCatalyst: false,
      sniperStabilizer: false,
      bossSalvage: false,
      darkAsphalt: false,
      teslaRelay: false,
      teslaCore: false,
      teslaChain: false,
      stormNetwork: false
    }
  };

  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return stored ? { ...fallback, ...stored, purchased: { ...fallback.purchased, ...stored.purchased } } : fallback;
  } catch {
    return fallback;
  }
}

function saveProfile() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
}

function hasUpgrade(id) {
  if (isRankedEndless() && state.screen !== "arsenal") {
    return id === "plasmaCore";
  }

  return id === "plasmaCore" || Boolean(profile.purchased[id]);
}

const profile = loadProfile();
profile.currentCampaignNodeId = profile.currentCampaignNodeId || "harbor";

const perkPool = [
  { name: "Plasma Timing", text: "Plasma Cannons fire 16% faster.", apply: state => state.modifiers.plasmaRate *= 0.84 },
  { name: "Deep Freeze", text: "Frost aura slow lasts 35% longer.", apply: state => state.modifiers.slowDuration *= 1.35 },
  { name: "Rail Tuning", text: "Sniper Rail gains +24 damage.", apply: state => state.modifiers.sniperDamage += 24 },
  { name: "City Grants", text: "Gain 90 materials immediately.", apply: state => state.coins += 90 },
  { name: "Compact Zoning", text: "Tower placement cost reduced by 12%.", apply: state => state.modifiers.cost *= 0.88 },
  { name: "Better Lenses", text: "All tower range increased by 12%.", apply: state => state.modifiers.range *= 1.12 },
  { name: "Calm Drivers", text: "Restore 14 Stability.", apply: state => state.stability = Math.min(100, state.stability + 14) },
  { name: "Bio-Harvest", text: "Enemies grant 22% more biomass.", apply: state => state.modifiers.rewards *= 1.22 },
  { name: "Rare: Factory Drop", text: "Endless draft. Gain +1 refinery slot for this run.", endlessOnly: true, rare: true, oncePerRun: true, apply: state => state.refineryCapacityBonus += 1 },
  { name: "District Combo", text: "Damage towers gain +9 damage after wave 6.", apply: state => state.modifiers.lateDamage += 9 }
];

const waves = [
  [{ type: "rush", count: 12, gap: 0.55 }],
  [{ type: "rush", count: 16, gap: 0.42 }, { type: "van", count: 3, gap: 1.1 }],
  [{ type: "courier", count: 24, gap: 0.28 }],
  [{ type: "rush", count: 20, gap: 0.35 }, { type: "breaker", count: 5, gap: 0.9 }],
  [{ type: "van", count: 12, gap: 0.58 }, { type: "courier", count: 18, gap: 0.24 }, { type: "convoy", count: 1, gap: 0.8 }],
  [{ type: "breaker", count: 12, gap: 0.5 }, { type: "rush", count: 26, gap: 0.28 }],
  [{ type: "van", count: 20, gap: 0.42 }, { type: "courier", count: 30, gap: 0.18 }],
  [{ type: "breaker", count: 18, gap: 0.36 }, { type: "rush", count: 36, gap: 0.22 }]
];

const state = {
  stability: 100,
  coins: 140,
  biomass: 0,
  medals: 0,
  score: 0,
  screen: "menu",
  runMode: "campaign",
  endlessVariantId: "ranked",
  selectedDifficultyId: "survivor",
  selectedMapId: "harbor",
  currentCampaignNodeId: profile.currentCampaignNodeId,
  campaignBriefingOpen: false,
  arsenalReturnScreen: "menu",
  wave: 0,
  selectedTowerId: "plasma",
  deleteMode: false,
  inspectorTimer: 0,
  paused: false,
  baseOverlayOpen: false,
  refineryCapacityBonus: 0,
  runPerks: {},
  speed: 1,
  runningWave: false,
  placementGhost: { x: 0, y: 0, visible: false },
  towers: [],
  enemies: [],
  projectiles: [],
  spawnQueue: [],
  spawnTimer: 0,
  autoStartTimer: 0,
  purchaseCounts: {},
  runUnlockedTowers: { plasma: true },
  selectedPlacedTower: null,
  runEnded: false,
  arsenalCamera: {
    x: 0,
    y: 0,
    zoom: 0.78,
    dragging: false,
    dragStartX: 0,
    dragStartY: 0,
    originX: 0,
    originY: 0,
    fitted: false
  },
  campaignCamera: {
    x: 0,
    y: 0,
    zoom: 1,
    dragging: false,
    dragStartX: 0,
    dragStartY: 0,
    originX: 0,
    originY: 0,
    fitted: false
  },
  modifiers: {
    range: 1,
    cost: 1,
    rewards: 1,
    plasmaRate: 1,
    slowDuration: 1,
    chainDamage: 0,
    sniperDamage: 0,
    lateDamage: 0,
    refineryRate: 1,
    refineryYield: 1
  }
};

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function hexToRgba(hex, alpha) {
  const value = hex.replace("#", "");
  const red = parseInt(value.slice(0, 2), 16);
  const green = parseInt(value.slice(2, 4), 16);
  const blue = parseInt(value.slice(4, 6), 16);
  return `rgba(${red},${green},${blue},${alpha})`;
}

const segments = path.slice(0, -1).map((point, index) => {
  const next = path[index + 1];
  return { from: point, to: next, length: distance(point, next) };
});

const pathLength = segments.reduce((sum, segment) => sum + segment.length, 0);

function samplePath(progress) {
  let remaining = progress * pathLength;
  for (const segment of segments) {
    if (remaining <= segment.length) {
      const t = remaining / segment.length;
      return {
        x: lerp(segment.from.x, segment.to.x, t),
        y: lerp(segment.from.y, segment.to.y, t)
      };
    }
    remaining -= segment.length;
  }
  return path[path.length - 1];
}

function distanceToPath(point) {
  let best = Infinity;
  for (const segment of segments) {
    const vx = segment.to.x - segment.from.x;
    const vy = segment.to.y - segment.from.y;
    const wx = point.x - segment.from.x;
    const wy = point.y - segment.from.y;
    const c = Math.max(0, Math.min(1, (wx * vx + wy * vy) / (vx * vx + vy * vy)));
    const projection = { x: segment.from.x + vx * c, y: segment.from.y + vy * c };
    best = Math.min(best, distance(point, projection));
  }
  return best;
}

function buildTowerBar() {
  ui.towerbar.innerHTML = "";
  Object.values(towerDefinitions).filter(definition => definition.kind !== "infrastructure" && isTowerAvailable(definition)).forEach(definition => {
    const button = document.createElement("button");
    button.className = `tower-card ${definition.id === state.selectedTowerId ? "active" : ""}`;
    button.innerHTML = `<b>${definition.slot}. ${definition.name} - ${towerCost(definition)}</b><span>${definition.description}</span>`;
    button.addEventListener("click", () => {
      selectBuildOption(definition.id);
    });
    ui.towerbar.appendChild(button);
  });
  syncBuildControls();
}

function selectBuildOption(id) {
  state.selectedTowerId = id;
  state.deleteMode = false;
  state.selectedPlacedTower = null;
  state.inspectorTimer = 0;
  ui.towerInspector.classList.add("hidden");
  buildTowerBar();
  syncBuildControls();
}

function toggleDeleteMode() {
  state.deleteMode = !state.deleteMode;
  state.selectedTowerId = null;
  state.selectedPlacedTower = null;
  state.inspectorTimer = 0;
  state.placementGhost.visible = false;
  ui.towerInspector.classList.add("hidden");
  buildTowerBar();
  syncBuildControls();
}

function syncBuildControls() {
  const refinery = towerDefinitions.refinery;
  const refineryCount = placedRefineryCount();
  const refineryCapacity = maxRefineryCount();
  ui.refineryButton.querySelector("small").textContent = `${refineryCount}/${refineryCapacity}`;
  ui.refineryButton.title = `Build Bio Refinery (${refineryCount}/${refineryCapacity})`;
  ui.refineryButton.classList.toggle("active", state.selectedTowerId === "refinery");
  ui.refineryButton.disabled = refineryCount >= refineryCapacity;
  ui.deleteButton.classList.toggle("active", state.deleteMode);
  ui.deleteButton.setAttribute("aria-pressed", state.deleteMode ? "true" : "false");
}

function placedRefineryCount() {
  return state.towers.filter(tower => tower.id === "refinery").length;
}

function maxRefineryCount() {
  const arsenalCapacity = hasUpgrade("refineryPermit") ? 1 : 0;
  return 1 + arsenalCapacity + state.refineryCapacityBonus;
}

function isTowerAvailable(definition) {
  if (definition.kind === "infrastructure") {
    return !isRankedEndless();
  }

  if (isRankedEndless()) {
    return Boolean(state.runUnlockedTowers[definition.id]);
  }

  return isTowerUnlockedByArsenal(definition);
}

function isTowerUnlockedByArsenal(definition) {
  if (definition.id === "frost") {
    return hasUpgrade("cryoLattice");
  }
  if (definition.id === "sniper") {
    return hasUpgrade("sniperRailUnlock") || hasUpgrade("sniperStabilizer");
  }
  if (definition.id === "tesla") {
    return hasUpgrade("teslaRelay");
  }
  return true;
}

function isRankedEndless() {
  return state.runMode === "endless" && state.endlessVariantId === "ranked";
}

function isEndlessTowerUnlocked(towerId) {
  if (towerDefinitions[towerId]?.kind === "infrastructure") {
    return false;
  }

  if (towerId === "plasma") {
    return true;
  }

  return difficultyDefinitions.some((difficulty, index) => difficulty.endlessUnlock === towerId && profile.completedDifficulties > index);
}

function towerCost(definition) {
  if (definition.kind === "infrastructure") {
    return 0;
  }

  const bought = state.purchaseCounts[definition.id] || 0;
  const permanentDiscount = hasUpgrade("cityFunding") ? 0.93 : 1;
  const scaling = definition.id === "plasma" && hasUpgrade("plasmaOverdrive") ? 1.035 : 1.05;
  return Math.round(definition.cost * state.modifiers.cost * permanentDiscount * Math.pow(scaling, bought));
}

function towerRange(definition, tower = null) {
  if (definition.kind === "infrastructure") {
    return 0;
  }

  const frostUnlockBonus = definition.id === "frost" && hasUpgrade("cryoLattice") ? 1.14 : 1;
  const frostRangeBonus = definition.id === "frost" && hasUpgrade("frostRadius") ? 1.1 : 1;
  const rangeBonus = hasUpgrade("rangeOptics") ? 1.08 : 1;
  const heightBonus = tower?.heightRangeBonus || 1;
  return definition.range * state.modifiers.range * frostUnlockBonus * frostRangeBonus * rangeBonus * heightBonus * (1 + 0.12 * ((tower?.level || 1) - 1));
}

function damageForTower(definition, tower) {
  if (definition.kind === "infrastructure") {
    return 0;
  }

  const levelBonus = tower ? 1 + 0.22 * (tower.level - 1) : 1;
  const lateDamage = state.wave >= 6 ? state.modifiers.lateDamage : 0;
  const sniperBonus = definition.id === "sniper"
    ? state.modifiers.sniperDamage + (hasUpgrade("sniperCaliber") ? 18 : 0) + (hasUpgrade("sniperStabilizer") ? 18 : 0)
    : 0;
  const plasmaBonus = definition.id === "plasma"
    ? (hasUpgrade("plasmaDamageI") ? 4 : 0) + (hasUpgrade("plasmaDamageII") ? 5 : 0)
    : 0;
  const teslaBonus = definition.id === "tesla"
    ? (hasUpgrade("teslaCore") ? 5 : 0) + (hasUpgrade("stormNetwork") ? 7 : 0)
    : 0;
  return (definition.damage + sniperBonus + plasmaBonus + teslaBonus + lateDamage) * levelBonus;
}

function fireIntervalForTower(definition, tower) {
  if (definition.kind === "infrastructure") {
    return Number.POSITIVE_INFINITY;
  }

  const levelBonus = tower ? Math.pow(0.9, tower.level - 1) : 1;
  const plasmaBonus = definition.id === "plasma" && hasUpgrade("plasmaAlternator") ? 0.9 : 1;
  const capacitorBonus = definition.id === "plasma" && hasUpgrade("rapidCapacitors") ? 0.9 : 1;
  const overdriveBonus = definition.id === "plasma" && hasUpgrade("plasmaOverdrive") ? 0.88 : 1;
  const sniperReloadBonus = definition.id === "sniper" && hasUpgrade("sniperReload") ? 0.86 : 1;
  const runBonus = definition.id === "plasma" ? state.modifiers.plasmaRate : 1;
  return definition.fireRate * runBonus * plasmaBonus * capacitorBonus * overdriveBonus * sniperReloadBonus * levelBonus;
}

function currentMap() {
  return mapDefinitions.find(map => map.id === state.selectedMapId) || mapDefinitions[0];
}

function currentDifficulty() {
  return difficultyDefinitions.find(difficulty => difficulty.id === state.selectedDifficultyId) || difficultyDefinitions[0];
}

function completedMapsForCurrentDifficulty() {
  return profile.completedDifficultyMaps?.[state.selectedDifficultyId] || 0;
}

function startWave() {
  if (state.screen !== "game" || state.runningWave || state.stability <= 0 || state.runEnded || state.paused || isDraftOpen()) {
    return;
  }

  const source = waves[state.wave % waves.length];
  state.spawnQueue = [];
  let cursor = 0;
  source.forEach(group => {
    for (let index = 0; index < group.count; index += 1) {
      state.spawnQueue.push({ time: cursor, type: group.type });
      cursor += group.gap;
    }
    cursor += 1.1;
  });
  state.spawnQueue.sort((a, b) => a.time - b.time);
  state.spawnTimer = 0;
  state.autoStartTimer = 0;
  state.runningWave = true;
  ui.startWave.disabled = true;
}

function spawnEnemy(type) {
  const definition = enemyDefinitions[type];
  const difficultyScale = state.runMode === "campaign" ? currentDifficulty().multiplier : 1;
  const waveScale = (1 + state.wave * 0.12) * currentMap().difficulty * difficultyScale;
  state.enemies.push({
    ...definition,
    type,
    hp: Math.round(definition.hp * waveScale),
    maxHp: Math.round(definition.hp * waveScale),
    progress: 0,
    slowTimer: 0,
    slowMultiplier: 1,
    pos: samplePath(0)
  });
}

function clearActionState() {
  state.selectedTowerId = null;
  state.deleteMode = false;
  state.placementGhost.visible = false;
  buildTowerBar();
  syncBuildControls();
}

function clearInspector() {
  state.selectedPlacedTower = null;
  state.inspectorTimer = 0;
  ui.towerInspector.classList.add("hidden");
}

function placeTower(world, options = {}) {
  if (state.screen !== "game" || state.paused) {
    return;
  }

  const existingTower = findTowerAt(world);
  if (state.deleteMode) {
    if (existingTower) {
      deleteTower(existingTower);
      if (!options.keepAction) {
        clearActionState();
      }
    } else {
      clearInspector();
    }
    return;
  }

  if (existingTower) {
    state.selectedPlacedTower = existingTower;
    state.selectedTowerId = null;
    state.placementGhost.visible = false;
    buildTowerInspector();
    buildTowerBar();
    return;
  }

  clearInspector();

  if (!state.selectedTowerId) {
    return;
  }

  const selectedBuildId = state.selectedTowerId;
  const definition = towerDefinitions[state.selectedTowerId];
  const cost = towerCost(definition);
  if (definition.id === "refinery" && placedRefineryCount() >= maxRefineryCount()) {
    return;
  }

  if (state.coins < cost || !isValidPlacement(world, definition)) {
    return;
  }

  const building = definition.canPlaceOnRooftop === false ? null : buildingAt(world);
  state.coins -= cost;
  state.purchaseCounts[definition.id] = (state.purchaseCounts[definition.id] || 0) + 1;
  state.towers.push({
    id: definition.id,
    x: world.x,
    y: world.y,
    level: 1,
    cooldown: 0,
    pulse: 0,
    angle: -Math.PI / 2,
    spin: 0,
    barrelIndex: 0,
    shotsFired: 0,
    buildingId: building?.id || null,
    heightRangeBonus: building?.rangeBonus || 1,
    costPaid: cost,
    recoils: definition.barrels.map(() => 0),
    muzzleFlash: null
  });
  state.selectedPlacedTower = null;
  ui.towerInspector.classList.add("hidden");
  if (options.keepAction) {
    state.selectedTowerId = selectedBuildId;
  } else {
    state.selectedTowerId = null;
    state.placementGhost.visible = false;
  }
  buildTowerBar();
}

function findTowerAt(point) {
  return state.towers.find(tower => distance(point, tower) <= 34) || null;
}

function buildTowerInspector() {
  const tower = state.selectedPlacedTower;
  if (!tower) {
    ui.towerInspector.classList.add("hidden");
    return;
  }

  const definition = towerDefinitions[tower.id];
  const building = buildingDefinitions.find(item => item.id === tower.buildingId);
  const heightText = building
    ? tower.heightRangeBonus > 1
      ? `<span>Roof height bonus: +${Math.round((tower.heightRangeBonus - 1) * 100)}% range.</span>`
      : `<span>Ruined roof: no height bonus.</span>`
    : "";
  ui.towerInspector.innerHTML = `
    <b>${definition.name}</b>
    <span>${definition.role}</span>
    <p>Damage ${Math.round(damageForTower(definition, tower))} · Range ${Math.round(towerRange(definition, tower))}</p>
    ${heightText}
    <span>Upgrades are purchased in Arsenal between runs.</span>
  `;
  if (definition.kind === "infrastructure") {
    ui.towerInspector.querySelector("p").textContent = `Conversion ${Math.round(refineryConversionRatePerSecond())} biomass/sec - Refund ${Math.round((tower.costPaid || definition.cost) * 0.65)} materials`;
    const note = document.createElement("span");
    note.textContent = "Converts biomass into materials while it remains standing.";
    ui.towerInspector.appendChild(note);
  }
  state.inspectorTimer = 3;
  ui.towerInspector.classList.remove("hidden");
}

function deleteTower(tower) {
  const index = state.towers.indexOf(tower);
  if (index < 0) {
    return;
  }

  const definition = towerDefinitions[tower.id];
  state.coins += Math.round((tower.costPaid || definition.cost) * 0.65);
  state.towers.splice(index, 1);
  state.selectedPlacedTower = null;
  ui.towerInspector.classList.add("hidden");
  buildTowerBar();
  syncUI();
}

function isValidPlacement(point, definition = towerDefinitions[state.selectedTowerId]) {
  if (distanceToPath(point) < 48) {
    return false;
  }
  if (definition?.id === "refinery" && placedRefineryCount() >= maxRefineryCount()) {
    return false;
  }
  if (definition?.canPlaceOnRooftop === false && buildingAt(point)) {
    return false;
  }
  return state.towers.every(tower => distance(point, tower) > 56);
}

function buildingAt(point) {
  return buildingDefinitions.find(building =>
    building.buildable !== false &&
    point.x >= building.x &&
    point.x <= building.x + building.width &&
    point.y >= building.y &&
    point.y <= building.y + building.height
  ) || null;
}

function isDraftOpen() {
  return !ui.perkModal.classList.contains("hidden");
}

function update(delta) {
  const dt = delta * state.speed;
  if (state.runEnded) {
    syncUI();
    return;
  }
  if (state.paused) {
    syncUI();
    return;
  }

  if (state.inspectorTimer > 0) {
    state.inspectorTimer -= delta;
    if (state.inspectorTimer <= 0) {
      state.selectedPlacedTower = null;
      ui.towerInspector.classList.add("hidden");
    }
  }

  if (isDraftOpen()) {
    syncUI();
    return;
  }

  if (state.autoStartTimer > 0 && state.screen === "game" && state.stability > 0) {
    state.autoStartTimer -= dt;
    if (state.autoStartTimer <= 0 && !state.runningWave) {
      startWave();
    }
  }

  if (state.runningWave) {
    state.spawnTimer += dt;
    while (state.spawnQueue.length && state.spawnQueue[0].time <= state.spawnTimer) {
      spawnEnemy(state.spawnQueue.shift().type);
    }
  }

  updateEnemies(dt);
  updateRefinery(dt);
  updateTowers(dt);
  updateProjectiles(dt);

  if (state.runningWave && state.spawnQueue.length === 0 && state.enemies.length === 0) {
    completeWave();
  }

  syncUI();
}

function completeWave() {
  state.runningWave = false;
  state.wave += 1;
  state.biomass += 10 + state.wave * 2;
  state.medals += state.wave % 5 === 0 ? 3 : 1;
  ui.startWave.disabled = false;

  if (state.runMode === "campaign" && state.wave >= currentMap().wavesToWin) {
    completeRun(true);
    return;
  }
  if (state.selectedPlacedTower) {
    buildTowerInspector();
  }

  if (state.runMode === "endless") {
    if (state.wave % 10 === 0) {
      showPerks("Commander Perk");
    } else if (isRankedEndless() && state.wave % 5 === 0) {
      showTowerUnlockChoices();
    } else {
      showPerks("Wave Upgrade");
    }
  } else if (state.wave % 5 === 0) {
    showPerks("Choose City Upgrade");
  } else {
    state.autoStartTimer = 0.75;
  }
}

function updateEnemies(dt) {
  for (const enemy of state.enemies) {
    if (enemy.slowTimer > 0) {
      enemy.slowTimer -= dt;
    } else {
      enemy.slowMultiplier = 1;
    }
    enemy.progress += (enemy.speed * enemy.slowMultiplier * dt) / pathLength;
    enemy.pos = samplePath(enemy.progress);
  }

  for (let index = state.enemies.length - 1; index >= 0; index -= 1) {
    const enemy = state.enemies[index];
    if (enemy.hp <= 0) {
      const biomass = Math.round(enemy.reward * state.modifiers.rewards);
      state.biomass += biomass;
      if (enemy.boss) {
        state.medals += hasUpgrade("bossSalvage") ? 4 : 2;
      }
      state.score += biomass * 10;
      state.enemies.splice(index, 1);
      if (state.selectedPlacedTower) {
        buildTowerInspector();
      }
    } else if (enemy.progress >= 1) {
      state.stability = Math.max(0, state.stability - enemy.damage);
      state.enemies.splice(index, 1);
      if (state.stability <= 0) {
        completeRun(false);
      }
    }
  }
}

function updateRefinery(dt) {
  const refineryCount = state.towers.filter(tower => tower.id === "refinery").length;
  if (state.screen !== "game" || state.biomass <= 0 || refineryCount === 0) {
    return;
  }

  const biomassPerSecond = refineryConversionRatePerSecond() * refineryCount;
  const biomassConverted = Math.min(state.biomass, biomassPerSecond * dt);
  state.biomass -= biomassConverted;
  state.coins += biomassConverted * refineryMaterialYield();
}

function refineryConversionRatePerSecond() {
  const flowUpgrade = hasUpgrade("refineryFlow") ? 1.25 : 1;
  return 7 * state.modifiers.refineryRate * flowUpgrade;
}

function refineryMaterialYield() {
  const yieldUpgrade = hasUpgrade("refineryCatalyst") ? 1.15 : 1;
  return state.modifiers.refineryYield * yieldUpgrade;
}

function returnToBase() {
  if (state.screen !== "game" || state.runEnded) {
    return;
  }

  openBaseOverlay();
}

function openBaseOverlay() {
  state.paused = true;
  state.baseOverlayOpen = true;
  state.autoStartTimer = 0;
  clearActionState();
  clearInspector();
  ui.resultKicker.textContent = "Field Base";
  ui.resultTitle.textContent = "Base Secured";
  ui.resultText.textContent = "The crew has pulled back to the mobile base. Resume the defense or return to the planet map and keep earned salvage.";
  ui.resultMenuButton.textContent = state.runMode === "campaign" ? "Planet Map" : "Menu";
  ui.resultReplayButton.textContent = "Resume";
  ui.runResult.classList.remove("hidden");
}

function resumeRun() {
  state.paused = false;
  state.baseOverlayOpen = false;
  ui.runResult.classList.add("hidden");
  ui.startWave.disabled = state.runningWave;
}

function completeRun(result) {
  if (state.runEnded) {
    return;
  }

  const victory = result === true || result === "victory";
  const retreat = result === "retreat";
  state.runEnded = true;
  state.paused = false;
  state.baseOverlayOpen = false;
  state.runningWave = false;
  state.autoStartTimer = 0;
  ui.startWave.disabled = true;

  const map = currentMap();
  const endless = state.runMode === "endless";
  const earned = endless ? 0 : victory ? state.medals + map.medalReward : retreat ? Math.ceil(state.medals * 0.75) : Math.floor(state.medals * 0.5);
  if (!endless) {
    profile.medals += earned;
  } else {
    const variant = endlessVariantDefinitions.find(item => item.id === state.endlessVariantId) || endlessVariantDefinitions[0];
    profile[variant.scoreKey] = Math.max(profile[variant.scoreKey] || 0, state.score);
    profile[`${variant.scoreKey}_${map.id}`] = Math.max(profile[`${variant.scoreKey}_${map.id}`] || 0, state.score);
  }
  if (victory && !endless) {
    const mapIndex = mapDefinitions.findIndex(item => item.id === map.id);
    const difficultyIndex = difficultyDefinitions.findIndex(item => item.id === state.selectedDifficultyId);
    profile.completedDifficultyMaps = profile.completedDifficultyMaps || {};
    profile.completedDifficultyMaps[state.selectedDifficultyId] = Math.max(completedMapsForCurrentDifficulty(), mapIndex + 1);
    profile.completedMaps = Math.max(profile.completedMaps, mapIndex + 1);
    if (profile.completedDifficultyMaps[state.selectedDifficultyId] >= mapDefinitions.length) {
      profile.completedDifficulties = Math.max(profile.completedDifficulties, difficultyIndex + 1);
    }
    if (map.id === "midtown") {
      profile.purchased.sniperStabilizer = profile.purchased.sniperStabilizer || false;
    }
    state.currentCampaignNodeId = map.id;
    profile.currentCampaignNodeId = map.id;
  }
  saveProfile();

  ui.resultKicker.textContent = endless ? "Endless Rating" : victory ? "District Complete" : retreat ? "Returned To Base" : "City Overloaded";
  ui.resultTitle.textContent = endless ? `Wave ${state.wave}` : victory ? "Victory" : retreat ? "Base Secured" : "Defeat";
  ui.resultMenuButton.textContent = endless ? "Menu" : "Planet Map";
  ui.resultReplayButton.textContent = endless ? "Retry" : "Defend Again";
  ui.resultText.textContent = endless
    ? `${isRankedEndless() ? "Ranked" : "No Rating"} run finished at wave ${state.wave}. Score: ${state.score}.`
    : victory
    ? `${map.name} stabilized on ${currentDifficulty().name}. Earned ${earned} medals. ${currentDifficulty().reward}`
    : retreat
      ? `The crew extracted safely with ${earned} medals. The district remains unfinished.`
      : `The city collapsed, but ${earned} medals were recovered for the Arsenal.`;
  ui.runResult.classList.remove("hidden");
}

function updateTowers(dt) {
  for (const tower of state.towers) {
    const definition = towerDefinitions[tower.id];
    if (definition.kind === "infrastructure") {
      tower.pulse = (tower.pulse + dt) % 1;
      continue;
    }

    tower.cooldown -= dt;
    tower.pulse = Math.max(0, tower.pulse - dt * 2);
    tower.spin += dt * 1.4;
    for (let index = 0; index < tower.recoils.length; index += 1) {
      tower.recoils[index] = Math.max(0, tower.recoils[index] - dt * 5.5);
    }
    if (tower.muzzleFlash) {
      tower.muzzleFlash.life -= dt;
      if (tower.muzzleFlash.life <= 0) {
        tower.muzzleFlash = null;
      }
    }
    if (definition.effect === "auraSlow") {
      updateAuraTower(tower, definition, dt);
      continue;
    }

    if (tower.cooldown > 0) {
      continue;
    }

    const range = towerRange(definition, tower);
    const target = state.enemies
      .filter(enemy => distance(tower, enemy.pos) <= range)
      .sort((a, b) => b.progress - a.progress)[0];

    if (!target) {
      continue;
    }

    tower.angle = Math.atan2(target.pos.y - tower.y, target.pos.x - tower.x);
    fireTower(tower, definition, target);
    tower.cooldown = fireIntervalForTower(definition, tower);
    tower.pulse = 1;
  }
}

function updateAuraTower(tower, definition, dt) {
  if (tower.cooldown <= 0) {
    tower.pulse = 1;
    tower.recoils = tower.recoils.map(() => 0.55);
    tower.cooldown = definition.fireRate;
  }

  const range = towerRange(definition, tower);
  for (const enemy of state.enemies) {
    if (distance(tower, enemy.pos) > range) {
      continue;
    }

    enemy.hp -= damageForTower(definition, tower) * dt;
    if (hasUpgrade("darkAsphalt")) {
      enemy.hp -= 3.5 * dt;
    }
    const slowPower = hasUpgrade("absoluteZero") ? definition.slow * 0.82 : definition.slow;
    const durationBonus = (hasUpgrade("absoluteZero") ? 1.4 : 1) * (hasUpgrade("frostDuration") ? 1.25 : 1);
    enemy.slowMultiplier = Math.min(enemy.slowMultiplier, slowPower);
    enemy.slowTimer = Math.max(enemy.slowTimer, definition.slowDuration * state.modifiers.slowDuration * durationBonus);
  }
}

function fireTower(tower, definition, target) {
  const barrelIndex = tower.barrelIndex % definition.barrels.length;
  const muzzle = getMuzzlePosition(tower, definition, barrelIndex, 1);
  tower.barrelIndex += 1;
  tower.recoils[barrelIndex] = 1;
  tower.muzzleFlash = { ...muzzle, life: 0.12, maxLife: 0.12, color: definition.projectileColor || definition.color };

  if (definition.effect === "chain") {
    const chainCount = definition.chains + (hasUpgrade("teslaChain") ? 1 : 0);
    const candidates = state.enemies
      .filter(enemy => distance(target.pos, enemy.pos) < 118)
      .sort((a, b) => distance(target.pos, a.pos) - distance(target.pos, b.pos))
      .slice(0, chainCount);
    const baseDamage = damageForTower(definition, tower) + state.modifiers.chainDamage;
    candidates.forEach((enemy, index) => {
      enemy.hp -= Math.max(4, baseDamage - index * 3);
    });
  } else {
    const openingShot = definition.id === "sniper" && hasUpgrade("sniperStabilizer") && tower.shotsFired === 0 ? 1.75 : 1;
    const piercerBonus = definition.id === "plasma" && hasUpgrade("plasmaPiercer") && tower.shotsFired % 4 === 3 ? 18 : 0;
    target.hp -= (damageForTower(definition, tower) + piercerBonus) * openingShot;
  }
  tower.shotsFired += 1;

  state.projectiles.push({
    from: muzzle,
    to: { x: target.pos.x, y: target.pos.y },
    life: 0.22,
    maxLife: 0.22,
    color: definition.projectileColor || definition.color
  });
}

function updateProjectiles(dt) {
  for (const projectile of state.projectiles) {
    projectile.life -= dt;
  }
  state.projectiles = state.projectiles.filter(projectile => projectile.life > 0);
}

function localToWorld(origin, angle, forward, side) {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return {
    x: origin.x + cos * forward - sin * side,
    y: origin.y + sin * forward + cos * side
  };
}

function getMuzzlePosition(tower, definition, barrelIndex, recoilAmount) {
  const barrel = definition.barrels[barrelIndex];
  const recoilDistance = 12 * recoilAmount;
  return localToWorld(tower, tower.angle, barrel.forward + barrel.length - recoilDistance, barrel.side);
}

function showPerks(title = "Choose City Upgrade") {
  ui.perkTitle.textContent = title;
  const availablePerks = perkPool.filter(perk =>
    (!perk.endlessOnly || state.runMode === "endless") &&
    (!perk.oncePerRun || !state.runPerks[perk.name])
  );
  const commonChoices = availablePerks
    .filter(perk => !perk.rare)
    .sort(() => Math.random() - 0.5)
    .slice(0, 3);
  const rareChoices = availablePerks.filter(perk => perk.rare);
  const rareDraft = state.runMode === "endless" && rareChoices.length > 0 && Math.random() < 0.28
    ? rareChoices[Math.floor(Math.random() * rareChoices.length)]
    : null;
  const choices = rareDraft
    ? [rareDraft, ...commonChoices.slice(0, 2)]
    : commonChoices;
  ui.perkChoices.innerHTML = "";
  choices.forEach(perk => {
    const button = document.createElement("button");
    button.className = "perk";
    button.innerHTML = `<b>${perk.name}</b><span>${perk.text}</span>`;
    button.addEventListener("click", () => {
      state.runPerks[perk.name] = true;
      perk.apply(state);
      ui.perkModal.classList.add("hidden");
      state.autoStartTimer = 0.75;
      buildTowerBar();
      syncUI();
    });
    ui.perkChoices.appendChild(button);
  });
  ui.perkModal.classList.remove("hidden");
}

function showTowerUnlockChoices() {
  const lockedTowers = Object.values(towerDefinitions).filter(definition => isEndlessTowerUnlocked(definition.id) && !state.runUnlockedTowers[definition.id]);
  if (lockedTowers.length === 0) {
    showPerks("Wave Upgrade");
    return;
  }

  ui.perkTitle.textContent = "Choose New Tower";
  ui.perkChoices.innerHTML = "";
  lockedTowers.slice(0, 3).forEach(definition => {
    const button = document.createElement("button");
    button.className = "perk";
    button.innerHTML = `<b>${definition.name}</b><span>${definition.role}: ${definition.description}</span>`;
    button.addEventListener("click", () => {
      state.runUnlockedTowers[definition.id] = true;
      ui.perkModal.classList.add("hidden");
      state.autoStartTimer = 0.75;
      buildTowerBar();
      syncUI();
    });
    ui.perkChoices.appendChild(button);
  });
  ui.perkModal.classList.remove("hidden");
}

function draw() {
  context.clearRect(0, 0, WORLD.width, WORLD.height);
  drawMap();
  drawPath();
  drawTowers();
  drawEnemies();
  drawProjectiles();
  drawPlacementGhost();
  drawGameOver();
}

function drawMap() {
  const theme = battleThemeDefinitions[currentMap().battleTheme] || battleThemeDefinitions.harbor;
  const fieldGradient = context.createLinearGradient(0, 0, WORLD.width, WORLD.height);
  fieldGradient.addColorStop(0, "#07131f");
  fieldGradient.addColorStop(0.55, theme.ground0);
  fieldGradient.addColorStop(1, "#111722");
  context.fillStyle = fieldGradient;
  context.fillRect(0, 0, WORLD.width, WORLD.height);

  context.strokeStyle = "rgba(80,130,170,0.085)";
  context.lineWidth = 1;
  for (let x = 0; x < WORLD.width; x += 40) {
    context.beginPath();
    context.moveTo(x, 0);
    context.lineTo(x, WORLD.height);
    context.stroke();
  }
  for (let y = 0; y < WORLD.height; y += 40) {
    context.beginPath();
    context.moveTo(0, y);
    context.lineTo(WORLD.width, y);
    context.stroke();
  }

  context.strokeStyle = "rgba(120,190,235,0.1)";
  context.lineWidth = 1;
  for (let x = 0; x < WORLD.width; x += 160) {
    context.beginPath();
    context.moveTo(x, 0);
    context.lineTo(x, WORLD.height);
    context.stroke();
  }
  for (let y = 0; y < WORLD.height; y += 160) {
    context.beginPath();
    context.moveTo(0, y);
    context.lineTo(WORLD.width, y);
    context.stroke();
  }

  context.fillStyle = theme.warm;
  context.beginPath();
  context.arc(150, 625, 180, 0, Math.PI * 2);
  context.fill();

  context.fillStyle = theme.cool;
  context.beginPath();
  context.arc(920, 205, 230, 0, Math.PI * 2);
  context.fill();

  buildingDefinitions.forEach(building => {
    drawRaisedBlock(building);
    if (building.ruined) {
      drawRuinedBuildingDetails(building);
    } else {
      drawIntactBuildingDetails(building);
    }
  });
}

function drawPath() {
  const theme = battleThemeDefinitions[currentMap().battleTheme] || battleThemeDefinitions.harbor;
  context.lineCap = "round";
  context.lineJoin = "round";
  context.beginPath();
  path.forEach((point, index) => {
    if (index === 0) {
      context.moveTo(point.x, point.y);
    } else {
      context.lineTo(point.x, point.y);
    }
  });
  context.strokeStyle = "rgba(6,12,19,0.92)";
  context.lineWidth = 70;
  context.stroke();
  context.strokeStyle = "rgba(49,87,116,0.48)";
  context.lineWidth = 64;
  context.stroke();
  context.strokeStyle = "#182634";
  context.lineWidth = 52;
  context.stroke();
  context.strokeStyle = "#243545";
  context.lineWidth = 40;
  context.stroke();
  context.strokeStyle = "rgba(90,167,216,0.22)";
  context.lineWidth = 2;
  context.stroke();
  context.setLineDash([18, 20]);
  context.strokeStyle = palette.roadMark;
  context.lineWidth = 5;
  context.stroke();
  context.setLineDash([]);
}

function drawTowers() {
  state.towers.forEach(tower => {
    const definition = towerDefinitions[tower.id];
    if (definition.kind !== "infrastructure") {
      context.globalAlpha = 0.045;
      context.beginPath();
      context.arc(tower.x, tower.y, towerRange(definition, tower), 0, Math.PI * 2);
      context.fillStyle = definition.color;
      context.fill();
      context.globalAlpha = 1;
    }

    if (state.selectedPlacedTower === tower) {
      context.beginPath();
      context.arc(tower.x, tower.y, 38, 0, Math.PI * 2);
      context.strokeStyle = palette.roadMark;
      context.lineWidth = 4;
      context.stroke();
    }

    drawTowerModel(tower, definition);
  });
}

function drawTowerModel(tower, definition) {
  if (definition.style === "refinery") {
    drawRefineryModel(tower, definition);
    return;
  }

  if (definition.id === "frost") {
    drawFrostTowerModel(tower, definition);
    return;
  }

  context.save();
  context.translate(tower.x, tower.y);
  context.rotate(definition.effect === "auraSlow" ? 0 : tower.angle);

  if (definition.style === "plasma") {
    drawPlasmaCannonModel(tower, definition);
    context.restore();
    drawMuzzleFlash(tower, definition);
    return;
  }

  const baseGradient = context.createLinearGradient(-28, -30, 26, 26);
  baseGradient.addColorStop(0, definition.topColor);
  baseGradient.addColorStop(0.5, definition.color);
  baseGradient.addColorStop(1, definition.bodyColor);

  context.fillStyle = "rgba(12,15,22,0.34)";
  context.beginPath();
  context.ellipse(-4, 14, 32, 18, 0, 0, Math.PI * 2);
  context.fill();

  context.fillStyle = "rgba(32,36,45,0.9)";
  context.beginPath();
  context.arc(0, 4, 31, 0, Math.PI * 2);
  context.fill();

  context.strokeStyle = "rgba(242,188,100,0.16)";
  context.lineWidth = 3;
  context.beginPath();
  context.arc(0, 4, 30, 0, Math.PI * 2);
  context.stroke();

  if (definition.style === "sniper") {
    context.fillStyle = definition.bodyColor;
    context.beginPath();
    context.roundRect(-24, -18, 48, 42, 8);
    context.fill();

    context.fillStyle = baseGradient;
    context.beginPath();
    context.roundRect(-30, -25, 60, 36, 8);
    context.fill();

    context.fillStyle = "rgba(38,42,54,0.9)";
    context.beginPath();
    context.roundRect(-12, -18, 20, 10, 5);
    context.fill();
  } else if (definition.style === "control") {
    context.fillStyle = definition.bodyColor;
    context.beginPath();
    context.arc(0, 0, 29, 0, Math.PI * 2);
    context.fill();

    context.fillStyle = baseGradient;
    context.beginPath();
    context.arc(0, -6, 27, 0, Math.PI * 2);
    context.fill();

    context.fillStyle = "rgba(225,238,241,0.38)";
    context.beginPath();
    context.arc(0, -6, 15 + tower.pulse * 4, 0, Math.PI * 2);
    context.fill();
  } else if (definition.style === "tesla") {
    context.fillStyle = definition.bodyColor;
    context.beginPath();
    context.roundRect(-22, -18, 44, 42, 8);
    context.fill();

    context.fillStyle = baseGradient;
    context.beginPath();
    context.roundRect(-25, -24, 50, 38, 8);
    context.fill();

    context.fillStyle = "rgba(232,225,255,0.5)";
    context.beginPath();
    context.arc(0, -8, 13 + tower.pulse * 3, 0, Math.PI * 2);
    context.fill();

    context.strokeStyle = "rgba(242,188,100,0.45)";
    context.lineWidth = 3;
    context.beginPath();
    context.arc(0, -8, 20, 0.35, Math.PI * 1.75);
    context.stroke();
  } else {
    context.fillStyle = definition.bodyColor;
    context.beginPath();
    context.moveTo(-30, -4);
    context.lineTo(-8, -25);
    context.lineTo(28, -13);
    context.lineTo(22, 18);
    context.lineTo(-18, 22);
    context.closePath();
    context.fill();

    context.fillStyle = baseGradient;
    context.beginPath();
    context.moveTo(-25, -9);
    context.lineTo(-5, -27);
    context.lineTo(26, -11);
    context.lineTo(16, 13);
    context.lineTo(-18, 15);
    context.closePath();
    context.fill();
  }

  context.fillStyle = "rgba(12,15,22,0.22)";
  context.beginPath();
  context.arc(0, -4, 15, 0, Math.PI * 2);
  context.fill();

  context.strokeStyle = "rgba(246,225,189,0.2)";
  context.lineWidth = 2;
  context.beginPath();
  context.arc(0, -4, 17, Math.PI * 0.08, Math.PI * 1.78);
  context.stroke();

  if (definition.id === "plasma") {
    context.fillStyle = "rgba(117,207,255,0.5)";
    context.beginPath();
    context.arc(-7, -7, 6, 0, Math.PI * 2);
    context.arc(9, -3, 6, 0, Math.PI * 2);
    context.fill();
  }

  context.strokeStyle = "rgba(246,225,189,0.28)";
  context.lineWidth = 2;
  context.stroke();

  definition.barrels.forEach((barrel, index) => {
    if (barrel.length <= 0 || barrel.width <= 0) {
      return;
    }

    const recoil = tower.recoils[index] || 0;
    const recoilDistance = recoil * 12;
    const barrelX = barrel.forward - recoilDistance;
    const barrelY = barrel.side - barrel.width / 2;
    const barrelGradient = context.createLinearGradient(barrelX, barrelY, barrelX + barrel.length, barrelY + barrel.width);
    barrelGradient.addColorStop(0, definition.barrelColor);
    barrelGradient.addColorStop(0.55, "#677181");
    barrelGradient.addColorStop(1, "#242936");

    context.fillStyle = "rgba(12,15,22,0.28)";
    context.beginPath();
    context.roundRect(barrelX - 2, barrelY + 3, barrel.length + 5, barrel.width + 3, 4);
    context.fill();

    context.fillStyle = barrelGradient;
    context.beginPath();
    context.roundRect(barrelX, barrelY, barrel.length, barrel.width, 4);
    context.fill();

    context.fillStyle = "rgba(255,255,255,0.14)";
    context.fillRect(barrelX + 5, barrelY + 2, Math.max(4, barrel.length - 12), 1.5);
  });

  context.fillStyle = "rgba(255,255,255,0.12)";
  context.beginPath();
  context.roundRect(-18, -18, definition.style === "sniper" ? 29 : 20, 7, 4);
  context.fill();

  if (definition.style === "sniper") {
    context.strokeStyle = "rgba(246,225,189,0.55)";
    context.lineWidth = 2;
    context.beginPath();
    context.arc(37, 0, 7, 0, Math.PI * 2);
    context.stroke();
    context.beginPath();
    context.moveTo(8, 11);
    context.lineTo(-10, 24);
    context.moveTo(8, -14);
    context.lineTo(-12, -25);
    context.stroke();
  } else if (definition.style === "control") {
    context.strokeStyle = "rgba(246,225,189,0.42)";
    context.lineWidth = 2;
    for (let spoke = 0; spoke < 8; spoke += 1) {
      const angle = (Math.PI * 2 * spoke) / 8;
      context.beginPath();
      context.moveTo(Math.cos(angle) * 9, -6 + Math.sin(angle) * 9);
      context.lineTo(Math.cos(angle) * 22, -6 + Math.sin(angle) * 18);
      context.stroke();
    }
  } else if (definition.style === "tesla") {
    context.strokeStyle = "rgba(232,225,255,0.55)";
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(7, -16);
    context.lineTo(19, -7);
    context.lineTo(10, -5);
    context.lineTo(23, 7);
    context.stroke();
  } else if (definition.id !== "plasma") {
    context.fillStyle = "rgba(242,188,100,0.32)";
    context.beginPath();
    context.arc(-8, -7, 6, 0, Math.PI * 2);
    context.arc(10, -2, 6, 0, Math.PI * 2);
    context.fill();
  }

  context.restore();

  drawMuzzleFlash(tower, definition);

  if (definition.effect === "auraSlow") {
    context.globalAlpha = 0.08 + tower.pulse * 0.06;
    context.beginPath();
    context.arc(tower.x, tower.y, towerRange(definition, tower) * (0.46 + tower.pulse * 0.18), 0, Math.PI * 2);
    context.strokeStyle = definition.topColor;
    context.lineWidth = 14;
    context.stroke();
    for (let puff = 0; puff < 8; puff += 1) {
      const angle = (Math.PI * 2 * puff) / 8;
      const radius = 34 + tower.pulse * 28;
      context.beginPath();
      context.arc(tower.x + Math.cos(angle) * radius, tower.y + Math.sin(angle) * radius, 7 + tower.pulse * 7, 0, Math.PI * 2);
      context.fillStyle = definition.topColor;
      context.fill();
    }
    context.globalAlpha = 1;
  }
}

function drawMuzzleFlash(tower, definition) {
  if (!tower.muzzleFlash) {
    return;
  }

  context.beginPath();
  context.arc(tower.muzzleFlash.x, tower.muzzleFlash.y, 7 + tower.muzzleFlash.life * 45, 0, Math.PI * 2);
  const flashAlpha = Math.max(0, tower.muzzleFlash.life / tower.muzzleFlash.maxLife);
  context.fillStyle = hexToRgba(tower.muzzleFlash.color || definition.projectileColor || definition.color, flashAlpha);
  context.fill();
}

function drawFrostTowerModel(tower, definition) {
  const pulse = Math.min(1, Math.max(0, tower.pulse || 0));

  drawFrostAura(tower, definition, pulse);

  context.save();
  context.translate(tower.x, tower.y);

  context.fillStyle = "rgba(12,15,22,0.42)";
  context.beginPath();
  context.ellipse(0, 18, 29, 17, 0, 0, Math.PI * 2);
  context.fill();

  const baseGradient = context.createLinearGradient(-25, -12, 24, 30);
  baseGradient.addColorStop(0, "#d8dde5");
  baseGradient.addColorStop(0.22, "#7b8390");
  baseGradient.addColorStop(0.68, "#363d4a");
  baseGradient.addColorStop(1, "#202530");
  drawPlasmaSquareBase(0, 11, 22, 20, baseGradient, "rgba(117,207,255,0.2)");

  const cornerGradient = context.createLinearGradient(-24, -8, 24, 25);
  cornerGradient.addColorStop(0, "#cbd2dc");
  cornerGradient.addColorStop(0.46, "#626b78");
  cornerGradient.addColorStop(1, "#252b36");
  context.fillStyle = cornerGradient;
  [
    [-17, -3, -0.18],
    [17, -3, 0.18],
    [-16, 17, 0.16],
    [16, 17, -0.16]
  ].forEach(([x, y, rotation]) => {
    context.save();
    context.translate(x, y);
    context.rotate(rotation);
    context.beginPath();
    context.roundRect(-7, -8, 14, 16, 4);
    context.fill();
    context.strokeStyle = "rgba(5,12,19,0.5)";
    context.lineWidth = 1;
    context.stroke();
    context.restore();
  });

  context.fillStyle = "rgba(18,22,30,0.84)";
  context.beginPath();
  context.roundRect(-14, -4, 28, 19, 5);
  context.fill();

  context.fillStyle = "rgba(117,207,255,0.16)";
  context.beginPath();
  context.roundRect(-9, 19, 18, 3.2, 1.6);
  context.fill();
  context.fillStyle = "rgba(117,207,255,0.82)";
  context.beginPath();
  context.roundRect(-7, 19.8, 14, 1.4, 0.7);
  context.fill();

  const columnGradient = context.createLinearGradient(-16, -22, 16, 13);
  columnGradient.addColorStop(0, "#c9d0d9");
  columnGradient.addColorStop(0.38, "#6d7685");
  columnGradient.addColorStop(1, "#2b313e");
  context.fillStyle = columnGradient;
  context.beginPath();
  context.roundRect(-15, -18, 30, 26, 8);
  context.fill();

  context.strokeStyle = "rgba(117,207,255,0.2)";
  context.lineWidth = 2;
  context.stroke();

  const finGradient = context.createLinearGradient(-26, -26, 26, 5);
  finGradient.addColorStop(0, "#d8dde5");
  finGradient.addColorStop(0.44, "#7b8390");
  finGradient.addColorStop(1, "#2b313e");
  context.fillStyle = finGradient;
  [
    [-19, -14, -0.18],
    [19, -14, 0.18],
    [-17, -1, -0.58],
    [17, -1, 0.58]
  ].forEach(([x, y, rotation]) => {
    context.save();
    context.translate(x, y);
    context.rotate(rotation);
    context.beginPath();
    context.roundRect(-5, -12, 10, 22, 4);
    context.fill();
    context.strokeStyle = "rgba(5,12,19,0.5)";
    context.lineWidth = 1.2;
    context.stroke();

    context.fillStyle = "rgba(117,207,255,0.72)";
    context.shadowColor = "rgba(117,207,255,0.75)";
    context.shadowBlur = 5;
    context.beginPath();
    context.roundRect(-2.5, -6, 5, 8, 2);
    context.fill();
    context.shadowBlur = 0;
    context.fillStyle = finGradient;
    context.restore();
  });

  context.fillStyle = "rgba(99,217,255,0.7)";
  context.shadowColor = "rgba(99,217,255,0.9)";
  context.shadowBlur = 7 + pulse * 5;
  context.beginPath();
  context.roundRect(-13, 1, 3.5, 13, 1.7);
  context.roundRect(9.5, 1, 3.5, 13, 1.7);
  context.fill();
  context.shadowBlur = 0;

  context.fillStyle = "rgba(117,207,255,0.82)";
  context.beginPath();
  context.moveTo(-4, 10);
  context.lineTo(4, 10);
  context.lineTo(0, 15);
  context.closePath();
  context.fill();

  const topRingGradient = context.createRadialGradient(0, -20, 3, 0, -20, 23);
  topRingGradient.addColorStop(0, "#e9fbff");
  topRingGradient.addColorStop(0.3, "#63d9ff");
  topRingGradient.addColorStop(0.68, "#465362");
  topRingGradient.addColorStop(1, "#17212d");
  context.fillStyle = topRingGradient;
  context.beginPath();
  context.ellipse(0, -20, 22, 14, 0, 0, Math.PI * 2);
  context.fill();

  context.strokeStyle = "rgba(232,248,255,0.42)";
  context.lineWidth = 2;
  context.beginPath();
  context.ellipse(0, -20, 17, 10, 0, 0, Math.PI * 2);
  context.stroke();

  context.fillStyle = "rgba(8,22,35,0.9)";
  context.beginPath();
  context.ellipse(0, -20, 12, 7, 0, 0, Math.PI * 2);
  context.fill();

  const coreGradient = context.createRadialGradient(0, -20, 2, 0, -20, 13 + pulse * 2);
  coreGradient.addColorStop(0, "#ffffff");
  coreGradient.addColorStop(0.25, "#c9f7ff");
  coreGradient.addColorStop(0.7, "rgba(99,217,255,0.66)");
  coreGradient.addColorStop(1, "rgba(99,217,255,0)");
  context.fillStyle = coreGradient;
  context.beginPath();
  context.arc(0, -20, 11 + pulse * 1.8, 0, Math.PI * 2);
  context.fill();

  drawSnowflake(0, -20, 7.4 + pulse * 0.8, "rgba(225,252,255,0.96)");
  drawSnowflake(-6, 8, 4.2, "rgba(124,226,255,0.76)");

  context.restore();
}

function drawFrostAura(tower, definition, pulse) {
  const range = towerRange(definition, tower);
  const pulseRadius = range * (0.28 + pulse * 0.32);
  const ringAlpha = 0.035 + pulse * 0.09;

  context.save();
  context.globalAlpha = 1;
  context.strokeStyle = `rgba(124,226,255,${ringAlpha})`;
  context.lineWidth = 5 + pulse * 5;
  context.beginPath();
  context.arc(tower.x, tower.y, pulseRadius, 0, Math.PI * 2);
  context.stroke();

  const vaporGradient = context.createRadialGradient(tower.x, tower.y, 18, tower.x, tower.y, range * 0.78);
  vaporGradient.addColorStop(0, `rgba(124,226,255,${0.035 + pulse * 0.035})`);
  vaporGradient.addColorStop(0.52, `rgba(124,226,255,${0.015 + pulse * 0.02})`);
  vaporGradient.addColorStop(1, "rgba(124,226,255,0)");
  context.fillStyle = vaporGradient;
  context.beginPath();
  context.arc(tower.x, tower.y, range * 0.78, 0, Math.PI * 2);
  context.fill();

  for (let puff = 0; puff < 12; puff += 1) {
    const angle = (Math.PI * 2 * puff) / 12 + pulse * 0.18;
    const radius = 34 + pulse * 48 + (puff % 3) * 6;
    context.fillStyle = `rgba(191,239,255,${0.02 + pulse * 0.045})`;
    context.beginPath();
    context.arc(tower.x + Math.cos(angle) * radius, tower.y + Math.sin(angle) * radius, 7 + pulse * 8, 0, Math.PI * 2);
    context.fill();
  }

  context.restore();
}

function drawFrostFin(x, y, rotation, definition) {
  context.save();
  context.translate(x, y);
  context.rotate(rotation);
  const finGradient = context.createLinearGradient(-8, -23, 8, 23);
  finGradient.addColorStop(0, "#edf1f5");
  finGradient.addColorStop(0.38, "#9aa6b4");
  finGradient.addColorStop(1, "#46505f");
  context.fillStyle = finGradient;
  context.beginPath();
  context.moveTo(-9, 20);
  context.lineTo(-5, -19);
  context.lineTo(4, -27);
  context.lineTo(10, 17);
  context.lineTo(4, 24);
  context.closePath();
  context.fill();
  context.strokeStyle = "rgba(15,28,42,0.58)";
  context.lineWidth = 2;
  context.stroke();

  context.fillStyle = "rgba(99,217,255,0.7)";
  context.shadowColor = "rgba(99,217,255,0.8)";
  context.shadowBlur = 8;
  context.beginPath();
  context.roundRect(-3, -8, 6, 14, 3);
  context.fill();
  context.shadowBlur = 0;
  context.restore();
}

function drawFrostPanel(x, y, rotation, width, height, glowStyle) {
  context.save();
  context.translate(x, y);
  context.rotate(rotation);
  const panelGradient = context.createLinearGradient(-width / 2, -height / 2, width / 2, height / 2);
  panelGradient.addColorStop(0, "#d8dee7");
  panelGradient.addColorStop(0.35, "#7b8796");
  panelGradient.addColorStop(1, "#252f3d");
  context.fillStyle = panelGradient;
  context.beginPath();
  context.roundRect(-width / 2, -height / 2, width, height, 5);
  context.fill();
  context.strokeStyle = "rgba(5,12,19,0.6)";
  context.lineWidth = 2;
  context.stroke();

  context.fillStyle = glowStyle;
  context.shadowColor = glowStyle;
  context.shadowBlur = 8;
  context.beginPath();
  context.roundRect(-width * 0.28, -height * 0.08, width * 0.56, height * 0.16, 3);
  context.fill();
  context.shadowBlur = 0;
  context.restore();
}

function drawFrostSquareBase(centerX, centerY, radiusX, radiusY, fillStyle, strokeStyle) {
  context.fillStyle = fillStyle;
  context.strokeStyle = strokeStyle;
  context.lineWidth = 2;
  context.beginPath();
  context.moveTo(centerX - radiusX * 0.76, centerY - radiusY);
  context.lineTo(centerX + radiusX * 0.76, centerY - radiusY);
  context.lineTo(centerX + radiusX, centerY - radiusY * 0.68);
  context.lineTo(centerX + radiusX, centerY + radiusY * 0.58);
  context.lineTo(centerX + radiusX * 0.62, centerY + radiusY);
  context.lineTo(centerX - radiusX * 0.62, centerY + radiusY);
  context.lineTo(centerX - radiusX, centerY + radiusY * 0.58);
  context.lineTo(centerX - radiusX, centerY - radiusY * 0.68);
  context.closePath();
  context.fill();
  context.stroke();

  context.strokeStyle = "rgba(232,248,255,0.15)";
  context.lineWidth = 1.4;
  context.beginPath();
  context.moveTo(centerX - radiusX * 0.58, centerY + radiusY * 0.66);
  context.lineTo(centerX + radiusX * 0.58, centerY + radiusY * 0.66);
  context.stroke();

  context.fillStyle = "rgba(124,226,255,0.16)";
  context.beginPath();
  context.roundRect(centerX - 18, centerY + radiusY * 0.48, 36, 4, 2);
  context.fill();
}

function drawFrostBeveledOctagon(centerX, centerY, radiusX, radiusY, fillStyle, strokeStyle) {
  context.fillStyle = fillStyle;
  context.strokeStyle = strokeStyle;
  context.lineWidth = 2;
  context.beginPath();
  context.moveTo(centerX - radiusX * 0.58, centerY - radiusY);
  context.lineTo(centerX + radiusX * 0.58, centerY - radiusY);
  context.lineTo(centerX + radiusX, centerY - radiusY * 0.45);
  context.lineTo(centerX + radiusX, centerY + radiusY * 0.45);
  context.lineTo(centerX + radiusX * 0.58, centerY + radiusY);
  context.lineTo(centerX - radiusX * 0.58, centerY + radiusY);
  context.lineTo(centerX - radiusX, centerY + radiusY * 0.45);
  context.lineTo(centerX - radiusX, centerY - radiusY * 0.45);
  context.closePath();
  context.fill();
  context.stroke();

  context.strokeStyle = "rgba(232,248,255,0.14)";
  context.lineWidth = 1.4;
  context.beginPath();
  context.moveTo(centerX - radiusX * 0.48, centerY + radiusY * 0.62);
  context.lineTo(centerX + radiusX * 0.48, centerY + radiusY * 0.62);
  context.stroke();
}

function drawSnowflake(x, y, radius, strokeStyle) {
  context.save();
  context.translate(x, y);
  context.strokeStyle = strokeStyle;
  context.lineWidth = Math.max(1.4, radius * 0.16);
  context.lineCap = "round";
  for (let branch = 0; branch < 6; branch += 1) {
    const angle = (Math.PI * 2 * branch) / 6;
    const inner = radius * 0.24;
    const outer = radius;
    context.beginPath();
    context.moveTo(Math.cos(angle) * inner, Math.sin(angle) * inner);
    context.lineTo(Math.cos(angle) * outer, Math.sin(angle) * outer);
    context.stroke();
    const sideA = angle + 0.72;
    const sideB = angle - 0.72;
    const jointX = Math.cos(angle) * radius * 0.62;
    const jointY = Math.sin(angle) * radius * 0.62;
    context.beginPath();
    context.moveTo(jointX, jointY);
    context.lineTo(jointX + Math.cos(sideA) * radius * 0.23, jointY + Math.sin(sideA) * radius * 0.23);
    context.moveTo(jointX, jointY);
    context.lineTo(jointX + Math.cos(sideB) * radius * 0.23, jointY + Math.sin(sideB) * radius * 0.23);
    context.stroke();
  }
  context.restore();
}

function drawPlasmaCannonModel(tower, definition) {
  context.fillStyle = "rgba(12,15,22,0.42)";
  context.beginPath();
  context.ellipse(0, 17, 25, 16, 0, 0, Math.PI * 2);
  context.fill();

  const baseGradient = context.createLinearGradient(-20, -10, 20, 28);
  baseGradient.addColorStop(0, "#d8dde5");
  baseGradient.addColorStop(0.22, "#7b8390");
  baseGradient.addColorStop(0.68, "#363d4a");
  baseGradient.addColorStop(1, "#202530");
  drawPlasmaSquareBase(0, 10, 18, 18, baseGradient, "rgba(246,225,189,0.2)");

  context.fillStyle = "rgba(18,22,30,0.82)";
  context.beginPath();
  context.roundRect(-11, -6, 22, 14, 4);
  context.fill();

  const middleGradient = context.createLinearGradient(-12, -16, 12, 6);
  middleGradient.addColorStop(0, "#c9d0d9");
  middleGradient.addColorStop(0.38, "#6d7685");
  middleGradient.addColorStop(1, "#2b313e");
  context.fillStyle = middleGradient;
  context.beginPath();
  context.roundRect(-10, -13, 20, 11, 3);
  context.fill();

  context.strokeStyle = "rgba(117,207,255,0.2)";
  context.lineWidth = 2;
  context.stroke();

  context.fillStyle = "rgba(117,207,255,0.82)";
  context.beginPath();
  context.moveTo(-4, -9);
  context.lineTo(4, -9);
  context.lineTo(0, -4);
  context.closePath();
  context.fill();

  context.fillStyle = "rgba(242,188,100,0.7)";
  context.fillRect(-13, 22, 6, 2.5);
  context.fillRect(7, 22, 6, 2.5);

  const gunMountX = 0;
  const saddleGradient = context.createLinearGradient(gunMountX - 5, -20, gunMountX + 5, 13);
  saddleGradient.addColorStop(0, "#d4d9e0");
  saddleGradient.addColorStop(0.42, "#6f7886");
  saddleGradient.addColorStop(1, "#252b37");
  context.fillStyle = "rgba(12,15,22,0.32)";
  context.beginPath();
  context.roundRect(gunMountX - 16, -8, 32, 16, 4);
  context.fill();

  context.fillStyle = saddleGradient;
  context.beginPath();
  context.roundRect(gunMountX - 14, -6, 28, 12, 4);
  context.fill();

  context.strokeStyle = "rgba(117,207,255,0.18)";
  context.lineWidth = 1.2;
  context.beginPath();
  context.moveTo(gunMountX - 11, 0);
  context.lineTo(gunMountX + 11, 0);
  context.stroke();

  definition.barrels.forEach((barrel, index) => {
    const recoil = tower.recoils[index] || 0;
    const recoilDistance = recoil * 10;
    const barrelX = gunMountX - 12 + barrel.forward - recoilDistance;
    const barrelY = barrel.side - barrel.width / 2;
    const housingX = gunMountX - 12 - recoilDistance * 0.55;
    const housingY = barrel.side - 7;

    const housingGradient = context.createLinearGradient(housingX - 3, housingY, housingX + 22, housingY + 14);
    housingGradient.addColorStop(0, "#d9dfe6");
    housingGradient.addColorStop(0.48, "#7d8592");
    housingGradient.addColorStop(1, "#3a404d");
    context.fillStyle = "rgba(12,15,22,0.32)";
    context.beginPath();
    context.roundRect(housingX - 4, housingY + 3, 25, 15, 4);
    context.fill();

    context.fillStyle = housingGradient;
    context.beginPath();
    context.roundRect(housingX - 3, housingY, 23, 14, 4);
    context.fill();

    const barrelGradient = context.createLinearGradient(barrelX, barrelY, barrelX + barrel.length, barrelY);
    barrelGradient.addColorStop(0, "#444b58");
    barrelGradient.addColorStop(0.45, "#252b36");
    barrelGradient.addColorStop(1, "#151923");
    context.fillStyle = barrelGradient;
    context.beginPath();
    context.roundRect(barrelX, barrelY, barrel.length, barrel.width, 3);
    context.fill();

    context.fillStyle = "rgba(117,207,255,0.22)";
    context.beginPath();
    context.roundRect(barrelX + 6, barrelY + barrel.width - 2.6, barrel.length - 14, 3.6, 2);
    context.fill();

    context.fillStyle = "rgba(117,207,255,0.92)";
    context.beginPath();
    context.roundRect(barrelX + 8, barrelY + barrel.width - 1.7, barrel.length - 18, 1.3, 1);
    context.fill();

    context.strokeStyle = "rgba(216,221,229,0.18)";
    context.lineWidth = 1;
    [10, 20, 30].forEach(offset => {
      context.beginPath();
      context.moveTo(barrelX + offset, barrelY + 1);
      context.lineTo(barrelX + offset - 2, barrelY + barrel.width - 1);
      context.stroke();
    });

    const muzzleX = barrelX + barrel.length;
    context.fillStyle = "rgba(18,22,30,0.96)";
    context.beginPath();
    context.roundRect(muzzleX - 2, barrel.side - 4, 6, 8, 2);
    context.fill();
  });

  context.fillStyle = "rgba(29,35,45,0.92)";
  context.beginPath();
  context.roundRect(gunMountX - 12, -4.5, 24, 9, 3);
  context.fill();

  context.fillStyle = "rgba(117,207,255,0.28)";
  context.beginPath();
  context.roundRect(gunMountX - 8, -1.2, 16, 2.4, 1.2);
  context.fill();
}

function drawPlasmaSquareBase(centerX, centerY, radiusX, radiusY, fillStyle, strokeStyle) {
  context.fillStyle = fillStyle;
  context.strokeStyle = strokeStyle;
  context.lineWidth = 2;
  context.beginPath();
  context.moveTo(centerX - radiusX * 0.7, centerY - radiusY);
  context.lineTo(centerX + radiusX * 0.7, centerY - radiusY);
  context.lineTo(centerX + radiusX, centerY - radiusY * 0.7);
  context.lineTo(centerX + radiusX, centerY + radiusY * 0.62);
  context.lineTo(centerX + radiusX * 0.62, centerY + radiusY);
  context.lineTo(centerX - radiusX * 0.62, centerY + radiusY);
  context.lineTo(centerX - radiusX, centerY + radiusY * 0.62);
  context.lineTo(centerX - radiusX, centerY - radiusY * 0.7);
  context.closePath();
  context.fill();
  context.stroke();

  context.strokeStyle = "rgba(246,225,189,0.13)";
  context.lineWidth = 1.4;
  context.beginPath();
  context.moveTo(centerX - radiusX * 0.62, centerY + radiusY * 0.68);
  context.lineTo(centerX + radiusX * 0.62, centerY + radiusY * 0.68);
  context.stroke();
}

function drawPlasmaMiddleBlock(centerX, centerY, radiusX, radiusY, fillStyle, strokeStyle) {
  context.fillStyle = fillStyle;
  context.strokeStyle = strokeStyle;
  context.lineWidth = 2;
  context.beginPath();
  context.moveTo(centerX - radiusX * 0.58, centerY - radiusY);
  context.lineTo(centerX + radiusX * 0.58, centerY - radiusY);
  context.lineTo(centerX + radiusX, centerY - radiusY * 0.35);
  context.lineTo(centerX + radiusX * 0.82, centerY + radiusY * 0.72);
  context.lineTo(centerX + radiusX * 0.32, centerY + radiusY);
  context.lineTo(centerX - radiusX * 0.32, centerY + radiusY);
  context.lineTo(centerX - radiusX * 0.82, centerY + radiusY * 0.72);
  context.lineTo(centerX - radiusX, centerY - radiusY * 0.35);
  context.closePath();
  context.fill();
  context.stroke();
}

function drawPlasmaOctagon(centerX, centerY, radiusX, radiusY, fillStyle, strokeStyle) {
  context.fillStyle = fillStyle;
  context.strokeStyle = strokeStyle;
  context.lineWidth = 2;
  context.beginPath();
  context.moveTo(centerX - radiusX * 0.52, centerY - radiusY);
  context.lineTo(centerX + radiusX * 0.52, centerY - radiusY);
  context.lineTo(centerX + radiusX, centerY - radiusY * 0.48);
  context.lineTo(centerX + radiusX, centerY + radiusY * 0.48);
  context.lineTo(centerX + radiusX * 0.52, centerY + radiusY);
  context.lineTo(centerX - radiusX * 0.52, centerY + radiusY);
  context.lineTo(centerX - radiusX, centerY + radiusY * 0.48);
  context.lineTo(centerX - radiusX, centerY - radiusY * 0.48);
  context.closePath();
  context.fill();
  context.stroke();
}

function drawPlasmaBeveledBase(centerX, centerY, radiusX, radiusY, fillStyle, strokeStyle) {
  context.fillStyle = fillStyle;
  context.strokeStyle = strokeStyle;
  context.lineWidth = 2;
  context.beginPath();
  context.moveTo(centerX - radiusX * 0.5, centerY - radiusY);
  context.lineTo(centerX + radiusX * 0.5, centerY - radiusY);
  context.lineTo(centerX + radiusX * 0.9, centerY - radiusY * 0.62);
  context.lineTo(centerX + radiusX, centerY - radiusY * 0.08);
  context.lineTo(centerX + radiusX * 0.78, centerY + radiusY * 0.66);
  context.lineTo(centerX + radiusX * 0.34, centerY + radiusY);
  context.lineTo(centerX - radiusX * 0.38, centerY + radiusY);
  context.lineTo(centerX - radiusX * 0.82, centerY + radiusY * 0.62);
  context.lineTo(centerX - radiusX, centerY - radiusY * 0.06);
  context.lineTo(centerX - radiusX * 0.9, centerY - radiusY * 0.64);
  context.closePath();
  context.fill();
  context.stroke();

  context.strokeStyle = "rgba(246,225,189,0.12)";
  context.lineWidth = 1.4;
  context.beginPath();
  context.moveTo(centerX - radiusX * 0.7, centerY + radiusY * 0.55);
  context.lineTo(centerX - radiusX * 0.26, centerY + radiusY * 0.76);
  context.lineTo(centerX + radiusX * 0.3, centerY + radiusY * 0.76);
  context.lineTo(centerX + radiusX * 0.72, centerY + radiusY * 0.5);
  context.stroke();
}

function drawRefineryModel(tower, definition) {
  context.save();
  context.translate(tower.x, tower.y);

  const pulse = 0.5 + Math.sin((tower.pulse || 0) * Math.PI * 2) * 0.5;
  const gradient = context.createLinearGradient(-30, -30, 28, 28);
  gradient.addColorStop(0, definition.topColor);
  gradient.addColorStop(0.58, definition.color);
  gradient.addColorStop(1, definition.bodyColor);

  context.fillStyle = "rgba(12,15,22,0.36)";
  context.beginPath();
  context.ellipse(-3, 18, 34, 18, 0, 0, Math.PI * 2);
  context.fill();

  context.fillStyle = definition.bodyColor;
  context.beginPath();
  context.roundRect(-30, -18, 60, 42, 8);
  context.fill();

  context.fillStyle = gradient;
  context.beginPath();
  context.roundRect(-25, -28, 50, 44, 8);
  context.fill();

  context.fillStyle = `rgba(134,221,192,${0.2 + pulse * 0.24})`;
  context.beginPath();
  context.arc(0, -6, 15 + pulse * 3, 0, Math.PI * 2);
  context.fill();

  context.strokeStyle = "rgba(242,188,100,0.28)";
  context.lineWidth = 3;
  context.beginPath();
  context.roundRect(-25, -28, 50, 44, 8);
  context.stroke();

  context.fillStyle = "rgba(246,225,189,0.62)";
  context.fillRect(-16, 20, 32, 5);
  context.restore();
}

function drawEnemies() {
  state.enemies.forEach(enemy => {
    const gradient = context.createRadialGradient(enemy.pos.x - 4, enemy.pos.y - 5, 2, enemy.pos.x, enemy.pos.y, enemy.radius + 3);
    gradient.addColorStop(0, "rgba(246,225,189,0.72)");
    gradient.addColorStop(0.42, enemy.color);
    gradient.addColorStop(1, "#242a36");

    context.fillStyle = "rgba(12,15,22,0.42)";
    context.beginPath();
    context.ellipse(enemy.pos.x - 3, enemy.pos.y + enemy.radius * 0.8, enemy.radius * 1.25, enemy.radius * 0.55, 0, 0, Math.PI * 2);
    context.fill();

    context.beginPath();
    context.arc(enemy.pos.x, enemy.pos.y, enemy.radius, 0, Math.PI * 2);
    context.fillStyle = gradient;
    context.fill();
    context.lineWidth = 2;
    context.strokeStyle = "rgba(246,225,189,0.34)";
    context.stroke();

    context.beginPath();
    context.arc(enemy.pos.x - enemy.radius * 0.22, enemy.pos.y - enemy.radius * 0.2, Math.max(2.5, enemy.radius * 0.22), 0, Math.PI * 2);
    context.fillStyle = "rgba(242,188,100,0.72)";
    context.fill();

    const width = enemy.radius * 2.4;
    context.fillStyle = "rgba(12,15,22,0.36)";
    context.fillRect(enemy.pos.x - width / 2, enemy.pos.y - enemy.radius - 12, width, 4);
    context.fillStyle = "rgba(120,215,177,0.78)";
    context.fillRect(enemy.pos.x - width / 2, enemy.pos.y - enemy.radius - 12, width * Math.max(0, enemy.hp / enemy.maxHp), 4);
  });
}

function drawProjectiles() {
  state.projectiles.forEach(projectile => {
    const t = 1 - projectile.life / projectile.maxLife;
    const head = {
      x: lerp(projectile.from.x, projectile.to.x, t),
      y: lerp(projectile.from.y, projectile.to.y, t)
    };
    const tail = {
      x: lerp(projectile.from.x, projectile.to.x, Math.max(0, t - 0.16)),
      y: lerp(projectile.from.y, projectile.to.y, Math.max(0, t - 0.16))
    };
    context.globalAlpha = Math.max(0, projectile.life / projectile.maxLife);
    context.beginPath();
    context.moveTo(tail.x, tail.y);
    context.lineTo(head.x, head.y);
    context.strokeStyle = projectile.color;
    context.lineWidth = 6;
    context.stroke();
    context.beginPath();
    context.arc(head.x, head.y, 3.5, 0, Math.PI * 2);
    context.fillStyle = projectile.color;
    context.fill();
    context.globalAlpha = 1;
  });
}

function drawPlacementGhost() {
  if (!state.placementGhost.visible || !state.selectedTowerId) {
    return;
  }
  const definition = towerDefinitions[state.selectedTowerId];
  const valid = isValidPlacement(state.placementGhost, definition) && state.coins >= towerCost(definition);
  const building = definition.canPlaceOnRooftop === false ? null : buildingAt(state.placementGhost);
  const ghostTower = {
    id: definition.id,
    x: state.placementGhost.x,
    y: state.placementGhost.y,
    level: 1,
    cooldown: 0,
    pulse: 0.35,
    angle: -Math.PI / 2,
    spin: 0,
    barrelIndex: 0,
    shotsFired: 0,
    heightRangeBonus: building?.rangeBonus || 1,
    recoils: definition.barrels.map(() => 0),
    muzzleFlash: null
  };

  if (definition.kind !== "infrastructure") {
    context.globalAlpha = 0.055;
    context.beginPath();
    context.arc(state.placementGhost.x, state.placementGhost.y, towerRange(definition, ghostTower), 0, Math.PI * 2);
    context.fillStyle = valid ? definition.color : palette.invalid;
    context.fill();
  }

  if (building) {
    context.globalAlpha = valid ? 0.9 : 0.35;
    context.strokeStyle = valid ? "rgba(242,188,100,0.78)" : "rgba(217,95,99,0.72)";
    context.lineWidth = 3;
    context.beginPath();
    context.roundRect(building.x + 4, building.y + 4, building.width - 8, building.height - 8, 7);
    context.stroke();
  }

  context.globalAlpha = valid ? 0.86 : 0.48;
  drawTowerModel(ghostTower, definition);
  context.globalAlpha = 1;

  if (valid && building) {
    const label = building.rangeBonus > 1
      ? `Roof +${Math.round((building.rangeBonus - 1) * 100)}% range`
      : "Ruined roof: no bonus";
    context.fillStyle = "rgba(242,188,100,0.9)";
    context.font = "700 14px Inter, system-ui, sans-serif";
    context.fillText(label, state.placementGhost.x + 26, state.placementGhost.y - 26);
  }

  if (!valid) {
    context.beginPath();
    context.arc(state.placementGhost.x, state.placementGhost.y, 35, 0, Math.PI * 2);
    context.strokeStyle = palette.invalid;
    context.lineWidth = 4;
    context.stroke();
  }
  context.globalAlpha = 1;
}

function drawGameOver() {
  if (state.stability > 0) {
    return;
  }
  context.fillStyle = "rgba(39,49,63,0.32)";
  context.fillRect(0, 0, WORLD.width, WORLD.height);
  context.fillStyle = "#ffffff";
  context.font = "800 56px Inter, sans-serif";
  context.textAlign = "center";
  context.fillText("City Overloaded", WORLD.width / 2, WORLD.height / 2 - 12);
  context.font = "700 22px Inter, sans-serif";
  context.fillText("Refresh to try a cleaner traffic plan", WORLD.width / 2, WORLD.height / 2 + 34);
}

function roundedRect(x, y, width, height, radius, color) {
  context.beginPath();
  context.roundRect(x, y, width, height, radius);
  context.fillStyle = color;
  context.fill();
}

function drawRaisedBlock(building) {
  const { x, y, width, height, sideColor, topColor, levels } = building;
  const lift = building.ruined ? 5 : 7 + levels * 5;
  const glowColor = building.ruined
    ? "rgba(180,130,255,0.45)"
    : building.topColor.includes("70") || building.topColor.includes("60")
      ? "rgba(120,240,150,0.45)"
      : building.topColor.includes("7d")
        ? "rgba(95,175,255,0.45)"
        : "rgba(120,235,245,0.45)";

  context.fillStyle = palette.buildingShadow;
  context.beginPath();
  context.roundRect(x + 8, y + 12, width, height + lift * 0.4, 10);
  context.fill();

  context.fillStyle = sideColor;
  context.beginPath();
  context.roundRect(x, y + lift, width, height, 10);
  context.fill();

  context.fillStyle = "rgba(12,15,22,0.22)";
  context.beginPath();
  context.roundRect(x + width - 10, y + lift + 6, 10, height - 12, 6);
  context.fill();

  const gradient = context.createLinearGradient(x, y, x + width, y + height);
  gradient.addColorStop(0, hexToRgba(topColor, 0.98));
  gradient.addColorStop(0.6, hexToRgba(sideColor, 0.96));
  gradient.addColorStop(1, "rgba(24,30,42,0.98)");
  context.fillStyle = gradient;
  context.beginPath();
  context.roundRect(x, y, width, height, 10);
  context.fill();

  context.strokeStyle = "rgba(105,170,215,0.28)";
  context.lineWidth = 2.2;
  context.beginPath();
  context.roundRect(x + 2, y + 2, width - 4, height - 4, 9);
  context.stroke();

  context.strokeStyle = glowColor;
  context.lineWidth = 4;
  const corner = 16;
  [
    [x + 7, y + 7, 1, 1],
    [x + width - 7, y + 7, -1, 1],
    [x + 7, y + height - 7, 1, -1],
    [x + width - 7, y + height - 7, -1, -1]
  ].forEach(([cx, cy, sx, sy]) => {
    context.beginPath();
    context.moveTo(cx, cy + sy * corner);
    context.lineTo(cx, cy);
    context.lineTo(cx + sx * corner, cy);
    context.stroke();
  });
}

function drawIntactBuildingDetails(building) {
  context.fillStyle = "rgba(170,220,245,0.22)";
  context.fillRect(building.x + 20, building.y + 18, building.width * 0.46, 4);
  context.fillStyle = "rgba(170,220,245,0.1)";
  context.fillRect(building.x + 20, building.y + 33, building.width * 0.34, 3);
  context.fillStyle = "rgba(242,188,100,0.35)";
  context.fillRect(building.x + building.width - 26, building.y + 14, 7, 7 + building.levels * 2);
}

function drawRuinedBuildingDetails(building) {
  context.strokeStyle = "rgba(246,225,189,0.16)";
  context.lineWidth = 3;
  context.beginPath();
  context.moveTo(building.x + 18, building.y + 20);
  context.lineTo(building.x + 38, building.y + 38);
  context.lineTo(building.x + 26, building.y + 58);
  context.moveTo(building.x + building.width - 26, building.y + 18);
  context.lineTo(building.x + building.width - 48, building.y + 42);
  context.lineTo(building.x + building.width - 36, building.y + 66);
  context.stroke();

  context.fillStyle = "rgba(12,15,22,0.22)";
  context.fillRect(building.x + 18, building.y + building.height - 18, building.width - 36, 8);
  context.fillStyle = "rgba(242,188,100,0.1)";
  context.fillRect(building.x + 34, building.y + 28, building.width - 68, 5);
}

function syncUI() {
  ui.stability.textContent = Math.round(state.stability);
  ui.coins.textContent = Math.round(state.coins);
  ui.medals.textContent = Math.round(state.biomass);
  ui.wave.textContent = String(state.wave);
  ui.score.textContent = String(state.score);
  syncBuildControls();
}

function setScreen(screen) {
  state.screen = screen;
  if (screen !== "game") {
    state.paused = false;
    state.baseOverlayOpen = false;
  }
  ui.mainMenu.classList.toggle("hidden", screen !== "menu");
  ui.campaignScreen.classList.toggle("hidden", screen !== "campaign");
  ui.arsenalScreen.classList.toggle("hidden", screen !== "arsenal");
  ui.runResult.classList.add("hidden");

  const gameplayHidden = screen !== "game";
  ui.towerbar.classList.toggle("hidden", gameplayHidden);
  ui.startWave.parentElement.classList.toggle("hidden", gameplayHidden);
  ui.refineryButton.parentElement.classList.toggle("hidden", gameplayHidden);
  ui.stability.parentElement.parentElement.classList.toggle("hidden", gameplayHidden);
  ui.towerInspector.classList.add("hidden");

  if (screen === "arsenal") {
    buildArsenal();
  } else if (screen === "campaign") {
    state.campaignBriefingOpen = false;
    buildCampaignMapV2();
  } else if (screen === "menu") {
    buildModeList();
    buildDifficultyList();
    buildMapList();
  }
}

function buildCampaignMapV2() {
  const difficulty = currentDifficulty();
  ui.campaignTitle.textContent = `${difficulty.name} Campaign`;
  ui.campaignMap.innerHTML = "";
  bindCampaignCamera();

  const content = document.createElement("div");
  content.className = "campaign-content";
  ui.campaignMap.appendChild(content);

  content.appendChild(buildCampaignMapTexture());

  const routeLayer = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  routeLayer.classList.add("campaign-routes");
  routeLayer.setAttribute("viewBox", "0 0 100 100");
  routeLayer.setAttribute("preserveAspectRatio", "none");
  const drawnLinks = new Set();
  mapDefinitions.forEach(map => {
    map.links.forEach(linkId => {
      const linked = mapDefinitions.find(item => item.id === linkId);
      if (!linked) {
        return;
      }

      const key = [map.id, linked.id].sort().join("-");
      if (drawnLinks.has(key)) {
        return;
      }
      drawnLinks.add(key);

      const route = document.createElementNS("http://www.w3.org/2000/svg", "path");
      const midX = (map.planetX + linked.planetX) / 2;
      const midY = (map.planetY + linked.planetY) / 2 - 4;
      route.setAttribute("d", `M ${map.planetX} ${map.planetY} Q ${midX} ${midY} ${linked.planetX} ${linked.planetY}`);
      route.classList.add("campaign-route");
      routeLayer.appendChild(route);
    });
  });
  content.appendChild(routeLayer);

  mapDefinitions.forEach(map => {
    const reachable = isCampaignNodeReachable(map);
    const current = map.id === state.currentCampaignNodeId;
    const selected = state.campaignBriefingOpen && state.selectedMapId === map.id;
    const button = document.createElement("button");
    button.className = `campaign-node theme-${map.battleTheme} ${selected ? "active" : ""} ${current ? "current" : ""} ${reachable ? "reachable" : "distant"} risk-${map.risk.toLowerCase().replace(/\s+/g, "-")}`;
    button.style.setProperty("--node-x", `${map.planetX}%`);
    button.style.setProperty("--node-y", `${map.planetY}%`);
    button.innerHTML = `
      <i></i>
      <b>${map.name}</b>
      <span>${map.type} / ${map.risk} / ${campaignNodeStars(map)}</span>
    `;
    button.addEventListener("click", () => {
      state.selectedMapId = map.id;
      state.campaignBriefingOpen = true;
      buildCampaignMapV2();
    });
    content.appendChild(button);
  });

  applyCampaignCamera();
  if (!state.campaignCamera.fitted) {
    fitCampaignCamera();
    state.campaignCamera.fitted = true;
  }

  ui.campaignStartButton.classList.toggle("hidden", !state.campaignBriefingOpen);
  ui.campaignStartButton.disabled = !isSelectedCampaignNodeReachable();
  ui.campaignStartButton.textContent = isSelectedCampaignNodeReachable() ? "Start Mission" : "Reach Adjacent Node First";
  ui.campaignKicker.parentElement.classList.toggle("hidden", !state.campaignBriefingOpen);
  if (!state.campaignBriefingOpen) {
    return;
  }

  const map = currentMap();
  ui.campaignKicker.textContent = `${difficulty.name} / ${map.type}`;
  ui.campaignMapName.textContent = map.name;
  ui.campaignMapText.innerHTML = `
    <span><b>Risk:</b> ${map.risk} / difficulty x${(map.difficulty * difficulty.multiplier).toFixed(2)}</span>
    <span><b>Biome:</b> ${map.biome}</span>
    <span><b>Route:</b> ${map.terrain}</span>
    <span><b>Threats:</b> ${map.threats}</span>
    <span><b>Reward:</b> ${map.reward}. ${map.medalReward} medals.</span>
    <span><b>Waves:</b> ${map.wavesToWin}. Difficulty reward: ${difficulty.reward}</span>
  `;
}

function buildCampaignMapTexture() {
  const texture = document.createElement("div");
  texture.className = "campaign-map-texture";

  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.classList.add("campaign-terrain-svg");
  svg.setAttribute("viewBox", "0 0 100 100");
  svg.setAttribute("preserveAspectRatio", "none");

  const terrainPatches = [
    { className: "harbor", d: "M3 77 C9 70 18 70 27 74 C34 78 35 89 25 94 C15 99 5 92 3 77Z" },
    { className: "factory", d: "M17 61 C25 53 42 54 49 63 C47 73 35 80 24 75 C16 72 13 67 17 61Z" },
    { className: "frozen", d: "M30 71 C38 65 50 68 55 78 C49 88 34 90 28 82 C25 78 26 74 30 71Z" },
    { className: "urban", d: "M23 44 C33 34 54 35 61 48 C56 60 36 62 25 55 C20 52 19 48 23 44Z" },
    { className: "energy", d: "M55 22 C64 14 78 18 81 30 C77 43 60 44 53 34 C50 29 51 25 55 22Z" },
    { className: "corrupted", d: "M47 69 C58 57 75 61 80 74 C75 88 58 91 48 81 C44 77 44 73 47 69Z" },
    { className: "orbital", d: "M68 42 C78 33 94 37 97 50 C94 66 75 69 66 57 C63 51 64 46 68 42Z" },
    { className: "final", d: "M84 39 C93 31 101 39 101 55 C99 72 88 78 79 68 C76 56 78 45 84 39Z" }
  ];
  terrainPatches.forEach(patch => appendSvgPath(svg, patch.d, `campaign-landmass ${patch.className}`));

  const roads = [
    { className: "main", d: "M8 84 C15 79 19 72 25 70 C32 67 38 75 45 68 C51 62 48 49 58 47 C66 45 69 34 76 35 C83 36 86 46 92 51" },
    { className: "main", d: "M12 82 C20 65 29 57 39 55 C49 53 54 40 63 35 C71 31 79 38 86 48" },
    { className: "minor", d: "M24 70 C31 69 34 74 37 78" },
    { className: "minor", d: "M30 58 C35 49 41 46 48 45" },
    { className: "minor", d: "M44 62 C50 65 54 72 55 80" },
    { className: "minor", d: "M61 56 C67 55 72 61 73 68" },
    { className: "minor", d: "M72 35 C76 43 80 47 86 49" }
  ];
  roads.forEach(road => appendSvgPath(svg, road.d, `campaign-map-road ${road.className}`));

  const ruins = [
    { x: 7, y: 75, w: 10, h: 8, tone: "harbor" },
    { x: 15, y: 79, w: 12, h: 7, tone: "harbor" },
    { x: 23, y: 52, w: 13, h: 12, tone: "urban" },
    { x: 34, y: 47, w: 15, h: 11, tone: "urban" },
    { x: 55, y: 50, w: 12, h: 10, tone: "urban" },
    { x: 18, y: 64, w: 14, h: 10, tone: "factory" },
    { x: 34, y: 60, w: 13, h: 9, tone: "factory" },
    { x: 59, y: 25, w: 14, h: 12, tone: "energy" },
    { x: 69, y: 25, w: 10, h: 9, tone: "energy" },
    { x: 69, y: 48, w: 15, h: 11, tone: "orbital" },
    { x: 82, y: 52, w: 13, h: 9, tone: "orbital" },
    { x: 85, y: 41, w: 10, h: 12, tone: "final" }
  ];
  ruins.forEach(cluster => appendCampaignRuinCluster(svg, cluster));

  const scars = [
    { className: "snow", d: "M29 74 C35 70 42 70 49 76 M33 80 C40 76 47 78 53 83 M37 70 L42 86" },
    { className: "infection", d: "M55 70 C61 66 67 66 75 72 M58 77 C64 72 70 75 78 82 M65 62 C65 70 68 76 75 85" },
    { className: "fracture", d: "M86 43 C90 49 90 56 86 65 M91 47 C96 53 96 61 92 70 M81 58 C87 59 91 63 95 69" }
  ];
  scars.forEach(scar => appendSvgPath(svg, scar.d, `campaign-surface-mark ${scar.className}`));

  const sites = [
    { className: "crater", cx: 17, cy: 86, r: 2.2 },
    { className: "crater", cx: 42, cy: 52, r: 2.6 },
    { className: "crater", cx: 51, cy: 76, r: 2.8 },
    { className: "nest", cx: 72, cy: 70, r: 3.6 },
    { className: "citadel", cx: 91, cy: 55, r: 4.2 }
  ];
  sites.forEach(site => appendSvgCircle(svg, site));

  texture.appendChild(svg);
  return texture;
}

function campaignNodeStars(map) {
  if (map.risk === "Low") {
    return "Risk I";
  }
  if (map.risk === "Medium") {
    return "Risk II";
  }
  if (map.risk === "High") {
    return "Risk III";
  }
  if (map.risk === "Very High") {
    return "Risk IV";
  }
  return "Risk V";
}

function appendSvgPath(parent, d, className) {
  const pathElement = document.createElementNS("http://www.w3.org/2000/svg", "path");
  pathElement.setAttribute("d", d);
  pathElement.setAttribute("class", className);
  parent.appendChild(pathElement);
}

function appendSvgCircle(parent, site) {
  const circle = document.createElementNS("http://www.w3.org/2000/svg", "circle");
  circle.setAttribute("cx", site.cx);
  circle.setAttribute("cy", site.cy);
  circle.setAttribute("r", site.r);
  circle.setAttribute("class", `campaign-site ${site.className}`);
  parent.appendChild(circle);
}

function appendCampaignRuinCluster(parent, cluster) {
  const group = document.createElementNS("http://www.w3.org/2000/svg", "g");
  group.setAttribute("class", `campaign-ruin-cluster ${cluster.tone}`);
  const blockWidth = cluster.w / 4.8;
  const blockHeight = cluster.h / 3.6;

  for (let row = 0; row < 3; row += 1) {
    for (let col = 0; col < 4; col += 1) {
      if ((row + col + Math.round(cluster.x)) % 3 === 0) {
        continue;
      }
      const rect = document.createElementNS("http://www.w3.org/2000/svg", "rect");
      const jitterX = ((row * 7 + col * 3) % 5) * 0.13;
      const jitterY = ((row * 5 + col * 4) % 4) * 0.14;
      rect.setAttribute("x", (cluster.x + col * blockWidth * 1.08 + jitterX).toFixed(2));
      rect.setAttribute("y", (cluster.y + row * blockHeight * 1.08 + jitterY).toFixed(2));
      rect.setAttribute("width", (blockWidth * (0.72 + ((row + col) % 2) * 0.18)).toFixed(2));
      rect.setAttribute("height", (blockHeight * (0.68 + ((row * col + 1) % 2) * 0.22)).toFixed(2));
      rect.setAttribute("rx", "0.25");
      group.appendChild(rect);
    }
  }

  parent.appendChild(group);
}

function isCampaignNodeReachable(map) {
  const current = mapDefinitions.find(item => item.id === state.currentCampaignNodeId) || mapDefinitions[0];
  return map.id === current.id || current.links.includes(map.id);
}

function isSelectedCampaignNodeReachable() {
  const map = currentMap();
  return isCampaignNodeReachable(map);
}

function fitCampaignCamera() {
  const rect = ui.campaignMap.getBoundingClientRect();
  state.campaignCamera.zoom = Math.min(0.82, Math.max(0.58, rect.width / 1700));
  state.campaignCamera.x = Math.max(-320, rect.width * 0.06);
  state.campaignCamera.y = Math.max(-170, rect.height * 0.05);
  applyCampaignCamera();
}

function applyCampaignCamera() {
  const content = ui.campaignMap.querySelector(".campaign-content");
  if (!content) {
    return;
  }
  const camera = state.campaignCamera;
  content.style.transform = `translate(${camera.x}px, ${camera.y}px) scale(${camera.zoom})`;
}

function buildCampaignMap() {
  const difficulty = currentDifficulty();
  ui.campaignTitle.textContent = `${difficulty.name} Campaign`;
  ui.campaignMap.innerHTML = "";

  mapDefinitions.forEach((map, index) => {
    const unlocked = completedMapsForCurrentDifficulty() >= map.unlockAt;
    const button = document.createElement("button");
    button.className = `campaign-node ${state.selectedMapId === map.id ? "active" : ""} ${unlocked ? "" : "locked"}`;
    button.style.setProperty("--node-x", `${map.planetX}%`);
    button.style.setProperty("--node-y", `${map.planetY}%`);
    button.disabled = !unlocked;
    button.innerHTML = `<b>${map.name}</b><span>${unlocked ? `${map.wavesToWin} waves · ${map.medalReward} medals` : "Locked"}</span>`;
    button.addEventListener("click", () => {
      state.selectedMapId = map.id;
      buildCampaignMap();
    });
    ui.campaignMap.appendChild(button);

    if (!unlocked && state.selectedMapId === map.id) {
      state.selectedMapId = mapDefinitions[Math.max(0, index - 1)].id;
    }
  });

  const map = currentMap();
  ui.campaignKicker.textContent = `${difficulty.name} Defense Point`;
  ui.campaignMapName.textContent = map.name;
  ui.campaignMapText.textContent = `${map.terrain} ${map.threats} Reward: ${map.reward}. Difficulty reward: ${difficulty.reward}`;
}

function showCampaignIntro() {
  if (!isSelectedCampaignNodeReachable()) {
    return;
  }

  const map = currentMap();
  const difficulty = currentDifficulty();
  ui.storyText.textContent = `The bastion command authorizes ${difficulty.name} protocol. Your first Plasma Cannon prototype is deployed to ${map.name}. ${map.terrain} Enemy forecast: ${map.threats}`;
  ui.storyModal.classList.remove("hidden");
}

function startSelectedRun() {
  resetRun();
  setScreen("game");
}

function buildArsenal() {
  ui.arsenalGrid.innerHTML = "";
  const wallet = document.createElement("div");
  wallet.className = "tech-wallet";
  wallet.innerHTML = `<b>Medals: ${profile.medals}</b><span>Wheel: zoom / drag: move tree</span>`;
  ui.arsenalGrid.appendChild(wallet);

  const controls = document.createElement("div");
  controls.className = "tech-camera-controls";
  controls.innerHTML = `
    <button type="button" data-camera="out" aria-label="Zoom out">-</button>
    <button type="button" data-camera="reset" aria-label="Fit tree">Fit</button>
    <button type="button" data-camera="in" aria-label="Zoom in">+</button>
    <span id="techZoomLabel">90%</span>
  `;
  ui.arsenalGrid.appendChild(controls);

  const content = document.createElement("div");
  content.className = "tech-content";
  ui.arsenalGrid.appendChild(content);

  const lines = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  lines.classList.add("tech-lines");
  lines.setAttribute("viewBox", "0 0 100 100");
  lines.setAttribute("preserveAspectRatio", "none");
  arsenalDefinitions.forEach(item => {
    item.parents.forEach(parentId => {
      const parent = arsenalDefinitions.find(node => node.id === parentId);
      if (!parent) {
        return;
      }

      const connector = document.createElementNS("http://www.w3.org/2000/svg", "path");
      connector.setAttribute("d", buildTechConnectorPath(parent, item));
      connector.classList.add(hasUpgrade(parent.id) && hasUpgrade(item.id) ? "owned" : isArsenalItemUnlocked(item) ? "available" : "locked");
      lines.appendChild(connector);
    });
  });
  content.appendChild(lines);

  arsenalDefinitions.forEach(item => {
    const unlocked = isArsenalItemUnlocked(item);
    const purchased = hasUpgrade(item.id);
    const card = document.createElement("button");
    card.className = `tech-node branch-${item.branch.toLowerCase()} ${item.future ? "future" : purchased ? "owned" : unlocked ? "available" : "locked"}`;
    card.style.left = `${item.x}%`;
    card.style.top = `${item.y}%`;
    card.disabled = item.future || !unlocked || purchased || profile.medals < item.cost;
    card.innerHTML = `
      <b>${item.name}</b>
      <span>${item.future ? "Future" : purchased ? "Owned" : unlocked ? `${item.cost} medals` : "Locked"}</span>
    `;
    card.title = `${item.type}: ${item.text}`;
    card.addEventListener("click", () => buyArsenalItem(item));
    content.appendChild(card);
  });

  controls.querySelectorAll("button").forEach(button => {
    button.addEventListener("click", () => {
      const action = button.dataset.camera;
      if (action === "reset") {
        fitArsenalCamera();
      } else {
        zoomArsenal(action === "in" ? 1.16 : 0.86, ui.arsenalGrid.clientWidth / 2, ui.arsenalGrid.clientHeight / 2);
      }
      applyArsenalCamera();
    });
  });

  if (!state.arsenalCamera.fitted) {
    fitArsenalCamera();
    state.arsenalCamera.fitted = true;
  }
  bindArsenalCamera();
  applyArsenalCamera();
}

function buildTechConnectorPath(parent, item) {
  const midX = (parent.x + item.x) / 2;
  return `M ${parent.x} ${parent.y} C ${midX} ${parent.y}, ${midX} ${item.y}, ${item.x} ${item.y}`;
}

function bindArsenalCamera() {
  if (ui.arsenalGrid.dataset.cameraBound === "true") {
    return;
  }

  ui.arsenalGrid.dataset.cameraBound = "true";

  ui.arsenalGrid.addEventListener("wheel", event => {
    if (state.screen !== "arsenal") {
      return;
    }

    event.preventDefault();
    const rect = ui.arsenalGrid.getBoundingClientRect();
    const factor = event.deltaY < 0 ? 1.12 : 0.89;
    zoomArsenal(factor, event.clientX - rect.left, event.clientY - rect.top);
    applyArsenalCamera();
  }, { passive: false });

  ui.arsenalGrid.addEventListener("pointerdown", event => {
    if (event.target.closest(".tech-node, .tech-camera-controls, .tech-wallet")) {
      return;
    }

    state.arsenalCamera.dragging = true;
    state.arsenalCamera.dragStartX = event.clientX;
    state.arsenalCamera.dragStartY = event.clientY;
    state.arsenalCamera.originX = state.arsenalCamera.x;
    state.arsenalCamera.originY = state.arsenalCamera.y;
    ui.arsenalGrid.setPointerCapture(event.pointerId);
  });

  ui.arsenalGrid.addEventListener("pointermove", event => {
    if (!state.arsenalCamera.dragging) {
      return;
    }

    state.arsenalCamera.x = state.arsenalCamera.originX + event.clientX - state.arsenalCamera.dragStartX;
    state.arsenalCamera.y = state.arsenalCamera.originY + event.clientY - state.arsenalCamera.dragStartY;
    applyArsenalCamera();
  });

  ui.arsenalGrid.addEventListener("pointerup", event => {
    state.arsenalCamera.dragging = false;
    if (ui.arsenalGrid.hasPointerCapture(event.pointerId)) {
      ui.arsenalGrid.releasePointerCapture(event.pointerId);
    }
  });

  ui.arsenalGrid.addEventListener("pointercancel", () => {
    state.arsenalCamera.dragging = false;
  });

  ui.arsenalGrid.addEventListener("pointerleave", () => {
    state.arsenalCamera.dragging = false;
  });
}

function bindCampaignCamera() {
  if (ui.campaignMap.dataset.cameraBound === "true") {
    return;
  }
  ui.campaignMap.dataset.cameraBound = "true";

  ui.campaignMap.addEventListener("pointerdown", event => {
    if (event.target.closest(".campaign-node")) {
      return;
    }
    state.campaignCamera.dragging = true;
    state.campaignCamera.dragStartX = event.clientX;
    state.campaignCamera.dragStartY = event.clientY;
    state.campaignCamera.originX = state.campaignCamera.x;
    state.campaignCamera.originY = state.campaignCamera.y;
    ui.campaignMap.setPointerCapture(event.pointerId);
  });

  ui.campaignMap.addEventListener("pointermove", event => {
    if (!state.campaignCamera.dragging) {
      return;
    }
    state.campaignCamera.x = state.campaignCamera.originX + event.clientX - state.campaignCamera.dragStartX;
    state.campaignCamera.y = state.campaignCamera.originY + event.clientY - state.campaignCamera.dragStartY;
    applyCampaignCamera();
  });

  ui.campaignMap.addEventListener("pointerup", event => {
    state.campaignCamera.dragging = false;
    if (ui.campaignMap.hasPointerCapture(event.pointerId)) {
      ui.campaignMap.releasePointerCapture(event.pointerId);
    }
  });

  ui.campaignMap.addEventListener("pointercancel", () => {
    state.campaignCamera.dragging = false;
  });

  ui.campaignMap.addEventListener("wheel", event => {
    event.preventDefault();
    const camera = state.campaignCamera;
    const rect = ui.campaignMap.getBoundingClientRect();
    const before = {
      x: (event.clientX - rect.left - camera.x) / camera.zoom,
      y: (event.clientY - rect.top - camera.y) / camera.zoom
    };
    const zoomFactor = event.deltaY < 0 ? 1.1 : 0.9;
    camera.zoom = clamp(camera.zoom * zoomFactor, 0.46, 1.45);
    camera.x = event.clientX - rect.left - before.x * camera.zoom;
    camera.y = event.clientY - rect.top - before.y * camera.zoom;
    applyCampaignCamera();
  }, { passive: false });
}

function zoomArsenal(factor, viewportX, viewportY) {
  const camera = state.arsenalCamera;
  const previousZoom = camera.zoom;
  const nextZoom = clamp(previousZoom * factor, 0.55, 1.85);
  const worldX = (viewportX - camera.x) / previousZoom;
  const worldY = (viewportY - camera.y) / previousZoom;
  camera.zoom = nextZoom;
  camera.x = viewportX - worldX * nextZoom;
  camera.y = viewportY - worldY * nextZoom;
}

function applyArsenalCamera() {
  const content = ui.arsenalGrid.querySelector(".tech-content");
  if (!content) {
    return;
  }

  const camera = state.arsenalCamera;
  const gridWidth = ui.arsenalGrid.clientWidth;
  const gridHeight = ui.arsenalGrid.clientHeight;
  const scaledWidth = content.offsetWidth * camera.zoom;
  const scaledHeight = content.offsetHeight * camera.zoom;
  const minX = Math.min(120, gridWidth - scaledWidth - 120);
  const minY = Math.min(120, gridHeight - scaledHeight - 120);
  camera.x = clamp(camera.x, minX, 120);
  camera.y = clamp(camera.y, minY, 120);
  content.style.transform = `translate(${camera.x}px, ${camera.y}px) scale(${camera.zoom})`;

  const label = document.getElementById("techZoomLabel");
  if (label) {
    label.textContent = `${Math.round(camera.zoom * 100)}%`;
  }
}

function fitArsenalCamera() {
  const content = ui.arsenalGrid.querySelector(".tech-content");
  if (!content) {
    return;
  }

  const camera = state.arsenalCamera;
  camera.zoom = 0.78;
  camera.x = (ui.arsenalGrid.clientWidth - content.offsetWidth * camera.zoom) / 2;
  camera.y = (ui.arsenalGrid.clientHeight - content.offsetHeight * camera.zoom) / 2;
}

function isArsenalItemUnlocked(item) {
  if (item.unlocked || item.id === "plasmaCore") {
    return true;
  }
  if (item.unlockAt && profile.completedMaps < item.unlockAt) {
    return false;
  }
  return item.parents.every(parentId => hasUpgrade(parentId));
}

function buyArsenalItem(item) {
  if (item.future || !isArsenalItemUnlocked(item) || hasUpgrade(item.id) || profile.medals < item.cost) {
    return;
  }

  profile.medals -= item.cost;
  profile.purchased[item.id] = true;
  saveProfile();
  buildArsenal();
  buildTowerBar();
}

function buildMapList() {
  const map = currentMap();
  const difficulty = currentDifficulty();
  const endlessVariant = endlessVariantDefinitions.find(item => item.id === state.endlessVariantId) || endlessVariantDefinitions[0];
  ui.selectedMapKicker.textContent = state.runMode === "endless" ? "Endless Arena Select" : "Campaign Command";
  ui.selectedMapName.textContent = state.runMode === "endless" ? "Choose Arena" : `${difficulty.name} Campaign`;

  if (state.runMode === "endless") {
    ui.selectedMapReward.innerHTML = `${endlessVariant.name}. ${endlessVariant.text}<div class="endless-map-list">${buildEndlessMapCards(endlessVariant)}</div>`;
    bindEndlessMapCards();
  } else {
    ui.selectedMapReward.textContent = `Difficulty reward: ${difficulty.reward}. Press Play to enter the planet campaign map.`;
  }
}

function buildEndlessMapCards(endlessVariant) {
  return mapDefinitions.map(map => {
    const unlocked = true;
    const scoreKey = `${endlessVariant.scoreKey}_${map.id}`;
    const score = profile[scoreKey] || 0;
    return `
      <button class="endless-map-card ${state.selectedMapId === map.id ? "active" : ""} ${unlocked ? "" : "locked"}" data-map-id="${map.id}" ${unlocked ? "" : "disabled"}>
        <b>${map.name}</b>
        <span>${unlocked ? `Max score: ${score}` : "Locked by campaign progress."}</span>
      </button>
    `;
  }).join("");
}

function bindEndlessMapCards() {
  ui.selectedMapReward.querySelectorAll(".endless-map-card").forEach(button => {
    button.addEventListener("click", () => {
      state.selectedMapId = button.dataset.mapId;
      buildMapList();
    });
  });
}

function buildModeList() {
  ui.modeList.innerHTML = "";
  modeDefinitions.forEach(mode => {
    const button = document.createElement("button");
    button.className = `mode-card ${state.runMode === mode.id ? "active" : ""}`;
    button.innerHTML = `<b>${mode.name}</b><span>${mode.text}</span>`;
    button.addEventListener("click", () => {
      state.runMode = mode.id;
      buildModeList();
      buildDifficultyList();
      buildMapList();
    });
    ui.modeList.appendChild(button);
  });
}

function buildDifficultyList() {
  ui.difficultyList.innerHTML = "";
  ui.difficultyList.classList.toggle("endless-variants", state.runMode === "endless");

  if (state.runMode === "endless") {
    endlessVariantDefinitions.forEach(variant => {
      const button = document.createElement("button");
      button.className = `difficulty-card endless-card ${state.endlessVariantId === variant.id ? "active" : ""}`;
      button.innerHTML = `<b>${variant.name}</b><span>${variant.text}<br>Max score: ${profile[variant.scoreKey] || 0}</span>`;
      button.addEventListener("click", () => {
        state.endlessVariantId = variant.id;
        buildDifficultyList();
        buildMapList();
      });
      ui.difficultyList.appendChild(button);
    });
    return;
  }

  difficultyDefinitions.forEach((difficulty, index) => {
    const unlocked = profile.completedDifficulties >= difficulty.unlockAt;
    const button = document.createElement("button");
    button.className = `difficulty-card ${state.selectedDifficultyId === difficulty.id ? "active" : ""} ${unlocked ? "" : "locked"}`;
    button.disabled = !unlocked;
    button.innerHTML = `<b>${difficulty.name}</b><span>${unlocked ? difficulty.reward : "Complete previous difficulty to unlock."}</span>`;
    button.addEventListener("click", () => {
      state.selectedDifficultyId = difficulty.id;
      buildDifficultyList();
      buildMapList();
    });
    ui.difficultyList.appendChild(button);

    if (!unlocked && state.selectedDifficultyId === difficulty.id) {
      state.selectedDifficultyId = difficultyDefinitions[Math.max(0, index - 1)].id;
    }
  });
}

function resetRun() {
  state.stability = 100;
  state.coins = 140;
  state.biomass = 0;
  state.medals = 0;
  state.score = 0;
  state.wave = 0;
  state.speed = 1;
  state.runningWave = false;
  state.runEnded = false;
  state.paused = false;
  state.baseOverlayOpen = false;
  state.selectedTowerId = "plasma";
  state.deleteMode = false;
  state.inspectorTimer = 0;
  state.refineryCapacityBonus = 0;
  state.runPerks = {};
  state.selectedPlacedTower = null;
  state.towers = [];
  state.enemies = [];
  state.projectiles = [];
  state.spawnQueue = [];
  state.spawnTimer = 0;
  state.autoStartTimer = 0;
  state.purchaseCounts = {};
  state.runUnlockedTowers = { plasma: true };
  state.modifiers = {
    range: 1,
    cost: 1,
    rewards: 1,
    plasmaRate: 1,
    slowDuration: 1,
    chainDamage: 0,
    sniperDamage: 0,
    lateDamage: 0,
    refineryRate: 1,
    refineryYield: 1
  };
  ui.speedToggle.textContent = "1x";
  ui.speedToggle.setAttribute("aria-pressed", "false");
  ui.perkModal.classList.add("hidden");
  ui.towerInspector.classList.add("hidden");
  ui.startWave.disabled = false;
  buildTowerBar();
  syncUI();
}

function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * WORLD.width,
    y: ((event.clientY - rect.top) / rect.height) * WORLD.height
  };
}

canvas.addEventListener("pointermove", event => {
  Object.assign(state.placementGhost, canvasPoint(event), { visible: Boolean(state.selectedTowerId) });
});

canvas.addEventListener("pointerleave", () => {
  state.placementGhost.visible = false;
});

canvas.addEventListener("pointerdown", event => {
  placeTower(canvasPoint(event), { keepAction: event.ctrlKey });
});

ui.playButton.addEventListener("click", () => {
  if (state.runMode === "campaign") {
    setScreen("campaign");
    return;
  }

  startSelectedRun();
});
ui.arsenalButton.addEventListener("click", () => {
  state.arsenalReturnScreen = "menu";
  setScreen("arsenal");
});
ui.backToMenuButton.addEventListener("click", () => setScreen(state.arsenalReturnScreen || "menu"));
ui.campaignBackButton.addEventListener("click", () => setScreen("menu"));
ui.campaignArsenalButton.addEventListener("click", () => {
  state.arsenalReturnScreen = "campaign";
  setScreen("arsenal");
});
ui.campaignStartButton.addEventListener("click", showCampaignIntro);
ui.resultMenuButton.addEventListener("click", () => {
  if (state.baseOverlayOpen) {
    completeRun("retreat");
    return;
  }
  setScreen(state.runMode === "campaign" ? "campaign" : "menu");
});
ui.resultReplayButton.addEventListener("click", () => {
  if (state.baseOverlayOpen) {
    resumeRun();
    return;
  }
  startSelectedRun();
});
ui.storyStartButton.addEventListener("click", () => {
  ui.storyModal.classList.add("hidden");
  startSelectedRun();
});
ui.storySkipButton.addEventListener("click", () => {
  ui.storyModal.classList.add("hidden");
});
ui.startWave.addEventListener("click", startWave);
ui.refineryButton.addEventListener("click", () => selectBuildOption("refinery"));
ui.deleteButton.addEventListener("click", toggleDeleteMode);
ui.speedToggle.addEventListener("click", toggleSpeed);
ui.baseButton.addEventListener("click", returnToBase);

window.addEventListener("keydown", event => {
  const perkOpen = !ui.perkModal.classList.contains("hidden");
  if (event.code === "Escape") {
    event.preventDefault();
    if (state.baseOverlayOpen) {
      resumeRun();
      return;
    }
    clearActionState();
    clearInspector();
    return;
  }

  if (event.code === "Space") {
    event.preventDefault();
    if (!perkOpen) {
      startWave();
    }
    return;
  }

  if (event.code === "KeyF") {
    event.preventDefault();
    toggleSpeed();
    return;
  }

  if (event.code === "KeyX") {
    event.preventDefault();
    toggleDeleteMode();
    return;
  }

  const towerIds = Object.values(towerDefinitions).filter(definition => definition.kind !== "infrastructure" && isTowerAvailable(definition)).map(definition => definition.id);
  const numericIndex = ["Digit1", "Digit2", "Digit3", "Digit4", "Numpad1", "Numpad2", "Numpad3", "Numpad4"].indexOf(event.code);
  const selectedIndex = numericIndex >= 0 ? numericIndex % 4 : -1;

  if (state.screen === "game" && selectedIndex >= 0 && selectedIndex < towerIds.length) {
    event.preventDefault();
    selectBuildOption(towerIds[selectedIndex]);
  }
});

function toggleSpeed() {
  state.speed = state.speed === 1 ? 2 : 1;
  ui.speedToggle.textContent = `${state.speed}x`;
  ui.speedToggle.setAttribute("aria-pressed", state.speed === 2 ? "true" : "false");
}

let lastTime = performance.now();
function frame(time) {
  const delta = Math.min(0.05, (time - lastTime) / 1000);
  lastTime = time;
  update(delta);
  draw();
  requestAnimationFrame(frame);
}

buildTowerBar();
setScreen("menu");
syncUI();
requestAnimationFrame(frame);
