"use strict";

/*
 * BioCore Defense v147 - opening campaign balance.
 *
 * The first three Survivor missions keep their original HP while v149 applies
 * a smaller tutorial horde. Difficulty is also reduced through setup economy,
 * arrival pacing, movement speed and reactor damage. Veteran, Apocalypse,
 * Endless and mission four onward are intentionally unchanged.
 */
(() => {
  const VERSION = 147;
  const OPENING_PROFILES = Object.freeze({
    harbor: Object.freeze({
      mission: 1,
      startingMaterials: 260,
      openingPacing: 2.3,
      finalPacing: 1.35,
      openingSpeed: 0.86,
      finalSpeed: 0.96,
      openingDamage: 0.45,
      finalDamage: 0.75
    }),
    twinBreach: Object.freeze({
      mission: 2,
      startingMaterials: 230,
      openingPacing: 1.95,
      finalPacing: 1.22,
      openingSpeed: 0.9,
      finalSpeed: 0.98,
      openingDamage: 0.6,
      finalDamage: 0.85
    }),
    orbitalHighway: Object.freeze({
      mission: 3,
      startingMaterials: 200,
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

  function waveProgress() {
    const finalWaveIndex = Math.max(1, (currentMap()?.wavesToWin || 1) - 1);
    return smoothStep(Math.max(0, state.wave) / finalWaveIndex);
  }

  function currentTuning(profile = activeProfile()) {
    if (!profile) return null;
    const progress = waveProgress();
    return {
      mission: profile.mission,
      startingMaterials: profile.startingMaterials,
      pacing: lerp(profile.openingPacing, profile.finalPacing, progress),
      speed: lerp(profile.openingSpeed, profile.finalSpeed, progress),
      damage: lerp(profile.openingDamage, profile.finalDamage, progress),
      progress
    };
  }

  const resetRunBefore147 = resetRun;
  resetRun = function resetRunOpeningBalance147(...args) {
    const result = resetRunBefore147(...args);
    const tuning = currentTuning();
    if (tuning) {
      state.coins = Math.max(state.coins, tuning.startingMaterials);
      state.openingBalanceV147 = {
        mission: tuning.mission,
        startingMaterials: state.coins
      };
      if (typeof syncUI === "function") syncUI();
    } else {
      state.openingBalanceV147 = null;
    }
    return result;
  };

  const startWaveBefore147 = startWave;
  startWave = function startWaveOpeningBalance147(...args) {
    const wasRunning = state.runningWave;
    const result = startWaveBefore147(...args);
    const tuning = currentTuning();
    if (!wasRunning && state.runningWave && tuning && Array.isArray(state.spawnQueue)) {
      state.spawnQueue.forEach(entry => {
        entry.time = Math.max(0, Number(entry.time) || 0) * tuning.pacing;
        entry.openingPacingV147 = tuning.pacing;
      });
      state.spawnQueue.sort((left, right) => left.time - right.time);
      state.openingWaveTuningV147 = {
        mission: tuning.mission,
        wave: Math.max(0, state.wave),
        count: state.spawnQueue.length,
        pacing: tuning.pacing,
        speed: tuning.speed,
        damage: tuning.damage
      };
      if (typeof hudRenderCache === "object" && hudRenderCache) hudRenderCache.upcoming = "";
    }
    return result;
  };

  const previewWaveGroupsBefore147 = previewWaveGroups;
  previewWaveGroups = function previewWaveGroupsOpeningBalance147(...args) {
    const groups = previewWaveGroupsBefore147(...args);
    const tuning = currentTuning();
    if (!tuning || !Array.isArray(groups)) return groups;
    return groups.map(group => ({
      ...group,
      gap: Math.max(0.025, (Number(group.gap) || 0.4) * tuning.pacing),
      openingPacingV147: tuning.pacing
    }));
  };

  const spawnEnemyBefore147 = spawnEnemy;
  spawnEnemy = function spawnEnemyOpeningBalance147(...args) {
    const beforeLength = state.enemies.length;
    const result = spawnEnemyBefore147(...args);
    const tuning = currentTuning();
    if (!tuning) return result;

    for (let index = beforeLength; index < state.enemies.length; index += 1) {
      const enemy = state.enemies[index];
      if (!enemy || enemy.openingBalanceV147) continue;
      enemy.speed = Math.max(1, (Number(enemy.speed) || 1) * tuning.speed);
      enemy.damage = Math.max(1, Math.round((Number(enemy.damage) || 1) * tuning.damage));
      enemy.openingBalanceV147 = {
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
      hordeScale: globalThis.__bioCoreSiegeScale144?.hordeScale || 1,
      hpScale: 1,
      tuning,
      queuedEnemies: state.spawnQueue.length,
      activeEnemies: state.enemies.length
    };
  }

  globalThis.__bioCoreOpeningBalance147 = {
    version: VERSION,
    profiles: OPENING_PROFILES,
    activeProfile,
    currentTuning,
    validate
  };
})();
