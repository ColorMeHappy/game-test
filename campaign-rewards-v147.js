"use strict";

/*
 * BioCore Defense v147 - campaign Core economy and tactical unlocks.
 *
 * Campaign runs bank one Technology Core for every cleared wave. A victory
 * adds three more Cores. The three HUD pips represent 25%, 50% and 75% of the
 * mission, so the player can read progress toward the victory bonus.
 */
(() => {
  const VERSION = 147;
  const VICTORY_BONUS = 3;
  const BONUS_THRESHOLDS = Object.freeze([0.25, 0.5, 0.75]);
  const TACTICAL_RESEARCH = Object.freeze({
    plasmaWall: "plasmaWallCore",
    bombardment: "bombardmentCore"
  });

  function campaignRun() {
    return state.runMode === "campaign";
  }

  function rankedSurvivalRun() {
    return state.runMode === "endless"
      && typeof isRankedEndless === "function"
      && isRankedEndless();
  }

  function campaignWaveLimit() {
    return Math.max(1, Number(currentMap()?.wavesToWin) || 1);
  }

  function clearedWaveCores() {
    return Math.max(0, Math.min(campaignWaveLimit(), Math.floor(Number(state.wave) || 0)));
  }

  function campaignProgress() {
    return Math.max(0, Math.min(1, clearedWaveCores() / campaignWaveLimit()));
  }

  function completedBonusMilestones() {
    const progress = campaignProgress();
    return BONUS_THRESHOLDS.filter(threshold => progress + 0.000001 >= threshold).length;
  }

  function synchronizeTacticalUnlocks(save = false) {
    profile.unlockedAbilities = profile.unlockedAbilities || {};
    profile.purchased = profile.purchased || {};
    let changed = false;

    Object.entries(TACTICAL_RESEARCH).forEach(([abilityId, researchId]) => {
      const unlocked = Boolean(profile.purchased[researchId]);
      if (profile.unlockedAbilities[abilityId] !== unlocked) {
        profile.unlockedAbilities[abilityId] = unlocked;
        changed = true;
      }
      if (state.runAbilities?.[abilityId]) {
        state.runAbilities[abilityId].unlocked = rankedSurvivalRun() ? false : unlocked;
      }
    });

    globalThis.__bioCoreTactical146?.ensure?.();
    if (save && changed) saveProfile();
    return changed;
  }

  function renderCampaignCoreHud() {
    if (!campaignRun() || !ui.coreStorage) return;
    const storagePanel = ui.coreStorage.closest(".core-card");
    const title = storagePanel?.querySelector(":scope > span");
    const glyph = storagePanel?.querySelector(".core-storage-glyph");
    const progress = storagePanel?.querySelector(".core-storage-progress");
    const label = progress?.querySelector("small");
    const milestones = completedBonusMilestones();
    const cores = clearedWaveCores();

    storagePanel?.classList.remove("endless-score-mode");
    if (title) title.textContent = "Core Storage";
    if (glyph) glyph.textContent = "◈";
    ui.coreStorage.textContent = String(cores);
    if (label) label.textContent = `Bonus +${VICTORY_BONUS}: ${milestones} / 3`;
    progress?.querySelectorAll("i").forEach((pip, index) => {
      const threshold = BONUS_THRESHOLDS[index] || 1;
      pip.classList.toggle("filled", index < milestones);
      pip.title = `${Math.round(threshold * 100)}% mission progress`;
      pip.setAttribute("aria-label", pip.title);
    });

    state.v147CoreProgress = {
      waveCores: cores,
      milestones,
      totalMilestones: BONUS_THRESHOLDS.length,
      victoryBonus: VICTORY_BONUS
    };
  }

  const buyArsenalItemBefore147 = buyArsenalItem;
  buyArsenalItem = function buyArsenalItemV147(item, ...args) {
    const researchId = item?.id;
    const abilityId = Object.keys(TACTICAL_RESEARCH)
      .find(id => TACTICAL_RESEARCH[id] === researchId);
    const ownedBefore = Boolean(researchId && profile.purchased?.[researchId]);
    const result = buyArsenalItemBefore147(item, ...args);
    const purchasedNow = Boolean(researchId && profile.purchased?.[researchId]);

    if (abilityId && !ownedBefore && purchasedNow) {
      profile.unlockedAbilities = profile.unlockedAbilities || {};
      profile.unlockedAbilities[abilityId] = true;
      if (state.runAbilities?.[abilityId]) {
        state.runAbilities[abilityId].unlocked = rankedSurvivalRun() ? false : true;
      }
      saveProfile();
      globalThis.__bioCoreTactical146?.ensure?.();
      if (typeof buildArsenal === "function" && state.screen === "arsenal") buildArsenal();
    }
    return result;
  };

  const completeRunBefore147 = completeRun;
  completeRun = function completeRunV147(result, ...args) {
    if (!campaignRun()) return completeRunBefore147(result, ...args);

    const alreadyEnded = state.runEnded;
    const profileCoresBefore = Math.max(0, Number(profile.medals) || 0);
    const waveCores = clearedWaveCores();
    const victory = result === true || result === "victory";
    state.medals = waveCores;

    const output = completeRunBefore147(result, ...args);
    if (alreadyEnded || !state.runEnded) return output;

    const legacyAward = Math.max(0, (Number(profile.medals) || 0) - profileCoresBefore);
    const victoryBonus = victory ? VICTORY_BONUS : 0;
    const earned = waveCores + victoryBonus;
    profile.medals = Math.max(0, (Number(profile.medals) || 0) - legacyAward + earned);
    saveProfile();

    state.v147LastCoreAward = {
      waveCores,
      victoryBonus,
      earned,
      result: victory ? "victory" : result === "retreat" ? "retreat" : "defeat"
    };

    if (ui.resultText) {
      const map = currentMap();
      const outcome = victory
        ? `${map.name} stabilized on ${currentDifficulty().name}.`
        : result === "retreat"
          ? "The AI core withdrew safely."
          : "The reactor fell, but cleared-wave data was recovered.";
      const bonusText = victory
        ? `${waveCores} from cleared waves + ${victoryBonus} victory bonus.`
        : `${waveCores} from cleared waves. No completion bonus.`;
      ui.resultText.textContent = `${outcome} Earned ${earned} Technology Cores: ${bonusText}`;
    }
    return output;
  };

  const completeWaveBefore147 = completeWave;
  completeWave = function completeWaveV147(...args) {
    const previousWave = Number(state.wave) || 0;
    const mode = state.runMode;
    const result = completeWaveBefore147(...args);
    if (mode === "campaign" && state.wave > previousWave) {
      state.medals = clearedWaveCores();
      if (!state.runEnded) pushBattleLog(`Wave ${state.wave} Core secured`, "+1 CORE", "core");
      renderCampaignCoreHud();
    }
    return result;
  };

  const updateBefore147 = update;
  update = function updateV147(delta) {
    const result = updateBefore147(delta);
    if (campaignRun() && !state.runEnded) {
      const expected = clearedWaveCores();
      if (state.medals !== expected) {
        state.medals = expected;
        renderCampaignCoreHud();
      }
    }
    return result;
  };

  const syncUiBefore147 = syncUI;
  syncUI = function syncUiV147(...args) {
    const result = syncUiBefore147(...args);
    renderCampaignCoreHud();
    return result;
  };

  const resetRunBefore147 = resetRun;
  resetRun = function resetRunV147(...args) {
    const result = resetRunBefore147(...args);
    synchronizeTacticalUnlocks(false);
    if (campaignRun()) state.medals = 0;
    state.v147CoreProgress = null;
    state.v147LastCoreAward = null;
    renderCampaignCoreHud();
    return result;
  };

  synchronizeTacticalUnlocks(true);
  renderCampaignCoreHud();

  globalThis.__bioCoreCampaignRewards147 = {
    version: VERSION,
    victoryBonus: VICTORY_BONUS,
    thresholds: [...BONUS_THRESHOLDS],
    syncUnlocks: () => synchronizeTacticalUnlocks(true),
    snapshot: () => ({
      campaign: campaignRun(),
      wave: state.wave,
      wavesToWin: campaignWaveLimit(),
      waveCores: clearedWaveCores(),
      milestones: completedBonusMilestones(),
      victoryBonus: VICTORY_BONUS,
      permanentCores: profile.medals,
      tacticalUnlocks: Object.fromEntries(
        Object.keys(TACTICAL_RESEARCH).map(id => [id, Boolean(profile.unlockedAbilities?.[id])])
      ),
      lastAward: state.v147LastCoreAward ? { ...state.v147LastCoreAward } : null
    })
  };
})();
