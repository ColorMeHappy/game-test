"use strict";

/*
 * BioCore Defense v144 - Frontline simulation and exact visual fidelity layer.
 *
 * This module keeps the v140 campaign, options and achievements intact while
 * turning ordinary waves into broad, continuous armies. Every enemy remains
 * an independent combat target and keeps the original authored renderer at
 * every crowd size. Performance comes from spatial queries, fixed-rate
 * simulation jobs and effect budgets, never from replacing enemy artwork.
 */
(() => {
  const VERSION = 144;
  const HORDE_SCALE = 10;
  const TARGET_GRID_CELL = 96;
  const GRID_CELL = 10;
  const scars = [];
  const effects = [];
  const recordedDeaths = new WeakSet();
  const enemyVisualAtlas = new Map();
  const visibleEnemyBuffer = [];
  const shiftedEnemyBuffer = [];
  const healthBarEnemyBuffer = [];
  const shieldAuraGroups = new Map();
  const enemySpriteDrawGroups = new Map();
  const ENEMY_ANIMATION_FRAMES = 12;
  let enemyGrid = new Map();
  let enemyGridSource = null;
  let spawnAllowance = Number.POSITIVE_INFINITY;
  let simulationTickActive = false;
  let effectSerial = 1;
  let lastExactDrawCount = 0;
  let lastVisibleExactCount = 0;
  let atlasWarmupMs = 0;
  let auraRefreshFrame = 0;
  let auraCachedEnemyCount = -1;
  let auraSurface = null;
  let auraSurfaceContext = null;
  let auraSurfaceKey = "";
  let auraSurfaceLastUpdate = -Infinity;

  const cameraProfiles = {
    harbor: { zoom: 0.52, centerX: 610, centerY: 380 },
    twinBreach: { zoom: 0.51, centerX: 610, centerY: 380 },
    orbitalHighway: { zoom: 0.49, centerX: 585, centerY: 375 },
    cryoCanyon: { zoom: 0.51, centerX: 610, centerY: 390 },
    biomassRefinery: { zoom: 0.51, centerX: 610, centerY: 385 },
    shatteredDistrict: { zoom: 0.38, centerX: 690, centerY: 430 },
    motherNest: { zoom: 0.49, centerX: 610, centerY: 400 },
    reactorRing: { zoom: 0.49, centerX: 650, centerY: 390 },
    movingConvoy: { zoom: 0.43, centerX: 600, centerY: 360 },
    orbitalCore: { zoom: 0.42, finalZoom: 0.34, centerX: 650, centerY: 370 }
  };

  const layoutProfiles = {
    harbor: {
      bounds: { left: -620, right: 1840, top: -190, bottom: 940 },
      base: { x: 1530, y: 400 },
      spacingX: 1.2,
      spacingY: 1.14,
      decor: ["containerStack", "collapsedBlock", "harborWall"]
    },
    twinBreach: {
      bounds: { left: -650, right: 1840, top: -210, bottom: 950 },
      base: { x: 1540, y: 390 },
      spacingX: 1.22,
      spacingY: 1.16,
      decor: ["cliff", "collapsedBlock", "mountain"]
    },
    orbitalHighway: {
      bounds: { left: -740, right: 1880, top: -280, bottom: 1000 },
      base: { x: 1530, y: 400 },
      spacingX: 1.24,
      spacingY: 1.18,
      decor: ["collapsedBlock", "reactorWall", "bridgeVoid"]
    },
    cryoCanyon: {
      bounds: { left: -680, right: 1860, top: -230, bottom: 1010 },
      base: { x: 1540, y: 410 },
      spacingX: 1.22,
      spacingY: 1.17,
      decor: ["iceCliff", "collapsedBlock", "crevasse"]
    },
    biomassRefinery: {
      bounds: { left: -680, right: 1870, top: -210, bottom: 970 },
      base: { x: 1540, y: 410 },
      spacingX: 1.2,
      spacingY: 1.14,
      decor: ["industrialTrench", "collapsedBlock", "toxicPool"]
    },
    shatteredDistrict: {
      bounds: { left: -930, right: 2220, top: -390, bottom: 1320 },
      base: { x: 1840, y: 500 },
      spacingX: 1.18,
      spacingY: 1.16,
      decor: ["collapsedBlock", "urbanVoid", "reactorWall"]
    },
    motherNest: {
      bounds: { left: -760, right: 1920, top: -280, bottom: 1080 },
      base: { x: 1580, y: 420 },
      spacingX: 1.2,
      spacingY: 1.16,
      decor: ["bioRidge", "collapsedBlock", "pit"]
    },
    reactorRing: {
      bounds: { left: -720, right: 1900, top: -300, bottom: 1050 },
      base: { x: 650, y: 400 },
      spacingX: 1.2,
      spacingY: 1.18,
      decor: ["reactorWall", "collapsedBlock", "crater"]
    },
    orbitalCore: {
      bounds: { left: -920, right: 2200, top: -520, bottom: 1280 },
      preserveObjects: true,
      spacingX: 1,
      spacingY: 1,
      decor: ["crater", "collapsedBlock", "reactorWall"]
    }
  };

  const biomassByType = {
    rush: 0.1,
    skyWasp: 0.15,
    burrower: 0.15,
    courier: 0.5,
    breaker: 0.6,
    shield: 1,
    skyManta: 1.5,
    carrier: 2,
    van: 3,
    motherBeast: 6,
    convoy: 40,
    broodTitan: 40,
    motherColossus85: 40,
    orbitalSovereign: 40
  };

  function clampLocal(value, minimum, maximum) {
    return Math.max(minimum, Math.min(maximum, value));
  }

  function lerpLocal(from, to, amount) {
    return from + (to - from) * amount;
  }

  function snap(value) {
    return Math.round(value / GRID_CELL) * GRID_CELL;
  }

  const pathGeometryBefore144 = pathGeometry;
  const currentPathLengthBefore144 = currentPathLength;
  const samplePathBefore144 = samplePath;
  let metroPathGeometry144 = null;

  function cachedMetroPathGeometry144(routeIndex = 0) {
    if (metroPathGeometry144) return metroPathGeometry144;
    const routes = activePathDefinitions();
    const points = routes[Math.max(0, Math.min(routeIndex, routes.length - 1))] || routes[0];
    const segments = [];
    const cumulative = new Float64Array(points.length);
    let length = 0;
    for (let index = 0; index < points.length - 1; index += 1) {
      const from = points[index];
      const to = points[index + 1];
      const segmentLength = Math.hypot(to.x - from.x, to.y - from.y);
      segments.push({ from, to, length: segmentLength });
      length += segmentLength;
      cumulative[index + 1] = length;
    }
    metroPathGeometry144 = { points, segments, cumulative, length };
    return metroPathGeometry144;
  }

  pathGeometry = function pathGeometryV144(routeIndex = 0) {
    if (currentMap()?.id === "brokenMetro") return cachedMetroPathGeometry144(routeIndex);
    return pathGeometryBefore144(routeIndex);
  };

  currentPathLength = function currentPathLengthV144(routeIndex = 0) {
    if (currentMap()?.id === "brokenMetro") return cachedMetroPathGeometry144(routeIndex).length;
    return currentPathLengthBefore144(routeIndex);
  };

  samplePath = function samplePathV144(progress, routeIndex = 0) {
    if (currentMap()?.id !== "brokenMetro") return samplePathBefore144(progress, routeIndex);
    const geometry = cachedMetroPathGeometry144(routeIndex);
    const target = clampLocal(progress, 0, 1) * geometry.length;
    let low = 0;
    let high = geometry.segments.length - 1;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (geometry.cumulative[middle + 1] < target) low = middle + 1;
      else high = middle;
    }
    const segment = geometry.segments[low];
    if (!segment) return geometry.points[geometry.points.length - 1];
    const segmentStart = geometry.cumulative[low];
    const amount = segment.length <= 0 ? 0 : (target - segmentStart) / segment.length;
    return {
      x: lerpLocal(segment.from.x, segment.to.x, amount),
      y: lerpLocal(segment.from.y, segment.to.y, amount)
    };
  };

  function hash(value) {
    let result = 2166136261;
    const source = String(value);
    for (let index = 0; index < source.length; index += 1) {
      result ^= source.charCodeAt(index);
      result = Math.imul(result, 16777619);
    }
    return result >>> 0;
  }

  function randomFrom(seed) {
    let value = seed >>> 0;
    return () => {
      value += 0x6d2b79f5;
      let mixed = value;
      mixed = Math.imul(mixed ^ mixed >>> 15, mixed | 1);
      mixed ^= mixed + Math.imul(mixed ^ mixed >>> 7, mixed | 61);
      return ((mixed ^ mixed >>> 14) >>> 0) / 4294967296;
    };
  }

  function mix32(value) {
    let mixed = value >>> 0;
    mixed ^= mixed >>> 16;
    mixed = Math.imul(mixed, 0x7feb352d);
    mixed ^= mixed >>> 15;
    mixed = Math.imul(mixed, 0x846ca68b);
    mixed ^= mixed >>> 16;
    return mixed >>> 0;
  }

  function unitFromNumber(value) {
    return mix32(value) / 4294967296;
  }

  function optionsValue(key, fallback) {
    const value = globalThis.__bioCoreOptions139?.get?.(key);
    return value == null ? fallback : value;
  }

  function renderQuality() {
    return optionsValue("graphicsQuality", "high");
  }

  function mobileDevice() {
    return Math.min(window.innerWidth || 1920, window.innerHeight || 1080) < 700
      || /iPhone|iPad|Android/i.test(navigator.userAgent || "");
  }

  function activeEnemyBudget() {
    const quality = renderQuality();
    if (quality === "performance") return mobileDevice() ? 900 : 1200;
    if (quality === "balanced") return mobileDevice() ? 1200 : 1800;
    return mobileDevice() ? 1500 : 2600;
  }

  function spawnBudgetPerTick() {
    const quality = renderQuality();
    if (quality === "performance") return mobileDevice() ? 22 : 32;
    if (quality === "balanced") return mobileDevice() ? 30 : 48;
    return mobileDevice() ? 38 : 72;
  }

  function availableSpawnSlots() {
    return Math.max(0, activeEnemyBudget() - state.enemies.length);
  }

  function projectileBudget() {
    const quality = renderQuality();
    if (quality === "performance") return 220;
    if (quality === "balanced") return 420;
    return mobileDevice() ? 480 : 760;
  }

  function effectBudget() {
    const quality = renderQuality();
    if (quality === "performance") return 180;
    if (quality === "balanced") return 320;
    return mobileDevice() ? 360 : 620;
  }

  function scarBudget() {
    const quality = renderQuality();
    if (quality === "performance") return 260;
    if (quality === "balanced") return 480;
    return mobileDevice() ? 520 : 900;
  }

  function applyBiomassValues() {
    Object.entries(enemyDefinitions).forEach(([type, definition]) => {
      const configured = biomassByType[type];
      const biomass = configured != null
        ? configured
        : definition.boss
          ? 40
          : definition.radius >= 18
            ? 3
            : definition.radius >= 14
              ? 1
              : 0.25;
      definition.biomassValueV141 = biomass;
      definition.reward = biomass * 10;
    });
  }

  applyBiomassValues();

  const battleCameraBefore141 = currentBattleCamera;
  currentBattleCamera = function currentBattleCameraV141() {
    const inherited = battleCameraBefore141();
    const mapId = currentMap()?.id;
    if (mapId === "brokenMetro" || !cameraProfiles[mapId]) return inherited;
    const profile = cameraProfiles[mapId];
    let zoom = profile.zoom;
    if (mapId === "orbitalCore") {
      const mission = globalThis.__bioCorePass95?.ensureState?.();
      const nativeZoom = Number(mission?.cameraZoom);
      const progress = Number.isFinite(nativeZoom)
        ? clampLocal((0.52 - nativeZoom) / 0.12, 0, 1)
        : 0;
      zoom = lerpLocal(profile.zoom, profile.finalZoom, progress);
    }
    return {
      zoom,
      offsetX: (WORLD.width * 0.5 - profile.centerX) * zoom,
      offsetY: (WORLD.height * 0.5 - profile.centerY) * zoom
    };
  };

  function preserveLayoutItem(mapId, item) {
    if (!item) return false;
    if (mapId === "orbitalCore") return true;
    if (mapId === "orbitalHighway" && item.id === "orbital-relay-deck") return true;
    if (mapId === "cryoCanyon" && item.id === "cryo-thermal-vent") return true;
    if (mapId === "biomassRefinery") {
      return Boolean(item.dynamicBiomassBlocker || item.id === "bio-processing-core-blocker");
    }
    if (mapId === "motherNest") {
      return Boolean(item.dynamicMotherNestId || item.id === "mother-central-cocoon-blocker");
    }
    return false;
  }

  function relocateLayoutItem(item, oldBounds, profile, mapId) {
    if (preserveLayoutItem(mapId, item)) return;
    const oldCenterX = (oldBounds.left + oldBounds.right) * 0.5;
    const oldCenterY = (oldBounds.top + oldBounds.bottom) * 0.5;
    const newCenterX = (profile.bounds.left + profile.bounds.right) * 0.5;
    const newCenterY = (profile.bounds.top + profile.bounds.bottom) * 0.5;

    if (item.boundaryTerrain) {
      const horizontal = item.width >= item.height;
      if (horizontal) {
        const wasTop = item.y + item.height * 0.5 <= oldCenterY;
        item.x = profile.bounds.left;
        item.width = profile.bounds.right - profile.bounds.left;
        item.height = snap(Math.max(item.height, item.height * 1.08));
        item.y = wasTop ? profile.bounds.top : profile.bounds.bottom - item.height;
      } else {
        const wasLeft = item.x + item.width * 0.5 <= oldCenterX;
        item.y = profile.bounds.top;
        item.height = profile.bounds.bottom - profile.bounds.top;
        item.width = snap(Math.max(item.width, item.width * 1.08));
        item.x = wasLeft ? profile.bounds.left : profile.bounds.right - item.width;
      }
      return;
    }

    const originalCenterX = item.x + item.width * 0.5;
    const originalCenterY = item.y + item.height * 0.5;
    const movedCenterX = newCenterX + (originalCenterX - oldCenterX) * profile.spacingX;
    const movedCenterY = newCenterY + (originalCenterY - oldCenterY) * profile.spacingY;
    const sizeScale = item.siteType ? 1 : 1.06;
    const newWidth = snap(Math.max(GRID_CELL, item.width * sizeScale));
    const newHeight = snap(Math.max(GRID_CELL, item.height * sizeScale));

    if (Array.isArray(item.shapePoints)) {
      item.shapePoints = item.shapePoints.map(point => ({
        x: movedCenterX + (point.x - originalCenterX) * sizeScale,
        y: movedCenterY + (point.y - originalCenterY) * sizeScale
      }));
    }
    if (item.collisionCircle) {
      item.collisionCircle.x = movedCenterX + (item.collisionCircle.x - originalCenterX) * sizeScale;
      item.collisionCircle.y = movedCenterY + (item.collisionCircle.y - originalCenterY) * sizeScale;
      item.collisionCircle.radius *= sizeScale;
    }
    item.x = snap(movedCenterX - newWidth * 0.5);
    item.y = snap(movedCenterY - newHeight * 0.5);
    item.width = newWidth;
    item.height = newHeight;
  }

  function broadenSpawnZones(layout, oldBounds, profile) {
    const edgeGroups = new Map();
    layout.spawns.forEach(zone => {
      if (!edgeGroups.has(zone.edge)) edgeGroups.set(zone.edge, []);
      edgeGroups.get(zone.edge).push(zone);
    });
    const oldCenterX = (oldBounds.left + oldBounds.right) * 0.5;
    const oldCenterY = (oldBounds.top + oldBounds.bottom) * 0.5;
    const newCenterX = (profile.bounds.left + profile.bounds.right) * 0.5;
    const newCenterY = (profile.bounds.top + profile.bounds.bottom) * 0.5;

    edgeGroups.forEach((zones, edge) => {
      const vertical = edge === "left" || edge === "right";
      const minimum = vertical ? profile.bounds.top + 42 : profile.bounds.left + 42;
      const maximum = vertical ? profile.bounds.bottom - 42 : profile.bounds.right - 42;
      const edgeLength = maximum - minimum;
      zones.sort((left, right) => (left.from + left.to) - (right.from + right.to));
      zones.forEach((zone, index) => {
        const oldMiddle = (zone.from + zone.to) * 0.5;
        const mapped = vertical
          ? newCenterY + (oldMiddle - oldCenterY) * profile.spacingY
          : newCenterX + (oldMiddle - oldCenterX) * profile.spacingX;
        const evenlyDistributed = minimum + edgeLength * (index + 1) / (zones.length + 1);
        const middle = zones.length > 2
          ? lerpLocal(mapped, evenlyDistributed, 0.34)
          : mapped;
        const oldSpan = Math.max(80, zone.to - zone.from);
        const minimumSpan = zones.length === 1
          ? edgeLength * 0.78
          : edgeLength * Math.min(0.42, 0.9 / zones.length);
        const span = Math.min(edgeLength, Math.max(oldSpan * 1.85, minimumSpan));
        zone.from = clampLocal(middle - span * 0.5, minimum, maximum - span);
        zone.to = zone.from + span;
        zone.boundary = edge === "left"
          ? profile.bounds.left
          : edge === "right"
            ? profile.bounds.right
            : edge === "top"
              ? profile.bounds.top
              : profile.bounds.bottom;
        zone.v141BroadFront = true;
      });
    });
  }

  function makeDecor(mapId, layout, profile) {
    const random = randomFrom(hash(`${mapId}:grand-siege-v141`));
    const bounds = profile.bounds;
    const result = [];
    const count = mapId === "shatteredDistrict" || mapId === "orbitalCore" ? 24 : 16;
    for (let index = 0; index < count; index += 1) {
      const side = index % 4;
      const kind = profile.decor[index % profile.decor.length];
      const width = snap(70 + random() * 150);
      const height = snap(45 + random() * 105);
      let x;
      let y;
      if (side === 0) {
        x = lerpLocal(bounds.left + 90, bounds.right - width - 90, random());
        y = bounds.top + 55 + random() * 95;
      } else if (side === 1) {
        x = lerpLocal(bounds.left + 90, bounds.right - width - 90, random());
        y = bounds.bottom - height - 55 - random() * 95;
      } else if (side === 2) {
        x = bounds.left + 80 + random() * 180;
        y = lerpLocal(bounds.top + 150, bounds.bottom - height - 150, random());
      } else {
        x = bounds.right - width - 80 - random() * 160;
        y = lerpLocal(bounds.top + 150, bounds.bottom - height - 150, random());
      }
      result.push({
        id: `v141-decor-${mapId}-${index}`,
        x: snap(x),
        y: snap(y),
        width,
        height,
        levels: 1,
        rangeBonus: 1,
        variant: "v141BattlefieldDecor",
        buildable: false,
        ruined: true,
        kind,
        blockedMovement: false,
        boundaryTerrain: false,
        renderTerrain: true,
        renderedBySiege: true,
        organic: false,
        label: "",
        v141Decor: true
      });
    }
    return result;
  }

  function applyLayoutScale(layout) {
    if (!layout || layout.__grandSiegeV141) return layout;
    const mapId = layout.id;
    const profile = layoutProfiles[mapId];
    if (!profile) return layout;
    const oldBounds = { ...layout.navBounds };

    if (!profile.preserveObjects) {
      layout.objects.forEach(item => relocateLayoutItem(item, oldBounds, profile, mapId));
      layout.terrain.forEach(item => relocateLayoutItem(item, oldBounds, profile, mapId));
      if (profile.base) layout.base = { ...profile.base };
    }

    broadenSpawnZones(layout, oldBounds, profile);
    layout.navBounds = {
      left: snap(profile.bounds.left),
      right: snap(profile.bounds.right),
      top: snap(profile.bounds.top),
      bottom: snap(profile.bounds.bottom)
    };
    layout.gridCols = Math.ceil((layout.navBounds.right - layout.navBounds.left) / GRID_CELL);
    layout.gridRows = Math.ceil((layout.navBounds.bottom - layout.navBounds.top) / GRID_CELL);
    layout.navBounds.right = layout.navBounds.left + layout.gridCols * GRID_CELL;
    layout.navBounds.bottom = layout.navBounds.top + layout.gridRows * GRID_CELL;
    layout.buildBounds = {
      left: layout.navBounds.left + 28,
      right: layout.navBounds.right - 28,
      top: layout.navBounds.top + 28,
      bottom: layout.navBounds.bottom - 28
    };
    layout.objects.forEach(item => {
      item.baseAccess = layout.base.x >= item.x - 18
        && layout.base.x <= item.x + item.width + 18
        && layout.base.y >= item.y - 18
        && layout.base.y <= item.y + item.height + 18;
    });
    layout.terrain.push(...makeDecor(mapId, layout, profile));
    layout.designName = `${layout.designName || currentMap()?.name || "Battlefield"} Grand Siege`;
    layout.designSummary = `${layout.designSummary || ""} The rebuilt territory uses a wider camera, redistributed structures, a longer approach and broad army-scale spawn fronts.`.trim();
    layout.__grandSiegeV141 = true;
    layout.v141OriginalBounds = oldBounds;
    layout.v141VisibleAreaScale = (
      (layout.navBounds.right - layout.navBounds.left)
      * (layout.navBounds.bottom - layout.navBounds.top)
    ) / Math.max(1, (oldBounds.right - oldBounds.left) * (oldBounds.bottom - oldBounds.top));
    return layout;
  }

  function applyCurrentLayout() {
    const api = globalThis.__bioCoreSiege124;
    if (!api?.enabled?.()) return null;
    const layout = applyLayoutScale(api.state.layout || api.ensureLayout());
    if (layout && !api.state.__v141NavigationInvalidated) {
      api.state.fields?.clear?.();
      api.state.platformSpatial?.clear?.();
      api.state.rubbleSpatial?.clear?.();
      api.state.terrainSpatial?.clear?.();
      api.state.objectSpatial?.clear?.();
      api.state.collisionSpatialRevision = -1;
      api.state.staticCollisionLayout = null;
      api.state.dynamicObstacleSignature = "";
      api.state.navigationDirty = true;
      api.state.__v141NavigationInvalidated = true;
    }
    return layout;
  }

  const drawMapBefore141 = drawMap;
  drawMap = function drawMapV141() {
    applyCurrentLayout();
    drawMapBefore141();
  };

  function activeRouteCount141() {
    const layout = applyCurrentLayout();
    if (layout?.spawns?.length) return layout.spawns.length;
    try {
      return Math.max(1, activePathDefinitions().length);
    } catch {
      return 1;
    }
  }

  function scalableEnemyType(type, entry = null) {
    const definition = enemyDefinitions[type];
    if (!definition || definition.boss || entry?.noDifficultyDuplicate || entry?.noSiegeScaleV141) return false;
    return !/titan|colossus|sovereign|leviathan/i.test(type || "");
  }

  function buildWaveFrontPlan(routeCount, waveIndex) {
    const count = Math.max(1, routeCount);
    const runSeed = Number.isFinite(state.v144RunSeed)
      ? state.v144RunSeed >>> 0
      : mix32(Math.floor(Math.random() * 0xffffffff));
    state.v144RunSeed = runSeed;
    const seed = mix32(
      runSeed
      ^ hash(`${currentMap()?.id || "map"}:${state.runMode}:${waveIndex}`)
      ^ Math.imul(count, 0x9e3779b1)
    );
    const random = randomFrom(seed);
    const routes = Array.from({ length: count }, (_value, index) => index);
    for (let index = routes.length - 1; index > 0; index -= 1) {
      const swap = Math.floor(random() * (index + 1));
      [routes[index], routes[swap]] = [routes[swap], routes[index]];
    }
    const maximumActive = Math.min(3, count);
    const activeCount = count === 1 ? 1 : 1 + Math.floor(random() * maximumActive);
    const activeRoutes = routes.slice(0, activeCount);
    const segmentCount = 5 + Math.min(4, Math.floor(waveIndex / 3));
    const segments = [];
    let previousPrimary = -1;
    for (let segment = 0; segment < segmentCount; segment += 1) {
      let primary = activeRoutes[Math.floor(random() * activeRoutes.length)];
      if (activeRoutes.length > 1 && primary === previousPrimary && random() < 0.72) {
        const previousIndex = activeRoutes.indexOf(primary);
        primary = activeRoutes[(previousIndex + 1 + Math.floor(random() * (activeRoutes.length - 1))) % activeRoutes.length];
      }
      previousPrimary = primary;
      const segmentRoutes = [primary];
      if (activeRoutes.length > 1 && random() < 0.42) {
        const secondary = activeRoutes.find(route => route !== primary);
        if (secondary != null) segmentRoutes.push(secondary);
      }
      segments.push({
        index: segment,
        routes: segmentRoutes,
        primary,
        start: segment / segmentCount,
        end: (segment + 1) / segmentCount
      });
    }
    return { seed, routeCount: count, activeRoutes, segments };
  }

  function expandQueueV141(queue, waveIndex) {
    if (!Array.isArray(queue) || queue.length === 0 || queue.every(entry => entry.v141Scaled)) return queue;
    const routeCount = activeRouteCount141();
    const frontPlan = buildWaveFrontPlan(routeCount, waveIndex);
    state.v144WaveFrontPlan = frontPlan;
    const maximumOriginalTime = queue.reduce(
      (maximum, entry) => Math.max(maximum, Math.max(0, Number(entry.time) || 0) * 0.46),
      0.001
    );
    const compressed = [];
    queue.forEach((entry, entryIndex) => {
      const baseTime = Math.max(0, Number(entry.time) || 0) * 0.46;
      const copies = scalableEnemyType(entry.type, entry) ? HORDE_SCALE : 1;
      for (let copy = 0; copy < copies; copy += 1) {
        const microPulse = (copy % 5) * 0.006 + Math.floor(copy / 5) * 0.019;
        const deterministicJitter = ((entryIndex * 13 + copy * 7 + waveIndex * 11) % 5) * 0.0015;
        const formationSeed = mix32(
          frontPlan.seed
          ^ Math.imul(entryIndex + 1, 0x85ebca6b)
          ^ Math.imul(copy + 1, 0xc2b2ae35)
        );
        const normalizedTime = clampLocal(baseTime / maximumOriginalTime, 0, 0.999999);
        const segment = frontPlan.segments[
          Math.min(frontPlan.segments.length - 1, Math.floor(normalizedTime * frontPlan.segments.length))
        ];
        const plannedRoute = segment.routes[formationSeed % segment.routes.length];
        const routeIndex = scalableEnemyType(entry.type, entry)
          ? plannedRoute
          : Number.isFinite(entry.routeIndex)
            ? Math.abs(entry.routeIndex) % routeCount
            : plannedRoute;
        compressed.push({
          ...entry,
          time: baseTime + microPulse + deterministicJitter,
          routeIndex,
          v141Scaled: true,
          v141FormationMember: copy,
          v141OriginalTime: entry.time || 0,
          v144PathSeed: formationSeed,
          v144FrontFraction: 0.025 + unitFromNumber(formationSeed ^ 0xa511e9b3) * 0.95,
          v144FrontSegment: segment.index
        });
      }
    });
    compressed.sort((left, right) => left.time - right.time);
    return compressed;
  }

  const startWaveBefore141 = startWave;
  startWave = function startWaveV141(...args) {
    applyCurrentLayout();
    const result = startWaveBefore141(...args);
    if (state.runningWave && Array.isArray(state.spawnQueue)) {
      const before = state.spawnQueue.length;
      state.spawnQueue = expandQueueV141(state.spawnQueue, Math.max(0, state.wave));
      state.v141WaveScale = HORDE_SCALE;
      state.v141WaveOriginalCount = before;
      state.v141WaveArmyCount = state.spawnQueue.length;
      state.v141WavePeakActive = state.enemies.length;
      hudRenderCache.upcoming = "";
    }
    return result;
  };

  const previewWaveGroupsBefore141 = previewWaveGroups;
  previewWaveGroups = function previewWaveGroupsV141() {
    return previewWaveGroupsBefore141().map(group => {
      if (!scalableEnemyType(group.type, group)) return group;
      return {
        ...group,
        count: Math.max(1, Math.round((group.count || 1) * HORDE_SCALE)),
        gap: Math.max(0.025, (group.gap || 0.4) * 0.46 / HORDE_SCALE),
        v141PreviewScaled: true
      };
    });
  };

  function deferQueuedSpawn(type, routeIndex) {
    if (!state.runningWave || !Array.isArray(state.spawnQueue)) return false;
    state.spawnQueue.unshift({
      time: state.spawnTimer + 0.018,
      type,
      routeIndex,
      v141Scaled: true,
      v141Deferred: true
    });
    return true;
  }

  const spawnEnemyBefore141 = spawnEnemy;
  spawnEnemy = function spawnEnemyV141(type, routeIndex = 0, metadata = null) {
    if (
      simulationTickActive
      && metadata == null
      && scalableEnemyType(type)
      && (
        state.enemies.length >= activeEnemyBudget()
        || spawnAllowance <= 0
      )
    ) {
      if (deferQueuedSpawn(type, routeIndex)) return null;
    }
    if (simulationTickActive && metadata == null && scalableEnemyType(type)) spawnAllowance -= 1;
    return spawnEnemyBefore141(type, routeIndex, metadata);
  };

  function gridKey(col, row) {
    return (row + 32768) * 65536 + col + 32768;
  }

  function rebuildEnemyGrid() {
    const siegeApi = globalThis.__bioCoreSiege124;
    if (siegeApi?.enabled?.() && siegeApi.rebuildEnemySpatial) {
      siegeApi.rebuildEnemySpatial();
      enemyGridSource = state.enemies;
      return;
    }
    enemyGrid = new Map();
    enemyGridSource = state.enemies;
    state.enemies.forEach(enemy => {
      if (!enemy?.pos || enemy.hp <= 0) return;
      const col = Math.floor(enemy.pos.x / TARGET_GRID_CELL);
      const row = Math.floor(enemy.pos.y / TARGET_GRID_CELL);
      const key = gridKey(col, row);
      if (!enemyGrid.has(key)) enemyGrid.set(key, []);
      enemyGrid.get(key).push(enemy);
    });
  }

  function ensureEnemyGrid() {
    if (enemyGridSource !== state.enemies) rebuildEnemyGrid();
  }

  function enemiesNear(point, radius) {
    const siegeApi = globalThis.__bioCoreSiege124;
    if (siegeApi?.enabled?.() && siegeApi.forEachEnemyNear) {
      const result = [];
      siegeApi.forEachEnemyNear(point, radius, enemy => {
        result.push(enemy);
      });
      return result;
    }
    ensureEnemyGrid();
    const result = [];
    const minCol = Math.floor((point.x - radius) / TARGET_GRID_CELL);
    const maxCol = Math.floor((point.x + radius) / TARGET_GRID_CELL);
    const minRow = Math.floor((point.y - radius) / TARGET_GRID_CELL);
    const maxRow = Math.floor((point.y + radius) / TARGET_GRID_CELL);
    const radiusSquared = radius * radius;
    for (let row = minRow; row <= maxRow; row += 1) {
      for (let col = minCol; col <= maxCol; col += 1) {
        const group = enemyGrid.get(gridKey(col, row));
        if (!group) continue;
        group.forEach(enemy => {
          if (enemy.hp <= 0) return;
          const dx = enemy.pos.x - point.x;
          const dy = enemy.pos.y - point.y;
          if (dx * dx + dy * dy <= radiusSquared) result.push(enemy);
        });
      }
    }
    return result;
  }

  refreshEnemyAuraCaches = function refreshEnemyAuraCachesV141() {
    auraRefreshFrame += 1;
    const refreshInterval = state.enemies.length >= 1800
      ? 4
      : state.enemies.length >= 900
        ? 3
        : state.enemies.length >= 360
          ? 2
          : 1;
    if (
      auraCachedEnemyCount === state.enemies.length
      && auraRefreshFrame % refreshInterval !== 1 % refreshInterval
    ) return;
    auraCachedEnemyCount = state.enemies.length;
    rebuildEnemyGrid();
    const shields = [];
    let maximumShieldAura = 0;
    frameTowerWeakeners = [];
    state.enemies.forEach(enemy => {
      enemy.shieldedByAura = false;
      if (enemy.hp <= 0 || enemy.underground) return;
      if (enemy.shieldAura) {
        shields.push(enemy);
        maximumShieldAura = Math.max(maximumShieldAura, enemy.shieldAura);
      }
      if (enemy.weakensTowers) frameTowerWeakeners.push(enemy);
    });
    if (!shields.length) return;
    const siegeApi = globalThis.__bioCoreSiege124;
    if (siegeApi?.enabled?.() && siegeApi.forEachEnemyNear) {
      // Query from each receiver and stop at the first valid source. In a dense
      // army this replaces hundreds of overlapping full aura scans with only a
      // handful of local candidate checks for each enemy.
      state.enemies.forEach(enemy => {
        if (enemy.hp <= 0 || enemy.underground) return;
        siegeApi.forEachEnemyNear(enemy.pos, maximumShieldAura, source => {
          if (source === enemy || !source.shieldAura || source.hp <= 0 || source.underground) return;
          const dx = source.pos.x - enemy.pos.x;
          const dy = source.pos.y - enemy.pos.y;
          if (dx * dx + dy * dy > source.shieldAura * source.shieldAura) return;
          enemy.shieldedByAura = true;
          return false;
        }, Number.MAX_SAFE_INTEGER, enemy);
      });
      return;
    }
    shields.forEach(source => {
      const aura = source.shieldAura || 0;
      enemiesNear(source.pos, aura).forEach(enemy => {
        if (enemy !== source && enemy.hp > 0 && !enemy.underground) enemy.shieldedByAura = true;
      });
    });
  };

  findBestTowerTarget = function findBestTowerTargetV141(tower, definition, range) {
    const cached = tower.v141TargetCache;
    const cacheDistance = cached?.pos
      ? (cached.pos.x - tower.x) ** 2 + (cached.pos.y - tower.y) ** 2
      : Number.POSITIVE_INFINITY;
    if (
      cached
      && (tower.v141TargetReuse || 0) > 0
      && cached.hp > 0
      && cacheDistance <= range * range
      && canTowerTargetEnemy(definition, cached)
    ) {
      tower.v141TargetReuse -= 1;
      return cached;
    }
    let best = null;
    enemiesNear(tower, range).forEach(enemy => {
      if (
        !canTowerTargetEnemy(definition, enemy)
        || !towerHasLineOfSight75(tower, enemy)
      ) return;
      if (!best || compareTowerTargets(definition, enemy, best) < 0) best = enemy;
    });
    tower.v141TargetCache = best;
    tower.v141TargetReuse = state.enemies.length >= 1800
      ? 3
      : state.enemies.length >= 900
        ? 2
        : 0;
    return best;
  };

  const updateAuraTowerBefore141 = updateAuraTower;
  updateAuraTower = function updateAuraTowerV141(tower, definition, dt) {
    tower.v144AuraAccumulator = (tower.v144AuraAccumulator || 0) + dt;
    if (tower.v144AuraAccumulator < 0.09) return;
    const auraDt = tower.v144AuraAccumulator;
    tower.v144AuraAccumulator = 0;
    const emittedPulse = tower.cooldown <= 0;
    const allEnemies = state.enemies;
    const localEnemies = enemiesNear(tower, towerRange(definition, tower) + 100);
    state.enemies = localEnemies;
    try {
      updateAuraTowerBefore141(tower, definition, auraDt);
    } finally {
      state.enemies = allEnemies;
    }
    if (!emittedPulse || !(tower.frostHitTargetCount139 > 0)) return;
    addScar({
      type: "frost",
      x: tower.x,
      y: tower.y,
      radius: towerRange(definition, tower) * 0.62,
      alpha: 0.24,
      rotation: (tower.x + tower.y) * 0.013
    });
    addEffect({
      type: "frostWave",
      x: tower.x,
      y: tower.y,
      radius: towerRange(definition, tower),
      life: 0.55,
      maxLife: 0.55,
      seed: effectSerial++
    });
  };

  function safeKnockback(enemy, impact, amount) {
    if (!enemy || enemy.hp <= 0 || enemy.flying || amount <= 0) return;
    const dx = enemy.pos.x - impact.x;
    const dy = enemy.pos.y - impact.y;
    const length = Math.hypot(dx, dy) || 1;
    if (enemy.__siege112 && globalThis.__bioCoreSiege124?.enabled?.()) {
      const layout = applyCurrentLayout();
      const candidate = {
        x: clampLocal(enemy.pos.x + dx / length * amount, layout.navBounds.left + 10, layout.navBounds.right - 10),
        y: clampLocal(enemy.pos.y + dy / length * amount, layout.navBounds.top + 10, layout.navBounds.bottom - 10)
      };
      const col = Math.floor((candidate.x - layout.navBounds.left) / GRID_CELL);
      const row = Math.floor((candidate.y - layout.navBounds.top) / GRID_CELL);
      const cell = globalThis.__bioCoreSiege124.cellState(col, row);
      if (cell === "free" || cell === "ruins") {
        enemy.pos = candidate;
        enemy.siegeCommittedPos = { ...candidate };
        enemy.siegeNavTimer = 0;
      }
      return;
    }
    if (Number.isFinite(enemy.progress)) {
      const routeLength = Math.max(1, currentPathLength(enemy.routeIndex || 0));
      enemy.progress = Math.max(0, enemy.progress - amount / routeLength);
      enemy.pos = samplePath(enemy.progress, enemy.routeIndex || 0);
    }
  }

  function cannonKnockback(point, radius) {
    enemiesNear(point, radius + 24).forEach(enemy => {
      const distanceToImpact = Math.hypot(enemy.pos.x - point.x, enemy.pos.y - point.y);
      const falloff = clampLocal(1 - distanceToImpact / Math.max(1, radius + 24), 0, 1);
      let strength;
      if (enemy.boss || enemy.radius >= 20) strength = 1.5;
      else if (enemy.radius >= 14) strength = 7;
      else strength = 34;
      safeKnockback(enemy, point, strength * falloff);
    });
  }

  const fireTowerBefore141 = fireTower;
  fireTower = function fireTowerV141(tower, definition, target) {
    const allEnemies = state.enemies;
    let subset = null;
    if (definition.effect === "splash") {
      const radius = (definition.splashRadius || 48) * 1.8 * Math.max(1, state.modifiers.cannonRadius || 1);
      subset = enemiesNear(target.pos, radius);
    } else if (definition.effect === "chain") {
      subset = enemiesNear(target.pos, 160);
    } else if (tower.evolution === "fusion") {
      subset = enemiesNear(target.pos, 64);
    } else if (tower.evolution === "penetrator") {
      subset = enemiesNear(tower, towerRange(definition, tower) + 100);
    }
    if (subset && !subset.includes(target)) subset.push(target);
    if (subset) state.enemies = subset;
    try {
      fireTowerBefore141(tower, definition, target);
    } finally {
      state.enemies = allEnemies;
    }

    if (definition.id === "plasma") {
      addEffect({
        type: "plasmaImpact",
        x: target.pos.x,
        y: target.pos.y,
        radius: tower.evolution === "fusion" ? 44 : 30,
        color: definition.projectileColor || definition.color,
        delay: 0.13,
        life: 0.42,
        maxLife: 0.42,
        seed: effectSerial++
      });
      addScar({ type: "scorch", x: target.pos.x, y: target.pos.y, radius: tower.evolution === "fusion" ? 24 : 16, alpha: 0.22, rotation: Math.random() * Math.PI });
    } else if (definition.id === "cannon") {
      const radius = (definition.splashRadius || 48)
        * (tower.evolution === "clusterShells" ? 1.42 : 1)
        * Math.max(1, state.modifiers.cannonRadius || 1);
      cannonKnockback(target.pos, radius);
      addEffect({
        type: "cannonImpact",
        x: target.pos.x,
        y: target.pos.y,
        radius,
        delay: 0.12,
        life: 0.7,
        maxLife: 0.7,
        seed: effectSerial++
      });
      addScar({ type: "crater", x: target.pos.x, y: target.pos.y, radius: Math.max(22, radius * 0.48), alpha: 0.42, rotation: Math.random() * Math.PI });
    }
  };

  const emitElectroArcBefore141 = emitElectroArc;
  emitElectroArc = function emitElectroArcV141(from, to, color) {
    emitElectroArcBefore141(from, to, color);
    addEffect({
      type: "teslaBranch",
      from: { ...from },
      to: { ...to },
      color,
      life: 0.13,
      maxLife: 0.13,
      seed: effectSerial++
    });
  };

  function addScar(scar) {
    scars.push({ id: effectSerial++, wave: state.wave, ...scar });
    const budget = scarBudget();
    if (scars.length > budget) scars.splice(0, scars.length - budget);
  }

  function addEffect(effect) {
    effects.push({ id: effectSerial++, delay: 0, ...effect });
    const budget = effectBudget();
    if (effects.length > budget) effects.splice(0, effects.length - budget);
  }

  function recordEnemyDeath(enemy) {
    if (!enemy?.pos || recordedDeaths.has(enemy) || enemy.motherNestStructure83) return;
    recordedDeaths.add(enemy);
    const radius = Math.max(6, (enemy.radius || 10) * (enemy.boss ? 1.8 : 0.9));
    addEffect({
      type: "enemyDeath",
      x: enemy.pos.x,
      y: enemy.pos.y,
      radius,
      color: enemy.color || "#9f536c",
      accent: enemy.accent || "#ffd2b0",
      life: enemy.boss ? 0.72 : 0.28,
      maxLife: enemy.boss ? 0.72 : 0.28,
      seed: effectSerial++
    });
    addScar({
      type: "biomass",
      x: enemy.pos.x,
      y: enemy.pos.y,
      radius,
      alpha: enemy.boss ? 0.5 : 0.18,
      rotation: (enemy.phaseTimer || 0) + radius
    });
    if (enemy.boss || enemy.radius >= 18) {
      addEffect({ type: "biomassBurst", x: enemy.pos.x, y: enemy.pos.y, radius: radius * 2.4, life: 0.65, maxLife: 0.65, seed: effectSerial++ });
    }
  }

  globalThis.__bioCoreEnemyLifecycle144?.addDeathListener?.(recordEnemyDeath);

  const updateEnemiesBefore141 = updateEnemies;
  updateEnemies = function updateEnemiesV141(dt) {
    if (!globalThis.__bioCoreSiege124?.enabled?.()) {
      state.enemies.forEach(enemy => {
        if (enemy.hp <= 0) recordEnemyDeath(enemy);
      });
    }
    const result = updateEnemiesBefore141(dt);
    enemyGridSource = null;
    return result;
  };

  const updateProjectilesBefore141 = updateProjectiles;
  updateProjectiles = function updateProjectilesV141(dt) {
    updateProjectilesBefore141(dt);
    const budget = projectileBudget();
    if (state.projectiles.length <= budget) return;
    const priority = state.projectiles.filter(projectile =>
      projectile.effect === "splash"
      || projectile.effect === "pierce"
      || projectile.towerId === "plasma"
    );
    const prioritySet = new Set(priority);
    const remaining = state.projectiles.filter(projectile => !prioritySet.has(projectile));
    state.projectiles = [
      ...priority.slice(-Math.floor(budget * 0.62)),
      ...remaining.slice(-Math.max(0, budget - Math.min(priority.length, Math.floor(budget * 0.62))))
    ];
  };

  function updateEffects(dt) {
    for (let index = effects.length - 1; index >= 0; index -= 1) {
      const effect = effects[index];
      if (effect.delay > 0) {
        effect.delay -= dt;
        continue;
      }
      effect.life -= dt;
      if (effect.life <= 0) effects.splice(index, 1);
    }
  }

  function maybeFlowCampaignWave() {
    if (
      state.runMode !== "campaign"
      || !state.runningWave
      || state.runEnded
      || state.spawnQueue.length > 0
      || state.pendingTechCore
      || isDraftOpen()
      || state.wave >= currentMap().wavesToWin - 1
    ) return;
    const dangerousSpecial = state.enemies.some(enemy =>
      enemy.boss
      || enemy.motherSpecial83
      || enemy.orbitalBroodTitan95
      || enemy.orbitalSovereign93
    );
    if (dangerousSpecial) return;
    const cautiousMap = currentMap().id === "motherNest" || currentMap().id === "orbitalCore";
    const threshold = cautiousMap
      ? 24
      : Math.max(80, Math.round(activeEnemyBudget() * 0.075));
    if (state.enemies.length > threshold) return;
    state.v141ContinuousTransitions = (state.v141ContinuousTransitions || 0) + 1;
    completeWave();
  }

  const updateBefore141 = update;
  update = function updateV141(delta) {
    const platformApi = globalThis.__bioCoreSiege124;
    const previousPlatforms = new Map(
      (platformApi?.state?.platforms || []).map(platform => [platform.id, {
        x: platform.x,
        y: platform.y,
        hp: platform.hp,
        pressure: platform.pressure || 0
      }])
    );
    spawnAllowance = spawnBudgetPerTick();
    simulationTickActive = true;
    try {
      updateBefore141(delta);
    } finally {
      simulationTickActive = false;
    }
    state.v141WavePeakActive = Math.max(state.v141WavePeakActive || 0, state.enemies.length);
    const currentPlatforms = new Map((platformApi?.state?.platforms || []).map(platform => [platform.id, platform]));
    previousPlatforms.forEach((previous, id) => {
      const platform = currentPlatforms.get(id);
      if (!platform) {
        addEffect({ type: "platformBreak", x: previous.x, y: previous.y, radius: 72, life: 0.9, maxLife: 0.9, seed: effectSerial++ });
        addScar({ type: "rubble", x: previous.x, y: previous.y, radius: 46, alpha: 0.48, rotation: Math.random() * Math.PI });
      } else if (platform.hp < previous.hp && platform.pressure > 7 && Math.random() < Math.min(0.55, delta * 8)) {
        addEffect({ type: "platformSparks", x: platform.x, y: platform.y, radius: 42, life: 0.34, maxLife: 0.34, seed: effectSerial++ });
      }
    });
    updateEffects(delta * Math.max(1, state.speed || 1));
    maybeFlowCampaignWave();
  };

  function drawBattleScars() {
    if (!scars.length) return;
    const flash = optionsValue("flashIntensity", 0.78);
    context.save();
    scars.forEach(scar => {
      context.save();
      context.translate(scar.x, scar.y);
      context.rotate(scar.rotation || 0);
      if (scar.type === "biomass") {
        context.fillStyle = `rgba(79,22,48,${scar.alpha})`;
        context.beginPath();
        context.ellipse(0, 0, scar.radius * 1.45, scar.radius * 0.62, 0, 0, Math.PI * 2);
        context.fill();
        context.fillStyle = `rgba(168,47,83,${scar.alpha * 0.46})`;
        context.beginPath();
        context.arc(scar.radius * 0.35, -scar.radius * 0.12, scar.radius * 0.34, 0, Math.PI * 2);
        context.fill();
      } else if (scar.type === "crater") {
        const gradient = context.createRadialGradient(0, 0, 2, 0, 0, scar.radius);
        gradient.addColorStop(0, `rgba(7,8,11,${scar.alpha})`);
        gradient.addColorStop(0.58, `rgba(35,27,27,${scar.alpha * 0.7})`);
        gradient.addColorStop(1, "rgba(59,46,39,0)");
        context.fillStyle = gradient;
        context.beginPath();
        context.ellipse(0, 0, scar.radius, scar.radius * 0.7, 0, 0, Math.PI * 2);
        context.fill();
      } else if (scar.type === "scorch") {
        context.fillStyle = `rgba(12,18,28,${scar.alpha})`;
        context.beginPath();
        context.ellipse(0, 0, scar.radius, scar.radius * 0.46, 0, 0, Math.PI * 2);
        context.fill();
        context.strokeStyle = `rgba(57,148,198,${scar.alpha * flash})`;
        context.lineWidth = 1.2;
        context.beginPath();
        context.arc(0, 0, scar.radius * 0.68, 0.2, Math.PI * 1.65);
        context.stroke();
      } else if (scar.type === "frost") {
        context.fillStyle = `rgba(104,204,231,${scar.alpha * 0.32})`;
        context.beginPath();
        context.ellipse(0, 0, scar.radius, scar.radius * 0.52, 0, 0, Math.PI * 2);
        context.fill();
        context.strokeStyle = `rgba(194,241,249,${scar.alpha * 0.52})`;
        context.lineWidth = 1;
        for (let ray = 0; ray < 6; ray += 1) {
          const angle = ray * Math.PI / 3;
          context.beginPath();
          context.moveTo(0, 0);
          context.lineTo(Math.cos(angle) * scar.radius * 0.72, Math.sin(angle) * scar.radius * 0.38);
          context.stroke();
        }
      } else if (scar.type === "rubble") {
        context.fillStyle = `rgba(28,31,35,${scar.alpha})`;
        for (let piece = 0; piece < 8; piece += 1) {
          const angle = piece * 2.4;
          context.fillRect(Math.cos(angle) * scar.radius * 0.52 - 6, Math.sin(angle) * scar.radius * 0.34 - 4, 12 + piece % 3 * 4, 8 + piece % 2 * 4);
        }
      }
      context.restore();
    });
    context.restore();
  }

  const drawReactorBaseBefore141 = drawReactorBase;
  drawReactorBase = function drawReactorBaseV141() {
    drawBattleScars();
    drawReactorBaseBefore141();
  };

  function drawLightning(effect, alpha) {
    const dx = effect.to.x - effect.from.x;
    const dy = effect.to.y - effect.from.y;
    const length = Math.hypot(dx, dy) || 1;
    const normal = { x: -dy / length, y: dx / length };
    const random = randomFrom(effect.seed);
    for (let branch = 0; branch < 3; branch += 1) {
      context.strokeStyle = branch === 0
        ? `rgba(218,250,255,${alpha * 0.82})`
        : `rgba(112,201,255,${alpha * 0.46})`;
      context.lineWidth = branch === 0 ? 1.5 : 1;
      context.beginPath();
      context.moveTo(effect.from.x, effect.from.y);
      for (let step = 1; step < 7; step += 1) {
        const fraction = step / 7;
        const spread = (random() - 0.5) * (18 + branch * 9) * (1 - Math.abs(0.5 - fraction));
        context.lineTo(
          lerpLocal(effect.from.x, effect.to.x, fraction) + normal.x * spread,
          lerpLocal(effect.from.y, effect.to.y, fraction) + normal.y * spread
        );
      }
      context.lineTo(effect.to.x, effect.to.y);
      context.stroke();
    }
  }

  function drawEffects() {
    if (!effects.length) return;
    const flash = optionsValue("flashIntensity", 0.78);
    const reducedMotion = optionsValue("reducedMotion", false);
    context.save();
    context.globalCompositeOperation = "screen";
    effects.forEach(effect => {
      if (effect.delay > 0) return;
      const progress = clampLocal(1 - effect.life / effect.maxLife, 0, 1);
      const alpha = (1 - progress) * flash;
      if (effect.type === "teslaBranch") {
        drawLightning(effect, alpha);
        return;
      }
      context.save();
      context.translate(effect.x, effect.y);
      if (effect.type === "enemyDeath") {
        const random = randomFrom(effect.seed);
        context.globalAlpha = alpha * 0.9;
        context.strokeStyle = effect.color;
        context.lineWidth = Math.max(1, 2.8 * (1 - progress));
        context.beginPath();
        context.arc(0, 0, effect.radius * (0.35 + progress * 1.25), 0, Math.PI * 2);
        context.stroke();
        context.fillStyle = effect.accent;
        for (let fragment = 0; fragment < 4; fragment += 1) {
          const angle = random() * Math.PI * 2;
          const distance = effect.radius * (0.2 + progress * (0.8 + random() * 0.55));
          context.beginPath();
          context.arc(
            Math.cos(angle) * distance,
            Math.sin(angle) * distance,
            Math.max(0.8, effect.radius * (0.11 - progress * 0.045)),
            0,
            Math.PI * 2
          );
          context.fill();
        }
      } else if (effect.type === "plasmaImpact") {
        context.strokeStyle = effect.color || "#72d8ff";
        context.lineWidth = 3.5 * (1 - progress) + 1;
        context.globalAlpha = alpha;
        context.beginPath();
        context.arc(0, 0, effect.radius * (0.3 + progress), 0, Math.PI * 2);
        context.stroke();
        if (!reducedMotion) {
          const random = randomFrom(effect.seed);
          for (let spark = 0; spark < 9; spark += 1) {
            const angle = random() * Math.PI * 2;
            const length = effect.radius * (0.3 + random() * 0.9) * progress;
            context.strokeStyle = spark % 2 ? "#dffaff" : effect.color;
            context.lineWidth = 1.4;
            context.beginPath();
            context.moveTo(Math.cos(angle) * length * 0.35, Math.sin(angle) * length * 0.35);
            context.lineTo(Math.cos(angle) * length, Math.sin(angle) * length);
            context.stroke();
          }
        }
      } else if (effect.type === "cannonImpact") {
        context.globalAlpha = alpha;
        context.strokeStyle = "rgba(255,207,139,0.92)";
        context.lineWidth = Math.max(1, 7 * (1 - progress));
        context.beginPath();
        context.arc(0, 0, effect.radius * (0.2 + progress * 1.15), 0, Math.PI * 2);
        context.stroke();
        context.strokeStyle = "rgba(255,245,220,0.7)";
        context.lineWidth = 2;
        context.beginPath();
        context.arc(0, 0, effect.radius * (0.1 + progress * 0.72), 0, Math.PI * 2);
        context.stroke();
      } else if (effect.type === "frostWave") {
        context.globalAlpha = alpha * 0.68;
        context.strokeStyle = "rgba(179,240,255,0.92)";
        context.lineWidth = 3 * (1 - progress) + 1;
        context.beginPath();
        context.ellipse(0, 0, effect.radius * progress, effect.radius * progress * 0.52, 0, 0, Math.PI * 2);
        context.stroke();
      } else if (effect.type === "platformSparks") {
        context.globalAlpha = alpha;
        const random = randomFrom(effect.seed);
        for (let spark = 0; spark < 7; spark += 1) {
          const angle = random() * Math.PI * 2;
          const length = 12 + random() * effect.radius;
          context.strokeStyle = spark % 2 ? "#bff4ff" : "#ffbc70";
          context.lineWidth = 1.6;
          context.beginPath();
          context.moveTo(Math.cos(angle) * 9, Math.sin(angle) * 9);
          context.lineTo(Math.cos(angle) * length, Math.sin(angle) * length);
          context.stroke();
        }
      } else if (effect.type === "platformBreak" || effect.type === "biomassBurst") {
        context.globalAlpha = alpha * 0.78;
        context.strokeStyle = effect.type === "platformBreak" ? "#ffb26c" : "#dc668d";
        context.lineWidth = 4 * (1 - progress) + 1;
        context.beginPath();
        context.arc(0, 0, effect.radius * (0.2 + progress), 0, Math.PI * 2);
        context.stroke();
      }
      context.restore();
    });
    context.restore();
  }

  const drawProjectilesBefore141 = drawProjectiles;
  drawProjectiles = function drawProjectilesV141() {
    drawProjectilesBefore141();
    drawEffects();
  };

  function enemyVisualKey(enemy, frame) {
    return [
      enemy.type || enemy.shape || "enemy",
      enemy.shape || "organic",
      Math.round(enemy.radius || 10),
      enemy.color || "#9f536c",
      enemy.accent || "#ffd2b0",
      enemy.flying ? 1 : 0,
      enemy.boss ? 1 : 0,
      Math.round(enemy.shieldAura || 0),
      Math.round((enemy.broodFlash || 0) * 4),
      frame
    ].join("|");
  }

  function enemyAnimationFrame(enemy, now) {
    const phase = now / 170 + (enemy.progress || 0) * 20;
    const normalized = ((phase % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    return Math.round(normalized / (Math.PI * 2) * ENEMY_ANIMATION_FRAMES) % ENEMY_ANIMATION_FRAMES;
  }

  function buildAuthoredEnemySprite(enemy, frame) {
    const radius = Math.max(6, enemy.radius || 10);
    const accent = enemy.accent || "#f39752";
    const phase = frame / ENEMY_ANIMATION_FRAMES * Math.PI * 2;
    const pulse = 0.5 + Math.sin(phase) * 0.5;
    const halfExtent = Math.ceil(Math.max(
      radius * 2.05 + 10,
      enemy.boss ? radius * 1.72 + 7 : 0,
      enemy.flying ? radius * 1.8 + 15 : 0
    ));
    const logicalSize = halfExtent * 2;
    const pixelScale = 2;
    const canvas = document.createElement("canvas");
    canvas.width = logicalSize * pixelScale;
    canvas.height = logicalSize * pixelScale;
    const sprite = canvas.getContext("2d", { alpha: true });
    sprite.scale(pixelScale, pixelScale);
    sprite.translate(halfExtent, halfExtent);
    sprite.lineJoin = "round";
    sprite.lineCap = "round";

    if (!enemy.flying) {
      sprite.fillStyle = "rgba(12,15,22,0.48)";
      sprite.beginPath();
      sprite.ellipse(-3, radius * 0.9, radius * 1.35, radius * 0.55, 0, 0, Math.PI * 2);
      sprite.fill();
    }

    const gradient = sprite.createRadialGradient(
      -radius * 0.25,
      -radius * 0.35,
      2,
      0,
      0,
      radius * 1.45
    );
    gradient.addColorStop(0, "rgba(246,225,189,0.72)");
    gradient.addColorStop(0.38, enemy.color || "#9f536c");
    gradient.addColorStop(1, "#1a1218");
    sprite.fillStyle = gradient;
    const finishBody = () => {
      sprite.fill();
      sprite.strokeStyle = "rgba(5,7,12,0.96)";
      sprite.lineWidth = 3.4;
      sprite.stroke();
      sprite.strokeStyle = "rgba(246,225,189,0.25)";
      sprite.lineWidth = 1.15;
      sprite.stroke();
    };

    if (enemy.flying) {
      sprite.save();
      sprite.translate(0, -10);
      sprite.beginPath();
      sprite.moveTo(0, -radius * 1.05);
      sprite.lineTo(radius * 1.35, -radius * 0.15);
      sprite.lineTo(radius * 0.72, radius * 0.45);
      sprite.lineTo(radius * 0.2, radius * 0.18);
      sprite.lineTo(0, radius * 0.78);
      sprite.lineTo(-radius * 0.2, radius * 0.18);
      sprite.lineTo(-radius * 0.72, radius * 0.45);
      sprite.lineTo(-radius * 1.35, -radius * 0.15);
      sprite.closePath();
      finishBody();
      sprite.fillStyle = hexToRgba(accent, 0.42 + pulse * 0.25);
      sprite.beginPath();
      sprite.ellipse(-radius * 0.78, -radius * 0.08, radius * 0.58, radius * 0.22, -0.28, 0, Math.PI * 2);
      sprite.ellipse(radius * 0.78, -radius * 0.08, radius * 0.58, radius * 0.22, 0.28, 0, Math.PI * 2);
      sprite.fill();
      sprite.strokeStyle = hexToRgba(accent, 0.78);
      sprite.lineWidth = 2;
      sprite.beginPath();
      sprite.moveTo(-radius * 0.22, radius * 0.2);
      sprite.lineTo(0, radius * 1.15);
      sprite.lineTo(radius * 0.22, radius * 0.2);
      sprite.stroke();
      sprite.restore();
    } else if (enemy.shape === "crawler") {
      sprite.beginPath();
      sprite.ellipse(0, 0, radius * 1.34, radius * 0.78, 0.12, 0, Math.PI * 2);
      finishBody();
      sprite.fillStyle = hexToRgba(accent, 0.34 + pulse * 0.22);
      sprite.beginPath();
      sprite.ellipse(-radius * 0.62, 0, radius * 0.34, radius * 0.2, -0.18, 0, Math.PI * 2);
      sprite.ellipse(radius * 0.62, 0, radius * 0.34, radius * 0.2, 0.18, 0, Math.PI * 2);
      sprite.fill();
      sprite.strokeStyle = hexToRgba(accent, 0.55);
      sprite.lineWidth = 2;
      sprite.beginPath();
      sprite.moveTo(-radius * 0.82, 0);
      sprite.lineTo(radius * 0.82, 0);
      sprite.moveTo(-radius * 0.42, -radius * 0.42);
      sprite.lineTo(radius * 0.42, radius * 0.42);
      sprite.stroke();
    } else if (enemy.shape === "brute") {
      sprite.beginPath();
      sprite.roundRect(-radius * 0.95, -radius * 0.78, radius * 1.9, radius * 1.62, 6);
      finishBody();
      sprite.fillStyle = "rgba(12,15,22,0.38)";
      sprite.fillRect(-radius * 0.78, -radius * 0.22, radius * 1.56, radius * 0.25);
      sprite.strokeStyle = hexToRgba(accent, 0.5);
      sprite.lineWidth = 2;
      for (let plate = -1; plate <= 1; plate += 1) {
        sprite.beginPath();
        sprite.moveTo(plate * radius * 0.42, -radius * 0.72);
        sprite.lineTo(plate * radius * 0.24, radius * 0.72);
        sprite.stroke();
      }
    } else if (enemy.shape === "spitter") {
      sprite.beginPath();
      sprite.moveTo(0, -radius * 1.12);
      sprite.lineTo(radius * 1.08, -radius * 0.05);
      sprite.lineTo(radius * 0.42, radius * 0.96);
      sprite.lineTo(-radius * 0.42, radius * 0.96);
      sprite.lineTo(-radius * 1.08, -radius * 0.05);
      sprite.closePath();
      finishBody();
      sprite.strokeStyle = hexToRgba(accent, 0.55 + pulse * 0.2);
      sprite.lineWidth = 2;
      sprite.beginPath();
      sprite.moveTo(0, -radius * 0.15);
      sprite.lineTo(radius * 1.35, -radius * 0.8);
      sprite.moveTo(0, -radius * 0.15);
      sprite.lineTo(-radius * 1.35, -radius * 0.8);
      sprite.stroke();
    } else if (enemy.shape === "splitter") {
      sprite.beginPath();
      sprite.arc(0, 0, radius, 0, Math.PI * 2);
      finishBody();
      sprite.strokeStyle = hexToRgba(accent, 0.58);
      sprite.lineWidth = 2;
      sprite.beginPath();
      sprite.moveTo(-radius * 0.7, -radius * 0.2);
      sprite.lineTo(radius * 0.8, radius * 0.28);
      sprite.moveTo(-radius * 0.1, -radius * 0.8);
      sprite.lineTo(radius * 0.2, radius * 0.78);
      sprite.stroke();
    } else if (enemy.shape === "shield") {
      sprite.beginPath();
      sprite.roundRect(-radius * 0.82, -radius * 0.96, radius * 1.64, radius * 1.92, 10);
      finishBody();
      sprite.strokeStyle = hexToRgba(accent, 0.4 + pulse * 0.28);
      sprite.lineWidth = 3;
      sprite.beginPath();
      sprite.arc(0, 0, radius * (1.7 + pulse * 0.15), 0, Math.PI * 2);
      sprite.stroke();
    } else if (enemy.shape === "burrower") {
      sprite.beginPath();
      sprite.ellipse(0, 0, radius * 1.18, radius * 0.72, -0.28, 0, Math.PI * 2);
      finishBody();
      sprite.fillStyle = hexToRgba(accent, 0.3 + pulse * 0.2);
      sprite.beginPath();
      sprite.ellipse(0, radius * 0.35, radius * 1.55, radius * 0.3, 0, 0, Math.PI * 2);
      sprite.fill();
    } else if (enemy.shape === "carrier") {
      sprite.beginPath();
      sprite.ellipse(0, 0, radius * 1.18, radius * 0.88, 0, 0, Math.PI * 2);
      finishBody();
      [-0.62, 0, 0.62].forEach((offset, index) => {
        sprite.fillStyle = hexToRgba(accent, 0.32 + pulse * 0.2 + (enemy.broodFlash || 0) * 0.3);
        sprite.beginPath();
        sprite.arc(offset * radius, radius * (index === 1 ? 0.36 : 0.24), radius * (index === 1 ? 0.34 : 0.28), 0, Math.PI * 2);
        sprite.fill();
        sprite.strokeStyle = hexToRgba(accent, 0.58);
        sprite.stroke();
      });
      sprite.strokeStyle = hexToRgba(accent, 0.68);
      sprite.lineWidth = 3;
      sprite.beginPath();
      sprite.arc(0, -radius * 0.12, radius * 0.72, Math.PI * 1.12, Math.PI * 1.88);
      sprite.stroke();
    } else {
      sprite.beginPath();
      sprite.roundRect(-radius * 1.05, -radius * 0.92, radius * 2.1, radius * 1.9, 8);
      finishBody();
      sprite.strokeStyle = hexToRgba(accent, 0.72);
      sprite.lineWidth = 3;
      sprite.beginPath();
      sprite.moveTo(-radius * 0.75, -radius * 1.15);
      sprite.lineTo(-radius * 1.35, -radius * 1.65);
      sprite.moveTo(radius * 0.75, -radius * 1.15);
      sprite.lineTo(radius * 1.35, -radius * 1.65);
      sprite.stroke();
    }

    sprite.fillStyle = hexToRgba(accent, 0.86);
    sprite.beginPath();
    sprite.arc(-radius * 0.28, -radius * 0.22, Math.max(2.2, radius * 0.18), 0, Math.PI * 2);
    sprite.arc(radius * 0.28, -radius * 0.22, Math.max(2.2, radius * 0.18), 0, Math.PI * 2);
    sprite.fill();

    if (enemy.boss) {
      sprite.fillStyle = hexToRgba(accent, 0.18 + pulse * 0.12);
      sprite.beginPath();
      sprite.arc(0, 0, radius * (1.45 + pulse * 0.12), 0, Math.PI * 2);
      sprite.fill();
    }
    return { canvas, logicalSize, halfExtent };
  }

  function authoredEnemySprite(enemy, frame) {
    const key = enemyVisualKey(enemy, frame);
    if (!enemyVisualAtlas.has(key)) {
      enemyVisualAtlas.set(key, buildAuthoredEnemySprite(enemy, frame));
    }
    return enemyVisualAtlas.get(key);
  }

  function drawEnemyStatusOverlays(visible, now) {
    context.strokeStyle = "rgba(159,215,255,0.36)";
    context.lineWidth = 2;
    context.beginPath();
    visible.forEach(enemy => {
      // The shared field under the army communicates aura coverage. Repeating
      // a cyan ring over every protected body both obscures authored colors and
      // adds thousands of arcs, so only the actual shield source gets the ring.
      if (enemy.shape !== "shield" || !enemy.shieldAura) return;
      const radius = (enemy.radius || 10) * 1.55;
      context.moveTo(enemy.pos.x + radius, enemy.pos.y);
      context.arc(enemy.pos.x, enemy.pos.y, radius, 0, Math.PI * 2);
    });
    context.stroke();

    context.strokeStyle = "rgba(181,235,249,0.68)";
    context.lineWidth = 1.2;
    context.beginPath();
    visible.forEach(enemy => {
      if ((enemy.freezeTimer || 0) <= 0) return;
      const radius = (enemy.radius || 10) * 1.25;
      context.moveTo(enemy.pos.x + radius, enemy.pos.y);
      context.arc(enemy.pos.x, enemy.pos.y, radius, 0, Math.PI * 2);
    });
    context.stroke();

    visible.forEach(enemy => {
      if (!enemy.weakensTowers) return;
      const pulse = 0.5 + Math.sin(now / 170 + (enemy.progress || 0) * 20) * 0.5;
      let targetCount = 0;
      context.save();
      context.globalAlpha = 0.24 + pulse * 0.18;
      context.strokeStyle = hexToRgba(enemy.accent || "#bfe9f2", 0.65);
      context.lineWidth = 1.6;
      context.setLineDash([4, 5]);
      context.beginPath();
      for (const tower of state.towers) {
        if (
          targetCount >= 3
          || towerDefinitions[tower.id]?.kind === "infrastructure"
          || distanceSquaredBetween(tower, enemy.pos) > 130 * 130
        ) continue;
        context.moveTo(enemy.pos.x, enemy.pos.y);
        context.lineTo(tower.x, tower.y);
        targetCount += 1;
      }
      if (targetCount > 0) context.stroke();
      context.restore();
    });
  }

  function drawEnemyCombatFlashes(visible) {
    visible.forEach(enemy => {
      const radius = enemy.radius || 10;
      if ((enemy.sniperCritFlash || 0) > 0) {
        context.strokeStyle = `rgba(255,238,178,${Math.min(1, enemy.sniperCritFlash * 4)})`;
        context.lineWidth = 3;
        context.beginPath();
        context.arc(enemy.pos.x, enemy.pos.y, radius * 1.65, 0, Math.PI * 2);
        context.stroke();
      }
      if ((enemy.arcOverloadFlash || 0) > 0) {
        context.strokeStyle = `rgba(132,231,255,${Math.min(1, enemy.arcOverloadFlash * 5)})`;
        context.lineWidth = 2.5;
        context.beginPath();
        context.arc(enemy.pos.x, enemy.pos.y, radius * 1.5, 0, Math.PI * 2);
        context.stroke();
      }
      if ((enemy.breachTimer || 0) > 0) {
        context.strokeStyle = "rgba(255,184,72,0.8)";
        context.lineWidth = 2.4;
        context.setLineDash([5, 4]);
        context.beginPath();
        context.arc(enemy.pos.x, enemy.pos.y, radius * 1.45, 0, Math.PI * 2);
        context.stroke();
        context.setLineDash([]);
        context.fillStyle = "rgba(255,184,72,0.16)";
        context.beginPath();
        context.arc(enemy.pos.x, enemy.pos.y, radius * 1.1, 0, Math.PI * 2);
        context.fill();
      }
    });
  }

  function drawEnemyHealthBars(visible) {
    healthBarEnemyBuffer.length = 0;
    visible.forEach(enemy => {
      if (enemy.boss || enemy.hp < enemy.maxHp) healthBarEnemyBuffer.push(enemy);
    });
    if (!healthBarEnemyBuffer.length) return;
    context.fillStyle = "rgba(12,15,22,0.36)";
    context.beginPath();
    healthBarEnemyBuffer.forEach(enemy => {
      const width = (enemy.radius || 10) * 2.4;
      context.rect(enemy.pos.x - width * 0.5, enemy.pos.y - (enemy.radius || 10) - 12, width, 4);
    });
    context.fill();
    context.fillStyle = "rgba(120,215,177,0.78)";
    context.beginPath();
    healthBarEnemyBuffer.forEach(enemy => {
      const width = (enemy.radius || 10) * 2.4;
      const ratio = clampLocal(enemy.hp / Math.max(1, enemy.maxHp), 0, 1);
      context.rect(enemy.pos.x - width * 0.5, enemy.pos.y - (enemy.radius || 10) - 12, width * ratio, 4);
    });
    context.fill();
  }

  function usesLegacyRenderPosition(enemy) {
    return Boolean(
      enemy?.motherSpecial83
      || enemy?.motherColossus85
      || enemy?.orbitalBroodTitan95
      || enemy?.directClusterPath
      || (enemy?.motherCentralBrood85 && (enemy.centralIngressTimer85 || 0) > 0)
    );
  }

  function drawShieldAuraField(now) {
    let hasActiveGroup = false;
    shieldAuraGroups.forEach(group => {
      if (group.length) hasActiveGroup = true;
    });
    if (!hasActiveGroup) return;
    if (mobileDevice()) {
      shieldAuraGroups.forEach((shieldEnemies, accent) => {
        if (!shieldEnemies.length) return;
        context.fillStyle = hexToRgba(accent, 0.055);
        context.beginPath();
        shieldEnemies.forEach(enemy => {
          const radius = enemy.shieldAura || (enemy.radius || 10) * 4.8;
          context.moveTo(enemy.pos.x + radius, enemy.pos.y);
          context.arc(enemy.pos.x, enemy.pos.y, radius, 0, Math.PI * 2);
        });
        context.fill();
      });
      return;
    }
    const layout = globalThis.__bioCoreSiege124?.state?.layout;
    const bounds = layout?.navBounds;
    if (!bounds) return;
    const worldWidth = Math.max(1, bounds.right - bounds.left);
    const worldHeight = Math.max(1, bounds.bottom - bounds.top);
    const surfaceScale = 0.25;
    const width = Math.max(1, Math.ceil(worldWidth * surfaceScale));
    const height = Math.max(1, Math.ceil(worldHeight * surfaceScale));
    const key = `${bounds.left}:${bounds.top}:${width}:${height}`;
    if (!auraSurface || auraSurfaceKey !== key) {
      auraSurface = document.createElement("canvas");
      auraSurface.width = width;
      auraSurface.height = height;
      auraSurfaceContext = auraSurface.getContext("2d");
      auraSurfaceKey = key;
      auraSurfaceLastUpdate = -Infinity;
    }
    if (now - auraSurfaceLastUpdate >= 50) {
      const aura = auraSurfaceContext;
      aura.setTransform(1, 0, 0, 1, 0, 0);
      aura.clearRect(0, 0, width, height);
      aura.setTransform(
        surfaceScale,
        0,
        0,
        surfaceScale,
        -bounds.left * surfaceScale,
        -bounds.top * surfaceScale
      );
      shieldAuraGroups.forEach((shieldEnemies, accent) => {
        if (!shieldEnemies.length) return;
        aura.fillStyle = hexToRgba(accent, 0.055);
        aura.beginPath();
        shieldEnemies.forEach(enemy => {
          const radius = enemy.shieldAura || (enemy.radius || 10) * 4.8;
          aura.moveTo(enemy.pos.x + radius, enemy.pos.y);
          aura.arc(enemy.pos.x, enemy.pos.y, radius, 0, Math.PI * 2);
        });
        aura.fill();
      });
      auraSurfaceLastUpdate = now;
    }
    context.drawImage(auraSurface, bounds.left, bounds.top, worldWidth, worldHeight);
  }

  function restoreShiftedEnemyPositions() {
    shiftedEnemyBuffer.forEach(enemy => {
      const committed = enemy.siegeCommittedPos;
      if (!committed) return;
      enemy.pos.x = committed.x;
      enemy.pos.y = committed.y;
    });
  }

  function drawAuthoredEnemies(enemies) {
    if (!enemies.length) {
      lastVisibleExactCount = 0;
      return;
    }
    const siegeApi = globalThis.__bioCoreSiege124;
    const simulationState = siegeApi?.enabled?.() ? siegeApi.state : null;
    shiftedEnemyBuffer.length = 0;
    for (const enemy of enemies) {
      if (!enemy.__siege112 || usesLegacyRenderPosition(enemy) || !Number.isFinite(enemy.siegePreviousX)) continue;
      const slices = Math.max(1, simulationState?.motionSlices || 1);
      const age = Math.max(0, (simulationState?.motionFrame || 0) - (enemy.siegeLastMotionFrame || 0));
      const interpolationAlpha = clampLocal((age + 1) / slices, 0, 1);
      const committed = enemy.siegeCommittedPos || enemy.pos;
      enemy.pos.x = lerpLocal(enemy.siegePreviousX, committed.x, interpolationAlpha);
      enemy.pos.y = lerpLocal(enemy.siegePreviousY, committed.y, interpolationAlpha);
      shiftedEnemyBuffer.push(enemy);
    }
    const bounds = currentBattleSceneBounds(130);
    visibleEnemyBuffer.length = 0;
    for (const enemy of enemies) {
      if (
        enemy.hp > 0
        && enemy.pos.x >= bounds.left
        && enemy.pos.x <= bounds.right
        && enemy.pos.y >= bounds.top
        && enemy.pos.y <= bounds.bottom
      ) visibleEnemyBuffer.push(enemy);
    }
    const visible = visibleEnemyBuffer;
    lastVisibleExactCount = visible.length;
    if (!visible.length) {
      restoreShiftedEnemyPositions();
      return;
    }
    const now = performance.now();

    context.save();
    shieldAuraGroups.forEach(group => { group.length = 0; });
    visible.forEach(enemy => {
      if (enemy.shape !== "shield") return;
      const accent = enemy.accent || "#f39752";
      if (!shieldAuraGroups.has(accent)) shieldAuraGroups.set(accent, []);
      shieldAuraGroups.get(accent).push(enemy);
    });
    drawShieldAuraField(now);
    context.fillStyle = "rgba(12,15,22,0.48)";
    context.beginPath();
    visible.forEach(enemy => {
      if (!enemy.flying) return;
      const radius = enemy.radius || 10;
      context.moveTo(enemy.pos.x + radius * 1.35 - 3, enemy.pos.y + radius * 0.9);
      context.ellipse(enemy.pos.x - 3, enemy.pos.y + radius * 0.9, radius * 1.35, radius * 0.55, 0, 0, Math.PI * 2);
    });
    context.fill();

    drawEnemyStatusOverlays(visible, now);
    enemySpriteDrawGroups.forEach(group => { group.enemies.length = 0; });
    visible.forEach(enemy => {
      const frame = enemyAnimationFrame(enemy, now);
      const cached = authoredEnemySprite(enemy, frame);
      let group = enemySpriteDrawGroups.get(cached);
      if (!group) {
        group = { sprite: cached, enemies: [] };
        enemySpriteDrawGroups.set(cached, group);
      }
      group.enemies.push(enemy);
    });
    enemySpriteDrawGroups.forEach(group => {
      if (!group.enemies.length) return;
      const cached = group.sprite;
      for (let index = 0; index < group.enemies.length; index += 1) {
        const enemy = group.enemies[index];
        const bob = enemy.flying
          ? Math.sin(now * 0.007 + (enemy.progress || 0) * 28) * 3
          : 0;
        context.drawImage(
          cached.canvas,
          enemy.pos.x - cached.halfExtent,
          enemy.pos.y - cached.halfExtent + bob,
          cached.logicalSize,
          cached.logicalSize
        );
      }
    });
    drawEnemyCombatFlashes(visible);
    drawEnemyHealthBars(visible);
    context.restore();
    restoreShiftedEnemyPositions();
  }

  function prewarmEnemyVisualAtlas() {
    const started = performance.now();
    Object.entries(enemyDefinitions).forEach(([type, definition]) => {
      if (definition.boss || (definition.radius || 10) > 20) return;
      const sample = { ...definition, type, hp: definition.hp, maxHp: definition.hp };
      for (let frame = 0; frame < ENEMY_ANIMATION_FRAMES; frame += 1) {
        authoredEnemySprite(sample, frame);
      }
    });
    atlasWarmupMs = performance.now() - started;
  }

  prewarmEnemyVisualAtlas();

  const exactEnemyRenderer144 = {
    draw: drawAuthoredEnemies,
    cache: enemyVisualAtlas
  };
  globalThis.__bioCoreEnemyRenderer144 = exactEnemyRenderer144;
  globalThis.__bioCoreEnemyRenderer143 = exactEnemyRenderer144;

  const drawEnemiesBefore143 = drawEnemies;
  drawEnemies = function drawEnemiesV144() {
    lastExactDrawCount = state.enemies.length;
    drawEnemiesBefore143();
  };

  const resetRunBefore141 = resetRun;
  resetRun = function resetRunV141(...args) {
    scars.length = 0;
    effects.length = 0;
    enemyGrid = new Map();
    enemyGridSource = null;
    lastExactDrawCount = 0;
    lastVisibleExactCount = 0;
    const result = resetRunBefore141(...args);
    state.v144RunSeed = mix32(
      Math.floor(Math.random() * 0xffffffff)
      ^ Date.now()
    );
    state.v144WaveFrontPlan = null;
    if (globalThis.__bioCoreSiege124?.state) {
      globalThis.__bioCoreSiege124.state.__v141NavigationInvalidated = false;
    }
    applyCurrentLayout();
    state.v141WaveScale = HORDE_SCALE;
    state.v141WaveOriginalCount = 0;
    state.v141WaveArmyCount = 0;
    state.v141WavePeakActive = 0;
    state.v141ContinuousTransitions = 0;
    return result;
  };

  mapDefinitions.forEach(map => {
    if (map.id === "brokenMetro") return;
    map.siegeScaleV141 = true;
    map.siegeScalePhilosophy = "Every mechanic must reinforce the feeling of a massive siege.";
    map.introText = `${map.introText || map.mechanicText || ""} The battlefield has been rebuilt for a wider tactical camera, a longer approach and broad army-scale entry fronts.`.trim();
  });

  function validate() {
    const layout = applyCurrentLayout();
    const camera = currentBattleCamera();
    const rewards = Object.fromEntries(
      Object.entries(enemyDefinitions).map(([type, definition]) => [type, definition.biomassValueV141])
    );
    return {
      version: VERSION,
      mapId: currentMap()?.id,
      camera,
      hordeScale: HORDE_SCALE,
      activeEnemyBudget: activeEnemyBudget(),
      activeEnemies: state.enemies.length,
      queuedEnemies: state.spawnQueue.length,
      waveOriginalCount: state.v141WaveOriginalCount || 0,
      waveArmyCount: state.v141WaveArmyCount || 0,
      wavePeakActive: state.v141WavePeakActive || 0,
      continuousTransitions: state.v141ContinuousTransitions || 0,
      waveFrontPlan: state.v144WaveFrontPlan ? {
        seed: state.v144WaveFrontPlan.seed,
        activeRoutes: [...state.v144WaveFrontPlan.activeRoutes],
        segments: state.v144WaveFrontPlan.segments.map(segment => ({
          index: segment.index,
          routes: [...segment.routes]
        }))
      } : null,
      biomassRewards: rewards,
      scars: scars.length,
      effects: effects.length,
      layout: layout ? {
        bounds: { ...layout.navBounds },
        buildBounds: { ...layout.buildBounds },
        base: { ...layout.base },
        spawnFronts: layout.spawns.map(zone => ({ ...zone })),
        objects: layout.objects.length,
        terrain: layout.terrain.length,
        visibleAreaScale: Number((layout.v141VisibleAreaScale || 1).toFixed(2)),
        rebuilt: Boolean(layout.__grandSiegeV141)
      } : null,
      performance: {
        quality: renderQuality(),
        mobile: mobileDevice(),
        renderer: "original-authored-enemies-v144",
        individuallyDrawnEnemies: lastExactDrawCount,
        visibleAuthoredEnemies: lastVisibleExactCount,
        simulationStride: globalThis.__bioCoreSiege124?.state?.movementStride
          || globalThis.__bioCoreHorde110?.state?.massStride
          || 1,
        projectileBudget: projectileBudget(),
        effectBudget: effectBudget(),
        scarBudget: scarBudget(),
        visualLodEnabled: false,
        colorSubstitutionEnabled: false,
        authoredAnimationFrames: ENEMY_ANIMATION_FRAMES,
        authoredAtlasEntries: enemyVisualAtlas.size,
        shieldAuraBatching: true,
        atlasWarmupMs: Number(atlasWarmupMs.toFixed(2))
      },
      philosophy: "Does this strengthen the feeling of a massive siege?"
    };
  }

  applyCurrentLayout();

  const publicApi = {
    version: VERSION,
    hordeScale: HORDE_SCALE,
    cameraProfiles,
    layoutProfiles,
    biomassByType: { ...biomassByType },
    activeEnemyBudget,
    availableSpawnSlots,
    spawnBudgetPerTick,
    applyCurrentLayout,
    expandQueue: expandQueueV141,
    enemiesNear,
    validate,
    scars,
    effects
  };
  globalThis.__bioCoreSiegeScale144 = publicApi;
  globalThis.__bioCoreSiegeScale143 = publicApi;
  globalThis.__bioCoreSiegeScale142 = publicApi;
  globalThis.__bioCoreSiegeScale141 = publicApi;
})();
