"use strict";

/*
 * BioCore Defense v149
 * Mobile safety, sequential progression, early-game balance and economy fixes.
 */
(() => {
  const VERSION = 149;
  const NOVICE_DIFFICULTY_ID = "survivor";
  const NORMAL_STARTING_MATERIALS = 170;
  const OPENING_MATERIALS = Object.freeze([260, 230, 200]);
  const OPENING_WAVE_BASE = Object.freeze([24, 28, 32]);
  const RANKED_OPENING_CAPS = Object.freeze([20, 30, 42, 58, 76, 98, 124, 154]);
  const RANKED_PACING = Object.freeze([1.65, 1.52, 1.4, 1.3, 1.22, 1.15, 1.09, 1.04]);

  function clamp(value, minimum, maximum) {
    return Math.max(minimum, Math.min(maximum, value));
  }

  function currentMapIndex149() {
    return mapDefinitions.findIndex(map => map.id === currentMap()?.id);
  }

  function completedCampaignCount149() {
    return clamp(Math.max(
      Number(profile.completedMaps) || 0,
      0,
      ...Object.values(profile.completedDifficultyMaps || {}).map(value => Number(value) || 0)
    ), 0, mapDefinitions.length);
  }

  function difficultyCampaignCount149() {
    return clamp(Number(completedMapsForCurrentDifficulty()) || 0, 0, mapDefinitions.length);
  }

  function campaignMapUnlocked149(map) {
    const index = mapDefinitions.findIndex(item => item.id === map?.id);
    return index >= 0 && index <= Math.min(difficultyCampaignCount149(), mapDefinitions.length - 1);
  }

  function survivalMapUnlocked149(map) {
    const index = mapDefinitions.findIndex(item => item.id === map?.id);
    return index >= 0 && index < completedCampaignCount149();
  }

  function openingNoviceProfile149() {
    const mapIndex = currentMapIndex149();
    if (
      state.runMode !== "campaign"
      || state.selectedDifficultyId !== NOVICE_DIFFICULTY_ID
      || mapIndex < 0
      || mapIndex >= 3
    ) return null;
    return {
      mission: mapIndex + 1,
      mapIndex,
      startingMaterials: OPENING_MATERIALS[mapIndex],
      waveBase: OPENING_WAVE_BASE[mapIndex],
      materialBonusActive: completedCampaignCount149() < 3
    };
  }

  function openingWaveCap149(waveIndex = state.wave) {
    const opening = openingNoviceProfile149();
    if (!opening) return null;
    return opening.waveBase + Math.max(0, Number(waveIndex) || 0) * 8;
  }

  function rankedWaveCap149(waveIndex = state.wave) {
    if (!isRankedEndless()) return null;
    const index = Math.max(0, Math.floor(Number(waveIndex) || 0));
    return index < RANKED_OPENING_CAPS.length ? RANKED_OPENING_CAPS[index] : null;
  }

  function queueCap149(waveIndex = state.wave) {
    return openingWaveCap149(waveIndex) ?? rankedWaveCap149(waveIndex);
  }

  function evenlySelect149(entries, count) {
    if (count <= 0 || entries.length === 0) return [];
    if (entries.length <= count) return [...entries];
    if (count === 1) return [entries[0]];
    const selected = [];
    let previousIndex = -1;
    for (let slot = 0; slot < count; slot += 1) {
      let index = Math.round(slot * (entries.length - 1) / (count - 1));
      index = Math.max(previousIndex + 1, Math.min(entries.length - (count - slot), index));
      selected.push(entries[index]);
      previousIndex = index;
    }
    return selected;
  }

  function thinSpawnQueue149(targetCount, pacingMultiplier = 1) {
    if (!Array.isArray(state.spawnQueue) || !Number.isFinite(targetCount) || targetCount < 1) return;
    const queue = [...state.spawnQueue].sort((left, right) => (left.time || 0) - (right.time || 0));
    if (queue.length > targetCount) {
      const bosses = queue.filter(entry => Boolean(enemyDefinitions[entry.type]?.boss));
      const regular = queue.filter(entry => !enemyDefinitions[entry.type]?.boss);
      const keptBosses = evenlySelect149(bosses, Math.min(bosses.length, targetCount));
      const keptRegular = evenlySelect149(regular, Math.max(0, targetCount - keptBosses.length));
      state.spawnQueue = [...keptRegular, ...keptBosses]
        .sort((left, right) => (left.time || 0) - (right.time || 0));
    }
    if (pacingMultiplier !== 1) {
      const firstTime = Math.min(...state.spawnQueue.map(entry => Math.max(0, Number(entry.time) || 0)));
      state.spawnQueue.forEach(entry => {
        const time = Math.max(0, Number(entry.time) || 0);
        entry.time = firstTime + (time - firstTime) * pacingMultiplier;
      });
    }
    state.v149WaveBalance = {
      mode: isRankedEndless() ? "ranked" : "novice",
      mission: currentMapIndex149() + 1,
      wave: Math.max(0, Number(state.wave) || 0),
      queuedEnemies: state.spawnQueue.length,
      targetCount,
      pacingMultiplier
    };
    if (typeof hudRenderCache === "object" && hudRenderCache) hudRenderCache.upcoming = "";
  }

  function capPreviewGroups149(groups, targetCount) {
    if (!Array.isArray(groups) || !Number.isFinite(targetCount)) return groups;
    const total = groups.reduce((sum, group) => sum + Math.max(0, Number(group.count) || 0), 0);
    if (total <= targetCount || total <= 0) return groups;
    const scale = targetCount / total;
    const result = groups.map(group => ({
      ...group,
      count: Math.max(enemyDefinitions[group.type]?.boss ? 1 : 0, Math.floor((Number(group.count) || 0) * scale))
    }));
    let allocated = result.reduce((sum, group) => sum + group.count, 0);
    for (let index = 0; allocated < targetCount && result.length; index = (index + 1) % result.length) {
      result[index].count += 1;
      allocated += 1;
    }
    return result.filter(group => group.count > 0);
  }

  isCampaignNodeReachable = function isCampaignNodeReachableV149(map) {
    return campaignMapUnlocked149(map);
  };

  isEvolutionUnlockedByResearch = function isEvolutionUnlockedByResearchV149(towerId, evolutionId) {
    const researchId = evolutionResearchBlueprints[towerId]?.[evolutionId];
    return researchId ? hasUpgrade(researchId) : false;
  };

  const resetRunBefore149 = resetRun;
  resetRun = function resetRunV149(...args) {
    const result = resetRunBefore149(...args);
    state.modifiers.rewards = Math.max(0, Number(state.modifiers.rewards) || 1) * 2;

    if (state.runMode === "campaign" && state.selectedDifficultyId === NOVICE_DIFFICULTY_ID) {
      const opening = openingNoviceProfile149();
      const researchBonus = hasUpgrade("startingCapital") ? 25 : 0;
      if (opening?.materialBonusActive) {
        state.coins = opening.startingMaterials + researchBonus;
      } else if (currentMapIndex149() >= 0 && currentMapIndex149() < 4) {
        state.coins = NORMAL_STARTING_MATERIALS + researchBonus;
      }
    }

    state.v149Economy = {
      biomassMultiplier: 2,
      refineryProcessingMultiplier: 2,
      startingMaterials: state.coins,
      openingMaterialBonusActive: Boolean(openingNoviceProfile149()?.materialBonusActive)
    };
    if (typeof syncUI === "function") syncUI();
    return result;
  };

  const refineryConversionRateBefore149 = refineryConversionRatePerSecond;
  refineryConversionRatePerSecond = function refineryConversionRatePerSecondV149(...args) {
    return refineryConversionRateBefore149(...args) * 2;
  };

  const startWaveBefore149 = startWave;
  startWave = function startWaveV149(...args) {
    const wasRunning = state.runningWave;
    const result = startWaveBefore149(...args);
    if (!wasRunning && state.runningWave) {
      const target = queueCap149(state.wave);
      const rankedIndex = Math.max(0, Math.floor(Number(state.wave) || 0));
      const pacing = isRankedEndless() && rankedIndex < RANKED_PACING.length
        ? RANKED_PACING[rankedIndex]
        : 1;
      if (target) thinSpawnQueue149(target, pacing);
    }
    return result;
  };

  const previewWaveGroupsBefore149 = previewWaveGroups;
  previewWaveGroups = function previewWaveGroupsV149(...args) {
    const groups = previewWaveGroupsBefore149(...args);
    const previewWave = state.wave + (state.runningWave ? 1 : 0);
    const target = queueCap149(previewWave);
    return target ? capPreviewGroups149(groups, target) : groups;
  };

  const updateBefore149 = update;
  update = function updateV149(delta) {
    const previousWave = Number(state.wave) || 0;
    const result = updateBefore149(delta);
    if (state.runningWave && state.wave !== previousWave) {
      const target = openingWaveCap149(state.wave);
      if (target) thinSpawnQueue149(target, 1);
    }
    return result;
  };

  const buildCampaignMapBefore149 = buildCampaignMapV2;
  buildCampaignMapV2 = function buildCampaignMapV149(...args) {
    const maximumIndex = Math.min(difficultyCampaignCount149(), mapDefinitions.length - 1);
    const selectedIndex = mapDefinitions.findIndex(map => map.id === state.selectedMapId);
    if (selectedIndex < 0 || selectedIndex > maximumIndex) {
      state.selectedMapId = mapDefinitions[Math.max(0, maximumIndex)]?.id || mapDefinitions[0].id;
    }

    const result = buildCampaignMapBefore149(...args);
    ui.campaignMap.querySelectorAll(".campaign-node").forEach((button, index) => {
      const map = mapDefinitions[index];
      const unlocked = campaignMapUnlocked149(map);
      button.dataset.mapId = map.id;
      button.disabled = !unlocked;
      button.classList.toggle("locked", !unlocked);
      button.setAttribute("aria-disabled", String(!unlocked));
      if (!unlocked) {
        button.title = "Complete the previous Campaign mission first";
        const details = button.querySelector("span");
        if (details) details.textContent = "LOCKED - complete previous mission";
      }
    });
    ui.campaignStartButton.disabled = !campaignMapUnlocked149(currentMap());
    const map = currentMap();
    const rect = ui.campaignMap.getBoundingClientRect();
    const compactLayout = window.matchMedia("(max-width: 980px), (max-height: 600px)").matches;
    const fittedZoom = clamp(Math.min(rect.width / 1800, rect.height / 1100) * 0.92, 0.5, 0.72);
    if (compactLayout || state.campaignBriefingOpen) {
      const briefingWidth = state.campaignBriefingOpen
        ? compactLayout
          ? rect.width * 0.46
          : Math.min(380, rect.width * 0.35)
        : 0;
      const availableWidth = Math.max(180, rect.width - briefingWidth - 12);
      const zoom = compactLayout ? 0.58 : fittedZoom;
      state.campaignCamera.zoom = zoom;
      state.campaignCamera.x = availableWidth * 0.5 - map.planetX / 100 * 1800 * zoom;
      state.campaignCamera.y = rect.height * 0.5 - map.planetY / 100 * 1100 * zoom;
    } else {
      state.campaignCamera.zoom = fittedZoom;
      state.campaignCamera.x = (rect.width - 1800 * fittedZoom) * 0.5;
      state.campaignCamera.y = (rect.height - 1100 * fittedZoom) * 0.5;
    }
    state.campaignCamera.fitted = true;
    applyCampaignCamera();
    return result;
  };

  buildEndlessMapCards = function buildEndlessMapCardsV149(endlessVariant) {
    const glyphs = ["◎", "⇆", "⌁", "✦", "⬡", "⌬"];
    return mapDefinitions.map((map, index) => {
      const unlocked = survivalMapUnlocked149(map);
      const active = unlocked && state.selectedMapId === map.id;
      const scoreKey = `${endlessVariant.scoreKey}_${map.id}`;
      const score = profile[scoreKey] || 0;
      return `
        <button class="endless-map-card ${active ? "active" : ""} ${unlocked ? "" : "locked"}" data-map-id="${map.id}" type="button" ${unlocked ? "" : "disabled"} aria-disabled="${!unlocked}">
          <i class="endless-map-card-glyph" aria-hidden="true">${unlocked ? glyphs[index % glyphs.length] : "◆"}</i>
          <span class="endless-map-card-copy">
            <small>${unlocked ? `${map.type || "SURVIVAL SECTOR"} / ${map.risk || "UNKNOWN"}` : "CAMPAIGN CLEAR REQUIRED"}</small>
            <b>${map.name}</b>
            <em>${unlocked ? (map.mechanicTitle || map.biome || "Standard Defense") : "Complete this map in Campaign first"}</em>
          </span>
          <strong><span>${unlocked ? "BEST" : "LOCKED"}</span>${unlocked ? Math.round(score) : "-"}</strong>
        </button>
      `;
    }).join("");
  };

  bindEndlessMapCards = function bindEndlessMapCardsV149() {
    ui.selectedMapReward.querySelectorAll(".endless-map-card:not(:disabled)").forEach(button => {
      button.addEventListener("click", () => {
        state.selectedMapId = button.dataset.mapId;
        buildMapList();
      });
    });
  };

  const buildMapListBefore149 = buildMapList;
  buildMapList = function buildMapListV149(...args) {
    if (state.runMode === "endless") {
      const unlockedCount = completedCampaignCount149();
      const selectedIndex = mapDefinitions.findIndex(map => map.id === state.selectedMapId);
      if (unlockedCount > 0 && (selectedIndex < 0 || selectedIndex >= unlockedCount)) {
        state.selectedMapId = mapDefinitions[unlockedCount - 1].id;
      } else if (unlockedCount === 0) {
        state.selectedMapId = mapDefinitions[0].id;
      }
    }

    const result = buildMapListBefore149(...args);
    const selectedUnlocked = state.runMode !== "endless" || survivalMapUnlocked149(currentMap());
    ui.playButton.disabled = !selectedUnlocked;
    ui.playButton.textContent = selectedUnlocked ? "Play" : "Complete Campaign Map First";
    ui.playButton.title = selectedUnlocked ? "Start" : "Complete at least one Campaign mission to unlock Survival";
    return result;
  };

  const rankedVariant = endlessVariantDefinitions.find(variant => variant.id === "ranked");
  if (rankedVariant) {
    rankedVariant.text = "Draft-only progression. Early waves are calmer. Tower evolutions require their Lab blueprint card during the run.";
  }

  [
    ["plasmaOverdrive", "Repeater Matrix Blueprint", "plasma", "Unlocks the Repeater Matrix evolution for this run.", []],
    ["plasmaPiercer", "Fusion Culverin Blueprint", "plasma", "Unlocks the Fusion Culverin evolution for this run.", ["plasmaTrail"]],
    ["cannonSiege", "Siege Chamber Blueprint", "cannon", "Unlocks the Siege Chamber evolution for this run.", ["cannonBlast", "cannonGiantShell"]]
  ].forEach(([researchId, name, tower, text, requires]) => {
    if (perkPool.some(card => card.researchUnlockId === researchId)) return;
    perkPool.push({
      name: `Key Lab: ${name}`,
      category: "research",
      tower,
      text,
      rankedLabOnly: true,
      importantResearch: true,
      oncePerRun: true,
      researchUnlockId: researchId,
      requires,
      canOffer: () => isRankedEndless()
        && !state.runDraftResearch?.[researchId]
        && requires.every(requiredId => hasUpgrade(requiredId)),
      apply: run => {
        run.runDraftResearch = run.runDraftResearch || {};
        run.runDraftResearch[researchId] = true;
      }
    });
  });

  if (state.screen === "campaign") buildCampaignMapV2();
  if (state.screen === "menu") {
    buildModeList();
    buildDifficultyList();
    buildMapList();
  }

  if (
    "serviceWorker" in navigator
    && (location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1")
  ) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./service-worker.js").catch(() => {
        // Local index.html launches remain fully supported without a service worker.
      });
    }, { once: true });
  }

  globalThis.__bioCoreV149 = Object.freeze({
    version: VERSION,
    openingMaterials: [...OPENING_MATERIALS],
    openingWaveBase: [...OPENING_WAVE_BASE],
    rankedOpeningCaps: [...RANKED_OPENING_CAPS],
    completedCampaignCount: completedCampaignCount149,
    campaignMapUnlocked: mapId => campaignMapUnlocked149(mapDefinitions.find(map => map.id === mapId)),
    survivalMapUnlocked: mapId => survivalMapUnlocked149(mapDefinitions.find(map => map.id === mapId)),
    openingProfile: openingNoviceProfile149,
    waveCap: queueCap149,
    snapshot: () => ({
      version: VERSION,
      runMode: state.runMode,
      difficulty: state.selectedDifficultyId,
      mapId: currentMap()?.id || null,
      campaignCompleted: completedCampaignCount149(),
      difficultyCompleted: difficultyCampaignCount149(),
      campaignUnlocked: mapDefinitions.filter(campaignMapUnlocked149).map(map => map.id),
      survivalUnlocked: mapDefinitions.filter(survivalMapUnlocked149).map(map => map.id),
      opening: openingNoviceProfile149(),
      waveBalance: state.v149WaveBalance || null,
      economy: state.v149Economy || null,
      refineryRate: refineryConversionRatePerSecond()
    })
  });
})();
