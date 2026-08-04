/* BioCore Defense v146: numeric combat index for Broken Metro. */
(() => {
  "use strict";

  const VERSION = 146;
  const CELL_SIZE = 96;
  const LEFT = -640;
  const TOP = -240;
  const COLS = 32;
  const ROWS = 16;
  const CELL_COUNT = COLS * ROWS;
  const buckets = Array.from({ length: CELL_COUNT }, () => []);
  const usedBucketIds = [];
  const shieldSources = [];
  const weakerSources = [];
  let gridRevision = -1;
  let gridEnemyCount = -1;
  let auraRevision = -1;
  let representativeRevision = 1;
  let gridBuilds = 0;
  let targetQueries = 0;
  let targetCandidates = 0;
  let auraQueries = 0;
  let auraCandidates = 0;
  let gridBuildMs = 0;
  let targetMs = 0;
  let auraMs = 0;
  const METRO_TOWER_TICK = 1 / 30;
  let towerAccumulator = 0;
  let towerTicks = 0;
  let towerSkippedFrames = 0;

  function active() {
    return currentMap()?.id === "brokenMetro";
  }

  function cellColumn(x) {
    return Math.max(0, Math.min(COLS - 1, Math.floor((x - LEFT) / CELL_SIZE)));
  }

  function cellRow(y) {
    return Math.max(0, Math.min(ROWS - 1, Math.floor((y - TOP) / CELL_SIZE)));
  }

  function cellId(x, y) {
    return cellRow(y) * COLS + cellColumn(x);
  }

  function currentMotionRevision() {
    return globalThis.__bioCoreHorde110?.state?.metroPhysicsSteps || 0;
  }

  function rebuildGrid() {
    const started = performance.now();
    for (let index = 0; index < usedBucketIds.length; index += 1) {
      buckets[usedBucketIds[index]].length = 0;
    }
    usedBucketIds.length = 0;
    shieldSources.length = 0;
    weakerSources.length = 0;

    for (let index = 0; index < state.enemies.length; index += 1) {
      const enemy = state.enemies[index];
      if (!enemy?.pos || enemy.hp <= 0) continue;
      const id = cellId(enemy.pos.x, enemy.pos.y);
      const bucket = buckets[id];
      if (bucket.length === 0) usedBucketIds.push(id);
      bucket.push(enemy);
      enemy.shieldedByAura = false;
      if (enemy.shieldAura) shieldSources.push(enemy);
      if (enemy.weakensTowers) weakerSources.push(enemy);
    }

    gridRevision = currentMotionRevision();
    gridEnemyCount = state.enemies.length;
    gridBuilds += 1;
    gridBuildMs += performance.now() - started;
  }

  function ensureGrid() {
    const revision = currentMotionRevision();
    if (gridRevision !== revision || gridEnemyCount !== state.enemies.length) rebuildGrid();
  }

  function forEachNear(point, radius, callback) {
    const radiusSquared = radius * radius;
    const minCol = cellColumn(point.x - radius);
    const maxCol = cellColumn(point.x + radius);
    const minRow = cellRow(point.y - radius);
    const maxRow = cellRow(point.y + radius);
    for (let row = minRow; row <= maxRow; row += 1) {
      const rowOffset = row * COLS;
      for (let col = minCol; col <= maxCol; col += 1) {
        const bucket = buckets[rowOffset + col];
        for (let index = 0; index < bucket.length; index += 1) {
          const enemy = bucket[index];
          if (enemy.hp <= 0) continue;
          const dx = enemy.pos.x - point.x;
          const dy = enemy.pos.y - point.y;
          if (dx * dx + dy * dy > radiusSquared) continue;
          if (callback(enemy) === false) return false;
        }
      }
    }
    return true;
  }

  const findBestBefore146 = findBestTowerTarget;
  findBestTowerTarget = function findBestTowerTargetMetro146(tower, definition, range) {
    if (!active()) return findBestBefore146(tower, definition, range);
    const started = performance.now();
    ensureGrid();

    const cached = tower.metroTarget146;
    if (cached && (tower.metroTargetReuse146 || 0) > 0 && cached.hp > 0) {
      const dx = cached.pos.x - tower.x;
      const dy = cached.pos.y - tower.y;
      if (
        dx * dx + dy * dy <= range * range
        && canTowerTargetEnemy(definition, cached)
      ) {
        tower.metroTargetReuse146 -= 1;
        targetMs += performance.now() - started;
        return cached;
      }
    }

    let best = null;
    targetQueries += 1;
    forEachNear(tower, range, enemy => {
      targetCandidates += 1;
      if (!canTowerTargetEnemy(definition, enemy)) return;
      if (best && compareTowerTargets(definition, enemy, best) >= 0) return;
      if (!towerHasLineOfSight75(tower, enemy)) return;
      best = enemy;
    });
    tower.metroTarget146 = best;
    tower.metroTargetReuse146 = state.enemies.length >= 1800
      ? 5
      : state.enemies.length >= 900
        ? 3
        : 1;
    targetMs += performance.now() - started;
    return best;
  };

  function rebuildWeakenerRepresentatives() {
    representativeRevision += 1;
    if (representativeRevision >= 2147483000) representativeRevision = 1;
    const representatives = [];
    for (let towerIndex = 0; towerIndex < state.towers.length; towerIndex += 1) {
      const tower = state.towers[towerIndex];
      if (towerDefinitions[tower.id]?.kind === "infrastructure") continue;
      let representative = null;
      forEachNear(tower, 130, enemy => {
        if (!enemy.weakensTowers) return;
        representative = enemy;
        return false;
      });
      if (!representative || representative.metroWeakenerRevision146 === representativeRevision) continue;
      representative.metroWeakenerRevision146 = representativeRevision;
      representatives.push(representative);
    }
    frameTowerWeakeners = representatives;
  }

  const refreshAuraBefore146 = refreshEnemyAuraCaches;
  refreshEnemyAuraCaches = function refreshEnemyAuraCachesMetro146() {
    if (!active()) {
      refreshAuraBefore146();
      return;
    }
    const started = performance.now();
    ensureGrid();
    const motionRevision = currentMotionRevision();
    if (auraRevision === motionRevision || motionRevision % 3 !== 0) {
      auraMs += performance.now() - started;
      return;
    }
    auraRevision = motionRevision;

    for (let index = 0; index < state.enemies.length; index += 1) {
      state.enemies[index].shieldedByAura = false;
    }

    let maximumAura = 0;
    for (let sourceIndex = 0; sourceIndex < shieldSources.length; sourceIndex += 1) {
      maximumAura = Math.max(maximumAura, shieldSources[sourceIndex].shieldAura || 0);
    }
    if (maximumAura > 0) {
      for (let enemyIndex = 0; enemyIndex < state.enemies.length; enemyIndex += 1) {
        const enemy = state.enemies[enemyIndex];
        if (enemy.hp <= 0 || enemy.underground) continue;
        auraQueries += 1;
        forEachNear(enemy.pos, maximumAura, source => {
          auraCandidates += 1;
          if (source === enemy || !source.shieldAura || source.hp <= 0 || source.underground) return;
          const dx = source.pos.x - enemy.pos.x;
          const dy = source.pos.y - enemy.pos.y;
          if (dx * dx + dy * dy > source.shieldAura * source.shieldAura) return;
          enemy.shieldedByAura = true;
          return false;
        });
      }
    }
    rebuildWeakenerRepresentatives();
    auraMs += performance.now() - started;
  };

  const resetRunBefore146 = resetRun;
  resetRun = function resetRunMetroCombat146(...args) {
    const result = resetRunBefore146(...args);
    for (let index = 0; index < usedBucketIds.length; index += 1) {
      buckets[usedBucketIds[index]].length = 0;
    }
    usedBucketIds.length = 0;
    shieldSources.length = 0;
    weakerSources.length = 0;
    gridRevision = -1;
    gridEnemyCount = -1;
    auraRevision = -1;
    frameTowerWeakeners = [];
    towerAccumulator = 0;
    return result;
  };

  const updateTowersBefore146 = updateTowers;
  updateTowers = function updateTowersMetro146(dt) {
    if (!active()) {
      towerAccumulator = 0;
      updateTowersBefore146(dt);
      return;
    }
    towerAccumulator = Math.min(METRO_TOWER_TICK * 2, towerAccumulator + Math.max(0, dt));
    if (towerAccumulator + 0.000001 < METRO_TOWER_TICK) {
      towerSkippedFrames += 1;
      return;
    }
    const step = towerAccumulator;
    towerAccumulator = 0;
    towerTicks += 1;
    updateTowersBefore146(step);
  };

  globalThis.__bioCoreMetroCombat146 = {
    version: VERSION,
    active,
    ensureGrid,
    snapshot: () => ({
      gridBuilds,
      gridRevision,
      occupiedCells: usedBucketIds.length,
      shields: shieldSources.length,
      weakeners: weakerSources.length,
      weakenerRepresentatives: frameTowerWeakeners.length,
      targetQueries,
      targetCandidates,
      auraQueries,
      auraCandidates,
      gridBuildMs,
      targetMs,
      auraMs,
      towerTicks,
      towerSkippedFrames
    })
  };
})();
