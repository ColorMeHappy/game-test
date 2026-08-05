"use strict";

/* === Pass 103: extended antiviral descent and campaign victory actions === */
(() => {
  const STATE_VERSION = 103;
  const MAP_ID = "orbitalCore";
  const TITAN_TYPE = "groundBroodTitan96";
  const CENTER = { x: 640, y: 380 };
  const INITIAL_ZOOM = 0.52;
  const FINAL_ZOOM = 0.4;
  const FINAL_WAVE_INDEX = 11;
  const FINAL_REVEAL_TIME = 4.4;
  const HATCH_DURATION = 4.8;
  const EPILOGUE_DURATION = 16.4;
  const TAU = Math.PI * 2;

  // Pass 93 checks this marker before enabling its superseded Orbital Core logic.
  globalThis.__bioCorePass94 = {
    version: 100,
    mapId: MAP_ID,
    loading: true,
    replacedBy: "Ground Zero"
  };
  globalThis.__bioCorePass95 = globalThis.__bioCorePass94;

  function route(start, bend = 0) {
    const dx = CENTER.x - start.x;
    const dy = CENTER.y - start.y;
    const length = Math.hypot(dx, dy) || 1;
    const tangent = { x: -dy / length, y: dx / length };
    return [
      { ...start },
      {
        x: start.x + dx * 0.35 + tangent.x * bend,
        y: start.y + dy * 0.35 + tangent.y * bend
      },
      {
        x: start.x + dx * 0.7 - tangent.x * bend * 0.42,
        y: start.y + dy * 0.7 - tangent.y * bend * 0.42
      },
      { ...CENTER }
    ];
  }

  const EGG_DEFINITIONS = [
    { id: "egg-north", name: "NORTH BROOD", side: "N", x: 260, y: -240, routeIndex: 0, angle: Math.PI / 2 },
    { id: "egg-east", name: "EAST BROOD", side: "E", x: 1780, y: 380, routeIndex: 1, angle: Math.PI },
    { id: "egg-south", name: "SOUTH BROOD", side: "S", x: -120, y: 980, routeIndex: 2, angle: -Math.PI / 2 },
    { id: "egg-west", name: "WEST BROOD", side: "W", x: -500, y: 380, routeIndex: 3, angle: 0 }
  ];

  const ALL_DIRECTION_ROUTES = [
    route({ x: EGG_DEFINITIONS[0].x, y: EGG_DEFINITIONS[0].y }, -40),
    route({ x: EGG_DEFINITIONS[1].x, y: EGG_DEFINITIONS[1].y }, 38),
    route({ x: EGG_DEFINITIONS[2].x, y: EGG_DEFINITIONS[2].y }, -36),
    route({ x: EGG_DEFINITIONS[3].x, y: EGG_DEFINITIONS[3].y }, 42),

    route({ x: 210, y: -220 }, 54),
    route({ x: 1630, y: 105 }, -46),
    route({ x: 210, y: 920 }, -58),
    route({ x: -350, y: 105 }, 44),

    route({ x: 470, y: -230 }, -34),
    route({ x: 1640, y: 285 }, 36),
    route({ x: 470, y: 940 }, 32),
    route({ x: -360, y: 285 }, -38),

    route({ x: 810, y: -230 }, 34),
    route({ x: 1640, y: 505 }, -36),
    route({ x: 810, y: 940 }, -32),
    route({ x: -360, y: 505 }, 38),

    route({ x: 1070, y: -220 }, -54),
    route({ x: 1630, y: 655 }, 46),
    route({ x: 1070, y: 920 }, 58),
    route({ x: -350, y: 655 }, -44),

    route({ x: -390, y: -250 }, 72),
    route({ x: 1670, y: -250 }, -72),
    route({ x: 1670, y: 1010 }, 72),
    route({ x: -390, y: 1010 }, -72)
  ];

  const COMBAT_ROUTE_INDICES = Array.from({ length: 20 }, (_value, index) => index + 4);

  function pad(id, angleDegrees, radius, ring) {
    const angle = angleDegrees * Math.PI / 180;
    const width = ring === "inner" ? 76 : 82;
    const height = ring === "inner" ? 54 : 58;
    const x = CENTER.x + Math.cos(angle) * radius;
    const y = CENTER.y + Math.sin(angle) * radius;
    return {
      id,
      x: x - width * 0.5,
      y: y - height * 0.5,
      width,
      height,
      levels: ring === "inner" ? 3 : 2,
      rangeBonus: ring === "inner" ? 1.16 : 1.28,
      variant: ring === "inner" ? "orbitalLaunchInner95" : "orbitalLaunchOuter95",
      buildable: true,
      ring,
      angle,
      label: `${ring === "inner" ? "I" : "O"}-${id.split("-").pop()}`
    };
  }

  const INNER_PADS = Array.from({ length: 8 }, (_value, index) =>
    pad(`inner-${index + 1}`, 22.5 + index * 45, 190, "inner")
  );
  const OUTER_PADS = Array.from({ length: 8 }, (_value, index) =>
    pad(`outer-${index + 1}`, index * 45, 330, "outer")
  );
  const BUILD_PADS = [...INNER_PADS, ...OUTER_PADS];
  const PLACEMENT_MARGIN = 30;
  const HIGH_GROUND_BUILDINGS = [
    {
      id: "ground-zero-relay-roof",
      x: 1018,
      y: 228,
      width: 78,
      height: 58,
      levels: 5,
      rangeBonus: 1.28,
      variant: "groundZeroHighRise",
      buildable: true,
      singleTowerSlot: true,
      towerSlotCapacity: 1,
      label: "RELAY +28%",
      drawLabel: "RELAY ROOF +28%",
      accent: "107,226,255"
    },
    {
      id: "ground-zero-watch-roof",
      x: 178,
      y: 278,
      width: 72,
      height: 54,
      levels: 4,
      rangeBonus: 1.22,
      variant: "groundZeroHighRise",
      buildable: true,
      singleTowerSlot: true,
      towerSlotCapacity: 1,
      label: "WATCH +22%",
      drawLabel: "WATCH ROOF +22%",
      accent: "158,238,190"
    },
    {
      id: "ground-zero-north-logistics-roof",
      x: 470,
      y: -42,
      width: 160,
      height: 80,
      levels: 4,
      rangeBonus: 1.2,
      towerSlotCapacity: 2,
      variant: "groundZeroHighRise",
      buildable: true,
      label: "LOGISTICS +20%",
      drawLabel: "NORTH LOGISTICS 2 SLOTS",
      accent: "126,221,206"
    },
    {
      id: "ground-zero-east-radar-roof",
      x: 1190,
      y: 228,
      width: 160,
      height: 80,
      levels: 4,
      rangeBonus: 1.24,
      towerSlotCapacity: 2,
      variant: "groundZeroHighRise",
      buildable: true,
      label: "RADAR +24%",
      drawLabel: "EAST RADAR 2 SLOTS",
      accent: "118,210,245"
    },
    {
      id: "ground-zero-south-maintenance-roof",
      x: 540,
      y: 718,
      width: 240,
      height: 80,
      levels: 3,
      rangeBonus: 1.18,
      towerSlotCapacity: 3,
      variant: "groundZeroHighRise",
      buildable: true,
      label: "MAINTENANCE +18%",
      drawLabel: "SOUTH MAINTENANCE 3 SLOTS",
      accent: "226,192,117"
    },
    {
      id: "ground-zero-west-barracks-roof",
      x: -196,
      y: 206,
      width: 160,
      height: 80,
      levels: 3,
      rangeBonus: 1.18,
      towerSlotCapacity: 2,
      variant: "groundZeroHighRise",
      buildable: true,
      label: "BARRACKS +18%",
      drawLabel: "WEST BARRACKS 2 SLOTS",
      accent: "177,222,174"
    }
  ];
  const BASE_OBSTACLES = [
    { id: "launch-pad", shape: "circle", x: CENTER.x, y: CENTER.y, radius: 126 },
    { id: "command-bunker", x: 335, y: 177, width: 150, height: 82, label: "COMMAND BUNKER", accent: "#a7e3c0" },
    { id: "missile-control", x: 790, y: 167, width: 173, height: 88, label: "MISSILE CONTROL", accent: "#f1cf82" },
    { id: "field-armory", x: 308, y: 502, width: 156, height: 78, label: "FIELD ARMORY", accent: "#b6c6b3" },
    { id: "power-station", x: 812, y: 499, width: 164, height: 82, label: "POWER STATION", accent: "#9ed9d0" },
    { id: "moving-convoy", x: 16, y: 424, width: 286, height: 152, variant: "parkedConvoy" },
    { id: "north-barracks", x: 112, y: -118, width: 210, height: 92, label: "NORTH BARRACKS", accent: "#9eb7a9" },
    { id: "east-hangar", x: 1390, y: 424, width: 230, height: 112, label: "RUINED HANGAR", accent: "#b59f89" },
    { id: "south-depot", x: 890, y: 770, width: 210, height: 96, label: "FUEL DEPOT", accent: "#c5b27e" },
    { id: "west-comms", x: -328, y: 474, width: 190, height: 96, label: "COMMS SHELTER", accent: "#8fb9bd" }
  ];
  const GROUND_ZERO_CRATERS = [
    { x: -82, y: -18, radius: 42, stretch: 1.35 },
    { x: 372, y: -112, radius: 31, stretch: 1.7 },
    { x: 1125, y: -72, radius: 38, stretch: 1.4 },
    { x: 1515, y: 184, radius: 46, stretch: 1.6 },
    { x: 1510, y: 704, radius: 40, stretch: 1.45 },
    { x: 1180, y: 872, radius: 33, stretch: 1.75 },
    { x: 330, y: 872, radius: 43, stretch: 1.5 },
    { x: -244, y: 742, radius: 37, stretch: 1.65 }
  ];
  const GROUND_ZERO_BARRIERS = [
    { x: 38, y: 104, width: 126, angle: -0.12 },
    { x: 1080, y: 78, width: 132, angle: 0.1 },
    { x: 1230, y: 650, width: 150, angle: -0.08 },
    { x: 84, y: 670, width: 138, angle: 0.14 },
    { x: -180, y: 340, width: 118, angle: -0.04 },
    { x: 1450, y: 338, width: 128, angle: 0.05 }
  ];

  const CAMPAIGN_WAVES = [
    [{ type: "rush", count: 12, gap: 0.58 }],
    [{ type: "rush", count: 14, gap: 0.52 }, { type: "courier", count: 2, gap: 0.88 }],
    [{ type: "rush", count: 16, gap: 0.48 }, { type: "van", count: 3, gap: 0.82 }, { type: "courier", count: 2, gap: 0.8 }],
    [{ type: "rush", count: 20, gap: 0.42 }, { type: "breaker", count: 4, gap: 0.72 }, { type: "courier", count: 3, gap: 0.72 }],
    [{ type: "rush", count: 22, gap: 0.38 }, { type: "van", count: 5, gap: 0.68 }, { type: "shield", count: 3, gap: 0.74 }, { type: "courier", count: 4, gap: 0.66 }],
    [{ type: "rush", count: 24, gap: 0.34 }, { type: "breaker", count: 6, gap: 0.62 }, { type: "burrower", count: 4, gap: 0.66 }, { type: "courier", count: 4, gap: 0.62 }],
    [{ type: "rush", count: 28, gap: 0.31 }, { type: "shield", count: 6, gap: 0.58 }, { type: "skyWasp", count: 6, gap: 0.46 }, { type: "courier", count: 4, gap: 0.58 }],
    [{ type: "rush", count: 30, gap: 0.28 }, { type: "van", count: 8, gap: 0.54 }, { type: "breaker", count: 5, gap: 0.56 }, { type: "courier", count: 5, gap: 0.54 }],
    [{ type: "rush", count: 34, gap: 0.26 }, { type: "shield", count: 8, gap: 0.52 }, { type: "burrower", count: 6, gap: 0.54 }, { type: "skyWasp", count: 5, gap: 0.42 }, { type: "courier", count: 5, gap: 0.52 }],
    [{ type: "rush", count: 36, gap: 0.24 }, { type: "breaker", count: 10, gap: 0.48 }, { type: "van", count: 8, gap: 0.5 }, { type: "skyWasp", count: 6, gap: 0.4 }, { type: "courier", count: 6, gap: 0.48 }],
    [{ type: "rush", count: 42, gap: 0.22 }, { type: "shield", count: 10, gap: 0.46 }, { type: "burrower", count: 8, gap: 0.48 }, { type: "skyManta", count: 6, gap: 0.7 }, { type: "courier", count: 6, gap: 0.46 }],
    [{ type: "rush", count: 32, gap: 0.2 }, { type: "breaker", count: 8, gap: 0.4 }, { type: "van", count: 8, gap: 0.42 }, { type: "skyWasp", count: 8, gap: 0.34 }]
  ];

  const VIRUS_PATCHES = Array.from({ length: 38 }, (_value, index) => {
    const angle = (index * 137.508 + 18) * Math.PI / 180;
    const radius = 430 + (index % 7) * 108;
    return {
      x: CENTER.x + Math.cos(angle) * radius,
      y: CENTER.y + Math.sin(angle) * radius * 0.72,
      radius: 20 + (index * 17) % 44,
      phase: index * 0.73
    };
  });

  enemyDefinitions[TITAN_TYPE] = {
    name: "Brood Siege Titan",
    shape: "orbitalBroodTitan",
    radius: 56,
    hp: 620,
    speed: 0,
    reward: 56,
    color: "#7d365e",
    accent: "#ff8bad",
    damage: 100,
    armor: 0.14,
    boss: true,
    large: true,
    phases: true,
    flying: false,
    description: "A huge legless brood organism that advances directly toward the Earth launch complex and crushes towers in its corridor."
  };

  const mapDefinition = mapDefinitions.find(map => map.id === MAP_ID);
  if (mapDefinition) {
    Object.assign(mapDefinition, {
      name: "Ground Zero",
      wavesToWin: CAMPAIGN_WAVES.length,
      difficulty: 2.18,
      medalReward: 36,
      type: "Campaign Finale",
      biome: "Abandoned Earth Missile Base",
      battleTheme: "final",
      risk: "Last chance for planetary recovery",
      reward: "7 Technology Cores and complete viral eradication",
      terrain: "A wide ruined military missile base on Earth with a central launch pad, six elevated tactical buildings, outer barracks, a ruined hangar, a fuel depot, a communications shelter, service roads, blast craters and the original Moving Convoy parked at the western gate.",
      threats: "Continuous attacks distributed across sixteen independent perimeter sectors, mixed aerial assaults and four final brood eggs that release a mass swarm before hatching direct-breach Titans.",
      mechanicTitle: "Earthfall Launch",
      mechanicText: "Defend the last ground-based antiviral rocket across the expanded missile complex. Ordinary waves rotate through sixteen independent perimeter sectors instead of four broad fronts. Eleven prepared full-size tower sockets are distributed across six tactical roofs, while player Platforms shape the open approaches. The final wave reveals four brood eggs and ends with four direct-breach Titans.",
      introText: "The Moving Convoy has reached the last operational missile base on Earth. The wider tactical camera reveals the complete perimeter: six prepared tower buildings, outer barracks, a ruined hangar, a fuel depot, a communications shelter, blast craters and service barriers. There is no fixed road: infected creatures enter through sixteen sectors distributed around the entire perimeter and move directly toward the launch complex. Every cleared wave advances the ground launch sequence. In wave 12 the camera pulls farther back and reveals four giant eggs beyond the perimeter. They release a massive combined swarm, then crack and hatch four legless Brood Siege Titans. Destroy all four Titans to launch the rocket. After ascent, the payload disperses antiviral gas through the atmosphere and the infection visibly dies across the ground.",
      battleCamera: { zoom: INITIAL_ZOOM, offsetX: 0, offsetY: -4 },
      planetX: 98,
      planetY: 49,
      links: ["movingConvoy"]
    });
  }

  const campaignMode = modeDefinitions.find(mode => mode.id === "campaign");
  if (campaignMode) {
    campaignMode.text = "Finite story campaign with eleven unique battlefields. Ground Zero ends the campaign at the last Earth missile base with an antiviral rocket launch and planetary cleansing.";
  }

  function onOrbitalLaunch() {
    return currentMap()?.id === MAP_ID;
  }

  function createState() {
    return {
      version: STATE_VERSION,
      cameraZoom: INITIAL_ZOOM,
      cameraTarget: INITIAL_ZOOM,
      launchProgress: 0,
      launchTarget: 0,
      transitionTimer: 0,
      transitionTotal: FINAL_REVEAL_TIME,
      final: {
        started: false,
        stage: "idle",
        eggs: EGG_DEFINITIONS.map(definition => ({
          ...definition,
          status: "hidden",
          hatchProgress: 0,
          releasePulse: 0
        })),
        hatchTimer: HATCH_DURATION,
        hatchTotal: HATCH_DURATION,
        titans: [],
        defeatedTitans: 0,
        crushMarks: []
      },
      epilogue: {
        active: false,
        timer: 0,
        total: EPILOGUE_DURATION,
        ignition: 0,
        lift: 0,
        gas: 0,
        purification: 0
      },
      eventSerial: 0
    };
  }

  function ensureState() {
    if (!state.orbitalCore95 || state.orbitalCore95.version !== STATE_VERSION) {
      state.orbitalCore95 = createState();
    }
    return state.orbitalCore95;
  }

  function unlockFinaleAbilities() {
    globalThis.__bioCorePass93?.unlockAbilities?.();
    state.runAbilities = state.runAbilities || {};
    if (state.runAbilities.orbitalLaser) {
      state.runAbilities.orbitalLaser.unlocked = true;
      state.runAbilities.orbitalLaser.solarUnlocked = true;
      state.runAbilities.orbitalLaser.sweepUnlocked = true;
    }
    if (state.runAbilities.gravityWell) {
      state.runAbilities.gravityWell.unlocked = true;
    }
    if (state.runAbilities.plasmaWall) {
      state.runAbilities.plasmaWall.unlocked = true;
    }
    if (state.runAbilities.bombardment) {
      state.runAbilities.bombardment.unlocked = true;
    }
  }

  function campaignGroups(waveIndex) {
    const normalized = Math.max(0, Math.min(CAMPAIGN_WAVES.length - 1, waveIndex));
    const groups = CAMPAIGN_WAVES[normalized].map(group => ({ ...group }));
    return globalThis.__bioCorePass89?.reduceDebuffGroups
      ? globalThis.__bioCorePass89.reduceDebuffGroups(groups)
      : groups;
  }

  function waveGroups(waveIndex) {
    if (state.runMode === "campaign") return campaignGroups(waveIndex);
    const source = survivalWaveGroups(waveIndex, waves[waveIndex % waves.length] || waves[0] || []);
    if (waveIndex >= 8) {
      source.push({
        type: waveIndex % 3 === 0 ? "skyManta" : "skyWasp",
        count: 2 + Math.floor(waveIndex / 4),
        gap: Math.max(0.3, 0.66 - waveIndex * 0.01)
      });
    }
    return globalThis.__bioCorePass89?.reduceDebuffGroups
      ? globalThis.__bioCorePass89.reduceDebuffGroups(source)
      : source;
  }

  function queueGroups(groups, waveIndex = state.wave) {
    const queue = [];
    let cursor = 0.35;
    let serial = 0;
    (groups || []).forEach((group, groupIndex) => {
      let remaining = Math.max(0, Math.floor(Number(group.count) || 0));
      while (remaining > 0) {
        const routeSlot = (serial * 7 + waveIndex * 3 + groupIndex * 2) % COMBAT_ROUTE_INDICES.length;
        queue.push({
          time: cursor,
          type: group.type,
          routeIndex: COMBAT_ROUTE_INDICES[routeSlot]
        });
        serial += 1;
        remaining -= 1;
        cursor += Math.max(0.1, Number(group.gap) || 0.55);
      }
      cursor += 0.52;
    });
    return queue.sort((left, right) => left.time - right.time);
  }

  function queueFinalBroods() {
    const typeCycle = [
      "rush", "rush", "breaker", "rush", "van", "rush", "shield",
      "rush", "skyWasp", "rush", "breaker", "rush", "van", "rush"
    ];
    const queue = [];
    typeCycle.forEach((type, cycle) => {
      EGG_DEFINITIONS.forEach((egg, eggIndex) => {
        queue.push({
          time: FINAL_REVEAL_TIME + 0.55 + cycle * 0.43 + eggIndex * 0.065,
          type,
          routeIndex: egg.routeIndex
        });
      });
    });
    return queue.sort((left, right) => left.time - right.time);
  }

  function beginFinalWave() {
    const core = ensureState();
    const final = core.final;
    final.started = true;
    final.stage = "brood";
    final.hatchTimer = HATCH_DURATION;
    final.titans = [];
    final.defeatedTitans = 0;
    final.crushMarks = [];
    final.eggs.forEach(egg => {
      egg.status = "spawning";
      egg.hatchProgress = 0;
      egg.releasePulse = 1;
    });
    core.cameraTarget = FINAL_ZOOM;
    core.transitionTimer = FINAL_REVEAL_TIME;
    core.transitionTotal = FINAL_REVEAL_TIME;
    core.launchTarget = Math.max(core.launchTarget, 0.92);
    state.spawnQueue = queueFinalBroods();
    pushBattleLog("EXTINCTION BROOD", "4 EGGS DETECTED", "danger");
  }

  function startWave95() {
    if (
      !onOrbitalLaunch() ||
      state.screen !== "game" ||
      state.runningWave ||
      state.stability <= 0 ||
      state.runEnded ||
      state.paused ||
      state.baseOverlayOpen ||
      isDraftOpen()
    ) {
      return;
    }

    const core = ensureState();
    if (core.epilogue.active) return;
    unlockFinaleAbilities();
    state.spawnTimer = 0;
    state.autoStartTimer = 0;
    state.runningWave = true;
    ui.startWave.disabled = true;

    if (state.runMode === "campaign" && state.wave === FINAL_WAVE_INDEX) {
      beginFinalWave();
    } else {
      state.spawnQueue = queueGroups(waveGroups(state.wave), state.wave);
      pushBattleLog(`Wave ${state.wave + 1} deployed`, "ALL SIDES", "");
    }
    syncUI();
  }

  function beginEggHatching() {
    const core = ensureState();
    const final = core.final;
    if (final.stage !== "brood") return;
    final.stage = "hatching";
    final.hatchTimer = HATCH_DURATION;
    final.hatchTotal = HATCH_DURATION;
    final.eggs.forEach(egg => {
      egg.status = "cracking";
      egg.hatchProgress = 0;
    });
    state.runningWave = true;
    ui.startWave.disabled = true;
    pushBattleLog("Brood swarm destroyed", "EGGS RUPTURING", "danger");
  }

  function createTitan(egg, index) {
    const definition = enemyDefinitions[TITAN_TYPE];
    const difficultyScale = currentMap().difficulty * currentDifficulty().multiplier;
    const maxHp = Math.round(definition.hp * difficultyScale * 1.08);
    const distanceToRocket = Math.max(1, distance(egg, CENTER));
    return {
      ...definition,
      type: TITAN_TYPE,
      hp: maxHp,
      maxHp,
      speed: 0,
      damage: 100,
      armor: definition.armor,
      progress: 0.02,
      slowTimer: 0,
      slowMultiplier: 1,
      freezeTimer: 0,
      freezeCooldown: 0,
      phaseTimer: 0,
      splitDepth: 0,
      routeIndex: egg.routeIndex,
      pos: { x: egg.x, y: egg.y },
      orbitalBroodTitan95: true,
      titanIndex95: index,
      sourceEggId95: egg.id,
      directStart95: { x: egg.x, y: egg.y },
      directTarget95: { ...CENTER },
      directProgress95: 0,
      directSpeed95: distanceToRocket / 42,
      directAngle95: Math.atan2(CENTER.y - egg.y, CENTER.x - egg.x),
      crushFlash95: 0,
      defeated95: false
    };
  }

  function hatchTitans() {
    const core = ensureState();
    const final = core.final;
    if (final.stage !== "hatching") return;
    final.stage = "titans";
    final.titans = final.eggs.map((egg, index) => {
      egg.status = "hatched";
      egg.hatchProgress = 1;
      const titan = createTitan(egg, index);
      state.enemies.push(titan);
      return titan;
    });
    state.runningWave = true;
    pushBattleLog("FOUR BROOD TITANS", "DIRECT BREACH", "danger");
  }

  function pointSegmentDistance(point, from, to) {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const lengthSquared = dx * dx + dy * dy;
    if (lengthSquared < 0.001) return distance(point, from);
    const t = clamp(((point.x - from.x) * dx + (point.y - from.y) * dy) / lengthSquared, 0, 1);
    return Math.hypot(point.x - (from.x + dx * t), point.y - (from.y + dy * t));
  }

  function crushTowers(titan, from, to) {
    const core = ensureState();
    const crushed = state.towers.filter(tower =>
      towerDefinitions[tower.id]?.kind !== "infrastructure" &&
      pointSegmentDistance(tower, from, to) <= titan.radius + 9
    );
    if (!crushed.length) return;
    const crushedSet = new Set(crushed);
    state.towers = state.towers.filter(tower => !crushedSet.has(tower));
    crushed.forEach(tower => {
      core.final.crushMarks.push({
        x: tower.x,
        y: tower.y,
        timer: 4.4,
        total: 4.4
      });
    });
    if (state.selectedPlacedTower && crushedSet.has(state.selectedPlacedTower)) {
      state.selectedPlacedTower = null;
      clearInspector();
    }
    titan.crushFlash95 = 0.75;
    pushBattleLog("Titan crossed a tower mount", `${crushed.length} TOWER${crushed.length === 1 ? "" : "S"} CRUSHED`, "danger");
    buildTowerBar();
  }

  function rewardTitanKill(titan) {
    const core = ensureState();
    if (titan.defeated95) return;
    titan.defeated95 = true;
    const biomass = Math.max(0.1, titan.reward * state.modifiers.rewards / 10);
    state.biomass += biomass;
    state.score += biomass * 10;
    const killingTower = titan.lastHitTower;
    if (killingTower && state.towers.includes(killingTower)) {
      gainTowerExperience(killingTower, towerExperienceReward(titan));
    }
    core.final.defeatedTitans += 1;
    core.launchTarget = 0.92 + core.final.defeatedTitans / EGG_DEFINITIONS.length * 0.08;
    pushBattleLog(
      `Brood Titan ${titan.titanIndex95 + 1} destroyed`,
      `${core.final.defeatedTitans}/4`,
      "core"
    );
  }

  function updateTitan(titan, dt) {
    titan.phaseTimer += dt;
    titan.slowTimer = Math.max(0, (titan.slowTimer || 0) - dt);
    titan.freezeTimer = Math.max(0, (titan.freezeTimer || 0) - dt);
    titan.freezeCooldown = Math.max(0, (titan.freezeCooldown || 0) - dt);
    if (titan.slowTimer <= 0) titan.slowMultiplier = 1;
    titan.crushFlash95 = Math.max(0, (titan.crushFlash95 || 0) - dt);

    const frozen = titan.freezeTimer > 0;
    const movementMultiplier = frozen ? 0 : Math.max(0.28, titan.slowMultiplier || 1);
    const rage = titan.hp < titan.maxHp * 0.5 ? 1.16 : 1;
    const totalDistance = Math.max(1, distance(titan.directStart95, titan.directTarget95));
    const previous = { ...titan.pos };
    titan.directProgress95 = clamp(
      titan.directProgress95 + titan.directSpeed95 * movementMultiplier * rage * dt / totalDistance,
      0,
      1
    );
    titan.pos = {
      x: lerp(titan.directStart95.x, titan.directTarget95.x, titan.directProgress95),
      y: lerp(titan.directStart95.y, titan.directTarget95.y, titan.directProgress95)
    };
    titan.progress = 0.02 + titan.directProgress95 * 0.96;
    crushTowers(titan, previous, titan.pos);

    if (titan.directProgress95 >= 1 && !state.runEnded) {
      state.stability = 0;
      state.baseHitPulse = 1.5;
      pushBattleLog("Brood Titan reached the rocket", "LAUNCH DESTROYED", "danger");
      completeRun(false);
    }
  }

  function startEpilogue() {
    const core = ensureState();
    if (core.epilogue.active || state.runEnded) return;
    core.final.stage = "epilogue";
    core.epilogue.active = true;
    core.epilogue.timer = 0;
    core.epilogue.ignition = 0;
    core.epilogue.lift = 0;
    core.epilogue.gas = 0;
    core.epilogue.purification = 0;
    core.launchTarget = 1;
    state.runningWave = false;
    state.spawnQueue = [];
    state.enemies = [];
    state.projectiles = [];
    state.autoStartTimer = 0;
    state.wave = CAMPAIGN_WAVES.length;
    state.biomass += 5;
    state.medals += 5;
    ui.startWave.disabled = true;
    pushBattleLog("ANTIVIRAL ROCKET", "IGNITION", "core");
  }

  function updateEpilogue(core, dt) {
    const epilogue = core.epilogue;
    if (!epilogue.active) return;
    epilogue.timer = Math.min(epilogue.total, epilogue.timer + dt);
    epilogue.ignition = clamp(epilogue.timer / 1.4, 0, 1);
    epilogue.lift = clamp((epilogue.timer - 1.25) / 3.15, 0, 1);
    epilogue.gas = clamp((epilogue.timer - 6.4) / 2.8, 0, 1);
    epilogue.purification = clamp((epilogue.timer - 7) / 8, 0, 1);
    if (epilogue.timer >= epilogue.total && !state.runEnded) {
      completeRun(true);
    }
  }

  function updateMission95(rawDelta) {
    if (
      !onOrbitalLaunch() ||
      state.screen !== "game" ||
      state.runEnded ||
      state.paused ||
      state.baseOverlayOpen ||
      isDraftOpen()
    ) {
      return;
    }

    const dt = rawDelta * Math.max(1, state.speed || 1);
    const core = ensureState();
    const zoomBlend = 1 - Math.exp(-dt * 1.65);
    const progressBlend = 1 - Math.exp(-dt * 2.1);
    core.cameraZoom = lerp(core.cameraZoom, core.cameraTarget, zoomBlend);
    core.launchProgress = lerp(core.launchProgress, core.launchTarget, progressBlend);
    core.transitionTimer = Math.max(0, core.transitionTimer - dt);
    core.final.eggs.forEach(egg => {
      egg.releasePulse = Math.max(0, (egg.releasePulse || 0) - dt * 0.8);
    });
    core.final.crushMarks.forEach(mark => {
      mark.timer -= dt;
    });
    core.final.crushMarks = core.final.crushMarks.filter(mark => mark.timer > 0);

    if (core.final.stage === "hatching") {
      core.final.hatchTimer = Math.max(0, core.final.hatchTimer - dt);
      const progress = 1 - core.final.hatchTimer / Math.max(0.01, core.final.hatchTotal);
      core.final.eggs.forEach(egg => {
        egg.hatchProgress = clamp(progress, 0, 1);
      });
      if (core.final.hatchTimer <= 0) hatchTitans();
    }

    updateEpilogue(core, dt);
  }

  const displayedWaveNumberBefore95 = displayedWaveNumber;
  displayedWaveNumber = function displayedWaveNumberPass95() {
    if (onOrbitalLaunch() && ensureState().epilogue.active) return CAMPAIGN_WAVES.length;
    return displayedWaveNumberBefore95();
  };

  const nextWaveLabelBefore95 = nextWaveLabel;
  nextWaveLabel = function nextWaveLabelPass95() {
    if (!onOrbitalLaunch()) return nextWaveLabelBefore95();
    const core = ensureState();
    if (core.epilogue.active) return "LAUNCH";
    if (core.final.stage === "hatching") return "HATCHING";
    if (core.final.stage === "titans") return `${4 - core.final.defeatedTitans} TITANS`;
    return nextWaveLabelBefore95();
  };

  const activePathDefinitionsBefore95 = activePathDefinitions;
  activePathDefinitions = function activePathDefinitionsPass95() {
    if (onOrbitalLaunch()) return ALL_DIRECTION_ROUTES;
    return activePathDefinitionsBefore95();
  };

  const activeBuildingDefinitionsBefore95 = activeBuildingDefinitions;
  activeBuildingDefinitions = function activeBuildingDefinitionsPass95() {
    if (onOrbitalLaunch()) return HIGH_GROUND_BUILDINGS;
    return activeBuildingDefinitionsBefore95();
  };

  const currentBattleCameraBefore95 = currentBattleCamera;
  currentBattleCamera = function currentBattleCameraPass95() {
    if (!onOrbitalLaunch()) return currentBattleCameraBefore95();
    const core = ensureState();
    return {
      zoom: clamp(core.cameraZoom, 0.38, 1),
      offsetX: 0,
      offsetY: -4
    };
  };

  function overlapsBaseObstacle(point, radius = PLACEMENT_MARGIN) {
    return BASE_OBSTACLES.some(obstacle => {
      if (obstacle.shape === "circle") {
        return distance(point, obstacle) < obstacle.radius + radius;
      }
      return point.x + radius >= obstacle.x &&
        point.x - radius <= obstacle.x + obstacle.width &&
        point.y + radius >= obstacle.y &&
        point.y - radius <= obstacle.y + obstacle.height;
    });
  }

  const isValidPlacementBefore95 = isValidPlacement;
  isValidPlacement = function isValidPlacementPass95(point, definition = towerDefinitions[state.selectedTowerId]) {
    if (!onOrbitalLaunch()) return isValidPlacementBefore95(point, definition);
    if (!definition || ensureState().epilogue.active) return false;
    const bounds = currentBattleSceneBounds(0);
    if (
      point.x < bounds.left + PLACEMENT_MARGIN ||
      point.x > bounds.right - PLACEMENT_MARGIN ||
      point.y < bounds.top + PLACEMENT_MARGIN ||
      point.y > bounds.bottom - PLACEMENT_MARGIN
    ) return false;
    const highGround = buildingAt(point);
    if (!highGround && overlapsBaseObstacle(point)) return false;
    if (definition.id === "refinery" && placedRefineryCount() >= maxRefineryCount()) return false;
    return state.towers.every(tower => distance(point, tower) > 56);
  };

  const placeTowerBefore95 = placeTower;
  placeTower = function placeTowerPass95(world, options = {}) {
    if (!onOrbitalLaunch()) return placeTowerBefore95(world, options);
    if (ensureState().epilogue.active) return;
    placeTowerBefore95(world, options);
  };

  const updateEnemiesBefore95 = updateEnemies;
  updateEnemies = function updateEnemiesPass95(dt) {
    if (!onOrbitalLaunch()) {
      updateEnemiesBefore95(dt);
      return;
    }

    const titans = state.enemies.filter(enemy => enemy.orbitalBroodTitan95);
    state.enemies = state.enemies.filter(enemy => !enemy.orbitalBroodTitan95);
    updateEnemiesBefore95(dt);

    titans.forEach(titan => {
      if (titan.hp <= 0) {
        rewardTitanKill(titan);
        return;
      }
      updateTitan(titan, dt);
      if (titan.hp > 0 && !state.runEnded) state.enemies.push(titan);
    });
  };

  const startWaveBefore95 = startWave;
  startWave = function startWavePass95() {
    if (onOrbitalLaunch()) {
      startWave95();
      return;
    }
    startWaveBefore95();
  };

  function startWaveFromHud95(event) {
    if (!onOrbitalLaunch()) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    startWave95();
  }

  ui.startWave.addEventListener("click", startWaveFromHud95, { capture: true });

  const previewWaveGroupsBefore95 = previewWaveGroups;
  previewWaveGroups = function previewWaveGroupsPass95() {
    if (!onOrbitalLaunch()) return previewWaveGroupsBefore95();
    const offset = state.runningWave ? 1 : 0;
    const index = state.runMode === "campaign"
      ? Math.min(CAMPAIGN_WAVES.length - 1, state.wave + offset)
      : state.wave + offset;
    return waveGroups(index);
  };

  const wavesUntilBossBefore95 = wavesUntilBoss;
  wavesUntilBoss = function wavesUntilBossPass95() {
    if (!onOrbitalLaunch() || state.runMode !== "campaign") return wavesUntilBossBefore95();
    const start = state.runningWave ? state.wave + 1 : state.wave;
    return Math.max(1, FINAL_WAVE_INDEX - start + 1);
  };

  const completeWaveBefore95 = completeWave;
  completeWave = function completeWavePass95() {
    if (
      onOrbitalLaunch() &&
      state.runMode === "campaign" &&
      state.wave === FINAL_WAVE_INDEX
    ) {
      const core = ensureState();
      if (core.final.stage === "brood") {
        beginEggHatching();
        return;
      }
      if (core.final.stage === "hatching") {
        state.runningWave = true;
        ui.startWave.disabled = true;
        return;
      }
      if (core.final.stage === "titans") {
        const living = core.final.titans.some(titan => titan.hp > 0 && !titan.defeated95);
        if (!living && core.final.defeatedTitans === EGG_DEFINITIONS.length) {
          startEpilogue();
        } else {
          state.runningWave = true;
          ui.startWave.disabled = true;
        }
        return;
      }
      return;
    }

    const wasOrbital = onOrbitalLaunch();
    completeWaveBefore95();
    if (!wasOrbital || state.runEnded) return;
    const core = ensureState();
    if (state.runMode === "campaign") {
      core.launchTarget = Math.min(0.92, state.wave / FINAL_WAVE_INDEX * 0.92);
      pushBattleLog("Rocket preparation", `${Math.round(core.launchTarget * 100)}%`, "core");
    }
  };

  const resetRunBefore95 = resetRun;
  resetRun = function resetRunPass95() {
    resetRunBefore95();
    state.orbitalCore95 = createState();
    state.selectedMapStructure = null;
    if (onOrbitalLaunch()) {
      unlockFinaleAbilities();
      mapDefinition.battleCamera.zoom = INITIAL_ZOOM;
      ui.startWave.disabled = false;
      pushBattleLog("Ground Zero missile base", "ROCKET PREPARATION 0%", "core");
    }
  };

  const updateBefore95 = update;
  update = function updatePass95(delta) {
    updateBefore95(delta);
    updateMission95(delta);
  };

  const completeRunBefore95 = completeRun;
  completeRun = function completeRunPass95(result) {
    const wasOrbital = onOrbitalLaunch();
    const victory = result === true || result === "victory";
    completeRunBefore95(result);
    if (!wasOrbital) return;
    if (victory) {
      ui.resultKicker.textContent = "Planetary Virus Neutralized";
      ui.resultTitle.textContent = "Ground Zero Secured";
      ui.resultText.textContent = "The last Earth missile base launched its antiviral rocket. The payload dispersed through the atmosphere and eliminated the remaining planetary virus.";
    } else {
      ui.resultKicker.textContent = "Earthfall Launch Failed";
      ui.resultTitle.textContent = "Rocket Lost";
      ui.resultText.textContent = "The infection breached the military launch complex before the antiviral payload could be deployed.";
    }
  };

  function drawVirusField95() {
    const core = ensureState();
    const purification = core.epilogue.purification;
    const life = 1 - purification;
    const time = performance.now();
    context.save();
    VIRUS_PATCHES.forEach((patch, index) => {
      const pulse = 0.82 + Math.sin(time * 0.0028 + patch.phase) * 0.16;
      const radius = patch.radius * (0.42 + life * 0.58) * pulse;
      if (radius <= 1) return;
      const glow = context.createRadialGradient(patch.x, patch.y, 2, patch.x, patch.y, radius * 2.3);
      glow.addColorStop(0, `rgba(255,102,153,${life * 0.2})`);
      glow.addColorStop(0.36, `rgba(121,42,92,${life * 0.22})`);
      glow.addColorStop(1, "rgba(49,17,53,0)");
      context.fillStyle = glow;
      context.beginPath();
      context.arc(patch.x, patch.y, radius * 2.3, 0, TAU);
      context.fill();

      context.fillStyle = `rgba(83,31,70,${0.7 * life})`;
      context.beginPath();
      for (let node = 0; node < 8; node += 1) {
        const angle = node / 8 * TAU;
        const wobble = 0.74 + ((index + node * 3) % 5) * 0.08;
        const x = patch.x + Math.cos(angle) * radius * wobble;
        const y = patch.y + Math.sin(angle) * radius * wobble * 0.72;
        if (node === 0) context.moveTo(x, y);
        else context.lineTo(x, y);
      }
      context.closePath();
      context.fill();
      context.strokeStyle = `rgba(255,111,159,${life * 0.22})`;
      context.lineWidth = 2;
      context.stroke();
    });

    context.strokeStyle = `rgba(142,48,105,${0.17 * life})`;
    context.lineWidth = 8;
    context.lineCap = "round";
    for (let index = 0; index < VIRUS_PATCHES.length - 1; index += 3) {
      const from = VIRUS_PATCHES[index];
      const to = VIRUS_PATCHES[(index + 5) % VIRUS_PATCHES.length];
      context.beginPath();
      context.moveTo(from.x, from.y);
      context.quadraticCurveTo(
        lerp(from.x, to.x, 0.5) + Math.sin(index) * 45,
        lerp(from.y, to.y, 0.5) + Math.cos(index) * 32,
        to.x,
        to.y
      );
      context.stroke();
    }
    context.restore();
  }

  function drawPad95(item, index) {
    const center = padCenter(item);
    const occupied = state.towers.some(tower => tower.buildingId === item.id);
    const pulse = 0.5 + 0.5 * Math.sin(performance.now() * 0.005 + index * 0.8);
    context.save();
    context.fillStyle = "rgba(2,5,9,0.66)";
    context.beginPath();
    context.roundRect(item.x + 5, item.y + 8, item.width, item.height, 13);
    context.fill();

    const gradient = context.createLinearGradient(item.x, item.y, item.x + item.width, item.y + item.height);
    gradient.addColorStop(0, occupied ? "#4d6270" : "#3c5261");
    gradient.addColorStop(0.55, "#1d2d3b");
    gradient.addColorStop(1, "#09111a");
    context.fillStyle = gradient;
    context.beginPath();
    context.roundRect(item.x, item.y, item.width, item.height, 12);
    context.fill();
    context.strokeStyle = item.ring === "inner"
      ? `rgba(117,229,255,${0.34 + pulse * 0.17})`
      : `rgba(245,194,111,${0.28 + pulse * 0.14})`;
    context.lineWidth = 2;
    context.stroke();

    context.strokeStyle = "rgba(183,232,248,0.3)";
    context.lineWidth = 1.4;
    context.beginPath();
    context.arc(center.x, center.y, 17, 0, TAU);
    context.moveTo(center.x - 29, center.y);
    context.lineTo(center.x - 9, center.y);
    context.moveTo(center.x + 9, center.y);
    context.lineTo(center.x + 29, center.y);
    context.stroke();

    context.fillStyle = item.ring === "inner" ? "#b9f0ff" : "#f6d49b";
    context.font = "800 7px Inter, system-ui, sans-serif";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText(`${item.label} +${Math.round((item.rangeBonus - 1) * 100)}%`, center.x, item.y + item.height - 9);
    context.restore();
  }

  function drawLaunchPlatform95() {
    const pulse = 0.5 + 0.5 * Math.sin(performance.now() * 0.004);
    context.save();
    context.fillStyle = "rgba(1,4,8,0.72)";
    context.beginPath();
    context.ellipse(CENTER.x + 12, CENTER.y + 34, 390, 282, 0, 0, TAU);
    context.fill();

    const deck = context.createRadialGradient(CENTER.x - 70, CENTER.y - 92, 30, CENTER.x, CENTER.y, 390);
    deck.addColorStop(0, "#556474");
    deck.addColorStop(0.2, "#394959");
    deck.addColorStop(0.64, "#1c2a38");
    deck.addColorStop(1, "#08111c");
    context.fillStyle = deck;
    context.beginPath();
    context.arc(CENTER.x, CENTER.y, 372, 0, TAU);
    context.fill();
    context.strokeStyle = `rgba(110,220,255,${0.24 + pulse * 0.12})`;
    context.lineWidth = 5;
    context.stroke();

    [112, 238, 355].forEach((radius, index) => {
      context.strokeStyle = index === 2
        ? "rgba(242,188,100,0.23)"
        : "rgba(151,214,238,0.12)";
      context.lineWidth = index === 2 ? 3 : 2;
      context.beginPath();
      context.arc(CENTER.x, CENTER.y, radius, 0, TAU);
      context.stroke();
    });

    for (let spoke = 0; spoke < 16; spoke += 1) {
      const angle = spoke * TAU / 16;
      context.strokeStyle = spoke % 2 === 0 ? "rgba(242,188,100,0.16)" : "rgba(134,211,239,0.09)";
      context.lineWidth = spoke % 2 === 0 ? 3 : 1.5;
      context.beginPath();
      context.moveTo(CENTER.x + Math.cos(angle) * 116, CENTER.y + Math.sin(angle) * 116);
      context.lineTo(CENTER.x + Math.cos(angle) * 355, CENTER.y + Math.sin(angle) * 355);
      context.stroke();
    }

    for (let beacon = 0; beacon < 12; beacon += 1) {
      const angle = beacon * TAU / 12;
      const x = CENTER.x + Math.cos(angle) * 360;
      const y = CENTER.y + Math.sin(angle) * 360;
      context.fillStyle = beacon % 3 === 0
        ? `rgba(255,183,91,${0.56 + pulse * 0.3})`
        : `rgba(103,221,255,${0.38 + pulse * 0.2})`;
      context.beginPath();
      context.arc(x, y, 4, 0, TAU);
      context.fill();
    }
    context.restore();
  }

  function drawRocket95() {
    const core = ensureState();
    const epilogue = core.epilogue;
    const ignition = epilogue.active ? epilogue.ignition : 0;
    const lift = epilogue.active ? epilogue.lift : 0;
    const rocketY = CENTER.y - lift * 920;
    const pulse = 0.5 + 0.5 * Math.sin(performance.now() * 0.008);

    context.save();
    if (lift < 0.05) {
      context.fillStyle = "rgba(2,5,8,0.7)";
      context.beginPath();
      context.ellipse(CENTER.x, CENTER.y + 30, 92, 45, 0, 0, TAU);
      context.fill();

      context.strokeStyle = `rgba(111,224,255,${0.32 + pulse * 0.2})`;
      context.lineWidth = 5;
      context.beginPath();
      context.arc(CENTER.x, CENTER.y + 3, 82, 0, TAU);
      context.stroke();

      for (let clampIndex = 0; clampIndex < 4; clampIndex += 1) {
        const angle = clampIndex * TAU / 4 + Math.PI / 4;
        const retract = epilogue.active ? epilogue.ignition : 0;
        const inner = 45 + retract * 28;
        const outer = 78 + retract * 18;
        context.strokeStyle = "#657887";
        context.lineWidth = 13;
        context.lineCap = "round";
        context.beginPath();
        context.moveTo(
          CENTER.x + Math.cos(angle) * inner,
          CENTER.y + Math.sin(angle) * inner
        );
        context.lineTo(
          CENTER.x + Math.cos(angle) * outer,
          CENTER.y + Math.sin(angle) * outer
        );
        context.stroke();
        context.strokeStyle = "rgba(161,229,247,0.26)";
        context.lineWidth = 3;
        context.stroke();
      }
    }

    context.translate(CENTER.x, rocketY);
    if (ignition > 0.02) {
      const flameLength = 54 + ignition * 94 + lift * 52;
      const flame = context.createLinearGradient(0, 32, 0, 32 + flameLength);
      flame.addColorStop(0, `rgba(244,251,255,${0.92 * ignition})`);
      flame.addColorStop(0.22, `rgba(116,225,255,${0.8 * ignition})`);
      flame.addColorStop(0.55, `rgba(255,191,91,${0.65 * ignition})`);
      flame.addColorStop(1, "rgba(255,95,80,0)");
      context.fillStyle = flame;
      context.beginPath();
      context.moveTo(-19, 29);
      context.quadraticCurveTo(-28, 68, -7, 32 + flameLength);
      context.quadraticCurveTo(0, 32 + flameLength + 18, 7, 32 + flameLength);
      context.quadraticCurveTo(28, 68, 19, 29);
      context.closePath();
      context.fill();
    }

    context.fillStyle = "rgba(1,4,7,0.55)";
    context.beginPath();
    context.ellipse(7, 38, 48, 19, 0, 0, TAU);
    context.fill();

    const body = context.createLinearGradient(-36, 0, 36, 0);
    body.addColorStop(0, "#687b8a");
    body.addColorStop(0.22, "#e4edf1");
    body.addColorStop(0.48, "#f7fafb");
    body.addColorStop(0.72, "#9baab4");
    body.addColorStop(1, "#40525f");
    context.fillStyle = body;
    context.beginPath();
    context.moveTo(0, -112);
    context.quadraticCurveTo(35, -82, 34, -34);
    context.lineTo(31, 34);
    context.quadraticCurveTo(0, 49, -31, 34);
    context.lineTo(-34, -34);
    context.quadraticCurveTo(-35, -82, 0, -112);
    context.closePath();
    context.fill();
    context.strokeStyle = "rgba(202,242,255,0.56)";
    context.lineWidth = 3;
    context.stroke();

    context.fillStyle = "#304759";
    context.beginPath();
    context.moveTo(-31, 5);
    context.lineTo(-57, 42);
    context.lineTo(-26, 33);
    context.closePath();
    context.moveTo(31, 5);
    context.lineTo(57, 42);
    context.lineTo(26, 33);
    context.closePath();
    context.fill();
    context.strokeStyle = "rgba(113,221,255,0.42)";
    context.stroke();

    context.fillStyle = "#21394a";
    context.fillRect(-34, -18, 68, 24);
    context.fillStyle = `rgba(113,231,255,${0.58 + pulse * 0.28})`;
    context.fillRect(-31, -14, 62 * clamp(core.launchProgress, 0, 1), 16);

    context.fillStyle = "#102636";
    context.beginPath();
    context.arc(0, -55, 14, 0, TAU);
    context.fill();
    context.strokeStyle = `rgba(133,235,255,${0.55 + pulse * 0.25})`;
    context.lineWidth = 3;
    context.stroke();
    context.fillStyle = "rgba(215,249,255,0.78)";
    context.beginPath();
    context.arc(-4, -59, 4.5, 0, TAU);
    context.fill();

    context.fillStyle = "#263a48";
    context.beginPath();
    context.ellipse(0, 35, 23, 9, 0, 0, TAU);
    context.fill();
    context.restore();
  }

  function drawEgg95(egg, index) {
    if (egg.status === "hidden") return;
    const core = ensureState();
    const time = performance.now();
    const pulse = 0.5 + 0.5 * Math.sin(time * 0.006 + index * 1.4);
    const hatch = clamp(egg.hatchProgress || 0, 0, 1);
    const transitionProgress = 1 - core.transitionTimer / Math.max(0.01, core.transitionTotal);
    const reveal = egg.status === "spawning"
      ? clamp((transitionProgress - index * 0.055) / 0.52, 0, 1)
      : 1;
    const emerge = 1 - Math.pow(1 - reveal, 3);
    const opening = egg.status === "spawning"
      ? 0.1 + pulse * 0.14
      : egg.status === "cracking"
        ? clamp((hatch - 0.28) / 0.58, 0, 1)
        : egg.status === "hatched"
          ? 1
          : 0;
    const shellAlpha = egg.status === "hatched" ? 0.7 : 1;
    context.save();
    context.translate(egg.x, egg.y);
    context.rotate(egg.angle);
    context.translate(-(1 - emerge) * 90, 0);
    context.scale(0.62 + emerge * 0.38, 0.62 + emerge * 0.38);
    context.globalAlpha = reveal;

    const aura = context.createRadialGradient(0, 0, 16, 0, 0, 150);
    aura.addColorStop(0, `rgba(255,91,149,${0.22 + pulse * 0.14})`);
    aura.addColorStop(0.5, "rgba(116,40,94,0.16)");
    aura.addColorStop(1, "rgba(60,17,62,0)");
    context.fillStyle = aura;
    context.beginPath();
    context.arc(0, 0, 150, 0, TAU);
    context.fill();

    context.globalAlpha = reveal * shellAlpha;
    const drawHalf = side => {
      context.save();
      context.translate(side * opening * 54, -opening * 8);
      context.rotate(side * opening * 0.42);
      const shell = context.createRadialGradient(-side * 22, -32, 5, 0, 0, 100);
      shell.addColorStop(0, "#db8eaf");
      shell.addColorStop(0.38, "#8c3c6b");
      shell.addColorStop(1, "#28152b");
      context.fillStyle = shell;
      context.beginPath();
      context.moveTo(0, -79);
      context.bezierCurveTo(side * 58, -77, side * 86, -42, side * 82, 0);
      context.bezierCurveTo(side * 86, 45, side * 54, 79, 0, 78);
      context.lineTo(side * 13, 56);
      context.lineTo(side * -7, 36);
      context.lineTo(side * 12, 17);
      context.lineTo(side * -7, -2);
      context.lineTo(side * 12, -22);
      context.lineTo(side * -6, -43);
      context.closePath();
      context.fill();
      context.strokeStyle = "rgba(255,144,183,0.56)";
      context.lineWidth = 3;
      context.stroke();
      context.restore();
    };
    drawHalf(-1);
    drawHalf(1);

    if (egg.status === "cracking") {
      context.globalAlpha = reveal * (1 - opening);
      context.strokeStyle = "rgba(255,235,230,0.96)";
      context.shadowColor = "rgba(255,95,151,0.9)";
      context.shadowBlur = 14;
      context.lineWidth = 4;
      context.beginPath();
      context.moveTo(0, -66);
      context.lineTo(-11, -44);
      context.lineTo(9, -22);
      context.lineTo(-10, 0);
      context.lineTo(10, 22);
      context.lineTo(-8, 43);
      context.lineTo(0, 67);
      context.stroke();
      context.shadowBlur = 0;
    }

    if (egg.status === "spawning") {
      context.fillStyle = `rgba(255,179,205,${0.42 + pulse * 0.28})`;
      context.beginPath();
      context.ellipse(0, 0, 11 + pulse * 4, 48, 0, 0, TAU);
      context.fill();
    }
    context.restore();

    context.save();
    context.globalAlpha = reveal;
    context.fillStyle = "rgba(8,5,12,0.91)";
    context.beginPath();
    context.roundRect(egg.x - 78, egg.y + 104, 156, 27, 8);
    context.fill();
    context.strokeStyle = "rgba(255,109,158,0.58)";
    context.stroke();
    context.fillStyle = "#ffd2df";
    context.font = "800 9px Inter, system-ui, sans-serif";
    context.textAlign = "center";
    context.textBaseline = "middle";
    const label = egg.status === "spawning"
      ? `${egg.name} - RELEASING`
      : egg.status === "cracking"
        ? `${egg.name} - ${(HATCH_DURATION * (1 - hatch)).toFixed(1)}s`
        : `${egg.name} - HATCHED`;
    context.fillText(label, egg.x, egg.y + 118);
    context.restore();
  }

  function drawGroundBuilding96(x, y, width, height, label, accent = "#9ab8a4") {
    context.save();
    context.fillStyle = "rgba(3,7,8,0.62)";
    context.beginPath();
    context.roundRect(x + 9, y + 12, width, height, 12);
    context.fill();

    const roof = context.createLinearGradient(x, y, x + width, y + height);
    roof.addColorStop(0, "#59645b");
    roof.addColorStop(0.42, "#35423d");
    roof.addColorStop(1, "#192523");
    context.fillStyle = roof;
    context.beginPath();
    context.roundRect(x, y, width, height, 10);
    context.fill();
    context.strokeStyle = "rgba(190,220,202,0.22)";
    context.lineWidth = 2;
    context.stroke();

    context.strokeStyle = "rgba(8,14,14,0.55)";
    context.lineWidth = 5;
    context.beginPath();
    context.moveTo(x + 12, y + 13);
    context.lineTo(x + width - 12, y + height - 13);
    context.moveTo(x + width - 12, y + 13);
    context.lineTo(x + 12, y + height - 13);
    context.stroke();

    context.fillStyle = "rgba(7,13,13,0.88)";
    context.beginPath();
    context.roundRect(x + width * 0.5 - 39, y + height * 0.5 - 10, 78, 20, 5);
    context.fill();
    context.strokeStyle = accent;
    context.lineWidth = 1;
    context.stroke();
    context.fillStyle = accent;
    context.font = "800 8px Inter, system-ui, sans-serif";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText(label, x + width * 0.5, y + height * 0.5);
    context.restore();
  }

  function drawHighGroundBuilding98(building, label, accent) {
    const lift = building.levels * 9;
    const pulse = 0.5 + 0.5 * Math.sin(performance.now() * 0.004 + building.x);
    context.save();
    context.fillStyle = "rgba(2,6,7,0.62)";
    context.beginPath();
    context.roundRect(building.x + 12, building.y + 18, building.width, building.height, 9);
    context.fill();

    const side = context.createLinearGradient(building.x, building.y, building.x, building.y + building.height + lift);
    side.addColorStop(0, "#46564f");
    side.addColorStop(1, "#17231f");
    context.fillStyle = side;
    context.beginPath();
    context.moveTo(building.x, building.y);
    context.lineTo(building.x + building.width, building.y);
    context.lineTo(building.x + building.width + 10, building.y + building.height + lift);
    context.lineTo(building.x + 10, building.y + building.height + lift);
    context.closePath();
    context.fill();

    const roof = context.createLinearGradient(building.x, building.y, building.x + building.width, building.y + building.height);
    roof.addColorStop(0, "#7a8b81");
    roof.addColorStop(0.5, "#45564f");
    roof.addColorStop(1, "#26352f");
    context.fillStyle = roof;
    context.beginPath();
    context.roundRect(building.x, building.y, building.width, building.height, 8);
    context.fill();
    context.strokeStyle = `rgba(${accent},${0.46 + pulse * 0.25})`;
    context.lineWidth = 2;
    context.stroke();

    context.strokeStyle = "rgba(205,232,216,0.2)";
    context.setLineDash([5, 5]);
    context.beginPath();
    context.roundRect(building.x + 8, building.y + 8, building.width - 16, building.height - 16, 6);
    context.stroke();
    context.setLineDash([]);

    context.fillStyle = "#d7f4e2";
    context.font = "800 7px Inter, system-ui, sans-serif";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText(label, building.x + building.width * 0.5, building.y + building.height * 0.5);
    context.restore();
  }

  function drawGroundZeroOuterDetails122() {
    const pulse = 0.5 + 0.5 * Math.sin(performance.now() * 0.0032);
    context.save();

    GROUND_ZERO_CRATERS.forEach((crater, index) => {
      context.fillStyle = "rgba(5,9,8,0.48)";
      context.beginPath();
      context.ellipse(
        crater.x,
        crater.y,
        crater.radius * crater.stretch,
        crater.radius,
        index % 2 ? 0.18 : -0.14,
        0,
        TAU
      );
      context.fill();
      context.strokeStyle = "rgba(137,151,128,0.14)";
      context.lineWidth = 5;
      context.stroke();
      context.strokeStyle = "rgba(21,29,25,0.55)";
      context.lineWidth = 2;
      context.beginPath();
      context.ellipse(
        crater.x + crater.radius * 0.12,
        crater.y - crater.radius * 0.08,
        crater.radius * crater.stretch * 0.58,
        crater.radius * 0.5,
        index % 2 ? 0.18 : -0.14,
        0,
        TAU
      );
      context.stroke();
    });

    GROUND_ZERO_BARRIERS.forEach((barrier, index) => {
      context.save();
      context.translate(barrier.x, barrier.y);
      context.rotate(barrier.angle);
      context.fillStyle = "rgba(3,7,8,0.56)";
      context.beginPath();
      context.roundRect(-barrier.width * 0.5 + 5, -10, barrier.width, 24, 6);
      context.fill();
      const concrete = context.createLinearGradient(
        -barrier.width * 0.5,
        0,
        barrier.width * 0.5,
        0
      );
      concrete.addColorStop(0, "#4d5750");
      concrete.addColorStop(0.5, "#788078");
      concrete.addColorStop(1, "#343e39");
      context.fillStyle = concrete;
      context.beginPath();
      context.roundRect(-barrier.width * 0.5, -14, barrier.width, 22, 5);
      context.fill();
      context.strokeStyle = "rgba(202,218,201,0.2)";
      context.lineWidth = 1.5;
      context.stroke();
      context.strokeStyle = index % 2
        ? "rgba(239,185,92,0.4)"
        : "rgba(105,210,228,0.28)";
      context.lineWidth = 3;
      for (
        let stripe = -barrier.width * 0.5 + 16;
        stripe < barrier.width * 0.5 - 8;
        stripe += 28
      ) {
        context.beginPath();
        context.moveTo(stripe - 8, 6);
        context.lineTo(stripe + 8, -12);
        context.stroke();
      }
      context.restore();
    });

    [
      { x: 1180, y: -48, angle: -0.55 },
      { x: -70, y: 634, angle: 0.42 }
    ].forEach((dish, index) => {
      context.strokeStyle = "rgba(151,194,190,0.3)";
      context.lineWidth = 5;
      context.beginPath();
      context.moveTo(dish.x, dish.y + 28);
      context.lineTo(dish.x, dish.y - 4);
      context.stroke();
      context.fillStyle = "rgba(39,54,52,0.92)";
      context.beginPath();
      context.arc(dish.x, dish.y + 30, 12, 0, TAU);
      context.fill();
      context.strokeStyle = `rgba(110,220,235,${0.28 + pulse * 0.18})`;
      context.lineWidth = 3;
      context.beginPath();
      context.arc(
        dish.x + Math.cos(dish.angle) * 14,
        dish.y - 4 + Math.sin(dish.angle) * 14,
        24,
        dish.angle + Math.PI * 0.55,
        dish.angle + Math.PI * 1.45
      );
      context.stroke();
      context.fillStyle = index
        ? `rgba(107,224,239,${0.42 + pulse * 0.24})`
        : `rgba(239,196,105,${0.42 + pulse * 0.24})`;
      context.beginPath();
      context.arc(dish.x, dish.y - 5, 4, 0, TAU);
      context.fill();
    });

    context.restore();
  }

  function drawParkedConvoy96() {
    const x = 18;
    const y = 426;
    const width = 282;
    const height = 148;
    const pulse = 0.5 + 0.5 * Math.sin(performance.now() * 0.004);
    context.save();
    context.fillStyle = "rgba(2,5,6,0.62)";
    context.beginPath();
    context.roundRect(x + 7, y + 13, width, height, 23);
    context.fill();

    [y - 7, y + height - 20].forEach((trackY, trackIndex) => {
      context.fillStyle = "#101817";
      context.beginPath();
      context.roundRect(x - 5, trackY, width + 10, 26, 12);
      context.fill();
      context.strokeStyle = "rgba(145,182,198,0.24)";
      context.lineWidth = 1.5;
      context.stroke();
      for (let tread = x; tread < x + width; tread += 30) {
        context.fillStyle = trackIndex === 0 ? "#354249" : "#303b43";
        context.beginPath();
        context.roundRect(tread, trackY + 5, 21, 16, 4);
        context.fill();
      }
    });

    const deck = context.createLinearGradient(x, y, x + width, y + height);
    deck.addColorStop(0, "#66737b");
    deck.addColorStop(0.25, "#414e58");
    deck.addColorStop(0.68, "#27343e");
    deck.addColorStop(1, "#141f27");
    context.fillStyle = deck;
    context.beginPath();
    context.moveTo(x + 22, y);
    context.lineTo(x + width - 30, y);
    context.lineTo(x + width, y + 28);
    context.lineTo(x + width, y + height - 28);
    context.lineTo(x + width - 30, y + height);
    context.lineTo(x + 20, y + height);
    context.lineTo(x, y + height - 24);
    context.lineTo(x, y + 20);
    context.closePath();
    context.fill();
    context.strokeStyle = "rgba(170,220,238,0.3)";
    context.lineWidth = 2;
    context.stroke();

    const coreX = x + width * 0.53;
    const coreY = y + height * 0.52;
    context.fillStyle = "rgba(5,12,18,0.82)";
    context.beginPath();
    context.roundRect(coreX - 38, coreY - 40, 76, 80, 15);
    context.fill();
    context.strokeStyle = "rgba(101,210,239,0.3)";
    context.stroke();

    context.fillStyle = "#dce9e8";
    context.beginPath();
    context.moveTo(coreX, coreY - 30);
    context.lineTo(coreX + 27, coreY - 13);
    context.lineTo(coreX + 27, coreY + 18);
    context.lineTo(coreX + 10, coreY + 30);
    context.lineTo(coreX - 23, coreY + 20);
    context.lineTo(coreX - 28, coreY - 12);
    context.closePath();
    context.fill();
    context.fillStyle = `rgba(91,220,249,${0.55 + pulse * 0.35})`;
    context.shadowColor = "rgba(91,220,249,0.8)";
    context.shadowBlur = 12;
    context.beginPath();
    context.arc(coreX, coreY - 9, 11, 0, TAU);
    context.fill();
    context.shadowBlur = 0;
    context.strokeStyle = "rgba(130,230,251,0.7)";
    context.lineWidth = 2;
    context.beginPath();
    context.arc(coreX, coreY - 9, 20 + pulse * 2, 0, TAU);
    context.stroke();

    const mounts = [
      { x: x + 51, y: y + 42, label: "M-1" },
      { x: x + width - 51, y: y + 42, label: "M-2" },
      { x: x + 51, y: y + height - 39, label: "M-3" },
      { x: x + width - 51, y: y + height - 39, label: "M-4" }
    ];
    mounts.forEach(mount => {
      context.fillStyle = "rgba(16,39,52,0.88)";
      context.beginPath();
      context.roundRect(mount.x - 27, mount.y - 23, 54, 46, 9);
      context.fill();
      context.strokeStyle = `rgba(105,218,255,${0.48 + pulse * 0.22})`;
      context.lineWidth = 1.5;
      context.stroke();
      context.fillStyle = "rgba(131,226,255,0.13)";
      context.beginPath();
      context.arc(mount.x, mount.y + 3, 13, 0, TAU);
      context.fill();
      context.fillStyle = "#bceeff";
      context.font = "800 6px Inter, system-ui, sans-serif";
      context.textAlign = "center";
      context.textBaseline = "middle";
      context.fillText(mount.label, mount.x, mount.y - 13);
    });

    const moduleX = x + 9;
    [0, 1, 2, 3].forEach(index => {
      const moduleY = y + 36 + index * 25;
      context.fillStyle = "#758e83";
      context.beginPath();
      context.roundRect(moduleX, moduleY - 8, 14, 20, 5);
      context.fill();
      context.fillStyle = `rgba(105,235,153,${0.36 + pulse * 0.3})`;
      context.beginPath();
      context.roundRect(moduleX + 3, moduleY - 1, 8, 8, 2);
      context.fill();
    });

    context.fillStyle = "rgba(5,12,17,0.94)";
    context.beginPath();
    context.roundRect(x + 61, y - 24, 162, 27, 7);
    context.fill();
    context.strokeStyle = "rgba(109,216,244,0.3)";
    context.stroke();
    context.fillStyle = "#b8e8f4";
    context.font = "800 7px Inter, system-ui, sans-serif";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText("MOVING CORE PLATFORM", x + 142, y - 11);
    context.restore();
  }

  function drawGroundLaunchBase96() {
    const pulse = 0.5 + 0.5 * Math.sin(performance.now() * 0.004);
    context.save();

    context.strokeStyle = "rgba(166,183,165,0.16)";
    context.lineWidth = 76;
    context.lineCap = "round";
    [[70, 380, 1210, 380], [640, -80, 640, 840], [120, 92, 1160, 668]].forEach(road => {
      context.beginPath();
      context.moveTo(road[0], road[1]);
      context.lineTo(road[2], road[3]);
      context.stroke();
    });
    context.strokeStyle = "rgba(224,201,116,0.23)";
    context.lineWidth = 3;
    context.setLineDash([26, 24]);
    context.beginPath();
    context.moveTo(70, 380);
    context.lineTo(1210, 380);
    context.moveTo(640, -80);
    context.lineTo(640, 840);
    context.stroke();
    context.setLineDash([]);

    context.strokeStyle = "rgba(176,197,180,0.33)";
    context.lineWidth = 7;
    context.beginPath();
    context.roundRect(CENTER.x - 430, CENTER.y - 310, 860, 620, 42);
    context.stroke();
    context.strokeStyle = "rgba(15,24,22,0.82)";
    context.lineWidth = 3;
    context.setLineDash([14, 10]);
    context.beginPath();
    context.roundRect(CENTER.x - 415, CENTER.y - 295, 830, 590, 36);
    context.stroke();
    context.setLineDash([]);

    drawGroundZeroOuterDetails122();
    BASE_OBSTACLES
      .filter(obstacle => !obstacle.shape && obstacle.id !== "moving-convoy")
      .forEach(obstacle => {
        drawGroundBuilding96(
          obstacle.x,
          obstacle.y,
          obstacle.width,
          obstacle.height,
          obstacle.label || obstacle.id.toUpperCase(),
          obstacle.accent || "#9ab8a4"
        );
      });
    HIGH_GROUND_BUILDINGS.forEach(building => {
      drawHighGroundBuilding98(
        building,
        building.drawLabel || building.label || "TACTICAL ROOF",
        building.accent || "142,222,204"
      );
    });

    context.fillStyle = "rgba(4,8,8,0.74)";
    context.beginPath();
    context.arc(CENTER.x, CENTER.y, 132, 0, TAU);
    context.fill();
    const concrete = context.createRadialGradient(CENTER.x - 38, CENTER.y - 48, 10, CENTER.x, CENTER.y, 126);
    concrete.addColorStop(0, "#68716a");
    concrete.addColorStop(0.46, "#3c4743");
    concrete.addColorStop(1, "#192523");
    context.fillStyle = concrete;
    context.beginPath();
    context.arc(CENTER.x, CENTER.y, 122, 0, TAU);
    context.fill();
    context.strokeStyle = `rgba(236,194,99,${0.34 + pulse * 0.18})`;
    context.lineWidth = 6;
    context.stroke();
    context.strokeStyle = "rgba(230,210,136,0.32)";
    context.lineWidth = 3;
    for (let ring = 72; ring <= 104; ring += 32) {
      context.beginPath();
      context.arc(CENTER.x, CENTER.y, ring, 0, TAU);
      context.stroke();
    }

    context.fillStyle = "rgba(8,13,12,0.84)";
    context.beginPath();
    context.roundRect(CENTER.x - 78, CENTER.y + 79, 156, 25, 7);
    context.fill();
    context.fillStyle = "#f1d38b";
    context.font = "900 9px Inter, system-ui, sans-serif";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText("ANTIVIRAL LAUNCH PAD", CENTER.x, CENTER.y + 91);

    drawParkedConvoy96();
    context.restore();
  }

  function drawOrbitalLaunchMap95() {
    const core = ensureState();
    const bounds = currentBattleSceneBounds(220);
    const purification = core.epilogue.purification;
    const gradient = context.createRadialGradient(CENTER.x, CENTER.y, 100, CENTER.x, CENTER.y, 1180);
    gradient.addColorStop(0, purification > 0.7 ? "#405546" : "#343d35");
    gradient.addColorStop(0.38, purification > 0.45 ? "#273b2f" : "#242e28");
    gradient.addColorStop(1, purification > 0 ? "#15251d" : "#171c1a");
    context.fillStyle = gradient;
    context.fillRect(bounds.left, bounds.top, bounds.right - bounds.left, bounds.bottom - bounds.top);

    context.save();
    context.strokeStyle = `rgba(166,184,154,${0.04 + purification * 0.05})`;
    context.lineWidth = 1;
    const gridStep = 92;
    for (let x = Math.floor(bounds.left / gridStep) * gridStep; x <= bounds.right; x += gridStep) {
      context.beginPath();
      context.moveTo(x, bounds.top);
      context.lineTo(x, bounds.bottom);
      context.stroke();
    }
    for (let y = Math.floor(bounds.top / gridStep) * gridStep; y <= bounds.bottom; y += gridStep) {
      context.beginPath();
      context.moveTo(bounds.left, y);
      context.lineTo(bounds.right, y);
      context.stroke();
    }
    context.restore();

    drawVirusField95();
    drawGroundLaunchBase96();
    if (core.final.started) core.final.eggs.forEach(drawEgg95);
  }

  function drawFinalCorridors95() {
    const core = ensureState();
    const stage = core.final.stage;
    if (stage !== "hatching" && stage !== "titans") return;
    const pulse = 0.5 + 0.5 * Math.sin(performance.now() * 0.01);
    context.save();
    context.lineCap = "round";
    EGG_DEFINITIONS.forEach((egg, index) => {
      const titan = core.final.titans[index];
      if (stage === "titans" && (!titan || titan.hp <= 0)) return;
      const start = stage === "titans" ? titan.pos : egg;
      context.strokeStyle = `rgba(255,76,128,${0.07 + pulse * 0.035})`;
      context.lineWidth = 126;
      context.setLineDash([22, 18]);
      context.beginPath();
      context.moveTo(start.x, start.y);
      context.lineTo(CENTER.x, CENTER.y);
      context.stroke();
      context.strokeStyle = `rgba(255,151,174,${0.4 + pulse * 0.24})`;
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(start.x, start.y);
      context.lineTo(CENTER.x, CENTER.y);
      context.stroke();
    });
    context.setLineDash([]);
    core.final.crushMarks.forEach(mark => {
      const life = clamp(mark.timer / mark.total, 0, 1);
      context.globalAlpha = life;
      context.fillStyle = "rgba(11,5,12,0.82)";
      context.beginPath();
      context.arc(mark.x, mark.y, 30, 0, TAU);
      context.fill();
      context.strokeStyle = "rgba(255,88,129,0.72)";
      context.lineWidth = 3;
      for (let ray = 0; ray < 7; ray += 1) {
        const angle = ray * TAU / 7;
        context.beginPath();
        context.moveTo(mark.x + Math.cos(angle) * 5, mark.y + Math.sin(angle) * 5);
        context.lineTo(mark.x + Math.cos(angle + 0.15) * 31, mark.y + Math.sin(angle + 0.15) * 31);
        context.stroke();
      }
    });
    context.restore();
  }

  const drawMapBefore95 = drawMap;
  drawMap = function drawMapPass95() {
    if (onOrbitalLaunch()) {
      drawOrbitalLaunchMap95();
      return;
    }
    drawMapBefore95();
  };

  const drawPathBefore95 = drawPath;
  drawPath = function drawPathPass95() {
    if (onOrbitalLaunch()) {
      drawFinalCorridors95();
      return;
    }
    drawPathBefore95();
  };

  const drawReactorBaseBefore95 = drawReactorBase;
  drawReactorBase = function drawReactorBasePass95() {
    if (onOrbitalLaunch()) {
      drawRocket95();
      return;
    }
    drawReactorBaseBefore95();
  };

  function drawTitan95(titan) {
    const pulse = 0.5 + 0.5 * Math.sin(performance.now() * 0.007 + titan.phaseTimer * 2);
    const drift = Math.sin(performance.now() * 0.004 + titan.titanIndex95) * 4;
    context.save();
    context.translate(titan.pos.x, titan.pos.y + drift);
    context.rotate(titan.directAngle95);

    const aura = context.createRadialGradient(0, 0, 12, 0, 0, 126);
    aura.addColorStop(0, `rgba(255,103,153,${0.25 + pulse * 0.14})`);
    aura.addColorStop(0.5, "rgba(121,44,100,0.14)");
    aura.addColorStop(1, "rgba(67,25,73,0)");
    context.fillStyle = aura;
    context.beginPath();
    context.arc(0, 0, 126, 0, TAU);
    context.fill();

    context.strokeStyle = "rgba(72,27,61,0.96)";
    context.lineCap = "round";
    for (let tendril = -2; tendril <= 2; tendril += 1) {
      const wave = Math.sin(performance.now() * 0.004 + tendril * 1.7) * 12;
      context.lineWidth = 13 - Math.abs(tendril) * 2;
      context.beginPath();
      context.moveTo(-42, tendril * 13);
      context.bezierCurveTo(-78, tendril * 18 + wave, -104, tendril * 22 - wave, -134, tendril * 20);
      context.stroke();
      context.strokeStyle = "rgba(255,117,163,0.24)";
      context.lineWidth = 2;
      context.stroke();
      context.strokeStyle = "rgba(72,27,61,0.96)";
    }

    for (let fin = 0; fin < 6; fin += 1) {
      const angle = fin * TAU / 6 + 0.2;
      const inner = 42;
      const outer = 72 + (fin % 2) * 14 + pulse * 4;
      context.fillStyle = fin % 2 ? "#5d284f" : "#79325a";
      context.beginPath();
      context.moveTo(Math.cos(angle - 0.2) * inner, Math.sin(angle - 0.2) * inner);
      context.quadraticCurveTo(
        Math.cos(angle) * outer,
        Math.sin(angle) * outer,
        Math.cos(angle + 0.2) * inner,
        Math.sin(angle + 0.2) * inner
      );
      context.closePath();
      context.fill();
      context.strokeStyle = "rgba(255,128,171,0.25)";
      context.lineWidth = 2;
      context.stroke();
    }

    const body = context.createRadialGradient(20, -24, 5, 0, 0, 82);
    body.addColorStop(0, "#f1bdcb");
    body.addColorStop(0.18, "#cd5d88");
    body.addColorStop(0.58, "#74335d");
    body.addColorStop(1, "#251429");
    context.fillStyle = body;
    context.beginPath();
    context.ellipse(0, 0, 76 + pulse * 3, 58 + pulse * 2, 0, 0, TAU);
    context.fill();
    context.strokeStyle = titan.crushFlash95 > 0
      ? "rgba(255,239,221,0.98)"
      : `rgba(255,132,172,${0.48 + pulse * 0.28})`;
    context.lineWidth = titan.crushFlash95 > 0 ? 7 : 4;
    context.stroke();

    context.strokeStyle = `rgba(255,193,211,${0.32 + pulse * 0.2})`;
    context.lineWidth = 3;
    for (let vein = -2; vein <= 2; vein += 1) {
      context.beginPath();
      context.moveTo(-48, vein * 15);
      context.quadraticCurveTo(0, vein * 8 + Math.sin(titan.phaseTimer * 3 + vein) * 5, 48, vein * 14);
      context.stroke();
    }

    context.fillStyle = "rgba(255,232,224,0.96)";
    context.beginPath();
    context.ellipse(27, -18, 10, 6, 0.12, 0, TAU);
    context.ellipse(29, 17, 10, 6, -0.12, 0, TAU);
    context.fill();
    context.fillStyle = "#351021";
    context.beginPath();
    context.arc(31, -18, 3.5, 0, TAU);
    context.arc(33, 17, 3.5, 0, TAU);
    context.fill();
    context.restore();

    const width = 250;
    const ratio = clamp(titan.hp / Math.max(1, titan.maxHp), 0, 1);
    const x = titan.pos.x - width * 0.5;
    const y = titan.pos.y - titan.radius - 38;
    context.fillStyle = "rgba(4,5,9,0.94)";
    context.fillRect(x, y, width, 12);
    context.fillStyle = "#ff759c";
    context.fillRect(x + 2, y + 2, (width - 4) * ratio, 8);
    context.fillStyle = "#ffe0e8";
    context.font = "800 10px Inter, system-ui, sans-serif";
    context.textAlign = "center";
    context.textBaseline = "bottom";
    context.fillText(`BROOD TITAN ${titan.titanIndex95 + 1} - ${Math.ceil(titan.hp)} HP`, titan.pos.x, y - 6);
  }

  const drawEnemiesBefore95 = drawEnemies;
  drawEnemies = function drawEnemiesPass95() {
    if (!onOrbitalLaunch()) {
      drawEnemiesBefore95();
      return;
    }
    const original = state.enemies;
    const titans = original.filter(enemy => enemy.orbitalBroodTitan95);
    state.enemies = original.filter(enemy => !enemy.orbitalBroodTitan95);
    try {
      drawEnemiesBefore95();
    } finally {
      state.enemies = original;
    }
    titans.filter(titan => titan.hp > 0).forEach(drawTitan95);
  };

  function finalObjectiveLabel(core) {
    if (!core.final.started) return "DEFEND ALL APPROACHES";
    if (core.final.stage === "brood") return "DESTROY THE EGG SWARMS";
    if (core.final.stage === "hatching") return `TITANS HATCH IN ${core.final.hatchTimer.toFixed(1)}s`;
    if (core.final.stage === "titans") return `${4 - core.final.defeatedTitans} BROOD TITANS REMAIN`;
    return "ANTIVIRAL LAUNCH";
  }

  function drawGasOverlay95(core) {
    const epilogue = core.epilogue;
    if (!epilogue.active) return;
    const time = epilogue.timer;
    const gas = epilogue.gas;
    const purification = epilogue.purification;
    const pulse = 0.5 + 0.5 * Math.sin(performance.now() * 0.006);
    context.save();

    if (gas > 0) {
      context.fillStyle = `rgba(91,207,177,${0.035 + gas * 0.1})`;
      context.fillRect(0, 0, WORLD.width, WORLD.height);
      for (let band = 0; band < 7; band += 1) {
        const y = -90 + gas * 620 + band * 58 - (band % 2) * 32;
        const x = 110 + band * 185 + Math.sin(band * 1.9) * 64;
        const cloud = context.createRadialGradient(x, y, 12, x, y, 150);
        cloud.addColorStop(0, `rgba(174,244,210,${0.14 + gas * 0.16})`);
        cloud.addColorStop(0.5, `rgba(95,207,174,${0.08 + gas * 0.1})`);
        cloud.addColorStop(1, "rgba(70,168,151,0)");
        context.fillStyle = cloud;
        context.beginPath();
        context.ellipse(x, y, 176, 64, -0.08, 0, TAU);
        context.fill();
      }

      for (let drop = 0; drop < 90; drop += 1) {
        const x = (drop * 149 + 71) % WORLD.width;
        const phase = (gas * 920 + drop * 83) % (WORLD.height + 140) - 70;
        const length = 10 + drop % 5 * 4;
        context.strokeStyle = `rgba(190,255,224,${0.14 + (drop % 4) * 0.035})`;
        context.lineWidth = drop % 7 === 0 ? 2.2 : 1.1;
        context.beginPath();
        context.moveTo(x, phase);
        context.lineTo(x - 5, phase + length);
        context.stroke();
      }
    }

    const panelAlpha = time < 0.4 ? time / 0.4 : 1;
    context.globalAlpha = panelAlpha;
    context.fillStyle = "rgba(4,9,14,0.92)";
    context.beginPath();
    context.roundRect(336, 282, 608, 164, 22);
    context.fill();
    context.strokeStyle = purification > 0.85
      ? `rgba(150,246,210,${0.62 + pulse * 0.24})`
      : "rgba(125,222,255,0.6)";
    context.lineWidth = 3;
    context.stroke();
    context.fillStyle = purification > 0.85 ? "#b6f8da" : "#a9eaff";
    context.font = "800 12px Inter, system-ui, sans-serif";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText("ORBITAL CORE - FINAL PROTOCOL", 640, 318);
    context.fillStyle = "#f5fbff";
    context.font = "900 29px Inter, system-ui, sans-serif";
    const title = time < 1.25
      ? "IGNITION SEQUENCE"
      : time < 4.4
        ? "ROCKET ASCENDING"
        : time < 6.4
          ? "PAYLOAD IN ORBIT"
          : purification < 0.9
            ? "ANTIVIRAL GAS DEPLOYED"
            : "VIRUS ERADICATED";
    context.fillText(title, 640, 360);
    context.fillStyle = "rgba(220,238,243,0.84)";
    context.font = "700 11px Inter, system-ui, sans-serif";
    const subtitle = time < 4.4
      ? "Payload climbing to planetary dispersal altitude."
      : time < 6.4
        ? `Payload stabilizing in orbit. Dispersal in ${Math.max(0, 6.4 - time).toFixed(1)}s.`
        : `Planetary infection remaining: ${Math.max(0, Math.round((1 - purification) * 100))}%`;
    context.fillText(subtitle, 640, 399);

    if (time >= 6.4) {
      context.fillStyle = "rgba(18,37,39,0.9)";
      context.beginPath();
      context.roundRect(430, 418, 420, 9, 4);
      context.fill();
      context.fillStyle = "#84e7bc";
      context.beginPath();
      context.roundRect(430, 418, 420 * purification, 9, 4);
      context.fill();
    }
    context.restore();
  }

  function drawMissionHud95() {
    const core = ensureState();
    const finalActive = core.final.started;
    const accent = finalActive ? "#ffabc7" : "#a7e9ff";
    context.save();
    context.fillStyle = "rgba(4,8,15,0.91)";
    context.beginPath();
    context.roundRect(414, 106, 452, 66, 13);
    context.fill();
    context.strokeStyle = finalActive ? "rgba(255,117,165,0.58)" : "rgba(125,220,249,0.38)";
    context.lineWidth = 1.7;
    context.stroke();

    context.fillStyle = accent;
    context.font = "800 10px Inter, system-ui, sans-serif";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText(finalActive ? "FINAL WAVE - EXTINCTION BROOD" : "ORBITAL LAUNCH PROTOCOL", 640, 121);
    context.fillStyle = "#f3f7fa";
    context.font = "800 9px Inter, system-ui, sans-serif";
    context.fillText(`ROCKET ${Math.round(core.launchProgress * 100)}% - ${finalObjectiveLabel(core)}`, 640, 140);
    context.fillStyle = "rgba(210,227,237,0.72)";
    context.font = "700 7.5px Inter, system-ui, sans-serif";
    context.fillText(
      finalActive ? "Q BEAM | W GRAVITY | E LANCE | R SWEEP" : "16 PERIMETER SECTORS ACTIVE - HOSTILES CAN EMERGE ANYWHERE",
      640,
      155
    );

    context.fillStyle = "rgba(13,20,30,0.92)";
    context.beginPath();
    context.roundRect(440, 162, 400, 8, 4);
    context.fill();
    const fill = context.createLinearGradient(440, 0, 840, 0);
    fill.addColorStop(0, "#70d8f3");
    fill.addColorStop(0.72, "#91ead1");
    fill.addColorStop(1, "#ffd08f");
    context.fillStyle = fill;
    context.beginPath();
    context.roundRect(440, 162, 400 * clamp(core.launchProgress, 0, 1), 8, 4);
    context.fill();

    if (core.transitionTimer > 0 && core.final.stage === "brood") {
      const progress = 1 - core.transitionTimer / Math.max(0.01, core.transitionTotal);
      const alpha = Math.sin(clamp(progress, 0, 1) * Math.PI);
      context.globalAlpha = alpha;
      context.fillStyle = "rgba(4,5,11,0.94)";
      context.beginPath();
      context.roundRect(326, 270, 628, 176, 22);
      context.fill();
      context.strokeStyle = "rgba(255,105,157,0.8)";
      context.lineWidth = 3;
      context.stroke();
      context.fillStyle = "#ffb1ce";
      context.font = "800 13px Inter, system-ui, sans-serif";
      context.fillText("FINAL WAVE", 640, 308);
      context.fillStyle = "#f8eef3";
      context.font = "900 30px Inter, system-ui, sans-serif";
      context.fillText("FOUR BROOD EGGS DETECTED", 640, 350);
      context.fillStyle = "rgba(231,221,231,0.86)";
      context.font = "700 11px Inter, system-ui, sans-serif";
      context.fillText("Camera range expanded. Massive releases incoming from every edge.", 640, 391);
      context.fillStyle = "rgba(255,176,199,0.84)";
      context.font = "800 9px Inter, system-ui, sans-serif";
      context.fillText("DESTROY THE SWARMS, THEN PREPARE FOR HATCHING", 640, 420);
    }

    drawGasOverlay95(core);
    context.restore();
  }

  const drawBefore95 = draw;
  draw = function drawPass95() {
    drawBefore95();
    if (!onOrbitalLaunch() || state.screen !== "game") return;
    context.save();
    context.setTransform(canvas.width / WORLD.width, 0, 0, canvas.height / WORLD.height, 0, 0);
    drawMissionHud95();
    context.restore();
  };

  const enemyThumbSvgBefore95 = enemyThumbSvg;
  enemyThumbSvg = function enemyThumbSvgPass95(type) {
    if (type !== TITAN_TYPE) return enemyThumbSvgBefore95(type);
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80"><defs><radialGradient id="bt95" cx="62%" cy="32%" r="72%"><stop offset="0" stop-color="#ffd8df"/><stop offset=".22" stop-color="#d6608b"/><stop offset=".68" stop-color="#70325b"/><stop offset="1" stop-color="#211329"/></radialGradient></defs><path d="M22 39C7 28 4 16 8 8c10 13 18 11 26 19M20 45C6 47 2 58 5 69c10-12 20-10 30-17" fill="none" stroke="#6f2c59" stroke-width="8" stroke-linecap="round"/><path d="M18 40 5 31M20 47 6 54" stroke="#b84c7d" stroke-width="4" stroke-linecap="round"/><ellipse cx="47" cy="41" rx="27" ry="21" fill="url(#bt95)"/><path d="m43 16 5 11 10-8-2 13 14-1-10 9 12 8-14 1 4 13-12-7-6 12-3-13-13 5 7-12-11-7 13-3z" fill="none" stroke="#ff94b6" stroke-width="2.5"/><circle cx="57" cy="35" r="4" fill="#fff0e8"/><circle cx="59" cy="48" r="4" fill="#fff0e8"/></svg>`;
  };

  const buildCampaignMapBefore95 = buildCampaignMapV2;
  buildCampaignMapV2 = function buildCampaignMapV2Pass95() {
    buildCampaignMapBefore95();
    if (!state.campaignBriefingOpen || currentMap()?.id !== MAP_ID) return;
    const map = currentMap();
    const difficulty = currentDifficulty();
    const missionNumber = Math.max(1, mapDefinitions.findIndex(item => item.id === MAP_ID) + 1);
    ui.campaignKicker.textContent = `Final Chapter - Ground Zero | Mission ${missionNumber}/${mapDefinitions.length}`;
    ui.campaignMapText.innerHTML = `
      <span><b>Mission length:</b> 12 waves | approximately 28-36 min</span>
      <span><b>Difficulty:</b> fixed sector rating x${(map.difficulty * difficulty.multiplier).toFixed(2)}</span>
      <span><b>Biome:</b> ${map.biome}</span>
      <span><b>Battlefield:</b> ${map.terrain}</span>
      <span><b>Threats:</b> ${map.threats}</span>
      <span class="campaign-mechanic"><b>Arrival:</b> The parked industrial crawler beside the western gate is the same Moving Convoy that carried the core and antiviral payload to this base.</span>
      <span class="campaign-mechanic"><b>Perimeter assault:</b> Ordinary waves rotate through sixteen independent sectors around the full missile-base boundary. The four separate brood fronts remain reserved for the final eggs.</span>
      <span class="campaign-mechanic"><b>Free construction:</b> Use player Platforms across open ground. The rocket, military buildings, parked convoy, outer structures and battlefield edge remain physical obstacles.</span>
      <span class="campaign-mechanic"><b>Prepared high ground:</b> Six tactical buildings provide eleven full-size sockets: Watch, Relay, North Logistics, East Radar, South Maintenance and West Barracks. Their glowing roof outlines show every usable position.</span>
      <span class="campaign-mechanic"><b>Waves 1-11:</b> There is no fixed road. Enemies rotate through sixteen perimeter sectors and move directly toward the central Earth missile base.</span>
      <span class="campaign-mechanic"><b>Rocket objective:</b> Every cleared wave advances the antiviral payload sequence. Hold the base until preparation reaches 92%.</span>
      <span class="campaign-mechanic"><b>Final wave:</b> The camera expands and reveals four giant brood eggs. Each egg releases fourteen creatures into one synchronized mass assault.</span>
      <span class="campaign-mechanic"><b>Mother Nest protocol:</b> After the swarm is destroyed, all four eggs crack for 4.8 seconds and hatch a legless Brood Titan. Titans ignore routes, advance directly toward the rocket and crush towers in their marked corridors.</span>
      <span class="campaign-mechanic"><b>Final launch:</b> Destroy all four Titans. The ground-based rocket launches automatically, reaches dispersal altitude and releases antiviral gas while the visible infection dies away.</span>
      <span class="campaign-mechanic"><b>Core arsenal:</b> Orbital Laser, Gravity Well, Plasma Wall and Directional Bombardment are available throughout the mission. Both Laser upgrades apply passively.</span>
      <span><b>Mission reward:</b> ${map.reward}.</span>
      <span><b>Completion:</b> protect the rocket until its antiviral payload eliminates the planetary virus.</span>
    `;
  };

  const buildMapListBefore95 = buildMapList;
  buildMapList = function buildMapListPass95() {
    buildMapListBefore95();
    if (state.runMode === "campaign") {
      ui.selectedMapKicker.textContent = "Story Campaign";
      ui.selectedMapName.textContent = "Planetary Liberation";
      ui.selectedMapReward.textContent = `${mapDefinitions.length} unique story missions. Ground Zero ends the campaign at a ruined Earth missile base with the parked Moving Convoy, attacks from every side, four Mother Nest style eggs and an antiviral rocket launch.`;
    }
  };

  state.campaignCamera.fitted = false;
  if (state.screen === "campaign") {
    buildCampaignMapV2();
  } else if (state.screen === "menu") {
    buildModeList();
    buildDifficultyList();
    buildMapList();
  }

  Object.assign(globalThis.__bioCorePass95, {
    loading: false,
    version: STATE_VERSION,
    mapDefinition,
    campaignWaves: CAMPAIGN_WAVES,
    routes: ALL_DIRECTION_ROUTES,
    combatRouteIndices: COMBAT_ROUTE_INDICES,
    buildPads: [],
    highGroundBuildings: HIGH_GROUND_BUILDINGS,
    placementObstacles: BASE_OBSTACLES,
    craterDetails: GROUND_ZERO_CRATERS,
    barrierDetails: GROUND_ZERO_BARRIERS,
    eggs: EGG_DEFINITIONS,
    ensureState,
    queueGroups,
    queueFinalBroods,
    startWave: startWave95,
    beginFinalWave,
    beginEggHatching,
    hatchTitans,
    startEpilogue,
    update: updateMission95
  });
})();

