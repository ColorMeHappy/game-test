"use strict";

/*
 * BioCore Defense v129
 *
 * Uncapped Endless armor, campaign difficulty separation, Metro ground-only
 * waves and HUD lifecycle fixes. This module loads last so it can consistently
 * cover ordinary waves, custom queues and map-specific enemy creation.
 */
(() => {
  const VERSION = 135;
  const CAMPAIGN_MAX_ARMOR = 0.78;
  const MAX_ENDLESS_QUEUE = 2600;

  const difficultyProfiles = {
    survivor: {
      id: "survivor",
      hp: 1,
      count: 1,
      damage: 1,
      speed: 1,
      armorBonus: 0,
      eliteSquads: false,
      summary: "Baseline enemy strength and standard formations."
    },
    veteran: {
      id: "veteran",
      hp: 1.65,
      count: 1.35,
      damage: 1.32,
      speed: 1.07,
      armorBonus: 0.1,
      eliteSquads: true,
      summary: "HP x1.65, horde +35%, damage +32%, speed +7%, armor +10%."
    },
    apocalypse: {
      id: "apocalypse",
      hp: 2.55,
      count: 1.85,
      damage: 1.72,
      speed: 1.14,
      armorBonus: 0.2,
      eliteSquads: true,
      summary: "Challenge: HP x2.55, horde +85%, damage +72%, speed +14%, armor +20%."
    }
  };

  const baseArmorByType = {
    rush: 0.02,
    courier: 0.08,
    breaker: 0.12,
    shield: 0.2,
    burrower: 0.1,
    van: 0.32,
    carrier: 0.28,
    convoy: 0.4,
    skyWasp: 0.04,
    skyManta: 0.14,
    motherBeast: 0.42,
    broodTitan: 0.46,
    orbitalSovereign: 0.5
  };

  const metroGroundReplacements = {
    skyWasp: "courier",
    skyManta: "van"
  };

  function brokenMetroActive() {
    return currentMap()?.id === "brokenMetro";
  }

  function metroGroundType(type) {
    if (!brokenMetroActive() || !enemyDefinitions[type]?.flying) return type;
    return metroGroundReplacements[type] || (enemyDefinitions.breaker ? "breaker" : "rush");
  }

  function normalizeMetroQueue(queue) {
    if (!brokenMetroActive() || !Array.isArray(queue)) return queue;
    return queue.map(entry => {
      const groundedType = metroGroundType(entry?.type);
      return groundedType === entry?.type ? entry : { ...entry, type: groundedType, metroGroundedV129: true };
    });
  }

  function clampValue(value, minimum, maximum) {
    return Math.max(minimum, Math.min(maximum, value));
  }

  function effectiveArmorReduction(rawArmor) {
    const armor = Math.max(0, Number.isFinite(rawArmor) ? rawArmor : 0);
    if (armor <= CAMPAIGN_MAX_ARMOR) return armor;
    const overflow = armor - CAMPAIGN_MAX_ARMOR;
    const remainingDamage = (1 - CAMPAIGN_MAX_ARMOR)
      / Math.pow(1 + overflow * 1.6, 1.08);
    return clampValue(1 - remainingDamage, 0, 0.9999);
  }

  function armorDamageFactor(rawArmor) {
    return Math.max(0.0001, 1 - effectiveArmorReduction(rawArmor));
  }

  globalThis.__bioCoreEffectiveArmorReduction = effectiveArmorReduction;

  function currentBalanceProfile() {
    return difficultyProfiles[state.selectedDifficultyId] || difficultyProfiles.survivor;
  }

  function smoothStep(value) {
    const normalized = clampValue(value, 0, 1);
    return normalized * normalized * (3 - 2 * normalized);
  }

  function endlessOpeningGate(waveIndex, startWave, fullWave) {
    if (waveIndex <= startWave) return 0;
    if (waveIndex >= fullWave) return 1;
    return smoothStep((waveIndex - startWave) / Math.max(1, fullWave - startWave));
  }

  function endlessCountMultiplier(waveIndex = state.wave) {
    const wave = Math.max(0, waveIndex);
    const raw = Math.pow(1.052, wave);
    const gate = endlessOpeningGate(wave, 4, 15);
    return 1 + (raw - 1) * gate;
  }

  function endlessExtraHealthMultiplier(waveIndex = state.wave) {
    const wave = Math.max(0, waveIndex);
    const raw = Math.pow(1.04, wave);
    const gate = endlessOpeningGate(wave, 3, 12);
    return 1 + (raw - 1) * gate;
  }

  function endlessArmorBonus(waveIndex = state.wave) {
    const wave = Math.max(0, waveIndex);
    const raw = 0.12 * (Math.pow(1.045, wave) - 1);
    return raw * endlessOpeningGate(wave, 5, 14);
  }

  function endlessMapDifficulty(waveIndex = state.wave) {
    const mapDifficulty = Math.max(1, Number(currentMap()?.difficulty) || 1);
    const gate = endlessOpeningGate(Math.max(0, waveIndex), 2, 9);
    return 1 + (mapDifficulty - 1) * gate;
  }

  function archetypeArmor(enemy) {
    if (!enemy) return 0;
    if (Number.isFinite(baseArmorByType[enemy.type])) return baseArmorByType[enemy.type];
    if (enemy.boss) return 0.4;
    if (enemy.shieldAura) return 0.2;
    if (enemy.shape === "brute") return 0.32;
    if (enemy.shape === "carrier") return 0.28;
    if (enemy.flying) return enemy.radius >= 14 ? 0.14 : 0.04;
    if (enemy.weakensTowers) return 0.08;
    if (enemy.splitsInto) return 0.12;
    if ((enemy.radius || 0) >= 18) return 0.24;
    if ((enemy.radius || 0) >= 13) return 0.1;
    return 0.02;
  }

  function expectedEndlessHealthFloor(enemy, waveIndex, extraScale) {
    const definition = enemyDefinitions[enemy.type];
    if (!definition?.hp) return 0;
    const nativeGrowth = waveIndex < 5
      ? 0.78 + waveIndex * 0.055
      : 1.08 * Math.pow(1.075, waveIndex - 5);
    const fragmentScale = (enemy.splitDepth || 0) > 0 ? 0.55 : 1;
    return definition.hp
      * fragmentScale
      * nativeGrowth
      * endlessMapDifficulty(waveIndex)
      * extraScale;
  }

  function applyEnemyBalance(enemy) {
    if (!enemy || enemy.__balanceV128 || enemy.hp <= 0) return enemy;
    const waveIndex = Math.max(0, state.wave);
    const endless = state.runMode === "endless";
    const profile = currentBalanceProfile();
    const existingArmor = endless
      ? Math.max(0, enemy.armor || 0)
      : clampValue(enemy.armor || 0, 0, CAMPAIGN_MAX_ARMOR);
    const campaignWaveArmor = endless ? 0 : Math.min(0.08, waveIndex * 0.006);
    const modeArmorBonus = endless
      ? endlessArmorBonus(waveIndex)
      : profile.armorBonus + campaignWaveArmor;
    const rawArmor = Math.max(existingArmor, archetypeArmor(enemy)) + modeArmorBonus;
    const armor = endless
      ? Math.max(0, rawArmor)
      : clampValue(rawArmor, 0, CAMPAIGN_MAX_ARMOR);

    enemy.__balanceV128 = true;
    enemy.baseArmorV128 = armor;
    enemy.armor = armor;
    enemy.effectiveArmorReductionV129 = effectiveArmorReduction(armor);
    enemy.armorTierV128 = armor >= 5
      ? "OMEGA"
      : armor >= 1.5
        ? "TRANSCENDENT"
        : armor >= CAMPAIGN_MAX_ARMOR
          ? "FORTRESS"
          : armor >= 0.42
        ? "HEAVY"
        : armor >= 0.2
          ? "ARMORED"
          : armor >= 0.08
            ? "LIGHT"
            : "UNARMORED";

    if (endless) {
      const overflowScale = Math.max(1, state.endlessOverflowScaleV128 || 1);
      const extraHealth = endlessExtraHealthMultiplier(waveIndex) * overflowScale;
      const previousMaximum = Math.max(1, enemy.maxHp || enemy.hp || 1);
      const previousRatio = clampValue((enemy.hp || previousMaximum) / previousMaximum, 0, 1);
      const authoredMapDifficulty = Math.max(1, Number(currentMap()?.difficulty) || 1);
      const openingMapAdjustment = endlessMapDifficulty(waveIndex) / authoredMapDifficulty;
      const scaledMaximum = previousMaximum * extraHealth * openingMapAdjustment;
      const healthFloor = expectedEndlessHealthFloor(enemy, waveIndex, extraHealth);
      enemy.maxHp = Math.max(1, Math.round(Math.max(scaledMaximum, healthFloor)));
      enemy.hp = Math.max(1, Math.round(enemy.maxHp * previousRatio));
      enemy.damage = Math.max(
        1,
        Math.round((enemy.damage || 1) * Math.pow(1.025, waveIndex))
      );
      enemy.endlessWaveV128 = waveIndex;
      enemy.endlessHealthScaleV128 = extraHealth;
    } else {
      enemy.damage = Math.max(1, Math.round((enemy.damage || 1) * profile.damage));
      enemy.speed = (enemy.speed || 1) * profile.speed;
      enemy.campaignDifficultyV128 = profile.id;
    }
    return enemy;
  }

  function towerIgnoresArmor(tower) {
    return Boolean(
      tower?.researchArmorIgnore124
      || (
        tower?.id === "sniper"
        && typeof hasUpgrade === "function"
        && hasUpgrade("sniperHyperVelocity")
      )
    );
  }

  function armorPenetrationForTower(tower) {
    if (!tower) return 0;
    if (towerIgnoresArmor(tower)) return 1;
    if (tower.id === "sniper") {
      return tower.evolution === "penetrator" ? 0.84 : 0.68;
    }
    if (tower.id === "cannon") {
      if (tower.evolution === "siegeChamber") return 0.65;
      return typeof hasUpgrade === "function" && hasUpgrade("cannonArmorBreaker")
        ? 0.52
        : 0.44;
    }
    return 0;
  }

  const enemyDamageMultiplierBefore128 = enemyDamageMultiplier;
  enemyDamageMultiplier = function enemyDamageMultiplierV128(enemy, sourceTower = null) {
    const multiplier = enemyDamageMultiplierBefore128(enemy, sourceTower);
    if (!sourceTower || towerIgnoresArmor(sourceTower)) return multiplier;
    const penetration = armorPenetrationForTower(sourceTower);
    const armor = Math.max(0, enemy?.armor || 0);
    if (penetration <= 0 || armor <= 0) return multiplier;
    const originalArmorFactor = armorDamageFactor(armor);
    const penetratedArmorFactor = armorDamageFactor(armor * (1 - penetration));
    return multiplier * penetratedArmorFactor / originalArmorFactor;
  };

  function deterministicRoll(index, waveIndex, salt = 0) {
    const value = Math.sin(
      (index + 1) * 12.9898
      + (waveIndex + 1) * 78.233
      + salt * 37.719
    ) * 43758.5453;
    return value - Math.floor(value);
  }

  function entryCanMultiply(entry) {
    if (!entry?.type) return false;
    const definition = enemyDefinitions[entry.type];
    if (!definition || definition.boss || entry.noDifficultyDuplicate) return false;
    return !/titan|colossus|sovereign|leviathan|mother/i.test(entry.type);
  }

  function activeRouteCount() {
    try {
      return Math.max(1, activePathDefinitions().length);
    } catch (error) {
      return 1;
    }
  }

  function expandQueue(queue, factor, waveIndex, maximumTotal = Number.POSITIVE_INFINITY) {
    if (!Array.isArray(queue) || factor <= 1) {
      return {
        queue: Array.isArray(queue) ? queue : [],
        desiredCount: Array.isArray(queue) ? queue.length : 0,
        actualCount: Array.isArray(queue) ? queue.length : 0
      };
    }

    const routeCount = activeRouteCount();
    const wholeCopies = Math.floor(factor - 1);
    const fractionalCopy = factor - 1 - wholeCopies;
    const desiredCopies = queue.reduce((sum, entry, index) => {
      if (!entryCanMultiply(entry)) return sum;
      return sum + wholeCopies + (deterministicRoll(index, waveIndex) < fractionalCopy ? 1 : 0);
    }, 0);
    const desiredCount = queue.length + desiredCopies;
    const expanded = [...queue];

    queue.forEach((entry, index) => {
      if (!entryCanMultiply(entry) || expanded.length >= maximumTotal) return;
      const copyCount = wholeCopies
        + (deterministicRoll(index, waveIndex) < fractionalCopy ? 1 : 0);
      for (let copy = 0; copy < copyCount && expanded.length < maximumTotal; copy += 1) {
        expanded.push({
          ...entry,
          time: Math.max(0, (entry.time || 0) + 0.034 * (copy + 1)),
          routeIndex: Number.isFinite(entry.routeIndex)
            ? (entry.routeIndex + copy + 1) % routeCount
            : (index + copy + waveIndex) % routeCount,
          balanceDuplicateV128: true
        });
      }
    });

    expanded.sort((left, right) => (left.time || 0) - (right.time || 0));
    return {
      queue: expanded,
      desiredCount,
      actualCount: expanded.length
    };
  }

  function appendSquad(queue, type, count, startTime, gap, waveIndex, salt) {
    if (!enemyDefinitions[type] || count <= 0) return;
    const routeCount = activeRouteCount();
    for (let index = 0; index < count; index += 1) {
      queue.push({
        time: startTime + index * gap,
        type,
        routeIndex: (index + waveIndex + salt) % routeCount,
        siegeLayer: "difficulty-elite",
        difficultyEliteV128: true
      });
    }
  }

  function injectCampaignEliteSquads(queue, profile, waveIndex) {
    if (!profile.eliteSquads || !Array.isArray(queue)) return queue;
    const latestTime = queue.reduce(
      (maximum, entry) => Math.max(maximum, entry.time || 0),
      0
    );
    if (profile.id === "veteran") {
      appendSquad(queue, "breaker", 2 + Math.floor(waveIndex / 2), 2.2, 0.52, waveIndex, 1);
      appendSquad(queue, "courier", 2 + Math.floor(waveIndex / 3), latestTime * 0.42, 0.68, waveIndex, 2);
      if (waveIndex >= 3) {
        appendSquad(queue, "shield", 1 + Math.floor(waveIndex / 4), latestTime * 0.66, 0.9, waveIndex, 3);
      }
    } else if (profile.id === "apocalypse") {
      appendSquad(queue, "courier", 5 + waveIndex, 1.2, 0.38, waveIndex, 4);
      appendSquad(queue, "van", 3 + Math.floor(waveIndex / 2), latestTime * 0.3, 0.62, waveIndex, 5);
      appendSquad(queue, "shield", 2 + Math.floor(waveIndex / 3), latestTime * 0.52, 0.72, waveIndex, 6);
      appendSquad(queue, "carrier", 1 + Math.floor(waveIndex / 4), latestTime * 0.72, 0.9, waveIndex, 7);
    }
    queue.sort((left, right) => (left.time || 0) - (right.time || 0));
    return queue;
  }

  function scaleCurrentWaveQueue() {
    if (!state.runningWave || !Array.isArray(state.spawnQueue)) return;
    state.spawnQueue = normalizeMetroQueue(state.spawnQueue);
    const waveIndex = Math.max(0, state.wave);
    const waveKey = `${state.runMode}:${state.selectedMapId}:${state.selectedDifficultyId}:${waveIndex}`;
    if (state.balanceWaveKeyV128 === waveKey) return;
    state.balanceWaveKeyV128 = waveKey;

    if (state.runMode === "endless") {
      const countFactor = endlessCountMultiplier(waveIndex);
      const expanded = expandQueue(
        state.spawnQueue,
        countFactor,
        waveIndex,
        Math.max(state.spawnQueue.length, MAX_ENDLESS_QUEUE)
      );
      state.spawnQueue = expanded.queue;
      state.endlessCountScaleV128 = countFactor;
      state.endlessOverflowScaleV128 = Math.max(
        1,
        expanded.desiredCount / Math.max(1, expanded.actualCount)
      );
      state.endlessDesiredCountV128 = expanded.desiredCount;
      state.endlessActualCountV128 = expanded.actualCount;
      return;
    }

    const profile = currentBalanceProfile();
    const expanded = expandQueue(state.spawnQueue, profile.count, waveIndex);
    state.spawnQueue = injectCampaignEliteSquads(expanded.queue, profile, waveIndex);
    state.campaignCountScaleV128 = profile.count;
  }

  const startWaveBefore128 = startWave;
  startWave = function startWaveV128() {
    startWaveBefore128();
    scaleCurrentWaveQueue();
  };

  function scaledPreviewGroups(groups) {
    const source = normalizeMetroQueue((groups || []).map(group => ({ ...group })));
    const waveIndex = Math.max(0, state.wave + (state.runningWave ? 1 : 0));
    const factor = state.runMode === "endless"
      ? endlessCountMultiplier(waveIndex)
      : currentBalanceProfile().count;
    source.forEach((group, index) => {
      if (!entryCanMultiply(group)) return;
      group.count = Math.max(
        1,
        Math.round((group.count || 1) * factor)
      );
      group.gap = Math.max(
        0.08,
        (group.gap || 0.4) / Math.min(2.4, Math.sqrt(factor))
      );
      group.previewScaledV128 = true;
      group.previewOrderV128 = index;
    });
    if (state.runMode === "campaign") {
      const profile = currentBalanceProfile();
      if (profile.id === "veteran") {
        source.push({ type: "breaker", count: 2 + Math.floor(waveIndex / 2), hordeLayer: "difficulty-elite" });
        source.push({ type: "courier", count: 2 + Math.floor(waveIndex / 3), hordeLayer: "difficulty-elite" });
      } else if (profile.id === "apocalypse") {
        source.push({ type: "courier", count: 5 + waveIndex, hordeLayer: "difficulty-elite" });
        source.push({ type: "van", count: 3 + Math.floor(waveIndex / 2), hordeLayer: "difficulty-elite" });
        source.push({ type: "shield", count: 2 + Math.floor(waveIndex / 3), hordeLayer: "difficulty-elite" });
        source.push({ type: "carrier", count: 1 + Math.floor(waveIndex / 4), hordeLayer: "difficulty-elite" });
      }
    }
    return source;
  }

  const previewWaveGroupsBefore128 = previewWaveGroups;
  previewWaveGroups = function previewWaveGroupsV128() {
    return scaledPreviewGroups(previewWaveGroupsBefore128());
  };

  const spawnEnemyBefore128 = spawnEnemy;
  spawnEnemy = function spawnEnemyV128(type, routeIndex = 0, metadata = null) {
    const beforeLength = state.enemies.length;
    const returned = spawnEnemyBefore128(metroGroundType(type), routeIndex, metadata);
    for (let index = beforeLength; index < state.enemies.length; index += 1) {
      applyEnemyBalance(state.enemies[index]);
    }
    if (returned && !returned.__balanceV128) applyEnemyBalance(returned);
    return returned;
  };

  function drawArmorShieldGlyph(x, y, size, armor) {
    context.save();
    context.translate(x, y);
    context.fillStyle = armor >= 0.62
      ? "rgba(255,197,104,0.9)"
      : armor >= 0.42
        ? "rgba(139,210,228,0.9)"
        : "rgba(107,173,196,0.84)";
    context.strokeStyle = "rgba(226,246,250,0.72)";
    context.lineWidth = 1;
    context.beginPath();
    context.moveTo(0, -size * 0.58);
    context.lineTo(size * 0.5, -size * 0.3);
    context.lineTo(size * 0.4, size * 0.34);
    context.lineTo(0, size * 0.62);
    context.lineTo(-size * 0.4, size * 0.34);
    context.lineTo(-size * 0.5, -size * 0.3);
    context.closePath();
    context.fill();
    context.stroke();
    context.restore();
  }

  function drawArmorIndicators() {
    state.enemies.forEach(enemy => {
      const armor = Math.max(0, enemy.armor || 0);
      if (enemy.hp <= 0 || armor < 0.06) return;
      const width = Math.max(18, (enemy.radius || 10) * 2.4);
      const left = enemy.pos.x - width / 2;
      const top = enemy.pos.y - (enemy.radius || 10) - 18;
      const effectiveReduction = effectiveArmorReduction(armor);
      const ratio = clampValue(effectiveReduction / CAMPAIGN_MAX_ARMOR, 0, 1);
      context.save();
      context.fillStyle = "rgba(5,13,19,0.72)";
      context.fillRect(left, top, width, 3);
      context.fillStyle = armor >= 0.62
        ? "rgba(255,190,89,0.92)"
        : armor >= 0.42
          ? "rgba(151,215,224,0.9)"
          : "rgba(96,162,190,0.84)";
      context.fillRect(left, top, width * ratio, 3);
      if (armor >= 0.42 || enemy.boss) {
        drawArmorShieldGlyph(left - 5, top + 1, 5, armor);
      }
      context.restore();
    });
  }

  const drawEnemiesBefore128 = drawEnemies;
  drawEnemies = function drawEnemiesV128() {
    if (!globalThis.__bioCoreSiege124?.enabled?.()) {
      state.enemies.forEach(applyEnemyBalance);
    }
    drawEnemiesBefore128();
    drawArmorIndicators();
  };

  function removeStaleApexOverlay() {
    const overlay = document.getElementById("towerApexProtocolOverlay");
    const tower = state.selectedPlacedTower;
    const inspectorVisible = Boolean(
      ui.towerInspector
      && !ui.towerInspector.classList.contains("hidden")
      && state.screen === "game"
    );
    const towerStillExists = Boolean(tower && state.towers.includes(tower));
    const towerHasApex = Boolean(
      towerStillExists
      && (
        tower.apexProtocol125
        || (
          (tower.level || 1) >= 10
          && globalThis.__bioCoreResearchTree127?.apexProtocols?.[tower.id]
        )
      )
    );
    const correctTower = Boolean(
      overlay
      && tower
      && (!overlay.dataset.towerId || overlay.dataset.towerId === tower.id)
    );
    const shouldRemain = inspectorVisible && towerHasApex && correctTower;
    if (!shouldRemain) {
      overlay?.remove();
      ui.towerInspector?.classList.remove("apex-active");
    }
  }

  function addArmorPenetrationToInspector() {
    const tower = state.selectedPlacedTower;
    if (
      !tower
      || ui.towerInspector?.classList.contains("hidden")
      || !["sniper", "cannon"].includes(tower.id)
    ) return;
    const portrait = ui.towerInspector.querySelector(".reference-tower-portrait");
    if (!portrait) return;
    portrait.querySelector(".tower-armor-penetration")?.remove();
    const penetration = Math.round(armorPenetrationForTower(tower) * 100);
    const chip = document.createElement("span");
    chip.className = `tower-armor-penetration penetration-${tower.id}`;
    chip.textContent = `ARMOR PEN ${penetration}%`;
    chip.title = `${towerDefinitions[tower.id]?.name || tower.id} ignores ${penetration}% of enemy armor.`;
    portrait.appendChild(chip);
  }

  const buildTowerInspectorBefore128 = buildTowerInspector;
  buildTowerInspector = function buildTowerInspectorV128() {
    buildTowerInspectorBefore128();
    const overlay = document.getElementById("towerApexProtocolOverlay");
    if (overlay && state.selectedPlacedTower) {
      overlay.dataset.towerId = state.selectedPlacedTower.id;
    }
    removeStaleApexOverlay();
    addArmorPenetrationToInspector();
  };

  const selectBuildOptionBefore128 = selectBuildOption;
  selectBuildOption = function selectBuildOptionV128(id) {
    const result = selectBuildOptionBefore128(id);
    removeStaleApexOverlay();
    return result;
  };

  const setScreenBefore128 = setScreen;
  setScreen = function setScreenV128(screen) {
    const result = setScreenBefore128(screen);
    removeStaleApexOverlay();
    return result;
  };

  let gravityCaptureSerialV135 = 1;
  let gravitySweptCapturesV135 = 0;
  let gravityAffectedEnemiesV135 = 0;

  function gravityEffectIdV135(effect) {
    if (!effect.gravityCaptureIdV135) {
      effect.gravityCaptureIdV135 = `gravity-${gravityCaptureSerialV135++}`;
    }
    return effect.gravityCaptureIdV135;
  }

  function closestPointOnSegmentV135(point, start, end) {
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const lengthSquared = dx * dx + dy * dy;
    if (lengthSquared <= 0.0001) {
      return {
        x: start.x,
        y: start.y,
        distance: Math.hypot(point.x - start.x, point.y - start.y)
      };
    }
    const amount = clampValue(
      ((point.x - start.x) * dx + (point.y - start.y) * dy) / lengthSquared,
      0,
      1
    );
    const x = start.x + dx * amount;
    const y = start.y + dy * amount;
    return {
      x,
      y,
      distance: Math.hypot(point.x - x, point.y - y)
    };
  }

  function gravityResistanceV135(enemy) {
    if (enemy?.boss || enemy?.siegeSizeClass === "boss") return 0.28;
    if (enemy?.large || enemy?.siegeSizeClass === "large") return 0.52;
    if (enemy?.flying) return 0.74;
    return 1;
  }

  function activeGravityEffectsV135() {
    return (state.activeEffects || []).filter(
      effect => effect.type === "gravityWell" && effect.timeLeft > 0
    );
  }

  function applyGravityCaptureV135(enemy, snapshot, effects, dt) {
    if (!enemy?.pos || enemy.hp <= 0 || enemy.underground) return false;
    const previous = snapshot?.pos || enemy.pos;
    const current = { ...enemy.pos };
    let best = null;

    effects.forEach(effect => {
      const range = effect.radius + (enemy.radius || 0);
      const currentDistance = Math.hypot(effect.x - current.x, effect.y - current.y);
      const swept = closestPointOnSegmentV135(effect, previous, current);
      const effectId = gravityEffectIdV135(effect);
      const routeMatches = Number.isFinite(effect.pathProgress)
        && (enemy.routeIndex || 0) === (effect.routeIndex || 0);
      const previousProgress = Number.isFinite(snapshot?.progress)
        ? snapshot.progress
        : enemy.progress;
      const currentProgress = Number.isFinite(enemy.progress)
        ? enemy.progress
        : previousProgress;
      const pathCrossed = routeMatches
        && effect.pathProgress >= Math.min(previousProgress, currentProgress) - 0.001
        && effect.pathProgress <= Math.max(previousProgress, currentProgress) + 0.001;
      const latched = enemy.gravityLatchV135?.effectId === effectId
        && enemy.gravityLatchV135.timeLeft > 0
        && currentDistance <= range * 1.42;
      const intersects = currentDistance <= range
        || swept.distance <= range
        || pathCrossed
        || latched;
      if (!intersects) return;
      const normalizedDistance = Math.min(currentDistance, swept.distance) / Math.max(1, range);
      const score = normalizedDistance - (latched ? 0.12 : 0) - (pathCrossed ? 0.08 : 0);
      if (!best || score < best.score) {
        best = {
          effect,
          effectId,
          range,
          currentDistance,
          swept,
          pathCrossed,
          sweptCapture: currentDistance > range
            && (swept.distance <= range || pathCrossed),
          score
        };
      }
    });

    if (!best) {
      if (enemy.gravityLatchV135) {
        enemy.gravityLatchV135.timeLeft = Math.max(
          0,
          enemy.gravityLatchV135.timeLeft - dt
        );
        if (enemy.gravityLatchV135.timeLeft <= 0) delete enemy.gravityLatchV135;
      }
      return false;
    }

    const { effect, effectId, range, pathCrossed, sweptCapture } = best;
    if (sweptCapture) {
      const capturePoint = pathCrossed && Number.isFinite(effect.pathProgress)
        ? samplePath(effect.pathProgress, enemy.routeIndex || 0)
        : best.swept;
      enemy.pos = { x: capturePoint.x, y: capturePoint.y };
      gravitySweptCapturesV135 += 1;
    }

    const distanceToCenter = Math.hypot(effect.x - enemy.pos.x, effect.y - enemy.pos.y);
    const falloff = clampValue(1 - Math.min(distanceToCenter, range) / Math.max(1, range), 0, 1);
    const resistance = gravityResistanceV135(enemy);
    const normalizedPull = Math.max(0.65, (effect.pullStrength || 0.055) / 0.055);
    const siegeEnemy = Boolean(enemy.__siege112);
    const pullFactor = clampValue(
      (0.16 + falloff * 0.78)
        * normalizedPull
        * resistance
        * dt
        * (siegeEnemy ? 2.8 : 4.2),
      0,
      0.32
    );
    const slowAtEdge = enemy.boss
      ? 0.78
      : enemy.large
        ? 0.64
        : enemy.flying
          ? 0.72
          : 0.5;
    const slowAtCore = enemy.boss
      ? 0.58
      : enemy.large
        ? 0.38
        : enemy.flying
          ? 0.44
          : 0.18;

    enemy.pos = {
      x: lerp(enemy.pos.x, effect.x, pullFactor),
      y: lerp(enemy.pos.y, effect.y, pullFactor)
    };
    enemy.slowMultiplier = Math.min(
      enemy.slowMultiplier || 1,
      lerp(slowAtEdge, slowAtCore, falloff)
    );
    enemy.slowTimer = Math.max(enemy.slowTimer || 0, 0.28);
    enemy.gravityAffectedTimer = Math.max(enemy.gravityAffectedTimer || 0, 0.3);
    enemy.gravityLatchV135 = {
      effectId,
      timeLeft: 0.34
    };
    enemy.biomassPressure = Math.min(enemy.biomassPressure || 0, 0.035);

    if (!siegeEnemy && Number.isFinite(effect.pathProgress)) {
      const routeMatches = (enemy.routeIndex || 0) === (effect.routeIndex || 0);
      if (routeMatches) {
        const progressPull = clampValue(
          (0.24 + falloff * 0.76) * normalizedPull * resistance * dt * 3.8,
          0,
          0.26
        );
        const previousProgress = Number.isFinite(snapshot?.progress)
          ? snapshot.progress
          : enemy.progress;
        if (
          previousProgress <= effect.pathProgress
          && enemy.progress > effect.pathProgress
          && (best.swept.distance <= range || pathCrossed)
        ) {
          enemy.progress = Math.min(enemy.progress, effect.pathProgress + 0.002);
        }
        enemy.progress = clampValue(
          lerp(enemy.progress, effect.pathProgress, progressPull),
          0,
          0.995
        );
        const pathPoint = samplePath(enemy.progress, enemy.routeIndex || 0);
        const visualPull = clampValue(
          (0.12 + falloff * 0.34) * resistance,
          0.06,
          0.5
        );
        enemy.pos = {
          x: lerp(pathPoint.x, effect.x, visualPull),
          y: lerp(pathPoint.y, effect.y, visualPull)
        };
        if (Number.isFinite(enemy.massOffset)) {
          enemy.massOffset *= Math.pow(0.08, dt);
        }
      }
    }

    if (siegeEnemy) {
      enemy.siegeCommittedPos = { ...enemy.pos };
      enemy.siegeNavTimer = 0;
    }
    gravityAffectedEnemiesV135 += 1;
    return true;
  }

  const updateEnemiesBefore135 = updateEnemies;
  updateEnemies = function updateEnemiesV135(dt) {
    const effects = activeGravityEffectsV135();
    if (!effects.length) {
      updateEnemiesBefore135(dt);
      state.enemies.forEach(enemy => {
        if (!enemy.gravityLatchV135) return;
        enemy.gravityLatchV135.timeLeft = Math.max(
          0,
          enemy.gravityLatchV135.timeLeft - dt
        );
        if (enemy.gravityLatchV135.timeLeft <= 0) delete enemy.gravityLatchV135;
      });
      return;
    }
    state.enemies.forEach(enemy => {
      enemy.gravityPreviousXV135 = enemy.pos?.x;
      enemy.gravityPreviousYV135 = enemy.pos?.y;
      enemy.gravityPreviousProgressV135 = enemy.progress;
    });
    updateEnemiesBefore135(dt);
    state.enemies.forEach(enemy => {
      applyGravityCaptureV135(enemy, {
        pos: Number.isFinite(enemy.gravityPreviousXV135)
          ? { x: enemy.gravityPreviousXV135, y: enemy.gravityPreviousYV135 }
          : null,
        progress: enemy.gravityPreviousProgressV135
      }, effects, dt);
    });
  };

  const updateBefore128 = update;
  let siegeBalanceAuditFrameV144 = 0;
  update = function updateV128(delta) {
    const scoreBefore = state.score;
    updateBefore128(delta);
    if (state.runningWave && state.spawnQueue.length) {
      const currentWaveKey = `${state.runMode}:${state.selectedMapId}:${state.selectedDifficultyId}:${Math.max(0, state.wave)}`;
      if (state.balanceWaveKeyV128 !== currentWaveKey) {
        scaleCurrentWaveQueue();
      }
    }
    if (globalThis.__bioCoreSiege124?.enabled?.()) {
      siegeBalanceAuditFrameV144 += 1;
      if (siegeBalanceAuditFrameV144 % 60 === 0) state.enemies.forEach(applyEnemyBalance);
    } else {
      state.enemies.forEach(applyEnemyBalance);
    }
    if (state.runMode === "endless" && state.score > scoreBefore) {
      const waveScoreMultiplier = 1 + Math.max(0, state.wave) * 0.08;
      state.score = Math.round(
        scoreBefore + (state.score - scoreBefore) * waveScoreMultiplier
      );
    }
    removeStaleApexOverlay();
  };

  const resetRunBefore128 = resetRun;
  resetRun = function resetRunV128() {
    resetRunBefore128();
    state.balanceWaveKeyV128 = null;
    state.endlessCountScaleV128 = 1;
    state.endlessOverflowScaleV128 = 1;
    state.endlessDesiredCountV128 = 0;
    state.endlessActualCountV128 = 0;
    state.campaignCountScaleV128 = 1;
    removeStaleApexOverlay();
  };

  const difficultyRewards = {
    survivor: "Baseline campaign. Complete it to add Frost Tower to Endless drafts.",
    veteran: `${difficultyProfiles.veteran.summary} Complete it to add Sniper Rail to Endless drafts.`,
    apocalypse: `${difficultyProfiles.apocalypse.summary} Complete it to add Tesla Relay to Endless drafts.`
  };

  difficultyDefinitions.forEach(definition => {
    const profile = difficultyProfiles[definition.id];
    if (!profile) return;
    definition.multiplier = profile.hp;
    definition.balanceProfileV128 = profile;
    definition.reward = difficultyRewards[definition.id];
  });

  const rankedEndless = endlessVariantDefinitions.find(item => item.id === "ranked");
  if (rankedEndless) {
    rankedEndless.text = "Pure skill trial with draft-only progression. The opening waves are gentle, then enemy count, HP and uncapped armor grow exponentially. Research bonuses are disabled and every evolution is available.";
  }
  const casualEndless = endlessVariantDefinitions.find(item => item.id === "casual");
  if (casualEndless) {
    casualEndless.text = "Research-enabled survival sandbox. The opening waves are gentle, then enemy count, HP and uncapped armor grow exponentially while permanent laboratory upgrades remain active.";
  }
  const endlessMode = modeDefinitions.find(item => item.id === "endless");
  if (endlessMode) {
    endlessMode.text = "Score survival challenge. Build freely, withstand exponentially growing hordes and push your best skull score.";
  }

  const buildDifficultyListBefore128 = buildDifficultyList;
  buildDifficultyList = function buildDifficultyListV128() {
    buildDifficultyListBefore128();
    if (state.runMode === "endless") return;
    const cards = [...ui.difficultyList.querySelectorAll(".difficulty-card")];
    cards.forEach((card, index) => {
      const definition = difficultyDefinitions[index];
      const profile = definition && difficultyProfiles[definition.id];
      const text = card.querySelector("span");
      if (!definition || !profile || !text) return;
      card.title = profile.summary;
      if (card.disabled) {
        text.innerHTML = `${profile.summary}<br>Complete the previous difficulty to unlock.`;
      }
    });
  };

  towerDefinitions.sniper.armorPenetration = 0.68;
  towerDefinitions.sniper.description = "Boss-priority rail tower. Every shot ignores 68% of armor, and Penetrator Rail raises this to 84%. Hyper Velocity ignores armor completely.";
  towerDefinitions.cannon.armorPenetration = 0.44;
  towerDefinitions.cannon.description = "Heavy ground artillery. Cannot attack flying monsters. Shells ignore 44% of armor, damage an area and push small enemies backward.";

  if (typeof buildDifficultyList === "function") buildDifficultyList();
  if (typeof buildMapList === "function" && state.screen === "menu") buildMapList();

  globalThis.__bioCoreBalance129 = {
    version: VERSION,
    difficultyProfiles,
    baseArmorByType,
    maxArmor: CAMPAIGN_MAX_ARMOR,
    campaignMaxArmor: CAMPAIGN_MAX_ARMOR,
    endlessArmorCapped: false,
    maxEndlessQueue: MAX_ENDLESS_QUEUE,
    applyEnemyBalance,
    armorPenetrationForTower,
    effectiveArmorReduction,
    armorDamageFactor,
    endlessCountMultiplier,
    endlessExtraHealthMultiplier,
    endlessArmorBonus,
    endlessMapDifficulty,
    metroGroundType,
    normalizeMetroQueue,
    scaleCurrentWaveQueue,
    removeStaleApexOverlay,
    snapshot() {
      return {
        mode: state.runMode,
        difficulty: state.selectedDifficultyId,
        wave: state.wave,
        queue: state.spawnQueue.length,
        countScale: state.runMode === "endless"
          ? state.endlessCountScaleV128
          : state.campaignCountScaleV128,
        overflowScale: state.endlessOverflowScaleV128 || 1,
        enemies: state.enemies.map(enemy => ({
          type: enemy.type,
          hp: enemy.hp,
          maxHp: enemy.maxHp,
          armor: enemy.armor,
          armorTier: enemy.armorTierV128
        }))
      };
    }
  };
  globalThis.__bioCoreBalance135 = globalThis.__bioCoreBalance129;
  globalThis.__bioCoreBalance128 = globalThis.__bioCoreBalance129;
  globalThis.__bioCoreGravity135 = {
    version: 135,
    activeEffects: activeGravityEffectsV135,
    snapshot() {
      return {
        activeWells: activeGravityEffectsV135().length,
        sweptCaptures: gravitySweptCapturesV135,
        affectedApplications: gravityAffectedEnemiesV135,
        affectedEnemies: state.enemies.filter(
          enemy => (enemy.gravityAffectedTimer || 0) > 0
        ).length
      };
    }
  };
})();
