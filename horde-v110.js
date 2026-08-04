"use strict";

/*
 * Horde controller v110
 *
 * This is deliberately the only horde module loaded by index.html. It replaces
 * the former stack of queue, visibility and base-contact patches with one
 * controller. Every ordinary horde unit is born at a route entrance, owns one
 * continuous route progress value, remains visible, and must visibly enter the
 * reactor contact zone before it can deal damage.
 */
(() => {
  const VERSION = 110;
  const MAX_ACTIVE = 2800;
  const PRESSURE_CAP = 0.2;
  const CONTACT_START = 0.974;
  const CONTACT_HOLD = 0.58;
  const FLOW_TRANSITION_TAIL = 160;
  const LANE_BANDS = 13;
  const METRO_MOTION_TICK = 1 / 30;
  const METRO_PROGRESS_BINS = 192;
  const METRO_LANES = 9;
  const METRO_TUNNEL_HALF_WIDTH = 52;
  const metroBinCounts = new Uint16Array(METRO_PROGRESS_BINS);
  const metroBinMasses = new Float32Array(METRO_PROGRESS_BINS);
  const metroLaneCounts = new Uint16Array(METRO_PROGRESS_BINS * METRO_LANES);
  const state110 = {
    active: false,
    waveIndex: -1,
    serial: 1,
    peakPressure: 0,
    averagePressure: 0,
    transitions: 0,
    entranceSpawns: 0,
    invalidSpawns: 0,
    metroAccumulator: 0,
    metroRenderAlpha: 1,
    metroPhysicsSteps: 0,
    metroPeakBinCount: 0,
    metroLastStepMs: 0
  };

  enemyDefinitions.carrier = {
    name: "Brood Carrier",
    shape: "carrier",
    radius: 19,
    hp: 250,
    speed: 47,
    reward: 32,
    color: "#81566f",
    accent: "#ff9a72",
    damage: 13,
    armor: 0.08,
    broodCarrier: false,
    description: "A heavy command bioform embedded inside the living horde."
  };

  function scriptedFinale(waveIndex = state.wave) {
    return state.runMode === "campaign" && waveIndex + 1 >= currentMap().wavesToWin;
  }

  function hordeWave(waveIndex = state.wave) {
    return !scriptedFinale(waveIndex);
  }

  function activeHordeRouteIndices() {
    const groundZeroRoutes = currentMap()?.id === "orbitalCore"
      ? globalThis.__bioCorePass95?.combatRouteIndices
      : null;
    if (Array.isArray(groundZeroRoutes) && groundZeroRoutes.length) {
      return [...groundZeroRoutes];
    }
    return Array.from(
      { length: Math.max(1, activePathDefinitions().length) },
      (_value, index) => index
    );
  }

  function composition(waveIndex) {
    const wave = waveIndex + 1;
    const growth = Math.max(0, waveIndex);
    const routeIndices = activeHordeRouteIndices();
    const routeCount = routeIndices.length;
    const disruptors = ["courier", "breaker", "burrower"];
    const disruption = disruptors[growth % disruptors.length];
    const command = wave < 3 ? "shield" : growth % 3 === 0 ? "shield" : "carrier";

    /*
     * Endless is a long survival run, so its opening needs room for the player
     * to understand the arena and establish an economy. The campaign keeps the
     * denser authored horde curve below, while Endless introduces each layer
     * separately and reaches full horde density over several waves.
     */
    if (state.runMode === "endless") {
      const layers = [
        {
          layer: "swarm",
          type: "rush",
          count: Math.min(150, 10 + growth * 7),
          gap: Math.max(0.085, 0.46 - growth * 0.018),
          routeCount,
          routeIndices
        },
        {
          layer: "disruption",
          type: disruption,
          count: growth < 2 ? 0 : Math.min(28, 2 + Math.floor((growth - 2) * 1.35)),
          gap: Math.max(0.16, 0.82 - growth * 0.035),
          routeCount,
          routeIndices
        },
        {
          layer: "armor",
          type: "van",
          count: growth < 4 ? 0 : Math.min(18, 1 + Math.floor((growth - 4) * 0.8)),
          gap: Math.max(0.3, 1.45 - growth * 0.045),
          routeCount,
          routeIndices
        },
        {
          layer: "command",
          type: command,
          count: growth < 6 ? 0 : Math.min(4, 1 + Math.floor((growth - 6) / 5)),
          gap: 0.72,
          routeCount,
          routeIndices
        }
      ];
      if (wave >= 9) {
        layers.splice(2, 0, {
          layer: "air",
          type: wave >= 12 && wave % 3 === 0 ? "skyManta" : "skyWasp",
          count: Math.min(18, 3 + Math.floor((growth - 8) * 0.72)),
          gap: Math.max(0.2, 0.58 - (growth - 8) * 0.014),
          routeCount,
          routeIndices
        });
      }
      return layers;
    }

    const layers = [
      { layer: "swarm", type: "rush", count: Math.min(150, 64 + growth * 8), gap: Math.max(0.045, 0.068 - growth * 0.0013), routeCount, routeIndices },
      { layer: "disruption", type: disruption, count: Math.min(28, 8 + Math.ceil(growth * 1.2)), gap: Math.max(0.13, 0.22 - growth * 0.005), routeCount, routeIndices },
      { layer: "armor", type: "van", count: Math.min(18, 4 + Math.ceil(growth * 0.72)), gap: Math.max(0.24, 0.43 - growth * 0.009), routeCount, routeIndices },
      { layer: "command", type: command, count: wave < 2 ? 0 : Math.min(4, 1 + Math.floor(growth / 5)), gap: 0.55, routeCount, routeIndices }
    ];
    if (wave >= 4) {
      layers.splice(2, 0, {
        layer: "air",
        type: wave >= 8 && wave % 3 === 0 ? "skyManta" : "skyWasp",
        count: Math.min(18, 4 + Math.floor(growth * 0.75)),
        gap: Math.max(0.17, 0.34 - growth * 0.007),
        routeCount,
        routeIndices
      });
    }
    return layers;
  }

  function buildQueue(waveIndex, timeOrigin = 0) {
    const layers = composition(waveIndex);
    const queue = [];
    const swarm = layers[0];
    const swarmDuration = swarm.count * swarm.gap;
    const perimeterStride = currentMap()?.id === "orbitalCore" ? 7 : 1;
    const startFractions = layers.length === 5
      ? [0, 0.13, 0.27, 0.43, 0.61]
      : [0, 0.14, 0.34, 0.56];

    layers.forEach((group, layerIndex) => {
      for (let index = 0; index < group.count; index += 1) {
        const pulseSize = group.layer === "swarm" ? 12 : 4;
        const pulse = Math.floor(index / pulseSize) * (group.layer === "swarm" ? 0.045 : 0.09);
        queue.push({
          time: timeOrigin + startFractions[layerIndex] * swarmDuration + index * group.gap + pulse,
          type: group.type,
          routeIndex: Array.isArray(group.routeIndices) && group.routeIndices.length
            ? group.routeIndices[
                (
                  index * perimeterStride
                  + waveIndex * 3
                  + layerIndex * 2
                ) % group.routeIndices.length
              ]
            : (index + waveIndex + layerIndex) % group.routeCount,
          hordeLayer: group.layer,
          hordeSerial: state110.serial++
        });
      }
    });

    const finalTime = queue.reduce((latest, entry) => Math.max(latest, entry.time), timeOrigin);
    const bridgeCount = state.runMode === "endless"
      ? waveIndex < 2
        ? 0
        : Math.min(30, 2 + Math.floor((waveIndex - 2) * 1.8))
      : Math.min(30, 18 + waveIndex * 2);
    for (let index = 0; index < bridgeCount; index += 1) {
      queue.push({
        time: finalTime - 0.8 + index * 0.085,
        type: "rush",
        routeIndex: Array.isArray(swarm.routeIndices) && swarm.routeIndices.length
          ? swarm.routeIndices[
              (index * perimeterStride + waveIndex * 3) % swarm.routeIndices.length
            ]
          : index % swarm.routeCount,
        hordeLayer: "tail",
        hordeSerial: state110.serial++
      });
    }
    return queue.sort((a, b) => a.time - b.time);
  }

  function initializeEnemy(enemy, metadata = null) {
    if (!enemy || enemy.__horde110) return enemy;
    const serial = metadata?.hordeSerial || state110.serial++;
    enemy.__horde110 = true;
    enemy.hordeLayer = metadata?.hordeLayer || "reinforcement";
    enemy.hordeSerial = serial;
    enemy.spawnOrigin = "routeEntrance";
    enemy.spawnProgress = 0;
    enemy.progress = 0;
    enemy.routeIndex = metadata?.routeIndex ?? enemy.routeIndex ?? 0;
    enemy.pos = samplePath(0, enemy.routeIndex);
    enemy.underground = false;
    enemy.burrower = false;
    enemy.contactTimer110 = 0;
    enemy.contactHolding110 = false;
    enemy.massLane = ((serial * 7) % LANE_BANDS) - Math.floor(LANE_BANDS / 2);
    enemy.massPhase = (serial * 2.3999632297) % (Math.PI * 2);
    enemy.massOffset = enemy.massLane * 4.8;
    enemy.massVelocity = 0;
    enemy.biomassPressure = 0;
    state110.entranceSpawns += 1;
    return enemy;
  }

  function ensureTrackedEnemies() {
    for (const enemy of state.enemies) {
      if (enemy.__horde110 || !state110.active || scriptedFinale()) continue;
      if ((enemy.progress || 0) > 0.025) state110.invalidSpawns += 1;
      initializeEnemy(enemy, {
        routeIndex: enemy.routeIndex || 0,
        hordeLayer: "reinforcement"
      });
    }
  }

  const originalSpawnEnemy = spawnEnemy;
  spawnEnemy = function spawnEnemyHorde110(type, routeIndex = 0, metadata = null) {
    if (state.enemies.length >= MAX_ACTIVE && state110.active && !scriptedFinale()) return null;
    const previousLength = state.enemies.length;
    originalSpawnEnemy(type, routeIndex);
    const enemy = state.enemies.length > previousLength ? state.enemies[state.enemies.length - 1] : null;
    if (enemy && state110.active && !scriptedFinale()) {
      initializeEnemy(enemy, metadata || { routeIndex });
    }
    return enemy;
  };

  const originalStartWave = startWave;
  startWave = function startWaveHorde110() {
    const waveIndex = state.wave;
    originalStartWave();
    if (!state.runningWave || !hordeWave(waveIndex)) return;
    state110.active = true;
    state110.waveIndex = waveIndex;
    state110.peakPressure = 0;
    state110.averagePressure = 0;
    state.spawnQueue = buildQueue(waveIndex, 0);
    state.spawnTimer = 0;
    state.autoStartTimer = 0;
    hudRenderCache.upcoming = "";
  };

  function routeLength(enemy) {
    return Math.max(1, currentPathLength(enemy.routeIndex || 0));
  }

  function createBuckets(enemies) {
    const buckets = new Map();
    for (const enemy of enemies) {
      const key = `${enemy.routeIndex || 0}:${Math.floor(enemy.progress * 42)}`;
      if (!buckets.has(key)) buckets.set(key, []);
      buckets.get(key).push(enemy);
    }
    return buckets;
  }

  function forEachNeighbor(enemy, buckets, callback) {
    const route = enemy.routeIndex || 0;
    const band = Math.floor(enemy.progress * 42);
    for (let offset = -2; offset <= 2; offset += 1) {
      const group = buckets.get(`${route}:${band + offset}`);
      if (!group) continue;
      const sampleCount = Math.min(group.length, 14);
      const sampleStep = Math.max(1, Math.floor(group.length / Math.max(1, sampleCount)));
      const sampleStart = Math.abs((enemy.hordeSerial || 0) * 17 + offset * 11) % group.length;
      for (let sample = 0; sample < sampleCount; sample += 1) {
        callback(group[(sampleStart + sample * sampleStep) % group.length]);
      }
    }
  }

  function tangentAndNormal(enemy, center) {
    const progress = enemy.progress;
    const forwardProbe = progress < 0.9975;
    const probe = samplePath(
      clamp(progress + (forwardProbe ? 0.0025 : -0.0025), 0, 1),
      enemy.routeIndex || 0
    );
    const dx = forwardProbe ? probe.x - center.x : center.x - probe.x;
    const dy = forwardProbe ? probe.y - center.y : center.y - probe.y;
    const length = Math.max(0.001, Math.hypot(dx, dy));
    return {
      tangent: { x: dx / length, y: dy / length },
      normal: { x: -dy / length, y: dx / length }
    };
  }

  function obstacleDeflection(enemy, center, normal, combatTowers) {
    let result = 0;
    for (const tower of combatTowers) {
      const definition = tower.definition;
      const dx = center.x + normal.x * enemy.massOffset - tower.x;
      const dy = center.y + normal.y * enemy.massOffset - tower.y;
      const safeRadius = (definition?.radius || 22) + (enemy.radius || 10) + 14;
      const distanceToTower = Math.hypot(dx, dy);
      if (distanceToTower >= safeRadius) continue;
      const side = Math.sign(dx * normal.x + dy * normal.y) || (enemy.hordeSerial % 2 ? 1 : -1);
      result += side * (safeRadius - distanceToTower) * 1.35;
    }
    return result;
  }

  function brokenMetroActive() {
    return currentMap()?.id === "brokenMetro";
  }

  function metroLaneIndex(enemy) {
    if (!Number.isFinite(enemy.metroLane110)) {
      const serial = Math.abs(enemy.hordeSerial || enemy.siegeSerial || state110.serial++);
      enemy.metroLane110 = (serial * 7 + Math.floor(serial / METRO_LANES) * 3) % METRO_LANES;
      enemy.metroLaneDecisionTimer110 = (serial % 7) * 0.07;
    }
    return clamp(Math.round(enemy.metroLane110), 0, METRO_LANES - 1);
  }

  function metroEnemyMass(enemy) {
    if (enemy.boss) return 8;
    if ((enemy.radius || 10) >= 18) return 3;
    if ((enemy.radius || 10) >= 14) return 1.8;
    return 1;
  }

  function metroBinForProgress(progress) {
    return clamp(Math.floor(clamp(progress, 0, 0.999999) * METRO_PROGRESS_BINS), 0, METRO_PROGRESS_BINS - 1);
  }

  function activePlasmaWalls110() {
    return (state.activeEffects || []).filter(effect =>
      effect.type === "plasmaWall"
      && effect.timeLeft > 0
      && effect.start
      && effect.end
    );
  }

  function closestPointOnSegment110(point, start, end) {
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const lengthSquared = dx * dx + dy * dy;
    if (lengthSquared <= 0.0001) return { x: start.x, y: start.y, t: 0 };
    const t = clamp(((point.x - start.x) * dx + (point.y - start.y) * dy) / lengthSquared, 0, 1);
    return { x: start.x + dx * t, y: start.y + dy * t, t };
  }

  function metroWallDetourOffset(enemy, center, normal, walls) {
    let detour = null;
    let closestDistance = Infinity;
    for (const wall of walls) {
      const closest = closestPointOnSegment110(center, wall.start, wall.end);
      const dx = center.x - closest.x;
      const dy = center.y - closest.y;
      const d = Math.hypot(dx, dy);
      const influence = Math.max(72, (wall.length || 110) * 0.55 + 34);
      if (d > influence || d >= closestDistance) continue;
      const startOffset = (wall.start.x - center.x) * normal.x + (wall.start.y - center.y) * normal.y;
      const endOffset = (wall.end.x - center.x) * normal.x + (wall.end.y - center.y) * normal.y;
      const preferredSide = enemy.metroWallSide110 || (((enemy.hordeSerial || 0) & 1) ? 1 : -1);
      enemy.metroWallSide110 = preferredSide;
      const startCandidate = startOffset + Math.sign(startOffset || preferredSide) * ((enemy.radius || 10) + 18);
      const endCandidate = endOffset + Math.sign(endOffset || -preferredSide) * ((enemy.radius || 10) + 18);
      const candidate = preferredSide > 0
        ? Math.max(startCandidate, endCandidate)
        : Math.min(startCandidate, endCandidate);
      detour = clamp(candidate, -METRO_TUNNEL_HALF_WIDTH, METRO_TUNNEL_HALF_WIDTH);
      closestDistance = d;
    }
    return detour;
  }

  function resolveMetroWallCollision(enemy, point, walls) {
    let x = point.x;
    let y = point.y;
    for (const wall of walls) {
      const closest = closestPointOnSegment110({ x, y }, wall.start, wall.end);
      let dx = x - closest.x;
      let dy = y - closest.y;
      let d = Math.hypot(dx, dy);
      const minimum = (enemy.radius || 10) * 0.72 + (wall.thickness || 18) * 0.5 + 2;
      if (d >= minimum) continue;
      if (d <= 0.001) {
        const wallDx = wall.end.x - wall.start.x;
        const wallDy = wall.end.y - wall.start.y;
        const wallLength = Math.hypot(wallDx, wallDy) || 1;
        const side = enemy.metroWallSide110 || 1;
        dx = -wallDy / wallLength * side;
        dy = wallDx / wallLength * side;
        d = 1;
      }
      x = closest.x + dx / d * minimum;
      y = closest.y + dy / d * minimum;
    }
    return { x, y };
  }

  function rebuildMetroDensity110(enemies) {
    metroBinCounts.fill(0);
    metroBinMasses.fill(0);
    metroLaneCounts.fill(0);
    let peak = 0;
    for (const enemy of enemies) {
      if (!enemy.__horde110 || enemy.hp <= 0 || enemy.flying || enemy.progress >= 1) continue;
      const bin = metroBinForProgress(enemy.progress);
      const lane = metroLaneIndex(enemy);
      metroBinCounts[bin] = Math.min(65535, metroBinCounts[bin] + 1);
      metroBinMasses[bin] += metroEnemyMass(enemy);
      const laneCell = bin * METRO_LANES + lane;
      metroLaneCounts[laneCell] = Math.min(65535, metroLaneCounts[laneCell] + 1);
      peak = Math.max(peak, metroBinCounts[bin]);
    }
    state110.metroPeakBinCount = peak;
  }

  function metroCountRange110(centerBin, fromOffset, toOffset) {
    let total = 0;
    for (let offset = fromOffset; offset <= toOffset; offset += 1) {
      const bin = centerBin + offset;
      if (bin >= 0 && bin < METRO_PROGRESS_BINS) total += metroBinCounts[bin];
    }
    return total;
  }

  function applyMetroTunnelStep110(dt, enemies) {
    const started = performance.now();
    rebuildMetroDensity110(enemies);
    const walls = activePlasmaWalls110();
    let pressureTotal = 0;
    let pressurePeak = 0;
    let activeCount = 0;

    for (const enemy of enemies) {
      if (!enemy.__horde110 || enemy.hp <= 0 || enemy.flying || enemy.progress >= 1) continue;
      activeCount += 1;
      const routeIndex = enemy.routeIndex || 0;
      const bin = metroBinForProgress(enemy.progress);
      let lane = metroLaneIndex(enemy);
      enemy.metroLaneDecisionTimer110 = (enemy.metroLaneDecisionTimer110 || 0) - dt;
      if (enemy.metroLaneDecisionTimer110 <= 0) {
        const own = metroLaneCounts[bin * METRO_LANES + lane];
        const left = lane > 0 ? metroLaneCounts[bin * METRO_LANES + lane - 1] : 65535;
        const right = lane + 1 < METRO_LANES ? metroLaneCounts[bin * METRO_LANES + lane + 1] : 65535;
        if (left + 1 < own || right + 1 < own) {
          lane += left <= right ? -1 : 1;
          enemy.metroLane110 = clamp(lane, 0, METRO_LANES - 1);
        }
        enemy.metroLaneDecisionTimer110 = 0.42 + ((enemy.hordeSerial || 0) % 9) * 0.035;
      }

      const localCount = metroCountRange110(bin, -1, 1);
      const rearCount = metroCountRange110(bin, -3, -1);
      const aheadCount = metroCountRange110(bin, 1, 3);
      const densityPressure = clamp((localCount - 5) / 30, 0, 1) * 0.15;
      const rearPush = clamp((rearCount - aheadCount + 3) / 24, 0, 1) * 0.05;
      const pressure = clamp(densityPressure + rearPush, 0, PRESSURE_CAP);
      enemy.biomassPressure = pressure;
      pressureTotal += pressure;
      pressurePeak = Math.max(pressurePeak, pressure);

      if (!enemy.contactHolding110) {
        let movementMultiplier = (enemy.freezeTimer || 0) > 0 ? 0 : (enemy.slowMultiplier || 1);
        if ((enemy.breachTimer || 0) > 0 && movementMultiplier > 0) movementMultiplier *= enemy.breachSlow || 1;
        if (enemy.boss && enemy.hp < enemy.maxHp * 0.5) movementMultiplier *= 1.18;
        const crowdBrake = aheadCount > rearCount + 9 ? 0.88 : 1;
        const baseSpeed = enemy.__baseSpeed110 ?? enemy.speed;
        enemy.progress += baseSpeed * (1 + pressure) * movementMultiplier * crowdBrake * dt / routeLength(enemy);
      }

      const center = samplePath(clamp(enemy.progress, 0, 1), routeIndex);
      const probe = samplePath(clamp(enemy.progress + 0.0022, 0, 1), routeIndex);
      let tangentX = probe.x - center.x;
      let tangentY = probe.y - center.y;
      const tangentLength = Math.hypot(tangentX, tangentY) || 1;
      tangentX /= tangentLength;
      tangentY /= tangentLength;
      const normal = { x: -tangentY, y: tangentX };
      const laneWidth = METRO_TUNNEL_HALF_WIDTH * 2 / Math.max(1, METRO_LANES - 1);
      const bodyInset = Math.max(0, (enemy.radius || 10) - 8) * 0.42;
      const usableHalfWidth = Math.max(24, METRO_TUNNEL_HALF_WIDTH - bodyInset);
      let targetOffset = (lane - (METRO_LANES - 1) * 0.5) * laneWidth;
      targetOffset = clamp(targetOffset, -usableHalfWidth, usableHalfWidth);
      const lanePopulation = metroLaneCounts[bin * METRO_LANES + lane];
      const breathing = Math.sin((enemy.phaseTimer || 0) * 1.25 + (enemy.massPhase || 0)) * Math.min(3.5, 1.2 + lanePopulation * 0.16);
      targetOffset += breathing;
      const wallDetour = walls.length ? metroWallDetourOffset(enemy, center, normal, walls) : null;
      if (wallDetour !== null) targetOffset = wallDetour;
      enemy.massOffset = lerp(enemy.massOffset || 0, targetOffset, clamp(dt * (walls.length ? 10 : 7), 0, 1));

      const previous = enemy.metroCommittedPos110 || enemy.pos || center;
      enemy.metroPreviousPos110 = { x: previous.x, y: previous.y };
      let committed = {
        x: center.x + normal.x * enemy.massOffset,
        y: center.y + normal.y * enemy.massOffset
      };
      if (walls.length) committed = resolveMetroWallCollision(enemy, committed, walls);
      enemy.metroCommittedPos110 = committed;
      enemy.pos = { ...committed };
      enemy.underground = false;
      enemy.burrower = false;
    }

    state110.averagePressure = pressureTotal / Math.max(1, activeCount);
    state110.peakPressure = pressurePeak;
    state110.metroPhysicsSteps += 1;
    state110.metroLastStepMs = performance.now() - started;
  }

  function updateMetroTunnel110(dt, enemies) {
    state110.metroAccumulator = Math.min(METRO_MOTION_TICK * 3, state110.metroAccumulator + Math.max(0, dt));
    let steps = 0;
    while (state110.metroAccumulator >= METRO_MOTION_TICK && steps < 3) {
      applyMetroTunnelStep110(METRO_MOTION_TICK, enemies);
      state110.metroAccumulator -= METRO_MOTION_TICK;
      steps += 1;
    }
    state110.metroRenderAlpha = clamp(state110.metroAccumulator / METRO_MOTION_TICK, 0, 1);
  }

  function applyLivingMass(dt) {
    const enemies = [];
    for (const enemy of state.enemies) {
      if (enemy.__horde110 && enemy.hp > 0 && !enemy.flying && enemy.progress < 1) {
        enemies.push(enemy);
      }
    }
    if (!enemies.length) {
      state110.averagePressure = 0;
      state110.peakPressure = 0;
      return;
    }

    if (brokenMetroActive()) {
      updateMetroTunnel110(dt, enemies);
      return;
    }

    const buckets = createBuckets(enemies);
    const massStride = enemies.length >= 2200
      ? 5
      : enemies.length >= 1500
        ? 3
        : enemies.length >= 900
          ? 2
          : 1;
    const massFrame = (state110.massFrame || 0) % massStride;
    const massDt = dt * massStride;
    state110.massFrame = ((state110.massFrame || 0) + 1) % 300000;
    state110.massStride = massStride;
    const routeLengths = new Map();
    const combatTowers = [];
    for (const tower of state.towers) {
      const definition = towerDefinitions[tower.id];
      if (definition?.kind !== "infrastructure") {
        combatTowers.push({ x: tower.x, y: tower.y, definition });
      }
    }
    const now = performance.now();
    let pressureTotal = 0;
    let pressurePeak = 0;
    let updatedEnemies = 0;

    for (const enemy of enemies) {
      if (Math.abs(enemy.hordeSerial || 0) % massStride !== massFrame) continue;
      updatedEnemies += 1;
      const routeIndex = enemy.routeIndex || 0;
      if (!routeLengths.has(routeIndex)) routeLengths.set(routeIndex, routeLength(enemy));
      const currentRouteLength = routeLengths.get(routeIndex);
      let close = 0;
      let behind = 0;
      let ahead = 0;
      let separationAdjustment = 0;
      forEachNeighbor(enemy, buckets, other => {
        if (other === enemy) return;
        const longitudinal = (other.progress - enemy.progress) * currentRouteLength;
        if (Math.abs(longitudinal) > 68) return;
        close += 1;
        if (longitudinal < -4) behind += 1;
        if (longitudinal > 4) ahead += 1;
        const required = Math.min(21, ((enemy.radius || 10) + (other.radius || 10)) * 0.62);
        if (Math.abs(longitudinal) > required + 7) return;
        const lateral = enemy.massOffset - (other.massOffset || 0);
        if (Math.abs(lateral) >= required) return;
        const side = Math.sign(lateral) || (enemy.hordeSerial > other.hordeSerial ? 1 : -1);
        separationAdjustment += side * (required - Math.abs(lateral)) * 0.58;
      });
      const density = clamp((close - 3) / 15, 0, 1);
      const rearPush = clamp((behind - ahead + 4) / 14, 0, 1);
      const pressure = clamp(density * 0.15 + rearPush * 0.05, 0, PRESSURE_CAP);
      enemy.biomassPressure = pressure;
      pressureTotal += pressure;
      pressurePeak = Math.max(pressurePeak, pressure);

      const center = samplePath(enemy.progress, enemy.routeIndex || 0);
      const { normal } = tangentAndNormal(enemy, center);
      const breathing = Math.sin(now * 0.0011 + enemy.massPhase) * (2.4 + density * 2.8);
      const desiredWidth = 24 + density * 27;
      let target = enemy.massLane / Math.floor(LANE_BANDS / 2) * desiredWidth + breathing;

      target += separationAdjustment;
      target += obstacleDeflection(enemy, center, normal, combatTowers);
      const entranceBlend = clamp(enemy.progress / 0.035, 0, 1);
      const reactorBlend = clamp((0.982 - enemy.progress) / 0.045, 0, 1);
      target = clamp(target, -54, 54) * entranceBlend * reactorBlend;
      enemy.massVelocity += (target - enemy.massOffset) * massDt * 8.5;
      enemy.massVelocity *= Math.pow(0.055, massDt);
      enemy.massOffset = clamp(enemy.massOffset + enemy.massVelocity * massDt, -56, 56);
      enemy.pos = {
        x: center.x + normal.x * enemy.massOffset,
        y: center.y + normal.y * enemy.massOffset
      };
      enemy.underground = false;
    }

    state110.averagePressure = pressureTotal / Math.max(1, updatedEnemies);
    state110.peakPressure = pressurePeak;
  }

  const originalUpdateEnemies = updateEnemies;
  updateEnemies = function updateEnemiesHorde110(dt) {
    const hordeUpdateStarted = performance.now();
    const metroTunnel = brokenMetroActive();
    ensureTrackedEnemies();
    const movers = [];
    for (const enemy of state.enemies) {
      if (enemy.__horde110 && enemy.hp > 0) movers.push(enemy);
    }

    for (const enemy of movers) {
      enemy.underground = false;
      enemy.burrower = false;
      enemy.contactHolding110 = false;
      if (!enemy.flying) {
        const pressure = clamp(enemy.biomassPressure || 0, 0, PRESSURE_CAP);
        enemy.biomassPressure = pressure;
        enemy.__baseSpeed110 = enemy.speed;
        enemy.speed *= 1 + pressure;
      }

      if (enemy.progress >= CONTACT_START) {
        enemy.contactTimer110 = (enemy.contactTimer110 || 0) + dt;
        if (enemy.contactTimer110 < CONTACT_HOLD) {
          enemy.contactHolding110 = true;
          enemy.__contactSpeed110 = enemy.speed;
          enemy.speed = 0;
          enemy.progress = Math.min(enemy.progress, 0.986);
          enemy.massOffset *= Math.pow(0.01, dt);
          enemy.pos = samplePath(enemy.progress, enemy.routeIndex || 0);
        }
      }
      enemy.__hordePreviousSiegeMotion110 = enemy.siegeOwnsMotion;
      enemy.siegeOwnsMotion = true;
    }

    const legacyUpdateStarted = performance.now();
    originalUpdateEnemies(dt);
    state110.lastLegacyUpdateMs = performance.now() - legacyUpdateStarted;

    const routeLengths = new Map();
    for (const enemy of state.enemies) {
      if (!enemy.__horde110 || enemy.hp <= 0 || enemy.siegeReachedBase) continue;
      if (!enemy.contactHolding110 && !metroTunnel) {
        const routeIndex = enemy.routeIndex || 0;
        if (!routeLengths.has(routeIndex)) routeLengths.set(routeIndex, routeLength(enemy));
        let movementMultiplier = (enemy.freezeTimer || 0) > 0 ? 0 : (enemy.slowMultiplier || 1);
        if ((enemy.breachTimer || 0) > 0 && movementMultiplier > 0) {
          movementMultiplier *= enemy.breachSlow || 1;
        }
        if (enemy.boss && enemy.hp < enemy.maxHp * 0.5) movementMultiplier *= 1.18;
        enemy.progress += (enemy.speed * movementMultiplier * dt) / routeLengths.get(routeIndex);
      }
      enemy.siegeOwnsMotion = enemy.__hordePreviousSiegeMotion110;
      delete enemy.__hordePreviousSiegeMotion110;
    }

    for (const enemy of state.enemies) {
      if (!enemy.__horde110) continue;
      enemy.underground = false;
      enemy.burrower = false;
      if (enemy.__baseSpeed110 !== undefined) {
        enemy.speed = enemy.__baseSpeed110;
        delete enemy.__baseSpeed110;
      }
      if (enemy.__contactSpeed110 !== undefined) {
        enemy.speed = enemy.__contactSpeed110;
        delete enemy.__contactSpeed110;
      }
    }
    const massUpdateStarted = performance.now();
    applyLivingMass(dt);
    state110.lastMassUpdateMs = performance.now() - massUpdateStarted;
    state110.lastUpdateMs = performance.now() - hordeUpdateStarted;
  };

  function canFlowIntoNextCampaignWave() {
    if (!state110.active || state.runMode !== "campaign" || !state.runningWave) return false;
    if (state.spawnQueue.length || state.enemies.length > FLOW_TRANSITION_TAIL) return false;
    const nextWave = state.wave + 1;
    return nextWave < currentMap().wavesToWin - 1;
  }

  function flowIntoNextCampaignWave() {
    state.wave += 1;
    state.biomass += (10 + state.wave * 2) / 10;
    state.medals += state.wave % 5 === 0 ? 3 : 1;
    state110.waveIndex = state.wave;
    state110.transitions += 1;
    const origin = state.spawnTimer + 0.12;
    state.spawnQueue.push(...buildQueue(state.wave, origin));
    state.spawnQueue.sort((a, b) => a.time - b.time);
    hudRenderCache.upcoming = "";
  }

  const originalUpdate = update;
  update = function updateHorde110(delta) {
    originalUpdate(delta);
    if (canFlowIntoNextCampaignWave()) flowIntoNextCampaignWave();
    if (!state.runningWave) state110.active = false;
  };

  const originalPreviewWaveGroups = previewWaveGroups;
  previewWaveGroups = function previewWaveGroupsHorde110() {
    const waveIndex = state.wave + (state.runningWave ? 1 : 0);
    if (!hordeWave(waveIndex)) return originalPreviewWaveGroups();
    return composition(waveIndex)
      .filter(group => group.count > 0)
      .map(group => ({ type: group.type, count: group.count, hordeLayer: group.layer }));
  };

  const originalSpawnSplitFragments = spawnSplitFragments;
  spawnSplitFragments = function spawnSplitFragmentsHorde110(enemy) {
    if (!state110.active || scriptedFinale()) {
      originalSpawnSplitFragments(enemy);
      return;
    }
    const definition = enemyDefinitions[enemy.splitsInto];
    const count = enemy.splitCount || 2;
    for (let index = 0; index < count; index += 1) {
      const fragment = {
        ...definition,
        type: enemy.splitsInto,
        hp: Math.max(1, Math.round(definition.hp * 0.55)),
        maxHp: Math.max(1, Math.round(definition.hp * 0.55)),
        speed: definition.speed,
        damage: definition.damage,
        progress: 0,
        slowTimer: 0,
        slowMultiplier: 1,
        freezeTimer: 0,
        freezeCooldown: 0,
        phaseTimer: index * 0.2,
        splitDepth: 1,
        routeIndex: enemy.routeIndex || 0,
        pos: samplePath(0, enemy.routeIndex || 0)
      };
      state.enemies.push(fragment);
      initializeEnemy(fragment, {
        routeIndex: enemy.routeIndex || 0,
        hordeLayer: "swarm"
      });
    }
  };

  const originalDrawEnemies = drawEnemies;
  const metroShiftedEnemies110 = [];
  drawEnemies = function drawEnemiesHorde110() {
    if (!brokenMetroActive()) {
      originalDrawEnemies();
      return;
    }
    metroShiftedEnemies110.length = 0;
    const alpha = state110.metroRenderAlpha;
    for (const enemy of state.enemies) {
      if (!enemy.__horde110 || !enemy.metroPreviousPos110 || !enemy.metroCommittedPos110) continue;
      metroShiftedEnemies110.push(enemy);
      enemy.pos.x = lerp(enemy.metroPreviousPos110.x, enemy.metroCommittedPos110.x, alpha);
      enemy.pos.y = lerp(enemy.metroPreviousPos110.y, enemy.metroCommittedPos110.y, alpha);
    }
    try {
      originalDrawEnemies();
    } finally {
      for (const enemy of metroShiftedEnemies110) {
        enemy.pos.x = enemy.metroCommittedPos110.x;
        enemy.pos.y = enemy.metroCommittedPos110.y;
      }
      metroShiftedEnemies110.length = 0;
    }
  };

  const originalResetRun = resetRun;
  resetRun = function resetRunHorde110() {
    originalResetRun();
    state110.active = false;
    state110.waveIndex = -1;
    state110.serial = 1;
    state110.peakPressure = 0;
    state110.averagePressure = 0;
    state110.transitions = 0;
    state110.entranceSpawns = 0;
    state110.invalidSpawns = 0;
    state110.metroAccumulator = 0;
    state110.metroRenderAlpha = 1;
    state110.metroPhysicsSteps = 0;
    state110.metroPeakBinCount = 0;
    state110.metroLastStepMs = 0;
    metroBinCounts.fill(0);
    metroBinMasses.fill(0);
    metroLaneCounts.fill(0);
  };

  globalThis.__bioCoreHorde110 = {
    version: VERSION,
    composition,
    buildQueue,
    activeRouteIndices: activeHordeRouteIndices,
    initializeEnemy,
    state: state110
  };
})();