/* === Pass 103: continuous curved story route and equal campaign economy === */
(() => {
  const STORY_ROUTE_101 = [
    "harbor",
    "twinBreach",
    "orbitalHighway",
    "cryoCanyon",
    "biomassRefinery",
    "brokenMetro",
    "shatteredDistrict",
    "motherNest",
    "reactorRing",
    "movingConvoy",
    "orbitalCore"
  ];

  const routeMaps = STORY_ROUTE_101
    .map(id => mapDefinitions.find(map => map.id === id))
    .filter(Boolean);

  if (routeMaps.length === STORY_ROUTE_101.length) {
    const ordered = new Map(STORY_ROUTE_101.map((id, index) => [id, index]));
    mapDefinitions.sort((a, b) =>
      (ordered.get(a.id) ?? Number.MAX_SAFE_INTEGER)
      - (ordered.get(b.id) ?? Number.MAX_SAFE_INTEGER)
    );

    const CURVED_ROUTE_POSITIONS_102 = [
      { x: 7, y: 80 },
      { x: 16, y: 67 },
      { x: 25, y: 75 },
      { x: 34, y: 56 },
      { x: 43, y: 66 },
      { x: 52, y: 47 },
      { x: 61, y: 58 },
      { x: 70, y: 39 },
      { x: 79, y: 50 },
      { x: 88, y: 29 },
      { x: 97, y: 41 }
    ];

    routeMaps.forEach((map, index) => {
      map.planetX = CURVED_ROUTE_POSITIONS_102[index].x;
      map.planetY = CURVED_ROUTE_POSITIONS_102[index].y;
      map.links = [
        ...(index > 0 ? [routeMaps[index - 1].id] : []),
        ...(index < routeMaps.length - 1 ? [routeMaps[index + 1].id] : [])
      ];
      map.storyMissionNumber = index + 1;
    });
  }

  const campaignMode = modeDefinitions.find(mode => mode.id === "campaign");
  if (campaignMode) {
    campaignMode.text = "Eleven missions follow one continuous story route from Outer Hive Breach to the final antiviral launch at Ground Zero. Campaign and Endless both start with 170 materials before Research Lab bonuses.";
  }

  const buildCampaignMapBefore101 = buildCampaignMapV2;
  buildCampaignMapV2 = function buildCampaignMapV2Pass101() {
    buildCampaignMapBefore101();
    [...ui.campaignMap.querySelectorAll(".campaign-node")].forEach((node, index) => {
      const title = node.querySelector("b");
      if (title && !title.dataset.storyNumbered) {
        title.textContent = `${String(index + 1).padStart(2, "0")} - ${title.textContent}`;
        title.dataset.storyNumbered = "true";
      }
    });
    if (!state.campaignBriefingOpen) return;
    const map = currentMap();
    const missionNumber = map.storyMissionNumber || mapDefinitions.findIndex(item => item.id === map.id) + 1;
    ui.campaignKicker.textContent = `Story Mission ${missionNumber}/${mapDefinitions.length} - ${currentDifficulty().name}`;
  };

  state.campaignCamera.fitted = false;
  if (state.screen === "campaign") {
    buildCampaignMapV2();
  } else if (state.screen === "menu") {
    buildModeList();
    buildDifficultyList();
    buildMapList();
  }

  globalThis.__bioCorePass101 = {
    version: 103,
    storyRoute: [...STORY_ROUTE_101],
    startingMaterials: 170,
    routeShape: "curved"
  };
})();
