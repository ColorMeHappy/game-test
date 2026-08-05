"use strict";

/*
 * BioCore Defense v146
 *
 * Four-slot active ability controller:
 * Q Orbital Laser, W Gravity Well, E Plasma Wall, R Bombardment.
 * The two former laser modes are passive upgrades of the original laser.
 * Plasma Wall and Bombardment use two battlefield clicks.
 */
(() => {
  const VERSION = 146;
  const WALL_ID = "plasmaWall";
  const BOMBARDMENT_ID = "bombardment";
  const WALL_SEGMENT_SPACING = 14;
  const WALL_BASE = {
    name: "Plasma Wall",
    key: "E",
    cooldown: 24,
    duration: 12,
    length: 168,
    metroLength: 82,
    minimumLength: 58,
    thickness: 18,
    pulseDamage: 7,
    pulseRadius: 38,
    pulseInterval: 0.28
  };
  const BOMBARDMENT_BASE = {
    name: "Bombardment",
    key: "R",
    cooldown: 34,
    warning: 0.9,
    length: 390,
    minimumLength: 170,
    width: 92,
    shells: 6,
    interval: 0.2,
    blastRadius: 52,
    damage: 138
  };
  const tacticalUi = {};
  let wallSerial = 1;
  let bombardmentSerial = 1;
  let obstacleSignature = "";

  function activeGameplay() {
    return state.screen === "game"
      && !state.paused
      && !state.runEnded
      && !state.baseOverlayOpen
      && !isDraftOpen();
  }

  function permanentTacticalAccess(id) {
    const researchId = id === WALL_ID ? "plasmaWallCore" : "bombardmentCore";
    return Boolean(profile.unlockedAbilities?.[id]) || hasUpgrade(researchId);
  }

  function tacticalAbilityAccess(id, current) {
    if (current?.unlocked) return true;
    if (state.runMode === "endless" && isRankedEndless()) return false;
    return permanentTacticalAccess(id);
  }

  function ensureTacticalState() {
    state.runAbilities = state.runAbilities || {};
    state.activeEffects = state.activeEffects || [];
    state.tacticalBlasts146 = state.tacticalBlasts146 || [];
    state.tacticalTargeting146 = state.tacticalTargeting146 || null;
    state.tacticalPlacementStage146 = Number.isFinite(state.tacticalPlacementStage146)
      ? state.tacticalPlacementStage146
      : 0;
    state.tacticalAnchor146 = state.tacticalAnchor146 || null;

    const wall = state.runAbilities[WALL_ID] || {};
    state.runAbilities[WALL_ID] = {
      unlocked: tacticalAbilityAccess(WALL_ID, wall),
      cooldownRemaining: Math.max(0, Number(wall.cooldownRemaining) || 0),
      cooldownMultiplier: Number(wall.cooldownMultiplier) || 1,
      durationBonus: Number(wall.durationBonus) || 0,
      lengthMultiplier: Number(wall.lengthMultiplier) || 1,
      repulsionPower: Number(wall.repulsionPower) || 1
    };

    const bombardment = state.runAbilities[BOMBARDMENT_ID] || {};
    state.runAbilities[BOMBARDMENT_ID] = {
      unlocked: tacticalAbilityAccess(BOMBARDMENT_ID, bombardment),
      cooldownRemaining: Math.max(0, Number(bombardment.cooldownRemaining) || 0),
      cooldownMultiplier: Number(bombardment.cooldownMultiplier) || 1,
      damageMultiplier: Number(bombardment.damageMultiplier) || 1,
      radiusMultiplier: Number(bombardment.radiusMultiplier) || 1,
      shellBonus: Number(bombardment.shellBonus) || 0,
      lengthMultiplier: Number(bombardment.lengthMultiplier) || 1,
      intervalMultiplier: Number(bombardment.intervalMultiplier) || 1
    };
  }

  function wallRuntime() {
    ensureTacticalState();
    const run = state.runAbilities[WALL_ID];
    const sustained = hasUpgrade("plasmaWallDuration");
    const repulsion = hasUpgrade("plasmaWallRepulsion");
    const mastery = hasUpgrade("abilityMastery");
    return {
      ...WALL_BASE,
      unlocked: run.unlocked,
      cooldownRemaining: run.cooldownRemaining,
      cooldown: WALL_BASE.cooldown
        * run.cooldownMultiplier
        * (repulsion ? 0.88 : 1)
        * (mastery ? 0.9 : 1),
      duration: WALL_BASE.duration + run.durationBonus + (sustained ? 5 : 0),
      length: WALL_BASE.length * run.lengthMultiplier * (sustained ? 1.25 : 1),
      repulsion: repulsion || run.repulsionPower > 1,
      repulsionPower: run.repulsionPower * (repulsion ? 1.25 : 1)
    };
  }

  function bombardmentRuntime() {
    ensureTacticalState();
    const run = state.runAbilities[BOMBARDMENT_ID];
    const payload = hasUpgrade("bombardmentPayload");
    const salvo = hasUpgrade("bombardmentSalvo");
    const mastery = hasUpgrade("abilityMastery");
    return {
      ...BOMBARDMENT_BASE,
      unlocked: run.unlocked,
      cooldownRemaining: run.cooldownRemaining,
      cooldown: BOMBARDMENT_BASE.cooldown * run.cooldownMultiplier * (mastery ? 0.9 : 1),
      length: BOMBARDMENT_BASE.length * run.lengthMultiplier * (salvo ? 1.18 : 1),
      shells: BOMBARDMENT_BASE.shells + Math.round(run.shellBonus) + (salvo ? 3 : 0),
      interval: BOMBARDMENT_BASE.interval * run.intervalMultiplier * (salvo ? 0.78 : 1),
      blastRadius: BOMBARDMENT_BASE.blastRadius * run.radiusMultiplier * (payload ? 1.15 : 1),
      damage: BOMBARDMENT_BASE.damage * run.damageMultiplier * (payload ? 1.3 : 1)
    };
  }

  function existingAbilityRuntime(id) {
    const api = globalThis.__bioCoreAbilities136;
    if (!api?.runtime) return null;
    return api.runtime(id);
  }

  function laserBlocked() {
    return currentMap()?.id === "brokenMetro";
  }

  function clearTacticalTargeting() {
    state.tacticalTargeting146 = null;
    state.tacticalPlacementStage146 = 0;
    state.tacticalAnchor146 = null;
  }

  function clearExistingTargeting() {
    state.abilityTargetingId = null;
  }

  function clearBuildSelection146() {
    state.selectedPlacedTower = null;
    ui.towerInspector?.classList.add("hidden");
    state.deleteMode = false;
    state.deleteHoverTower = null;
    state.selectedTowerId = null;
    if (state.placementGhost) state.placementGhost.visible = false;
    buildTowerBar();
    syncBuildControls();
  }

  function armExistingAbility(id) {
    if (id === "orbitalLaser" && laserBlocked()) {
      pushBattleLog("Orbital Laser unavailable", "UNDERGROUND", "damage");
      syncTacticalUi();
      return false;
    }
    clearTacticalTargeting();
    globalThis.__bioCoreAbilities136?.arm?.(id);
    syncTacticalUi();
    return true;
  }

  function armTacticalAbility(id) {
    ensureTacticalState();
    const runtime = id === WALL_ID ? wallRuntime() : bombardmentRuntime();
    if (
      !runtime.unlocked
      || runtime.cooldownRemaining > 0
      || state.screen !== "game"
      || state.runEnded
      || state.baseOverlayOpen
      || isDraftOpen()
    ) return false;
    clearExistingTargeting();
    clearBuildSelection146();
    if (state.tacticalTargeting146 === id) {
      clearTacticalTargeting();
    } else {
      state.tacticalTargeting146 = id;
      state.tacticalPlacementStage146 = 0;
      state.tacticalAnchor146 = null;
    }
    syncTacticalUi();
    return true;
  }

  function ensureTacticalUi() {
    ensureTacticalState();
    ensureHudRefs();
    const panel = document.getElementById("abilityPanel");
    if (!panel) return;
    if (panel.dataset.tacticalV146 !== "1") {
      panel.dataset.tacticalV146 = "1";
      panel.className = "hud-panel ability-card ability-card-expanded tactical-ability-panel-v146";
      panel.innerHTML = [
        "<span class=\"ability-panel-title\">Core Abilities</span>",
        "<div class=\"ability-button-grid tactical-ability-grid-v146\">",
        "<button id=\"abilityLaser146\" class=\"ability-hud-button laser-standard\" type=\"button\">",
        "<i class=\"ability-orb ability-orb-blue\">✦</i><span>Orbital Laser</span><b>Q</b><em>Ready</em></button>",
        "<button id=\"abilityGravity146\" class=\"ability-hud-button gravity\" type=\"button\">",
        "<i class=\"ability-orb ability-orb-purple\">◉</i><span>Gravity Well</span><b>W</b><em>Ready</em></button>",
        "<button id=\"abilityWall146\" class=\"ability-hud-button plasma-wall-ability\" type=\"button\">",
        "<i class=\"ability-orb ability-orb-cyan\">▰</i><span>Plasma Wall</span><b>E</b><em>Ready</em></button>",
        "<button id=\"abilityBombardment146\" class=\"ability-hud-button bombardment-ability\" type=\"button\">",
        "<i class=\"ability-orb ability-orb-orange\">⌖</i><span>Bombardment</span><b>R</b><em>Ready</em></button>",
        "</div>",
        "<small id=\"abilityStatus\" class=\"ability-status-line\">Four battlefield protocols online</small>"
      ].join("");
      const bind = (id, handler) => {
        const button = document.getElementById(id);
        if (button) button.addEventListener("click", handler);
      };
      bind("abilityLaser146", () => armExistingAbility("orbitalLaser"));
      bind("abilityGravity146", () => armExistingAbility("gravityWell"));
      bind("abilityWall146", () => armTacticalAbility(WALL_ID));
      bind("abilityBombardment146", () => armTacticalAbility(BOMBARDMENT_ID));
    }
    tacticalUi.panel = panel;
    tacticalUi.laser = document.getElementById("abilityLaser146");
    tacticalUi.gravity = document.getElementById("abilityGravity146");
    tacticalUi.wall = document.getElementById("abilityWall146");
    tacticalUi.bombardment = document.getElementById("abilityBombardment146");
    tacticalUi.status = document.getElementById("abilityStatus");
  }

  function buttonStatus(button, runtime, targeting, options = {}) {
    if (!button || !runtime) return;
    const statusNode = button.querySelector("em");
    const blocked = Boolean(options.blocked);
    const unavailable = !runtime.unlocked
      || runtime.cooldownRemaining > 0
      || blocked
      || state.runEnded
      || state.baseOverlayOpen
      || isDraftOpen();
    let status = "READY";
    if (blocked) status = "OFFLINE";
    else if (!runtime.unlocked) status = "LOCKED";
    else if (targeting) status = options.stage > 0 ? "AIM" : "PLACE";
    else if (runtime.cooldownRemaining > 0) status = Math.ceil(runtime.cooldownRemaining) + "s";
    if (statusNode) statusNode.textContent = status;
    button.disabled = unavailable && !targeting;
    button.classList.toggle("active", targeting);
    button.classList.toggle("ready", !unavailable && !targeting);
    if (options.title) button.title = options.title;
  }

  function syncTacticalUi() {
    ensureTacticalUi();
    if (!tacticalUi.panel) return;
    const laser = existingAbilityRuntime("orbitalLaser");
    const gravity = existingAbilityRuntime("gravityWell");
    const wall = wallRuntime();
    const bombardment = bombardmentRuntime();
    const tacticalId = state.tacticalTargeting146;
    const laserTargeting = state.abilityTargetingId === "orbitalLaser";
    const gravityTargeting = state.abilityTargetingId === "gravityWell";
    const laserUpgradeText = laser?.passiveUpgrades?.overchargeMatrix || laser?.passiveUpgrades?.guidanceExtension
      ? "Passive upgrades: "
        + (laser.passiveUpgrades.overchargeMatrix ? "Overcharge Matrix" : "")
        + (laser.passiveUpgrades.overchargeMatrix && laser.passiveUpgrades.guidanceExtension ? " + " : "")
        + (laser.passiveUpgrades.guidanceExtension ? "Guidance Extension" : "")
      : "Original mobile Orbital Laser";

    tacticalUi.panel.classList.toggle("hidden", state.screen !== "game");
    buttonStatus(tacticalUi.laser, laser, laserTargeting, {
      blocked: laserBlocked(),
      title: laserBlocked() ? "Orbital access is unavailable underground." : laserUpgradeText
    });
    buttonStatus(tacticalUi.gravity, gravity, gravityTargeting, {
      title: "Place a gravity field with one battlefield click."
    });
    buttonStatus(tacticalUi.wall, wall, tacticalId === WALL_ID, {
      stage: state.tacticalPlacementStage146,
      title: "Two clicks: choose the first wall point, then its direction and length."
    });
    buttonStatus(tacticalUi.bombardment, bombardment, tacticalId === BOMBARDMENT_ID, {
      stage: state.tacticalPlacementStage146,
      title: "Two clicks: choose the first impact point, then the bombardment direction."
    });

    tacticalUi.wall?.classList.toggle("hidden", !wall.unlocked);
    tacticalUi.bombardment?.classList.toggle("hidden", !bombardment.unlocked);
    const visibleAbilityCount = 2 + Number(wall.unlocked) + Number(bombardment.unlocked);
    const abilityGrid = tacticalUi.panel.querySelector(".tactical-ability-grid-v146");
    if (abilityGrid) abilityGrid.dataset.visibleAbilities = String(visibleAbilityCount);

    if (!tacticalUi.status) return;
    if (laserBlocked() && !tacticalId && !gravityTargeting) {
      tacticalUi.status.textContent = "Broken Metro: Orbital Laser offline. Underground protocols remain available.";
    }
    if (laserTargeting) {
      tacticalUi.status.textContent = "Orbital Laser: click the battlefield, then guide the beam with the cursor.";
    } else if (gravityTargeting) {
      tacticalUi.status.textContent = "Gravity Well: click the battlefield to deploy the singularity.";
    } else if (tacticalId === WALL_ID) {
      tacticalUi.status.textContent = state.tacticalPlacementStage146 === 0
        ? "Plasma Wall 1/2: click the first wall point."
        : "Plasma Wall 2/2: move the cursor to set direction and length, then click.";
    } else if (tacticalId === BOMBARDMENT_ID) {
      tacticalUi.status.textContent = state.tacticalPlacementStage146 === 0
        ? "Bombardment 1/2: click the first impact point."
        : "Bombardment 2/2: point along the strike corridor, then click.";
    } else if (!laserBlocked()) {
      const tacticalAccessText = !wall.unlocked && !bombardment.unlocked
        ? "Research Plasma Wall and Bombardment protocols in the Research Lab"
        : !wall.unlocked
          ? "Research Plasma Wall in the Research Lab"
          : !bombardment.unlocked
            ? "Research Bombardment in the Research Lab"
            : "Plasma Wall and Bombardment use two battlefield clicks";
      tacticalUi.status.textContent = laserUpgradeText + ". " + tacticalAccessText + ".";
    }
  }

  function battlePoint(point, margin = 42) {
    const bounds = currentBattleSceneBounds(margin);
    return {
      x: clamp(point.x, bounds.left, bounds.right),
      y: clamp(point.y, bounds.top, bounds.bottom)
    };
  }

  function directedSegment(anchor, cursor, minimumLength, maximumLength) {
    let dx = cursor.x - anchor.x;
    let dy = cursor.y - anchor.y;
    let d = Math.hypot(dx, dy);
    if (d < 0.001) {
      const base = activeBasePoint();
      dx = base.x - anchor.x;
      dy = base.y - anchor.y;
      d = Math.hypot(dx, dy) || 1;
    }
    const length = clamp(d, minimumLength, maximumLength);
    const end = battlePoint({
      x: anchor.x + dx / d * length,
      y: anchor.y + dy / d * length
    });
    const finalLength = Math.hypot(end.x - anchor.x, end.y - anchor.y);
    return { start: { ...anchor }, end, length: finalLength };
  }

  function reduceOtherCooldowns146(activatedId) {
    if (!hasUpgrade("abilityMastery")) return;
    Object.entries(state.runAbilities || {}).forEach(([id, runtime]) => {
      if (id === activatedId || !runtime || (runtime.cooldownRemaining || 0) <= 0) return;
      runtime.cooldownRemaining = Math.max(0, runtime.cooldownRemaining * 0.82);
    });
  }

  function deployPlasmaWall(anchor, cursor) {
    const runtime = wallRuntime();
    const maximum = currentMap()?.id === "brokenMetro"
      ? Math.min(runtime.length, runtime.metroLength)
      : runtime.length;
    const segment = directedSegment(anchor, cursor, Math.min(runtime.minimumLength, maximum), maximum);
    const effect = {
      type: "plasmaWall",
      id: "plasma-wall-" + wallSerial++,
      start: segment.start,
      end: segment.end,
      length: segment.length,
      thickness: runtime.thickness,
      duration: runtime.duration,
      timeLeft: runtime.duration,
      pulseAccumulator146: 0,
      pulseDamage: runtime.pulseDamage * runtime.repulsionPower,
      pulseRadius: runtime.pulseRadius,
      pulseInterval: runtime.pulseInterval,
      repulsion: runtime.repulsion,
      seed: Math.random() * 1000
    };
    state.activeEffects.push(effect);
    state.runAbilities[WALL_ID].cooldownRemaining = runtime.cooldown;
    reduceOtherCooldowns146(WALL_ID);
    syncWallObstacles146(true);
    pushBattleLog("Plasma Wall deployed", Math.round(runtime.duration) + "s", "core");
  }

  function deployBombardment(anchor, cursor) {
    const runtime = bombardmentRuntime();
    const segment = directedSegment(anchor, cursor, runtime.minimumLength, runtime.length);
    const effect = {
      type: "bombardment",
      id: "bombardment-" + bombardmentSerial++,
      start: segment.start,
      end: segment.end,
      length: segment.length,
      width: runtime.width,
      warning: runtime.warning,
      shellCount: runtime.shells,
      shellInterval: runtime.interval,
      blastRadius: runtime.blastRadius,
      damage: runtime.damage,
      nextShell146: 0,
      elapsed146: 0,
      duration: runtime.warning + Math.max(0, runtime.shells - 1) * runtime.interval + 1.1,
      timeLeft: runtime.warning + Math.max(0, runtime.shells - 1) * runtime.interval + 1.1,
      seed: Math.random() * 1000
    };
    state.activeEffects.push(effect);
    state.runAbilities[BOMBARDMENT_ID].cooldownRemaining = runtime.cooldown;
    reduceOtherCooldowns146(BOMBARDMENT_ID);
    pushBattleLog("Bombardment vector confirmed", runtime.shells + " SHELLS", "core");
  }

  function handleTacticalClick(point) {
    ensureTacticalState();
    const id = state.tacticalTargeting146;
    if (!id || !activeGameplay()) return false;
    const target = battlePoint(point);
    if (state.tacticalPlacementStage146 === 0 || !state.tacticalAnchor146) {
      state.tacticalAnchor146 = target;
      state.tacticalPlacementStage146 = 1;
      syncTacticalUi();
      return true;
    }
    if (id === WALL_ID) deployPlasmaWall(state.tacticalAnchor146, target);
    if (id === BOMBARDMENT_ID) deployBombardment(state.tacticalAnchor146, target);
    clearTacticalTargeting();
    syncTacticalUi();
    return true;
  }

  function closestPointOnSegment146(point, start, end) {
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const lengthSquared = dx * dx + dy * dy;
    if (lengthSquared <= 0.0001) return { x: start.x, y: start.y, t: 0 };
    const t = clamp(((point.x - start.x) * dx + (point.y - start.y) * dy) / lengthSquared, 0, 1);
    return { x: start.x + dx * t, y: start.y + dy * t, t };
  }

  function wallObstacleSegments146(effect) {
    const dx = effect.end.x - effect.start.x;
    const dy = effect.end.y - effect.start.y;
    const length = Math.hypot(dx, dy) || 1;
    const count = Math.max(2, Math.ceil(length / WALL_SEGMENT_SPACING));
    const size = Math.max(12, effect.thickness + 4);
    const obstacles = [];
    for (let index = 0; index <= count; index += 1) {
      const t = index / count;
      obstacles.push({
        id: effect.id + "-segment-" + index,
        x: effect.start.x + dx * t,
        y: effect.start.y + dy * t,
        width: size,
        height: size,
        hullWidth: size,
        hullHeight: size,
        plasmaWall: true
      });
    }
    return obstacles;
  }

  function syncWallObstacles146(force = false) {
    const walls = (state.activeEffects || []).filter(effect => effect.type === "plasmaWall" && effect.timeLeft > 0);
    const signature = walls.map(effect => effect.id).join("|");
    if (!force && signature === obstacleSignature) return;
    obstacleSignature = signature;
    const obstacles = walls.flatMap(wallObstacleSegments146);
    globalThis.__bioCoreSiege124?.setExternalObstacles?.(obstacles);
  }

  function enemiesNear146(point, radius) {
    const api = globalThis.__bioCoreSiegeScale144;
    if (api?.enemiesNear) return api.enemiesNear(point, radius);
    const radiusSquared = radius * radius;
    return state.enemies.filter(enemy => {
      if (!enemy?.pos || enemy.hp <= 0) return false;
      const dx = enemy.pos.x - point.x;
      const dy = enemy.pos.y - point.y;
      return dx * dx + dy * dy <= radiusSquared;
    });
  }

  function tacticalDamageMultiplier146(enemy, ignoreArmor = false) {
    let multiplier = 1;
    if (!ignoreArmor && enemy.armor) {
      const reduction = typeof globalThis.__bioCoreEffectiveArmorReduction === "function"
        ? globalThis.__bioCoreEffectiveArmorReduction(enemy.armor)
        : clamp(enemy.armor, 0, 0.92);
      multiplier *= Math.max(0.08, 1 - reduction);
    }
    if (enemy.shieldedByAura) multiplier *= 0.72;
    if ((enemy.breachTimer || 0) > 0) multiplier *= enemy.breachFactor || 1.18;
    if ((enemy.gravityAffectedTimer || 0) > 0) multiplier *= 1.12;
    return multiplier;
  }

  function damageBlast146(point, radius, damage) {
    const candidates = enemiesNear146(point, radius + 24);
    const radiusSquared = radius * radius;
    for (const enemy of candidates) {
      if (!enemy?.pos || enemy.hp <= 0) continue;
      const dx = enemy.pos.x - point.x;
      const dy = enemy.pos.y - point.y;
      const distanceSquared = dx * dx + dy * dy;
      if (distanceSquared > radiusSquared) continue;
      const falloff = 0.62 + 0.38 * (1 - Math.sqrt(distanceSquared) / Math.max(1, radius));
      enemy.lastHitTower = null;
      enemy.hp -= damage * falloff * tacticalDamageMultiplier146(enemy, false);
    }
  }

  function updatePlasmaWall146(effect, gameDt) {
    if (!effect.repulsion) return;
    effect.pulseAccumulator146 = (effect.pulseAccumulator146 || 0) + gameDt;
    if (effect.pulseAccumulator146 < effect.pulseInterval) return;
    effect.pulseAccumulator146 %= effect.pulseInterval;
    const center = {
      x: (effect.start.x + effect.end.x) * 0.5,
      y: (effect.start.y + effect.end.y) * 0.5
    };
    const queryRadius = effect.length * 0.5 + effect.pulseRadius + 24;
    const candidates = enemiesNear146(center, queryRadius);
    for (const enemy of candidates) {
      if (!enemy?.pos || enemy.hp <= 0 || enemy.flying) continue;
      const closest = closestPointOnSegment146(enemy.pos, effect.start, effect.end);
      const dx = enemy.pos.x - closest.x;
      const dy = enemy.pos.y - closest.y;
      if (dx * dx + dy * dy > effect.pulseRadius * effect.pulseRadius) continue;
      enemy.lastHitTower = null;
      enemy.hp -= effect.pulseDamage * tacticalDamageMultiplier146(enemy, true);
      enemy.slowMultiplier = Math.min(enemy.slowMultiplier || 1, 0.8);
      enemy.slowTimer = Math.max(enemy.slowTimer || 0, 0.3);
      enemy.plasmaWallFlash146 = 0.24;
    }
  }

  function shellPoint146(effect, index) {
    const count = Math.max(1, effect.shellCount);
    const t = count === 1 ? 0.5 : index / (count - 1);
    const dx = effect.end.x - effect.start.x;
    const dy = effect.end.y - effect.start.y;
    const length = Math.hypot(dx, dy) || 1;
    const normalX = -dy / length;
    const normalY = dx / length;
    const jitter = Math.sin(effect.seed + index * 2.73) * effect.width * 0.24;
    return {
      x: effect.start.x + dx * t + normalX * jitter,
      y: effect.start.y + dy * t + normalY * jitter
    };
  }

  function updateBombardment146(effect, gameDt) {
    effect.elapsed146 = (effect.elapsed146 || 0) + gameDt;
    while (
      effect.nextShell146 < effect.shellCount
      && effect.elapsed146 >= effect.warning + effect.nextShell146 * effect.shellInterval
    ) {
      const shellIndex = effect.nextShell146;
      const point = shellPoint146(effect, shellIndex);
      damageBlast146(point, effect.blastRadius, effect.damage);
      state.tacticalBlasts146.push({
        x: point.x,
        y: point.y,
        radius: effect.blastRadius,
        timeLeft: 0.62,
        maxTime: 0.62,
        seed: effect.seed + shellIndex * 17
      });
      effect.nextShell146 += 1;
    }
  }

  function updateTacticalEffects146(delta) {
    ensureTacticalState();
    if (!activeGameplay()) {
      syncWallObstacles146();
      return;
    }
    const gameDt = delta * Math.max(1, state.speed || 1);
    for (const effect of state.activeEffects) {
      if (effect.type === "plasmaWall" && effect.timeLeft > 0) updatePlasmaWall146(effect, gameDt);
      if (effect.type === "bombardment" && effect.timeLeft > 0) updateBombardment146(effect, gameDt);
    }
    for (const enemy of state.enemies) {
      enemy.plasmaWallFlash146 = Math.max(0, (enemy.plasmaWallFlash146 || 0) - gameDt);
    }
    for (const blast of state.tacticalBlasts146) blast.timeLeft -= gameDt;
    state.tacticalBlasts146 = state.tacticalBlasts146.filter(blast => blast.timeLeft > 0);
    syncWallObstacles146();
  }

  function drawPlasmaWall146(effect) {
    const life = clamp(effect.timeLeft / effect.duration, 0, 1);
    const pulse = 0.5 + Math.sin(performance.now() * 0.012 + effect.seed) * 0.5;
    context.save();
    context.globalCompositeOperation = "screen";
    context.lineCap = "round";
    context.globalAlpha = 0.2 + life * 0.18;
    context.strokeStyle = "rgba(64,240,255,0.72)";
    context.lineWidth = effect.thickness * 1.9 + pulse * 4;
    context.beginPath();
    context.moveTo(effect.start.x, effect.start.y);
    context.lineTo(effect.end.x, effect.end.y);
    context.stroke();
    context.globalAlpha = 0.86 * life;
    context.strokeStyle = "rgba(218,255,255,0.98)";
    context.lineWidth = Math.max(3, effect.thickness * 0.34);
    context.beginPath();
    context.moveTo(effect.start.x, effect.start.y);
    context.lineTo(effect.end.x, effect.end.y);
    context.stroke();
    const dx = effect.end.x - effect.start.x;
    const dy = effect.end.y - effect.start.y;
    const length = Math.hypot(dx, dy) || 1;
    const nodes = Math.max(2, Math.ceil(length / 36));
    for (let index = 0; index <= nodes; index += 1) {
      const t = index / nodes;
      const x = effect.start.x + dx * t;
      const y = effect.start.y + dy * t;
      context.globalAlpha = (0.52 + pulse * 0.26) * life;
      context.fillStyle = "rgba(91,241,255,0.95)";
      context.beginPath();
      context.arc(x, y, 3.5 + pulse * 1.5, 0, Math.PI * 2);
      context.fill();
    }
    context.restore();
  }

  function traceBombardmentCorridor146(effect, alpha) {
    context.save();
    context.globalAlpha = alpha;
    context.strokeStyle = "rgba(255,159,80,0.9)";
    context.lineWidth = effect.width;
    context.setLineDash([18, 12]);
    context.beginPath();
    context.moveTo(effect.start.x, effect.start.y);
    context.lineTo(effect.end.x, effect.end.y);
    context.stroke();
    context.setLineDash([]);
    context.strokeStyle = "rgba(255,224,174,0.96)";
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(effect.start.x, effect.start.y);
    context.lineTo(effect.end.x, effect.end.y);
    context.stroke();
    context.restore();
  }

  function drawBombardment146(effect) {
    const warningLife = clamp(1 - effect.elapsed146 / Math.max(0.01, effect.warning), 0, 1);
    if (warningLife > 0) traceBombardmentCorridor146(effect, 0.08 + warningLife * 0.14);
    for (let index = effect.nextShell146; index < effect.shellCount; index += 1) {
      const point = shellPoint146(effect, index);
      const timeUntil = effect.warning + index * effect.shellInterval - effect.elapsed146;
      if (timeUntil > 1.1) continue;
      const pulse = 0.5 + Math.sin(performance.now() * 0.02 + index) * 0.5;
      context.save();
      context.globalCompositeOperation = "screen";
      context.strokeStyle = "rgba(255,177,94,0.88)";
      context.lineWidth = 2;
      context.setLineDash([6, 5]);
      context.beginPath();
      context.arc(point.x, point.y, effect.blastRadius * (0.78 + pulse * 0.06), 0, Math.PI * 2);
      context.stroke();
      context.setLineDash([]);
      context.restore();
    }
  }

  function drawBombardmentBlasts146() {
    for (const blast of state.tacticalBlasts146 || []) {
      const life = clamp(blast.timeLeft / blast.maxTime, 0, 1);
      const growth = 1 - life;
      context.save();
      context.globalCompositeOperation = "screen";
      const gradient = context.createRadialGradient(
        blast.x,
        blast.y,
        2,
        blast.x,
        blast.y,
        blast.radius * (0.55 + growth * 0.55)
      );
      gradient.addColorStop(0, "rgba(255,255,238,0.98)");
      gradient.addColorStop(0.22, "rgba(255,193,92,0.88)");
      gradient.addColorStop(0.62, "rgba(255,90,52,0.42)");
      gradient.addColorStop(1, "rgba(255,66,38,0)");
      context.globalAlpha = life;
      context.fillStyle = gradient;
      context.beginPath();
      context.arc(blast.x, blast.y, blast.radius * (0.55 + growth * 0.55), 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = "rgba(255,224,164,0.86)";
      context.lineWidth = 3;
      context.beginPath();
      context.arc(blast.x, blast.y, blast.radius * (0.28 + growth * 0.9), 0, Math.PI * 2);
      context.stroke();
      context.restore();
    }
  }

  function drawTacticalTargeting146() {
    const id = state.tacticalTargeting146;
    if (!id || state.screen !== "game") return;
    const cursor = battlePoint(state.abilityCursor || { x: WORLD.width * 0.5, y: WORLD.height * 0.5 });
    const stage = state.tacticalPlacementStage146;
    context.save();
    context.globalCompositeOperation = "screen";
    if (id === WALL_ID) {
      const runtime = wallRuntime();
      if (stage === 0 || !state.tacticalAnchor146) {
        context.strokeStyle = "rgba(112,244,255,0.9)";
        context.setLineDash([8, 6]);
        context.lineWidth = runtime.thickness;
        context.beginPath();
        context.moveTo(cursor.x - 38, cursor.y);
        context.lineTo(cursor.x + 38, cursor.y);
        context.stroke();
      } else {
        const maximum = currentMap()?.id === "brokenMetro"
          ? Math.min(runtime.length, runtime.metroLength)
          : runtime.length;
        const segment = directedSegment(
          state.tacticalAnchor146,
          cursor,
          Math.min(runtime.minimumLength, maximum),
          maximum
        );
        context.strokeStyle = "rgba(112,244,255,0.9)";
        context.setLineDash([10, 7]);
        context.lineWidth = runtime.thickness;
        context.beginPath();
        context.moveTo(segment.start.x, segment.start.y);
        context.lineTo(segment.end.x, segment.end.y);
        context.stroke();
      }
    } else {
      const runtime = bombardmentRuntime();
      if (stage === 0 || !state.tacticalAnchor146) {
        context.strokeStyle = "rgba(255,177,94,0.95)";
        context.lineWidth = 2.5;
        context.beginPath();
        context.arc(cursor.x, cursor.y, 18, 0, Math.PI * 2);
        context.moveTo(cursor.x - 28, cursor.y);
        context.lineTo(cursor.x + 28, cursor.y);
        context.moveTo(cursor.x, cursor.y - 28);
        context.lineTo(cursor.x, cursor.y + 28);
        context.stroke();
      } else {
        const segment = directedSegment(state.tacticalAnchor146, cursor, runtime.minimumLength, runtime.length);
        traceBombardmentCorridor146({ ...segment, width: runtime.width }, 0.14);
        const angle = Math.atan2(segment.end.y - segment.start.y, segment.end.x - segment.start.x);
        context.fillStyle = "rgba(255,224,174,0.94)";
        context.beginPath();
        context.moveTo(segment.end.x, segment.end.y);
        context.lineTo(segment.end.x - Math.cos(angle - 0.55) * 22, segment.end.y - Math.sin(angle - 0.55) * 22);
        context.lineTo(segment.end.x - Math.cos(angle + 0.55) * 22, segment.end.y - Math.sin(angle + 0.55) * 22);
        context.closePath();
        context.fill();
      }
    }
    context.setLineDash([]);
    context.restore();
  }

  function drawTacticalEffects146() {
    context.save();
    applyBattleCameraTransform();
    for (const effect of state.activeEffects || []) {
      if (effect.type === "plasmaWall" && effect.timeLeft > 0) drawPlasmaWall146(effect);
      if (effect.type === "bombardment" && effect.timeLeft > 0) drawBombardment146(effect);
    }
    drawBombardmentBlasts146();
    drawTacticalTargeting146();
    context.restore();
  }

  const tacticalDraftCards = [
    {
      name: "Legendary: Plasma Wall",
      category: "ability",
      endlessOnly: true,
      legendary: true,
      oncePerRun: true,
      text: "Unlock Plasma Wall for this run. Set its two endpoints with two battlefield clicks.",
      canOffer: () => !state.runAbilities?.plasmaWall?.unlocked,
      apply: () => {
        ensureTacticalState();
        state.runAbilities.plasmaWall.unlocked = true;
        state.runAbilities.plasmaWall.cooldownRemaining = 0;
      }
    },
    {
      name: "Legendary: Bombardment",
      category: "ability",
      endlessOnly: true,
      legendary: true,
      oncePerRun: true,
      text: "Unlock Directional Bombardment for this run. Choose its origin and firing direction.",
      canOffer: () => !state.runAbilities?.bombardment?.unlocked,
      apply: () => {
        ensureTacticalState();
        state.runAbilities.bombardment.unlocked = true;
        state.runAbilities.bombardment.cooldownRemaining = 0;
      }
    },
    {
      name: "Legendary: Wall Capacitors",
      category: "ability",
      endlessOnly: true,
      legendary: true,
      text: "Plasma Wall lasts 4 seconds longer and can be 20% longer.",
      canOffer: () => Boolean(state.runAbilities?.plasmaWall?.unlocked),
      apply: () => {
        state.runAbilities.plasmaWall.durationBonus += 4;
        state.runAbilities.plasmaWall.lengthMultiplier *= 1.2;
      }
    },
    {
      name: "Legendary: Repulsion Barrier",
      category: "ability",
      endlessOnly: true,
      legendary: true,
      text: "Plasma Wall slows and damages nearby enemies. Cooldown is reduced by 12%.",
      canOffer: () => Boolean(state.runAbilities?.plasmaWall?.unlocked),
      apply: () => {
        state.runAbilities.plasmaWall.repulsionPower *= 1.35;
        state.runAbilities.plasmaWall.cooldownMultiplier *= 0.88;
      }
    },
    {
      name: "Legendary: Heavy Bombardment",
      category: "ability",
      endlessOnly: true,
      legendary: true,
      text: "Bombardment damage +28% and blast radius +12%.",
      canOffer: () => Boolean(state.runAbilities?.bombardment?.unlocked),
      apply: () => {
        state.runAbilities.bombardment.damageMultiplier *= 1.28;
        state.runAbilities.bombardment.radiusMultiplier *= 1.12;
      }
    },
    {
      name: "Legendary: Saturation Fire",
      category: "ability",
      endlessOnly: true,
      legendary: true,
      text: "Bombardment gains two shells, a longer corridor and faster impacts.",
      canOffer: () => Boolean(state.runAbilities?.bombardment?.unlocked),
      apply: () => {
        state.runAbilities.bombardment.shellBonus += 2;
        state.runAbilities.bombardment.lengthMultiplier *= 1.12;
        state.runAbilities.bombardment.intervalMultiplier *= 0.86;
      }
    }
  ];
  tacticalDraftCards.forEach(card => {
    if (!perkPool.some(existing => existing.name === card.name)) perkPool.push(card);
  });

  const placeTowerBefore146 = placeTower;
  placeTower = function placeTowerTactical146(world, options = {}) {
    if (state.tacticalTargeting146 && handleTacticalClick(world)) return;
    return placeTowerBefore146(world, options);
  };

  const clearActionStateBefore146 = clearActionState;
  clearActionState = function clearActionStateTactical146() {
    clearActionStateBefore146();
    clearTacticalTargeting();
    syncTacticalUi();
  };

  const resetRunBefore146 = resetRun;
  resetRun = function resetRunTactical146() {
    resetRunBefore146();
    state.tacticalTargeting146 = null;
    state.tacticalPlacementStage146 = 0;
    state.tacticalAnchor146 = null;
    state.tacticalBlasts146 = [];
    obstacleSignature = "";
    wallSerial = 1;
    bombardmentSerial = 1;
    ensureTacticalState();
    globalThis.__bioCoreSiege124?.setExternalObstacles?.([]);
    rebuildTacticalPanel146();
    syncTacticalUi();
  };

  const updateBefore146 = update;
  update = function updateTactical146(delta) {
    updateBefore146(delta);
    updateTacticalEffects146(delta);
    if (state.screen === "game") syncTacticalUi();
  };

  const drawBefore146 = draw;
  draw = function drawTactical146() {
    drawBefore146();
    if (state.screen === "game") drawTacticalEffects146();
  };

  const syncUiBefore146 = syncUI;
  syncUI = function syncUiTactical146() {
    syncUiBefore146();
    syncTacticalUi();
  };

  const setScreenBefore146 = setScreen;
  setScreen = function setScreenTactical146(screen) {
    setScreenBefore146(screen);
    syncTacticalUi();
  };

  function rebuildTacticalPanel146() {
    const panel = document.getElementById("abilityPanel");
    if (panel) panel.dataset.tacticalV146 = "";
    ensureTacticalUi();
  }

  window.addEventListener("keydown", event => {
    if (
      state.screen !== "game"
      || event.ctrlKey
      || event.metaKey
      || event.altKey
      || /^(INPUT|TEXTAREA|SELECT)$/.test(event.target?.tagName || "")
    ) return;
    const mapping = {
      KeyQ: () => armExistingAbility("orbitalLaser"),
      KeyW: () => armExistingAbility("gravityWell"),
      KeyE: () => armTacticalAbility(WALL_ID),
      KeyR: () => armTacticalAbility(BOMBARDMENT_ID)
    };
    const action = mapping[event.code];
    if (!action) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    action();
  }, true);

  ensureTacticalState();
  rebuildTacticalPanel146();
  syncTacticalUi();

  globalThis.__bioCoreTactical146 = {
    version: VERSION,
    ensure: ensureTacticalState,
    arm: id => {
      if (id === "orbitalLaser" || id === "gravityWell") return armExistingAbility(id);
      return armTacticalAbility(id);
    },
    click: point => handleTacticalClick(point),
    tick: delta => updateTacticalEffects146(delta),
    runtime: id => id === WALL_ID ? { ...wallRuntime() } : { ...bombardmentRuntime() },
    syncObstacles: () => syncWallObstacles146(true),
    snapshot: () => ({
      targeting: state.tacticalTargeting146,
      stage: state.tacticalPlacementStage146,
      anchor: state.tacticalAnchor146 ? { ...state.tacticalAnchor146 } : null,
      plasmaWall: { ...wallRuntime() },
      bombardment: { ...bombardmentRuntime() },
      activeWalls: (state.activeEffects || []).filter(effect => effect.type === "plasmaWall").length,
      activeBombardments: (state.activeEffects || []).filter(effect => effect.type === "bombardment").length,
      blasts: (state.tacticalBlasts146 || []).length,
      laserBlocked: laserBlocked()
    })
  };
})();
