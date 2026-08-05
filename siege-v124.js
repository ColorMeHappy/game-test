"use strict";

/*
 * BioCore Defense v124
 *
 * Broken Metro station decks now use full-size 2x4 tower socket grids.
 * Moving Convoy carries vertical full-size 2-column by 3-row socket grids.
 * Reactor Ring escalates to simultaneous pressure from all four breach locks.
 * Ground Zero uses a wider camera and a richer outer missile-base perimeter.
 * Shattered District is expanded into a distant ruined-city battlefield.
 * Shattered District, Mother Nest and Reactor Ring rebuilt from zero.
 * Their legacy roads, rooftops and decorative route networks are disabled.
 * Each battlefield now has dedicated free-navigation geometry and waves.
 * Water and coolant basins now use procedural irregular shorelines whose
 * visible contours, construction collision and navigation collision match.
 * Biomass Refinery rebuilt from zero as Living Refinery Delta.
 * The Four-Platform Gate marker is now a persistent first-run tutorial.
 * Roof construction sockets now use the same fixed 80 px allocation and
 * 72 px visible deck as player-built Platforms. Tower models keep a 1:1 scale.
 * Cryo Canyon rebuilt from zero as Thermal Divide with new terrain and waves.
 * Construction geometry, roof capacity and route-guide visuals calibrated.
 * Outer Hive Breach rebuilt from zero as a quarantine harbor siege.
 * Platform docking, construction ejection and corridor navigation calibrated.
 * Orbital Highway rebuilt from zero as a three-front orbital rupture siege.
 * Twin Breach and reusable special construction sites remain intact.
 * The simulation uses one 10 px atomic grid. Platforms occupy 8x8 cells,
 * towers occupy 4x4 cells and are anchored to the platform center.
 */
(() => {
  const VERSION = 124;
  const PLATFORM_BUILD_ID = "__platform";
  const GRID = 10;
  const FLOW_GRID = 20;
  const GRID_COLS = Math.floor(WORLD.width / GRID);
  const GRID_ROWS = Math.floor(WORLD.height / GRID);
  const PLATFORM_CELLS = 8;
  const PLATFORM_SIZE = GRID * PLATFORM_CELLS;
  const PLATFORM_HULL = 72;
  const TOWER_CELLS = 4;
  const TOWER_FOOTPRINT = GRID * TOWER_CELLS;
  const FACTORY_CELLS = 6;
  const FACTORY_FOOTPRINT = GRID * FACTORY_CELLS;
  const PLATFORM_COST = 100;
  const STARTING_FREE_PLATFORMS = 4;
  const PLATFORM_HP = 1000;
  const PRESSURE_THRESHOLD = 7;
  const BASE_INFILTRATION_CHANCE = 0.04;
  const MAX_INFILTRATION_CHANCE = 0.08;
  const PLATFORM_DOCK_OVERLAP = 0;
  const PLATFORM_DOCK_MIN_CONTACT = 0;
  const ROOF_SLOT_SIZE = PLATFORM_SIZE;
  const ROOF_SLOT_HULL = PLATFORM_HULL;
  const ROOF_SLOT_EDGE_INSET = ROOF_SLOT_SIZE * 0.5;
  const ROOF_SLOT_SPACING = ROOF_SLOT_SIZE;
  const ROOF_SLOT_MARKER_SIZE = ROOF_SLOT_HULL;
  const MAX_ROOF_SLOTS = 4;
  const HARBOR_GATE_CENTERS = [290, 370, 450, 530];
  const HARBOR_GATE_X = 1140;
  const BIOMASS_CLUSTER_LAYOUT = [
    { id: "cluster-alpha", x: 370, y: 240, radius: 32 },
    { id: "cluster-beta", x: 920, y: 250, radius: 34 },
    { id: "cluster-gamma", x: 370, y: 570, radius: 33 },
    { id: "cluster-delta", x: 920, y: 560, radius: 36 }
  ];
  const PLATFORM_EJECTION_GAP = 5;
  const STALL_SAMPLE_INTERVAL = 0.48;
  const STALL_RECOVERY_TIME = 1.35;
  const BASE_CONTACT_RADIUS = 54;
  const BASE_CONTACT_TIME = 0.48;
  const HIGH_SITE_RANGE_BONUS = 1.3;
  const ENERGY_SITE_FIRE_RATE_MULTIPLIER = 0.8;
  const ENERGY_SITE_OVERHEAT_DURATION_MULTIPLIER = 0.65;
  const ENERGY_SITE_ABILITY_RECOVERY_MULTIPLIER = 0.8;
  const BIO_SITE_BUILD_DISCOUNT = 0.25;
  const BIO_SITE_HEAL_RADIUS = 126;
  const BIO_SITE_HEAL_FRACTION = 0.04;
  const BIO_SITE_HEAL_INTERVAL = 4;
  const BIO_SITE_CLEANSE_DURATION = 24;
  const DAMAGED_ROOF_MAX_HITS = 5;
  const DAMAGED_ROOF_REFUND = 0.5;
  const DAMAGED_ROOF_IMPACT_INTERVAL = 3.2;
  const CROWD_SPATIAL_CELL = 64;
  const MAX_STEERING_NEIGHBORS = 12;
  const MOTION_TICK = 1 / 30;
  const COLLISION_SPATIAL_CELL = 96;
  const BUILD_BOUNDS = {
    left: 20,
    right: WORLD.width - 72,
    top: 20,
    bottom: WORLD.height - 20
  };
  const NAV_TOP = 24;
  const NAV_BOTTOM = WORLD.height - 24;
  const NAV_DIRECTIONS = [
    { x: 1, y: 0, cost: 1 },
    { x: -1, y: 0, cost: 1 },
    { x: 0, y: 1, cost: 1 },
    { x: 0, y: -1, cost: 1 },
    { x: 1, y: 1, cost: Math.SQRT2 },
    { x: 1, y: -1, cost: Math.SQRT2 },
    { x: -1, y: 1, cost: Math.SQRT2 },
    { x: -1, y: -1, cost: Math.SQRT2 }
  ];
  const REDESIGNED_MAP_IDS = new Set([
    "harbor",
    "twinBreach",
    "orbitalHighway",
    "cryoCanyon",
    "biomassRefinery",
    "shatteredDistrict",
    "motherNest",
    "reactorRing"
  ]);
  const enemyLifecycle = globalThis.__bioCoreEnemyLifecycle144 || {
    deathListeners: [],
    addDeathListener(listener) {
      if (typeof listener === "function" && !this.deathListeners.includes(listener)) {
        this.deathListeners.push(listener);
      }
    },
    notifyDeath(enemy) {
      if (!enemy || enemy.v144DeathNotified) return;
      enemy.v144DeathNotified = true;
      for (const listener of this.deathListeners) listener(enemy);
    }
  };
  globalThis.__bioCoreEnemyLifecycle144 = enemyLifecycle;

  function expandedPlatformEnabled() {
    return hasUpgrade("platformExpansion");
  }

  function activePlatformWidth() {
    return expandedPlatformEnabled() ? 100 : PLATFORM_SIZE;
  }

  function activePlatformHeight() {
    return PLATFORM_SIZE;
  }

  function activePlatformHullWidth() {
    return expandedPlatformEnabled() ? 92 : PLATFORM_HULL;
  }

  function activePlatformBuildCost() {
    return hasUpgrade("platformEfficient") ? 85 : PLATFORM_COST;
  }

  function activePlatformMaxHp() {
    return hasUpgrade("platformReinforced") ? Math.round(PLATFORM_HP * 1.3) : PLATFORM_HP;
  }

  const legacy = {
    activePathDefinitions,
    activeBuildingDefinitions,
    activeBasePoint,
    currentBattleCamera,
    buildingAt,
    isValidPlacement,
    placeTower,
    drawMap,
    drawPath,
    drawPlacementGhost,
    drawEnemies,
    buildTowerBar,
    selectBuildOption,
    toggleDeleteMode,
    startWave,
    spawnEnemy,
    updateEnemies,
    update,
    previewWaveGroups,
    wavesUntilBoss,
    resetRun,
    fireIntervalForTower
  };

  const siege = {
    mapId: null,
    layout: null,
    platforms: [],
    rubble: [],
    externalObstacles: [],
    externalObstacleRevision: 0,
    platformSerial: 1,
    enemySerial: 1,
    freePlatforms: STARTING_FREE_PLATFORMS,
    buildDrag: {
      active: false,
      pointerId: null,
      start: null,
      end: null,
      preview: []
    },
    pointer: { x: 0, y: 0 },
    fields: new Map(),
    pendingFields: null,
    pendingFieldClasses: [],
    pendingNavigationRevision: -1,
    dynamicObstacleSignature: "",
    navigationDirty: true,
    navigationRevision: 0,
    lastFieldBuildMs: 0,
    flowRebuilds: 0,
    platformBreaks: 0,
    successfulLeaks: 0,
    leakAttempts: 0,
    entranceSpawns: 0,
    localSplitSpawns: 0,
    invalidSpawns: 0,
    obstacleAvoidanceTurns: 0,
    buildingCollisionStops: 0,
    stuckRecoveries: 0,
    platformBreachChoices: 0,
    constructionEjections: 0,
    runtimeEjections: 0,
    stallRecoveries: 0,
    directionReversals: 0,
    bioHealPulses: 0,
    bioHealingDone: 0,
    cleanedBiologicalSites: 0,
    collapsedDamagedRoofs: 0,
    energyAbilityPenaltyTime: 0,
    constructionGridRenders: 0,
    factoryGridBlockRenders: 0,
    factoryFootprintPreviewRenders: 0,
    waveLayers: [],
    activeWaveIndex: -1,
    spatial: new Map(),
    enemySpatial: {
      layout: null,
      left: 0,
      top: 0,
      cols: 0,
      rows: 0,
      heads: new Int32Array(0),
      next: new Int32Array(0),
      counts: new Uint16Array(0),
      masses: new Float32Array(0),
      flowCols: 0,
      flowRows: 0,
      flowMasses: new Float32Array(0),
      enemies: null,
      builtLength: 0,
      revision: 0
    },
    motionAccumulator: 0,
    motionTick: MOTION_TICK,
    renderAlpha: 1,
    motionFrame: 0,
    motionPhase: 0,
    motionSlices: 1,
    pressureAccumulator: 0,
    simulationTime: 0,
    legacyEnemyScratch: [],
    platformLookup: new Map(),
    platformSpatial: new Map(),
    rubbleSpatial: new Map(),
    collisionSpatialRevision: -1,
    terrainSpatial: new Map(),
    objectSpatial: new Map(),
    staticCollisionLayout: null,
    waterShapeRerolls: 0,
    debug: false
  };
  let collisionQuerySerial = 1;

  function siegeEnabled() {
    const mapId = currentMap()?.id;
    return mapId !== "brokenMetro" && mapId !== "movingConvoy";
  }

  function hashString(value) {
    let hash = 2166136261;
    for (let index = 0; index < value.length; index += 1) {
      hash ^= value.charCodeAt(index);
      hash = Math.imul(hash, 16777619);
    }
    return hash >>> 0;
  }

  function seededRandom(seed) {
    let value = seed >>> 0;
    return () => {
      value += 0x6d2b79f5;
      let mixed = value;
      mixed = Math.imul(mixed ^ mixed >>> 15, mixed | 1);
      mixed ^= mixed + Math.imul(mixed ^ mixed >>> 7, mixed | 61);
      return ((mixed ^ mixed >>> 14) >>> 0) / 4294967296;
    };
  }

  function cross(origin, left, right) {
    return (left.x - origin.x) * (right.y - origin.y)
      - (left.y - origin.y) * (right.x - origin.x);
  }

  function convexHull(points) {
    const sorted = [...points]
      .sort((left, right) => left.x - right.x || left.y - right.y)
      .filter((point, index, source) =>
        index === 0
        || point.x !== source[index - 1].x
        || point.y !== source[index - 1].y
      );
    if (sorted.length <= 3) return sorted;
    const lower = [];
    sorted.forEach(point => {
      while (
        lower.length >= 2
        && cross(lower[lower.length - 2], lower[lower.length - 1], point) <= 0
      ) lower.pop();
      lower.push(point);
    });
    const upper = [];
    [...sorted].reverse().forEach(point => {
      while (
        upper.length >= 2
        && cross(upper[upper.length - 2], upper[upper.length - 1], point) <= 0
      ) upper.pop();
      upper.push(point);
    });
    lower.pop();
    upper.pop();
    return [...lower, ...upper];
  }

  function buildOrganicTerrainShape(item, seed) {
    const random = seededRandom(hashString(`${item.id}:${seed}`));
    const centerX = item.x + item.width * 0.5;
    const centerY = item.y + item.height * 0.5;
    const radiusX = Math.max(18, item.width * 0.5 - 4);
    const radiusY = Math.max(18, item.height * 0.5 - 4);
    const pointCount = 15 + Math.floor(random() * 5);
    const phase = random() * Math.PI * 2;
    const points = [];
    for (let index = 0; index < pointCount; index += 1) {
      const angle = phase + index * Math.PI * 2 / pointCount;
      const wave = Math.sin(angle * 3 + random() * 0.65) * 0.055;
      const radius = 0.79 + random() * 0.18 + wave;
      points.push({
        x: Math.round((centerX + Math.cos(angle) * radiusX * radius) / 5) * 5,
        y: Math.round((centerY + Math.sin(angle) * radiusY * radius) / 5) * 5
      });
    }
    return convexHull(points);
  }

  function snap(value) {
    return Math.round(value / GRID) * GRID;
  }

  function rect(id, x, y, width, height, options = {}) {
    return {
      id,
      x: snap(x),
      y: snap(y),
      width: snap(width),
      height: snap(height),
      levels: options.levels || 2,
      rangeBonus: options.rangeBonus || 1,
      variant: options.variant || "siegeBuilding",
      buildable: Boolean(options.buildable),
      ruined: Boolean(options.ruined),
      kind: options.kind || "building",
      blockedMovement: options.blockedMovement !== false,
      sideColor: options.sideColor || "#344955",
      topColor: options.topColor || "#526a77",
      label: options.label || "",
      siteType: options.siteType || null,
      siteCode: options.siteCode || "",
      siteName: options.siteName || "",
      siteDescription: options.siteDescription || "",
      blockedTowerIds: [...(options.blockedTowerIds || [])],
      cleaned: Boolean(options.cleaned),
      cleanseProgress: Number(options.cleanseProgress) || 0,
      healTimer: Number(options.healTimer) || BIO_SITE_HEAL_INTERVAL,
      roofHits: Number(options.roofHits) || 0,
      roofMaxHits: Number(options.roofMaxHits) || DAMAGED_ROOF_MAX_HITS,
      roofImpactCooldown: Number(options.roofImpactCooldown) || 0,
      roofCollapsed: Boolean(options.roofCollapsed),
      renderedBySiege: options.renderedBySiege !== false,
      singleTowerSlot: Boolean(options.singleTowerSlot),
      towerSlotCapacity: Number.isFinite(options.towerSlotCapacity)
        ? Math.max(1, Math.floor(options.towerSlotCapacity))
        : null
    };
  }

  function terrainRect(id, x, y, width, height, kind, label = "", options = {}) {
    const boundaryTerrain = Boolean(options.boundaryTerrain);
    const organic = options.organic == null
      ? !boundaryTerrain && (kind === "harborWater" || kind === "toxicPool")
      : Boolean(options.organic);
    return {
      ...rect(id, x, y, width, height, {
        kind,
        buildable: false,
        blockedMovement: options.blockedMovement !== false,
        levels: options.levels || 2
      }),
      label,
      renderTerrain: options.renderTerrain !== false,
      boundaryTerrain,
      organic,
      shapePoints: Array.isArray(options.shapePoints)
        ? options.shapePoints.map(point => ({ x: snap(point.x), y: snap(point.y) }))
        : null,
      collisionCircle: options.collisionCircle
        ? {
            x: snap(options.collisionCircle.x),
            y: snap(options.collisionCircle.y),
            radius: Math.max(GRID, Number(options.collisionCircle.radius) || GRID)
          }
        : null
    };
  }

  function specialSite(id, x, y, width, height, siteType, code, options = {}) {
    const definitions = {
      high: {
        siteName: "High Platform",
        rangeBonus: HIGH_SITE_RANGE_BONUS,
        blockedTowerIds: ["cannon"],
        sideColor: "#345565",
        topColor: "#63899a",
        description: "+30% range. One tower slot. Cannon is too heavy."
      },
      energy: {
        siteName: "Energy Platform",
        rangeBonus: 1,
        sideColor: "#334a6e",
        topColor: "#667bc0",
        description: "Electro fires 20% faster and cools 35% faster. Core abilities recover 20% slower while occupied."
      },
      damagedRoof: {
        siteName: "Damaged Roof",
        rangeBonus: 1.18,
        sideColor: "#604b48",
        topColor: "#806662",
        description: "+18% height range. Five heavy impacts collapse the roof and automatically sell its tower for 50%."
      },
      biological: {
        siteName: "Biological Platform",
        rangeBonus: 1,
        sideColor: "#4e354b",
        topColor: "#765069",
        description: "Tower costs 25% less. Nearby enemies heal 4% every 4 seconds until 24 seconds of combat cleansing completes."
      }
    };
    const definition = definitions[siteType] || {};
    return rect(id, x, y, width, height, {
      buildable: true,
      blockedMovement: true,
      kind: "specialSite",
      variant: `special-${siteType}`,
      levels: options.levels || (siteType === "high" ? 4 : 2),
      rangeBonus: options.rangeBonus || definition.rangeBonus || 1,
      sideColor: options.sideColor || definition.sideColor,
      topColor: options.topColor || definition.topColor,
      label: code,
      siteCode: code,
      siteType,
      siteName: definition.siteName || "Construction Site",
      siteDescription: definition.description || "",
      blockedTowerIds: definition.blockedTowerIds || [],
      roofMaxHits: options.roofMaxHits || DAMAGED_ROOF_MAX_HITS,
      singleTowerSlot: true
    });
  }

  function mapSiegeDesign(mapId) {
    const designs = {
      harbor: {
        name: "Quarantine Harbor",
        summary: "One broad outer-hive front enters a flooded cargo basin, divides around warehouses and a grounded freighter, then recombines at a reactor gate sized for the four starting Platforms.",
        arenaBounds: { left: -240, right: 1540, top: -80, bottom: 820 },
        base: { x: 1340, y: 390 },
        replaceLegacyObjects: true,
        disableDecorativeRoad: true,
        spawns: [
          spawnZone(
            "harbor-outer-hive-front",
            "left",
            120,
            660,
            -240,
            "OUTER HIVE FRONT"
          )
        ],
        objects: [
          rect("harbor-north-office", 260, 70, 220, 150, {
            buildable: true,
            levels: 2,
            rangeBonus: 1.12,
            variant: "harborOffice",
            label: "NORTH DOCK OFFICE",
            sideColor: "#354c56",
            topColor: "#5c7278"
          }),
          rect("harbor-south-office", 260, 560, 220, 150, {
            buildable: true,
            levels: 2,
            rangeBonus: 1.12,
            variant: "harborOffice",
            label: "SOUTH DOCK OFFICE",
            sideColor: "#4d4650",
            topColor: "#746775"
          }),
          specialSite("harbor-crane-high", 650, 100, 80, 80, "high", "C-H"),
          rect("harbor-customs-block", 920, 90, 170, 160, {
            buildable: false,
            levels: 3,
            variant: "harborCustoms",
            label: "CUSTOMS BLOCK",
            sideColor: "#354853",
            topColor: "#596c73"
          }),
          rect("harbor-pump-house", 920, 530, 170, 160, {
            buildable: false,
            levels: 2,
            variant: "harborPump",
            label: "TIDE PUMP",
            sideColor: "#4d4148",
            topColor: "#71606a"
          })
        ],
        terrain: [
          terrainRect(
            "harbor-north-breakwater",
            -240,
            -80,
            1780,
            90,
            "harborWall",
            "NORTH BREAKWATER",
            { boundaryTerrain: true }
          ),
          terrainRect(
            "harbor-south-tide",
            -240,
            730,
            1780,
            90,
            "harborWater",
            "INFECTED TIDE",
            { boundaryTerrain: true }
          ),
          terrainRect(
            "harbor-north-berth",
            540,
            200,
            300,
            100,
            "harborWater",
            "FLOODED BERTH N"
          ),
          terrainRect(
            "harbor-south-berth",
            540,
            520,
            300,
            100,
            "harborWater",
            "FLOODED BERTH S"
          ),
          terrainRect(
            "harbor-grounded-freighter",
            650,
            360,
            230,
            100,
            "shipWreck",
            "GROUNDED FREIGHTER"
          ),
          terrainRect(
            "harbor-north-containers",
            770,
            20,
            200,
            80,
            "containerStack",
            "CONTAINER WALL N"
          ),
          terrainRect(
            "harbor-south-containers",
            740,
            650,
            230,
            80,
            "containerStack",
            "CONTAINER WALL S"
          ),
          terrainRect(
            "harbor-reactor-wall-north",
            1180,
            10,
            360,
            240,
            "reactorWall",
            "QUARANTINE WALL N"
          ),
          terrainRect(
            "harbor-reactor-wall-south",
            1180,
            570,
            360,
            160,
            "reactorWall",
            "QUARANTINE WALL S"
          )
        ]
      },
      twinBreach: {
        name: "Twin Fault Citadel",
        summary: "Two broad breach fronts advance around a shattered fault wall, then choose their own route through a shared reactor basin filled with risky specialist construction sites.",
        arenaBounds: { left: -220, right: 1540, top: -80, bottom: 800 },
        base: { x: 1350, y: 380 },
        replaceLegacyObjects: true,
        disableDecorativeRoad: true,
        spawns: [
          spawnZone("twin-fault-upper-front", "left", 110, 270, -220),
          spawnZone("twin-fault-lower-front", "left", 490, 650, -220)
        ],
        objects: [
          specialSite("twin-high-north", 270, 190, 80, 80, "high", "H-N"),
          specialSite("twin-high-south", 270, 490, 80, 80, "high", "H-S"),
          specialSite("twin-energy-junction", 840, 340, 100, 80, "energy", "E-0"),
          specialSite("twin-damaged-roof", 1040, 210, 100, 90, "damagedRoof", "D-R"),
          specialSite("twin-biological-pad", 1040, 480, 100, 90, "biological", "B-X")
        ],
        terrain: [
          terrainRect("twin-north-boundary", -220, -80, 1760, 100, "mountain", "NORTH FAULT WALL", { boundaryTerrain: true }),
          terrainRect("twin-south-boundary", -220, 720, 1760, 80, "chasm", "SOUTH FAULT DROP", { boundaryTerrain: true }),
          terrainRect("twin-central-fault", 180, 310, 590, 120, "chasm", "PRIMARY FAULT"),
          terrainRect("twin-upper-scar", 430, 70, 240, 90, "cliff", "UPPER SCAR"),
          terrainRect("twin-lower-scar", 430, 600, 240, 90, "cliff", "LOWER SCAR"),
          terrainRect("twin-upper-merge-jaw", 820, 60, 190, 170, "mountain", "NORTH MERGE JAW"),
          terrainRect("twin-lower-merge-jaw", 820, 550, 190, 150, "mountain", "SOUTH MERGE JAW"),
          terrainRect("twin-reactor-north-wall", 1190, 20, 350, 150, "reactorWall", "REACTOR WALL N"),
          terrainRect("twin-reactor-south-wall", 1190, 590, 350, 130, "reactorWall", "REACTOR WALL S")
        ]
      },
      orbitalHighway: {
        name: "Orbital Rupture Junction",
        summary: "Two isolated transit decks carry independent ground assaults around a central vacuum rupture while a third airborne front crosses the open void directly toward the AI Core.",
        arenaBounds: { left: -260, right: 1540, top: -120, bottom: 820 },
        base: { x: 1320, y: 390 },
        replaceLegacyObjects: true,
        disableDecorativeRoad: true,
        spawns: [
          spawnZone("orbital-freight-front", "left", 520, 690, -260, "FREIGHT BREACH"),
          spawnZone("orbital-service-front", "top", 180, 380, -120, "SERVICE LIFT"),
          spawnZone("orbital-air-front", "left", 70, 210, -260, "AIR CORRIDOR")
        ],
        objects: [
          rect("orbital-relay-deck", 536, 76, 140, 120, {
            buildable: false,
            levels: 3,
            variant: "relayHub",
            label: "ANTI-AIR RELAY",
            sideColor: "#31495c",
            topColor: "#55748a"
          }),
          specialSite("orbital-high-service", 190, 80, 80, 80, "high", "H-S"),
          specialSite("orbital-high-freight", 220, 580, 80, 80, "high", "H-F"),
          specialSite("orbital-damaged-service", 880, 70, 100, 90, "damagedRoof", "D-S", {
            roofMaxHits: 4
          }),
          specialSite("orbital-damaged-freight", 820, 590, 100, 90, "damagedRoof", "D-F", {
            roofMaxHits: 4
          }),
          specialSite("orbital-energy-merge", 1080, 340, 100, 80, "energy", "E-M")
        ],
        terrain: [
          terrainRect("orbital-top-void-west", -260, -120, 380, 80, "orbitalVoid", "UPPER VOID W", {
            boundaryTerrain: true
          }),
          terrainRect("orbital-top-void-east", 440, -120, 1100, 80, "orbitalVoid", "UPPER VOID E", {
            boundaryTerrain: true
          }),
          terrainRect("orbital-bottom-void", -260, 760, 1800, 60, "orbitalVoid", "LOWER ORBITAL DROP", {
            boundaryTerrain: true
          }),
          terrainRect("orbital-west-airlock-void", -20, 250, 250, 230, "bridgeVoid", "WEST AIRLOCK RUPTURE"),
          terrainRect("orbital-central-rupture", 320, 250, 570, 230, "orbitalVoid", "CENTRAL VACUUM RUPTURE"),
          terrainRect("orbital-east-reactor-drop", 970, 250, 170, 230, "bridgeVoid", "REACTOR FEED DROP"),
          terrainRect("orbital-service-pylon", 700, 175, 150, 70, "collapsedBlock", "SERVICE PYLON"),
          terrainRect("orbital-freight-pylon", 640, 505, 170, 80, "collapsedBlock", "FREIGHT PYLON"),
          terrainRect("orbital-core-wall-north", 1210, -40, 330, 170, "reactorWall", "CORE WALL N"),
          terrainRect("orbital-core-wall-south", 1210, 590, 330, 170, "reactorWall", "CORE WALL S")
        ]
      },
      cryoCanyon: {
        name: "Thermal Divide",
        summary: "An upper whiteout front and a lower glacier fracture converge around one coolant lake. Four full-size warm pads preserve tower range during blizzards, while a four-socket control roof anchors the final defense.",
        arenaBounds: { left: -240, right: 1540, top: -100, bottom: 840 },
        base: { x: 1360, y: 400 },
        replaceLegacyObjects: true,
        disableDecorativeRoad: true,
        spawns: [
          spawnZone(
            "cryo-western-whiteout",
            "left",
            190,
            360,
            -240,
            "WESTERN WHITEOUT"
          ),
          spawnZone(
            "cryo-glacier-fracture",
            "left",
            520,
            690,
            -240,
            "GLACIER FRACTURE"
          )
        ],
        objects: [
          rect("cryo-thermal-vent", 610, 70, 140, 120, {
            buildable: false,
            levels: 3,
            variant: "cryoVent",
            label: "THERMAL VENT",
            sideColor: "#344e5c",
            topColor: "#6e91a0"
          }),
          rect("cryo-warm-pad-west", 280, 170, 80, 80, {
            buildable: true,
            singleTowerSlot: true,
            levels: 1,
            rangeBonus: 1,
            variant: "cryoWarmPad",
            label: "H-1",
            sideColor: "#5d5144",
            topColor: "#9b7950"
          }),
          rect("cryo-warm-pad-core", 310, 520, 80, 80, {
            buildable: true,
            singleTowerSlot: true,
            levels: 1,
            rangeBonus: 1,
            variant: "cryoWarmPad",
            label: "H-2",
            sideColor: "#5d5144",
            topColor: "#9b7950"
          }),
          rect("cryo-warm-pad-east", 850, 170, 80, 80, {
            buildable: true,
            singleTowerSlot: true,
            levels: 1,
            rangeBonus: 1,
            variant: "cryoWarmPad",
            label: "H-3",
            sideColor: "#5d5144",
            topColor: "#9b7950"
          }),
          rect("cryo-warm-pad-south", 850, 550, 80, 80, {
            buildable: true,
            singleTowerSlot: true,
            levels: 1,
            rangeBonus: 1,
            variant: "cryoWarmPad",
            label: "H-4",
            sideColor: "#5d5144",
            topColor: "#9b7950"
          }),
          rect("cryo-control-roof", 1030, 310, 160, 160, {
            buildable: true,
            towerSlotCapacity: 4,
            levels: 2,
            rangeBonus: 1.12,
            variant: "cryoControlRoof",
            label: "THERMAL CONTROL",
            sideColor: "#3d5260",
            topColor: "#66808c"
          })
        ],
        terrain: [
          terrainRect(
            "cryo-north-glacier",
            -240,
            -100,
            1780,
            90,
            "iceCliff",
            "NORTH GLACIER",
            { boundaryTerrain: true }
          ),
          terrainRect(
            "cryo-south-rim",
            -240,
            760,
            1780,
            80,
            "crevasse",
            "SOUTH RIM",
            { boundaryTerrain: true }
          ),
          terrainRect(
            "cryo-coolant-lake",
            500,
            300,
            320,
            220,
            "crevasse",
            "FROZEN COOLANT LAKE",
            { organic: true }
          ),
          terrainRect(
            "cryo-upper-shelf",
            170,
            40,
            280,
            90,
            "iceCliff",
            "UPPER SHELF"
          ),
          terrainRect(
            "cryo-lower-shelf",
            560,
            620,
            230,
            100,
            "iceCliff",
            "LOWER SHELF"
          ),
          terrainRect(
            "cryo-reactor-wall-north",
            1210,
            -10,
            330,
            190,
            "reactorWall",
            "REACTOR WALL N"
          ),
          terrainRect(
            "cryo-reactor-wall-south",
            1210,
            620,
            330,
            140,
            "reactorWall",
            "REACTOR WALL S"
          )
        ]
      },
      biomassRefinery: {
        name: "Living Refinery Delta",
        summary: "Two extraction fronts split around a central processing core and two procedural toxic lakes. Four living clusters can preserve cover and income or be burned to open faster routes.",
        arenaBounds: { left: -240, right: 1540, top: -80, bottom: 820 },
        base: { x: 1360, y: 400 },
        replaceLegacyObjects: true,
        disableDecorativeRoad: true,
        spawns: [
          spawnZone(
            "bio-north-intake",
            "left",
            120,
            300,
            -240,
            "NORTH BIO INTAKE"
          ),
          spawnZone(
            "bio-south-intake",
            "left",
            500,
            680,
            -240,
            "SOUTH BIO INTAKE"
          )
        ],
        objects: [
          rect("bio-north-control-roof", 790, 80, 160, 80, {
            buildable: true,
            towerSlotCapacity: 2,
            levels: 2,
            rangeBonus: 1.14,
            variant: "bioControlRoof",
            label: "NORTH CONTROL",
            sideColor: "#3d554d",
            topColor: "#698d77"
          }),
          rect("bio-south-control-roof", 790, 640, 160, 80, {
            buildable: true,
            towerSlotCapacity: 2,
            levels: 2,
            rangeBonus: 1.14,
            variant: "bioControlRoof",
            label: "SOUTH CONTROL",
            sideColor: "#4a4f49",
            topColor: "#77907b"
          }),
          specialSite("bio-distillation-high", 1080, 150, 80, 80, "high", "B-H")
        ],
        terrain: [
          terrainRect(
            "bio-north-pipe-boundary",
            -240,
            -80,
            1780,
            100,
            "industrialTrench",
            "NORTH EXTRACTION PIPE",
            { boundaryTerrain: true }
          ),
          terrainRect(
            "bio-south-sludge-boundary",
            -240,
            740,
            1780,
            80,
            "toxicPool",
            "SOUTH SLUDGE DROP",
            { boundaryTerrain: true }
          ),
          terrainRect(
            "bio-west-digestion-lake",
            120,
            330,
            280,
            150,
            "toxicPool",
            "DIGESTION LAKE W",
            { organic: true }
          ),
          terrainRect(
            "bio-east-digestion-lake",
            970,
            330,
            220,
            160,
            "toxicPool",
            "DIGESTION LAKE E",
            { organic: true }
          ),
          terrainRect(
            "bio-processing-core-blocker",
            490,
            260,
            300,
            190,
            "processingCore",
            "",
            {
              renderTerrain: false,
              shapePoints: [
                { x: 500, y: 330 },
                { x: 525, y: 285 },
                { x: 600, y: 265 },
                { x: 685, y: 265 },
                { x: 760, y: 285 },
                { x: 785, y: 330 },
                { x: 785, y: 405 },
                { x: 750, y: 445 },
                { x: 530, y: 445 },
                { x: 495, y: 405 }
              ]
            }
          )
        ]
      },
      shatteredDistrict: {
        name: "Ruined Megacity",
        summary: "Three western breach bands cross a wide shattered city of collapsed housing, broken civic towers, ruined avenues and a sunken transit exchange before reaching the reactor quarter.",
        arenaBounds: { left: -420, right: 1840, top: -220, bottom: 1060 },
        base: { x: 1620, y: 420 },
        replaceLegacyObjects: true,
        disableDecorativeRoad: true,
        spawns: [
          spawnZone(
            "district-civic-breach",
            "left",
            110,
            290,
            -420,
            "CIVIC BREACH"
          ),
          spawnZone(
            "district-transit-breach",
            "left",
            620,
            800,
            -420,
            "TRANSIT BREACH"
          ),
          spawnZone(
            "district-tower-collapse",
            "left",
            360,
            520,
            -420,
            "TOWER COLLAPSE"
          )
        ],
        objects: [
          rect("district-civic-roof", 180, 50, 160, 160, {
            buildable: true,
            towerSlotCapacity: 4,
            levels: 4,
            rangeBonus: 1.16,
            variant: "districtArcology",
            label: "CIVIC ROOF",
            sideColor: "#3d4853",
            topColor: "#67717a"
          }),
          rect("district-transit-roof", 250, 770, 160, 160, {
            buildable: true,
            towerSlotCapacity: 4,
            levels: 2,
            rangeBonus: 1.1,
            variant: "districtWorkshop",
            label: "TRANSIT ROOF",
            sideColor: "#4f4248",
            topColor: "#78646b"
          }),
          rect("district-archive-roof", 1030, 30, 160, 80, {
            buildable: true,
            towerSlotCapacity: 2,
            levels: 3,
            rangeBonus: 1.14,
            variant: "districtArchive",
            label: "ARCHIVE ROOF",
            sideColor: "#334b56",
            topColor: "#5c737a"
          }),
          rect("district-municipal-roof", 1190, 800, 160, 80, {
            buildable: true,
            towerSlotCapacity: 2,
            levels: 2,
            rangeBonus: 1.1,
            variant: "districtWorkshop",
            label: "MUNICIPAL ROOF",
            sideColor: "#4d474d",
            topColor: "#746b72"
          }),
          rect("district-west-apartments", 0, 300, 180, 140, {
            buildable: false,
            ruined: true,
            levels: 4,
            variant: "districtRuin"
          }),
          rect("district-collapsed-tower", 420, 20, 170, 180, {
            buildable: false,
            ruined: true,
            levels: 6,
            variant: "districtRuin"
          }),
          rect("district-burned-office", 450, 680, 210, 150, {
            buildable: false,
            ruined: true,
            levels: 4,
            variant: "districtRuin"
          }),
          rect("district-civic-shell", 720, -20, 220, 130, {
            buildable: false,
            ruined: true,
            levels: 5,
            variant: "districtRuin"
          }),
          rect("district-hospital-shell", 800, 760, 180, 170, {
            buildable: false,
            ruined: true,
            levels: 4,
            variant: "districtRuin"
          }),
          rect("district-east-tenements", 1260, 170, 190, 160, {
            buildable: false,
            ruined: true,
            levels: 5,
            variant: "districtRuin"
          }),
          rect("district-south-housing", 1030, 880, 140, 90, {
            buildable: false,
            ruined: true,
            levels: 3,
            variant: "districtRuin"
          }),
          rect("district-north-housing", 1210, -90, 180, 100, {
            buildable: false,
            ruined: true,
            levels: 3,
            variant: "districtRuin"
          }),
          rect("district-west-service-block", -160, 600, 160, 120, {
            buildable: false,
            ruined: true,
            levels: 3,
            variant: "districtRuin"
          }),
          specialSite(
            "district-overwatch-high",
            690,
            190,
            80,
            80,
            "high",
            "D-H"
          ),
          specialSite(
            "district-fractured-roof",
            1110,
            570,
            80,
            80,
            "damagedRoof",
            "D-R",
            { roofMaxHits: 4 }
          )
        ],
        terrain: [
          terrainRect(
            "district-north-collapse",
            -420,
            -220,
            2260,
            110,
            "urbanVoid",
            "NORTH COLLAPSE",
            { boundaryTerrain: true }
          ),
          terrainRect(
            "district-south-collapse",
            -420,
            960,
            2260,
            100,
            "urbanVoid",
            "SOUTHERN COLLAPSE",
            { boundaryTerrain: true }
          ),
          terrainRect(
            "district-sunken-exchange",
            650,
            350,
            300,
            160,
            "collapsedBlock",
            "SUNKEN EXCHANGE"
          ),
          terrainRect(
            "district-south-sinkhole",
            690,
            580,
            170,
            140,
            "crater",
            "SOUTH SINKHOLE"
          ),
          terrainRect(
            "district-east-rubble",
            1190,
            390,
            150,
            120,
            "collapsedBlock",
            "EAST RUBBLE"
          ),
          terrainRect(
            "district-west-crater",
            260,
            470,
            130,
            110,
            "crater",
            "WEST CRATER"
          ),
          terrainRect(
            "district-library-collapse",
            970,
            230,
            130,
            100,
            "collapsedBlock",
            "LIBRARY COLLAPSE"
          ),
          terrainRect(
            "district-reactor-wall-north",
            1460,
            20,
            380,
            210,
            "reactorWall",
            "REACTOR QUARTER N"
          ),
          terrainRect(
            "district-reactor-wall-south",
            1460,
            680,
            380,
            280,
            "reactorWall",
            "REACTOR QUARTER S"
          )
        ]
      },
      motherNest: {
        name: "Brood Basin",
        summary: "Three external fronts invade a living basin containing four peripheral nests and one central cocoon. Destroyed nests open real construction ground while the final direct Colossus corridor remains unobstructed.",
        arenaBounds: { left: -240, right: 1540, top: -120, bottom: 820 },
        base: { x: 1360, y: 400 },
        replaceLegacyObjects: true,
        disableDecorativeRoad: true,
        spawns: [
          spawnZone(
            "mother-west-upper-front",
            "left",
            100,
            280,
            -240,
            "UPPER BROOD FRONT"
          ),
          spawnZone(
            "mother-west-lower-front",
            "left",
            510,
            690,
            -240,
            "LOWER BROOD FRONT"
          ),
          spawnZone(
            "mother-crown-front",
            "left",
            330,
            450,
            -240,
            "CROWN ERUPTION"
          )
        ],
        objects: [
          rect("mother-north-watch-roof", 850, 80, 160, 80, {
            buildable: true,
            towerSlotCapacity: 2,
            levels: 3,
            rangeBonus: 1.14,
            variant: "motherWatchRoof",
            label: "NORTH WATCH",
            sideColor: "#4c344a",
            topColor: "#76546e"
          }),
          rect("mother-south-watch-roof", 820, 640, 160, 80, {
            buildable: true,
            towerSlotCapacity: 2,
            levels: 2,
            rangeBonus: 1.12,
            variant: "motherWatchRoof",
            label: "SOUTH WATCH",
            sideColor: "#423947",
            topColor: "#6e5a6a"
          }),
          specialSite(
            "mother-west-overwatch",
            400,
            390,
            80,
            80,
            "high",
            "M-H"
          ),
          specialSite(
            "mother-cleansing-site",
            1030,
            470,
            80,
            80,
            "biological",
            "M-B"
          )
        ],
        terrain: [
          terrainRect(
            "mother-north-carapace",
            -240,
            -120,
            1780,
            100,
            "bioRidge",
            "NORTH CARAPACE",
            { boundaryTerrain: true }
          ),
          terrainRect(
            "mother-south-carapace",
            -240,
            750,
            1780,
            70,
            "bioRidge",
            "SOUTH CARAPACE",
            { boundaryTerrain: true }
          ),
          terrainRect(
            "mother-west-crown-spine",
            330,
            40,
            170,
            100,
            "bioRidge",
            "WEST CROWN"
          ),
          terrainRect(
            "mother-upper-spine",
            730,
            190,
            180,
            90,
            "bioRidge",
            "UPPER SPINE"
          ),
          terrainRect(
            "mother-lower-spine",
            300,
            560,
            230,
            100,
            "bioRidge",
            "LOWER SPINE"
          ),
          terrainRect(
            "mother-brood-shelf",
            620,
            620,
            150,
            100,
            "bioRidge",
            "BROOD SHELF"
          ),
          terrainRect(
            "mother-reactor-rib",
            1250,
            70,
            140,
            180,
            "bioRidge",
            "REACTOR RIB"
          )
        ]
      },
      reactorRing: {
        name: "Fourfold Containment",
        summary: "Four independent breach locks surround a circular reactor defense basin. Pressure escalates from changing partial selections to simultaneous attacks through all four locks.",
        arenaBounds: { left: -260, right: 1540, top: -140, bottom: 860 },
        base: { x: 650, y: 390 },
        replaceLegacyObjects: true,
        disableDecorativeRoad: true,
        spawns: [
          spawnZone(
            "reactorRing-front-north",
            "left",
            100,
            280,
            -260,
            "NORTHWEST LOCK"
          ),
          spawnZone(
            "reactorRing-front-southeast",
            "right",
            520,
            720,
            1540,
            "EAST LOCK"
          ),
          spawnZone(
            "reactorRing-front-southwest",
            "left",
            520,
            720,
            -260,
            "WEST LOCK"
          ),
          spawnZone(
            "reactorRing-front-northeast",
            "right",
            100,
            280,
            1540,
            "NORTHEAST LOCK"
          )
        ],
        objects: [
          rect("ring-west-command-roof", 250, 300, 160, 80, {
            buildable: true,
            towerSlotCapacity: 2,
            levels: 3,
            rangeBonus: 1.14,
            variant: "ringCommandRoof",
            label: "WEST COMMAND",
            sideColor: "#344956",
            topColor: "#5c7480"
          }),
          rect("ring-east-command-roof", 890, 300, 160, 80, {
            buildable: true,
            towerSlotCapacity: 2,
            levels: 3,
            rangeBonus: 1.14,
            variant: "ringCommandRoof",
            label: "EAST COMMAND",
            sideColor: "#3d4354",
            topColor: "#676d80"
          }),
          rect("ring-south-command-roof", 570, 630, 160, 80, {
            buildable: true,
            towerSlotCapacity: 2,
            levels: 2,
            rangeBonus: 1.12,
            variant: "ringCommandRoof",
            label: "SOUTH COMMAND",
            sideColor: "#49444e",
            topColor: "#706974"
          }),
          specialSite(
            "ring-central-overwatch",
            610,
            160,
            80,
            80,
            "high",
            "R-H"
          ),
          specialSite(
            "ring-energy-node",
            610,
            520,
            80,
            80,
            "energy",
            "R-E"
          )
        ],
        terrain: [
          terrainRect(
            "ring-north-wall",
            -260,
            -140,
            1800,
            100,
            "reactorWall",
            "NORTH WALL",
            { boundaryTerrain: true }
          ),
          terrainRect(
            "ring-south-foundation",
            -260,
            780,
            1800,
            80,
            "reactorWall",
            "SOUTH FOUNDATION",
            { boundaryTerrain: true }
          ),
          terrainRect(
            "ring-northwest-bastion",
            330,
            20,
            170,
            110,
            "reactorWall",
            "NORTHWEST BASTION"
          ),
          terrainRect(
            "ring-northeast-bastion",
            800,
            20,
            170,
            110,
            "reactorWall",
            "NORTHEAST BASTION"
          ),
          terrainRect(
            "ring-west-bastion",
            80,
            400,
            190,
            110,
            "reactorWall",
            "WEST BASTION"
          ),
          terrainRect(
            "ring-east-bastion",
            1030,
            400,
            190,
            110,
            "reactorWall",
            "EAST BASTION"
          ),
          terrainRect(
            "ring-southwest-rib",
            330,
            600,
            170,
            100,
            "reactorWall",
            "SOUTHWEST RIB"
          ),
          terrainRect(
            "ring-southeast-rib",
            800,
            600,
            170,
            100,
            "reactorWall",
            "SOUTHEAST RIB"
          )
        ]
      }
    };
    return designs[mapId] || null;
  }

  function spawnZone(id, edge, from, to, boundary = null, label = "") {
    return { id, edge, from, to, boundary, label };
  }

  function legacyPathsForMap() {
    try {
      const routes = legacy.activePathDefinitions();
      if (Array.isArray(routes) && routes.length) {
        return routes
          .filter(route => Array.isArray(route) && route.length >= 2)
          .map(route => route.map(point => ({ x: Number(point.x) || 0, y: Number(point.y) || 0 })));
      }
    } catch {
      // A map without an initialized route falls back to one visible western front.
    }
    return [[
      { x: -120, y: WORLD.height * 0.5 },
      { x: WORLD.width * 0.28, y: WORLD.height * 0.5 },
      { ...legacy.activeBasePoint() }
    ]];
  }

  function routeEntrance(route, bounds) {
    const start = route[0] || { x: 0, y: WORLD.height * 0.5 };
    let edge = "left";
    if (start.x > bounds.right) edge = "right";
    else if (start.y < bounds.top) edge = "top";
    else if (start.y > bounds.bottom) edge = "bottom";
    else {
      const distances = [
        { edge: "left", value: Math.abs(start.x - bounds.left) },
        { edge: "right", value: Math.abs(bounds.right - start.x) },
        { edge: "top", value: Math.abs(start.y - bounds.top) },
        { edge: "bottom", value: Math.abs(bounds.bottom - start.y) }
      ];
      distances.sort((a, b) => a.value - b.value);
      edge = distances[0].edge;
    }

    const firstVisible = route.find(point =>
      point.x >= bounds.left
      && point.x <= bounds.right
      && point.y >= bounds.top
      && point.y <= bounds.bottom
    ) || start;
    const center = edge === "left" || edge === "right"
      ? clamp(firstVisible.y, bounds.top + 38, bounds.bottom - 38)
      : clamp(firstVisible.x, bounds.left + 38, bounds.right - 38);
    return { edge, center };
  }

  function spawnZonesFromRoutes(routes, mapId, bounds) {
    const width = mapId === "orbitalCore" ? 104 : mapId === "reactorRing" ? 210 : 176;
    const candidates = routes.map(route => routeEntrance(route, bounds));
    const zoneFromEntry = (entry, index, label = "") => {
      const verticalEdge = entry.edge === "left" || entry.edge === "right";
      const minimum = verticalEdge ? bounds.top + 8 : bounds.left + 18;
      const maximum = verticalEdge ? bounds.bottom - 8 : bounds.right - 18;
      const boundary = entry.edge === "left"
        ? bounds.left
        : entry.edge === "right"
          ? bounds.right
          : entry.edge === "top"
            ? bounds.top
            : bounds.bottom;
      return spawnZone(
        `${mapId}-front-${index + 1}`,
        entry.edge,
        clamp(entry.center - width * 0.5, minimum, maximum),
        clamp(entry.center + width * 0.5, minimum, maximum),
        boundary,
        label
      );
    };

    if (mapId === "orbitalCore") {
      return candidates.map((entry, index) => {
        const zone = zoneFromEntry(
          entry,
          index,
          index < 4 ? "FINAL BROOD" : `PERIMETER ${String(index - 3).padStart(2, "0")}`
        );
        zone.finalBrood = index < 4;
        zone.perimeterSector = index >= 4 ? index - 3 : 0;
        return zone;
      });
    }

    const unique = [];
    candidates.forEach(candidate => {
      const duplicate = unique.some(existing =>
        existing.edge === candidate.edge && Math.abs(existing.center - candidate.center) < 88
      );
      if (!duplicate) unique.push(candidate);
    });
    if (!unique.length) unique.push({ edge: "left", center: (bounds.top + bounds.bottom) * 0.5 });
    return unique.map((entry, index) => zoneFromEntry(entry, index));
  }

  function legacySceneBounds(padding = 0) {
    const camera = legacy.currentBattleCamera();
    const zoom = clamp(Number(camera?.zoom) || 0.88, 0.32, 1.2);
    const offsetX = Number(camera?.offsetX) || 0;
    const offsetY = Number(camera?.offsetY) || 0;
    const centerX = WORLD.width * 0.5;
    const centerY = WORLD.height * 0.5;
    const left = centerX + (0 - centerX - offsetX) / zoom;
    const right = centerX + (WORLD.width - centerX - offsetX) / zoom;
    const top = centerY + (0 - centerY - offsetY) / zoom;
    const bottom = centerY + (WORLD.height - centerY - offsetY) / zoom;
    return {
      left: Math.min(left, right) - padding,
      right: Math.max(left, right) + padding,
      top: Math.min(top, bottom) - padding,
      bottom: Math.max(top, bottom) + padding
    };
  }

  function legacyObjectsForMap(mapId) {
    let source = [];
    try {
      source = legacy.activeBuildingDefinitions() || [];
    } catch {
      source = [];
    }
    const objects = source.map((item, index) => {
      const ruined = Boolean(item.ruined || item.kind === "ruin");
      const rawX = Number(item.x) || 0;
      const rawY = Number(item.y) || 0;
      const rawWidth = Math.max(GRID, Number(item.width) || 80);
      const rawHeight = Math.max(GRID, Number(item.height) || 60);
      const x = Math.floor(rawX / GRID) * GRID;
      const y = Math.floor(rawY / GRID) * GRID;
      const right = Math.ceil((rawX + rawWidth) / GRID) * GRID;
      const bottom = Math.ceil((rawY + rawHeight) / GRID) * GRID;
      return {
        ...item,
        id: item.id || `${mapId}-structure-${index + 1}`,
        x,
        y,
        width: Math.max(GRID, right - x),
        height: Math.max(GRID, bottom - y),
        levels: item.levels || 2,
        rangeBonus: item.rangeBonus || 1,
        variant: item.variant || "siegeBuilding",
        buildable: item.buildable !== false && !ruined,
        ruined,
        kind: item.kind || (ruined ? "ruin" : "building"),
        blockedMovement: item.blockedMovement !== false,
        sideColor: item.sideColor || "#344955",
        topColor: item.topColor || "#526a77",
        label: item.label || "",
        renderedBySiege: false,
        singleTowerSlot: Boolean(item.singleTowerSlot),
        towerSlotCapacity: Number.isFinite(item.towerSlotCapacity)
          ? Math.max(1, Math.floor(item.towerSlotCapacity))
          : null
      };
    });

    if (mapId === "orbitalCore") {
      const groundZeroObstacles = globalThis.__bioCorePass95?.placementObstacles || [];
      groundZeroObstacles
        .filter(obstacle =>
          obstacle
          && obstacle.shape !== "circle"
          && Number.isFinite(obstacle.width)
          && Number.isFinite(obstacle.height)
        )
        .map(obstacle => rect(
          `ground-zero-${obstacle.id}`,
          obstacle.x,
          obstacle.y,
          obstacle.width,
          obstacle.height,
          {
            buildable: false,
            levels: obstacle.levels || 2,
            variant: obstacle.variant || "siegeBuilding",
            label: obstacle.label || (
              obstacle.id === "moving-convoy" ? "MOVING CONVOY" : ""
            ),
            renderedBySiege: false
          }
        ))
        .forEach(item => {
        if (!objects.some(existing => existing.id === item.id)) objects.push(item);
      });
    }
    return objects;
  }

  function mapTerrainFor(mapId, design = null) {
    const terrain = design?.terrain ? design.terrain.map(item => ({ ...item })) : [];
    if (mapId === "biomassRefinery") {
      terrain.push(...BIOMASS_CLUSTER_LAYOUT.map((cluster, index) => {
        const radius = cluster.radius + 10;
        return {
          ...terrainRect(
            `biomass-${cluster.id}`,
            cluster.x - radius,
            cluster.y - radius,
            radius * 2,
            radius * 2,
            "biomass",
            "",
            {
              renderTerrain: false,
              collisionCircle: {
                x: cluster.x,
                y: cluster.y,
                radius
              }
            }
          ),
          clusterIndex: index,
          dynamicBiomassBlocker: true
        };
      }));
    }
    if (mapId === "motherNest") {
      const nestTemplates = globalThis.__bioCorePass83?.nestTemplates || [
        { id: "nest-west", x: 214, y: 250, radius: 43 },
        { id: "nest-north", x: 610, y: 82, radius: 45 },
        { id: "nest-east", x: 1142, y: 250, radius: 46 },
        { id: "nest-south", x: 1080, y: 600, radius: 47 }
      ];
      terrain.push(...nestTemplates.map(template => {
        const radius = Math.max(58, (template.radius || 44) + 18);
        return {
          ...terrainRect(
            `mother-blocker-${template.id}`,
            template.x - radius,
            template.y - radius,
            radius * 2,
            radius * 2,
            "biomass",
            "",
            {
              renderTerrain: false,
              collisionCircle: {
                x: template.x,
                y: template.y,
                radius
              }
            }
          ),
          dynamicMotherNestId: template.id
        };
      }));
      terrain.push(
        terrainRect(
          "mother-central-cocoon-blocker",
          604,
          304,
          200,
          200,
          "biomass",
          "",
          {
            renderTerrain: false,
            collisionCircle: {
              x: 704,
              y: 404,
              radius: 100
            }
          }
        )
      );
    }
    return terrain;
  }

  function layoutTemplate(mapId) {
    const seed = hashString(mapId);
    const shapeSeed = (
      seed
      ^ Math.floor(Math.random() * 0xffffffff)
      ^ Math.floor(performance.now() * 1000)
    ) >>> 0;
    const variant = seed % 4;
    const theme = battleThemeDefinitions[currentMap()?.battleTheme] || battleThemeDefinitions.harbor;
    const routes = legacyPathsForMap();
    const design = mapSiegeDesign(mapId);
    const legacyBase = legacy.activeBasePoint();
    const selectedBase = design?.base || legacyBase;
    const base = {
      x: snap(Number(selectedBase?.x) || WORLD.width * 0.82),
      y: snap(Number(selectedBase?.y) || WORLD.height * 0.5)
    };
    const legacyObjects = design?.replaceLegacyObjects ? [] : legacyObjectsForMap(mapId);
    const designedObjects = (design?.objects || []).map(item => ({
      ...item,
      blockedTowerIds: [...(item.blockedTowerIds || [])]
    }));
    const objects = [...legacyObjects, ...designedObjects];
    objects.forEach(item => {
      item.baseAccess = pointInRect(base, item, BASE_CONTACT_RADIUS * 0.35);
    });
    const terrain = mapTerrainFor(mapId, design);
    terrain.forEach(item => {
      if (item.organic) {
        item.shapePoints = buildOrganicTerrainShape(item, shapeSeed);
      }
    });
    const visible = legacySceneBounds(24);
    const horizontalPoints = [
      visible.left,
      visible.right,
      base.x - 120,
      base.x + 120,
      ...objects.flatMap(item => [item.x - 24, item.x + item.width + 24]),
      ...terrain.flatMap(item => [item.x - 24, item.x + item.width + 24])
    ];
    const verticalPoints = [
      visible.top,
      visible.bottom,
      base.y - 120,
      base.y + 120,
      ...objects.flatMap(item => [item.y - 24, item.y + item.height + 24]),
      ...terrain.flatMap(item => [item.y - 24, item.y + item.height + 24])
    ];
    const navBounds = design?.arenaBounds
      ? {
          left: Math.floor(design.arenaBounds.left / GRID) * GRID,
          right: Math.ceil(design.arenaBounds.right / GRID) * GRID,
          top: Math.floor(design.arenaBounds.top / GRID) * GRID,
          bottom: Math.ceil(design.arenaBounds.bottom / GRID) * GRID
        }
      : {
          left: Math.floor(Math.min(...horizontalPoints) / GRID) * GRID,
          right: Math.ceil(Math.max(...horizontalPoints) / GRID) * GRID,
          top: Math.floor(Math.min(...verticalPoints) / GRID) * GRID,
          bottom: Math.ceil(Math.max(...verticalPoints) / GRID) * GRID
        };
    const gridCols = Math.max(1, Math.ceil((navBounds.right - navBounds.left) / GRID));
    const gridRows = Math.max(1, Math.ceil((navBounds.bottom - navBounds.top) / GRID));
    navBounds.right = navBounds.left + gridCols * GRID;
    navBounds.bottom = navBounds.top + gridRows * GRID;
    const buildBounds = {
      left: navBounds.left + 20,
      right: navBounds.right - 20,
      top: navBounds.top + 20,
      bottom: navBounds.bottom - 20
    };
    const spawns = design?.spawns?.length
      ? design.spawns.map(zone => ({ ...zone }))
      : spawnZonesFromRoutes(routes, mapId, navBounds);

    return {
      id: mapId,
      seed,
      shapeSeed,
      variant,
      theme,
      base,
      spawns,
      objects,
      terrain,
      designName: design?.name || "",
      designSummary: design?.summary || "",
      redesigned: REDESIGNED_MAP_IDS.has(mapId),
      navBounds,
      buildBounds,
      gridCols,
      gridRows,
      disableDecorativeRoad: Boolean(design?.disableDecorativeRoad),
      decorativeRoad: design?.disableDecorativeRoad ? [] : routes[0],
      decorativeRoads: design?.disableDecorativeRoad ? [] : routes
    };
  }

  function zoneCenter(zone) {
    const middle = (zone.from + zone.to) * 0.5;
    const inset = 28;
    if (zone.edge === "left") return { x: (zone.boundary ?? 0) + inset, y: middle };
    if (zone.edge === "right") return { x: (zone.boundary ?? WORLD.width) - inset, y: middle };
    if (zone.edge === "top") return { x: middle, y: (zone.boundary ?? NAV_TOP) + inset };
    return { x: middle, y: (zone.boundary ?? NAV_BOTTOM) - inset };
  }

  function ensureLayout() {
    if (!siegeEnabled()) return null;
    const mapId = currentMap()?.id || "harbor";
    if (siege.layout && siege.mapId === mapId) return siege.layout;
    siege.mapId = mapId;
    siege.layout = layoutTemplate(mapId);
    siege.platforms = [];
    siege.rubble = [];
    siege.externalObstacles = [];
    siege.externalObstacleRevision = 0;
    siege.platformSerial = 1;
    siege.freePlatforms = STARTING_FREE_PLATFORMS;
    siege.fields.clear();
    siege.pendingFields = null;
    siege.pendingFieldClasses = [];
    siege.pendingNavigationRevision = -1;
    siege.platformSpatial.clear();
    siege.rubbleSpatial.clear();
    siege.collisionSpatialRevision = -1;
    siege.terrainSpatial.clear();
    siege.objectSpatial.clear();
    siege.staticCollisionLayout = null;
    siege.dynamicObstacleSignature = "";
    siege.navigationDirty = true;
    siege.enemySpatial.layout = null;
    siege.enemySpatial.enemies = null;
    siege.motionAccumulator = 0;
    siege.renderAlpha = 1;
    siege.motionFrame = 0;
    siege.motionPhase = 0;
    siege.motionSlices = 1;
    siege.pressureAccumulator = 0;
    siege.buildDrag.active = false;
    siege.buildDrag.preview = [];
    return siege.layout;
  }

  function currentBuildBounds() {
    return ensureLayout()?.buildBounds || BUILD_BOUNDS;
  }

  function resetSiegeState() {
    siege.mapId = null;
    siege.layout = null;
    siege.platforms = [];
    siege.rubble = [];
    siege.externalObstacles = [];
    siege.externalObstacleRevision = 0;
    siege.platformSerial = 1;
    siege.enemySerial = 1;
    siege.freePlatforms = STARTING_FREE_PLATFORMS;
    siege.fields.clear();
    siege.pendingFields = null;
    siege.pendingFieldClasses = [];
    siege.pendingNavigationRevision = -1;
    siege.platformSpatial.clear();
    siege.rubbleSpatial.clear();
    siege.collisionSpatialRevision = -1;
    siege.terrainSpatial.clear();
    siege.objectSpatial.clear();
    siege.staticCollisionLayout = null;
    siege.navigationDirty = true;
    siege.navigationRevision = 0;
    siege.enemySpatial.layout = null;
    siege.enemySpatial.enemies = null;
    siege.enemySpatial.builtLength = 0;
    siege.enemySpatial.revision = 0;
    siege.motionAccumulator = 0;
    siege.renderAlpha = 1;
    siege.motionFrame = 0;
    siege.motionPhase = 0;
    siege.motionSlices = 1;
    siege.pressureAccumulator = 0;
    siege.simulationTime = 0;
    siege.legacyEnemyScratch.length = 0;
    siege.platformLookup.clear();
    siege.lastFieldBuildMs = 0;
    siege.flowRebuilds = 0;
    siege.platformBreaks = 0;
    siege.successfulLeaks = 0;
    siege.leakAttempts = 0;
    siege.entranceSpawns = 0;
    siege.localSplitSpawns = 0;
    siege.invalidSpawns = 0;
    siege.obstacleAvoidanceTurns = 0;
    siege.buildingCollisionStops = 0;
    siege.stuckRecoveries = 0;
    siege.platformBreachChoices = 0;
    siege.constructionEjections = 0;
    siege.runtimeEjections = 0;
    siege.stallRecoveries = 0;
    siege.directionReversals = 0;
    siege.bioHealPulses = 0;
    siege.bioHealingDone = 0;
    siege.cleanedBiologicalSites = 0;
    siege.collapsedDamagedRoofs = 0;
    siege.energyAbilityPenaltyTime = 0;
    siege.constructionGridRenders = 0;
    siege.factoryGridBlockRenders = 0;
    siege.factoryFootprintPreviewRenders = 0;
    siege.waveLayers = [];
    siege.activeWaveIndex = -1;
    siege.buildDrag.active = false;
    siege.buildDrag.pointerId = null;
    siege.buildDrag.preview = [];
    ensureLayout();
  }

  function rectsOverlap(a, b, padding = 0) {
    return a.x < b.x + b.width + padding
      && a.x + a.width + padding > b.x
      && a.y < b.y + b.height + padding
      && a.y + a.height + padding > b.y;
  }

  function pointInRect(point, target, padding = 0) {
    return point.x >= target.x - padding
      && point.x <= target.x + target.width + padding
      && point.y >= target.y - padding
      && point.y <= target.y + target.height + padding;
  }

  function circleIntersectsRect(point, radius, target) {
    const closestX = clamp(point.x, target.x, target.x + target.width);
    const closestY = clamp(point.y, target.y, target.y + target.height);
    return Math.hypot(point.x - closestX, point.y - closestY) < radius;
  }

  function pointInPolygon(point, points) {
    if (!Array.isArray(points) || points.length < 3) return false;
    let inside = false;
    for (
      let index = 0, previous = points.length - 1;
      index < points.length;
      previous = index, index += 1
    ) {
      const currentPoint = points[index];
      const previousPoint = points[previous];
      const crosses = (currentPoint.y > point.y) !== (previousPoint.y > point.y)
        && point.x < (
          (previousPoint.x - currentPoint.x)
          * (point.y - currentPoint.y)
          / ((previousPoint.y - currentPoint.y) || Number.EPSILON)
          + currentPoint.x
        );
      if (crosses) inside = !inside;
    }
    return inside;
  }

  function pointSegmentDistance(point, start, end) {
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const lengthSquared = dx * dx + dy * dy;
    if (lengthSquared <= Number.EPSILON) return distance(point, start);
    const ratio = clamp(
      ((point.x - start.x) * dx + (point.y - start.y) * dy) / lengthSquared,
      0,
      1
    );
    return Math.hypot(
      point.x - (start.x + dx * ratio),
      point.y - (start.y + dy * ratio)
    );
  }

  function distanceToPolygon(point, points) {
    let closest = Infinity;
    for (let index = 0; index < points.length; index += 1) {
      closest = Math.min(
        closest,
        pointSegmentDistance(
          point,
          points[index],
          points[(index + 1) % points.length]
        )
      );
    }
    return closest;
  }

  function polygonAxes(points) {
    return points.map((point, index) => {
      const next = points[(index + 1) % points.length];
      const edgeX = next.x - point.x;
      const edgeY = next.y - point.y;
      const length = Math.hypot(edgeX, edgeY) || 1;
      return { x: -edgeY / length, y: edgeX / length };
    });
  }

  function projection(points, axis) {
    let minimum = Infinity;
    let maximum = -Infinity;
    points.forEach(point => {
      const value = point.x * axis.x + point.y * axis.y;
      minimum = Math.min(minimum, value);
      maximum = Math.max(maximum, value);
    });
    return { minimum, maximum };
  }

  function convexPolygonsOverlap(left, right) {
    const axes = [...polygonAxes(left), ...polygonAxes(right)];
    return axes.every(axis => {
      const leftProjection = projection(left, axis);
      const rightProjection = projection(right, axis);
      return leftProjection.maximum > rightProjection.minimum + 0.05
        && rightProjection.maximum > leftProjection.minimum + 0.05;
    });
  }

  function polygonArea(points) {
    if (!Array.isArray(points) || points.length < 3) return 0;
    let area = 0;
    for (let index = 0; index < points.length; index += 1) {
      const currentPoint = points[index];
      const nextPoint = points[(index + 1) % points.length];
      area += currentPoint.x * nextPoint.y - nextPoint.x * currentPoint.y;
    }
    return Math.abs(area) * 0.5;
  }

  function rectPoints(target) {
    return [
      { x: target.x, y: target.y },
      { x: target.x + target.width, y: target.y },
      { x: target.x + target.width, y: target.y + target.height },
      { x: target.x, y: target.y + target.height }
    ];
  }

  function terrainContainsPoint(item, point, padding = 0) {
    if (item.collisionCircle) {
      return distance(point, item.collisionCircle)
        < item.collisionCircle.radius + Math.max(0, padding);
    }
    if (Array.isArray(item.shapePoints) && item.shapePoints.length >= 3) {
      return pointInPolygon(point, item.shapePoints)
        || (
          padding > 0
          && distanceToPolygon(point, item.shapePoints) < padding
        );
    }
    return pointInRect(point, structurePlacementRect(item), padding);
  }

  function terrainIntersectsRect(item, target) {
    if (item.collisionCircle) {
      return circleIntersectsRect(
        item.collisionCircle,
        item.collisionCircle.radius,
        target
      );
    }
    if (Array.isArray(item.shapePoints) && item.shapePoints.length >= 3) {
      return convexPolygonsOverlap(item.shapePoints, rectPoints(target));
    }
    return rectsOverlap(target, structurePlacementRect(item));
  }

  function terrainIntersectsCircle(item, point, radius) {
    if (item.collisionCircle) {
      return distance(item.collisionCircle, point)
        < item.collisionCircle.radius + radius;
    }
    if (Array.isArray(item.shapePoints) && item.shapePoints.length >= 3) {
      return pointInPolygon(point, item.shapePoints)
        || distanceToPolygon(point, item.shapePoints) < radius;
    }
    return circleIntersectsRect(point, radius, structurePlacementRect(item));
  }

  function platformAllocation(platform) {
    const width = platform.width || activePlatformWidth();
    const height = platform.height || activePlatformHeight();
    return {
      x: platform.x - width * 0.5,
      y: platform.y - height * 0.5,
      width,
      height
    };
  }

  function platformHull(platform, padding = 0) {
    const width = platform.hullWidth || activePlatformHullWidth();
    const height = platform.hullHeight || PLATFORM_HULL;
    return {
      x: platform.x - width * 0.5 - padding,
      y: platform.y - height * 0.5 - padding,
      width: width + padding * 2,
      height: height + padding * 2
    };
  }

  function rubbleHull(rubble) {
    return {
      x: rubble.x - PLATFORM_HULL * 0.5,
      y: rubble.y - PLATFORM_HULL * 0.5,
      width: PLATFORM_HULL,
      height: PLATFORM_HULL
    };
  }

  function insertCollisionSpatial(map, item, rect) {
    const minCol = Math.floor(rect.x / COLLISION_SPATIAL_CELL);
    const maxCol = Math.floor((rect.x + rect.width) / COLLISION_SPATIAL_CELL);
    const minRow = Math.floor(rect.y / COLLISION_SPATIAL_CELL);
    const maxRow = Math.floor((rect.y + rect.height) / COLLISION_SPATIAL_CELL);
    for (let row = minRow; row <= maxRow; row += 1) {
      for (let col = minCol; col <= maxCol; col += 1) {
        const key = `${col}:${row}`;
        if (!map.has(key)) map.set(key, []);
        map.get(key).push(item);
      }
    }
  }

  function ensureCollisionSpatial() {
    if (siege.collisionSpatialRevision === siege.navigationRevision) return;
    siege.platformSpatial.clear();
    siege.rubbleSpatial.clear();
    siege.platforms.forEach(platform => {
      insertCollisionSpatial(siege.platformSpatial, platform, platformHull(platform, 26));
    });
    siege.externalObstacles.forEach(obstacle => {
      insertCollisionSpatial(siege.platformSpatial, obstacle, platformHull(obstacle, 26));
    });
    siege.rubble.forEach(rubble => {
      insertCollisionSpatial(siege.rubbleSpatial, rubble, rubbleHull(rubble));
    });
    siege.collisionSpatialRevision = siege.navigationRevision;
  }

  function terrainCollisionBounds(item) {
    let left = Number(item.x) || 0;
    let top = Number(item.y) || 0;
    let right = left + (Number(item.width) || 0);
    let bottom = top + (Number(item.height) || 0);
    if (Array.isArray(item.shapePoints) && item.shapePoints.length) {
      left = Math.min(...item.shapePoints.map(point => point.x));
      right = Math.max(...item.shapePoints.map(point => point.x));
      top = Math.min(...item.shapePoints.map(point => point.y));
      bottom = Math.max(...item.shapePoints.map(point => point.y));
    }
    if (item.collisionCircle) {
      left = Math.min(left, item.collisionCircle.x - item.collisionCircle.radius);
      right = Math.max(right, item.collisionCircle.x + item.collisionCircle.radius);
      top = Math.min(top, item.collisionCircle.y - item.collisionCircle.radius);
      bottom = Math.max(bottom, item.collisionCircle.y + item.collisionCircle.radius);
    }
    return {
      x: left,
      y: top,
      width: Math.max(1, right - left),
      height: Math.max(1, bottom - top)
    };
  }

  function ensureStaticCollisionSpatial() {
    const layout = ensureLayout();
    if (siege.staticCollisionLayout === layout) return;
    siege.terrainSpatial.clear();
    siege.objectSpatial.clear();
    layout.terrain.forEach(item => {
      insertCollisionSpatial(siege.terrainSpatial, item, terrainCollisionBounds(item));
    });
    layout.objects.forEach(item => {
      insertCollisionSpatial(siege.objectSpatial, item, structurePlacementRect(item));
    });
    siege.staticCollisionLayout = layout;
  }

  function forEachCollisionCandidate(map, point, radius, callback, ensureIndex = ensureCollisionSpatial) {
    ensureIndex();
    collisionQuerySerial += 1;
    const serial = collisionQuerySerial;
    const minCol = Math.floor((point.x - radius) / COLLISION_SPATIAL_CELL);
    const maxCol = Math.floor((point.x + radius) / COLLISION_SPATIAL_CELL);
    const minRow = Math.floor((point.y - radius) / COLLISION_SPATIAL_CELL);
    const maxRow = Math.floor((point.y + radius) / COLLISION_SPATIAL_CELL);
    for (let row = minRow; row <= maxRow; row += 1) {
      for (let col = minCol; col <= maxCol; col += 1) {
        const group = map.get(`${col}:${row}`);
        if (!group) continue;
        for (const item of group) {
          if (item.__collisionQuerySerial143 === serial) continue;
          item.__collisionQuerySerial143 = serial;
          if (callback(item) === false) return false;
        }
      }
    }
    return true;
  }

  function findCollisionCandidate(map, point, radius, predicate, ensureIndex = ensureCollisionSpatial) {
    let match = null;
    forEachCollisionCandidate(map, point, radius, item => {
      if (!predicate(item)) return;
      match = item;
      return false;
    }, ensureIndex);
    return match;
  }

  function hasCollisionCandidate(map, point, radius, predicate, ensureIndex = ensureCollisionSpatial) {
    return Boolean(findCollisionCandidate(map, point, radius, predicate, ensureIndex));
  }

  function nearbyPlatforms(point, radius = 0) {
    const result = [];
    forEachCollisionCandidate(siege.platformSpatial, point, radius, platform => {
      result.push(platform);
    });
    return result;
  }

  function nearbyRubble(point, radius = 0) {
    const result = [];
    forEachCollisionCandidate(siege.rubbleSpatial, point, radius, rubble => {
      result.push(rubble);
    });
    return result;
  }

  function nearbyTerrain(point, radius = 0) {
    const result = [];
    forEachCollisionCandidate(siege.terrainSpatial, point, radius, item => {
      result.push(item);
    }, ensureStaticCollisionSpatial);
    return result;
  }

  function nearbyObjects(point, radius = 0) {
    const result = [];
    forEachCollisionCandidate(siege.objectSpatial, point, radius, item => {
      result.push(item);
    }, ensureStaticCollisionSpatial);
    return result;
  }

  function platformAtPoint(point, includeAllocation = true) {
    return siege.platforms.find(platform =>
      pointInRect(point, includeAllocation ? platformAllocation(platform) : platformHull(platform))
    ) || null;
  }

  function rubbleAtPoint(point) {
    return siege.rubble.find(rubble => pointInRect(point, rubbleHull(rubble))) || null;
  }

  function platformById(id) {
    return siege.platforms.find(platform => platform.id === id) || null;
  }

  function platformStage(platform) {
    const ratio = platform.hp / Math.max(1, platform.maxHp);
    if (ratio <= 0) return "collapsed";
    if (ratio < 0.3) return "critical";
    if (ratio < 0.7) return "damaged";
    return "intact";
  }

  function stageLabel(platform) {
    const stage = platformStage(platform);
    if (stage === "critical") return "CRITICAL";
    if (stage === "damaged") return "DAMAGED";
    return "STABLE";
  }

  function platformOriginFromPoint(point) {
    const bounds = currentBuildBounds();
    const width = activePlatformWidth();
    const height = activePlatformHeight();
    const col = clamp(
      Math.round((point.x - width * 0.5) / GRID),
      Math.ceil(bounds.left / GRID),
      Math.floor((bounds.right - width) / GRID)
    );
    const row = clamp(
      Math.round((point.y - height * 0.5) / GRID),
      Math.ceil(bounds.top / GRID),
      Math.floor((bounds.bottom - height) / GRID)
    );
    return {
      col,
      row,
      x: col * GRID,
      y: row * GRID,
      centerX: col * GRID + width * 0.5,
      centerY: row * GRID + height * 0.5
    };
  }

  function candidateRect(origin) {
    return {
      x: origin.x,
      y: origin.y,
      width: activePlatformWidth(),
      height: activePlatformHeight()
    };
  }

  function legacyStructureDepth(structure) {
    if (!structure || structure.renderedBySiege !== false) return 0;
    if (structure.variant === "ringSight") return 0;
    const levels = Math.max(1, Number(structure.levels) || 1);
    if (String(structure.variant || "").startsWith("district")) {
      const depth = structure.variant === "districtHighRise"
        ? 14 + levels * 2.6
        : structure.variant === "districtRuin"
          ? 8
          : 7 + levels * 2;
      return Math.ceil(depth / GRID) * GRID;
    }
    return Math.ceil((7 + levels * 5) / GRID) * GRID;
  }

  function structurePlacementRect(structure) {
    const depth = legacyStructureDepth(structure);
    const diagonalFacade = String(structure?.variant || "").startsWith("district");
    return {
      x: structure.x,
      y: structure.y,
      width: structure.width + (diagonalFacade ? depth : 0),
      height: structure.height + depth
    };
  }

  function platformCanDockToStructure(target, structure) {
    return !rectsOverlap(target, structurePlacementRect(structure));
  }

  function towerCollisionRect(tower) {
    const definition = towerDefinitions[tower.id];
    const size = definition?.kind === "infrastructure"
      ? FACTORY_FOOTPRINT
      : TOWER_FOOTPRINT;
    return {
      x: tower.x - size * 0.5,
      y: tower.y - size * 0.5,
      width: size,
      height: size
    };
  }

  function terrainCurrentlyBlocked(terrain) {
    if (terrain.dynamicBiomassBlocker) {
      const cluster = state.biomassRefineryState?.clusters?.[terrain.clusterIndex];
      return !cluster?.destroyed;
    }
    if (terrain.dynamicMotherNestId) {
      const nest = state.motherNest83?.nests?.find(
        item => item.id === terrain.dynamicMotherNestId
      );
      return !nest?.destroyed;
    }
    return terrain.blockedMovement !== false;
  }

  function terrainBlocksPlatformPlacement(target, terrain) {
    return terrainCurrentlyBlocked(terrain)
      && terrainIntersectsRect(terrain, target);
  }

  function spawnExclusionRects(layout) {
    return layout.spawns.map(zone => {
      if (zone.edge === "left") {
        return { x: zone.boundary, y: zone.from - 26, width: 116, height: zone.to - zone.from + 52 };
      }
      if (zone.edge === "right") {
        return { x: zone.boundary - 116, y: zone.from - 26, width: 116, height: zone.to - zone.from + 52 };
      }
      if (zone.edge === "top") {
        return { x: zone.from - 26, y: zone.boundary, width: zone.to - zone.from + 52, height: 132 };
      }
      return { x: zone.from - 26, y: zone.boundary - 112, width: zone.to - zone.from + 52, height: 112 };
    });
  }

  function placementStatus(origin) {
    const layout = ensureLayout();
    const bounds = currentBuildBounds();
    const target = candidateRect(origin);
    const baseRect = {
      x: layout.base.x - 86,
      y: layout.base.y - 86,
      width: 172,
      height: 172
    };

    if (
      target.x < bounds.left
      || target.y < bounds.top
      || target.x + target.width > bounds.right
      || target.y + target.height > bounds.bottom
    ) {
      return { valid: false, reason: "OUTSIDE BUILD AREA" };
    }
    if (rectsOverlap(target, baseRect, 8)) {
      return { valid: false, reason: "REACTOR CLEARANCE" };
    }
    if (!mapMechanicAllowsPlacement({ x: origin.centerX, y: origin.centerY })) {
      return { valid: false, reason: "MAP HAZARD" };
    }
    if (spawnExclusionRects(layout).some(zone => rectsOverlap(target, zone))) {
      return { valid: false, reason: "HORDE ENTRY" };
    }
    if (layout.terrain.some(item => terrainBlocksPlatformPlacement(target, item))) {
      return { valid: false, reason: "FORBIDDEN TERRAIN" };
    }
    if (layout.objects.some(item => !platformCanDockToStructure(target, item))) {
      return { valid: false, reason: "EXISTING STRUCTURE" };
    }
    if (siege.platforms.some(platform => rectsOverlap(target, platformAllocation(platform), -0.1))) {
      return { valid: false, reason: "CELL OCCUPIED" };
    }
    if (siege.rubble.some(rubble => rectsOverlap(target, rubbleHull(rubble), 2))) {
      return { valid: false, reason: "RUBBLE OCCUPIED" };
    }
    if (state.towers.some(tower => rectsOverlap(target, towerCollisionRect(tower), -0.1))) {
      return { valid: false, reason: "OBJECT INTERSECTION" };
    }
    return { valid: true, reason: "READY" };
  }

  function linePreview(start, end) {
    if (!start) return [];
    const platformCellsX = activePlatformWidth() / GRID;
    const platformCellsY = activePlatformHeight() / GRID;
    const deltaCol = end.col - start.col;
    const deltaRow = end.row - start.row;
    const horizontal = Math.abs(deltaCol) >= Math.abs(deltaRow);
    const rawSteps = horizontal ? deltaCol / platformCellsX : deltaRow / platformCellsY;
    const direction = rawSteps < 0 ? -1 : 1;
    const count = clamp(Math.floor(Math.abs(rawSteps)) + 1, 1, 18);
    const preview = [];

    for (let index = 0; index < count; index += 1) {
      const col = start.col + (horizontal ? index * platformCellsX * direction : 0);
      const row = start.row + (horizontal ? 0 : index * platformCellsY * direction);
      const origin = {
        col,
        row,
        x: col * GRID,
        y: row * GRID,
        centerX: col * GRID + activePlatformWidth() * 0.5,
        centerY: row * GRID + activePlatformHeight() * 0.5
      };
      preview.push({ ...origin, ...placementStatus(origin) });
    }

    const paidCount = Math.max(0, preview.length - siege.freePlatforms);
    const totalCost = paidCount * activePlatformBuildCost();
    const affordable = state.coins >= totalCost;
    preview.forEach(item => {
      item.affordable = affordable;
      if (item.valid && !affordable) item.reason = "NOT ENOUGH MATERIALS";
    });
    preview.totalCost = totalCost;
    preview.affordable = affordable;
    preview.allValid = affordable && preview.every(item => item.valid);
    return preview;
  }

  function markNavigationDirty() {
    siege.navigationDirty = true;
    siege.navigationRevision += 1;
  }

  function setExternalObstacles(obstacles = []) {
    siege.externalObstacles = (Array.isArray(obstacles) ? obstacles : []).map((obstacle, index) => ({
      id: obstacle.id || `external-obstacle-${index}`,
      x: Number(obstacle.x) || 0,
      y: Number(obstacle.y) || 0,
      width: Math.max(4, Number(obstacle.width) || 16),
      height: Math.max(4, Number(obstacle.height) || 16),
      hullWidth: Math.max(4, Number(obstacle.hullWidth ?? obstacle.width) || 16),
      hullHeight: Math.max(4, Number(obstacle.hullHeight ?? obstacle.height) || 16),
      hp: 1,
      maxHp: 1,
      externalAbilityObstacle: true,
      plasmaWall: Boolean(obstacle.plasmaWall)
    }));
    siege.externalObstacleRevision += 1;
    markNavigationDirty();
    siege.collisionSpatialRevision = -1;
    return siege.externalObstacles.length;
  }

  function insideNavigationBounds(point, radius = 0) {
    const bounds = ensureLayout().navBounds;
    return point.x >= bounds.left + radius
      && point.x <= bounds.right - radius
      && point.y >= bounds.top + radius
      && point.y <= bounds.bottom - radius;
  }

  function ejectionCandidateIsSafe(enemy, point, radius) {
    if (!insideNavigationBounds(point, radius)) return false;
    if (!clearGroundCandidate(point, radius)) return false;
    return Number.isFinite(navigationValueAt(enemy, point));
  }

  function nearestSafeEjectionPoint(enemy, sourcePlatforms = siege.platforms) {
    if (!enemy?.pos) return null;
    const radius = Math.max(5, (enemy.radius || 10) * 0.72);
    const candidates = [];
    const localPlatforms = sourcePlatforms === siege.platforms
      ? nearbyPlatforms(enemy.pos, radius + PLATFORM_SIZE)
      : sourcePlatforms;
    const colliding = localPlatforms.filter(platform =>
      circleIntersectsRect(enemy.pos, radius, platformHull(platform))
    );

    colliding.forEach(platform => {
      const hull = platformHull(platform);
      const gap = radius + PLATFORM_EJECTION_GAP;
      const minY = hull.y - radius;
      const maxY = hull.y + hull.height + radius;
      const minX = hull.x - radius;
      const maxX = hull.x + hull.width + radius;
      candidates.push(
        {
          x: hull.x - gap,
          y: clamp(enemy.pos.y, minY, maxY)
        },
        {
          x: hull.x + hull.width + gap,
          y: clamp(enemy.pos.y, minY, maxY)
        },
        {
          x: clamp(enemy.pos.x, minX, maxX),
          y: hull.y - gap
        },
        {
          x: clamp(enemy.pos.x, minX, maxX),
          y: hull.y + hull.height + gap
        }
      );
    });

    const originCell = pointToCell(enemy.pos);
    for (let ring = 1; ring <= 14; ring += 1) {
      for (let offsetY = -ring; offsetY <= ring; offsetY += 1) {
        for (let offsetX = -ring; offsetX <= ring; offsetX += 1) {
          if (Math.max(Math.abs(offsetX), Math.abs(offsetY)) !== ring) continue;
          const col = originCell.col + offsetX;
          const row = originCell.row + offsetY;
          const layout = ensureLayout();
          if (col < 0 || row < 0 || col >= layout.gridCols || row >= layout.gridRows) continue;
          candidates.push(cellCenter(col, row));
        }
      }
      if (candidates.some(point => ejectionCandidateIsSafe(enemy, point, radius))) break;
    }

    let best = null;
    let bestScore = Infinity;
    candidates.forEach(point => {
      if (!ejectionCandidateIsSafe(enemy, point, radius)) return;
      const navigation = navigationValueAt(enemy, point);
      const score = distance(enemy.pos, point) + navigation * 0.035;
      if (score >= bestScore) return;
      bestScore = score;
      best = point;
    });
    return best;
  }

  function ejectEnemyFromPlatforms(enemy, reason = "runtime", sourcePlatforms = siege.platforms) {
    if (!enemy?.pos || enemy.hp <= 0 || enemy.flying) return false;
    if (reason === "runtime" && (enemy.siegeSeepTimer || 0) > 0) return false;
    const radius = Math.max(5, (enemy.radius || 10) * 0.72);
    const candidates = sourcePlatforms === siege.platforms
      ? nearbyPlatforms(enemy.pos, radius + 12)
      : sourcePlatforms;
    const trapped = candidates.some(platform => {
      const hull = platformHull(platform);
      if (reason === "construction") {
        return circleIntersectsRect(enemy.pos, radius, hull);
      }
      return pointInRect(enemy.pos, hull, -Math.min(8, radius * 0.42));
    });
    if (!trapped) return false;
    const safe = nearestSafeEjectionPoint(enemy, sourcePlatforms);
    if (!safe) return false;
    enemy.pos = { ...safe };
    enemy.siegeCommittedPos = { ...safe };
    enemy.siegeNavTimer = 0;
    enemy.siegeBreachPlatformId = null;
    enemy.siegeLastBreachPlatformId = null;
    enemy.siegeBuildingStuckTime = 0;
    enemy.siegeStallTime = 0;
    enemy.siegeMotionSamplePos = { ...safe };
    enemy.siegeMotionSampleTimer = 0;
    enemy.siegeEjectionFlash = 0.35;
    if (reason === "construction") siege.constructionEjections += 1;
    else siege.runtimeEjections += 1;
    return true;
  }

  function ejectEnemiesAfterConstruction(newPlatforms) {
    if (!newPlatforms.length || !state.enemies.length) return;
    markNavigationDirty();
    state.enemies.forEach(enemy => {
      if (!enemy.__siege112 && !usesLegacyScriptedMotion(enemy)) {
        initializeSiegeEnemy(enemy, enemy.routeIndex || 0, {
          layer: "construction-recovery",
          localSplit: enemy.pos ? { ...enemy.pos } : null,
          parentProgress: enemy.progress || 0
        });
      }
      ejectEnemyFromPlatforms(enemy, "construction", newPlatforms);
    });
  }

  function startPlatformDrag(point) {
    if (!siegeEnabled() || state.runEnded || state.baseOverlayOpen || isDraftOpen()) return;
    const origin = platformOriginFromPoint(point);
    siege.buildDrag.active = true;
    siege.buildDrag.start = origin;
    siege.buildDrag.end = origin;
    siege.buildDrag.preview = linePreview(origin, origin);
    state.placementGhost.visible = true;
  }

  function updatePlatformDrag(point) {
    if (!siege.buildDrag.active) return;
    const end = platformOriginFromPoint(point);
    siege.buildDrag.end = end;
    siege.buildDrag.preview = linePreview(siege.buildDrag.start, end);
  }

  function commitPlatformDrag() {
    if (!siege.buildDrag.active) return false;
    const preview = siege.buildDrag.preview;
    siege.buildDrag.active = false;
    siege.buildDrag.pointerId = null;
    if (!preview?.length || !preview.allValid) {
      siege.buildDrag.preview = [];
      return false;
    }

    let freeRemaining = siege.freePlatforms;
    const newPlatforms = [];
    preview.forEach(item => {
      const free = freeRemaining > 0;
      if (free) freeRemaining -= 1;
      const maxHp = activePlatformMaxHp();
      const platform = {
        id: `platform-${siege.platformSerial++}`,
        col: item.col,
        row: item.row,
        x: item.centerX,
        y: item.centerY,
        width: activePlatformWidth(),
        height: activePlatformHeight(),
        hullWidth: activePlatformHullWidth(),
        hullHeight: PLATFORM_HULL,
        hp: maxHp,
        maxHp,
        shield: hasUpgrade("platformShield") ? 220 : 0,
        maxShield: hasUpgrade("platformShield") ? 220 : 0,
        pressure: 0,
        pressureDps: 0,
        pressureTime: 0,
        stage: "intact",
        previousStage: "intact",
        paidCost: free ? 0 : activePlatformBuildCost(),
        towerId: null,
        towerIds: [],
        damageFlash: 0,
        collapseTimer: 0
      };
      siege.platforms.push(platform);
      newPlatforms.push(platform);
    });
    siege.freePlatforms = freeRemaining;
    state.coins -= preview.totalCost;
    siege.buildDrag.preview = [];
    updateHarborGateTutorial();
    ejectEnemiesAfterConstruction(newPlatforms);
    if (!state.enemies.length) markNavigationDirty();
    buildTowerBar();
    syncUI();
    return true;
  }

  function cancelPlatformDrag() {
    siege.buildDrag.active = false;
    siege.buildDrag.pointerId = null;
    siege.buildDrag.preview = [];
  }

  function removePlatform(platform, manual = true) {
    if (!platform) return;
    const hostedTower = state.towers.find(tower => tower.siegePlatformId === platform.id);
    if (manual && hostedTower) {
      state.selectedPlacedTower = hostedTower;
      buildTowerInspector();
      return;
    }
    const index = siege.platforms.indexOf(platform);
    if (index < 0) return;
    if (manual && platform.paidCost > 0) {
      state.coins += Math.round(platform.paidCost * 0.65);
    }
    siege.platforms.splice(index, 1);
    markNavigationDirty();
    buildTowerBar();
    syncUI();
  }

  function destroyPlatform(platform) {
    const index = siege.platforms.indexOf(platform);
    if (index < 0) return;
    const hostedTowers = state.towers.filter(tower => tower.siegePlatformId === platform.id);
    hostedTowers.forEach(tower => {
      const towerIndex = state.towers.indexOf(tower);
      if (towerIndex >= 0) state.towers.splice(towerIndex, 1);
      if (state.selectedPlacedTower === tower) {
        state.selectedPlacedTower = null;
        ui.towerInspector.classList.add("hidden");
      }
    });
    siege.rubble.push({
      id: `rubble-${platform.id}`,
      x: platform.x,
      y: platform.y,
      sourceId: platform.id,
      createdAt: performance.now(),
      seed: hashString(platform.id)
    });
    siege.platforms.splice(index, 1);
    siege.platformBreaks += 1;
    state.baseHitPulse = Math.max(state.baseHitPulse || 0, 0.34);
    markNavigationDirty();
    buildTowerBar();
  }

  function roofGridShape(building, capacity, maxCols, maxRows) {
    const targetAspect = building.width / Math.max(1, building.height);
    let best = { cols: 1, rows: 1, score: Number.POSITIVE_INFINITY };
    for (let cols = 1; cols <= maxCols; cols += 1) {
      for (let rows = 1; rows <= maxRows; rows += 1) {
        const cells = cols * rows;
        if (cells < capacity) continue;
        const unused = cells - capacity;
        const aspectPenalty = Math.abs(cols / rows - targetAspect);
        const score = unused * 10 + aspectPenalty;
        if (score < best.score) best = { cols, rows, score };
      }
    }
    return best;
  }

  function roofSlotsFor(building) {
    if (!building?.buildable || building.roofCollapsed) return [];
    const forcedSingle = building.singleTowerSlot
      || Boolean(building.siteType)
      || building.variant === "cryoWarmPad";
    const maxCols = forcedSingle
      ? 1
      : Math.max(
          1,
          Math.floor(
            Math.max(0, building.width - ROOF_SLOT_EDGE_INSET * 2)
              / ROOF_SLOT_SPACING
          ) + 1
        );
    const maxRows = forcedSingle
      ? 1
      : Math.max(
          1,
          Math.floor(
            Math.max(0, building.height - ROOF_SLOT_EDGE_INSET * 2)
              / ROOF_SLOT_SPACING
          ) + 1
        );
    const computedCapacity = forcedSingle
      ? 1
      : Math.min(MAX_ROOF_SLOTS, maxCols * maxRows);
    const capacity = clamp(
      building.towerSlotCapacity || computedCapacity,
      1,
      MAX_ROOF_SLOTS
    );
    const shape = roofGridShape(building, capacity, maxCols, maxRows);
    const horizontalSpacing = shape.cols <= 1
      ? 0
      : Math.min(
          ROOF_SLOT_SPACING,
          (building.width - ROOF_SLOT_EDGE_INSET * 2) / (shape.cols - 1)
        );
    const verticalSpacing = shape.rows <= 1
      ? 0
      : Math.min(
          ROOF_SLOT_SPACING,
          (building.height - ROOF_SLOT_EDGE_INSET * 2) / (shape.rows - 1)
        );
    const centerX = building.x + building.width * 0.5;
    const centerY = building.y + building.height * 0.5;
    const startX = centerX - horizontalSpacing * (shape.cols - 1) * 0.5;
    const startY = centerY - verticalSpacing * (shape.rows - 1) * 0.5;
    const slots = [];

    for (let row = 0; row < shape.rows; row += 1) {
      for (let col = 0; col < shape.cols; col += 1) {
        slots.push({
          id: `${building.id}:slot-${slots.length + 1}`,
          index: slots.length,
          x: snap(startX + col * horizontalSpacing),
          y: snap(startY + row * verticalSpacing),
          size: ROOF_SLOT_SIZE,
          hullSize: ROOF_SLOT_HULL,
          visualScale: 1
        });
      }
    }
    return slots.slice(0, capacity);
  }

  function roofSlotOccupancy(building) {
    const slots = roofSlotsFor(building);
    const occupancy = new Map();
    const slotById = new Map(slots.map(slot => [slot.id, slot]));
    state.towers
      .filter(tower => tower.buildingId === building.id)
      .forEach(tower => {
        let slot = slotById.get(tower.buildingSlotId);
        if (!slot && slots.length) {
          slot = [...slots].sort(
            (left, right) => distance(left, tower) - distance(right, tower)
          )[0];
        }
        if (slot && !occupancy.has(slot.id)) occupancy.set(slot.id, tower);
      });
    return occupancy;
  }

  function nearestRoofSlot(building, point) {
    const slots = roofSlotsFor(building);
    if (!slots.length) return null;
    return [...slots].sort(
      (left, right) => distance(left, point) - distance(right, point)
    )[0];
  }

  function buildableObjectAt(point) {
    const layout = ensureLayout();
    return layout.objects.find(item => item.buildable && pointInRect(point, item)) || null;
  }

  function specialSiteById(id) {
    if (!id) return null;
    const layout = ensureLayout();
    return layout?.objects?.find(item => item.id === id && item.siteType) || null;
  }

  function towerOnSite(site) {
    if (!site) return null;
    return state.towers.find(tower => tower.buildingId === site.id) || null;
  }

  function siteAllowsTower(site, definition) {
    if (!site || !definition) return { allowed: true, reason: "" };
    if (site.roofCollapsed || site.buildable === false) {
      return { allowed: false, reason: "SITE UNAVAILABLE" };
    }
    if (site.blockedTowerIds?.includes(definition.id)) {
      return {
        allowed: false,
        reason: definition.id === "cannon" ? "CANNON TOO HEAVY" : "TOWER RESTRICTED"
      };
    }
    if (!site.siteType) return { allowed: true, reason: "" };
    return { allowed: true, reason: "" };
  }

  function biologicalDiscountFor(site, definition) {
    if (
      !site
      || site.siteType !== "biological"
      || site.cleaned
      || !definition
      || definition.kind === "infrastructure"
    ) return 0;
    return Math.max(0, Math.round(towerCost(definition) * BIO_SITE_BUILD_DISCOUNT));
  }

  function towerHostAt(point, definition) {
    if (!definition || definition.kind === "infrastructure") return null;
    const platform = platformAtPoint(point, true);
    if (platform) {
      const slots = expandedPlatformEnabled()
        ? [
            { id: `${platform.id}:left`, x: platform.x - 22, y: platform.y },
            { id: `${platform.id}:right`, x: platform.x + 22, y: platform.y }
          ]
        : [{ id: `${platform.id}:center`, x: platform.x, y: platform.y }];
      const slot = [...slots].sort((a, b) => distance(point, a) - distance(point, b))[0];
      const occupied = state.towers.some(tower =>
        tower.siegePlatformId === platform.id
        && (tower.platformSlotId || `${platform.id}:center`) === slot.id
      );
      return {
        type: "platform",
        id: platform.id,
        slotId: slot.id,
        slotCapacity: slots.length,
        x: slot.x,
        y: slot.y,
        rangeBonus: 1,
        slotSize: expandedPlatformEnabled() ? 50 : PLATFORM_SIZE,
        slotHullSize: PLATFORM_HULL,
        visualScale: 1,
        occupied
      };
    }
    const building = buildableObjectAt(point);
    if (building) {
      const slot = nearestRoofSlot(building, point);
      if (!slot) return null;
      const occupancy = roofSlotOccupancy(building);
      const occupied = occupancy.has(slot.id);
      const restriction = siteAllowsTower(building, definition);
      return {
        type: "building",
        id: building.id,
        slotId: slot.id,
        slotIndex: slot.index,
        slotCapacity: roofSlotsFor(building).length,
        occupiedSlots: occupancy.size,
        x: slot.x,
        y: slot.y,
        rangeBonus: building.rangeBonus || 1,
        slotSize: slot.size,
        slotHullSize: slot.hullSize,
        visualScale: 1,
        occupied,
        allowed: restriction.allowed,
        reason: restriction.reason,
        siteType: building.siteType || null,
        siteCode: building.siteCode || "",
        discount: biologicalDiscountFor(building, definition)
      };
    }
    return null;
  }

  function infrastructurePoint(point) {
    const halfSize = FACTORY_FOOTPRINT * 0.5;
    const left = snap(point.x - halfSize);
    const top = snap(point.y - halfSize);
    return {
      x: left + halfSize,
      y: top + halfSize
    };
  }

  function infrastructureFootprintRect(point) {
    return {
      x: point.x - FACTORY_FOOTPRINT * 0.5,
      y: point.y - FACTORY_FOOTPRINT * 0.5,
      width: FACTORY_FOOTPRINT,
      height: FACTORY_FOOTPRINT
    };
  }

  function validInfrastructurePlacement(point, definition) {
    const layout = ensureLayout();
    const bounds = currentBuildBounds();
    if (definition?.id === "refinery" && placedRefineryCount() >= maxRefineryCount()) return false;
    if (
      point.x < bounds.left + FACTORY_FOOTPRINT * 0.5
      || point.x > bounds.right - FACTORY_FOOTPRINT * 0.5
      || point.y < bounds.top + FACTORY_FOOTPRINT * 0.5
      || point.y > bounds.bottom - FACTORY_FOOTPRINT * 0.5
    ) return false;
    const footprint = infrastructureFootprintRect(point);
    if (distance(point, layout.base) < 92) return false;
    if (layout.terrain.some(item =>
      terrainCurrentlyBlocked(item)
      && terrainIntersectsRect(item, footprint)
    )) return false;
    if (layout.objects.some(item => rectsOverlap(footprint, structurePlacementRect(item)))) return false;
    if (siege.platforms.some(platform => rectsOverlap(footprint, platformAllocation(platform)))) return false;
    if (siege.rubble.some(rubble => rectsOverlap(footprint, rubbleHull(rubble)))) return false;
    return state.towers.every(tower => distance(point, tower) > 68);
  }

  function mapMechanicAllowsPlacement(point) {
    if (currentMap()?.id !== "orbitalCore") return true;
    const orbital = state.orbitalCore93;
    if (orbital?.lockedZones?.some(zone => distance(point, zone) <= (zone.radius || 0))) return false;
    if (orbital?.strike && distance(point, orbital.strike) <= (orbital.strike.radius || 0)) return false;
    const launch = state.orbitalCore95;
    if (launch?.epilogue?.active) return false;
    return true;
  }

  activeBuildingDefinitions = function activeBuildingDefinitionsSiege112() {
    if (!siegeEnabled()) return legacy.activeBuildingDefinitions();
    return ensureLayout().objects;
  };

  activeBasePoint = function activeBasePointSiege112() {
    if (!siegeEnabled()) return legacy.activeBasePoint();
    return ensureLayout().base;
  };

  currentBattleCamera = function currentBattleCameraSiege112() {
    if (!siegeEnabled()) return legacy.currentBattleCamera();
    return legacy.currentBattleCamera();
  };

  buildingAt = function buildingAtSiege112(point) {
    if (!siegeEnabled()) return legacy.buildingAt(point);
    return buildableObjectAt(point);
  };

  isValidPlacement = function isValidPlacementSiege112(point, definition = towerDefinitions[state.selectedTowerId]) {
    if (!siegeEnabled()) {
      const placementPoint = definition?.kind === "infrastructure"
        ? infrastructurePoint(point)
        : point;
      return legacy.isValidPlacement(placementPoint, definition);
    }
    if (state.selectedTowerId === PLATFORM_BUILD_ID) {
      return placementStatus(platformOriginFromPoint(point)).valid;
    }
    if (!definition) return false;
    if (definition.kind === "infrastructure") {
      const snapped = infrastructurePoint(point);
      return mapMechanicAllowsPlacement(snapped) && validInfrastructurePlacement(snapped, definition);
    }
    const host = towerHostAt(point, definition);
    return Boolean(
      host
      && !host.occupied
      && host.allowed !== false
      && mapMechanicAllowsPlacement(host)
    );
  };

  placeTower = function placeTowerSiege112(world, options = {}) {
    if (!siegeEnabled()) {
      const definition = towerDefinitions[state.selectedTowerId];
      const placementPoint = definition?.kind === "infrastructure"
        ? infrastructurePoint(world)
        : world;
      legacy.placeTower(placementPoint, options);
      return;
    }
    if (state.screen !== "game" || state.runEnded || state.baseOverlayOpen || isDraftOpen()) return;

    if (state.deleteMode) {
      const existingTower = findTowerAt(world);
      if (existingTower) {
        legacy.placeTower(world, options);
        return;
      }
      const platform = platformAtPoint(world, true);
      if (platform) removePlatform(platform, true);
      return;
    }

    const existingTower = findTowerAt(world);
    if (existingTower) {
      legacy.placeTower(existingTower, options);
      return;
    }

    if (state.selectedTowerId === PLATFORM_BUILD_ID) {
      if (!siege.buildDrag.active) startPlatformDrag(world);
      return;
    }

    const definition = towerDefinitions[state.selectedTowerId];
    if (!definition) {
      legacy.placeTower(world, options);
      return;
    }
    if (definition.kind === "infrastructure") {
      const point = infrastructurePoint(world);
      legacy.placeTower(point, options);
      return;
    }

    const host = towerHostAt(world, definition);
    if (!host || host.occupied || host.allowed === false || !mapMechanicAllowsPlacement(host)) {
      legacy.placeTower(world, options);
      return;
    }
    const discount = host.type === "building" ? Math.max(0, host.discount || 0) : 0;
    const fullCost = towerCost(definition);
    const discountedCost = Math.max(0, fullCost - discount);
    if (state.coins < discountedCost) return;
    if (discount > 0) state.coins += discount;
    const previousLength = state.towers.length;
    legacy.placeTower({ x: host.x, y: host.y }, options);
    if (state.towers.length <= previousLength) {
      if (discount > 0) state.coins -= discount;
      return;
    }
    const tower = state.towers[state.towers.length - 1];
    tower.x = host.x;
    tower.y = host.y;
    tower.heightRangeBonus = host.rangeBonus;
    tower.siegeVisualScale = 1;
    tower.siegeHostSize = host.slotSize || PLATFORM_SIZE;
    tower.specialSiteId = host.type === "building" && host.siteType ? host.id : null;
    tower.specialSiteType = host.siteType || null;
    if (discount > 0) {
      tower.costPaid = discountedCost;
      tower.biologicalSiteDiscount = discount;
    }
    if (host.type === "platform") {
      tower.siegePlatformId = host.id;
      tower.platformSlotId = host.slotId;
      tower.buildingId = null;
      tower.buildingSlotId = null;
      const platform = platformById(host.id);
      if (platform) {
        const towerKey = `${tower.id}-${state.towers.length}`;
        platform.towerId = towerKey;
        platform.towerIds = [...(platform.towerIds || []), towerKey];
      }
    } else {
      tower.buildingId = host.id;
      tower.buildingSlotId = host.slotId;
      tower.siegePlatformId = null;
    }
    syncUI();
  };

  const buildTowerInspectorBeforeSpecialSites = buildTowerInspector;
  buildTowerInspector = function buildTowerInspectorSpecialSites114() {
    buildTowerInspectorBeforeSpecialSites();
    const tower = state.selectedPlacedTower;
    const site = specialSiteById(tower?.specialSiteId || tower?.buildingId);
    if (!tower || !site || !ui.towerInspector || ui.towerInspector.classList.contains("hidden")) return;
    const panel = document.createElement("section");
    panel.className = `special-site-inspector site-${site.siteType}`;
    let status = "";
    if (site.siteType === "high") {
      status = "Range +30%. Cannon cannot be installed here.";
    } else if (site.siteType === "energy") {
      status = tower.id === "tesla"
        ? "Electro fire cycle +20%, overheat recovery +35%. Core ability recovery -20%."
        : "Core ability recovery -20% while this site is occupied. Electro receives the platform bonuses.";
    } else if (site.siteType === "damagedRoof") {
      status = site.roofCollapsed
        ? "Roof collapsed."
        : `${Math.max(0, site.roofMaxHits - site.roofHits)} heavy impacts remain. Collapse automatically returns 50% of tower cost.`;
    } else if (site.siteType === "biological") {
      status = site.cleaned
        ? "Purified. The site now behaves like a normal construction platform."
        : `Purification ${Math.round(clamp(site.cleanseProgress / BIO_SITE_CLEANSE_DURATION, 0, 1) * 100)}%. Nearby enemies heal 4% every 4 seconds.`;
    }
    panel.innerHTML = `
      <small>SPECIAL SITE ${site.siteCode || ""}</small>
      <b>${site.siteName}</b>
      <p>${status}</p>
    `;
    ui.towerInspector.appendChild(panel);
  };

  function platformIconMarkup() {
    return `
      <svg viewBox="0 0 64 64" aria-hidden="true">
        <path d="M11 18h42l5 7v23l-7 7H13l-7-7V25l5-7Z" fill="#435f67" stroke="#9de4d0" stroke-width="2"/>
        <path d="M16 23h32l4 5v15l-5 6H17l-5-6V28l4-5Z" fill="#1f343c" stroke="#6fbda9" stroke-width="2"/>
        <path d="M23 32h18M32 23v26" stroke="#b9f3df" stroke-opacity=".55" stroke-width="2"/>
        <circle cx="32" cy="36" r="7" fill="#79dab9" fill-opacity=".45"/>
      </svg>
    `;
  }

  buildTowerBar = function buildTowerBarSiege112() {
    legacy.buildTowerBar();
    document.getElementById("platformButton")?.remove();
    if (!siegeEnabled() || state.screen !== "game") return;
    const button = document.createElement("button");
    button.id = "platformButton";
    button.className = `hud-side-button platform-hud-button ${state.selectedTowerId === PLATFORM_BUILD_ID ? "active" : ""}`;
    button.dataset.tower = "platform";
    button.setAttribute("aria-label", "Build platform");
    button.innerHTML = `
      <span class="platform-label">Platform</span>
      <div class="platform-ring">
        <span class="platform-button-icon">${platformIconMarkup()}</span>
        <small>${siege.freePlatforms > 0 ? `${siege.freePlatforms} FREE` : activePlatformBuildCost()}</small>
      </div>
    `;
    button.title = expandedPlatformEnabled()
      ? "Expanded 10x8 grid platform with two full-size tower sockets. Hold and drag to build."
      : "8x8 grid platform. Hold and drag to build a horizontal or vertical line.";
    button.addEventListener("click", () => selectBuildOption(PLATFORM_BUILD_ID));
    const utilityActions = document.querySelector(".utility-actions");
    if (utilityActions && ui.refineryButton) {
      utilityActions.insertBefore(button, ui.refineryButton);
    }
  };

  selectBuildOption = function selectBuildOptionSiege112(id) {
    cancelPlatformDrag();
    if (id !== PLATFORM_BUILD_ID || !siegeEnabled()) {
      legacy.selectBuildOption(id);
      return;
    }
    state.selectedTowerId = PLATFORM_BUILD_ID;
    state.selectedMapStructure = null;
    state.deleteMode = false;
    state.deleteHoverTower = null;
    state.selectedPlacedTower = null;
    state.inspectorTimer = 0;
    ui.towerInspector.classList.add("hidden");
    buildTowerBar();
    syncBuildControls();
  };

  toggleDeleteMode = function toggleDeleteModeSiege112() {
    cancelPlatformDrag();
    legacy.toggleDeleteMode();
  };

  function traceRoundedRect(target, radius = 8) {
    context.beginPath();
    context.roundRect(target.x, target.y, target.width, target.height, radius);
  }

  function traceTerrainShape(item, inset = 0) {
    if (item.collisionCircle) {
      context.beginPath();
      context.arc(
        item.collisionCircle.x,
        item.collisionCircle.y,
        Math.max(1, item.collisionCircle.radius - inset),
        0,
        Math.PI * 2
      );
      return;
    }
    if (Array.isArray(item.shapePoints) && item.shapePoints.length >= 3) {
      const center = item.shapePoints.reduce(
        (total, point) => ({
          x: total.x + point.x / item.shapePoints.length,
          y: total.y + point.y / item.shapePoints.length
        }),
        { x: 0, y: 0 }
      );
      const points = inset <= 0
        ? item.shapePoints
        : item.shapePoints.map(point => {
            const dx = point.x - center.x;
            const dy = point.y - center.y;
            const length = Math.hypot(dx, dy) || 1;
            const scale = Math.max(0.05, (length - inset) / length);
            return {
              x: center.x + dx * scale,
              y: center.y + dy * scale
            };
          });
      context.beginPath();
      points.forEach((point, index) => {
        if (index === 0) context.moveTo(point.x, point.y);
        else context.lineTo(point.x, point.y);
      });
      context.closePath();
      return;
    }
    traceRoundedRect(
      {
        x: item.x + inset,
        y: item.y + inset,
        width: Math.max(1, item.width - inset * 2),
        height: Math.max(1, item.height - inset * 2)
      },
      Math.max(3, 13 - inset * 0.3)
    );
  }

  function drawTerrainObject(item, index) {
    if (item.renderTerrain === false) return;
    context.save();
    const pulse = 0.5 + 0.5 * Math.sin(performance.now() * 0.0012 + index);
    const voidKinds = new Set(["chasm", "pit", "crater", "orbitalVoid", "bridgeVoid", "urbanVoid"]);
    if (voidKinds.has(item.kind)) {
      const voidColor = item.kind === "orbitalVoid" || item.kind === "bridgeVoid"
        ? "rgba(2,7,15,0.98)"
        : item.kind === "urbanVoid"
          ? "rgba(8,10,15,0.97)"
          : "rgba(18,21,28,0.94)";
      context.fillStyle = voidColor;
      traceRoundedRect(item, 18);
      context.fill();
      context.strokeStyle = item.kind === "orbitalVoid" || item.kind === "bridgeVoid"
        ? `rgba(104,206,255,${0.24 + pulse * 0.09})`
        : "rgba(132,164,177,0.17)";
      context.lineWidth = item.boundaryTerrain ? 4 : 6;
      context.stroke();
      context.strokeStyle = item.kind === "urbanVoid"
        ? "rgba(223,154,112,0.12)"
        : "rgba(104,206,255,0.11)";
      context.lineWidth = 2;
      context.beginPath();
      context.ellipse(item.x + item.width * 0.5, item.y + item.height * 0.5, item.width * 0.32, item.height * 0.24, -0.2, 0, Math.PI * 2);
      context.stroke();
    } else if (item.kind === "harborWater") {
      const water = context.createLinearGradient(
        item.x,
        item.y,
        item.x + item.width,
        item.y + item.height
      );
      water.addColorStop(0, "#102b35");
      water.addColorStop(0.48, "#163d48");
      water.addColorStop(1, "#091a22");
      context.fillStyle = water;
      traceTerrainShape(item);
      context.fill();
      context.strokeStyle = `rgba(107,214,221,${0.22 + pulse * 0.16})`;
      context.lineWidth = item.boundaryTerrain ? 4 : 3;
      context.stroke();
      context.save();
      traceTerrainShape(item, 4);
      context.clip();
      for (let ripple = 0; ripple < 7; ripple += 1) {
        const y = item.y + 14 + ripple * Math.max(9, item.height / 7);
        const shift = Math.sin(performance.now() * 0.0018 + ripple + index) * 13;
        context.strokeStyle = ripple % 2
          ? "rgba(135,224,225,0.12)"
          : "rgba(231,137,173,0.08)";
        context.lineWidth = 1.5;
        context.beginPath();
        context.moveTo(item.x + 12 + shift, y);
        context.bezierCurveTo(
          item.x + item.width * 0.34,
          y - 6,
          item.x + item.width * 0.68,
          y + 6,
          item.x + item.width - 12 + shift * 0.25,
          y
        );
        context.stroke();
      }
      context.restore();
    } else if (item.kind === "containerStack") {
      const container = context.createLinearGradient(
        item.x,
        item.y,
        item.x,
        item.y + item.height
      );
      container.addColorStop(0, "#675760");
      container.addColorStop(0.5, "#44545c");
      container.addColorStop(1, "#25333a");
      context.fillStyle = container;
      traceRoundedRect(item, 8);
      context.fill();
      context.strokeStyle = "rgba(218,225,216,0.22)";
      context.lineWidth = 3;
      context.stroke();
      const columns = Math.max(2, Math.floor(item.width / 58));
      const rows = Math.max(1, Math.floor(item.height / 42));
      for (let row = 0; row < rows; row += 1) {
        for (let col = 0; col < columns; col += 1) {
          const cellX = item.x + col * item.width / columns;
          const cellY = item.y + row * item.height / rows;
          const cellWidth = item.width / columns;
          const cellHeight = item.height / rows;
          context.fillStyle = (row + col + index) % 3 === 0
            ? "rgba(139,83,99,0.38)"
            : "rgba(73,112,119,0.34)";
          context.fillRect(cellX + 4, cellY + 4, cellWidth - 8, cellHeight - 8);
          context.strokeStyle = "rgba(8,17,22,0.42)";
          context.lineWidth = 1;
          context.strokeRect(cellX + 4, cellY + 4, cellWidth - 8, cellHeight - 8);
        }
      }
    } else if (item.kind === "shipWreck") {
      context.fillStyle = "rgba(4,13,19,0.55)";
      context.beginPath();
      context.ellipse(
        item.x + item.width * 0.53,
        item.y + item.height * 0.67,
        item.width * 0.48,
        item.height * 0.34,
        -0.05,
        0,
        Math.PI * 2
      );
      context.fill();
      const hull = context.createLinearGradient(
        item.x,
        item.y,
        item.x + item.width,
        item.y + item.height
      );
      hull.addColorStop(0, "#6c7375");
      hull.addColorStop(0.44, "#3f4e52");
      hull.addColorStop(1, "#1d2a30");
      context.fillStyle = hull;
      context.beginPath();
      context.moveTo(item.x + 8, item.y + 24);
      context.lineTo(item.x + item.width - 30, item.y + 8);
      context.lineTo(item.x + item.width - 5, item.y + item.height * 0.48);
      context.lineTo(item.x + item.width - 48, item.y + item.height - 8);
      context.lineTo(item.x + 28, item.y + item.height - 16);
      context.closePath();
      context.fill();
      context.strokeStyle = "rgba(194,224,220,0.24)";
      context.lineWidth = 3;
      context.stroke();
      context.strokeStyle = "rgba(6,15,20,0.5)";
      context.lineWidth = 2;
      for (let rib = 1; rib < 7; rib += 1) {
        const x = item.x + rib * item.width / 8;
        context.beginPath();
        context.moveTo(x, item.y + 20);
        context.lineTo(x + 8, item.y + item.height - 18);
        context.stroke();
      }
      context.fillStyle = `rgba(239,151,91,${0.35 + pulse * 0.32})`;
      context.fillRect(item.x + item.width * 0.72, item.y + 22, 24, 4);
    } else if (item.kind === "harborWall") {
      const wall = context.createLinearGradient(
        item.x,
        item.y,
        item.x,
        item.y + item.height
      );
      wall.addColorStop(0, "#5a696b");
      wall.addColorStop(0.42, "#35484b");
      wall.addColorStop(1, "#17272c");
      context.fillStyle = wall;
      traceRoundedRect(item, 8);
      context.fill();
      context.strokeStyle = "rgba(174,224,217,0.23)";
      context.lineWidth = 3;
      context.stroke();
      for (let brace = 1; brace < Math.max(3, Math.floor(item.width / 100)); brace += 1) {
        const x = item.x + brace * 100;
        context.strokeStyle = "rgba(8,17,21,0.42)";
        context.lineWidth = 2;
        context.beginPath();
        context.moveTo(x - 13, item.y + 8);
        context.lineTo(x + 13, item.y + item.height - 8);
        context.stroke();
      }
    } else if (item.kind === "iceCliff" || item.kind === "crevasse") {
      const ice = context.createLinearGradient(item.x, item.y, item.x + item.width, item.y + item.height);
      ice.addColorStop(0, item.kind === "crevasse" ? "#07131d" : "#597b8e");
      ice.addColorStop(0.48, item.kind === "crevasse" ? "#102a3b" : "#91b9ca");
      ice.addColorStop(1, item.kind === "crevasse" ? "#050b11" : "#354f61");
      context.fillStyle = ice;
      traceTerrainShape(item);
      context.fill();
      context.strokeStyle = `rgba(187,236,249,${0.38 + pulse * 0.14})`;
      context.lineWidth = item.kind === "crevasse" ? 4 : 3;
      context.stroke();
      context.save();
      traceTerrainShape(item, 3);
      context.clip();
      context.strokeStyle = "rgba(215,249,255,0.32)";
      context.lineWidth = 1.4;
      for (let crack = 0; crack < 5; crack += 1) {
        const startX = item.x + 18 + (crack * 37 + index * 11) % Math.max(24, item.width - 36);
        const startY = item.y + 10;
        context.beginPath();
        context.moveTo(startX, startY);
        context.lineTo(startX - 10 + crack * 3, item.y + item.height * 0.46);
        context.lineTo(startX + 7 - crack * 2, item.y + item.height - 10);
        context.stroke();
      }
      context.restore();
    } else if (item.kind === "toxicPool" || item.kind === "industrialTrench") {
      const industrial = context.createLinearGradient(item.x, item.y, item.x, item.y + item.height);
      industrial.addColorStop(0, item.kind === "toxicPool" ? "#273f39" : "#273039");
      industrial.addColorStop(1, item.kind === "toxicPool" ? "#11251f" : "#11171d");
      context.fillStyle = industrial;
      traceTerrainShape(item);
      context.fill();
      context.strokeStyle = item.kind === "toxicPool"
        ? `rgba(132,226,153,${0.26 + pulse * 0.12})`
        : "rgba(166,193,190,0.22)";
      context.lineWidth = 3;
      context.stroke();
      context.save();
      traceTerrainShape(item, 3);
      context.clip();
      context.strokeStyle = item.kind === "toxicPool"
        ? "rgba(176,247,165,0.2)"
        : "rgba(242,188,100,0.2)";
      context.lineWidth = 2;
      for (let pipe = 1; pipe < 4; pipe += 1) {
        const y = item.y + item.height * pipe / 4;
        context.beginPath();
        context.moveTo(item.x + 12, y);
        context.lineTo(item.x + item.width - 12, y);
        context.stroke();
      }
      if (item.kind === "toxicPool") {
        for (let bubble = 0; bubble < 5; bubble += 1) {
          const x = item.x + 18 + (bubble * 43 + index * 19) % Math.max(24, item.width - 36);
          const y = item.y + 18 + (bubble * 29 + index * 13) % Math.max(24, item.height - 36);
          context.fillStyle = `rgba(151,231,143,${0.12 + pulse * 0.1})`;
          context.beginPath();
          context.arc(x, y, 3 + bubble % 3, 0, Math.PI * 2);
          context.fill();
        }
      }
      context.restore();
    } else if (item.kind === "bioRidge") {
      const tissue = context.createLinearGradient(item.x, item.y, item.x + item.width, item.y + item.height);
      tissue.addColorStop(0, "#4b273f");
      tissue.addColorStop(0.52, "#6b3152");
      tissue.addColorStop(1, "#2b1b2b");
      context.fillStyle = tissue;
      traceRoundedRect(item, 22);
      context.fill();
      context.strokeStyle = `rgba(229,103,150,${0.28 + pulse * 0.2})`;
      context.lineWidth = 3;
      context.stroke();
      for (let vein = 0; vein < 6; vein += 1) {
        const y = item.y + (vein + 1) * item.height / 7;
        context.strokeStyle = vein % 2
          ? "rgba(235,116,158,0.18)"
          : "rgba(126,217,164,0.11)";
        context.lineWidth = 2;
        context.beginPath();
        context.moveTo(item.x + 10, y);
        context.bezierCurveTo(
          item.x + item.width * 0.32,
          y - 14,
          item.x + item.width * 0.68,
          y + 14,
          item.x + item.width - 10,
          y
        );
        context.stroke();
      }
    } else if (item.kind === "reactorWall") {
      const armor = context.createLinearGradient(item.x, item.y, item.x, item.y + item.height);
      armor.addColorStop(0, "#566b73");
      armor.addColorStop(0.36, "#33454d");
      armor.addColorStop(1, "#18252c");
      context.fillStyle = armor;
      traceRoundedRect(item, 10);
      context.fill();
      context.strokeStyle = "rgba(188,229,224,0.28)";
      context.lineWidth = 3;
      context.stroke();
      const panelCount = Math.max(2, Math.floor(item.width / 72));
      for (let panel = 1; panel < panelCount; panel += 1) {
        const x = item.x + item.width * panel / panelCount;
        context.strokeStyle = "rgba(8,16,21,0.42)";
        context.lineWidth = 2;
        context.beginPath();
        context.moveTo(x, item.y + 8);
        context.lineTo(x, item.y + item.height - 8);
        context.stroke();
      }
      context.fillStyle = `rgba(242,188,100,${0.42 + pulse * 0.2})`;
      for (let light = 0; light < Math.max(2, Math.floor(item.width / 110)); light += 1) {
        const x = item.x + (light + 0.5) * item.width / Math.max(2, Math.floor(item.width / 110));
        context.fillRect(x - 7, item.y + 8, 14, 3);
      }
    } else if (item.kind === "mountain" || item.kind === "cliff") {
      const ridge = context.createLinearGradient(item.x, item.y, item.x, item.y + item.height);
      ridge.addColorStop(0, "#52636a");
      ridge.addColorStop(0.42, "#34454c");
      ridge.addColorStop(1, "#17242a");
      context.fillStyle = ridge;
      const steps = Math.max(5, Math.floor(item.width / 105));
      context.beginPath();
      context.moveTo(item.x + 4, item.y + item.height * 0.34);
      for (let step = 0; step <= steps; step += 1) {
        const x = item.x + 4 + (item.width - 8) * step / steps;
        const peak = ((step * 17 + index * 11) % 5) / 5;
        context.lineTo(x, item.y + 7 + peak * 16);
      }
      context.lineTo(item.x + item.width - 4, item.y + item.height * 0.7);
      for (let step = steps; step >= 0; step -= 1) {
        const x = item.x + 4 + (item.width - 8) * step / steps;
        const peak = ((step * 13 + index * 7) % 5) / 5;
        context.lineTo(x, item.y + item.height - 7 - peak * 13);
      }
      context.closePath();
      context.fill();
      context.strokeStyle = "rgba(184,210,213,0.2)";
      context.lineWidth = 3;
      context.stroke();
      context.strokeStyle = "rgba(10,21,26,0.36)";
      context.lineWidth = 2;
      for (let stratum = 1; stratum < 4; stratum += 1) {
        const y = item.y + item.height * stratum / 5;
        context.beginPath();
        context.moveTo(item.x + 14, y);
        context.bezierCurveTo(
          item.x + item.width * 0.3,
          y - 10,
          item.x + item.width * 0.7,
          y + 10,
          item.x + item.width - 14,
          y
        );
        context.stroke();
      }
      for (let peak = 0; peak < Math.min(8, steps + 2); peak += 1) {
        const x = item.x + 20 + (peak * 83 + index * 29) % Math.max(28, item.width - 40);
        const y = item.y + item.height * (0.35 + ((peak * 7 + index) % 4) * 0.1);
        context.fillStyle = peak % 2 ? "#42535a" : "#2a3c43";
        context.beginPath();
        context.moveTo(x - 12, y + 10);
        context.lineTo(x, y - 13 - peak % 3 * 4);
        context.lineTo(x + 13, y + 10);
        context.closePath();
        context.fill();
      }
    } else if (item.kind === "collapsedBlock") {
      context.fillStyle = "rgba(36,42,48,0.97)";
      traceRoundedRect(item, 10);
      context.fill();
      context.strokeStyle = "rgba(201,180,159,0.18)";
      context.lineWidth = 3;
      context.stroke();
      for (let slab = 0; slab < 8; slab += 1) {
        const x = item.x + 14 + (slab * 39 + index * 17) % Math.max(24, item.width - 28);
        const y = item.y + 14 + (slab * 27 + index * 13) % Math.max(24, item.height - 28);
        context.save();
        context.translate(x, y);
        context.rotate((slab - 3) * 0.12);
        context.fillStyle = slab % 2 ? "#555a61" : "#6a5b59";
        context.fillRect(-10, -5, 20 + slab % 4 * 3, 10 + slab % 3 * 2);
        context.restore();
      }
    } else {
      const rock = context.createLinearGradient(item.x, item.y, item.x, item.y + item.height);
      rock.addColorStop(0, "#465760");
      rock.addColorStop(0.3, "#33434b");
      rock.addColorStop(1, "#1a272e");
      context.fillStyle = rock;
      traceRoundedRect(item, 14);
      context.fill();
      context.strokeStyle = `rgba(157,187,195,${0.12 + pulse * 0.04})`;
      context.lineWidth = 3;
      context.stroke();
      for (let rock = 0; rock < 5; rock += 1) {
        const x = item.x + 18 + (rock * 31 + index * 17) % Math.max(28, item.width - 36);
        const y = item.y + 20 + (rock * 23 + index * 11) % Math.max(24, item.height - 40);
        context.fillStyle = rock % 2 ? "#25343c" : "#33444c";
        context.beginPath();
        context.arc(x, y, 8 + (rock % 3) * 4, 0, Math.PI * 2);
        context.fill();
      }
    }
    if (item.label && !item.boundaryTerrain && item.width >= 100 && item.height >= 80) {
      context.fillStyle = "rgba(4,10,15,0.78)";
      context.beginPath();
      context.roundRect(item.x + 10, item.y + 9, Math.min(item.width - 20, 116), 18, 5);
      context.fill();
      context.fillStyle = "rgba(223,235,232,0.72)";
      context.font = "800 7px Inter, system-ui, sans-serif";
      context.textAlign = "left";
      context.textBaseline = "middle";
      context.fillText(item.label, item.x + 17, item.y + 18);
    }
    context.restore();
  }

  function specialSiteAccent(site) {
    if (site.siteType === "high") return "#7be5f2";
    if (site.siteType === "energy") return "#9ca8ff";
    if (site.siteType === "damagedRoof") return "#f0a36f";
    if (site.siteType === "biological") return site.cleaned ? "#8fd8ba" : "#e07aac";
    return "#b9d7d2";
  }

  function drawSpecialSiteDetails(site, index) {
    if (!site.siteType) return;
    const centerX = site.x + site.width * 0.5;
    const centerY = site.y + site.height * 0.5;
    const pulse = 0.5 + 0.5 * Math.sin(performance.now() * 0.0045 + index * 1.37);
    const accent = specialSiteAccent(site);
    context.save();

    context.strokeStyle = accent;
    context.globalAlpha = 0.38 + pulse * 0.24;
    context.lineWidth = site.siteType === "energy" ? 3 : 2;
    context.beginPath();
    context.roundRect(site.x + 6, site.y + 6, site.width - 12, site.height - 12, 7);
    context.stroke();
    context.globalAlpha = 1;

    if (site.siteType === "high") {
      context.strokeStyle = "rgba(144,238,248,0.72)";
      context.lineWidth = 2;
      [-1, 0, 1].forEach(offset => {
        const y = centerY + offset * 12;
        context.beginPath();
        context.moveTo(centerX - 18, y + 7);
        context.lineTo(centerX, y - 5);
        context.lineTo(centerX + 18, y + 7);
        context.stroke();
      });
    } else if (site.siteType === "energy") {
      context.strokeStyle = `rgba(159,176,255,${0.38 + pulse * 0.42})`;
      context.lineWidth = 2.3;
      [13, 24, 34].forEach((radius, ring) => {
        context.beginPath();
        context.arc(centerX, centerY, radius, performance.now() * 0.001 * (ring % 2 ? -1 : 1), Math.PI * 1.45 + performance.now() * 0.001 * (ring % 2 ? -1 : 1));
        context.stroke();
      });
      context.fillStyle = `rgba(184,202,255,${0.38 + pulse * 0.42})`;
      context.beginPath();
      context.arc(centerX, centerY, 6 + pulse * 2, 0, Math.PI * 2);
      context.fill();
    } else if (site.siteType === "damagedRoof") {
      const hits = site.roofCollapsed ? site.roofMaxHits : site.roofHits || 0;
      context.strokeStyle = "rgba(63,30,29,0.82)";
      context.lineWidth = 2;
      for (let crack = 0; crack < Math.max(2, hits + 1); crack += 1) {
        const startX = site.x + 17 + (crack * 23 + index * 11) % Math.max(24, site.width - 34);
        context.beginPath();
        context.moveTo(startX, site.y + 15);
        context.lineTo(startX - 8 + crack * 2, centerY);
        context.lineTo(startX + 5 - crack, site.y + site.height - 14);
        context.stroke();
      }
      for (let hit = 0; hit < site.roofMaxHits; hit += 1) {
        context.fillStyle = hit < hits ? "#ef775f" : "rgba(244,209,177,0.18)";
        context.fillRect(centerX - 25 + hit * 11, site.y + site.height - 12, 7, 3);
      }
    } else if (site.siteType === "biological") {
      const activeColor = site.cleaned ? "rgba(137,222,188,0.45)" : `rgba(231,111,164,${0.28 + pulse * 0.3})`;
      context.strokeStyle = activeColor;
      context.lineWidth = 2;
      for (let vein = 0; vein < 4; vein += 1) {
        const y = site.y + 17 + vein * 17;
        context.beginPath();
        context.moveTo(site.x + 10, y);
        context.bezierCurveTo(centerX - 17, y - 11, centerX + 12, y + 10, site.x + site.width - 10, y - 3);
        context.stroke();
      }
      if (!site.cleaned) {
        context.strokeStyle = `rgba(143,241,176,${0.24 + (site.healFlash || 0) * 0.55})`;
        context.lineWidth = 2;
        context.beginPath();
        context.arc(centerX, centerY, 20 + pulse * 9, 0, Math.PI * 2);
        context.stroke();
      }
      if ((site.cleanseProgress || 0) > 0 && !site.cleaned) {
        const ratio = clamp(site.cleanseProgress / BIO_SITE_CLEANSE_DURATION, 0, 1);
        context.fillStyle = "rgba(4,12,12,0.86)";
        context.fillRect(site.x + 10, site.y + site.height - 11, site.width - 20, 5);
        context.fillStyle = "#83dfbb";
        context.fillRect(site.x + 11, site.y + site.height - 10, (site.width - 22) * ratio, 3);
      }
    }

    context.fillStyle = "rgba(3,9,13,0.88)";
    context.beginPath();
    context.roundRect(site.x + 8, site.y + 7, Math.min(58, site.width - 16), 18, 5);
    context.fill();
    context.fillStyle = accent;
    context.font = "900 8px Inter, system-ui, sans-serif";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText(site.siteCode || site.label || "SITE", site.x + 8 + Math.min(58, site.width - 16) * 0.5, site.y + 16);
    context.restore();
  }

  function drawSpecialSitePlacementHint(host, definition) {
    const site = specialSiteById(host.id);
    if (!site) return;
    const fullCost = towerCost(definition);
    const displayedCost = Math.max(0, fullCost - (host.discount || 0));
    let text = site.siteName;
    let valid = host.allowed !== false;
    if (!valid) {
      text = host.reason || "TOWER RESTRICTED";
    } else if (site.siteType === "high") {
      text = `HIGH PLATFORM  |  RANGE +30%`;
    } else if (site.siteType === "energy") {
      text = definition.id === "tesla"
        ? "ENERGY  |  ELECTRO +20%  |  COOLING +35%"
        : "ENERGY  |  CORE ABILITIES RECOVER SLOWER";
    } else if (site.siteType === "damagedRoof") {
      text = `DAMAGED ROOF  |  ${site.roofMaxHits - site.roofHits} IMPACTS LEFT`;
    } else if (site.siteType === "biological") {
      text = site.cleaned
        ? "CLEAN PLATFORM"
        : `BIO PLATFORM  |  COST ${displayedCost}  |  HEALS HORDE`;
    }
    const width = 246;
    const x = clamp(host.x - width * 0.5, ensureLayout().navBounds.left + 8, ensureLayout().navBounds.right - width - 8);
    const y = host.y - 72;
    context.save();
    context.fillStyle = valid ? "rgba(5,18,20,0.94)" : "rgba(35,9,12,0.95)";
    context.beginPath();
    context.roundRect(x, y, width, 28, 7);
    context.fill();
    context.strokeStyle = valid ? specialSiteAccent(site) : "#ff7e70";
    context.lineWidth = 1.5;
    context.stroke();
    context.fillStyle = valid ? "#e1fff6" : "#ffd0c8";
    context.font = "800 8px Inter, system-ui, sans-serif";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText(text, x + width * 0.5, y + 14);
    context.restore();
  }

  function drawSpecialSiteHoverHint(site) {
    if (!site) return;
    let detail = site.siteDescription || "";
    if (site.siteType === "damagedRoof" && !site.roofCollapsed) {
      detail = `${Math.max(0, site.roofMaxHits - site.roofHits)} heavy impacts remain. Auto-sale refund: 50%.`;
    }
    if (site.siteType === "biological" && !site.cleaned && site.cleanseProgress > 0) {
      detail = `Purification ${Math.round(clamp(site.cleanseProgress / BIO_SITE_CLEANSE_DURATION, 0, 1) * 100)}%. ${site.siteDescription}`;
    }
    const centerX = site.x + site.width * 0.5;
    const top = site.y - 67;
    const width = 286;
    const x = clamp(centerX - width * 0.5, ensureLayout().navBounds.left + 8, ensureLayout().navBounds.right - width - 8);
    context.save();
    context.fillStyle = "rgba(4,12,17,0.96)";
    context.beginPath();
    context.roundRect(x, top, width, 48, 8);
    context.fill();
    context.strokeStyle = specialSiteAccent(site);
    context.lineWidth = 1.5;
    context.stroke();
    context.fillStyle = specialSiteAccent(site);
    context.font = "900 9px Inter, system-ui, sans-serif";
    context.textAlign = "left";
    context.textBaseline = "middle";
    context.fillText(`${site.siteCode || "SITE"}  ${site.siteName.toUpperCase()}`, x + 11, top + 14);
    context.fillStyle = "rgba(226,239,239,0.8)";
    context.font = "700 7px Inter, system-ui, sans-serif";
    const trimmed = detail.length > 92 ? `${detail.slice(0, 89)}...` : detail;
    context.fillText(trimmed, x + 11, top + 33);
    context.restore();
  }

  function drawRoofSlots(building) {
    const slots = roofSlotsFor(building);
    if (!slots.length) return;
    const occupancy = roofSlotOccupancy(building);
    const definition = towerDefinitions[state.selectedTowerId];
    const towerBuildSelected = Boolean(
      definition
      && definition.kind !== "infrastructure"
      && state.selectedTowerId !== PLATFORM_BUILD_ID
    );
    const markerSize = ROOF_SLOT_MARKER_SIZE;
    const arm = 12;

    context.save();
    slots.forEach(slot => {
      const occupied = occupancy.has(slot.id);
      const half = markerSize * 0.5;
      const pad = {
        x: slot.x - half,
        y: slot.y - half,
        width: markerSize,
        height: markerSize
      };
      context.fillStyle = occupied
        ? "rgba(17,28,34,0.42)"
        : towerBuildSelected
          ? "rgba(87,215,174,0.12)"
          : "rgba(38,65,69,0.44)";
      traceRoundedRect(pad, 8);
      context.fill();
      context.strokeStyle = occupied
        ? "rgba(125,145,151,0.34)"
        : towerBuildSelected
          ? "rgba(137,239,203,0.72)"
          : "rgba(137,239,203,0.38)";
      context.lineWidth = towerBuildSelected ? 2 : 1.25;
      traceRoundedRect(pad, 8);
      context.stroke();

      const inset = 7;
      context.strokeStyle = occupied
        ? "rgba(180,202,204,0.12)"
        : towerBuildSelected
          ? "rgba(199,255,234,0.24)"
          : "rgba(199,255,234,0.13)";
      context.lineWidth = 1;
      context.beginPath();
      context.roundRect(
        pad.x + inset,
        pad.y + inset,
        pad.width - inset * 2,
        pad.height - inset * 2,
        5
      );
      context.stroke();

      context.strokeStyle = occupied
        ? "rgba(125,145,151,0.22)"
        : towerBuildSelected
          ? "rgba(137,239,203,0.55)"
          : "rgba(137,239,203,0.25)";
      context.lineWidth = towerBuildSelected ? 2 : 1.25;
      context.beginPath();
      context.moveTo(slot.x - half, slot.y - half + arm);
      context.lineTo(slot.x - half, slot.y - half);
      context.lineTo(slot.x - half + arm, slot.y - half);
      context.moveTo(slot.x + half - arm, slot.y - half);
      context.lineTo(slot.x + half, slot.y - half);
      context.lineTo(slot.x + half, slot.y - half + arm);
      context.moveTo(slot.x + half, slot.y + half - arm);
      context.lineTo(slot.x + half, slot.y + half);
      context.lineTo(slot.x + half - arm, slot.y + half);
      context.moveTo(slot.x - half + arm, slot.y + half);
      context.lineTo(slot.x - half, slot.y + half);
      context.lineTo(slot.x - half, slot.y + half - arm);
      context.moveTo(slot.x - 21, slot.y);
      context.lineTo(slot.x + 21, slot.y);
      context.moveTo(slot.x, slot.y - 21);
      context.lineTo(slot.x, slot.y + 21);
      context.stroke();
      if (!occupied && slots.length > 1) {
        context.fillStyle = towerBuildSelected
          ? "rgba(202,255,235,0.78)"
          : "rgba(202,255,235,0.32)";
        context.font = "800 7px Inter, system-ui, sans-serif";
        context.textAlign = "center";
        context.textBaseline = "middle";
        context.fillText(String(slot.index + 1), slot.x, slot.y);
      }
    });
    context.restore();
  }

  function drawRoofPlacementHint(host) {
    if (!host || host.type !== "building" || host.siteType) return;
    const width = 184;
    const x = clamp(
      host.x - width * 0.5,
      ensureLayout().navBounds.left + 8,
      ensureLayout().navBounds.right - width - 8
    );
    const y = host.y - 65;
    const occupied = host.occupiedSlots || 0;
    const capacity = host.slotCapacity || 1;
    context.save();
    context.fillStyle = host.occupied ? "rgba(34,10,13,0.94)" : "rgba(5,18,20,0.94)";
    context.beginPath();
    context.roundRect(x, y, width, 26, 7);
    context.fill();
    context.strokeStyle = host.occupied
      ? "rgba(255,126,112,0.7)"
      : "rgba(127,232,198,0.58)";
    context.lineWidth = 1.5;
    context.stroke();
    context.fillStyle = host.occupied ? "#ffd0c8" : "#d9fff0";
    context.font = "800 8px Inter, system-ui, sans-serif";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText(
      host.occupied
        ? `ROOF SLOT OCCUPIED  |  ${occupied}/${capacity}`
        : `ROOF SLOTS  |  ${occupied}/${capacity} OCCUPIED`,
      x + width * 0.5,
      y + 13
    );
    context.restore();
  }

  function drawExistingObject(item, index) {
    context.save();
    context.fillStyle = "rgba(2,7,11,0.46)";
    context.beginPath();
    context.roundRect(item.x + 10, item.y + 13, item.width, item.height, 10);
    context.fill();

    if (item.ruined || item.kind === "ruin") {
      context.fillStyle = "rgba(48,52,58,0.86)";
      traceRoundedRect(item, 8);
      context.fill();
      context.strokeStyle = "rgba(225,200,166,0.18)";
      context.lineWidth = 2;
      context.stroke();
      for (let shard = 0; shard < 8; shard += 1) {
        const angle = (shard * 2.17 + index) % (Math.PI * 2);
        const x = item.x + item.width * 0.5 + Math.cos(angle) * (18 + shard * 3);
        const y = item.y + item.height * 0.5 + Math.sin(angle) * (10 + shard * 2);
        context.fillStyle = shard % 2 ? "#6a6062" : "#4d5158";
        context.fillRect(x - 5, y - 3, 10 + shard % 4, 6 + shard % 3);
      }
      context.restore();
      return;
    }

    const side = context.createLinearGradient(item.x, item.y, item.x, item.y + item.height);
    side.addColorStop(0, item.topColor || "#526a77");
    side.addColorStop(1, item.sideColor || "#344955");
    context.fillStyle = side;
    traceRoundedRect(item, 9);
    context.fill();
    context.strokeStyle = item.buildable ? "rgba(131,226,190,0.54)" : "rgba(212,225,230,0.16)";
    context.lineWidth = item.buildable ? 3 : 2;
    context.stroke();

    context.fillStyle = "rgba(12,24,30,0.48)";
    context.beginPath();
    context.roundRect(item.x + 10, item.y + 10, item.width - 20, item.height - 20, 6);
    context.fill();
    context.strokeStyle = "rgba(194,224,226,0.12)";
    context.lineWidth = 1;
    for (let line = 1; line < 4; line += 1) {
      const y = item.y + item.height * line / 4;
      context.beginPath();
      context.moveTo(item.x + 12, y);
      context.lineTo(item.x + item.width - 12, y);
      context.stroke();
    }

    if (item.buildable) {
      drawRoofSlots(item);
      if (item.label && !item.siteType) {
        context.fillStyle = "rgba(199,255,231,0.74)";
        context.font = "800 7px Inter, system-ui, sans-serif";
        context.textAlign = "center";
        context.textBaseline = "middle";
        context.fillText(
          item.label,
          item.x + item.width * 0.5,
          item.y + 9
        );
      }
    }
    drawSpecialSiteDetails(item, index);
    context.restore();
  }

  function drawRubble(rubble) {
    const target = rubbleHull(rubble);
    context.save();
    context.fillStyle = "rgba(22,27,31,0.55)";
    traceRoundedRect(target, 7);
    context.fill();
    context.strokeStyle = "rgba(221,179,128,0.18)";
    context.lineWidth = 2;
    context.stroke();
    for (let shard = 0; shard < 13; shard += 1) {
      const angle = (rubble.seed * 0.001 + shard * 2.399) % (Math.PI * 2);
      const radius = 7 + ((rubble.seed >> (shard % 16)) & 15) * 1.4;
      const x = rubble.x + Math.cos(angle) * radius;
      const y = rubble.y + Math.sin(angle) * radius * 0.72;
      context.save();
      context.translate(x, y);
      context.rotate(angle + shard);
      context.fillStyle = shard % 3 === 0 ? "#82645a" : shard % 2 ? "#596069" : "#3d4850";
      context.fillRect(-5, -3, 10 + shard % 6, 6 + shard % 3);
      context.restore();
    }
    context.fillStyle = "rgba(242,188,100,0.72)";
    context.font = "800 8px Inter, system-ui, sans-serif";
    context.textAlign = "center";
    context.fillText("RUINS", rubble.x, rubble.y + 3);
    context.restore();
  }

  function drawPlatformCracks(platform, intensity) {
    const seed = hashString(platform.id);
    context.save();
    context.translate(platform.x, platform.y);
    context.strokeStyle = intensity > 0.65 ? "rgba(255,158,113,0.72)" : "rgba(23,31,36,0.72)";
    context.lineWidth = 1.4 + intensity * 1.5;
    const cracks = intensity > 0.65 ? 7 : 3;
    for (let index = 0; index < cracks; index += 1) {
      const angle = ((seed >> (index % 20)) * 0.011 + index * 1.73) % (Math.PI * 2);
      const length = 12 + ((seed >> ((index + 5) % 20)) & 15);
      const startRadius = 5 + (index % 3) * 4;
      context.beginPath();
      context.moveTo(Math.cos(angle) * startRadius, Math.sin(angle) * startRadius);
      context.lineTo(Math.cos(angle + 0.18) * length * 0.55, Math.sin(angle + 0.18) * length * 0.55);
      context.lineTo(Math.cos(angle - 0.12) * length, Math.sin(angle - 0.12) * length);
      context.stroke();
    }
    context.restore();
  }

  function drawPlatform(platform) {
    const stage = platformStage(platform);
    const ratio = clamp(platform.hp / platform.maxHp, 0, 1);
    const pulse = 0.5 + 0.5 * Math.sin(performance.now() * 0.014 + platform.x);
    const target = platformHull(platform);
    context.save();
    context.fillStyle = "rgba(2,7,12,0.5)";
    context.beginPath();
    context.roundRect(target.x + 7, target.y + 10, target.width, target.height, 9);
    context.fill();

    const shell = context.createLinearGradient(target.x, target.y, target.x + target.width, target.y + target.height);
    shell.addColorStop(0, stage === "critical" ? "#70504f" : stage === "damaged" ? "#556066" : "#667a80");
    shell.addColorStop(0.48, stage === "critical" ? "#3d383d" : "#3c4e56");
    shell.addColorStop(1, "#202b31");
    context.fillStyle = shell;
    traceRoundedRect(target, 9);
    context.fill();
    context.strokeStyle = stage === "critical"
      ? `rgba(255,111,93,${0.58 + pulse * 0.34})`
      : stage === "damaged"
        ? "rgba(245,186,112,0.54)"
        : "rgba(151,232,205,0.52)";
    context.lineWidth = stage === "critical" ? 3.5 : 2.5;
    context.stroke();

    const inset = { x: target.x + 7, y: target.y + 7, width: target.width - 14, height: target.height - 14 };
    context.fillStyle = "rgba(14,26,31,0.72)";
    traceRoundedRect(inset, 6);
    context.fill();
    context.strokeStyle = "rgba(204,236,228,0.13)";
    context.lineWidth = 1;
    context.stroke();

    context.strokeStyle = "rgba(133,231,199,0.18)";
    context.lineWidth = 1.2;
    context.beginPath();
    if (expandedPlatformEnabled()) {
      [-22, 22].forEach(offset => {
        context.moveTo(platform.x + offset - 15, platform.y);
        context.lineTo(platform.x + offset + 15, platform.y);
        context.moveTo(platform.x + offset, platform.y - 15);
        context.lineTo(platform.x + offset, platform.y + 15);
      });
      context.moveTo(platform.x, platform.y - 26);
      context.lineTo(platform.x, platform.y + 26);
    } else {
      context.moveTo(platform.x - 23, platform.y);
      context.lineTo(platform.x + 23, platform.y);
      context.moveTo(platform.x, platform.y - 23);
      context.lineTo(platform.x, platform.y + 23);
    }
    context.stroke();

    if ((platform.maxShield || 0) > 0 && (platform.shield || 0) > 0) {
      const shieldRatio = clamp(platform.shield / platform.maxShield, 0, 1);
      context.strokeStyle = `rgba(112,224,255,${0.24 + shieldRatio * 0.42})`;
      context.lineWidth = 2.2;
      context.beginPath();
      context.ellipse(platform.x, platform.y, target.width * 0.54, target.height * 0.56, 0, 0, Math.PI * 2);
      context.stroke();
    }

    if (stage === "damaged") drawPlatformCracks(platform, 0.48);
    if (stage === "critical") {
      drawPlatformCracks(platform, 0.92);
      for (let spark = 0; spark < 3; spark += 1) {
        const angle = performance.now() * 0.009 + spark * 2.1 + platform.x;
        context.strokeStyle = `rgba(255,194,105,${0.28 + pulse * 0.5})`;
        context.lineWidth = 2;
        context.beginPath();
        context.moveTo(platform.x + Math.cos(angle) * 18, platform.y + Math.sin(angle) * 18);
        context.lineTo(platform.x + Math.cos(angle) * 31, platform.y + Math.sin(angle) * 31);
        context.stroke();
      }
    }

    if (stage !== "intact" || platform.pressure > PRESSURE_THRESHOLD) {
      const barX = platform.x - 30;
      const barY = platform.y - 48;
      context.fillStyle = "rgba(5,9,13,0.9)";
      context.beginPath();
      context.roundRect(barX, barY, 60, 8, 3);
      context.fill();
      context.fillStyle = stage === "critical" ? "#ff735f" : stage === "damaged" ? "#e8ad62" : "#79d8b9";
      context.fillRect(barX + 2, barY + 2, 56 * ratio, 4);
      context.fillStyle = "rgba(238,246,242,0.9)";
      context.font = "800 7px Inter, system-ui, sans-serif";
      context.textAlign = "center";
      context.fillText(`${stageLabel(platform)}  P ${platform.pressure.toFixed(0)}`, platform.x, barY - 5);
    }
    context.restore();
  }

  function tracePolyline(points) {
    context.beginPath();
    points.forEach((point, index) => {
      if (index === 0) context.moveTo(point.x, point.y);
      else context.lineTo(point.x, point.y);
    });
  }

  function harborGateTutorialLearned() {
    return Boolean(
      profile?.tutorials?.fourPlatformGateLearned
      || Number(profile?.completedMaps || 0) > 0
    );
  }

  function harborGateTutorialVisible() {
    return currentMap()?.id === "harbor"
      && state.runMode === "campaign"
      && !harborGateTutorialLearned();
  }

  function updateHarborGateTutorial() {
    if (!harborGateTutorialVisible() || siege.freePlatforms > 0) return false;
    profile.tutorials = {
      ...(profile.tutorials || {}),
      fourPlatformGateLearned: true
    };
    saveProfile();
    pushBattleLog("Platform tutorial", "GATE LESSON COMPLETE", "core");
    return true;
  }

  function drawHarborFloor(layout) {
    const pulse = 0.5 + 0.5 * Math.sin(performance.now() * 0.0022);
    context.save();

    const basin = context.createLinearGradient(
      layout.navBounds.left,
      390,
      layout.base.x,
      390
    );
    basin.addColorStop(0, `rgba(101,205,198,${0.052 + pulse * 0.018})`);
    basin.addColorStop(0.58, "rgba(96,151,164,0.03)");
    basin.addColorStop(1, "rgba(0,0,0,0)");
    context.fillStyle = basin;
    context.beginPath();
    context.moveTo(layout.navBounds.left, 82);
    context.bezierCurveTo(260, 100, 610, 185, 930, 268);
    context.lineTo(1180, 300);
    context.lineTo(1180, 500);
    context.bezierCurveTo(820, 585, 360, 704, layout.navBounds.left, 698);
    context.closePath();
    context.fill();

    if (harborGateTutorialVisible()) {
      context.fillStyle = "rgba(4,12,16,0.88)";
      context.beginPath();
      context.roundRect(HARBOR_GATE_X - 77, 370, 154, 25, 7);
      context.fill();
      context.strokeStyle = "rgba(133,231,199,0.3)";
      context.stroke();
      context.fillStyle = "rgba(187,240,222,0.82)";
      context.font = "900 8px Inter, system-ui, sans-serif";
      context.textAlign = "center";
      context.textBaseline = "middle";
      context.fillText("4-PLATFORM GATE", HARBOR_GATE_X, 383);

      HARBOR_GATE_CENTERS.forEach((centerY, index) => {
        context.fillStyle = `rgba(91,207,171,${0.018 + pulse * 0.014})`;
        context.strokeStyle = `rgba(139,231,201,${0.13 + pulse * 0.06})`;
        context.lineWidth = 1.5;
        context.beginPath();
        context.roundRect(
          HARBOR_GATE_X - 36,
          centerY - 36,
          PLATFORM_HULL,
          PLATFORM_HULL,
          8
        );
        context.fill();
        context.stroke();
        context.fillStyle = "rgba(190,237,221,0.34)";
        context.font = "800 7px Inter, system-ui, sans-serif";
        context.fillText(`${index + 1}`, HARBOR_GATE_X, centerY);
      });
    }

    context.fillStyle = "rgba(211,228,224,0.58)";
    context.font = "800 8px Inter, system-ui, sans-serif";
    context.fillText("FLOODED CARGO BASIN", 660, 338);
    context.restore();
  }

  function drawTwinFaultFloor(layout) {
    const pulse = 0.5 + 0.5 * Math.sin(performance.now() * 0.0023);
    const fronts = [
      {
        y: 220,
        color: `rgba(98,204,228,${0.045 + pulse * 0.018})`,
        line: "rgba(116,220,239,0.16)",
        label: "UPPER BREACH"
      },
      {
        y: 550,
        color: `rgba(219,133,188,${0.04 + pulse * 0.016})`,
        line: "rgba(228,153,202,0.15)",
        label: "LOWER BREACH"
      }
    ];
    context.save();
    fronts.forEach((front, index) => {
      const gradient = context.createLinearGradient(layout.navBounds.left, front.y, 1120, 380);
      gradient.addColorStop(0, front.color);
      gradient.addColorStop(0.72, front.color);
      gradient.addColorStop(1, "rgba(0,0,0,0)");
      context.fillStyle = gradient;
      context.beginPath();
      context.moveTo(layout.navBounds.left, front.y - 94);
      context.bezierCurveTo(210, front.y - 84, 520, front.y + (index === 0 ? 8 : -8), 900, 380);
      context.bezierCurveTo(650, front.y + (index === 0 ? 82 : -82), 240, front.y + 92, layout.navBounds.left, front.y + 94);
      context.closePath();
      context.fill();

      context.fillStyle = "rgba(5,12,17,0.8)";
      context.beginPath();
      context.roundRect(-130, front.y - 17, 116, 24, 6);
      context.fill();
      context.strokeStyle = front.line;
      context.stroke();
      context.fillStyle = index === 0 ? "#8de6f3" : "#e6a7ce";
      context.font = "900 8px Inter, system-ui, sans-serif";
      context.textAlign = "center";
      context.textBaseline = "middle";
      context.fillText(front.label, -72, front.y - 5);
    });

    const basin = context.createRadialGradient(920, 380, 18, 920, 380, 290);
    basin.addColorStop(0, `rgba(191,172,255,${0.075 + pulse * 0.025})`);
    basin.addColorStop(0.58, "rgba(94,153,181,0.025)");
    basin.addColorStop(1, "rgba(0,0,0,0)");
    context.fillStyle = basin;
    context.beginPath();
    context.ellipse(930, 380, 300, 205, 0, 0, Math.PI * 2);
    context.fill();

    context.fillStyle = "rgba(224,218,247,0.66)";
    context.font = "900 8px Inter, system-ui, sans-serif";
    context.textAlign = "center";
    context.fillText("SHARED REACTOR BASIN", 930, 262);

    context.strokeStyle = "rgba(122,78,94,0.22)";
    context.lineWidth = 2;
    for (let crack = 0; crack < 3; crack += 1) {
      const x = 310 + crack * 170;
      context.beginPath();
      context.moveTo(x, 370);
      context.lineTo(x + 27, 351 + (crack % 2) * 12);
      context.lineTo(x + 51, 389 - (crack % 3) * 8);
      context.stroke();
    }
    context.restore();
  }

  function drawOrbitalRuptureFloor(layout) {
    const pulse = 0.5 + 0.5 * Math.sin(performance.now() * 0.0026);
    const decks = [
      {
        y: -36,
        height: 286,
        color: "rgba(65,128,161,0.115)",
        edge: "rgba(111,210,246,0.25)",
        label: "SERVICE DECK"
      },
      {
        y: 480,
        height: 280,
        color: "rgba(116,91,127,0.105)",
        edge: "rgba(219,161,218,0.22)",
        label: "FREIGHT DECK"
      }
    ];

    context.save();
    decks.forEach((deck, deckIndex) => {
      const gradient = context.createLinearGradient(
        layout.navBounds.left,
        deck.y,
        layout.navBounds.right,
        deck.y + deck.height
      );
      gradient.addColorStop(0, deck.color);
      gradient.addColorStop(0.65, deck.color);
      gradient.addColorStop(1, "rgba(10,22,31,0.025)");
      context.fillStyle = gradient;
      context.fillRect(
        layout.navBounds.left,
        deck.y,
        layout.navBounds.right - layout.navBounds.left,
        deck.height
      );

      context.strokeStyle = deck.edge;
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(layout.navBounds.left, deckIndex === 0 ? deck.y + deck.height : deck.y);
      context.lineTo(layout.navBounds.right, deckIndex === 0 ? deck.y + deck.height : deck.y);
      context.stroke();

      context.strokeStyle = "rgba(185,225,237,0.055)";
      context.lineWidth = 1;
      for (let x = layout.navBounds.left + 54; x < layout.navBounds.right; x += 184) {
        context.beginPath();
        context.moveTo(x, deck.y + 12);
        context.lineTo(x, deck.y + deck.height - 12);
        context.stroke();
      }

      context.fillStyle = "rgba(4,12,18,0.84)";
      context.beginPath();
      context.roundRect(-158, deckIndex === 0 ? 168 : 636, 132, 25, 7);
      context.fill();
      context.strokeStyle = deck.edge;
      context.stroke();
      context.fillStyle = deckIndex === 0 ? "#8ee4f5" : "#e2b4df";
      context.font = "900 8px Inter, system-ui, sans-serif";
      context.textAlign = "center";
      context.textBaseline = "middle";
      context.fillText(deck.label, -92, deckIndex === 0 ? 180 : 648);
    });

    const merge = context.createRadialGradient(1140, 390, 20, 1140, 390, 230);
    merge.addColorStop(0, `rgba(156,192,255,${0.09 + pulse * 0.025})`);
    merge.addColorStop(0.62, "rgba(78,147,185,0.028)");
    merge.addColorStop(1, "rgba(0,0,0,0)");
    context.fillStyle = merge;
    context.beginPath();
    context.ellipse(1140, 390, 250, 165, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = "rgba(206,231,244,0.64)";
    context.font = "900 8px Inter, system-ui, sans-serif";
    context.textAlign = "center";
    context.fillText("POWER MERGE", 1140, 276);

    context.restore();
  }

  function drawCryoDivideFloor(layout) {
    const pulse = 0.5 + 0.5 * Math.sin(performance.now() * 0.0024);
    context.save();

    const frost = context.createLinearGradient(
      layout.navBounds.left,
      layout.navBounds.top,
      layout.navBounds.right,
      layout.navBounds.bottom
    );
    frost.addColorStop(0, "rgba(121,188,211,0.12)");
    frost.addColorStop(0.5, "rgba(87,137,160,0.055)");
    frost.addColorStop(1, "rgba(38,76,96,0.025)");
    context.fillStyle = frost;
    context.fillRect(
      layout.navBounds.left,
      layout.navBounds.top,
      layout.navBounds.right - layout.navBounds.left,
      layout.navBounds.bottom - layout.navBounds.top
    );

    context.strokeStyle = "rgba(196,238,248,0.085)";
    context.lineWidth = 1.2;
    for (let x = layout.navBounds.left + 55; x < layout.navBounds.right; x += 150) {
      context.beginPath();
      context.moveTo(x, layout.navBounds.top + 28);
      context.lineTo(x + 38, layout.navBounds.bottom - 28);
      context.stroke();
    }

    const lakeGlow = context.createRadialGradient(660, 410, 38, 660, 410, 270);
    lakeGlow.addColorStop(0, `rgba(83,205,237,${0.08 + pulse * 0.025})`);
    lakeGlow.addColorStop(0.55, "rgba(77,156,185,0.035)");
    lakeGlow.addColorStop(1, "rgba(0,0,0,0)");
    context.fillStyle = lakeGlow;
    context.beginPath();
    context.ellipse(660, 410, 330, 245, 0, 0, Math.PI * 2);
    context.fill();

    context.fillStyle = "rgba(4,14,20,0.82)";
    context.beginPath();
    context.roundRect(560, 273, 200, 24, 7);
    context.fill();
    context.strokeStyle = "rgba(151,222,239,0.24)";
    context.lineWidth = 1.4;
    context.stroke();
    context.fillStyle = "rgba(206,240,247,0.76)";
    context.font = "900 8px Inter, system-ui, sans-serif";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText("THERMAL DIVIDE", 660, 285);

    context.restore();
  }

  function drawRefineryDeltaFloor(layout) {
    const pulse = 0.5 + 0.5 * Math.sin(performance.now() * 0.0018);
    context.save();

    const infection = context.createRadialGradient(640, 380, 50, 640, 380, 560);
    infection.addColorStop(0, `rgba(79,170,108,${0.052 + pulse * 0.018})`);
    infection.addColorStop(0.52, "rgba(71,112,92,0.026)");
    infection.addColorStop(1, "rgba(0,0,0,0)");
    context.fillStyle = infection;
    context.fillRect(
      layout.navBounds.left,
      layout.navBounds.top,
      layout.navBounds.right - layout.navBounds.left,
      layout.navBounds.bottom - layout.navBounds.top
    );

    [
      { y: 55, color: "rgba(115,204,163,0.13)" },
      { y: 705, color: "rgba(167,190,118,0.1)" }
    ].forEach((pipe, index) => {
      context.strokeStyle = "rgba(9,18,17,0.68)";
      context.lineWidth = 12;
      context.beginPath();
      context.moveTo(layout.navBounds.left + 40, pipe.y);
      context.lineTo(layout.navBounds.right - 40, pipe.y);
      context.stroke();
      context.strokeStyle = pipe.color;
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(layout.navBounds.left + 40, pipe.y - 1 + index * 2);
      context.lineTo(layout.navBounds.right - 40, pipe.y - 1 + index * 2);
      context.stroke();
    });

    context.fillStyle = "rgba(195,228,207,0.48)";
    context.font = "900 8px Inter, system-ui, sans-serif";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText("LIVING REFINERY DELTA", 650, 490);
    context.restore();
  }

  function drawDistrictBlackoutFloor(layout) {
    const pulse = 0.5 + 0.5 * Math.sin(performance.now() * 0.0019);
    context.save();

    const cityGlow = context.createLinearGradient(
      layout.navBounds.left,
      layout.navBounds.top,
      layout.navBounds.right,
      layout.navBounds.bottom
    );
    cityGlow.addColorStop(0, "rgba(91,118,132,0.08)");
    cityGlow.addColorStop(0.55, "rgba(91,76,92,0.035)");
    cityGlow.addColorStop(1, "rgba(0,0,0,0)");
    context.fillStyle = cityGlow;
    context.fillRect(
      layout.navBounds.left,
      layout.navBounds.top,
      layout.navBounds.right - layout.navBounds.left,
      layout.navBounds.bottom - layout.navBounds.top
    );

    context.strokeStyle = "rgba(142,178,190,0.065)";
    context.lineWidth = 1;
    for (let x = layout.navBounds.left + 70; x < layout.navBounds.right; x += 160) {
      context.beginPath();
      context.moveTo(x, layout.navBounds.top + 24);
      context.lineTo(x, layout.navBounds.bottom - 24);
      context.stroke();
    }
    for (let y = layout.navBounds.top + 60; y < layout.navBounds.bottom; y += 140) {
      context.beginPath();
      context.moveTo(layout.navBounds.left + 24, y);
      context.lineTo(layout.navBounds.right - 24, y);
      context.stroke();
    }

    const cityRoads = [
      [
        { x: layout.navBounds.left - 40, y: 445 },
        { x: 190, y: 430 },
        { x: 590, y: 520 },
        { x: 1080, y: 500 },
        { x: layout.navBounds.right + 40, y: 430 }
      ],
      [
        { x: -120, y: layout.navBounds.bottom + 40 },
        { x: 220, y: 760 },
        { x: 520, y: 570 },
        { x: 900, y: 320 },
        { x: 1270, y: 110 },
        { x: 1540, y: layout.navBounds.top - 40 }
      ]
    ];
    const traceCityRoad = points => {
      context.beginPath();
      points.forEach((point, index) => {
        if (index === 0) context.moveTo(point.x, point.y);
        else context.lineTo(point.x, point.y);
      });
    };
    cityRoads.forEach((road, index) => {
      context.lineCap = "round";
      context.lineJoin = "round";
      context.strokeStyle = "rgba(6,11,15,0.34)";
      context.lineWidth = index === 0 ? 118 : 92;
      traceCityRoad(road);
      context.stroke();
      context.strokeStyle = index === 0
        ? "rgba(40,49,55,0.62)"
        : "rgba(35,43,49,0.56)";
      context.lineWidth = index === 0 ? 96 : 72;
      traceCityRoad(road);
      context.stroke();
      context.strokeStyle = "rgba(169,154,136,0.12)";
      context.lineWidth = 2;
      traceCityRoad(road);
      context.stroke();
    });

    for (let crack = 0; crack < 18; crack += 1) {
      const x = -180 + crack * 112;
      const y = 420 + ((crack * 47) % 96);
      context.strokeStyle = crack % 3 === 0
        ? "rgba(230,157,104,0.13)"
        : "rgba(171,189,194,0.08)";
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(x, y);
      context.lineTo(x + 18 + crack % 4 * 7, y - 7 + crack % 3 * 8);
      context.lineTo(x + 31 + crack % 5 * 5, y + 4);
      context.stroke();
    }

    const junction = context.createRadialGradient(800, 430, 40, 800, 430, 440);
    junction.addColorStop(0, `rgba(238,153,101,${0.07 + pulse * 0.02})`);
    junction.addColorStop(0.58, "rgba(114,94,112,0.025)");
    junction.addColorStop(1, "rgba(0,0,0,0)");
    context.fillStyle = junction;
    context.beginPath();
    context.ellipse(800, 430, 470, 330, 0, 0, Math.PI * 2);
    context.fill();

    context.fillStyle = "rgba(5,12,16,0.84)";
    context.beginPath();
    context.roundRect(715, 535, 170, 24, 7);
    context.fill();
    context.strokeStyle = "rgba(223,158,116,0.24)";
    context.stroke();
    context.fillStyle = "rgba(226,211,205,0.72)";
    context.font = "900 8px Inter, system-ui, sans-serif";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText("RUINED MEGACITY", 800, 547);
    context.restore();
  }

  function drawMotherBasinFloor(layout) {
    const pulse = 0.5 + 0.5 * Math.sin(performance.now() * 0.0021);
    const center = { x: 704, y: 404 };
    const nests = globalThis.__bioCorePass83?.nestTemplates || [];
    context.save();

    const tissue = context.createRadialGradient(
      center.x,
      center.y,
      40,
      center.x,
      center.y,
      650
    );
    tissue.addColorStop(0, `rgba(165,56,105,${0.13 + pulse * 0.025})`);
    tissue.addColorStop(0.45, "rgba(102,43,82,0.055)");
    tissue.addColorStop(1, "rgba(25,16,29,0)");
    context.fillStyle = tissue;
    context.fillRect(
      layout.navBounds.left,
      layout.navBounds.top,
      layout.navBounds.right - layout.navBounds.left,
      layout.navBounds.bottom - layout.navBounds.top
    );

    nests.forEach((nest, index) => {
      const destroyed = Boolean(
        state.motherNest83?.nests?.find(item => item.id === nest.id)?.destroyed
      );
      context.strokeStyle = destroyed
        ? "rgba(101,213,167,0.055)"
        : `rgba(213,79,133,${0.1 + pulse * 0.035})`;
      context.lineWidth = destroyed ? 2 : 5;
      context.beginPath();
      context.moveTo(center.x, center.y);
      const bendX = (center.x + nest.x) * 0.5 + (index % 2 ? 28 : -28);
      const bendY = (center.y + nest.y) * 0.5 + (index < 2 ? -18 : 18);
      context.quadraticCurveTo(bendX, bendY, nest.x, nest.y);
      context.stroke();
    });

    context.strokeStyle = "rgba(224,111,154,0.13)";
    context.lineWidth = 2;
    context.beginPath();
    context.ellipse(center.x, center.y, 210, 155, 0, 0, Math.PI * 2);
    context.stroke();
    context.beginPath();
    context.ellipse(center.x, center.y, 310, 225, 0, 0, Math.PI * 2);
    context.stroke();

    context.fillStyle = "rgba(235,205,219,0.6)";
    context.font = "900 8px Inter, system-ui, sans-serif";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText("BROOD BASIN", center.x, 535);
    context.restore();
  }

  function drawTriuneContainmentFloor(layout) {
    const pulse = 0.5 + 0.5 * Math.sin(performance.now() * 0.0024);
    const center = layout.base;
    const active = new Set(
      state.runningWave ? state.reactorRing88?.activeEntrances || [] : []
    );
    const sectorPoints = [
      { x: -170, y: 190 },
      { x: 1460, y: 650 },
      { x: -170, y: 650 },
      { x: 1460, y: 190 }
    ];
    context.save();

    sectorPoints.forEach((point, index) => {
      const gradient = context.createLinearGradient(point.x, point.y, center.x, center.y);
      const engaged = active.has(index);
      gradient.addColorStop(
        0,
        engaged
          ? `rgba(255,157,89,${0.11 + pulse * 0.05})`
          : "rgba(87,151,189,0.045)"
      );
      gradient.addColorStop(1, "rgba(0,0,0,0)");
      context.fillStyle = gradient;
      context.beginPath();
      context.moveTo(center.x, center.y);
      context.lineTo(point.x - 170, point.y);
      context.lineTo(point.x + 170, point.y);
      context.closePath();
      context.fill();
    });

    [
      { radiusX: 330, radiusY: 255, alpha: 0.16, width: 4 },
      { radiusX: 245, radiusY: 185, alpha: 0.12, width: 3 },
      { radiusX: 155, radiusY: 112, alpha: 0.09, width: 2 }
    ].forEach(ring => {
      context.strokeStyle = `rgba(112,190,224,${ring.alpha})`;
      context.lineWidth = ring.width;
      context.beginPath();
      context.ellipse(
        center.x,
        center.y,
        ring.radiusX,
        ring.radiusY,
        0,
        0,
        Math.PI * 2
      );
      context.stroke();
    });

    const coreGlow = context.createRadialGradient(
      center.x,
      center.y,
      18,
      center.x,
      center.y,
      230
    );
    coreGlow.addColorStop(0, `rgba(116,211,247,${0.1 + pulse * 0.03})`);
    coreGlow.addColorStop(1, "rgba(31,91,123,0)");
    context.fillStyle = coreGlow;
    context.beginPath();
    context.arc(center.x, center.y, 240, 0, Math.PI * 2);
    context.fill();

    context.fillStyle = "rgba(5,13,19,0.86)";
    context.beginPath();
    context.roundRect(center.x - 88, center.y + 116, 176, 24, 7);
    context.fill();
    context.strokeStyle = "rgba(126,215,244,0.24)";
    context.stroke();
    context.fillStyle = "rgba(205,235,244,0.74)";
    context.font = "900 8px Inter, system-ui, sans-serif";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText("REACTOR RING", center.x, center.y + 128);
    context.restore();
  }

  function drawCryoThermalVent() {
    const center = { x: 680, y: 130 };
    const storm = state.cryoCanyon || {};
    const heat = clamp(
      typeof globalThis.__bioCorePass82?.ventHeat === "function"
        ? globalThis.__bioCorePass82.ventHeat()
        : 1 - Math.max(0, storm.ventCooldown || 0) / 20,
      0,
      1
    );
    const clearWindow = Math.max(0, storm.clearTimer || 0);
    const stormActive = Boolean(storm.active && clearWindow <= 0);
    const pulse = 0.5 + 0.5 * Math.sin(performance.now() * 0.006);
    const ready = heat >= 0.995;

    context.save();
    context.translate(center.x, center.y);
    const aura = context.createRadialGradient(0, 0, 8, 0, 0, 86 + pulse * 10);
    aura.addColorStop(
      0,
      clearWindow > 0
        ? "rgba(255,201,118,0.22)"
        : "rgba(119,221,246,0.18)"
    );
    aura.addColorStop(1, "rgba(76,183,219,0)");
    context.fillStyle = aura;
    context.beginPath();
    context.arc(0, 0, 96, 0, Math.PI * 2);
    context.fill();

    context.strokeStyle = clearWindow > 0
      ? `rgba(255,199,111,${0.55 + pulse * 0.3})`
      : ready && stormActive
        ? `rgba(255,163,76,${0.5 + pulse * 0.34})`
        : "rgba(139,226,246,0.55)";
    context.lineWidth = 3;
    context.beginPath();
    context.arc(0, 0, 27, 0, Math.PI * 2);
    context.stroke();
    context.lineWidth = 2;
    context.beginPath();
    context.arc(0, 0, 41, performance.now() * 0.0012, performance.now() * 0.0012 + Math.PI * 1.45);
    context.stroke();

    context.fillStyle = clearWindow > 0 ? "#ffd398" : "#bcefff";
    context.shadowColor = clearWindow > 0 ? "rgba(255,178,85,0.92)" : "rgba(91,216,255,0.9)";
    context.shadowBlur = 18;
    context.beginPath();
    context.arc(0, 0, 9 + pulse * 2, 0, Math.PI * 2);
    context.fill();
    context.shadowBlur = 0;
    context.restore();

    const panelX = center.x - 88;
    const panelY = 202;
    context.save();
    context.fillStyle = "rgba(5,17,24,0.92)";
    context.beginPath();
    context.roundRect(panelX, panelY, 176, 42, 8);
    context.fill();
    context.strokeStyle = clearWindow > 0
      ? "rgba(255,199,111,0.58)"
      : "rgba(128,213,236,0.46)";
    context.lineWidth = 1.5;
    context.stroke();
    context.fillStyle = "rgba(221,243,249,0.9)";
    context.font = "800 8px Inter, system-ui, sans-serif";
    context.textAlign = "left";
    context.textBaseline = "middle";
    context.fillText(`THERMAL VENT  ${Math.round(heat * 100)}%`, panelX + 10, panelY + 13);
    context.textAlign = "right";
    context.fillStyle = clearWindow > 0 || ready ? "#ffd69e" : "#a9ddec";
    context.fillText(
      clearWindow > 0
        ? `CLEAR ${Math.ceil(clearWindow)}s`
        : stormActive && ready
          ? "PURGE READY"
          : stormActive
            ? "HEATING"
            : "STANDBY",
      panelX + 166,
      panelY + 13
    );
    context.fillStyle = "rgba(255,255,255,0.09)";
    context.beginPath();
    context.roundRect(panelX + 10, panelY + 26, 156, 7, 3.5);
    context.fill();
    if (heat > 0) {
      const bar = context.createLinearGradient(panelX + 10, 0, panelX + 166, 0);
      bar.addColorStop(0, "#62cbe7");
      bar.addColorStop(0.62, "#f2c16b");
      bar.addColorStop(1, "#ff8451");
      context.fillStyle = bar;
      context.beginPath();
      context.roundRect(panelX + 10, panelY + 26, 156 * heat, 7, 3.5);
      context.fill();
    }
    context.restore();
  }

  function drawOrbitalRelay() {
    const antenna = state.orbitalHighwayAntenna || {
      restored: false,
      enabled: false
    };
    const active = Boolean(antenna.restored && antenna.enabled && state.coins > 0);
    const pulse = 0.5 + 0.5 * Math.sin(performance.now() * 0.006);
    const selected = state.selectedMapStructure?.id === "orbitalAntenna";
    const center = { x: 606, y: 136 };

    context.save();
    context.translate(center.x, center.y);
    if (active) {
      const scan = context.createRadialGradient(0, 0, 8, 0, 0, 112 + pulse * 14);
      scan.addColorStop(0, "rgba(117,225,255,0.2)");
      scan.addColorStop(0.58, "rgba(89,193,255,0.065)");
      scan.addColorStop(1, "rgba(89,193,255,0)");
      context.fillStyle = scan;
      context.beginPath();
      context.arc(0, 0, 124, 0, Math.PI * 2);
      context.fill();
    }

    context.fillStyle = "#1b2b36";
    context.beginPath();
    context.roundRect(-30, -6, 60, 38, 10);
    context.fill();
    context.strokeStyle = selected
      ? "rgba(192,242,255,0.92)"
      : active
        ? "rgba(126,229,255,0.72)"
        : "rgba(143,171,184,0.36)";
    context.lineWidth = selected ? 3 : 2;
    context.stroke();

    context.strokeStyle = antenna.restored ? "#c9edf7" : "#737d83";
    context.lineWidth = 4;
    context.beginPath();
    context.moveTo(0, 2);
    context.lineTo(0, -44);
    context.stroke();
    context.lineWidth = 3;
    context.beginPath();
    context.arc(0, -40, 26, Math.PI * 1.12, Math.PI * 1.88);
    context.stroke();
    context.beginPath();
    context.arc(0, -40, 16, Math.PI * 1.16, Math.PI * 1.84);
    context.stroke();

    context.fillStyle = active
      ? `rgba(145,238,255,${0.72 + pulse * 0.24})`
      : antenna.restored
        ? "#79cfe8"
        : "#7f8588";
    context.shadowColor = active ? "rgba(104,224,255,0.9)" : "transparent";
    context.shadowBlur = active ? 18 : 0;
    context.beginPath();
    context.arc(0, -40, 6, 0, Math.PI * 2);
    context.fill();
    context.shadowBlur = 0;

    if (!antenna.restored) {
      context.strokeStyle = "rgba(235,104,102,0.82)";
      context.lineWidth = 2.3;
      context.beginPath();
      context.moveTo(-19, -56);
      context.lineTo(19, -25);
      context.moveTo(-19, -25);
      context.lineTo(19, -56);
      context.stroke();
    }

    context.fillStyle = "rgba(4,12,18,0.94)";
    context.beginPath();
    context.roundRect(-72, 39, 144, 26, 7);
    context.fill();
    context.strokeStyle = active
      ? "rgba(126,229,255,0.65)"
      : antenna.restored
        ? "rgba(114,192,222,0.4)"
        : "rgba(235,104,102,0.38)";
    context.stroke();
    context.fillStyle = "rgba(231,244,250,0.94)";
    context.font = "900 8px Inter, system-ui, sans-serif";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText(
      active ? "ANTI-AIR RELAY  ACTIVE" : antenna.restored ? "ANTI-AIR RELAY  READY" : "ANTI-AIR RELAY  OFFLINE",
      0,
      52
    );
    context.restore();
  }

  function drawSiegeMap() {
    const layout = ensureLayout();
    const theme = layout.theme;
    const bounds = currentBattleSceneBounds(120);
    const gradient = context.createLinearGradient(bounds.left, bounds.top, bounds.right, bounds.bottom);
    gradient.addColorStop(0, theme.ground0 || "#17222c");
    gradient.addColorStop(0.52, theme.ground1 || "#202a34");
    gradient.addColorStop(1, theme.ground2 || "#282732");
    context.fillStyle = gradient;
    context.fillRect(bounds.left, bounds.top, bounds.right - bounds.left, bounds.bottom - bounds.top);

    context.fillStyle = "rgba(5,11,16,0.045)";
    for (let row = 0; row < 9; row += 1) {
      for (let col = 0; col < 16; col += 1) {
        if ((row * 5 + col * 7 + layout.variant) % 7 !== 0) continue;
        context.fillRect(col * 80 + 7, row * 80 + 9, 66, 62);
      }
    }

    if (layout.id === "harbor") drawHarborFloor(layout);
    if (layout.id === "twinBreach") drawTwinFaultFloor(layout);
    if (layout.id === "orbitalHighway") drawOrbitalRuptureFloor(layout);
    if (layout.id === "cryoCanyon") drawCryoDivideFloor(layout);
    if (layout.id === "biomassRefinery") drawRefineryDeltaFloor(layout);
    if (layout.id === "shatteredDistrict") drawDistrictBlackoutFloor(layout);
    if (layout.id === "motherNest") drawMotherBasinFloor(layout);
    if (layout.id === "reactorRing") drawTriuneContainmentFloor(layout);
    if (!layout.disableDecorativeRoad && layout.decorativeRoad.length > 1) {
      context.save();
      context.strokeStyle = "rgba(19,27,34,0.55)";
      context.lineWidth = 50;
      context.lineCap = "round";
      context.lineJoin = "round";
      tracePolyline(layout.decorativeRoad);
      context.stroke();
      context.strokeStyle = "rgba(158,164,165,0.09)";
      context.lineWidth = 34;
      tracePolyline(layout.decorativeRoad);
      context.stroke();
      context.restore();
    }

    layout.terrain
      .filter(item => item.renderTerrain !== false)
      .forEach(drawTerrainObject);
    layout.objects.forEach(drawExistingObject);
    if (layout.id === "orbitalHighway") drawOrbitalRelay();
    if (layout.id === "cryoCanyon") drawCryoThermalVent();
    siege.rubble.forEach(drawRubble);
    siege.platforms.forEach(drawPlatform);
  }

  function drawSpawnZone(zone, index) {
    if (
      zone.finalBrood
      && !state.orbitalCore95?.final?.started
      && !state.orbitalCore95?.epilogue?.active
    ) {
      return;
    }
    const center = zoneCenter(zone);
    const pulse = 0.5 + 0.5 * Math.sin(performance.now() * 0.004 + index * 1.8);
    const ringFront = currentMap()?.id === "reactorRing";
    const ringActive = ringFront
      && state.runningWave
      && (state.reactorRing88?.activeEntrances || []).includes(index);
    context.save();
    const horizontal = zone.edge === "top" || zone.edge === "bottom";
    const x = horizontal ? zone.from : center.x - 24;
    const y = horizontal ? center.y - 20 : zone.from;
    const width = horizontal ? zone.to - zone.from : 48;
    const height = horizontal ? 40 : zone.to - zone.from;
    const zoneGradient = context.createLinearGradient(x, y, x + width, y + height);
    zoneGradient.addColorStop(0, "rgba(217,95,99,0)");
    zoneGradient.addColorStop(0.5, `rgba(217,95,99,${0.07 + pulse * 0.04})`);
    zoneGradient.addColorStop(1, "rgba(217,95,99,0)");
    context.fillStyle = zoneGradient;
    context.fillRect(x, y, width, height);
    const airFront = zone.id.includes("air");
    context.strokeStyle = ringActive
      ? `rgba(255,181,99,${0.58 + pulse * 0.3})`
      : airFront
        ? `rgba(118,224,255,${0.36 + pulse * 0.25})`
        : `rgba(255,135,112,${0.32 + pulse * 0.25})`;
    context.lineWidth = ringActive ? 3 : 2;
    context.setLineDash([10, 8]);
    context.beginPath();
    if (horizontal) {
      context.moveTo(zone.from, center.y);
      context.lineTo(zone.to, center.y);
    } else {
      context.moveTo(center.x, zone.from);
      context.lineTo(center.x, zone.to);
    }
    context.stroke();
    context.setLineDash([]);
    context.fillStyle = ringActive
      ? "rgba(255,218,163,0.96)"
      : airFront
        ? "rgba(164,235,255,0.9)"
        : "rgba(255,191,158,0.82)";
    context.font = "800 8px Inter, system-ui, sans-serif";
    context.textAlign = horizontal
      ? "center"
      : zone.edge === "right"
        ? "right"
        : "left";
    context.fillText(
      ringFront
        ? `${zone.label || "BREACH LOCK"} - ${ringActive ? "ACTIVE" : "STANDBY"}`
        : zone.label || (airFront ? "AIR CORRIDOR" : "HORDE FRONT"),
      horizontal
        ? center.x
        : zone.edge === "right"
          ? center.x - 72
          : center.x + 12,
      horizontal ? center.y - 12 : center.y
    );
    context.restore();
  }

  drawMap = function drawMapSiege112() {
    if (!siegeEnabled()) {
      legacy.drawMap();
      return;
    }
    if (
      currentMap()?.id === "harbor"
      || currentMap()?.id === "twinBreach"
      || currentMap()?.id === "orbitalHighway"
      || currentMap()?.id === "cryoCanyon"
      || currentMap()?.id === "biomassRefinery"
      || currentMap()?.id === "shatteredDistrict"
      || currentMap()?.id === "motherNest"
      || currentMap()?.id === "reactorRing"
    ) {
      drawSiegeMap();
      return;
    }
    legacy.drawMap();
  };

  function drawLegacyPathWithoutGuides() {
    const originalSetLineDash = context.setLineDash;
    const originalStroke = context.stroke;
    let dashedGuideActive = false;
    context.setLineDash = function setLineDashWithoutGuides(segments) {
      dashedGuideActive = Array.isArray(segments) && segments.some(length => length > 0);
      return originalSetLineDash.call(this, []);
    };
    context.stroke = function strokeWithoutGuides(...args) {
      if (dashedGuideActive) return undefined;
      return originalStroke.apply(this, args);
    };
    try {
      legacy.drawPath();
    } finally {
      context.setLineDash = originalSetLineDash;
      context.stroke = originalStroke;
      originalSetLineDash.call(context, []);
    }
  }

  drawPath = function drawPathSiege112() {
    if (!siegeEnabled()) {
      legacy.drawPath();
      return;
    }
    if (
      currentMap()?.id === "harbor"
      || currentMap()?.id === "twinBreach"
      || currentMap()?.id === "orbitalHighway"
      || currentMap()?.id === "cryoCanyon"
      || currentMap()?.id === "biomassRefinery"
      || currentMap()?.id === "shatteredDistrict"
      || currentMap()?.id === "motherNest"
      || currentMap()?.id === "reactorRing"
    ) {
      const layout = ensureLayout();
      if (layout.id === "biomassRefinery") {
        globalThis.__bioCoreBiomassVisuals?.draw?.();
      }
      if (layout.id === "motherNest") {
        const motherApi = globalThis.__bioCorePass83;
        const mother = motherApi?.ensureState?.();
        mother?.nests?.forEach(nest => motherApi.drawNestClearing?.(nest));
        mother?.nests?.forEach(nest => {
          if (!nest.destroyed && !nest.open && nest.target?.hp > 0) {
            motherApi.drawNestTarget?.(nest.target);
          }
        });
        motherApi?.drawDormant?.();
      }
      layout.spawns.forEach(drawSpawnZone);
      return;
    }
    drawLegacyPathWithoutGuides();
    const layout = ensureLayout();
    layout.terrain
      .filter(item => item.renderTerrain !== false)
      .forEach(drawTerrainObject);
    layout.objects
      .filter(item => item.buildable)
      .forEach(drawRoofSlots);
    layout.spawns.forEach(drawSpawnZone);
    siege.rubble.forEach(drawRubble);
    siege.platforms.forEach(drawPlatform);
  };

  function drawConstructionGridLines(bounds) {
    context.save();
    context.fillStyle = "rgba(80,190,155,0.018)";
    context.fillRect(bounds.left, bounds.top, bounds.right - bounds.left, bounds.bottom - bounds.top);

    for (let col = Math.floor(bounds.left / GRID); col <= Math.ceil(bounds.right / GRID); col += 1) {
      const x = col * GRID;
      const major = col % PLATFORM_CELLS === 0;
      context.strokeStyle = major ? "rgba(130,235,199,0.16)" : "rgba(130,214,192,0.055)";
      context.lineWidth = major ? 1.2 : 0.6;
      context.beginPath();
      context.moveTo(x, bounds.top);
      context.lineTo(x, bounds.bottom);
      context.stroke();
    }
    for (let row = Math.floor(bounds.top / GRID); row <= Math.ceil(bounds.bottom / GRID); row += 1) {
      const y = row * GRID;
      const major = row % PLATFORM_CELLS === 0;
      context.strokeStyle = major ? "rgba(130,235,199,0.16)" : "rgba(130,214,192,0.055)";
      context.lineWidth = major ? 1.2 : 0.6;
      context.beginPath();
      context.moveTo(bounds.left, y);
      context.lineTo(bounds.right, y);
      context.stroke();
    }
    context.restore();
  }

  function drawConstructionGrid() {
    const layout = ensureLayout();
    const bounds = currentBuildBounds();
    siege.constructionGridRenders += 1;
    drawConstructionGridLines(bounds);

    context.save();
    layout.terrain.filter(terrainCurrentlyBlocked).forEach(item => {
      context.fillStyle = "rgba(217,95,99,0.12)";
      traceTerrainShape(item);
      context.fill();
      context.strokeStyle = "rgba(255,115,102,0.22)";
      context.stroke();
    });
    const unavailable = [
      ...layout.objects.map(structurePlacementRect),
      ...spawnExclusionRects(layout),
      {
        x: layout.base.x - 86,
        y: layout.base.y - 86,
        width: 172,
        height: 172
      }
    ];
    unavailable.forEach(item => {
      context.fillStyle = "rgba(217,95,99,0.12)";
      context.fillRect(item.x, item.y, item.width, item.height);
      context.strokeStyle = "rgba(255,115,102,0.22)";
      context.strokeRect(item.x, item.y, item.width, item.height);
    });
    siege.platforms.forEach(platform => {
      const target = platformAllocation(platform);
      context.fillStyle = "rgba(99,181,212,0.13)";
      context.fillRect(target.x, target.y, target.width, target.height);
    });
    siege.rubble.forEach(rubble => {
      const target = rubbleHull(rubble);
      context.fillStyle = "rgba(235,174,103,0.13)";
      context.fillRect(target.x, target.y, target.width, target.height);
    });
    const infrastructureTowers = state.towers
      .filter(tower => towerDefinitions[tower.id]?.kind === "infrastructure");
    siege.factoryGridBlockRenders += infrastructureTowers.length;
    infrastructureTowers.forEach(tower => {
        const target = infrastructureFootprintRect(tower);
        context.fillStyle = "rgba(225,83,91,0.2)";
        context.fillRect(target.x, target.y, target.width, target.height);
        context.strokeStyle = "rgba(255,132,122,0.66)";
        context.lineWidth = 1.4;
        context.strokeRect(target.x, target.y, target.width, target.height);
        context.strokeStyle = "rgba(255,151,139,0.24)";
        context.lineWidth = 0.7;
        for (let offset = GRID; offset < FACTORY_FOOTPRINT; offset += GRID) {
          context.beginPath();
          context.moveTo(target.x + offset, target.y);
          context.lineTo(target.x + offset, target.y + target.height);
          context.moveTo(target.x, target.y + offset);
          context.lineTo(target.x + target.width, target.y + offset);
          context.stroke();
        }
      });
    context.restore();
  }

  function drawLegacyConstructionGrid() {
    const bounds = legacySceneBounds(0);
    siege.constructionGridRenders += 1;
    drawConstructionGridLines(bounds);
    context.save();
    const infrastructureTowers = state.towers
      .filter(tower => towerDefinitions[tower.id]?.kind === "infrastructure");
    siege.factoryGridBlockRenders += infrastructureTowers.length;
    infrastructureTowers.forEach(tower => {
        const target = infrastructureFootprintRect(tower);
        context.fillStyle = "rgba(225,83,91,0.2)";
        context.fillRect(target.x, target.y, target.width, target.height);
        context.strokeStyle = "rgba(255,132,122,0.68)";
        context.lineWidth = 1.4;
        context.strokeRect(target.x, target.y, target.width, target.height);
      });
    context.restore();
  }

  function drawFactoryFootprintPreview(point, definition) {
    if (!point || !definition) return;
    siege.factoryFootprintPreviewRenders += 1;
    const valid = isValidPlacement(point, definition)
      && state.coins >= towerCost(definition);
    const footprint = infrastructureFootprintRect(point);
    const left = footprint.x;
    const top = footprint.y;
    context.save();
    context.fillStyle = valid ? "rgba(100,222,181,0.08)" : "rgba(225,83,91,0.1)";
    for (let row = 0; row < FACTORY_CELLS; row += 1) {
      for (let col = 0; col < FACTORY_CELLS; col += 1) {
        context.fillRect(
          left + col * GRID + 0.7,
          top + row * GRID + 0.7,
          GRID - 1.4,
          GRID - 1.4
        );
      }
    }
    context.fillStyle = valid ? "rgba(100,222,181,0.12)" : "rgba(225,83,91,0.16)";
    context.strokeStyle = valid ? "rgba(166,255,220,0.9)" : "rgba(255,132,122,0.92)";
    context.lineWidth = 2.4;
    context.setLineDash([7, 5]);
    context.beginPath();
    context.roundRect(left, top, footprint.width, footprint.height, 7);
    context.fill();
    context.stroke();
    context.setLineDash([]);
    context.strokeStyle = valid ? "rgba(142,238,207,0.34)" : "rgba(255,151,139,0.28)";
    context.lineWidth = 0.8;
    for (let offset = GRID; offset < FACTORY_FOOTPRINT; offset += GRID) {
      context.beginPath();
      context.moveTo(left + offset, top);
      context.lineTo(left + offset, top + footprint.height);
      context.moveTo(left, top + offset);
      context.lineTo(left + footprint.width, top + offset);
      context.stroke();
    }
    context.fillStyle = valid ? "rgba(202,255,235,0.96)" : "rgba(255,203,196,0.96)";
    context.font = "900 8px Inter, system-ui, sans-serif";
    context.textAlign = "center";
    context.textBaseline = "top";
    context.fillText(
      `${FACTORY_CELLS}x${FACTORY_CELLS} FACTORY`,
      point.x,
      top + footprint.height + 7
    );
    context.restore();
  }

  function drawPlatformPreview() {
    drawConstructionGrid();
    const preview = siege.buildDrag.preview?.length
      ? siege.buildDrag.preview
      : linePreview(platformOriginFromPoint(siege.pointer), platformOriginFromPoint(siege.pointer));
    if (!preview?.length) return;

    preview.forEach((item, index) => {
      const valid = item.valid && item.affordable;
      const target = {
        x: item.centerX - PLATFORM_HULL * 0.5,
        y: item.centerY - PLATFORM_HULL * 0.5,
        width: PLATFORM_HULL,
        height: PLATFORM_HULL
      };
      context.save();
      context.fillStyle = valid ? "rgba(105,225,181,0.22)" : "rgba(225,83,91,0.24)";
      traceRoundedRect(target, 8);
      context.fill();
      context.strokeStyle = valid ? "rgba(160,255,220,0.88)" : "rgba(255,132,122,0.9)";
      context.lineWidth = 2.5;
      context.setLineDash([8, 5]);
      context.stroke();
      context.setLineDash([]);
      context.fillStyle = valid ? "#d4ffef" : "#ffd0c8";
      context.font = "900 10px Inter, system-ui, sans-serif";
      context.textAlign = "center";
      context.textBaseline = "middle";
      context.fillText(String(index + 1), item.centerX, item.centerY);
      context.restore();
    });

    const last = preview[preview.length - 1];
    const status = preview.allValid
      ? `${preview.length} PLATFORM${preview.length === 1 ? "" : "S"}  |  ${preview.totalCost === 0 ? "FREE" : `${preview.totalCost} MATERIALS`}`
      : preview.find(item => !item.valid || !item.affordable)?.reason || "BUILD BLOCKED";
    context.save();
    context.fillStyle = preview.allValid ? "rgba(7,21,20,0.92)" : "rgba(31,10,13,0.94)";
    context.beginPath();
    context.roundRect(last.centerX - 92, last.centerY - 62, 184, 26, 7);
    context.fill();
    context.strokeStyle = preview.allValid ? "rgba(118,225,188,0.6)" : "rgba(255,108,98,0.66)";
    context.stroke();
    context.fillStyle = preview.allValid ? "#caffea" : "#ffc9c0";
    context.font = "800 9px Inter, system-ui, sans-serif";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText(status, last.centerX, last.centerY - 49);
    context.restore();
  }

  drawPlacementGhost = function drawPlacementGhostSiege112() {
    if (!siegeEnabled()) {
      const legacyDefinition = towerDefinitions[state.selectedTowerId];
      if (legacyDefinition?.id === "refinery") {
        drawLegacyConstructionGrid();
        if (state.placementGhost.visible) {
          const original = {
            x: state.placementGhost.x,
            y: state.placementGhost.y
          };
          const snapped = infrastructurePoint(state.placementGhost);
          state.placementGhost.x = snapped.x;
          state.placementGhost.y = snapped.y;
          drawFactoryFootprintPreview(snapped, legacyDefinition);
          legacy.drawPlacementGhost();
          state.placementGhost.x = original.x;
          state.placementGhost.y = original.y;
          return;
        }
      }
      legacy.drawPlacementGhost();
      return;
    }
    if (state.selectedTowerId === PLATFORM_BUILD_ID) {
      drawPlatformPreview();
      return;
    }
    const selectedDefinition = towerDefinitions[state.selectedTowerId];
    if (selectedDefinition?.id === "refinery") drawConstructionGrid();
    if (!state.placementGhost.visible || !state.selectedTowerId) {
      const hoveredSite = ensureLayout().objects.find(item =>
        item.siteType && pointInRect(siege.pointer, item)
      );
      if (hoveredSite) drawSpecialSiteHoverHint(hoveredSite);
      return;
    }
    const definition = selectedDefinition;
    if (!definition) return;
    const original = { x: state.placementGhost.x, y: state.placementGhost.y };
    const host = definition.kind === "infrastructure"
      ? infrastructurePoint(state.placementGhost)
      : towerHostAt(state.placementGhost, definition);
    if (definition.id === "refinery" && host) {
      drawFactoryFootprintPreview(host, definition);
    }
    if (host) {
      state.placementGhost.x = host.x;
      state.placementGhost.y = host.y;
    }
    const originalCoins = state.coins;
    if (host?.discount > 0) state.coins += host.discount;
    legacy.drawPlacementGhost();
    state.coins = originalCoins;
    if (host?.siteType) drawSpecialSitePlacementHint(host, definition);
    else drawRoofPlacementHint(host);
    state.placementGhost.x = original.x;
    state.placementGhost.y = original.y;
  };

  fireIntervalForTower = function fireIntervalForTowerSiege112(definition, tower = null) {
    let interval = legacy.fireIntervalForTower(definition, tower);
    if (!siegeEnabled() || !tower) return interval;
    if (tower.siegePlatformId) {
      const platform = platformById(tower.siegePlatformId);
      if (platform && platformStage(platform) === "critical") interval *= 1.15;
    }
    const site = specialSiteById(tower.specialSiteId || tower.buildingId);
    if (site?.siteType === "energy" && definition?.id === "tesla") {
      interval *= ENERGY_SITE_FIRE_RATE_MULTIPLIER;
    }
    return interval;
  };

  class MinHeap {
    constructor(capacity) {
      this.indices = new Int32Array(Math.max(4, capacity + 1));
      this.values = new Float32Array(Math.max(4, capacity + 1));
      this.size = 0;
      this.lastValue = Infinity;
    }

    push(indexValue, numericValue) {
      if (this.size + 2 >= this.indices.length) {
        const nextIndices = new Int32Array(this.indices.length * 2);
        const nextValues = new Float32Array(this.values.length * 2);
        nextIndices.set(this.indices);
        nextValues.set(this.values);
        this.indices = nextIndices;
        this.values = nextValues;
      }
      let index = this.size + 1;
      this.size = index;
      while (index > 1) {
        const parent = index >> 1;
        if (this.values[parent] <= numericValue) break;
        this.indices[index] = this.indices[parent];
        this.values[index] = this.values[parent];
        index = parent;
      }
      this.indices[index] = indexValue;
      this.values[index] = numericValue;
    }

    popIndex() {
      if (this.size <= 0) return -1;
      const firstIndex = this.indices[1];
      this.lastValue = this.values[1];
      const lastIndex = this.indices[this.size];
      const lastValue = this.values[this.size];
      this.size -= 1;
      if (this.size <= 0) return firstIndex;
      let index = 1;
      while (true) {
        const left = index << 1;
        if (left > this.size) break;
        const right = left + 1;
        let child = left;
        if (right <= this.size && this.values[right] < this.values[left]) child = right;
        if (this.values[child] >= lastValue) break;
        this.indices[index] = this.indices[child];
        this.values[index] = this.values[child];
        index = child;
      }
      this.indices[index] = lastIndex;
      this.values[index] = lastValue;
      return firstIndex;
    }

    get length() {
      return this.size;
    }
  }

  function gridIndex(col, row) {
    return row * ensureLayout().gridCols + col;
  }

  function pointToCell(point) {
    const layout = ensureLayout();
    return {
      col: clamp(Math.floor((point.x - layout.navBounds.left) / GRID), 0, layout.gridCols - 1),
      row: clamp(Math.floor((point.y - layout.navBounds.top) / GRID), 0, layout.gridRows - 1)
    };
  }

  function cellCenter(col, row) {
    const layout = ensureLayout();
    return {
      x: layout.navBounds.left + col * GRID + GRID * 0.5,
      y: layout.navBounds.top + row * GRID + GRID * 0.5
    };
  }

  function flowGridShape() {
    const layout = ensureLayout();
    return {
      cols: Math.ceil((layout.navBounds.right - layout.navBounds.left) / FLOW_GRID),
      rows: Math.ceil((layout.navBounds.bottom - layout.navBounds.top) / FLOW_GRID)
    };
  }

  function flowGridIndex(col, row, columns = flowGridShape().cols) {
    return row * columns + col;
  }

  function flowPointToCell(point, field = null) {
    const layout = ensureLayout();
    const shape = field || flowGridShape();
    return {
      col: clamp(Math.floor((point.x - layout.navBounds.left) / FLOW_GRID), 0, shape.cols - 1),
      row: clamp(Math.floor((point.y - layout.navBounds.top) / FLOW_GRID), 0, shape.rows - 1)
    };
  }

  function flowCellCenter(col, row) {
    const layout = ensureLayout();
    return {
      x: layout.navBounds.left + col * FLOW_GRID + FLOW_GRID * 0.5,
      y: layout.navBounds.top + row * FLOW_GRID + FLOW_GRID * 0.5
    };
  }

  function sizeClassFor(enemy) {
    if (enemy?.boss) return "boss";
    if ((enemy?.radius || 10) >= 15 || enemy?.large) return "large";
    if ((enemy?.radius || 10) <= 10) return "small";
    return "medium";
  }

  function radiusForClass(sizeClass) {
    if (sizeClass === "boss") return 22;
    if (sizeClass === "large") return 16;
    if (sizeClass === "medium") return 12;
    return 8;
  }

  function pressureMass(enemy) {
    const sizeClass = sizeClassFor(enemy);
    if (sizeClass === "boss") return 14;
    if (sizeClass === "large") return 3.5;
    if (sizeClass === "medium") return 1;
    return 0.55;
  }

  function platformTraversalCost(platform, sizeClass) {
    if (platform?.externalAbilityObstacle || platform?.plasmaWall) return Infinity;
    const ratio = clamp(platform.hp / platform.maxHp, 0, 1);
    const healthFactor = 0.55 + ratio * 0.45;
    const baseCost = sizeClass === "boss"
      ? 3.7
      : sizeClass === "large"
        ? 4.6
        : sizeClass === "medium"
          ? 6.4
          : 9;
    return baseCost * healthFactor;
  }

  function terrainBlocksMovement(item) {
    return terrainCurrentlyBlocked(item);
  }

  function objectBlocksMovement(item) {
    return item.blockedMovement !== false
      && !item.baseAccess
      && !item.ruined
      && item.kind !== "ruin";
  }

  function flowTraversalCost(col, row, sizeClass, shape = flowGridShape()) {
    const layout = ensureLayout();
    if (col < 0 || row < 0 || col >= shape.cols || row >= shape.rows) return Infinity;
    const point = flowCellCenter(col, row);
    const padding = radiusForClass(sizeClass) * 0.72;
    if (
      point.x < layout.navBounds.left + padding
      || point.x > layout.navBounds.right - padding
      || point.y < layout.navBounds.top + padding
      || point.y > layout.navBounds.bottom - padding
    ) return Infinity;

    if (nearbyTerrain(point, padding).some(item =>
      terrainBlocksMovement(item)
      && terrainContainsPoint(item, point, padding)
    )) {
      return Infinity;
    }
    if (nearbyObjects(point, padding).some(item =>
      objectBlocksMovement(item)
      && pointInRect(point, structurePlacementRect(item), padding)
    )) {
      return Infinity;
    }

    const platform = nearbyPlatforms(point, padding).find(item => pointInRect(point, platformHull(item), padding));
    if (platform) return platformTraversalCost(platform, sizeClass);

    const rubble = nearbyRubble(point, padding).find(item => pointInRect(point, rubbleHull(item), padding * 0.35));
    if (rubble) {
      if (sizeClass === "boss") return 2.25;
      if (sizeClass === "large") return 1.9;
      if (sizeClass === "medium") return 1.48;
      return 1.18;
    }

    const softRuin = nearbyObjects(point, padding).find(item =>
      (item.ruined || item.kind === "ruin")
      && pointInRect(point, structurePlacementRect(item), padding * 0.3)
    );
    if (softRuin) {
      if (sizeClass === "boss") return 2.1;
      if (sizeClass === "large") return 1.75;
      if (sizeClass === "medium") return 1.38;
      return 1.14;
    }
    return 1;
  }

  function buildFlowField(sizeClass) {
    const startTime = performance.now();
    const layout = ensureLayout();
    const shape = flowGridShape();
    const total = shape.cols * shape.rows;
    const costs = new Float32Array(total);
    for (let row = 0; row < shape.rows; row += 1) {
      for (let col = 0; col < shape.cols; col += 1) {
        costs[flowGridIndex(col, row, shape.cols)] = flowTraversalCost(col, row, sizeClass, shape);
      }
    }
    const distances = new Float32Array(total);
    distances.fill(Infinity);
    const baseCell = flowPointToCell(layout.base, shape);
    const startIndex = flowGridIndex(baseCell.col, baseCell.row, shape.cols);
    distances[startIndex] = 0;
    const heap = new MinHeap(total);
    heap.push(startIndex, 0);

    while (heap.length) {
      const currentIndex = heap.popIndex();
      if (currentIndex < 0) break;
      const currentValue = heap.lastValue;
      if (Math.abs(currentValue - distances[currentIndex]) > 0.0001) continue;
      const currentRow = Math.floor(currentIndex / shape.cols);
      const currentCol = currentIndex - currentRow * shape.cols;
      for (const direction of NAV_DIRECTIONS) {
        const col = currentCol + direction.x;
        const row = currentRow + direction.y;
        if (col < 0 || row < 0 || col >= shape.cols || row >= shape.rows) continue;
        if (direction.x !== 0 && direction.y !== 0) {
          const horizontal = costs[flowGridIndex(currentCol + direction.x, currentRow, shape.cols)];
          const vertical = costs[flowGridIndex(currentCol, currentRow + direction.y, shape.cols)];
          if (!Number.isFinite(horizontal) || !Number.isFinite(vertical)) continue;
        }
        const index = flowGridIndex(col, row, shape.cols);
        const cost = costs[index];
        if (!Number.isFinite(cost)) continue;
        const candidate = currentValue + cost * direction.cost;
        if (candidate >= distances[index]) continue;
        distances[index] = candidate;
        heap.push(index, distances[index]);
      }
    }

    const nearObstacle = new Uint8Array(total);
    for (let row = 0; row < shape.rows; row += 1) {
      for (let col = 0; col < shape.cols; col += 1) {
        const index = flowGridIndex(col, row, shape.cols);
        if (!Number.isFinite(costs[index])) {
          nearObstacle[index] = 1;
          continue;
        }
        for (const direction of NAV_DIRECTIONS) {
          const neighborCol = col + direction.x;
          const neighborRow = row + direction.y;
          if (neighborCol < 0 || neighborRow < 0 || neighborCol >= shape.cols || neighborRow >= shape.rows) {
            nearObstacle[index] = 1;
            break;
          }
          const neighborCost = costs[flowGridIndex(neighborCol, neighborRow, shape.cols)];
          if (!Number.isFinite(neighborCost)) {
            nearObstacle[index] = 1;
            break;
          }
        }
      }
    }

    siege.lastFieldBuildMs += performance.now() - startTime;
    siege.flowRebuilds += 1;
    return {
      sizeClass,
      revision: siege.navigationRevision,
      baseCell,
      cols: shape.cols,
      rows: shape.rows,
      distances,
      costs,
      nearObstacle
    };
  }

  function ensureFlowFields(allowIncrementalWork = false, forceComplete = false) {
    if (!siegeEnabled()) return;
    const dynamicSignature = `${ensureLayout().terrain
      .filter(item => item.dynamicBiomassBlocker || item.dynamicMotherNestId)
      .map(item => terrainBlocksMovement(item) ? "1" : "0")
      .join("")}:${siege.externalObstacleRevision}`;
    if (dynamicSignature !== siege.dynamicObstacleSignature) {
      siege.dynamicObstacleSignature = dynamicSignature;
      siege.navigationDirty = true;
      siege.navigationRevision += 1;
    }
    const classes = ["small", "medium", "large", "boss"];

    if (siege.fields.size === 0) {
      siege.lastFieldBuildMs = 0;
      siege.fields.set("medium", buildFlowField("medium"));
      siege.pendingFields = null;
      siege.pendingFieldClasses = ["small", "large", "boss"];
      siege.pendingNavigationRevision = -1;
      siege.navigationDirty = false;
      if (forceComplete) {
        while (siege.pendingFieldClasses.length) {
          const sizeClass = siege.pendingFieldClasses.shift();
          siege.fields.set(sizeClass, buildFlowField(sizeClass));
        }
      }
      return;
    }

    if (siege.fields.size < classes.length && !siege.pendingFields) {
      if (!allowIncrementalWork && !forceComplete) return;
      const workCount = forceComplete ? siege.pendingFieldClasses.length : 1;
      for (let index = 0; index < workCount; index += 1) {
        const sizeClass = siege.pendingFieldClasses.shift();
        if (!sizeClass) break;
        siege.fields.set(sizeClass, buildFlowField(sizeClass));
      }
      return;
    }

    if (
      siege.navigationDirty
      || (
        siege.pendingFields
        && siege.pendingNavigationRevision !== siege.navigationRevision
      )
    ) {
      siege.pendingFields = new Map();
      siege.pendingFieldClasses = [...classes];
      siege.pendingNavigationRevision = siege.navigationRevision;
      siege.lastFieldBuildMs = 0;
      siege.navigationDirty = false;
    }

    if (!siege.pendingFieldClasses.length || (!allowIncrementalWork && !forceComplete)) return;
    const workCount = forceComplete ? siege.pendingFieldClasses.length : 1;
    for (let index = 0; index < workCount; index += 1) {
      const sizeClass = siege.pendingFieldClasses.shift();
      if (!sizeClass) break;
      siege.pendingFields.set(sizeClass, buildFlowField(sizeClass));
    }
    if (!siege.pendingFieldClasses.length && siege.pendingFields?.size === classes.length) {
      siege.fields = siege.pendingFields;
      siege.pendingFields = null;
      siege.pendingNavigationRevision = -1;
    }
  }

  function numericNoise(seed, cellIndex, directionIndex) {
    let value = (seed ^ Math.imul(cellIndex + 1, 0x9e3779b1) ^ Math.imul(directionIndex + 1, 0x85ebca6b)) >>> 0;
    value ^= value >>> 16;
    value = Math.imul(value, 0x7feb352d);
    value ^= value >>> 15;
    value = Math.imul(value, 0x846ca68b);
    value ^= value >>> 16;
    return (value >>> 0) / 4294967296;
  }

  const PATH_PROFILES = Object.freeze({
    boss: Object.freeze({ detour: 0.18, randomness: 0.08, congestion: 0.08, turn: 0.34, corridor: 0.18 }),
    brute: Object.freeze({ detour: 0.46, randomness: 0.18, congestion: 0.28, turn: 0.26, corridor: 0.54 }),
    shield: Object.freeze({ detour: 1.08, randomness: 0.52, congestion: -0.06, turn: 0.18, corridor: 1.1 }),
    spitter: Object.freeze({ detour: 1.42, randomness: 0.76, congestion: 0.92, turn: 0.12, corridor: 1.58 }),
    crawler: Object.freeze({ detour: 1.72, randomness: 0.96, congestion: 1.34, turn: 0.08, corridor: 1.9 }),
    standard: Object.freeze({ detour: 1.18, randomness: 0.62, congestion: 0.78, turn: 0.14, corridor: 1.28 })
  });

  function pathProfile(enemy) {
    if (enemy.boss || enemy.siegeSizeClass === "boss") {
      return PATH_PROFILES.boss;
    }
    if (enemy.shape === "brute" || enemy.siegeSizeClass === "large") {
      return PATH_PROFILES.brute;
    }
    if (enemy.shape === "shield") {
      return PATH_PROFILES.shield;
    }
    if (enemy.shape === "spitter" || enemy.weakensTowers) {
      return PATH_PROFILES.spitter;
    }
    if (enemy.shape === "crawler" || enemy.type === "rush") {
      return PATH_PROFILES.crawler;
    }
    return PATH_PROFILES.standard;
  }

  const personalCorridorResult = { x: 1, y: 0 };

  function personalCorridorDirection(enemy, base) {
    const startX = Number.isFinite(enemy.siegeSpawnX) ? enemy.siegeSpawnX : enemy.pos.x;
    const startY = Number.isFinite(enemy.siegeSpawnY) ? enemy.siegeSpawnY : enemy.pos.y;
    const pathX = base.x - startX;
    const pathY = base.y - startY;
    const pathLength = Math.hypot(pathX, pathY) || 1;
    const tangentX = pathX / pathLength;
    const tangentY = pathY / pathLength;
    const normalX = -tangentY;
    const normalY = tangentX;
    const progress = clamp(enemy.progress || 0, 0, 1);
    const lookAhead = clamp(progress + 90 / pathLength, 0.035, 1);
    const layout = ensureLayout();
    const crossSpan = Math.min(
      layout.navBounds.right - layout.navBounds.left,
      layout.navBounds.bottom - layout.navBounds.top
    );
    const seed = enemy.siegePathSeed || enemy.siegeSerial || 1;
    const amplitude = Math.min(430, crossSpan * (0.24 + numericNoise(seed, 7, 19) * 0.14));
    const laneBias = Number.isFinite(enemy.siegePathBias) ? enemy.siegePathBias : 0;
    const phase = numericNoise(seed, 13, 29) * Math.PI * 2;
    const envelope = Math.pow(Math.max(0, Math.sin(Math.PI * lookAhead)), 0.58);
    const organicWave = Math.sin(lookAhead * Math.PI * 2.4 + phase) * 0.32;
    const offset = amplitude * envelope * (laneBias * 0.82 + organicWave);
    const centerX = startX + pathX * lookAhead;
    const centerY = startY + pathY * lookAhead;
    const targetX = clamp(centerX + normalX * offset, layout.navBounds.left + 18, layout.navBounds.right - 18);
    const targetY = clamp(centerY + normalY * offset, layout.navBounds.top + 18, layout.navBounds.bottom - 18);
    const dx = targetX - enemy.pos.x;
    const dy = targetY - enemy.pos.y;
    const length = Math.hypot(dx, dy) || 1;
    personalCorridorResult.x = dx / length;
    personalCorridorResult.y = dy / length;
    return personalCorridorResult;
  }

  function fieldForEnemy(enemy) {
    const sizeClass = enemy.siegeSizeClass || sizeClassFor(enemy);
    return siege.fields.get(sizeClass) || siege.fields.get("medium") || siege.fields.values().next().value;
  }

  function flowDirection(enemy) {
    ensureFlowFields();
    const field = fieldForEnemy(enemy);
    const base = ensureLayout().base;
    if (!field) {
      const fallbackLength = Math.hypot(base.x - enemy.pos.x, base.y - enemy.pos.y) || 1;
      return { x: (base.x - enemy.pos.x) / fallbackLength, y: (base.y - enemy.pos.y) / fallbackLength };
    }
    const current = flowPointToCell(enemy.pos, field);
    const currentIndex = flowGridIndex(current.col, current.row, field.cols);
    const currentValue = field.distances[currentIndex] ?? Infinity;
    const profile = pathProfile(enemy);
    const corridor = personalCorridorDirection(enemy, base);
    let rawBest = Infinity;

    for (let directionIndex = 0; directionIndex < NAV_DIRECTIONS.length; directionIndex += 1) {
      const direction = NAV_DIRECTIONS[directionIndex];
      const col = current.col + direction.x;
      const row = current.row + direction.y;
      if (col < 0 || row < 0 || col >= field.cols || row >= field.rows) continue;
      const index = flowGridIndex(col, row, field.cols);
      const value = field.distances[index];
      if (!Number.isFinite(value) || value > currentValue + profile.detour) continue;
      if (direction.x !== 0 && direction.y !== 0) {
        const horizontal = field.costs[flowGridIndex(current.col + direction.x, current.row, field.cols)];
        const vertical = field.costs[flowGridIndex(current.col, current.row + direction.y, field.cols)];
        if (!Number.isFinite(horizontal) || !Number.isFinite(vertical)) continue;
      }
      rawBest = Math.min(rawBest, value);
    }

    let bestDirectionIndex = -1;
    let bestCol = 0;
    let bestRow = 0;
    let bestIndex = -1;
    let bestScore = Infinity;
    const baseDx = base.x - enemy.pos.x;
    const baseDy = base.y - enemy.pos.y;
    const baseLength = Math.hypot(baseDx, baseDy) || 1;
    const normalX = -baseDy / baseLength;
    const normalY = baseDx / baseLength;
    const previous = enemy.siegePreviousDirection;
    const laneBias = Number.isFinite(enemy.siegePathBias) ? enemy.siegePathBias : 0;
    for (let directionIndex = 0; directionIndex < NAV_DIRECTIONS.length; directionIndex += 1) {
      const direction = NAV_DIRECTIONS[directionIndex];
      const col = current.col + direction.x;
      const row = current.row + direction.y;
      if (col < 0 || row < 0 || col >= field.cols || row >= field.rows) continue;
      const index = flowGridIndex(col, row, field.cols);
      const value = field.distances[index];
      if (!Number.isFinite(value) || value > rawBest + profile.detour) continue;
      if (direction.x !== 0 && direction.y !== 0) {
        const horizontal = field.costs[flowGridIndex(current.col + direction.x, current.row, field.cols)];
        const vertical = field.costs[flowGridIndex(current.col, current.row + direction.y, field.cols)];
        if (!Number.isFinite(horizontal) || !Number.isFinite(vertical)) continue;
      }
      const density = Math.min(1.4, crowdDensityAtFlowCell(col, row) / 7);
      const turnPenalty = previous
        ? (1 - (previous.x * direction.x + previous.y * direction.y) / direction.cost) * profile.turn
        : 0;
      const lateral = (direction.x * normalX + direction.y * normalY) / direction.cost;
      const randomBias = (numericNoise(enemy.siegePathSeed || enemy.siegeSerial || 1, currentIndex, directionIndex) - 0.5) * profile.randomness;
      const corridorAlignment = (
        direction.x * corridor.x
        + direction.y * corridor.y
      ) / direction.cost;
      const score = value
        + density * profile.congestion
        + turnPenalty
        + randomBias
        + (1 - corridorAlignment) * profile.corridor
        - lateral * laneBias * 0.22;
      if (score >= bestScore) continue;
      bestScore = score;
      bestDirectionIndex = directionIndex;
      bestCol = col;
      bestRow = row;
      bestIndex = index;
    }

    if (bestDirectionIndex < 0) {
      let recovery = null;
      let recoveryValue = Infinity;
      for (let radius = 2; radius <= 7 && !recovery; radius += 1) {
        for (let offsetY = -radius; offsetY <= radius; offsetY += 1) {
          for (let offsetX = -radius; offsetX <= radius; offsetX += 1) {
            if (Math.max(Math.abs(offsetX), Math.abs(offsetY)) !== radius) continue;
            const col = current.col + offsetX;
            const row = current.row + offsetY;
            if (col < 0 || row < 0 || col >= field.cols || row >= field.rows) continue;
            const value = field.distances[flowGridIndex(col, row, field.cols)];
            if (!Number.isFinite(value)) continue;
            const point = flowCellCenter(col, row);
            const candidateScore = value + Math.hypot(point.x - enemy.pos.x, point.y - enemy.pos.y) * 0.12;
            if (candidateScore >= recoveryValue) continue;
            recoveryValue = candidateScore;
            recovery = point;
          }
        }
      }
      if (recovery) {
        siege.stuckRecoveries += 1;
        const dx = recovery.x - enemy.pos.x;
        const dy = recovery.y - enemy.pos.y;
        const length = Math.hypot(dx, dy) || 1;
        return { x: dx / length, y: dy / length };
      }
      const length = Math.hypot(baseDx, baseDy) || 1;
      return { x: baseDx / length, y: baseDy / length };
    }

    const offsetNoiseX = numericNoise(enemy.siegePathSeed || 1, bestIndex, 11) - 0.5;
    const offsetNoiseY = numericNoise(enemy.siegePathSeed || 1, bestIndex, 17) - 0.5;
    const targetX = ensureLayout().navBounds.left + (bestCol + 0.5) * FLOW_GRID + offsetNoiseX * FLOW_GRID * 0.52;
    const targetY = ensureLayout().navBounds.top + (bestRow + 0.5) * FLOW_GRID + offsetNoiseY * FLOW_GRID * 0.52;
    const dx = targetX - enemy.pos.x;
    const dy = targetY - enemy.pos.y;
    const length = Math.hypot(dx, dy) || 1;
    enemy.siegeChosenFlowCell = bestIndex;
    enemy.siegeChosenFlowRevision = field.revision;
    return { x: dx / length, y: dy / length };
  }

  function hardCollision(point, radius) {
    return hasCollisionCandidate(siege.terrainSpatial, point, radius, item =>
      terrainBlocksMovement(item)
      && terrainIntersectsCircle(item, point, radius)
    , ensureStaticCollisionSpatial) || hasCollisionCandidate(siege.objectSpatial, point, radius, item =>
      objectBlocksMovement(item)
      && circleIntersectsRect(point, radius, structurePlacementRect(item))
    , ensureStaticCollisionSpatial);
  }

  function blockingPlatform(point, radius) {
    return findCollisionCandidate(siege.platformSpatial, point, radius + 4, platform =>
      circleIntersectsRect(point, radius, platformHull(platform))
    ) || null;
  }

  function rubbleSpeedFactor(enemy) {
    const field = fieldForEnemy(enemy);
    const cacheMatches = field
      && enemy.siegeMotionFlowX === enemy.pos.x
      && enemy.siegeMotionFlowY === enemy.pos.y
      && enemy.siegeMotionFlowRevision === field.revision;
    const cell = field && !cacheMatches ? flowPointToCell(enemy.pos, field) : null;
    const cellIndex = cacheMatches
      ? enemy.siegeMotionFlowIndex
      : cell
        ? flowGridIndex(cell.col, cell.row, field.cols)
        : -1;
    if (
      enemy.siegeRubbleCell === cellIndex
      && enemy.siegeRubbleRevision === siege.navigationRevision
      && Number.isFinite(enemy.siegeRubbleFactor)
    ) {
      return enemy.siegeRubbleFactor;
    }
    const queryRadius = (enemy.radius || 10) + 8;
    const overRubble = hasCollisionCandidate(siege.rubbleSpatial, enemy.pos, queryRadius, rubble =>
      circleIntersectsRect(enemy.pos, Math.max(3, (enemy.radius || 10) * 0.28), rubbleHull(rubble))
    ) || hasCollisionCandidate(siege.objectSpatial, enemy.pos, queryRadius, item =>
      (item.ruined || item.kind === "ruin")
      && circleIntersectsRect(
        enemy.pos,
        Math.max(3, (enemy.radius || 10) * 0.22),
        structurePlacementRect(item)
      )
    , ensureStaticCollisionSpatial);
    if (!overRubble) {
      enemy.siegeRubbleCell = cellIndex;
      enemy.siegeRubbleRevision = siege.navigationRevision;
      enemy.siegeRubbleFactor = 1;
      return 1;
    }
    const sizeClass = enemy.siegeSizeClass || sizeClassFor(enemy);
    const factor = sizeClass === "boss" || sizeClass === "large"
      ? 0.58
      : sizeClass === "medium"
        ? 0.72
        : 0.85;
    enemy.siegeRubbleCell = cellIndex;
    enemy.siegeRubbleRevision = siege.navigationRevision;
    enemy.siegeRubbleFactor = factor;
    return factor;
  }

  function adjacentSeam(platform, enemy) {
    for (const other of nearbyPlatforms(platform, PLATFORM_SIZE + 24)) {
      if (other === platform) continue;
      const dx = Math.abs(other.x - platform.x);
      const dy = Math.abs(other.y - platform.y);
      if (dx <= 1 && Math.abs(dy - PLATFORM_SIZE) <= 1) {
        const seamY = (other.y + platform.y) * 0.5;
        if (Math.abs(enemy.pos.y - seamY) <= 18) return { other, axis: "horizontal", coordinate: seamY };
      }
      if (dy <= 1 && Math.abs(dx - PLATFORM_SIZE) <= 1) {
        const seamX = (other.x + platform.x) * 0.5;
        if (Math.abs(enemy.pos.x - seamX) <= 18) return { other, axis: "vertical", coordinate: seamX };
      }
    }
    return null;
  }

  function trySeamInfiltration(enemy, platform, direction) {
    if (enemy.siegeSizeClass !== "small" || enemy.flying) return false;
    const seam = adjacentSeam(platform, enemy);
    if (!seam) return false;
    enemy.siegeSeamAttempts = enemy.siegeSeamAttempts || new Set();
    const key = [platform.id, seam.other.id].sort().join(":");
    if (enemy.siegeSeamAttempts.has(key)) return false;
    enemy.siegeSeamAttempts.add(key);
    siege.leakAttempts += 1;
    const pressureRatio = clamp(
      Math.max(platform.pressure || 0, seam.other.pressure || 0) / 28,
      0,
      1
    );
    const chance = lerp(BASE_INFILTRATION_CHANCE, MAX_INFILTRATION_CHANCE, pressureRatio);
    if (Math.random() >= chance) return false;
    enemy.siegeSeepTimer = 1.15;
    enemy.siegeSeepDirection = { ...direction };
    enemy.siegeBreachPlatformId = null;
    enemy.siegeLeakFlash = 1;
    siege.successfulLeaks += 1;
    return true;
  }

  function spawnPosition(zoneIndex, serial, metadata = null) {
    const layout = ensureLayout();
    const zone = layout.spawns[Math.abs(zoneIndex || 0) % layout.spawns.length] || layout.spawns[0];
    const seed = metadata?.v144PathSeed || Math.imul(serial + 1, 0x9e3779b1);
    const fraction = Number.isFinite(metadata?.v144FrontFraction)
      ? metadata.v144FrontFraction
      : 0.025 + numericNoise(seed, state.wave + 1, Math.abs(zoneIndex || 0)) * 0.95;
    const across = lerp(zone.from, zone.to, clamp(0.04 + fraction * 0.92, 0, 1));
    const edgeJitter = numericNoise(seed, serial, 23) * 22 - 11;
    const inset = 28 + edgeJitter * 0.25;
    if (zone.edge === "left") return { x: zone.boundary + inset, y: across };
    if (zone.edge === "right") return { x: zone.boundary - inset, y: across };
    if (zone.edge === "top") return { x: across, y: zone.boundary + inset };
    return { x: across, y: zone.boundary - inset };
  }

  function usesLegacyScriptedMotion(enemy) {
    return Boolean(
      enemy?.motherSpecial83
      || enemy?.motherColossus85
      || enemy?.orbitalBroodTitan95
      || enemy?.directClusterPath
      || (enemy?.motherCentralBrood85 && (enemy.centralIngressTimer85 || 0) > 0)
    );
  }

  function initializeSiegeEnemy(enemy, zoneIndex = 0, metadata = null) {
    if (!enemy || enemy.__siege112 || usesLegacyScriptedMotion(enemy)) return enemy;
    const serial = siege.enemySerial++;
    const localSplit = metadata?.localSplit;
    const start = localSplit
      ? {
          x: localSplit.x + Math.cos(serial * 2.399) * (8 + serial % 9),
          y: localSplit.y + Math.sin(serial * 2.399) * (8 + serial % 9)
        }
      : spawnPosition(zoneIndex, serial, metadata);
    enemy.__siege112 = true;
    enemy.__horde110 = false;
    enemy.siegeOwnsMotion = true;
    enemy.siegeSerial = serial;
    enemy.siegeLayer = metadata?.layer || "horde";
    enemy.spawnOrigin = localSplit ? "visibleSplit" : "hordeFront";
    enemy.pos = { ...start };
    enemy.progress = localSplit ? clamp(metadata?.parentProgress || 0.35, 0, 0.94) : 0;
    enemy.routeIndex = zoneIndex || 0;
    enemy.underground = false;
    enemy.burrower = false;
    enemy.siegeSizeClass = sizeClassFor(enemy);
    enemy.siegePressureMass = pressureMass(enemy);
    enemy.siegeSpawnX = start.x;
    enemy.siegeSpawnY = start.y;
    enemy.siegeFrontFraction = Number.isFinite(metadata?.v144FrontFraction)
      ? metadata.v144FrontFraction
      : 0.5;
    enemy.siegeNavTimer = 0;
    enemy.siegeDirection = { x: 1, y: 0 };
    enemy.siegeWanderPhase = serial * 2.3999632297;
    enemy.siegePathSeed = metadata?.v144PathSeed || Math.imul(serial + 1, 0x9e3779b1) >>> 0;
    enemy.siegePathBias = numericNoise(enemy.siegePathSeed, zoneIndex || 0, 31) * 2 - 1;
    enemy.siegeChosenFlowCell = -1;
    enemy.siegeChosenFlowRevision = -1;
    enemy.siegeBreachPlatformId = null;
    enemy.siegeContactTimer = 0;
    enemy.siegeReachedBase = false;
    enemy.siegeSeepTimer = 0;
    enemy.siegeLeakFlash = 0;
    enemy.siegeInitialDistance = Math.max(1, distance(start, ensureLayout().base));
    enemy.siegeCommittedPos = { ...start };
    enemy.siegeCommittedProgress = enemy.progress;
    enemy.siegeMotionSamplePos = { ...start };
    enemy.siegeMotionSampleTimer = 0;
    enemy.siegeStallTime = 0;
    enemy.siegeDetourDirection = null;
    enemy.siegeDetourTimer = 0;
    enemy.siegePreviousDirection = null;
    enemy.siegeReversalWindow = 0;
    enemy.siegeEjectionFlash = 0;
    enemy.siegeEjectionCheckTimer = numericNoise(enemy.siegePathSeed, serial, 41) * 0.55;
    enemy.siegePreviousX = start.x;
    enemy.siegePreviousY = start.y;
    enemy.phaseTimer = enemy.phaseTimer || 0;
    if (localSplit && metadata?.fragment) {
      enemy.hp = Math.max(1, Math.round(enemy.hp * 0.55));
      enemy.maxHp = enemy.hp;
      enemy.splitDepth = 1;
      siege.localSplitSpawns += 1;
    } else {
      enemy.splitDepth = enemy.splitDepth || 0;
      if (localSplit) siege.localSplitSpawns += 1;
      else siege.entranceSpawns += 1;
    }
    return enemy;
  }

  spawnEnemy = function spawnEnemySiege112(type, routeIndex = 0, metadata = null) {
    if (!siegeEnabled()) return legacy.spawnEnemy(type, routeIndex, metadata);
    const before = state.enemies.length;
    const returned = legacy.spawnEnemy(type, routeIndex, metadata);
    const enemy = state.enemies.length > before
      ? state.enemies[state.enemies.length - 1]
      : returned && state.enemies.includes(returned)
        ? returned
        : null;
    if (enemy) initializeSiegeEnemy(enemy, routeIndex, metadata);
    return enemy;
  };

  function ensureSiegeEnemies() {
    if (!siegeEnabled()) return;
    state.enemies.forEach(enemy => {
      if (enemy.__siege112 || usesLegacyScriptedMotion(enemy)) return;
      const layout = ensureLayout();
      const nearEntrance = layout.spawns.some(zone => distance(enemy.pos || layout.base, zoneCenter(zone)) < 180);
      const localEmergence = !nearEntrance
        || enemy.spawnOrigin === "splitter"
        || enemy.motherNestSpawn83
        || enemy.orbitalSummon93;
      if (!nearEntrance && !localEmergence) siege.invalidSpawns += 1;
      initializeSiegeEnemy(enemy, enemy.routeIndex || 0, {
        layer: localEmergence ? "local-emergence" : "reinforcement",
        localSplit: localEmergence ? { ...enemy.pos } : null,
        parentProgress: enemy.progress || 0,
        fragment: enemy.spawnOrigin === "splitter"
      });
    });
  }

  function ensureEnemySpatialCapacity() {
    const layout = ensureLayout();
    const grid = siege.enemySpatial;
    const cols = Math.max(1, Math.ceil((layout.navBounds.right - layout.navBounds.left) / CROWD_SPATIAL_CELL));
    const rows = Math.max(1, Math.ceil((layout.navBounds.bottom - layout.navBounds.top) / CROWD_SPATIAL_CELL));
    const cells = cols * rows;
    const flowCols = Math.max(1, Math.ceil((layout.navBounds.right - layout.navBounds.left) / FLOW_GRID));
    const flowRows = Math.max(1, Math.ceil((layout.navBounds.bottom - layout.navBounds.top) / FLOW_GRID));
    if (grid.layout !== layout || grid.cols !== cols || grid.rows !== rows) {
      grid.layout = layout;
      grid.left = layout.navBounds.left;
      grid.top = layout.navBounds.top;
      grid.cols = cols;
      grid.rows = rows;
      grid.heads = new Int32Array(cells);
      grid.counts = new Uint16Array(cells);
      grid.masses = new Float32Array(cells);
    }
    if (grid.flowCols !== flowCols || grid.flowRows !== flowRows) {
      grid.flowCols = flowCols;
      grid.flowRows = flowRows;
      grid.flowMasses = new Float32Array(flowCols * flowRows);
    }
    if (grid.next.length < state.enemies.length) {
      let capacity = Math.max(256, grid.next.length || 0);
      while (capacity < state.enemies.length) capacity *= 2;
      grid.next = new Int32Array(capacity);
    }
    return grid;
  }

  function enemySpatialCellIndex(x, y, grid = siege.enemySpatial) {
    const col = Math.floor((x - grid.left) / CROWD_SPATIAL_CELL);
    const row = Math.floor((y - grid.top) / CROWD_SPATIAL_CELL);
    if (col < 0 || row < 0 || col >= grid.cols || row >= grid.rows) return -1;
    return row * grid.cols + col;
  }

  function rebuildSpatial() {
    const grid = ensureEnemySpatialCapacity();
    grid.heads.fill(-1);
    grid.counts.fill(0);
    grid.masses.fill(0);
    grid.flowMasses.fill(0);
    grid.enemies = state.enemies;
    grid.builtLength = state.enemies.length;
    for (let index = 0; index < state.enemies.length; index += 1) {
      const enemy = state.enemies[index];
      if (!enemy?.pos || enemy.hp <= 0 || usesLegacyScriptedMotion(enemy)) continue;
      const cellIndex = enemySpatialCellIndex(enemy.pos.x, enemy.pos.y, grid);
      if (cellIndex < 0) continue;
      grid.next[index] = grid.heads[cellIndex];
      grid.heads[cellIndex] = index;
      grid.counts[cellIndex] = Math.min(65535, grid.counts[cellIndex] + 1);
      if (!enemy.flying) {
        const mass = enemy.siegePressureMass || pressureMass(enemy);
        grid.masses[cellIndex] += mass;
        const flowCol = clamp(Math.floor((enemy.pos.x - grid.left) / FLOW_GRID), 0, grid.flowCols - 1);
        const flowRow = clamp(Math.floor((enemy.pos.y - grid.top) / FLOW_GRID), 0, grid.flowRows - 1);
        grid.flowMasses[flowRow * grid.flowCols + flowCol] += mass;
      }
    }
    grid.revision += 1;
    return grid;
  }

  function forEachEnemyNear(point, radius, callback, limit = Number.MAX_SAFE_INTEGER, exclude = null) {
    // Tower and research code temporarily expose a local enemy subset through
    // state.enemies. The spatial index must keep referencing the complete army
    // built at the end of the motion tick. Rebuilding it for every temporary
    // subset made a single tower shot rebuild thousands of entries repeatedly.
    const grid = siege.enemySpatial.enemies
      ? siege.enemySpatial
      : rebuildSpatial();
    const radiusSquared = radius * radius;
    const minCol = clamp(Math.floor((point.x - radius - grid.left) / CROWD_SPATIAL_CELL), 0, grid.cols - 1);
    const maxCol = clamp(Math.floor((point.x + radius - grid.left) / CROWD_SPATIAL_CELL), 0, grid.cols - 1);
    const minRow = clamp(Math.floor((point.y - radius - grid.top) / CROWD_SPATIAL_CELL), 0, grid.rows - 1);
    const maxRow = clamp(Math.floor((point.y + radius - grid.top) / CROWD_SPATIAL_CELL), 0, grid.rows - 1);
    let visited = 0;
    for (let row = minRow; row <= maxRow; row += 1) {
      for (let col = minCol; col <= maxCol; col += 1) {
        let enemyIndex = grid.heads[row * grid.cols + col];
        while (enemyIndex >= 0) {
          const enemy = grid.enemies[enemyIndex];
          enemyIndex = grid.next[enemyIndex];
          if (!enemy || enemy === exclude || enemy.hp <= 0) continue;
          const dx = enemy.pos.x - point.x;
          const dy = enemy.pos.y - point.y;
          if (dx * dx + dy * dy > radiusSquared) continue;
          visited += 1;
          if (callback(enemy) === false || visited >= limit) return visited;
        }
      }
    }
    return visited;
  }

  function crowdDensityAtFlowCell(col, row) {
    const grid = siege.enemySpatial;
    if (!grid.enemies) return 0;
    if (col < 0 || row < 0 || col >= grid.flowCols || row >= grid.flowRows) return 0;
    return grid.flowMasses[row * grid.flowCols + col] || 0;
  }

  function gravityDirection(enemy, direction) {
    const activeEffects = state.activeEffects;
    if (!activeEffects?.some(effect => effect.type === "gravityWell" && effect.timeLeft > 0)) {
      return direction;
    }
    let result = { ...direction };
    activeEffects.forEach(effect => {
      if (effect.type !== "gravityWell" || effect.timeLeft <= 0) return;
      const dx = effect.x - enemy.pos.x;
      const dy = effect.y - enemy.pos.y;
      const range = effect.radius + (enemy.radius || 0);
      const d = Math.hypot(dx, dy);
      if (d <= 0.001 || d > range) return;
      const resistance = enemy.siegeSizeClass === "boss"
        ? 0.25
        : enemy.siegeSizeClass === "large"
          ? 0.45
          : enemy.flying
            ? 0.78
            : 1;
      const strength = clamp((1 - d / range) * (effect.pullStrength || 1) * resistance, 0, 0.82);
      result.x = lerp(result.x, dx / d, strength);
      result.y = lerp(result.y, dy / d, strength);
      enemy.gravityAffectedTimer = 0.22;
      enemy.slowMultiplier = Math.min(enemy.slowMultiplier || 1, enemy.flying ? 0.82 : 0.62);
      enemy.slowTimer = Math.max(enemy.slowTimer || 0, 0.18);
    });
    const length = Math.hypot(result.x, result.y) || 1;
    return { x: result.x / length, y: result.y / length };
  }

  const livingMassResult = { x: 1, y: 0, density: 0, close: 0 };

  function livingMassDirection(enemy, baseDirection, corridorConstrained = false) {
    let separationX = 0;
    let separationY = 0;
    let cohesionX = 0;
    let cohesionY = 0;
    let count = 0;
    let close = 0;
    const desiredGap = (enemy.radius || 10) * 1.15 + 5;

    const grid = siege.enemySpatial;
    if (grid.enemies === state.enemies) {
      const radius = 68;
      const minCol = clamp(Math.floor((enemy.pos.x - radius - grid.left) / CROWD_SPATIAL_CELL), 0, grid.cols - 1);
      const maxCol = clamp(Math.floor((enemy.pos.x + radius - grid.left) / CROWD_SPATIAL_CELL), 0, grid.cols - 1);
      const minRow = clamp(Math.floor((enemy.pos.y - radius - grid.top) / CROWD_SPATIAL_CELL), 0, grid.rows - 1);
      const maxRow = clamp(Math.floor((enemy.pos.y + radius - grid.top) / CROWD_SPATIAL_CELL), 0, grid.rows - 1);
      for (let row = minRow; row <= maxRow && count < MAX_STEERING_NEIGHBORS; row += 1) {
        for (let col = minCol; col <= maxCol && count < MAX_STEERING_NEIGHBORS; col += 1) {
          let enemyIndex = grid.heads[row * grid.cols + col];
          while (enemyIndex >= 0 && count < MAX_STEERING_NEIGHBORS) {
            const other = grid.enemies[enemyIndex];
            enemyIndex = grid.next[enemyIndex];
            if (!other || other === enemy || other.hp <= 0 || other.flying) continue;
            const dx = enemy.pos.x - other.pos.x;
            const dy = enemy.pos.y - other.pos.y;
            const distanceSquared = dx * dx + dy * dy;
            if (distanceSquared > radius * radius) continue;
            const d = Math.sqrt(Math.max(0.000001, distanceSquared));
            count += 1;
            cohesionX += other.pos.x;
            cohesionY += other.pos.y;
            if (d < desiredGap + (other.radius || 10) * 0.7) {
              const overlap = desiredGap + (other.radius || 10) * 0.7 - d;
              separationX += dx / d * overlap;
              separationY += dy / d * overlap;
              close += 1;
            }
          }
        }
      }
    }

    const cohesionWeight = corridorConstrained ? 0.025 : 0.08;
    const separationWeight = corridorConstrained ? 0.018 : 0.035;
    const breathingWeight = corridorConstrained ? 0.018 : 0.1;
    let x = baseDirection.x;
    let y = baseDirection.y;
    if (count > 0) {
      const averageX = cohesionX / count;
      const averageY = cohesionY / count;
      const cohesionDx = averageX - enemy.pos.x;
      const cohesionDy = averageY - enemy.pos.y;
      const cohesionLength = Math.hypot(cohesionDx, cohesionDy) || 1;
      x += cohesionDx / cohesionLength * cohesionWeight;
      y += cohesionDy / cohesionLength * cohesionWeight;
    }
    x += separationX * separationWeight;
    y += separationY * separationWeight;
    const breathing = Math.sin(
      siege.simulationTime * 1.2 + enemy.siegeWanderPhase
    ) * breathingWeight;
    x += -baseDirection.y * breathing;
    y += baseDirection.x * breathing;
    const length = Math.hypot(x, y) || 1;
    livingMassResult.x = x / length;
    livingMassResult.y = y / length;
    livingMassResult.density = count;
    livingMassResult.close = close;
    return livingMassResult;
  }

  function navigationValueAt(enemy, point) {
    const sizeClass = enemy.siegeSizeClass || sizeClassFor(enemy);
    const field = siege.fields.get(sizeClass);
    const cell = flowPointToCell(point, field);
    const value = field?.distances[flowGridIndex(cell.col, cell.row, field?.cols)] ?? Infinity;
    if (!Number.isFinite(value)) return Infinity;
    return value + distance(point, ensureLayout().base) * 0.001;
  }

  function rotateDirection(direction, radians) {
    const cosine = Math.cos(radians);
    const sine = Math.sin(radians);
    return {
      x: direction.x * cosine - direction.y * sine,
      y: direction.x * sine + direction.y * cosine
    };
  }

  function clearGroundCandidate(point, radius) {
    return !hardCollision(point, radius) && !blockingPlatform(point, radius);
  }

  function closeToHardObstacle(enemy, radius) {
    const field = fieldForEnemy(enemy);
    if (!field) return hardCollision(enemy.pos, radius + 16);
    const cacheMatches = enemy.siegeMotionFlowX === enemy.pos.x
      && enemy.siegeMotionFlowY === enemy.pos.y
      && enemy.siegeMotionFlowRevision === field.revision;
    const cell = cacheMatches ? null : flowPointToCell(enemy.pos, field);
    const index = cacheMatches
      ? enemy.siegeMotionFlowIndex
      : flowGridIndex(cell.col, cell.row, field.cols);
    return Boolean(field.nearObstacle?.[index]);
  }

  function obstacleDetour(enemy, direction, step, radius) {
    const preferredSide = enemy.siegeSerial % 2 === 0 ? 1 : -1;
    const rawFlow = enemy.siegeFlowDirection || direction;
    if (enemy.siegeDetourTimer > 0 && enemy.siegeDetourDirection) {
      const persistent = {
        x: enemy.pos.x + enemy.siegeDetourDirection.x * step,
        y: enemy.pos.y + enemy.siegeDetourDirection.y * step
      };
      if (clearGroundCandidate(persistent, radius)) return persistent;
      enemy.siegeDetourDirection = null;
      enemy.siegeDetourTimer = 0;
    }
    const directions = [
      rawFlow,
      rotateDirection(direction, preferredSide * Math.PI / 6),
      rotateDirection(direction, -preferredSide * Math.PI / 6),
      rotateDirection(rawFlow, preferredSide * Math.PI / 3),
      rotateDirection(rawFlow, -preferredSide * Math.PI / 3),
      rotateDirection(rawFlow, preferredSide * Math.PI / 2),
      rotateDirection(rawFlow, -preferredSide * Math.PI / 2)
    ];
    let best = null;
    let bestScore = Infinity;
    directions.forEach((candidateDirection, index) => {
      const point = {
        x: enemy.pos.x + candidateDirection.x * step,
        y: enemy.pos.y + candidateDirection.y * step
      };
      if (!clearGroundCandidate(point, radius)) return;
      const score = navigationValueAt(enemy, point) + index * 0.018;
      if (score >= bestScore) return;
      bestScore = score;
      best = point;
    });
    if (best) {
      const dx = best.x - enemy.pos.x;
      const dy = best.y - enemy.pos.y;
      const length = Math.hypot(dx, dy) || 1;
      enemy.siegeDetourDirection = { x: dx / length, y: dy / length };
      enemy.siegeDetourTimer = 0.42;
    }
    return best;
  }

  function nearestForwardRecoveryPoint(enemy) {
    const field = siege.fields.get(enemy.siegeSizeClass || sizeClassFor(enemy));
    if (!field) return null;
    const currentCell = flowPointToCell(enemy.pos, field);
    const currentValue = field.distances[flowGridIndex(currentCell.col, currentCell.row, field.cols)];
    const radius = Math.max(5, (enemy.radius || 10) * 0.72);
    let best = null;
    let bestScore = Infinity;
    for (let ring = 1; ring <= 6; ring += 1) {
      let foundAtRing = false;
      for (let offsetY = -ring; offsetY <= ring; offsetY += 1) {
        for (let offsetX = -ring; offsetX <= ring; offsetX += 1) {
          if (Math.max(Math.abs(offsetX), Math.abs(offsetY)) !== ring) continue;
          const col = currentCell.col + offsetX;
          const row = currentCell.row + offsetY;
          if (col < 0 || row < 0 || col >= field.cols || row >= field.rows) continue;
          const value = field.distances[flowGridIndex(col, row, field.cols)];
          if (!Number.isFinite(value)) continue;
          if (Number.isFinite(currentValue) && value > currentValue - 0.2) continue;
          const point = flowCellCenter(col, row);
          if (!clearGroundCandidate(point, radius)) continue;
          const score = distance(enemy.pos, point) * 0.09 + value;
          if (score >= bestScore) continue;
          bestScore = score;
          best = point;
          foundAtRing = true;
        }
      }
      if (foundAtRing) break;
    }
    return best;
  }

  function updateStallRecovery(enemy, dt, previousX, previousY, expectedTravel) {
    const moved = Math.hypot(enemy.pos.x - previousX, enemy.pos.y - previousY);
    enemy.siegeDistanceTravelled = (enemy.siegeDistanceTravelled || 0) + moved;
    enemy.siegeMotionSampleTimer = (enemy.siegeMotionSampleTimer || 0) + dt;
    if (!enemy.siegeMotionSamplePos) enemy.siegeMotionSamplePos = { x: previousX, y: previousY };
    if (!Number.isFinite(enemy.siegeMotionSampleNav)) {
      enemy.siegeMotionSampleNav = navigationValueAt(enemy, { x: previousX, y: previousY });
    }
    if (enemy.siegeMotionSampleTimer < STALL_SAMPLE_INTERVAL) return;

    const sampleDuration = enemy.siegeMotionSampleTimer;
    const netMovement = distance(enemy.siegeMotionSamplePos, enemy.pos);
    const travelled = enemy.siegeDistanceTravelled || 0;
    const currentNavigation = navigationValueAt(enemy, enemy.pos);
    const navigationImprovement = Number.isFinite(enemy.siegeMotionSampleNav)
      && Number.isFinite(currentNavigation)
      ? enemy.siegeMotionSampleNav - currentNavigation
      : 0;
    const expected = Math.max(2, expectedTravel * sampleDuration / Math.max(dt, 0.001));
    const oscillating = travelled >= 5
      && netMovement < Math.max(2, travelled * 0.28);
    const blocked = travelled < Math.max(1.2, expected * 0.12);
    const noForwardGain = closeToHardObstacle(
      enemy,
      Math.max(5, (enemy.radius || 10) * 0.72)
    )
      && navigationImprovement < 0.08
      && netMovement < Math.max(3, travelled * 0.48);

    if (oscillating || blocked || noForwardGain) {
      enemy.siegeStallTime = (enemy.siegeStallTime || 0) + sampleDuration;
    } else {
      enemy.siegeStallTime = Math.max(
        0,
        (enemy.siegeStallTime || 0) - sampleDuration * 1.6
      );
    }

    if (enemy.siegeStallTime >= STALL_RECOVERY_TIME) {
      const recovery = nearestForwardRecoveryPoint(enemy);
      if (recovery) {
        enemy.pos = { ...recovery };
        enemy.siegeCommittedPos = { ...recovery };
        enemy.siegeNavTimer = 0;
        enemy.siegeDetourDirection = null;
        enemy.siegeDetourTimer = 0;
        enemy.siegeBuildingStuckTime = 0;
        enemy.siegeBreachPlatformId = null;
        siege.stallRecoveries += 1;
      }
      enemy.siegeStallTime = 0;
    }

    enemy.siegeMotionSamplePos.x = enemy.pos.x;
    enemy.siegeMotionSamplePos.y = enemy.pos.y;
    enemy.siegeMotionSampleNav = navigationValueAt(enemy, enemy.pos);
    enemy.siegeMotionSampleTimer = 0;
    enemy.siegeDistanceTravelled = 0;
  }

  function resolveGroundMovement(enemy, candidate, direction) {
    const radius = Math.max(5, (enemy.radius || 10) * 0.72);
    const step = Math.max(0.5, distance(candidate, enemy.pos));
    if ((enemy.siegeSeepTimer || 0) > 0) {
      enemy.siegeBreachPlatformId = null;
      return candidate;
    }

    const platform = blockingPlatform(candidate, radius);
    if (platform) {
      if (trySeamInfiltration(enemy, platform, direction)) return candidate;
      const flow = enemy.siegeFlowDirection || direction;
      const flowCandidate = {
        x: enemy.pos.x + flow.x * step,
        y: enemy.pos.y + flow.y * step
      };
      if (clearGroundCandidate(flowCandidate, radius)) {
        enemy.siegeBreachPlatformId = null;
        siege.obstacleAvoidanceTurns += 1;
        return flowCandidate;
      }
      enemy.siegeBreachPlatformId = platform.id;
      if (enemy.siegeLastBreachPlatformId !== platform.id) {
        enemy.siegeLastBreachPlatformId = platform.id;
        siege.platformBreachChoices += 1;
      }
      return enemy.pos;
    }

    const field = fieldForEnemy(enemy);
    const candidateCell = field ? flowPointToCell(candidate, field) : null;
    const candidateIndex = candidateCell
      ? flowGridIndex(candidateCell.col, candidateCell.row, field.cols)
      : -1;
    const requiresExactHardCollision = !field
      || candidateIndex < 0
      || Boolean(field.nearObstacle?.[candidateIndex]);
    if (requiresExactHardCollision && hardCollision(candidate, radius)) {
      enemy.siegeBreachPlatformId = null;
      const detour = obstacleDetour(enemy, direction, step, radius);
      if (detour) {
        enemy.siegeBuildingStuckTime = 0;
        enemy.siegeNavTimer = 0;
        siege.obstacleAvoidanceTurns += 1;
        return detour;
      }
      enemy.siegeBuildingStuckTime = (enemy.siegeBuildingStuckTime || 0) + step / Math.max(1, enemy.speed || 1);
      enemy.siegeNavTimer = 0;
      siege.buildingCollisionStops += 1;
      return enemy.pos;
    }

    enemy.siegeBreachPlatformId = null;
    enemy.siegeLastBreachPlatformId = null;
    enemy.siegeBuildingStuckTime = 0;
    return candidate;
  }

  function commitEnemyPosition(enemy) {
    if (!enemy.siegeCommittedPos) enemy.siegeCommittedPos = { x: enemy.pos.x, y: enemy.pos.y };
    else {
      enemy.siegeCommittedPos.x = enemy.pos.x;
      enemy.siegeCommittedPos.y = enemy.pos.y;
    }
    enemy.siegeCommittedProgress = enemy.progress;
  }

  function updateEnemyMotion(enemy, dt) {
    enemy.siegeLeakFlash = Math.max(0, (enemy.siegeLeakFlash || 0) - dt * 1.8);
    enemy.bioHealFlash = Math.max(0, (enemy.bioHealFlash || 0) - dt * 1.5);
    enemy.siegeEjectionFlash = Math.max(0, (enemy.siegeEjectionFlash || 0) - dt * 2.8);
    enemy.siegeDetourTimer = Math.max(0, (enemy.siegeDetourTimer || 0) - dt);
    enemy.siegeReversalWindow = Math.max(0, (enemy.siegeReversalWindow || 0) - dt);
    enemy.underground = false;
    enemy.burrower = false;

    enemy.siegePreviousX = enemy.pos.x;
    enemy.siegePreviousY = enemy.pos.y;
    if (!enemy.flying && siege.platforms.length) {
      enemy.siegeEjectionCheckTimer = (enemy.siegeEjectionCheckTimer || 0) - dt;
      if (enemy.siegeEjectionCheckTimer <= 0) {
        ejectEnemyFromPlatforms(enemy, "runtime");
        enemy.siegeEjectionCheckTimer = 0.48 + numericNoise(enemy.siegePathSeed || 1, siege.enemySpatial.revision, 43) * 0.24;
      }
    }
    const previousX = enemy.pos.x;
    const previousY = enemy.pos.y;
    const base = ensureLayout().base;
    const distanceToBase = Math.hypot(enemy.pos.x - base.x, enemy.pos.y - base.y);
    if (distanceToBase <= BASE_CONTACT_RADIUS) {
      enemy.siegeContactTimer = (enemy.siegeContactTimer || 0) + dt;
      enemy.pos.x = lerp(enemy.pos.x, base.x, clamp(dt * 1.2, 0, 1));
      enemy.pos.y = lerp(enemy.pos.y, base.y, clamp(dt * 1.2, 0, 1));
      enemy.progress = Math.max(enemy.progress || 0, 0.99);
      if (enemy.siegeContactTimer >= BASE_CONTACT_TIME) enemy.siegeReachedBase = true;
      commitEnemyPosition(enemy);
      return;
    }
    enemy.siegeContactTimer = 0;

    enemy.siegeNavTimer -= dt;
    const field = enemy.flying ? null : fieldForEnemy(enemy);
    const flowCell = field ? flowPointToCell(enemy.pos, field) : null;
    const flowCellIndex = flowCell ? flowGridIndex(flowCell.col, flowCell.row, field.cols) : -1;
    enemy.siegeMotionFlowX = enemy.pos.x;
    enemy.siegeMotionFlowY = enemy.pos.y;
    enemy.siegeMotionFlowIndex = flowCellIndex;
    enemy.siegeMotionFlowRevision = field?.revision ?? -1;
    if (
      enemy.siegeNavTimer <= 0
      || !enemy.siegeDirection
      || enemy.siegeDirectionCell !== flowCellIndex
      || enemy.siegeDirectionRevision !== siege.navigationRevision
    ) {
      if (enemy.flying) {
        const dx = base.x - enemy.pos.x;
        const dy = base.y - enemy.pos.y;
        const length = Math.hypot(dx, dy) || 1;
        const curve = Math.sin(
          siege.simulationTime * 0.82
          + enemy.siegeWanderPhase
          + distanceToBase * 0.012
        ) * 0.2;
        enemy.siegeDirection.x = dx / length - dy / length * curve;
        enemy.siegeDirection.y = dy / length + dx / length * curve;
        const curvedLength = Math.hypot(enemy.siegeDirection.x, enemy.siegeDirection.y) || 1;
        enemy.siegeDirection.x /= curvedLength;
        enemy.siegeDirection.y /= curvedLength;
      } else {
        const chosenDirection = flowDirection(enemy);
        enemy.siegeDirection.x = chosenDirection.x;
        enemy.siegeDirection.y = chosenDirection.y;
      }
      enemy.siegeDirectionCell = flowCellIndex;
      enemy.siegeDirectionRevision = siege.navigationRevision;
      enemy.siegeNavTimer = enemy.flying ? 0.18 : 0.72;
    }

    if (!enemy.siegeFlowDirection) enemy.siegeFlowDirection = { x: 0, y: 0 };
    enemy.siegeFlowDirection.x = enemy.siegeDirection.x;
    enemy.siegeFlowDirection.y = enemy.siegeDirection.y;
    let direction = gravityDirection(enemy, enemy.siegeDirection);
    let density = 0;
    if (!enemy.flying) {
      const movementRadius = Math.max(5, (enemy.radius || 10) * 0.72);
      const corridorConstrained = closeToHardObstacle(enemy, movementRadius);
      const mass = livingMassDirection(
        enemy,
        direction,
        corridorConstrained
      );
      direction = mass;
      density = mass.density;
      const alignment = direction.x * enemy.siegeFlowDirection.x + direction.y * enemy.siegeFlowDirection.y;
      const minimumAlignment = corridorConstrained ? 0.88 : 0.62;
      if (alignment < minimumAlignment) {
        const correction = clamp(
          (minimumAlignment - alignment) * (corridorConstrained ? 1.45 : 1.05),
          corridorConstrained ? 0.58 : 0.3,
          corridorConstrained ? 0.94 : 0.8
        );
        const correctedX = lerp(direction.x, enemy.siegeFlowDirection.x, correction);
        const correctedY = lerp(direction.y, enemy.siegeFlowDirection.y, correction);
        const correctedLength = Math.hypot(correctedX, correctedY) || 1;
        direction = { x: correctedX / correctedLength, y: correctedY / correctedLength };
      }

      if (enemy.siegePreviousDirection) {
        const dot = direction.x * enemy.siegePreviousDirection.x
          + direction.y * enemy.siegePreviousDirection.y;
        if (dot < -0.15) {
          siege.directionReversals += 1;
          enemy.siegeReversalWindow = 0.7;
          const stabilizedX = lerp(direction.x, enemy.siegeFlowDirection.x, 0.84);
          const stabilizedY = lerp(direction.y, enemy.siegeFlowDirection.y, 0.84);
          const stabilizedLength = Math.hypot(stabilizedX, stabilizedY) || 1;
          direction = {
            x: stabilizedX / stabilizedLength,
            y: stabilizedY / stabilizedLength
          };
        }
      }
      if (!enemy.siegePreviousDirection) enemy.siegePreviousDirection = { x: direction.x, y: direction.y };
      else {
        enemy.siegePreviousDirection.x = direction.x;
        enemy.siegePreviousDirection.y = direction.y;
      }
    }

    const pressureBoost = enemy.flying ? 0 : clamp((density - 4) * 0.0125, 0, 0.2);
    enemy.biomassPressure = pressureBoost;
    let movementMultiplier = (enemy.freezeTimer || 0) > 0 ? 0 : (enemy.slowMultiplier || 1);
    if ((enemy.breachTimer || 0) > 0 && movementMultiplier > 0) {
      movementMultiplier *= enemy.breachSlow || 1;
    }
    if (enemy.boss && enemy.hp < enemy.maxHp * 0.5) movementMultiplier *= 1.12;
    movementMultiplier *= rubbleSpeedFactor(enemy);
    if ((enemy.siegeSeepTimer || 0) > 0) {
      enemy.siegeSeepTimer = Math.max(0, enemy.siegeSeepTimer - dt);
      movementMultiplier *= 0.75;
      direction = enemy.siegeSeepDirection || direction;
    }

    const speed = enemy.speed * (1 + pressureBoost) * movementMultiplier;
    const candidate = enemy.siegeCandidatePos || (enemy.siegeCandidatePos = { x: 0, y: 0 });
    candidate.x = enemy.pos.x + direction.x * speed * dt;
    candidate.y = enemy.pos.y + direction.y * speed * dt;
    const resolvedPosition = enemy.flying
      ? candidate
      : resolveGroundMovement(enemy, candidate, direction);
    if (resolvedPosition !== enemy.pos) {
      enemy.pos.x = resolvedPosition.x;
      enemy.pos.y = resolvedPosition.y;
    }
    const navBounds = ensureLayout().navBounds;
    enemy.pos.x = clamp(
      enemy.pos.x,
      navBounds.left + Math.max(4, (enemy.radius || 10) * 0.72),
      navBounds.right - Math.max(4, (enemy.radius || 10) * 0.72)
    );
    enemy.pos.y = clamp(
      enemy.pos.y,
      navBounds.top + Math.max(4, (enemy.radius || 10) * 0.72),
      navBounds.bottom - Math.max(4, (enemy.radius || 10) * 0.72)
    );
    if (
      !enemy.flying
      && (enemy.siegeSeepTimer || 0) <= 0
      && !enemy.siegeBreachPlatformId
    ) {
      updateStallRecovery(enemy, dt, previousX, previousY, speed * dt);
    } else if (enemy.siegeBreachPlatformId) {
      if (!enemy.siegeMotionSamplePos) enemy.siegeMotionSamplePos = { x: enemy.pos.x, y: enemy.pos.y };
      else {
        enemy.siegeMotionSamplePos.x = enemy.pos.x;
        enemy.siegeMotionSamplePos.y = enemy.pos.y;
      }
      enemy.siegeMotionSampleTimer = 0;
      enemy.siegeDistanceTravelled = 0;
      enemy.siegeStallTime = 0;
    }

    const normalizedProgress = 1 - Math.hypot(enemy.pos.x - base.x, enemy.pos.y - base.y) / enemy.siegeInitialDistance;
    enemy.progress = Math.max(enemy.progress || 0, clamp(normalizedProgress, 0, 0.985));
    commitEnemyPosition(enemy);
  }

  function specialSites() {
    return ensureLayout().objects.filter(item => item.siteType);
  }

  function activeEnergySiteTower() {
    const site = specialSites().find(item =>
      item.siteType === "energy"
      && item.buildable
      && towerOnSite(item)
    );
    return site ? { site, tower: towerOnSite(site) } : null;
  }

  function collapseDamagedRoof(site) {
    if (!site || site.roofCollapsed) return false;
    const tower = towerOnSite(site);
    if (tower) {
      const refund = Math.round((tower.costPaid || towerCost(towerDefinitions[tower.id])) * DAMAGED_ROOF_REFUND);
      state.coins += refund;
      const towerIndex = state.towers.indexOf(tower);
      if (towerIndex >= 0) state.towers.splice(towerIndex, 1);
      if (state.selectedPlacedTower === tower) {
        state.selectedPlacedTower = null;
        ui.towerInspector.classList.add("hidden");
      }
      pushBattleLog("Damaged roof collapsed", `Tower recovered for ${refund} materials`, "damage");
    }
    site.roofHits = site.roofMaxHits;
    site.roofCollapsed = true;
    site.buildable = false;
    site.topColor = "#3f3839";
    site.sideColor = "#28282d";
    site.siteName = "Collapsed Roof";
    site.siteDescription = "The roof has collapsed and can no longer host a tower.";
    siege.collapsedDamagedRoofs += 1;
    state.baseHitPulse = Math.max(state.baseHitPulse || 0, 0.38);
    buildTowerBar();
    syncUI();
    return true;
  }

  function damageDamagedRoof(site, hits = 1) {
    if (!site || site.siteType !== "damagedRoof" || site.roofCollapsed) return false;
    site.roofHits = Math.min(site.roofMaxHits, (site.roofHits || 0) + Math.max(1, Math.round(hits)));
    site.damageFlash = 1;
    if (site.roofHits >= site.roofMaxHits) return collapseDamagedRoof(site);
    if (site.roofHits === site.roofMaxHits - 1) {
      pushBattleLog("Roof integrity critical", `${site.siteCode}: one heavy impact remains`, "damage");
    }
    return true;
  }

  function cleanseBiologicalSite(site) {
    if (!site || site.siteType !== "biological" || site.cleaned) return false;
    site.cleaned = true;
    site.cleanseProgress = BIO_SITE_CLEANSE_DURATION;
    site.healTimer = BIO_SITE_HEAL_INTERVAL;
    site.topColor = "#56796e";
    site.sideColor = "#314d48";
    site.siteName = "Clean Platform";
    site.siteDescription = "The biomass has been purged. This is now a normal tower site.";
    siege.cleanedBiologicalSites += 1;
    const tower = towerOnSite(site);
    if (tower) {
      tower.specialSiteType = "standard";
      tower.heightRangeBonus = 1;
    }
    pushBattleLog("Biological site purified", `${site.siteCode} is now a normal platform`, "core");
    return true;
  }

  function updateBiologicalSite(site, gameDt) {
    site.healFlash = Math.max(0, (site.healFlash || 0) - gameDt * 1.8);
    if (site.cleaned) return;

    if (state.runningWave) {
      site.healTimer = (site.healTimer || BIO_SITE_HEAL_INTERVAL) - gameDt;
      while (site.healTimer <= 0) {
        site.healTimer += BIO_SITE_HEAL_INTERVAL;
        const center = {
          x: site.x + site.width * 0.5,
          y: site.y + site.height * 0.5
        };
        let healed = 0;
        state.enemies.forEach(enemy => {
          if (enemy.hp <= 0 || distance(enemy.pos, center) > BIO_SITE_HEAL_RADIUS + (enemy.radius || 0)) return;
          const missing = Math.max(0, enemy.maxHp - enemy.hp);
          const amount = Math.min(missing, enemy.maxHp * BIO_SITE_HEAL_FRACTION);
          if (amount <= 0) return;
          enemy.hp += amount;
          healed += amount;
          enemy.bioHealFlash = 0.42;
        });
        site.healFlash = 1;
        siege.bioHealPulses += 1;
        siege.bioHealingDone += healed;
      }

      if (towerOnSite(site)) {
        site.cleanseProgress = Math.min(
          BIO_SITE_CLEANSE_DURATION,
          (site.cleanseProgress || 0) + gameDt
        );
        if (site.cleanseProgress >= BIO_SITE_CLEANSE_DURATION) cleanseBiologicalSite(site);
      }
    }
  }

  function updateDamagedRoof(site, gameDt) {
    site.damageFlash = Math.max(0, (site.damageFlash || 0) - gameDt * 1.6);
    site.roofImpactCooldown = Math.max(0, (site.roofImpactCooldown || 0) - gameDt);
    if (site.roofCollapsed || !state.runningWave || !towerOnSite(site) || site.roofImpactCooldown > 0) return;
    const center = {
      x: site.x + site.width * 0.5,
      y: site.y + site.height * 0.5
    };
    const attackers = state.enemies
      .filter(enemy => {
        if (!enemy.__siege112 || enemy.hp <= 0 || enemy.flying) return false;
        const strong = enemy.boss || enemy.siegeSizeClass === "large" || enemy.weakensTowers;
        if (!strong) return false;
        const range = enemy.weakensTowers ? 160 : enemy.boss ? 142 : 112;
        return distance(enemy.pos, center) <= range + (enemy.radius || 0);
      })
      .sort((left, right) => {
        const leftPower = left.boss ? 3 : left.siegeSizeClass === "large" ? 2 : 1;
        const rightPower = right.boss ? 3 : right.siegeSizeClass === "large" ? 2 : 1;
        return rightPower - leftPower;
      });
    if (!attackers.length) return;
    const attacker = attackers[0];
    damageDamagedRoof(site, attacker.boss ? 2 : 1);
    site.roofImpactCooldown = DAMAGED_ROOF_IMPACT_INTERVAL;
  }

  function updateEnergySite(site, gameDt) {
    const tower = towerOnSite(site);
    if (!tower || tower.id !== "tesla") return;
    if ((tower.overheatTimer || 0) > 0) {
      const extraCooling = gameDt * (1 / ENERGY_SITE_OVERHEAT_DURATION_MULTIPLIER - 1);
      tower.overheatTimer = Math.max(0, tower.overheatTimer - extraCooling);
      tower.cooldown = Math.max(0, tower.cooldown - extraCooling);
      if (tower.overheatDuration > 0) {
        tower.energySiteCooling = true;
      }
    } else {
      tower.energySiteCooling = false;
    }
  }

  function updateSpecialSites(delta) {
    if (
      state.screen !== "game"
      || state.paused
      || state.runEnded
      || state.baseOverlayOpen
      || isDraftOpen()
    ) return;
    const gameDt = delta * Math.max(1, state.speed || 1);
    specialSites().forEach(site => {
      if (site.siteType === "biological") updateBiologicalSite(site, gameDt);
      if (site.siteType === "damagedRoof") updateDamagedRoof(site, gameDt);
      if (site.siteType === "energy") updateEnergySite(site, gameDt);
    });
  }

  function applyEnergyAbilityRecoveryPenalty(delta, cooldownBefore) {
    if (
      !activeEnergySiteTower()
      || !cooldownBefore
      || state.screen !== "game"
      || state.paused
      || state.runEnded
      || state.baseOverlayOpen
      || isDraftOpen()
    ) return;
    const gameDt = delta * Math.max(1, state.speed || 1);
    Object.entries(state.runAbilities || {}).forEach(([id, runtime]) => {
      const before = cooldownBefore[id] || 0;
      if (before <= 0 || !runtime || runtime.cooldownRemaining >= before) return;
      const normalRecovery = before - Math.max(0, runtime.cooldownRemaining || 0);
      runtime.cooldownRemaining = Math.max(
        0,
        before - normalRecovery * ENERGY_SITE_ABILITY_RECOVERY_MULTIPLIER
      );
    });
    siege.energyAbilityPenaltyTime += gameDt;
  }

  function openingPlatformProtectionActive149() {
    if (state.runMode !== "campaign" || state.selectedDifficultyId !== "survivor") return false;
    const mapIndex = mapDefinitions.findIndex(map => map.id === currentMap()?.id);
    const completedCount = Math.max(
      Number(profile.completedMaps) || 0,
      0,
      ...Object.values(profile.completedDifficultyMaps || {}).map(value => Number(value) || 0)
    );
    return mapIndex >= 0 && mapIndex < 3 && completedCount < 3;
  }

  function updatePlatformPressure(dt) {
    const platformLookup = siege.platformLookup;
    platformLookup.clear();
    siege.platforms.forEach(platform => {
      platformLookup.set(platform.id, platform);
      platform.v144DirectMass = 0;
      platform.v144DirectCount = 0;
      platform.damageFlash = Math.max(0, (platform.damageFlash || 0) - dt * 2.4);
    });
    for (const enemy of state.enemies) {
      if (!enemy.__siege112 || enemy.hp <= 0 || enemy.flying || !enemy.siegeBreachPlatformId) continue;
      const platform = platformLookup.get(enemy.siegeBreachPlatformId);
      if (!platform) {
        enemy.siegeBreachPlatformId = null;
        continue;
      }
      platform.v144DirectMass += enemy.siegePressureMass || pressureMass(enemy);
      platform.v144DirectCount += 1;
    }

    const toDestroy = [];
    siege.platforms.forEach(platform => {
      const directMass = platform.v144DirectMass || 0;
      const directCount = platform.v144DirectCount || 0;
      let rearMass = 0;
      if (directCount > 0) {
        const hull = platformHull(platform);
        forEachEnemyNear(platform, 132, enemy => {
          if (
            enemy.siegeBreachPlatformId === platform.id
            || !enemy.__siege112
            || enemy.hp <= 0
            || enemy.flying
            || !circleIntersectsRect(enemy.pos, 108, hull)
          ) return;
          rearMass += (enemy.siegePressureMass || pressureMass(enemy)) * 0.32;
        });
      }
      const rawMass = directMass + rearMass;
      const compression = 1 + Math.min(0.24, directCount / 120);
      const preliminaryPressure = Math.pow(rawMass, 0.82) * compression;
      if (preliminaryPressure > PRESSURE_THRESHOLD) {
        platform.pressureTime = Math.min(24, (platform.pressureTime || 0) + dt);
      } else {
        platform.pressureTime = Math.max(0, (platform.pressureTime || 0) - dt * 1.8);
      }
      const sustainedPush = 1 + Math.min(0.25, (platform.pressureTime || 0) / 20 * 0.25);
      const pressure = preliminaryPressure * sustainedPush;
      const excess = Math.max(0, pressure - PRESSURE_THRESHOLD);
      const pressureReduction = hasUpgrade("platformPressure") ? 0.78 : 1;
      const uncappedDamagePerSecond = excess > 0
        ? Math.pow(excess, 1.15) * 2.5 * pressureReduction
        : 0;
      const damagePerSecond = Math.min(platform.maxHp * 0.22, uncappedDamagePerSecond);
      platform.pressure = pressure;
      platform.pressureDps = damagePerSecond;

      if (damagePerSecond > 0) {
        let incomingDamage = damagePerSecond * dt;
        if ((platform.shield || 0) > 0) {
          const absorbed = Math.min(platform.shield, incomingDamage);
          platform.shield -= absorbed;
          incomingDamage -= absorbed;
        }
        platform.hp = Math.max(0, platform.hp - incomingDamage);
        platform.damageFlash = Math.min(1, platform.damageFlash + dt * 2);
      } else {
        if (hasUpgrade("platformAutoRepair") && platform.hp < platform.maxHp) {
          platform.hp = Math.min(platform.maxHp, platform.hp + platform.maxHp * 0.012 * dt);
        }
        if ((platform.maxShield || 0) > 0 && platform.shield < platform.maxShield) {
          platform.shield = Math.min(platform.maxShield, platform.shield + platform.maxShield * 0.075 * dt);
        }
      }
      const nextStage = platformStage(platform);
      if (nextStage !== platform.stage) {
        platform.previousStage = platform.stage;
        platform.stage = nextStage;
      }
      const tenth = Math.floor(platform.hp / Math.max(1, platform.maxHp) * 10);
      if (platform.lastHealthBand !== tenth) {
        platform.lastHealthBand = tenth;
      }
      if (platform.hp <= 0) {
        const hostedTower = state.towers.find(tower => tower.siegePlatformId === platform.id);
        if (hostedTower && openingPlatformProtectionActive149()) {
          platform.hp = 1;
          platform.pressureDps = 0;
          platform.openingEmergencyBrace149 = true;
          if (!platform.openingEmergencyBraceLogged149) {
            platform.openingEmergencyBraceLogged149 = true;
            pushBattleLog("Emergency platform bracing", "TOWER SAVED", "core");
          }
        } else {
          toDestroy.push(platform);
        }
      } else if (platform.openingEmergencyBrace149 && damagePerSecond <= 0) {
        platform.hp = Math.min(platform.maxHp * 0.3, platform.hp + platform.maxHp * 0.06 * dt);
        if (platform.hp >= platform.maxHp * 0.3) platform.openingEmergencyBrace149 = false;
      }
    });
    toDestroy.forEach(destroyPlatform);
  }

  function awardEnemyDeath(enemy) {
    const killingTower = enemy.lastHitTower;
    if (killingTower && state.towers.includes(killingTower)) {
      gainTowerExperience(killingTower, towerExperienceReward(enemy));
    }
    const supportTower = enemy.lastSlowTower;
    if (supportTower && supportTower !== killingTower && state.towers.includes(supportTower)) {
      gainTowerExperience(supportTower, Math.max(1, Math.round(towerExperienceReward(enemy) * 0.35)));
    }
    const biomass = Math.max(0.1, enemy.reward * state.modifiers.rewards / 10);
    state.biomass += biomass;
    if (enemy.boss) {
      const coreReward = hasUpgrade("bossSalvage") ? 4 : 2;
      state.medals += coreReward;
      state.pendingTechCore = state.runMode === "endless" ? generateBossTechCore(enemy) : null;
      if (typeof pushBattleLog === "function") {
        pushBattleLog("Boss defeated", `+${coreReward}`, "core");
        pushBattleLog("Received Tech Core", "+1", "core");
      }
    }
    if (enemy.splitsInto && (enemy.splitDepth || 0) < 1) {
      const count = enemy.splitCount || 2;
      for (let index = 0; index < count; index += 1) {
        spawnEnemy(enemy.splitsInto, enemy.routeIndex || 0, {
          layer: "split",
          parentProgress: enemy.progress,
          localSplit: { x: enemy.pos.x, y: enemy.pos.y },
          fragment: true
        });
      }
    }
    state.score += biomass * 10;
  }

  function resolveEnemyOutcomes() {
    let writeIndex = 0;
    let removed = 0;
    for (let index = 0; index < state.enemies.length; index += 1) {
      const enemy = state.enemies[index];
      if (enemy.__siege112 && enemy.hp <= 0) {
        enemyLifecycle.notifyDeath(enemy);
        awardEnemyDeath(enemy);
        removed += 1;
        continue;
      }
      if (enemy.__siege112 && enemy.siegeReachedBase) {
        state.stability = Math.max(0, state.stability - enemy.damage);
        state.baseHitPulse = 1.25;
        if (state.stability <= 0) completeRun(false);
        removed += 1;
        continue;
      }
      state.enemies[writeIndex] = enemy;
      writeIndex += 1;
    }
    state.enemies.length = writeIndex;
    return removed;
  }

  function motionSlicesForArmy(enemyCount) {
    let slices = enemyCount >= 2200
      ? 4
      : enemyCount >= 1400
        ? 3
        : enemyCount >= 650
          ? 2
          : 1;
    const speed = Math.max(1, Number(state.speed) || 1);
    slices = Math.max(1, Math.ceil(slices / speed));
    return slices;
  }

  function updateSiegeEnemyTimers(enemy, dt) {
    enemy.phaseTimer = (enemy.phaseTimer || 0) + dt;
    if ((enemy.slowTimer || 0) > 0) enemy.slowTimer = Math.max(0, enemy.slowTimer - dt);
    else enemy.slowMultiplier = 1;
    enemy.freezeTimer = Math.max(0, (enemy.freezeTimer || 0) - dt);
    enemy.freezeCooldown = Math.max(0, (enemy.freezeCooldown || 0) - dt);
    if ((enemy.breachTimer || 0) > 0) {
      enemy.breachTimer = Math.max(0, enemy.breachTimer - dt);
      if (enemy.breachTimer <= 0) {
        enemy.breachFactor = 1;
        enemy.breachSlow = 1;
      }
    }
  }

  updateEnemies = function updateEnemiesSiege112(dt) {
    if (!siegeEnabled()) {
      legacy.updateEnemies(dt);
      return;
    }
    ensureLayout();
    ensureSiegeEnemies();
    const allEnemies = state.enemies;
    const legacyEnemies = siege.legacyEnemyScratch;
    legacyEnemies.length = 0;
    for (const enemy of allEnemies) {
      if (enemy.__siege112 && !usesLegacyScriptedMotion(enemy)) {
        updateSiegeEnemyTimers(enemy, dt);
      } else {
        legacyEnemies.push(enemy);
      }
    }
    if (legacyEnemies.length) {
      state.enemies = legacyEnemies;
      legacy.updateEnemies(dt);
      const legacySurvivors = state.enemies;
      state.enemies = allEnemies;
      let writeIndex = 0;
      for (const enemy of allEnemies) {
        if (enemy.__siege112 && !usesLegacyScriptedMotion(enemy)) {
          allEnemies[writeIndex] = enemy;
          writeIndex += 1;
        }
      }
      for (const enemy of legacySurvivors) {
        allEnemies[writeIndex] = enemy;
        writeIndex += 1;
      }
      allEnemies.length = writeIndex;
    }
    ensureSiegeEnemies();
    ensureFlowFields(true);
    const enemyCount = state.enemies.length;
    const slices = motionSlicesForArmy(enemyCount);
    if (siege.motionSlices !== slices) {
      siege.motionSlices = slices;
      siege.motionPhase %= slices;
    }
    siege.motionFrame += 1;
    siege.simulationTime += Math.max(0, dt);
    const phase = siege.motionPhase;
    const motionDt = clamp(Math.max(0, dt) * slices, 1 / 240, 0.12);
    if (
      siege.enemySpatial.enemies !== state.enemies
      || siege.enemySpatial.builtLength !== enemyCount
    ) rebuildSpatial();
    for (const enemy of state.enemies) {
      if (
        !enemy.__siege112
        || usesLegacyScriptedMotion(enemy)
        || enemy.hp <= 0
        || enemy.siegeReachedBase
        || ((enemy.siegeSerial || 0) % slices) !== phase
      ) continue;
      enemy.siegeLastMotionFrame = siege.motionFrame;
      updateEnemyMotion(enemy, motionDt);
    }
    siege.motionPhase = (phase + 1) % slices;
    rebuildSpatial();
    siege.pressureAccumulator += Math.max(0, dt);
    if (siege.pressureAccumulator >= 0.1) {
      updatePlatformPressure(Math.min(0.2, siege.pressureAccumulator));
      siege.pressureAccumulator = 0;
    }
    siege.renderAlpha = 1;
    siege.movementStride = slices;
    const removed = resolveEnemyOutcomes();
    if (removed > 0) rebuildSpatial();
  };

  function drawSiegeEnemySignals() {
    state.enemies.forEach(enemy => {
      if (!enemy.__siege112 || enemy.hp <= 0) return;
      if ((enemy.siegeSeepTimer || 0) > 0 || (enemy.siegeLeakFlash || 0) > 0) {
        const alpha = Math.max(enemy.siegeLeakFlash || 0, clamp(enemy.siegeSeepTimer || 0, 0, 1));
        context.save();
        context.strokeStyle = `rgba(255,201,117,${0.38 + alpha * 0.42})`;
        context.lineWidth = 2;
        context.setLineDash([5, 4]);
        context.beginPath();
        context.ellipse(enemy.pos.x, enemy.pos.y, (enemy.radius || 10) * 1.6, (enemy.radius || 10) * 1.05, 0, 0, Math.PI * 2);
        context.stroke();
        context.setLineDash([]);
        context.restore();
      }
      if ((enemy.siegeContactTimer || 0) > 0) {
        const ratio = clamp(enemy.siegeContactTimer / BASE_CONTACT_TIME, 0, 1);
        context.save();
        context.strokeStyle = `rgba(255,104,92,${0.4 + ratio * 0.45})`;
        context.lineWidth = 2.5;
        context.beginPath();
        context.arc(enemy.pos.x, enemy.pos.y, (enemy.radius || 10) + 8 + ratio * 5, 0, Math.PI * 2);
        context.stroke();
        context.restore();
      }
      if ((enemy.bioHealFlash || 0) > 0) {
        const alpha = clamp(enemy.bioHealFlash, 0, 1);
        context.save();
        context.strokeStyle = `rgba(131,244,168,${0.28 + alpha * 0.52})`;
        context.lineWidth = 2;
        context.beginPath();
        context.arc(enemy.pos.x, enemy.pos.y, (enemy.radius || 10) + 6 + (1 - alpha) * 8, 0, Math.PI * 2);
        context.stroke();
        context.fillStyle = `rgba(169,255,195,${0.42 + alpha * 0.45})`;
        context.font = "900 10px Inter, system-ui, sans-serif";
        context.textAlign = "center";
        context.textBaseline = "middle";
        context.fillText("+", enemy.pos.x, enemy.pos.y - (enemy.radius || 10) - 11);
        context.restore();
      }
      if ((enemy.siegeEjectionFlash || 0) > 0) {
        const alpha = clamp(enemy.siegeEjectionFlash / 0.35, 0, 1);
        context.save();
        context.strokeStyle = `rgba(151,232,205,${0.25 + alpha * 0.45})`;
        context.lineWidth = 2;
        context.beginPath();
        context.arc(
          enemy.pos.x,
          enemy.pos.y,
          (enemy.radius || 10) + 5 + (1 - alpha) * 12,
          0,
          Math.PI * 2
        );
        context.stroke();
        context.restore();
      }
    });
  }

  drawEnemies = function drawEnemiesSiege112() {
    if (!siegeEnabled()) {
      legacy.drawEnemies();
      return;
    }
    state.enemies.forEach(enemy => {
      enemy.underground = false;
      enemy.burrower = false;
    });
    legacy.drawEnemies();
    drawSiegeEnemySignals();
  };

  function layeredWaveGroups(waveIndex) {
    const wave = waveIndex + 1;
    const growth = Math.max(0, waveIndex);
    const groups = [
      {
        layer: "front",
        type: "rush",
        count: Math.min(158, 88 + growth * 8),
        gap: Math.max(0.3, 0.38 - growth * 0.004),
        start: 0
      },
      {
        layer: "mass",
        type: growth % 2 === 0 ? "breaker" : "burrower",
        count: Math.min(34, 14 + Math.ceil(growth * 1.6)),
        gap: Math.max(0.54, 0.78 - growth * 0.012),
        start: 6
      },
      {
        layer: "shield",
        type: "shield",
        count: Math.min(12, 3 + Math.floor(growth * 0.72)),
        gap: Math.max(1.05, 1.5 - growth * 0.025),
        start: 10
      },
      {
        layer: "heavy",
        type: "van",
        count: Math.min(18, 3 + Math.floor(growth * 0.9)),
        gap: Math.max(1.45, 2.5 - growth * 0.055),
        start: 14
      },
      {
        layer: "ranged",
        type: "courier",
        count: Math.min(20, 6 + Math.floor(growth * 1.05)),
        gap: Math.max(0.78, 1.25 - growth * 0.025),
        start: 18
      }
    ];

    if (wave >= 4 && enemyDefinitions.skyWasp) {
      groups.push({
        layer: "air",
        type: wave >= 8 && wave % 3 === 0 ? "skyManta" : "skyWasp",
        count: Math.min(18, 4 + Math.floor(growth * 0.8)),
        gap: Math.max(0.72, 1.1 - growth * 0.018),
        start: 8
      });
    }
    if (wave >= 3 && enemyDefinitions.carrier) {
      groups.push({
        layer: "command",
        type: growth % 2 === 0 ? "carrier" : "shield",
        count: Math.min(5, 1 + Math.floor(growth / 4)),
        gap: 3.2,
        start: 24
      });
    }
    const finalCampaignWave = state.runMode === "campaign" && wave >= currentMap().wavesToWin;
    if (wave % 5 === 0 || finalCampaignWave) {
      groups.push({
        layer: "boss",
        type: "convoy",
        count: finalCampaignWave && currentMap().difficulty > 1.7 ? 2 : 1,
        gap: 4,
        start: 29
      });
    }
    return groups;
  }

  function buildLayeredQueue(waveIndex) {
    const layout = ensureLayout();
    const groups = layeredWaveGroups(waveIndex);
    const queue = [];
    groups.forEach((group, layerIndex) => {
      for (let index = 0; index < group.count; index += 1) {
        const pulse = group.layer === "front" ? Math.floor(index / 14) * 0.035 : Math.floor(index / 5) * 0.06;
        queue.push({
          time: group.start + index * group.gap + pulse,
          type: group.type,
          routeIndex: (index + layerIndex + waveIndex) % layout.spawns.length,
          siegeLayer: group.layer
        });
      }
    });
    return queue.sort((a, b) => a.time - b.time);
  }

  function siegeLayerForEntry(entry) {
    if (entry.siegeLayer) return entry.siegeLayer;
    if (entry.hordeLayer) return entry.hordeLayer;
    const definition = enemyDefinitions[entry.type] || {};
    if (definition.boss) return "boss";
    if (definition.flying) return "air";
    if ((definition.radius || 10) >= 15) return "heavy";
    if (entry.type === "shield" || entry.type === "carrier") return "support";
    if (entry.type === "courier") return "ranged";
    return entry.type === "rush" ? "front" : "mass";
  }

  const HARBOR_WAVES = [
    {
      signal: "CRAWLER PROBE",
      groups: [
        { type: "rush", count: 12, gap: 0.68, start: 0, front: 0, layer: "front" }
      ]
    },
    {
      signal: "WIDE CRAWLER FRONT",
      groups: [
        { type: "rush", count: 18, gap: 0.56, start: 0, front: 0, layer: "front" }
      ]
    },
    {
      signal: "FIRST ARMORED BRUTES",
      groups: [
        { type: "rush", count: 15, gap: 0.52, start: 0, front: 0, layer: "front" },
        { type: "van", count: 2, gap: 1.7, start: 3.4, front: 0, layer: "heavy" }
      ]
    },
    {
      signal: "QUARANTINE GATE PRESSURE",
      groups: [
        { type: "rush", count: 22, gap: 0.44, start: 0, front: 0, layer: "front" },
        { type: "van", count: 3, gap: 1.38, start: 3, front: 0, layer: "heavy" }
      ]
    },
    {
      signal: "SPLITTERS IN THE BASIN",
      groups: [
        { type: "breaker", count: 4, gap: 1.05, start: 0, front: 0, layer: "mass" },
        { type: "rush", count: 20, gap: 0.41, start: 1.2, front: 0, layer: "front" }
      ]
    },
    {
      signal: "RANGED SPORE ESCORT",
      groups: [
        { type: "rush", count: 22, gap: 0.38, start: 0, front: 0, layer: "front" },
        { type: "courier", count: 3, gap: 1.2, start: 3, front: 0, layer: "ranged" },
        { type: "van", count: 3, gap: 1.18, start: 4.4, front: 0, layer: "heavy" }
      ]
    },
    {
      signal: "SHIELDED HARBOR SURGE",
      groups: [
        { type: "shield", count: 4, gap: 1.08, start: 0, front: 0, layer: "shield" },
        { type: "rush", count: 26, gap: 0.34, start: 0.7, front: 0, layer: "front" },
        { type: "breaker", count: 5, gap: 0.88, start: 3.8, front: 0, layer: "mass" }
      ]
    },
    {
      signal: "ALPHA BRUTE AND FULL SIEGE MASS",
      groups: [
        { type: "rush", count: 30, gap: 0.3, start: 0, front: 0, layer: "front" },
        { type: "van", count: 7, gap: 0.82, start: 1.8, front: 0, layer: "heavy" },
        { type: "courier", count: 4, gap: 0.94, start: 4.1, front: 0, layer: "ranged" },
        { type: "convoy", count: 1, gap: 4, start: 7.2, front: 0, layer: "boss" }
      ]
    }
  ];

  function harborWavePlan(waveIndex) {
    return HARBOR_WAVES[
      Math.min(Math.max(0, waveIndex), HARBOR_WAVES.length - 1)
    ];
  }

  function buildHarborQueue(waveIndex) {
    const plan = harborWavePlan(waveIndex);
    const queue = [];
    plan.groups.forEach(group => {
      for (let index = 0; index < group.count; index += 1) {
        queue.push({
          time: group.start + index * group.gap,
          type: group.type,
          routeIndex: 0,
          siegeLayer: group.layer
        });
      }
    });
    return queue.sort((left, right) => left.time - right.time);
  }

  const TWIN_BREACH_WAVES = [
    {
      signal: "UPPER PROBE, LOWER DELAY",
      groups: [
        { type: "rush", count: 9, gap: 0.62, start: 0, front: 0, layer: "front" },
        { type: "rush", count: 6, gap: 0.7, start: 4.2, front: 1, layer: "front" }
      ]
    },
    {
      signal: "LOWER MASS, UPPER ARMOR",
      groups: [
        { type: "rush", count: 12, gap: 0.56, start: 0, front: 1, layer: "front" },
        { type: "van", count: 2, gap: 1.55, start: 3.8, front: 0, layer: "heavy" }
      ]
    },
    {
      signal: "ALTERNATING BREACHES",
      groups: [
        { type: "rush", count: 16, gap: 0.48, start: 0, front: "alternate", layer: "front" },
        { type: "courier", count: 2, gap: 1.4, start: 4.5, front: "alternate", layer: "ranged" }
      ]
    },
    {
      signal: "SYNCHRONIZED SPLITTERS",
      groups: [
        { type: "rush", count: 20, gap: 0.44, start: 0, front: "alternate", layer: "front" },
        { type: "breaker", count: 4, gap: 1.05, start: 3.2, front: "alternate", layer: "mass" }
      ]
    },
    {
      signal: "ASYMMETRIC PRESSURE",
      groups: [
        { type: "van", count: 5, gap: 1.12, start: 0, front: 0, layer: "heavy" },
        { type: "rush", count: 18, gap: 0.4, start: 0.8, front: 1, layer: "front" },
        { type: "courier", count: 2, gap: 1.4, start: 4.2, front: "alternate", layer: "ranged" }
      ]
    },
    {
      signal: "HEALING BASIN TEST",
      groups: [
        { type: "breaker", count: 6, gap: 0.82, start: 0, front: "alternate", layer: "mass" },
        { type: "rush", count: 18, gap: 0.38, start: 1.6, front: "alternate", layer: "front" },
        { type: "courier", count: 3, gap: 1.15, start: 4.8, front: "alternate", layer: "ranged" }
      ]
    },
    {
      signal: "SHIELDED TWIN FRONT",
      groups: [
        { type: "shield", count: 4, gap: 1.2, start: 0, front: "alternate", layer: "shield" },
        { type: "rush", count: 20, gap: 0.34, start: 0.7, front: "alternate", layer: "front" },
        { type: "van", count: 4, gap: 1.1, start: 4.2, front: "alternate", layer: "heavy" }
      ]
    },
    {
      signal: "FULL BASIN CONVERGENCE",
      groups: [
        { type: "breaker", count: 8, gap: 0.7, start: 0, front: "alternate", layer: "mass" },
        { type: "van", count: 6, gap: 0.92, start: 1.4, front: "alternate", layer: "heavy" },
        { type: "courier", count: 4, gap: 1, start: 3.4, front: "alternate", layer: "ranged" },
        { type: "rush", count: 20, gap: 0.31, start: 4.8, front: "alternate", layer: "front" }
      ]
    },
    {
      signal: "TITAN ABOVE, SIEGE MASS BELOW",
      groups: [
        { type: "rush", count: 24, gap: 0.28, start: 0, front: "alternate", layer: "front" },
        { type: "shield", count: 6, gap: 0.88, start: 2.1, front: "alternate", layer: "shield" },
        { type: "van", count: 8, gap: 0.78, start: 3.6, front: 1, layer: "heavy" },
        { type: "convoy", count: 1, gap: 4, start: 7.2, front: 0, layer: "boss" }
      ]
    }
  ];

  function twinBreachWavePlan(waveIndex) {
    return TWIN_BREACH_WAVES[Math.min(Math.max(0, waveIndex), TWIN_BREACH_WAVES.length - 1)];
  }

  function buildTwinBreachQueue(waveIndex) {
    const plan = twinBreachWavePlan(waveIndex);
    const queue = [];
    plan.groups.forEach((group, groupIndex) => {
      for (let index = 0; index < group.count; index += 1) {
        const front = group.front === "alternate"
          ? (index + groupIndex + waveIndex) % 2
          : Math.max(0, Math.min(1, Number(group.front) || 0));
        queue.push({
          time: group.start + index * group.gap,
          type: group.type,
          routeIndex: front,
          siegeLayer: group.layer
        });
      }
    });
    return queue.sort((left, right) => left.time - right.time);
  }

  const ORBITAL_HIGHWAY_WAVES = [
    {
      signal: "FREIGHT DECK PROBE",
      groups: [
        { type: "rush", count: 9, gap: 0.62, start: 0, front: 0, layer: "front" },
        { type: "skyWasp", count: 4, gap: 0.78, start: 2.6, front: "air", layer: "air" }
      ]
    },
    {
      signal: "SERVICE LIFT DESCENT",
      groups: [
        { type: "rush", count: 11, gap: 0.56, start: 0, front: 1, layer: "front" },
        { type: "skyWasp", count: 6, gap: 0.68, start: 2.2, front: "air", layer: "air" }
      ]
    },
    {
      signal: "CROSS-DECK PRESSURE",
      groups: [
        { type: "rush", count: 14, gap: 0.5, start: 0, front: "alternateGround", layer: "front" },
        { type: "breaker", count: 3, gap: 1.18, start: 3, front: 0, layer: "mass" },
        { type: "skyWasp", count: 7, gap: 0.6, start: 1.8, front: "air", layer: "air" }
      ]
    },
    {
      signal: "RELAY CALIBRATION WINDOW",
      groups: [
        { type: "rush", count: 16, gap: 0.46, start: 0, front: "alternateGround", layer: "front" },
        { type: "van", count: 3, gap: 1.28, start: 3.2, front: 1, layer: "heavy" },
        { type: "skyWasp", count: 10, gap: 0.52, start: 1.4, front: "air", layer: "air" }
      ]
    },
    {
      signal: "ARMORED DECK SPLIT",
      groups: [
        { type: "shield", count: 3, gap: 1.2, start: 0, front: "alternateGround", layer: "shield" },
        { type: "rush", count: 18, gap: 0.42, start: 0.8, front: "alternateGround", layer: "front" },
        { type: "skyManta", count: 2, gap: 1.65, start: 4.4, front: "air", layer: "air" }
      ]
    },
    {
      signal: "FREIGHT IMPACT COLUMN",
      groups: [
        { type: "breaker", count: 6, gap: 0.86, start: 0, front: 0, layer: "mass" },
        { type: "van", count: 4, gap: 1.08, start: 1.5, front: 1, layer: "heavy" },
        { type: "skyWasp", count: 12, gap: 0.46, start: 2.4, front: "air", layer: "air" }
      ]
    },
    {
      signal: "AIRSPACE SATURATION",
      groups: [
        { type: "rush", count: 18, gap: 0.38, start: 0, front: "alternateGround", layer: "front" },
        { type: "courier", count: 3, gap: 1.08, start: 3.5, front: "alternateGround", layer: "ranged" },
        { type: "skyWasp", count: 14, gap: 0.4, start: 0.8, front: "air", layer: "air" },
        { type: "skyManta", count: 3, gap: 1.38, start: 4.2, front: "air", layer: "air" }
      ]
    },
    {
      signal: "HEAVY DECK ASSAULT",
      groups: [
        { type: "shield", count: 5, gap: 0.96, start: 0, front: "alternateGround", layer: "shield" },
        { type: "breaker", count: 8, gap: 0.72, start: 0.8, front: "alternateGround", layer: "mass" },
        { type: "van", count: 6, gap: 0.88, start: 2.4, front: "alternateGround", layer: "heavy" },
        { type: "skyWasp", count: 10, gap: 0.42, start: 2.1, front: "air", layer: "air" }
      ]
    },
    {
      signal: "THREE-FRONT LOCKDOWN",
      groups: [
        { type: "rush", count: 24, gap: 0.32, start: 0, front: "alternateGround", layer: "front" },
        { type: "shield", count: 6, gap: 0.82, start: 1.4, front: "alternateGround", layer: "shield" },
        { type: "courier", count: 4, gap: 0.9, start: 3.2, front: "alternateGround", layer: "ranged" },
        { type: "skyManta", count: 4, gap: 1.16, start: 3.8, front: "air", layer: "air" }
      ]
    },
    {
      signal: "TITAN CONVOY AND AIR SWARM",
      groups: [
        { type: "rush", count: 26, gap: 0.28, start: 0, front: "alternateGround", layer: "front" },
        { type: "shield", count: 7, gap: 0.72, start: 1.2, front: "alternateGround", layer: "shield" },
        { type: "van", count: 8, gap: 0.72, start: 2.8, front: "alternateGround", layer: "heavy" },
        { type: "skyWasp", count: 16, gap: 0.34, start: 1.4, front: "air", layer: "air" },
        { type: "skyManta", count: 5, gap: 1.02, start: 4.2, front: "air", layer: "air" },
        { type: "convoy", count: 1, gap: 4, start: 7.4, front: 0, layer: "boss" }
      ]
    }
  ];

  function orbitalHighwayWavePlan(waveIndex) {
    return ORBITAL_HIGHWAY_WAVES[
      Math.min(Math.max(0, waveIndex), ORBITAL_HIGHWAY_WAVES.length - 1)
    ];
  }

  function buildOrbitalHighwayQueue(waveIndex) {
    const plan = orbitalHighwayWavePlan(waveIndex);
    const queue = [];
    plan.groups.forEach((group, groupIndex) => {
      for (let index = 0; index < group.count; index += 1) {
        const flying = Boolean(enemyDefinitions[group.type]?.flying);
        const front = flying || group.front === "air"
          ? 2
          : group.front === "alternateGround"
            ? (index + groupIndex + waveIndex) % 2
            : Math.max(0, Math.min(1, Number(group.front) || 0));
        queue.push({
          time: group.start + index * group.gap,
          type: group.type,
          routeIndex: front,
          siegeLayer: group.layer
        });
      }
    });
    return queue.sort((left, right) => left.time - right.time);
  }

  const CRYO_CANYON_WAVES = [
    {
      signal: "WESTERN WHITEOUT PROBE",
      groups: [
        { type: "rush", count: 10, gap: 0.66, start: 0, front: 0, layer: "front" }
      ]
    },
    {
      signal: "GLACIER FRACTURE OPENS",
      groups: [
        { type: "rush", count: 12, gap: 0.58, start: 0, front: 1, layer: "front" },
        { type: "van", count: 2, gap: 1.7, start: 3.8, front: 1, layer: "heavy" }
      ]
    },
    {
      signal: "TWO-FRONT FREEZE",
      groups: [
        { type: "rush", count: 18, gap: 0.5, start: 0, front: "alternate", layer: "front" },
        { type: "van", count: 2, gap: 1.5, start: 3.6, front: 0, layer: "heavy" }
      ]
    },
    {
      signal: "WHITEOUT WING SUPPORT",
      groups: [
        { type: "rush", count: 18, gap: 0.45, start: 0, front: "alternate", layer: "front" },
        { type: "skyWasp", count: 6, gap: 0.68, start: 2.4, front: "alternate", layer: "air" }
      ]
    },
    {
      signal: "ARMORED THERMAL DIVIDE",
      groups: [
        { type: "rush", count: 20, gap: 0.42, start: 0, front: 0, layer: "front" },
        { type: "van", count: 5, gap: 1.05, start: 1.8, front: 1, layer: "heavy" }
      ]
    },
    {
      signal: "SPLITTER CONVERGENCE",
      groups: [
        { type: "breaker", count: 6, gap: 0.86, start: 0, front: "alternate", layer: "mass" },
        { type: "rush", count: 18, gap: 0.38, start: 1.2, front: "alternate", layer: "front" },
        { type: "courier", count: 3, gap: 1.18, start: 4.6, front: "alternate", layer: "ranged" }
      ]
    },
    {
      signal: "SHIELDED BLIZZARD FRONT",
      groups: [
        { type: "shield", count: 4, gap: 1.05, start: 0, front: "alternate", layer: "shield" },
        { type: "rush", count: 24, gap: 0.34, start: 0.8, front: "alternate", layer: "front" },
        { type: "skyWasp", count: 8, gap: 0.52, start: 2.6, front: "alternate", layer: "air" }
      ]
    },
    {
      signal: "THERMAL CONTROL UNDER PRESSURE",
      groups: [
        { type: "breaker", count: 8, gap: 0.72, start: 0, front: "alternate", layer: "mass" },
        { type: "van", count: 6, gap: 0.9, start: 1.4, front: "alternate", layer: "heavy" },
        { type: "courier", count: 4, gap: 0.95, start: 3.6, front: "alternate", layer: "ranged" }
      ]
    },
    {
      signal: "DUAL WHITEOUT SATURATION",
      groups: [
        { type: "rush", count: 28, gap: 0.3, start: 0, front: "alternate", layer: "front" },
        { type: "shield", count: 6, gap: 0.82, start: 1.4, front: "alternate", layer: "shield" },
        { type: "skyManta", count: 4, gap: 1.18, start: 3.5, front: "alternate", layer: "air" }
      ]
    },
    {
      signal: "CRYO TITAN CONVERGENCE",
      groups: [
        { type: "rush", count: 30, gap: 0.27, start: 0, front: "alternate", layer: "front" },
        { type: "shield", count: 6, gap: 0.75, start: 1.2, front: "alternate", layer: "shield" },
        { type: "van", count: 8, gap: 0.74, start: 2.5, front: "alternate", layer: "heavy" },
        { type: "skyWasp", count: 12, gap: 0.4, start: 2.1, front: "alternate", layer: "air" },
        { type: "convoy", count: 1, gap: 4, start: 7.2, front: 1, layer: "boss" }
      ]
    }
  ];

  function cryoCanyonWavePlan(waveIndex) {
    return CRYO_CANYON_WAVES[
      Math.min(Math.max(0, waveIndex), CRYO_CANYON_WAVES.length - 1)
    ];
  }

  function buildCryoCanyonQueue(waveIndex) {
    const plan = cryoCanyonWavePlan(waveIndex);
    const queue = [];
    plan.groups.forEach((group, groupIndex) => {
      for (let index = 0; index < group.count; index += 1) {
        const front = group.front === "alternate"
          ? (index + groupIndex + waveIndex) % 2
          : Math.max(0, Math.min(1, Number(group.front) || 0));
        queue.push({
          time: group.start + index * group.gap,
          type: group.type,
          routeIndex: front,
          siegeLayer: group.layer
        });
      }
    });
    return queue.sort((left, right) => left.time - right.time);
  }

  const BIOMASS_REFINERY_WAVES = [
    {
      signal: "NORTH INTAKE PROBE",
      groups: [
        { type: "rush", count: 11, gap: 0.64, start: 0, front: 0, layer: "front" }
      ]
    },
    {
      signal: "SOUTH INTAKE OPENS",
      groups: [
        { type: "rush", count: 13, gap: 0.58, start: 0, front: 1, layer: "front" },
        { type: "courier", count: 2, gap: 1.35, start: 3.2, front: 1, layer: "ranged" }
      ]
    },
    {
      signal: "DUAL EXTRACTION FLOW",
      groups: [
        { type: "rush", count: 18, gap: 0.5, start: 0, front: "alternate", layer: "front" },
        { type: "van", count: 2, gap: 1.45, start: 3.4, front: "alternate", layer: "heavy" }
      ]
    },
    {
      signal: "CLUSTER RAIDER WINDOW",
      groups: [
        { type: "breaker", count: 4, gap: 1.02, start: 0, front: "alternate", layer: "mass" },
        { type: "rush", count: 18, gap: 0.43, start: 1.2, front: "alternate", layer: "front" }
      ]
    },
    {
      signal: "HARVEST LINE PRESSURE",
      groups: [
        { type: "rush", count: 22, gap: 0.39, start: 0, front: "alternate", layer: "front" },
        { type: "van", count: 5, gap: 1.02, start: 2, front: "alternate", layer: "heavy" },
        { type: "courier", count: 3, gap: 1.18, start: 4.5, front: "alternate", layer: "ranged" }
      ]
    },
    {
      signal: "DIGESTION LAKE CONVERGENCE",
      groups: [
        { type: "breaker", count: 7, gap: 0.8, start: 0, front: "alternate", layer: "mass" },
        { type: "rush", count: 20, gap: 0.36, start: 1.1, front: "alternate", layer: "front" },
        { type: "courier", count: 4, gap: 1.02, start: 4.2, front: "alternate", layer: "ranged" }
      ]
    },
    {
      signal: "SHIELDED EXTRACTION RAID",
      groups: [
        { type: "shield", count: 5, gap: 1, start: 0, front: "alternate", layer: "shield" },
        { type: "rush", count: 24, gap: 0.33, start: 0.8, front: "alternate", layer: "front" },
        { type: "van", count: 5, gap: 0.92, start: 3.1, front: "alternate", layer: "heavy" }
      ]
    },
    {
      signal: "REFINERY BREACH TEAMS",
      groups: [
        { type: "courier", count: 7, gap: 0.82, start: 0, front: "alternate", layer: "ranged" },
        { type: "breaker", count: 8, gap: 0.7, start: 1.2, front: "alternate", layer: "mass" },
        { type: "rush", count: 22, gap: 0.32, start: 2.3, front: "alternate", layer: "front" }
      ]
    },
    {
      signal: "FULL DELTA SATURATION",
      groups: [
        { type: "rush", count: 30, gap: 0.28, start: 0, front: "alternate", layer: "front" },
        { type: "shield", count: 6, gap: 0.82, start: 1.2, front: "alternate", layer: "shield" },
        { type: "van", count: 7, gap: 0.78, start: 2.7, front: "alternate", layer: "heavy" },
        { type: "courier", count: 5, gap: 0.9, start: 4.2, front: "alternate", layer: "ranged" }
      ]
    },
    {
      signal: "REFINERY TITAN EXTRACTION",
      groups: [
        { type: "rush", count: 32, gap: 0.26, start: 0, front: "alternate", layer: "front" },
        { type: "shield", count: 7, gap: 0.74, start: 1.1, front: "alternate", layer: "shield" },
        { type: "breaker", count: 9, gap: 0.64, start: 2.1, front: "alternate", layer: "mass" },
        { type: "van", count: 8, gap: 0.7, start: 3.2, front: "alternate", layer: "heavy" },
        { type: "convoy", count: 1, gap: 4, start: 7.2, front: 1, layer: "boss" }
      ]
    }
  ];

  function biomassRefineryWavePlan(waveIndex) {
    return BIOMASS_REFINERY_WAVES[
      Math.min(Math.max(0, waveIndex), BIOMASS_REFINERY_WAVES.length - 1)
    ];
  }

  function buildBiomassRefineryQueue(waveIndex) {
    const plan = biomassRefineryWavePlan(waveIndex);
    const queue = [];
    plan.groups.forEach((group, groupIndex) => {
      for (let index = 0; index < group.count; index += 1) {
        const front = group.front === "alternate"
          ? (index + groupIndex + waveIndex) % 2
          : Math.max(0, Math.min(1, Number(group.front) || 0));
        queue.push({
          time: group.start + index * group.gap,
          type: group.type,
          routeIndex: front,
          siegeLayer: group.layer
        });
      }
    });
    return queue.sort((left, right) => left.time - right.time);
  }

  const SHATTERED_DISTRICT_WAVES = [
    {
      signal: "CIVIC BREACH PROBE",
      groups: [
        { type: "rush", count: 12, gap: 0.66, start: 0, front: 0, layer: "front" }
      ]
    },
    {
      signal: "TRANSIT BREACH OPENS",
      groups: [
        { type: "rush", count: 14, gap: 0.58, start: 0, front: 1, layer: "front" },
        { type: "courier", count: 2, gap: 1.3, start: 3.4, front: 1, layer: "ranged" }
      ]
    },
    {
      signal: "WESTERN BLACKOUT",
      groups: [
        { type: "rush", count: 18, gap: 0.5, start: 0, front: "westAlternate", layer: "front" },
        { type: "van", count: 2, gap: 1.45, start: 3.5, front: "westAlternate", layer: "heavy" }
      ]
    },
    {
      signal: "TOWER COLLAPSE ERUPTION",
      groups: [
        { type: "rush", count: 14, gap: 0.46, start: 0, front: 2, layer: "front" },
        { type: "skyWasp", count: 5, gap: 0.66, start: 2.4, front: 2, layer: "air" }
      ]
    },
    {
      signal: "THREE-BLOCK CONVERGENCE",
      groups: [
        { type: "rush", count: 22, gap: 0.42, start: 0, front: "all", layer: "front" },
        { type: "breaker", count: 4, gap: 1.02, start: 3.1, front: "all", layer: "mass" }
      ]
    },
    {
      signal: "ASYMMETRIC ARMORED COLUMNS",
      groups: [
        { type: "van", count: 5, gap: 1.02, start: 0, front: 0, layer: "heavy" },
        { type: "rush", count: 20, gap: 0.38, start: 0.9, front: 1, layer: "front" },
        { type: "courier", count: 3, gap: 1.12, start: 4.2, front: 2, layer: "ranged" }
      ]
    },
    {
      signal: "JUNCTION SPLITTER SURGE",
      groups: [
        { type: "rush", count: 24, gap: 0.35, start: 0, front: "all", layer: "front" },
        { type: "breaker", count: 6, gap: 0.82, start: 1.7, front: "all", layer: "mass" },
        { type: "skyWasp", count: 7, gap: 0.52, start: 3.1, front: "all", layer: "air" }
      ]
    },
    {
      signal: "SHIELDED BLACKOUT",
      groups: [
        { type: "shield", count: 5, gap: 0.96, start: 0, front: "all", layer: "shield" },
        { type: "rush", count: 26, gap: 0.33, start: 0.7, front: "all", layer: "front" },
        { type: "van", count: 5, gap: 0.94, start: 3.5, front: "all", layer: "heavy" }
      ]
    },
    {
      signal: "RANGED JUNCTION RAID",
      groups: [
        { type: "courier", count: 5, gap: 0.86, start: 0, front: "all", layer: "ranged" },
        { type: "burrower", count: 6, gap: 0.72, start: 1.2, front: "all", layer: "mass" },
        { type: "rush", count: 24, gap: 0.31, start: 2.1, front: "all", layer: "front" }
      ]
    },
    {
      signal: "HEAVY THREE-SECTOR CONVERGENCE",
      groups: [
        { type: "van", count: 8, gap: 0.8, start: 0, front: "all", layer: "heavy" },
        { type: "breaker", count: 8, gap: 0.68, start: 1.1, front: "all", layer: "mass" },
        { type: "skyManta", count: 3, gap: 1.18, start: 3.4, front: "all", layer: "air" }
      ]
    },
    {
      signal: "FULL DISTRICT SATURATION",
      groups: [
        { type: "rush", count: 30, gap: 0.28, start: 0, front: "all", layer: "front" },
        { type: "shield", count: 7, gap: 0.78, start: 1.2, front: "all", layer: "shield" },
        { type: "skyWasp", count: 12, gap: 0.4, start: 2.4, front: "all", layer: "air" }
      ]
    },
    {
      signal: "BLACKOUT TITAN AT THE JUNCTION",
      groups: [
        { type: "rush", count: 32, gap: 0.26, start: 0, front: "all", layer: "front" },
        { type: "van", count: 9, gap: 0.72, start: 1.4, front: "all", layer: "heavy" },
        { type: "courier", count: 5, gap: 0.84, start: 3.2, front: "all", layer: "ranged" },
        { type: "convoy", count: 1, gap: 4, start: 7.2, front: 2, layer: "boss" }
      ]
    }
  ];

  const REACTOR_RING_WAVES = [
    {
      signal: "SINGLE LOCK PROBE",
      groups: [
        { type: "rush", count: 12, gap: 0.64, start: 0, layer: "front" }
      ]
    },
    {
      signal: "SINGLE LOCK RANGED ESCORT",
      groups: [
        { type: "rush", count: 14, gap: 0.56, start: 0, layer: "front" },
        { type: "courier", count: 2, gap: 1.28, start: 3.3, layer: "ranged" }
      ]
    },
    {
      signal: "SINGLE LOCK ARMOR TEST",
      groups: [
        { type: "rush", count: 16, gap: 0.5, start: 0, layer: "front" },
        { type: "van", count: 3, gap: 1.22, start: 3.2, layer: "heavy" }
      ]
    },
    {
      signal: "DUAL LOCK SYNCHRONIZATION",
      groups: [
        { type: "rush", count: 20, gap: 0.44, start: 0, layer: "front" },
        { type: "breaker", count: 4, gap: 1, start: 2.7, layer: "mass" }
      ]
    },
    {
      signal: "DUAL LOCK SHIELD COLUMN",
      groups: [
        { type: "shield", count: 4, gap: 1.02, start: 0, layer: "shield" },
        { type: "rush", count: 22, gap: 0.39, start: 0.8, layer: "front" }
      ]
    },
    {
      signal: "DUAL LOCK HEAVY PRESSURE",
      groups: [
        { type: "van", count: 6, gap: 0.9, start: 0, layer: "heavy" },
        { type: "courier", count: 4, gap: 0.95, start: 2.1, layer: "ranged" },
        { type: "rush", count: 20, gap: 0.36, start: 2.8, layer: "front" }
      ]
    },
    {
      signal: "DUAL LOCK SUBTERRANEAN RAID",
      groups: [
        { type: "burrower", count: 6, gap: 0.72, start: 0, layer: "mass" },
        { type: "shield", count: 5, gap: 0.86, start: 1.1, layer: "shield" },
        { type: "rush", count: 22, gap: 0.34, start: 2, layer: "front" }
      ]
    },
    {
      signal: "THREE LOCKS ENGAGED",
      groups: [
        { type: "rush", count: 28, gap: 0.31, start: 0, layer: "front" },
        { type: "breaker", count: 8, gap: 0.7, start: 1.6, layer: "mass" }
      ]
    },
    {
      signal: "TRIUNE AIRSPACE PRESSURE",
      groups: [
        { type: "shield", count: 7, gap: 0.78, start: 0, layer: "shield" },
        { type: "skyWasp", count: 10, gap: 0.43, start: 1, layer: "air" },
        { type: "rush", count: 26, gap: 0.3, start: 2.1, layer: "front" }
      ]
    },
    {
      signal: "ALL FOUR LOCKS ENGAGED",
      groups: [
        { type: "van", count: 8, gap: 0.74, start: 0, layer: "heavy" },
        { type: "courier", count: 5, gap: 0.84, start: 1.4, layer: "ranged" },
        { type: "rush", count: 28, gap: 0.28, start: 2.5, layer: "front" }
      ]
    },
    {
      signal: "FULL-RING CONTAINMENT FAILURE",
      groups: [
        { type: "burrower", count: 8, gap: 0.62, start: 0, layer: "mass" },
        { type: "skyManta", count: 4, gap: 1.06, start: 1.2, layer: "air" },
        { type: "shield", count: 8, gap: 0.7, start: 2.2, layer: "shield" }
      ]
    },
    {
      signal: "FOUR-WAY TITAN ENCIRCLEMENT",
      groups: [
        { type: "rush", count: 34, gap: 0.25, start: 0, layer: "front" },
        { type: "breaker", count: 10, gap: 0.58, start: 1.2, layer: "mass" },
        { type: "shield", count: 8, gap: 0.64, start: 2.4, layer: "shield" },
        { type: "convoy", count: 2, gap: 3.4, start: 7.2, layer: "boss" }
      ]
    }
  ];

  function shatteredDistrictWavePlan(waveIndex) {
    return SHATTERED_DISTRICT_WAVES[
      Math.min(Math.max(0, waveIndex), SHATTERED_DISTRICT_WAVES.length - 1)
    ];
  }

  function frontForThreeWayGroup(group, groupIndex, memberIndex, waveIndex) {
    if (group.front === "all") return (memberIndex + groupIndex + waveIndex) % 3;
    if (group.front === "westAlternate") {
      return (memberIndex + groupIndex + waveIndex) % 2;
    }
    return Math.max(0, Math.min(2, Number(group.front) || 0));
  }

  function buildShatteredDistrictQueue(waveIndex) {
    const plan = shatteredDistrictWavePlan(waveIndex);
    const queue = [];
    plan.groups.forEach((group, groupIndex) => {
      for (let index = 0; index < group.count; index += 1) {
        queue.push({
          time: group.start + index * group.gap,
          type: group.type,
          routeIndex: frontForThreeWayGroup(group, groupIndex, index, waveIndex),
          siegeLayer: group.layer
        });
      }
    });
    return queue.sort((left, right) => left.time - right.time);
  }

  function reactorRingWavePlan(waveIndex) {
    return REACTOR_RING_WAVES[
      Math.min(Math.max(0, waveIndex), REACTOR_RING_WAVES.length - 1)
    ];
  }

  function buildReactorRingQueue(waveIndex) {
    const plan = reactorRingWavePlan(waveIndex);
    const activeEntrances = state.reactorRing88?.activeEntrances?.length
      ? [...state.reactorRing88.activeEntrances]
      : [0];
    const queue = [];
    plan.groups.forEach((group, groupIndex) => {
      for (let index = 0; index < group.count; index += 1) {
        queue.push({
          time: group.start + index * group.gap,
          type: group.type,
          routeIndex: activeEntrances[
            (index + groupIndex + waveIndex) % activeEntrances.length
          ],
          siegeLayer: group.layer
        });
      }
    });
    return queue.sort((left, right) => left.time - right.time);
  }

  startWave = function startWaveSiege112() {
    if (!siegeEnabled()) {
      legacy.startWave();
      return;
    }
    ensureLayout();
    const waveIndex = state.wave;
    const mapId = currentMap()?.id;
    const harbor = mapId === "harbor" && state.runMode === "campaign";
    const twinBreach = mapId === "twinBreach" && state.runMode === "campaign";
    const orbitalHighway = mapId === "orbitalHighway" && state.runMode === "campaign";
    const cryoCanyon = mapId === "cryoCanyon" && state.runMode === "campaign";
    const biomassRefinery = mapId === "biomassRefinery" && state.runMode === "campaign";
    const shatteredDistrict = mapId === "shatteredDistrict" && state.runMode === "campaign";
    const reactorRing = mapId === "reactorRing" && state.runMode === "campaign";
    const deployedGroups = harbor
      ? harborWavePlan(waveIndex).groups.map(group => ({ ...group }))
      : twinBreach
        ? twinBreachWavePlan(waveIndex).groups.map(group => ({ ...group }))
        : orbitalHighway
          ? orbitalHighwayWavePlan(waveIndex).groups.map(group => ({ ...group }))
          : cryoCanyon
            ? cryoCanyonWavePlan(waveIndex).groups.map(group => ({ ...group }))
            : biomassRefinery
              ? biomassRefineryWavePlan(waveIndex).groups.map(group => ({ ...group }))
              : shatteredDistrict
                ? shatteredDistrictWavePlan(waveIndex).groups.map(group => ({ ...group }))
                : reactorRing
                  ? reactorRingWavePlan(waveIndex).groups.map(group => ({ ...group }))
                  : legacy.previewWaveGroups();
    legacy.startWave();
    if (!state.runningWave) return;
    if (harbor) {
      const plan = harborWavePlan(waveIndex);
      state.spawnQueue = buildHarborQueue(waveIndex);
      state.spawnTimer = 0;
      pushBattleLog(
        `Outer Hive Breach wave ${waveIndex + 1}/${currentMap().wavesToWin}`,
        plan.signal,
        ""
      );
    } else if (twinBreach) {
      const plan = twinBreachWavePlan(waveIndex);
      state.spawnQueue = buildTwinBreachQueue(waveIndex);
      state.spawnTimer = 0;
      pushBattleLog(
        `Twin Breach wave ${waveIndex + 1}/${currentMap().wavesToWin}`,
        plan.signal,
        ""
      );
    } else if (orbitalHighway) {
      const plan = orbitalHighwayWavePlan(waveIndex);
      state.spawnQueue = buildOrbitalHighwayQueue(waveIndex);
      state.spawnTimer = 0;
      pushBattleLog(
        `Orbital Highway wave ${waveIndex + 1}/${currentMap().wavesToWin}`,
        plan.signal,
        ""
      );
    } else if (cryoCanyon) {
      const plan = cryoCanyonWavePlan(waveIndex);
      state.spawnQueue = buildCryoCanyonQueue(waveIndex);
      state.spawnTimer = 0;
      pushBattleLog(
        `Cryo Canyon wave ${waveIndex + 1}/${currentMap().wavesToWin}`,
        plan.signal,
        ""
      );
    } else if (biomassRefinery) {
      const plan = biomassRefineryWavePlan(waveIndex);
      state.spawnQueue = buildBiomassRefineryQueue(waveIndex);
      state.spawnTimer = 0;
      pushBattleLog(
        `Biomass Refinery wave ${waveIndex + 1}/${currentMap().wavesToWin}`,
        plan.signal,
        ""
      );
    } else if (shatteredDistrict) {
      const plan = shatteredDistrictWavePlan(waveIndex);
      state.spawnQueue = buildShatteredDistrictQueue(waveIndex);
      state.spawnTimer = 0;
      pushBattleLog(
        `Shattered District wave ${waveIndex + 1}/${currentMap().wavesToWin}`,
        plan.signal,
        ""
      );
    } else if (reactorRing) {
      const plan = reactorRingWavePlan(waveIndex);
      state.spawnQueue = buildReactorRingQueue(waveIndex);
      state.spawnTimer = 0;
      pushBattleLog(
        `Reactor Ring wave ${waveIndex + 1}/${currentMap().wavesToWin}`,
        plan.signal,
        ""
      );
    }
    const spawnCount = Math.max(1, ensureLayout().spawns.length);
    state.spawnQueue.forEach((entry, index) => {
      entry.routeIndex = Number.isFinite(entry.routeIndex)
        ? Math.abs(entry.routeIndex) % spawnCount
        : index % spawnCount;
      entry.siegeLayer = siegeLayerForEntry(entry);
    });
    siege.activeWaveIndex = waveIndex;
    siege.waveLayers = deployedGroups.map(group => ({
      ...group,
      layer: group.hordeLayer || siegeLayerForEntry(group)
    }));
    if (globalThis.__bioCoreHorde110?.state) {
      globalThis.__bioCoreHorde110.state.active = false;
    }
    hudRenderCache.upcoming = "";
    ui.startWave.disabled = true;
  };

  previewWaveGroups = function previewWaveGroupsSiege112() {
    if (!siegeEnabled()) return legacy.previewWaveGroups();
    const mapId = currentMap()?.id;
    if (mapId === "harbor" && state.runMode === "campaign") {
      const waveIndex = Math.min(
        currentMap().wavesToWin - 1,
        state.wave + (state.runningWave ? 1 : 0)
      );
      return harborWavePlan(waveIndex).groups.map(group => ({
        type: group.type,
        count: group.count,
        gap: group.gap,
        hordeLayer: group.layer
      }));
    }
    if (mapId === "twinBreach" && state.runMode === "campaign") {
      const waveIndex = Math.min(
        currentMap().wavesToWin - 1,
        state.wave + (state.runningWave ? 1 : 0)
      );
      return twinBreachWavePlan(waveIndex).groups.map(group => ({
        type: group.type,
        count: group.count,
        gap: group.gap,
        hordeLayer: group.layer
      }));
    }
    if (mapId === "orbitalHighway" && state.runMode === "campaign") {
      const waveIndex = Math.min(
        currentMap().wavesToWin - 1,
        state.wave + (state.runningWave ? 1 : 0)
      );
      return orbitalHighwayWavePlan(waveIndex).groups.map(group => ({
        type: group.type,
        count: group.count,
        gap: group.gap,
        hordeLayer: group.layer
      }));
    }
    if (mapId === "cryoCanyon" && state.runMode === "campaign") {
      const waveIndex = Math.min(
        currentMap().wavesToWin - 1,
        state.wave + (state.runningWave ? 1 : 0)
      );
      return cryoCanyonWavePlan(waveIndex).groups.map(group => ({
        type: group.type,
        count: group.count,
        gap: group.gap,
        hordeLayer: group.layer
      }));
    }
    if (mapId === "biomassRefinery" && state.runMode === "campaign") {
      const waveIndex = Math.min(
        currentMap().wavesToWin - 1,
        state.wave + (state.runningWave ? 1 : 0)
      );
      return biomassRefineryWavePlan(waveIndex).groups.map(group => ({
        type: group.type,
        count: group.count,
        gap: group.gap,
        hordeLayer: group.layer
      }));
    }
    if (mapId === "shatteredDistrict" && state.runMode === "campaign") {
      const waveIndex = Math.min(
        currentMap().wavesToWin - 1,
        state.wave + (state.runningWave ? 1 : 0)
      );
      return shatteredDistrictWavePlan(waveIndex).groups.map(group => ({
        type: group.type,
        count: group.count,
        gap: group.gap,
        hordeLayer: group.layer
      }));
    }
    if (mapId === "reactorRing" && state.runMode === "campaign") {
      const waveIndex = Math.min(
        currentMap().wavesToWin - 1,
        state.wave + (state.runningWave ? 1 : 0)
      );
      return reactorRingWavePlan(waveIndex).groups.map(group => ({
        type: group.type,
        count: group.count,
        gap: group.gap,
        hordeLayer: group.layer
      }));
    }
    return legacy.previewWaveGroups();
  };

  wavesUntilBoss = function wavesUntilBossSiege112() {
    if (!siegeEnabled()) return legacy.wavesUntilBoss();
    if (
      (
        currentMap()?.id === "harbor"
        || currentMap()?.id === "twinBreach"
        || currentMap()?.id === "orbitalHighway"
        || currentMap()?.id === "cryoCanyon"
        || currentMap()?.id === "biomassRefinery"
        || currentMap()?.id === "shatteredDistrict"
        || currentMap()?.id === "reactorRing"
      )
      && state.runMode === "campaign"
    ) {
      return Math.max(1, currentMap().wavesToWin - state.wave);
    }
    return legacy.wavesUntilBoss();
  };

  update = function updateSiege112(delta) {
    if (!siegeEnabled()) {
      legacy.update(delta);
      return;
    }
    const cooldownBefore = Object.fromEntries(
      Object.entries(state.runAbilities || {}).map(([id, runtime]) => [
        id,
        Math.max(0, runtime?.cooldownRemaining || 0)
      ])
    );
    legacy.update(delta);
    applyEnergyAbilityRecoveryPenalty(delta, cooldownBefore);
    updateSpecialSites(delta);
    ensureSiegeEnemies();
    if (globalThis.__bioCoreHorde110?.state) globalThis.__bioCoreHorde110.state.active = false;
  };

  resetRun = function resetRunSiege112() {
    legacy.resetRun();
    resetSiegeState();
    if (globalThis.__bioCoreHorde110?.state) globalThis.__bioCoreHorde110.state.active = false;
    buildTowerBar();
    syncUI();
  };

  canvas.addEventListener("pointermove", event => {
    if (!siegeEnabled() || state.screen !== "game") return;
    const point = canvasPoint(event);
    siege.pointer = point;
    if (state.selectedTowerId === PLATFORM_BUILD_ID) {
      state.placementGhost.visible = true;
      updatePlatformDrag(point);
      canvas.style.cursor = "crosshair";
      return;
    }
    const definition = towerDefinitions[state.selectedTowerId];
    if (!definition) return;
    const host = definition.kind === "infrastructure"
      ? infrastructurePoint(point)
      : towerHostAt(point, definition);
    if (host) {
      state.placementGhost.x = host.x;
      state.placementGhost.y = host.y;
    }
  });

  canvas.addEventListener("pointerdown", event => {
    if (!siegeEnabled() || state.selectedTowerId !== PLATFORM_BUILD_ID || !siege.buildDrag.active) return;
    siege.buildDrag.pointerId = event.pointerId;
    try {
      canvas.setPointerCapture(event.pointerId);
    } catch {
      // Pointer capture is an enhancement, not a simulation dependency.
    }
  });

  canvas.addEventListener("pointerup", event => {
    if (!siegeEnabled() || state.selectedTowerId !== PLATFORM_BUILD_ID) return;
    if (siege.buildDrag.pointerId != null && event.pointerId !== siege.buildDrag.pointerId) return;
    updatePlatformDrag(canvasPoint(event));
    commitPlatformDrag();
    try {
      if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
    } catch {
      // Ignore browsers without pointer capture support.
    }
  });

  canvas.addEventListener("pointercancel", () => {
    if (siege.buildDrag.active) cancelPlatformDrag();
  });

  document.addEventListener("keydown", event => {
    if (!siegeEnabled() || state.screen !== "game") return;
    if (event.code === "KeyP") {
      event.preventDefault();
      selectBuildOption(PLATFORM_BUILD_ID);
    }
    if (event.code === "Escape" && siege.buildDrag.active) {
      event.preventDefault();
      cancelPlatformDrag();
    }
  });

  function cellState(col, row) {
    if (!siegeEnabled()) return "legacy";
    const point = cellCenter(col, row);
    const layout = ensureLayout();
    if (layout.terrain.some(item =>
      terrainCurrentlyBlocked(item)
      && terrainContainsPoint(item, point)
    )) return "forbidden";
    const building = layout.objects.find(item =>
      pointInRect(point, structurePlacementRect(item))
    );
    if (building) {
      if (building.ruined) return "ruins";
      return building.buildable && pointInRect(point, building)
        ? "prepared"
        : "occupied";
    }
    if (siege.platforms.some(platform => pointInRect(point, platformAllocation(platform)))) return "occupied";
    if (siege.rubble.some(rubble => pointInRect(point, rubbleHull(rubble)))) return "ruins";
    return "free";
  }

  const harborMap116 = mapDefinitions.find(map => map.id === "harbor");
  if (harborMap116) {
    harborMap116.name = "Outer Hive Breach";
    harborMap116.type = "Quarantine Harbor Siege";
    harborMap116.biome = "Flooded Cargo Quarantine";
    harborMap116.difficulty = 1;
    harborMap116.wavesToWin = 8;
    harborMap116.terrain = "One broad hive front enters a flooded cargo basin, divides around dock structures and a grounded freighter, then recombines at the quarantine gate. There is no fixed road.";
    harborMap116.threats = "Crawler mass, first armored pressure, splitters, ranged organisms and one Alpha Brute assault the same player-shaped harbor defense.";
    harborMap116.mechanicTitle = "Four-Platform Gate";
    harborMap116.mechanicText = "The reactor walls leave one reinforced opening sized for the four free starting Platforms. Build the full gate for a direct pressure defense, or spend Platforms inside the basin to redirect the horde into longer firing lanes.";
    harborMap116.introText = "This is the first free-siege lesson. The horde enters as one broad living mass and chooses open space around every dock structure. Use the four marked sockets at the quarantine gate for a complete wall, or create your own kill route through the cargo basin. The crane High Platform grants +30% range.";
    harborMap116.battleCamera = { zoom: 0.7, offsetX: -18, offsetY: 0 };
  }

  const twinBreachMap114 = mapDefinitions.find(map => map.id === "twinBreach");
  if (twinBreachMap114) {
    twinBreachMap114.type = "Dual Fault Siege";
    twinBreachMap114.biome = "Shattered Reactor Basin";
    twinBreachMap114.difficulty = 1.16;
    twinBreachMap114.terrain = "Two wide breach fronts advance around a primary fault wall before entering one open reactor basin. There is no fixed road.";
    twinBreachMap114.threats = "Alternating fronts become synchronized, heavy organisms threaten a damaged roof, and the final Bio-Titan attacks above a lower siege mass.";
    twinBreachMap114.mechanicTitle = "Specialist Construction Sites";
    twinBreachMap114.mechanicText = "High Platforms extend range but reject Cannon. The Energy Platform empowers Electro while slowing core ability recovery. A Damaged Roof can collapse. A Biological Platform is cheaper but heals the horde until purified.";
    twinBreachMap114.introText = "Read both breach fronts, spend the four free Platforms on your own defensive lines, and decide which specialist sites are worth their risks. The two hordes choose their own routes and recombine inside the shared reactor basin.";
    twinBreachMap114.battleCamera = { zoom: 0.72, offsetX: -18, offsetY: 0 };
  }

  const orbitalHighwayMap115 = mapDefinitions.find(map => map.id === "orbitalHighway");
  if (orbitalHighwayMap115) {
    orbitalHighwayMap115.name = "Orbital Highway";
    orbitalHighwayMap115.type = "Three-Front Orbital Siege";
    orbitalHighwayMap115.biome = "Fractured Low-Orbit Transit Junction";
    orbitalHighwayMap115.difficulty = 1.32;
    orbitalHighwayMap115.wavesToWin = 10;
    orbitalHighwayMap115.terrain = "Two surviving transit decks wrap around a central vacuum rupture. Ground organisms enter through separate freight and service breaches, while flying organisms cross the open void directly.";
    orbitalHighwayMap115.threats = "Ground pressure alternates between two isolated decks, airborne groups ignore every chasm, and the final wave combines a Bio-Titan convoy with a full air swarm.";
    orbitalHighwayMap115.mechanicTitle = "Three-Front Airspace";
    orbitalHighwayMap115.mechanicText = "The freight deck, service lift and aerial corridor are independent fronts. Restore the Anti-Air Relay for 35 materials, then decide when its 1 material per second drain is worth improved tracking and +25% damage against flying enemies.";
    orbitalHighwayMap115.introText = "The old straight highway is gone. Build separate defenses on the freight and service decks, keep anti-air coverage across the central rupture, and restore the relay before the sky becomes saturated. High Platforms cover the void, Damaged Roofs offer risky firing positions, and the Energy Platform controls the final merge.";
    orbitalHighwayMap115.battleCamera = { zoom: 0.68, offsetX: -18, offsetY: -2 };
  }

  const cryoCanyonMap118 = mapDefinitions.find(map => map.id === "cryoCanyon");
  if (cryoCanyonMap118) {
    cryoCanyonMap118.name = "Cryo Canyon";
    cryoCanyonMap118.type = "Dual-Front Thermal Siege";
    cryoCanyonMap118.biome = "Cryogenic Coolant Basin";
    cryoCanyonMap118.difficulty = 1.42;
    cryoCanyonMap118.wavesToWin = 10;
    cryoCanyonMap118.terrain = "An upper whiteout front and a lower glacier fracture enter through two clearly marked western borders, then converge around one frozen coolant lake. The old zigzag road and scattered rooftop field are gone.";
    cryoCanyonMap118.threats = "Alternating ground fronts become synchronized under long blizzards, then gain flying support, shield carriers and a final Cryo Titan convergence.";
    cryoCanyonMap118.mechanicTitle = "Thermal Divide";
    cryoCanyonMap118.mechanicText = "Blizzards reduce normal tower range. H-1 through H-4 are full-size warm pads that preserve range. The Thermal Vent can clear the storm, and the large Thermal Control roof supports four standard 80x80 tower sockets.";
    cryoCanyonMap118.introText = "There is no fixed road. Read the upper and lower western entry borders, shape both fronts with Platforms and use warm pads when the whiteout closes in. The Thermal Vent remains at the north control station. Its purge restores visibility and normal range for 12 seconds.";
    cryoCanyonMap118.battleCamera = { zoom: 0.68, offsetX: -18, offsetY: -3 };
  }

  const biomassRefineryMap119 = mapDefinitions.find(map => map.id === "biomassRefinery");
  if (biomassRefineryMap119) {
    biomassRefineryMap119.name = "Biomass Refinery";
    biomassRefineryMap119.type = "Living Extraction Siege";
    biomassRefineryMap119.biome = "Toxic Processing Delta";
    biomassRefineryMap119.difficulty = 1.55;
    biomassRefineryMap119.wavesToWin = 10;
    biomassRefineryMap119.terrain = "Two visible western intake fronts divide around a central living refinery core and two irregular digestion lakes. The old loop road and eight-roof perimeter are gone.";
    biomassRefineryMap119.threats = "Active clusters create local raider surges, ranged organisms attack nearby Refineries, and later waves synchronize both extraction fronts before a final Refinery Titan.";
    biomassRefineryMap119.mechanicTitle = "Harvest Or Burn";
    biomassRefineryMap119.mechanicText = "Connect a nearby Refinery for steady income while a cluster remains a physical barrier, or destroy it for immediate resources and permanently open a faster route for the horde.";
    biomassRefineryMap119.introText = "There is no fixed road. Hold the north and south intake fronts, decide which living clusters should remain as profitable cover and which should be burned, and protect every nearby Refinery from cluster raiders. The B-H distillation platform grants +30% range and cannot support Cannon.";
    biomassRefineryMap119.battleCamera = { zoom: 0.68, offsetX: -18, offsetY: -2 };
  }

  const shatteredDistrictMap120 = mapDefinitions.find(
    map => map.id === "shatteredDistrict"
  );
  if (shatteredDistrictMap120) {
    shatteredDistrictMap120.name = "Shattered District";
    shatteredDistrictMap120.type = "Three-Front Ruined City Siege";
    shatteredDistrictMap120.biome = "Collapsed Megacity";
    shatteredDistrictMap120.difficulty = 1.68;
    shatteredDistrictMap120.wavesToWin = 12;
    shatteredDistrictMap120.terrain = "Three staggered western breach bands cross a wide ruined city filled with collapsed homes, broken civic towers, craters and two faded decorative avenues before reaching the reactor quarter.";
    shatteredDistrictMap120.threats = "Single-sector probes escalate into asymmetric armored columns, a third collapse front and full three-sector convergence through the shattered blocks.";
    shatteredDistrictMap120.mechanicTitle = "Blackout Front Escalation";
    shatteredDistrictMap120.mechanicText = "The Civic and Transit breaches are introduced separately. The central Tower Collapse opens on wave 4, and from wave 5 all three border bands can attack together. Build one connected defense that can turn toward changing pressure.";
    shatteredDistrictMap120.introText = "The distant camera exposes the whole ruined city. The two faded avenues are decorative remnants only, not fixed enemy paths. Read the upper and lower western entry borders first, then reserve coverage for the announced Tower Collapse between them. Buildings, housing shells, craters and the sunken exchange shape the horde naturally. D-H grants +30% range and rejects Cannon, while D-R is a four-impact Damaged Roof.";
    shatteredDistrictMap120.battleCamera = { zoom: 0.54, offsetX: -28, offsetY: -6 };
  }

  const motherNestMap120 = mapDefinitions.find(map => map.id === "motherNest");
  if (motherNestMap120) {
    motherNestMap120.name = "Mother Nest";
    motherNestMap120.type = "Living Brood Basin Siege";
    motherNestMap120.biome = "Open Brood Basin";
    motherNestMap120.difficulty = 1.9;
    motherNestMap120.wavesToWin = 13;
    motherNestMap120.terrain = "Three external fronts enter a roadless living basin around four peripheral nests and one central cocoon. The old artery road and rectangular nest chambers are gone.";
    motherNestMap120.threats = "Every surviving nest releases local reinforcements, external pressure reaches three borders, volatile eggs hatch during battle and the final Colossus crosses the basin directly.";
    motherNestMap120.mechanicTitle = "Living Nest Territory";
    motherNestMap120.mechanicText = "Peripheral nests remain invulnerable while sealed and open only to spawn. Destroying a nest removes its physical construction blocker and opens that clearing. After wave 13 the central cocoon hatches a Colossus that walks directly to the reactor and crushes towers.";
    motherNestMap120.introText = "There is no fixed road. Hold the upper, lower and crown entry borders while watching each nest opening timer. Destroyed nests become real construction ground. Keep the center-to-reactor corridor expendable because the final Colossus ignores every normal route. M-H grants +30% range and rejects Cannon; M-B is a discounted Biological Platform with its usual healing risk.";
    motherNestMap120.battleCamera = { zoom: 0.66, offsetX: -22, offsetY: -3 };
  }

  const reactorRingMap120 = mapDefinitions.find(map => map.id === "reactorRing");
  if (reactorRingMap120) {
    reactorRingMap120.name = "Reactor Ring";
    reactorRingMap120.type = "Four-Lock Containment Siege";
    reactorRingMap120.biome = "Circular Reactor Fortress";
    reactorRingMap120.difficulty = 2.02;
    reactorRingMap120.wavesToWin = 12;
    reactorRingMap120.terrain = "Four breach locks surround a circular containment basin. Northwest, northeast, southeast and southwest sectors independently feed the central reactor.";
    reactorRingMap120.threats = "Random single-lock pressure becomes synchronized dual-lock and triple-lock assault, then a full four-direction attack with air support and two Bio-Titans.";
    reactorRingMap120.mechanicTitle = "Rotating Lock Pressure";
    reactorRingMap120.mechanicText = "Waves 1-3 activate one random lock, waves 4-7 activate two locks, waves 8-9 activate three locks, and waves 10-12 attack from all four locks simultaneously. The visible edge markers reveal every active sector.";
    reactorRingMap120.introText = "The old route is gone and the central containment geometry is circular. Build permanent coverage around all four lock sectors because the final three waves attack from every direction at once. R-H is the central long-range position and rejects Cannon. R-E accelerates Electro but slows core ability recovery while occupied.";
    reactorRingMap120.battleCamera = { zoom: 0.7, offsetX: -12, offsetY: -2 };
  }
  const legacyRingEntrances120 = globalThis.__bioCorePass88?.entrances;
  if (legacyRingEntrances120?.length >= 4) {
    legacyRingEntrances120[0].shortLabel = "NORTHWEST";
    legacyRingEntrances120[0].label = "NORTHWEST LOCK";
    legacyRingEntrances120[1].shortLabel = "SOUTHEAST";
    legacyRingEntrances120[1].label = "SOUTHEAST LOCK";
    legacyRingEntrances120[2].shortLabel = "SOUTHWEST";
    legacyRingEntrances120[2].label = "SOUTHWEST LOCK";
    legacyRingEntrances120[3].shortLabel = "NORTHEAST";
    legacyRingEntrances120[3].label = "NORTHEAST LOCK";
  }

  const preservedMapMechanics = new Map(mapDefinitions.map(map => [
    map.id,
    {
      title: map.mechanicTitle || "",
      text: map.mechanicText || "",
      intro: map.introText || ""
    }
  ]));

  const mapSiegeAdaptations = {
    harbor: "Quarantine Harbor is rebuilt from zero with no legacy road or rooftop layout. A single broad hive front divides around flooded berths, dock offices and a grounded freighter before reaching the four-socket reactor gate.",
    twinBreach: "Twin Fault Citadel is rebuilt from zero with no legacy tunnel or fixed road. Two wide fronts move around the primary fault and make independent routing decisions before converging inside an open specialist-site basin.",
    cryoCanyon: "Thermal Divide is rebuilt from zero with no legacy zigzag road, old rooftop field or inherited route geometry. Upper Whiteout and lower Glacier Fracture borders remain visible on the left edge while both fronts converge around one coolant lake. The Thermal Vent and four full-size warm pads preserve the weather mechanic.",
    orbitalHighway: "Orbital Rupture Junction is rebuilt from zero with no legacy road or rooftop row. Freight and service organisms use separate surviving decks, flying organisms cross the vacuum rupture directly, and all three fronts meet only inside the final power merge.",
    biomassRefinery: "Living Refinery Delta is rebuilt from zero with no legacy loop road or eight-roof perimeter. Two intake fronts flow around procedural digestion lakes and a central processing core. Every active cluster remains profitable cover, while burning it opens a faster movement channel.",
    shatteredDistrict: "Ruined Megacity is rebuilt from zero with a distant camera, dense destroyed city blocks, collapsed homes, craters and two low-contrast decorative avenues. Three western breach bands remain free-navigation fronts rather than fixed roads.",
    motherNest: "Brood Basin is rebuilt from zero with no legacy artery road or rectangular nest chambers. Three external fronts surround four dynamic nest clearings, and the direct central Colossus corridor remains open.",
    reactorRing: "Fourfold Containment uses four lock sectors around a circular center. Pressure escalates from one and two random locks to three locks, then all four sectors attack simultaneously in waves 10-12.",
    orbitalCore: "Ground Zero keeps its launch preparation, four eggs, Brood Titans, rocket ascent and antiviral finale. The wider camera exposes the full ruined missile-base perimeter, six prepared tactical roofs with eleven full-size sockets, outer military structures and sixteen independent perimeter attack sectors."
  };

  function validateSiege() {
    const enemies = state.enemies.filter(enemy => enemy.__siege112);
    const invisible = enemies.filter(enemy => enemy.underground || !Number.isFinite(enemy.pos?.x) || !Number.isFinite(enemy.pos?.y));
    const offEntry = enemies.filter(enemy => enemy.spawnOrigin !== "hordeFront" && enemy.spawnOrigin !== "visibleSplit");
    const invalidTowers = state.towers.filter(tower => {
      if (towerDefinitions[tower.id]?.kind === "infrastructure") return false;
      if (tower.siegePlatformId) {
        const platform = platformById(tower.siegePlatformId);
        return !platform || Math.abs(tower.x - platform.x) > 0.1 || Math.abs(tower.y - platform.y) > 0.1;
      }
      if (tower.buildingId) {
        const building = ensureLayout().objects.find(item => item.id === tower.buildingId);
        const slots = roofSlotsFor(building);
        const slot = slots.find(item => item.id === tower.buildingSlotId)
          || [...slots].sort(
            (left, right) => distance(left, tower) - distance(right, tower)
          )[0];
        return !building
          || !building.buildable
          || !slot
          || Math.abs(tower.x - slot.x) > 0.1
          || Math.abs(tower.y - slot.y) > 0.1
          || siteAllowsTower(building, towerDefinitions[tower.id]).allowed === false;
      }
      return true;
    });
    const roofValidation = ensureLayout().objects
      .filter(building => building.buildable)
      .map(building => {
        const slots = roofSlotsFor(building);
        const occupancy = roofSlotOccupancy(building);
        const towers = state.towers.filter(tower => tower.buildingId === building.id);
        const assignedIds = towers.map(tower => {
          if (slots.some(slot => slot.id === tower.buildingSlotId)) return tower.buildingSlotId;
          return [...slots].sort(
            (left, right) => distance(left, tower) - distance(right, tower)
          )[0]?.id || null;
        });
        const uniqueAssignments = new Set(assignedIds.filter(Boolean));
        const minimumSlotDistance = slots.length < 2
          ? null
          : Math.min(
              ...slots.flatMap((slot, slotIndex) =>
                slots
                  .slice(slotIndex + 1)
                  .map(other => distance(slot, other))
              )
            );
        return {
          id: building.id,
          capacity: slots.length,
          occupied: occupancy.size,
          towerCount: towers.length,
          duplicateAssignments: Math.max(0, assignedIds.length - uniqueAssignments.size),
          singleTowerSlot: Boolean(building.singleTowerSlot || building.siteType),
          slotSizes: [...new Set(slots.map(slot => slot.size))],
          slotHullSizes: [...new Set(slots.map(slot => slot.hullSize))],
          minimumSlotDistance,
          fullSizeSockets: slots.every(slot =>
            slot.size === ROOF_SLOT_SIZE
            && slot.hullSize === ROOF_SLOT_HULL
            && slot.visualScale === 1
          )
        };
      });
    const duplicateRoofSlots = roofValidation.reduce(
      (total, building) => total + building.duplicateAssignments,
      0
    );
    const siteValidation = specialSites().map(site => {
      const tower = towerOnSite(site);
      const restriction = tower ? siteAllowsTower(site, towerDefinitions[tower.id]) : { allowed: true };
      return {
        id: site.id,
        code: site.siteCode,
        type: site.siteType,
        occupiedBy: tower?.id || null,
        validTower: restriction.allowed,
        cleaned: Boolean(site.cleaned),
        cleanseProgress: Number((site.cleanseProgress || 0).toFixed(2)),
        roofHits: site.roofHits || 0,
        roofMaxHits: site.roofMaxHits || 0,
        roofCollapsed: Boolean(site.roofCollapsed)
      };
    });
    const organicTerrain = ensureLayout().terrain
      .filter(item => item.organic)
      .map(item => ({
        id: item.id,
        pointCount: item.shapePoints?.length || 0,
        areaRatio: Number((
          polygonArea(item.shapePoints || [])
          / Math.max(1, item.width * item.height)
        ).toFixed(3)),
        collisionAligned: Array.isArray(item.shapePoints)
          && item.shapePoints.length >= 6
      }));
    return {
      version: VERSION,
      mapId: currentMap()?.id,
      grid: {
        cell: GRID,
        cols: ensureLayout().gridCols,
        rows: ensureLayout().gridRows,
        bounds: { ...ensureLayout().navBounds }
      },
      platformSize: { cells: PLATFORM_CELLS, pixels: PLATFORM_SIZE, hullPixels: PLATFORM_HULL },
      towerFootprint: { cells: TOWER_CELLS, pixels: TOWER_FOOTPRINT },
      roofSocketSize: {
        pixels: ROOF_SLOT_SIZE,
        hullPixels: ROOF_SLOT_HULL,
        towerVisualScale: 1
      },
      platformDockOverlap: PLATFORM_DOCK_OVERLAP,
      platforms: siege.platforms.length,
      rubble: siege.rubble.length,
      freePlatforms: siege.freePlatforms,
      activeEnemies: enemies.length,
      invisibleEnemies: invisible.length,
      invalidEnemyOrigins: offEntry.length,
      invalidTowerHosts: invalidTowers.length,
      duplicateRoofSlots,
      totalRoofCapacity: roofValidation.reduce(
        (total, building) => total + building.capacity,
        0
      ),
      roofSites: roofValidation,
      entranceSpawns: siege.entranceSpawns,
      localSplitSpawns: siege.localSplitSpawns,
      invalidSpawns: siege.invalidSpawns,
      leakAttempts: siege.leakAttempts,
      successfulLeaks: siege.successfulLeaks,
      platformBreaks: siege.platformBreaks,
      obstacleAvoidanceTurns: siege.obstacleAvoidanceTurns,
      buildingCollisionStops: siege.buildingCollisionStops,
      stuckRecoveries: siege.stuckRecoveries,
      platformBreachChoices: siege.platformBreachChoices,
      constructionEjections: siege.constructionEjections,
      runtimeEjections: siege.runtimeEjections,
      stallRecoveries: siege.stallRecoveries,
      directionReversals: siege.directionReversals,
      bioHealPulses: siege.bioHealPulses,
      bioHealingDone: Number(siege.bioHealingDone.toFixed(2)),
      cleanedBiologicalSites: siege.cleanedBiologicalSites,
      collapsedDamagedRoofs: siege.collapsedDamagedRoofs,
      energyAbilityPenaltyTime: Number(siege.energyAbilityPenaltyTime.toFixed(2)),
      flowRebuilds: siege.flowRebuilds,
      lastFieldBuildMs: Number(siege.lastFieldBuildMs.toFixed(2)),
      spawnFronts: ensureLayout().spawns.length,
      physicalMapObjects: ensureLayout().objects.length,
      physicalTerrainObjects: ensureLayout().terrain.length,
      redesigned: ensureLayout().redesigned,
      designName: ensureLayout().designName,
      designSummary: ensureLayout().designSummary,
      specialSites: siteValidation,
      specialSiteCount: siteValidation.length,
      shapeSeed: ensureLayout().shapeSeed,
      organicTerrain,
      organicTerrainShapeCount: organicTerrain.length,
      organicTerrainAligned: organicTerrain.every(item => item.collisionAligned),
      harborGateTutorialVisible: harborGateTutorialVisible(),
      harborGateTutorialLearned: harborGateTutorialLearned(),
      legacyHarborLayerDisabled: currentMap()?.id !== "harbor"
        || Boolean(
          ensureLayout().disableDecorativeRoad
          && ensureLayout().designName === "Quarantine Harbor"
          && ensureLayout().objects.every(item => !item.id.startsWith("harbor-building-"))
        ),
      legacyTwinLayerDisabled: currentMap()?.id !== "twinBreach"
        || Boolean(ensureLayout().disableDecorativeRoad && ensureLayout().designName === "Twin Fault Citadel"),
      legacyOrbitalLayerDisabled: currentMap()?.id !== "orbitalHighway"
        || Boolean(
          ensureLayout().disableDecorativeRoad
          && ensureLayout().designName === "Orbital Rupture Junction"
          && ensureLayout().objects.every(item => !item.id.startsWith("orbital-roof-"))
        ),
      legacyCryoLayerDisabled: currentMap()?.id !== "cryoCanyon"
        || Boolean(
          ensureLayout().disableDecorativeRoad
          && ensureLayout().designName === "Thermal Divide"
          && ensureLayout().objects.every(item =>
            item.id === "cryo-thermal-vent"
            || item.id === "cryo-control-roof"
            || item.id.startsWith("cryo-warm-pad-")
          )
        ),
      legacyBiomassLayerDisabled: currentMap()?.id !== "biomassRefinery"
        || Boolean(
          ensureLayout().disableDecorativeRoad
          && ensureLayout().designName === "Living Refinery Delta"
          && ensureLayout().objects.every(item => !item.id.startsWith("bio-pad-"))
          && ensureLayout().decorativeRoads.length === 0
        ),
      legacyShatteredLayerDisabled: currentMap()?.id !== "shatteredDistrict"
        || Boolean(
          ensureLayout().disableDecorativeRoad
          && ensureLayout().designName === "Ruined Megacity"
          && ensureLayout().objects.every(item => !item.id.startsWith("district-building-"))
          && ensureLayout().decorativeRoads.length === 0
        ),
      legacyMotherLayerDisabled: currentMap()?.id !== "motherNest"
        || Boolean(
          ensureLayout().disableDecorativeRoad
          && ensureLayout().designName === "Brood Basin"
          && ensureLayout().decorativeRoads.length === 0
        ),
      legacyReactorRingLayerDisabled: currentMap()?.id !== "reactorRing"
        || Boolean(
          ensureLayout().disableDecorativeRoad
          && ensureLayout().designName === "Fourfold Containment"
          && ensureLayout().objects.every(item => !item.id.startsWith("ring-sight-"))
          && ensureLayout().decorativeRoads.length === 0
        ),
      originalMechanicPreserved: (() => {
        const original = preservedMapMechanics.get(currentMap()?.id);
        return Boolean(
          original
          && original.title === (currentMap()?.mechanicTitle || "")
          && original.text === (currentMap()?.mechanicText || "")
          && original.intro === (currentMap()?.introText || "")
        );
      })()
    };
  }

  mapDefinitions.forEach(map => {
    const original = preservedMapMechanics.get(map.id);
    map.siegeOriginalMechanicTitle = original?.title || "";
    map.siegeOriginalMechanicText = original?.text || "";
  });

  const legacyBuildCampaignMapV2 = buildCampaignMapV2;
  buildCampaignMapV2 = function buildCampaignMapV2Siege119() {
    legacyBuildCampaignMapV2();
    if (!state.campaignBriefingOpen || !siegeEnabled() || !ui.campaignMapText) return;
    if (ui.campaignMapText.querySelector?.(".siege-v123-briefing")) return;
    const briefing = document.createElement("span");
    briefing.className = "campaign-mechanic siege-v123-briefing";
    const adaptation = mapSiegeAdaptations[currentMap()?.id] || "The original mission mechanic remains active while ground enemies use free navigation through the physical map.";
    const design = ensureLayout();
    const designLabel = design.designName ? `<b>Battlefield:</b> ${design.designName}. ` : "";
    const harborRules = currentMap()?.id === "harbor" && harborGateTutorialVisible()
      ? ` <b>Quarantine gate:</b> four marked sockets span the opening between the north and south reactor walls. A complete line uses all four free Platforms and forces the horde to apply pressure. Leaving the gate open lets you spend Platforms inside the flooded basin to create a longer route. The C-H crane site grants +30% range and cannot support Cannon.`
      : "";
    const twinRules = currentMap()?.id === "twinBreach"
      ? ` <b>Special sites:</b> H-N and H-S grant +30% range but reject Cannon. E-0 makes Electro fire 20% faster and recover from overheat 35% faster, but every occupied Energy Platform slows core ability recovery by 20%. D-R grants +18% height range and collapses after 5 heavy impacts, automatically returning 50% of the installed tower cost. B-X discounts its first contaminated-site tower by 25%, heals nearby enemies for 4% every 4 seconds, and becomes a normal site after 24 seconds of occupied combat cleansing.`
      : "";
    const orbitalRules = currentMap()?.id === "orbitalHighway"
      ? ` <b>Three fronts:</b> the Freight Breach and Service Lift carry ground organisms around opposite sides of the vacuum rupture. The Air Corridor crosses every void directly. Restore the central Anti-Air Relay for 35 materials and switch it on only when needed, because it drains 1 material each second. H-S and H-F grant +30% range but reject Cannon. D-S and D-F collapse after 4 heavy impacts and automatically return 50% of the installed tower cost. E-M improves Electro but slows core ability recovery while occupied.`
      : "";
    const cryoRules = currentMap()?.id === "cryoCanyon"
      ? ` <b>Thermal Divide:</b> the upper Western Whiteout and lower Glacier Fracture are independent entry fronts, both clearly marked on the left edge. H-1 through H-4 ignore the blizzard range penalty. Activate the Thermal Vent when its heat reaches 100% to clear the storm for 12 seconds. The Thermal Control roof has four full-size tower sockets.`
      : "";
    const biomassRules = currentMap()?.id === "biomassRefinery"
      ? ` <b>Living clusters:</b> active and harvested clusters remain physical barriers. Connect a Refinery within 132 px for steady income, or burn a cluster for immediate resources and permanently open its shortcut. Both digestion lakes receive a new irregular shoreline each run, and the visible water contour is the exact blocked construction area. B-H grants +30% range and rejects Cannon.`
      : "";
    const districtRules = currentMap()?.id === "shatteredDistrict"
      ? ` <b>Ruined city escalation:</b> the upper Civic and lower Transit breaches are introduced first. The central Tower Collapse opens on wave 4, and all three fronts participate from wave 5. The two faded roads are decorative and do not control enemy navigation. D-H grants +30% range and rejects Cannon. D-R collapses after 4 heavy impacts.`
      : "";
    const motherRules = currentMap()?.id === "motherNest"
      ? ` <b>Living territory:</b> sealed nests are invulnerable and physically block construction. During a spawning window their exposed cores can be destroyed. A destroyed nest immediately opens its clearing for Platforms and navigation. The final Colossus walks directly from the central cocoon to the reactor.`
      : "";
    const ringRules = currentMap()?.id === "reactorRing"
      ? ` <b>Rotating locks:</b> one random lock attacks in waves 1-3, two locks attack in waves 4-7, three locks attack in waves 8-9, and all four locks attack together in waves 10-12. Active edge markers glow amber. R-H grants +30% range and rejects Cannon. R-E improves Electro but slows core ability recovery while occupied.`
      : "";
    const platformRule = expandedPlatformEnabled()
      ? `Every researched Platform occupies a 10x8 grid allocation and accepts two full-size tower sockets.`
      : `Every Platform occupies 8x8 grid cells and accepts one centered 4x4 tower.`;
    briefing.innerHTML = `${designLabel}<b>Siege adaptation:</b> ${adaptation}${harborRules}${twinRules}${orbitalRules}${cryoRules}${biomassRules}${districtRules}${motherRules}${ringRules} Deploy 4 free Platforms, then pay ${activePlatformBuildCost()} materials each. Platforms and structures use the same 10 px collision grid: exact edge contact is allowed, while every visible structure cell remains blocked. ${platformRule} Platforms redirect ground enemies, break under concentrated pressure and leave slowing ruins. Every roof socket reserves the same 80x80 construction area and uses the same 72x72 visible deck as a standard Platform, so tower models stay at 1:1 scale. Large ordinary roofs provide up to ${MAX_ROOF_SLOTS} separate full-size tower slots. Special sites remain single-slot and keep their displayed tower restrictions.`;
    ui.campaignMapText.appendChild(briefing);
  };

  const publicSiegeApi = {
    version: VERSION,
    config: {
      gridCell: GRID,
      gridColumns: GRID_COLS,
      gridRows: GRID_ROWS,
      dynamicGridPerMap: true,
      platformCells: PLATFORM_CELLS,
      platformPixels: PLATFORM_SIZE,
      platformHullPixels: PLATFORM_HULL,
      towerCells: TOWER_CELLS,
      towerPixels: TOWER_FOOTPRINT,
      factoryCells: FACTORY_CELLS,
      factoryPixels: FACTORY_FOOTPRINT,
      platformCost: PLATFORM_COST,
      researchedPlatformCost: activePlatformBuildCost,
      startingFreePlatforms: STARTING_FREE_PLATFORMS,
      platformHp: PLATFORM_HP,
      researchedPlatformHp: activePlatformMaxHp,
      expandedPlatformEnabled,
      pressureThreshold: PRESSURE_THRESHOLD,
      infiltrationChance: BASE_INFILTRATION_CHANCE,
      maxInfiltrationChance: MAX_INFILTRATION_CHANCE,
      platformDockOverlap: PLATFORM_DOCK_OVERLAP,
      platformDockMinContact: PLATFORM_DOCK_MIN_CONTACT,
      roofSlotPixels: ROOF_SLOT_SIZE,
      roofSlotHullPixels: ROOF_SLOT_HULL,
      roofSlotEdgeInset: ROOF_SLOT_EDGE_INSET,
      roofSlotSpacing: ROOF_SLOT_SPACING,
      maxRoofSlots: MAX_ROOF_SLOTS,
      highSiteRangeBonus: HIGH_SITE_RANGE_BONUS,
      energySiteFireRateMultiplier: ENERGY_SITE_FIRE_RATE_MULTIPLIER,
      energySiteOverheatDurationMultiplier: ENERGY_SITE_OVERHEAT_DURATION_MULTIPLIER,
      energySiteAbilityRecoveryMultiplier: ENERGY_SITE_ABILITY_RECOVERY_MULTIPLIER,
      biologicalSiteBuildDiscount: BIO_SITE_BUILD_DISCOUNT,
      biologicalSiteHealRadius: BIO_SITE_HEAL_RADIUS,
      biologicalSiteHealFraction: BIO_SITE_HEAL_FRACTION,
      biologicalSiteHealInterval: BIO_SITE_HEAL_INTERVAL,
      biologicalSiteCleanseDuration: BIO_SITE_CLEANSE_DURATION,
      damagedRoofMaxHits: DAMAGED_ROOF_MAX_HITS,
      damagedRoofRefund: DAMAGED_ROOF_REFUND,
      redesignedMapIds: [...REDESIGNED_MAP_IDS]
    },
    state: siege,
    enabled: siegeEnabled,
    ensureLayout,
    layeredWaveGroups,
    buildLayeredQueue,
    harborWavePlan,
    buildHarborQueue,
    twinBreachWavePlan,
    buildTwinBreachQueue,
    orbitalHighwayWavePlan,
    buildOrbitalHighwayQueue,
    cryoCanyonWavePlan,
    buildCryoCanyonQueue,
    biomassRefineryWavePlan,
    buildBiomassRefineryQueue,
    shatteredDistrictWavePlan,
    buildShatteredDistrictQueue,
    reactorRingWavePlan,
    buildReactorRingQueue,
    cellState,
    placementStatus,
    linePreview,
    roofSlotsFor,
    structurePlacementRect,
    infrastructurePoint,
    infrastructureFootprintRect,
    platformCanDockToStructure,
    terrainContainsPoint,
    terrainIntersectsRect,
    terrainIntersectsCircle,
    rebuildEnemySpatial: rebuildSpatial,
    forEachEnemyNear,
    crowdDensityAtFlowCell,
    setExternalObstacles,
    harborGateTutorialVisible,
    harborGateTutorialLearned,
    towerHostAt,
    validate: validateSiege,
    rebuildNavigation: () => {
      markNavigationDirty();
      ensureFlowFields(true, true);
      return validateSiege();
    },
    buildPlatformAt: point => {
      const origin = platformOriginFromPoint(point);
      const preview = linePreview(origin, origin);
      siege.buildDrag.active = true;
      siege.buildDrag.start = origin;
      siege.buildDrag.end = origin;
      siege.buildDrag.preview = preview;
      return commitPlatformDrag();
    },
    damagePlatform: (id, damage) => {
      const platform = platformById(id);
      if (!platform) return false;
      platform.hp = Math.max(0, platform.hp - Math.max(0, Number(damage) || 0));
      if (platform.hp <= 0) {
        const hostedTower = state.towers.find(tower => tower.siegePlatformId === platform.id);
        if (hostedTower && openingPlatformProtectionActive149()) {
          platform.hp = 1;
          platform.openingEmergencyBrace149 = true;
          if (!platform.openingEmergencyBraceLogged149) {
            platform.openingEmergencyBraceLogged149 = true;
            pushBattleLog("Emergency platform bracing", "TOWER SAVED", "core");
          }
          markNavigationDirty();
        } else {
          destroyPlatform(platform);
        }
      } else {
        markNavigationDirty();
      }
      return true;
    },
    damageSpecialSite: (id, hits = 1) => {
      const site = specialSiteById(id);
      return damageDamagedRoof(site, hits);
    },
    cleanseSpecialSite: id => {
      const site = specialSiteById(id);
      return cleanseBiologicalSite(site);
    },
    ejectEnemyFromPlatforms
  };
  globalThis.__bioCoreSiege124 = publicSiegeApi;
  globalThis.__bioCoreSiege123 = publicSiegeApi;
  globalThis.__bioCoreSiege122 = publicSiegeApi;
  globalThis.__bioCoreSiege121 = publicSiegeApi;
  globalThis.__bioCoreSiege120 = publicSiegeApi;
  globalThis.__bioCoreSiege119 = publicSiegeApi;
  globalThis.__bioCoreSiege118 = publicSiegeApi;
  globalThis.__bioCoreSiege117 = publicSiegeApi;
  globalThis.__bioCoreSiege116 = publicSiegeApi;
  globalThis.__bioCoreSiege115 = publicSiegeApi;
  globalThis.__bioCoreSiege114 = publicSiegeApi;
  globalThis.__bioCoreSiege113 = publicSiegeApi;
  globalThis.__bioCoreSiege112 = publicSiegeApi;

  resetSiegeState();
  buildTowerBar();
})();
