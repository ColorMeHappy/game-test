"use strict";

/*
 * BioCore Defense v148 - opening campaign balance.
 *
 * The first three Novice missions use a dedicated enemy-count curve. Enemy HP
 * stays unchanged. Veteran, Apocalypse, Endless and mission four onward keep
 * the full army-scale rules.
 */
(() => {
  const VERSION = 148;
  const OPENING_PROFILES = Object.freeze({
    harbor: Object.freeze({
      mission: 1,
      startingMaterials: 300,
      waveTargets: Object.freeze([24, 28, 34, 40, 48, 56, 66, 78]),
      openingPacing: 2.3,
      finalPacing: 1.35,
      openingSpeed: 0.86,
      finalSpeed: 0.96,
      openingDamage: 0.45,
      finalDamage: 0.75
    }),
    twinBreach: Object.freeze({
      mission: 2,
      startingMaterials: 280,
      waveTargets: Object.freeze([28, 34, 42, 50, 60, 72, 86, 102, 120]),
      openingPacing: 1.95,
      finalPacing: 1.22,
      openingSpeed: 0.9,
      finalSpeed: 0.98,
      openingDamage: 0.6,
      finalDamage: 0.85
    }),
    orbitalHighway: Object.freeze({
      mission: 3,
      startingMaterials: 260,
      waveTargets: Object.freeze([32, 40, 50, 62, 76, 92, 110, 130, 152, 176, 202]),
      openingPacing: 1.8,
      finalPacing: 1.12,
      openingSpeed: 0.94,
      finalSpeed: 1,
      openingDamage: 0.75,
      finalDamage: 0.95
    })
  });

  function clamp01(value) {
    return Math.max(0, Math.min(1, value));
  }

  function lerp(from, to, amount) {
    return from + (to - from) * amount;
  }

  function smoothStep(value) {
    const normalized = clamp01(value);
    return normalized * normalized * (3 - 2 * normalized);
  }

  function activeProfile() {
    if (state.runMode !== "campaign" || state.selectedDifficultyId !== "survivor") return null;
    return OPENING_PROFILES[currentMap()?.id] || null;
  }

  function waveProgress(waveIndex = Math.max(0, state.wave)) {
    const finalWaveIndex = Math.max(1, (currentMap()?.wavesToWin || 1) - 1);
    return smoothStep(Math.max(0, waveIndex) / finalWaveIndex);
  }

  function targetForWave(profile, waveIndex) {
    const targets = profile?.waveTargets || [];
    if (!targets.length) return Number.POSITIVE_INFINITY;
    const index = Math.max(0, Math.min(targets.length - 1, Math.floor(waveIndex)));
    return targets[index];
  }

  function currentTuning(profile = activeProfile(), waveIndex = Math.max(0, state.wave)) {
    if (!profile) return null;
    const progress = waveProgress(waveIndex);
    return {
      mission: profile.mission,
      startingMaterials: profile.startingMaterials,
      targetCount: targetForWave(profile, waveIndex),
      pacing: lerp(profile.openingPacing, profile.finalPacing, progress),
      speed: lerp(profile.openingSpeed, profile.finalSpeed, progress),
      damage: lerp(profile.openingDamage, profile.finalDamage, progress),
      progress
    };
  }

  function allocateCounts(capacities, desiredTotal) {
    const counts = capacities.map(() => 0);
    const capacityTotal = capacities.reduce((sum, value) => sum + Math.max(0, value), 0);
    let remaining = Math.max(0, Math.min(capacityTotal, Math.floor(desiredTotal)));
    const active = capacities.map((capacity, index) => ({ capacity, index }))
      .filter(entry => entry.capacity > 0);

    if (remaining >= active.length) {
      active.forEach(entry => {
        counts[entry.index] = 1;
        remaining -= 1;
      });
    }

    while (remaining > 0) {
      let best = null;
      active.forEach(entry => {
        if (counts[entry.index] >= entry.capacity) return;
        const ideal = entry.capacity / Math.max(1, capacityTotal) * desiredTotal;
        const deficit = ideal - counts[entry.index];
        if (!best || deficit > best.deficit || (deficit === best.deficit && entry.capacity > best.capacity)) {
          best = { ...entry, deficit };
        }
      });
      if (!best) break;
      counts[best.index] += 1;
      remaining -= 1;
    }
    return counts;
  }

  function sampleEvenly(entries, count) {
    if (count <= 0 || !entries.length) return [];
    if (count >= entries.length) return entries.map(entry => ({ ...entry }));
    if (count === 1) return [{ ...entries[Math.floor(entries.length / 2)] }];
    return Array.from({ length: count }, (_unused, index) => {
      const sourceIndex = Math.round(index * (entries.length - 1) / (count - 1));
      return { ...entries[sourceIndex] };
    });
  }

  function reduceQueue(queue, targetCount) {
    const source = Array.isArray(queue) ? queue : [];
    if (source.length <= targetCount) return source.map(entry => ({ ...entry }));

    const bosses = source.filter(entry => enemyDefinitions[entry.type]?.boss);
    const regular = source.filter(entry => !enemyDefinitions[entry.type]?.boss);
    const regularTarget = Math.max(0, targetCount - bosses.length);
    const buckets = [];
    const byType = new Map();
    regular.forEach(entry => {
      if (!byType.has(entry.type)) {
        const bucket = { type: entry.type, entries: [] };
        byType.set(entry.type, bucket);
        buckets.push(bucket);
      }
      byType.get(entry.type).entries.push(entry);
    });

    const allocated = allocateCounts(buckets.map(bucket => bucket.entries.length), regularTarget);
    const selected = bosses.map(entry => ({ ...entry }));
    buckets.forEach((bucket, index) => {
      selected.push(...sampleEvenly(bucket.entries, allocated[index]));
    });
    selected.sort((left, right) => (Number(left.time) || 0) - (Number(right.time) || 0));
    return selected;
  }

  function reducePreviewGroups(groups, targetCount) {
    const source = groups.map(group => ({ ...group }));
    const bossCounts = source.map(group => enemyDefinitions[group.type]?.boss ? Math.max(0, group.count || 0) : 0);
    const bossTotal = bossCounts.reduce((sum, value) => sum + value, 0);
    const regularCapacities = source.map((group, index) => index in bossCounts && bossCounts[index] > 0
      ? 0
      : Math.max(0, group.count || 0));
    const allocated = allocateCounts(regularCapacities, Math.max(0, targetCount - bossTotal));
    return source.map((group, index) => ({
      ...group,
      count: bossCounts[index] || allocated[index]
    })).filter(group => group.count > 0);
  }

  const resetRunBefore148 = resetRun;
  resetRun = function resetRunOpeningBalance148(...args) {
    const result = resetRunBefore148(...args);
    const tuning = currentTuning();
    if (tuning) {
      state.coins = Math.max(state.coins, tuning.startingMaterials);
      state.openingBalanceV148 = {
        mission: tuning.mission,
        startingMaterials: state.coins
      };
      if (typeof syncUI === "function") syncUI();
    } else {
      state.openingBalanceV148 = null;
    }
    return result;
  };

  const startWaveBefore148 = startWave;
  startWave = function startWaveOpeningBalance148(...args) {
    const wasRunning = state.runningWave;
    const result = startWaveBefore148(...args);
    const tuning = currentTuning();
    if (!wasRunning && state.runningWave && tuning && Array.isArray(state.spawnQueue)) {
      const expandedCount = state.spawnQueue.length;
      state.spawnQueue = reduceQueue(state.spawnQueue, tuning.targetCount);
      state.spawnQueue.forEach(entry => {
        entry.time = Math.max(0, Number(entry.time) || 0) * tuning.pacing;
        entry.openingPacingV148 = tuning.pacing;
        entry.openingCountV148 = true;
      });
      state.spawnQueue.sort((left, right) => left.time - right.time);
      state.v141WaveArmyCount = state.spawnQueue.length;
      state.openingWaveTuningV148 = {
        mission: tuning.mission,
        wave: Math.max(0, state.wave),
        expandedCount,
        targetCount: tuning.targetCount,
        count: state.spawnQueue.length,
        pacing: tuning.pacing,
        speed: tuning.speed,
        damage: tuning.damage
      };
      if (typeof hudRenderCache === "object" && hudRenderCache) hudRenderCache.upcoming = "";
    }
    return result;
  };

  const previewWaveGroupsBefore148 = previewWaveGroups;
  previewWaveGroups = function previewWaveGroupsOpeningBalance148(...args) {
    const groups = previewWaveGroupsBefore148(...args);
    const profile = activeProfile();
    const previewWave = Math.min(
      Math.max(0, (currentMap()?.wavesToWin || 1) - 1),
      Math.max(0, state.wave + (state.runningWave ? 1 : 0))
    );
    const tuning = currentTuning(profile, previewWave);
    if (!tuning || !Array.isArray(groups)) return groups;
    return reducePreviewGroups(groups, tuning.targetCount).map(group => ({
      ...group,
      gap: Math.max(0.025, (Number(group.gap) || 0.4) * tuning.pacing),
      openingPacingV148: tuning.pacing,
      openingCountV148: true
    }));
  };

  const spawnEnemyBefore148 = spawnEnemy;
  spawnEnemy = function spawnEnemyOpeningBalance148(...args) {
    const beforeLength = state.enemies.length;
    const result = spawnEnemyBefore148(...args);
    const tuning = currentTuning();
    if (!tuning) return result;

    for (let index = beforeLength; index < state.enemies.length; index += 1) {
      const enemy = state.enemies[index];
      if (!enemy || enemy.openingBalanceV148) continue;
      enemy.speed = Math.max(1, (Number(enemy.speed) || 1) * tuning.speed);
      enemy.damage = Math.max(1, Math.round((Number(enemy.damage) || 1) * tuning.damage));
      enemy.openingBalanceV148 = {
        mission: tuning.mission,
        wave: Math.max(0, state.wave),
        speed: tuning.speed,
        damage: tuning.damage,
        hpUnchanged: true
      };
    }
    return result;
  };

  function validate() {
    const profile = activeProfile();
    const tuning = currentTuning(profile);
    return {
      version: VERSION,
      enabled: Boolean(profile),
      mapId: currentMap()?.id || null,
      difficulty: state.selectedDifficultyId,
      runMode: state.runMode,
      globalHordeScale: globalThis.__bioCoreSiegeScale144?.hordeScale || 1,
      openingTarget: tuning?.targetCount || null,
      hpScale: 1,
      tuning,
      queuedEnemies: state.spawnQueue.length,
      activeEnemies: state.enemies.length
    };
  }

  globalThis.__bioCoreOpeningBalance148 = {
    version: VERSION,
    profiles: OPENING_PROFILES,
    activeProfile,
    currentTuning,
    reduceQueue,
    validate
  };
})();
