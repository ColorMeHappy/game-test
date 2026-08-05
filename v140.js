/* BioCore Defense v140: campaign scaling, stable menu, achievements and live XP */
(() => {
  "use strict";

  const VERSION = 140;
  const ACHIEVEMENT_EVENT = "biocore:achievement-unlocked";
  const menuButton = document.getElementById("achievementsButton");
  const menuCount = document.getElementById("achievementMenuCount");
  const screen = document.getElementById("achievementsScreen");
  const backButton = document.getElementById("achievementsBackButton");
  const grid = document.getElementById("achievementGrid");
  const filters = document.getElementById("achievementFilters");
  const summaryRing = document.getElementById("achievementSummaryRing");
  const summaryText = document.getElementById("achievementSummaryText");
  const summaryFill = document.getElementById("achievementSummaryFill");
  const toastStack = document.getElementById("achievementToastStack");
  const difficultyColumnTitle = document.getElementById("difficultyColumnTitle");

  const numericDefaults = {
    kills: 0,
    damage: 0,
    bossKills: 0,
    wavesCompleted: 0,
    survivalHighestWave: 0,
    survivalHighestScore: 0,
    towersBuilt: 0,
    platformsBuilt: 0,
    evolutionsChosen: 0,
    maxedTowers: 0,
    perfectCampaignMissions: 0,
    closeCallVictories: 0
  };

  function finiteNumber(value, fallback = 0) {
    const number = Number(value);
    return Number.isFinite(number) ? Math.max(0, number) : fallback;
  }

  function normalizeStats(source = {}) {
    const normalized = {};
    Object.entries(numericDefaults).forEach(([key, fallback]) => {
      normalized[key] = finiteNumber(source[key], fallback);
    });
    normalized.maxedTowerTypes = {
      ...(source.maxedTowerTypes && typeof source.maxedTowerTypes === "object"
        ? source.maxedTowerTypes
        : {})
    };
    return normalized;
  }

  profile.achievementStatsV140 = normalizeStats(profile.achievementStatsV140);
  profile.achievementsV140 = profile.achievementsV140 && typeof profile.achievementsV140 === "object"
    ? profile.achievementsV140
    : {};
  profile.achievementsVersion = VERSION;

  const stats = profile.achievementStatsV140;
  const unlocked = profile.achievementsV140;
  stats.survivalHighestScore = Math.max(
    stats.survivalHighestScore,
    finiteNumber(profile.bestEndlessRankedScore),
    finiteNumber(profile.bestEndlessCasualScore)
  );

  let activeFilter = "all";
  let dirty = true;
  let saveTimer = 0;
  let evaluationTimer = 0;
  let inspectorRefreshQueued = false;
  const seenTowers = new WeakSet();
  const seenPlatforms = new WeakSet();
  const seenEvolutions = new WeakSet();
  const seenMaxedTowers = new WeakSet();

  function campaignProgress(difficultyId) {
    return Math.max(0, Number(profile.completedDifficultyMaps?.[difficultyId]) || 0);
  }

  function furthestCampaignProgress() {
    const difficultyValues = Object.values(profile.completedDifficultyMaps || {})
      .map(value => Number(value) || 0);
    return Math.max(Number(profile.completedMaps) || 0, 0, ...difficultyValues);
  }

  function campaignLength() {
    return Math.max(1, mapDefinitions.length);
  }

  function researchProgress() {
    const tree = globalThis.__bioCoreResearchTree136
      || globalThis.__bioCoreResearchTree133
      || globalThis.__bioCoreResearchTree127;
    const nodes = tree?.nodes || arsenalDefinitions || [];
    const synergies = tree?.synergies || [];
    const nodeValue = nodes.reduce((total, node) => {
      const researched = Boolean(node.unlocked || node.cost === 0 || profile.purchased?.[node.id]);
      return total + (researched ? 1 : 0);
    }, 0);
    const synergyValue = synergies.reduce((total, synergy) => {
      if (profile.purchased?.[`${synergy.id}2`]) return total + 2;
      if (profile.purchased?.[`${synergy.id}1`]) return total + 1;
      return total;
    }, 0);
    return {
      nodes: nodeValue,
      nodeTotal: nodes.length,
      combined: nodeValue + synergyValue,
      combinedTotal: nodes.length + synergies.length * 2
    };
  }

  function maxedTowerTypeCount() {
    return Object.values(stats.maxedTowerTypes || {}).filter(Boolean).length;
  }

  const achievementDefinitions = [
    {
      id: "ACH_FIRST_CONTACT",
      name: "Hello, Hostile World",
      category: "Campaign",
      icon: "◎",
      description: "Complete the first Campaign mission. The planet has officially noticed you.",
      progress: () => ({ value: furthestCampaignProgress(), target: 1 })
    },
    {
      id: "ACH_NOVICE_CAMPAIGN",
      name: "Training Wheels Removed",
      category: "Campaign",
      icon: "◇",
      description: "Complete the full Campaign on Novice difficulty.",
      progress: () => ({ value: campaignProgress("survivor"), target: campaignLength() })
    },
    {
      id: "ACH_VETERAN_CAMPAIGN",
      name: "Warranty Void",
      category: "Campaign",
      icon: "◆",
      description: "Complete the full Campaign on Veteran difficulty at x2 threat.",
      progress: () => ({ value: campaignProgress("veteran"), target: campaignLength() })
    },
    {
      id: "ACH_APOCALYPSE_CAMPAIGN",
      name: "Apocalypse? Rescheduled.",
      category: "Campaign",
      icon: "✦",
      description: "Complete the full Campaign on Apocalypse difficulty at x4 threat.",
      progress: () => ({ value: campaignProgress("apocalypse"), target: campaignLength() })
    },
    {
      id: "ACH_FLAWLESS_DEFENSE",
      name: "Not Even a Scratch",
      category: "Campaign",
      icon: "⬡",
      description: "Win a Campaign mission with 100 Reactor Integrity remaining.",
      progress: () => ({ value: stats.perfectCampaignMissions, target: 1 })
    },
    {
      id: "ACH_CLOSE_CALL",
      name: "Calculated. Definitely Calculated.",
      category: "Campaign",
      icon: "!",
      description: "Win a Campaign mission with 5 or less Reactor Integrity remaining.",
      progress: () => ({ value: stats.closeCallVictories, target: 1 })
    },
    {
      id: "ACH_KILLS_100",
      name: "Pest Control",
      category: "Combat",
      icon: "+",
      description: "Destroy 100 infected monsters.",
      progress: () => ({ value: stats.kills, target: 100 })
    },
    {
      id: "ACH_KILLS_1000",
      name: "Biomass Department",
      category: "Combat",
      icon: "≋",
      description: "Destroy 1,000 infected monsters. Processing forms are optional.",
      progress: () => ({ value: stats.kills, target: 1000 })
    },
    {
      id: "ACH_KILLS_10000",
      name: "Organic Rounding Error",
      category: "Combat",
      icon: "∑",
      description: "Destroy 10,000 infected monsters.",
      progress: () => ({ value: stats.kills, target: 10000 })
    },
    {
      id: "ACH_KILLS_50000",
      name: "Please Stop Counting",
      category: "Combat",
      icon: "∞",
      description: "Destroy 50,000 infected monsters. The counter would like a vacation.",
      progress: () => ({ value: stats.kills, target: 50000 })
    },
    {
      id: "ACH_DAMAGE_100K",
      name: "A Gentle Tap",
      category: "Combat",
      icon: "⌁",
      description: "Deal 100,000 total damage.",
      progress: () => ({ value: stats.damage, target: 100000 })
    },
    {
      id: "ACH_DAMAGE_1M",
      name: "Reasonable Force",
      category: "Combat",
      icon: "✶",
      description: "Deal 1,000,000 total damage. Completely proportionate.",
      progress: () => ({ value: stats.damage, target: 1000000 })
    },
    {
      id: "ACH_DAMAGE_10M",
      name: "The Damage Number Is Fine",
      category: "Combat",
      icon: "※",
      description: "Deal 10,000,000 total damage without asking where it all went.",
      progress: () => ({ value: stats.damage, target: 10000000 })
    },
    {
      id: "ACH_BOSSES_10",
      name: "Big Game Hunter",
      category: "Combat",
      icon: "▲",
      description: "Destroy 10 boss organisms.",
      progress: () => ({ value: stats.bossKills, target: 10 })
    },
    {
      id: "ACH_BOSSES_50",
      name: "Boss Recycling Program",
      category: "Combat",
      icon: "♻",
      description: "Destroy 50 boss organisms and return them to the economy.",
      progress: () => ({ value: stats.bossKills, target: 50 })
    },
    {
      id: "ACH_SURVIVAL_WAVE_10",
      name: "Still Here",
      category: "Survival",
      icon: "10",
      description: "Reach wave 10 in Survival.",
      progress: () => ({ value: stats.survivalHighestWave, target: 10 })
    },
    {
      id: "ACH_SURVIVAL_WAVE_25",
      name: "This Was the Plan",
      category: "Survival",
      icon: "25",
      description: "Reach wave 25 in Survival and continue pretending this was planned.",
      progress: () => ({ value: stats.survivalHighestWave, target: 25 })
    },
    {
      id: "ACH_SURVIVAL_WAVE_50",
      name: "Send More",
      category: "Survival",
      icon: "50",
      description: "Reach wave 50 in Survival.",
      progress: () => ({ value: stats.survivalHighestWave, target: 50 })
    },
    {
      id: "ACH_SURVIVAL_WAVE_100",
      name: "What Day Is It?",
      category: "Survival",
      icon: "100",
      description: "Reach wave 100 in Survival. Time has become a map mechanic.",
      progress: () => ({ value: stats.survivalHighestWave, target: 100 })
    },
    {
      id: "ACH_SCORE_10K",
      name: "Skull Accountant",
      category: "Survival",
      icon: "☠",
      description: "Earn 10,000 points in a single Survival run.",
      progress: () => ({ value: stats.survivalHighestScore, target: 10000 })
    },
    {
      id: "ACH_SCORE_100K",
      name: "Number Go Up",
      category: "Survival",
      icon: "↟",
      description: "Earn 100,000 points in a single Survival run.",
      progress: () => ({ value: stats.survivalHighestScore, target: 100000 })
    },
    {
      id: "ACH_SCORE_1M",
      name: "Leaderboard Archaeology",
      category: "Survival",
      icon: "M",
      description: "Earn 1,000,000 points in a single Survival run.",
      progress: () => ({ value: stats.survivalHighestScore, target: 1000000 })
    },
    {
      id: "ACH_TOWERS_25",
      name: "Print First, Ask Later",
      category: "Engineering",
      icon: "⌂",
      description: "Build 25 towers across all runs.",
      progress: () => ({ value: stats.towersBuilt, target: 25 })
    },
    {
      id: "ACH_TOWERS_100",
      name: "Municipal Tower Department",
      category: "Engineering",
      icon: "▦",
      description: "Build 100 towers. Zoning approval remains pending.",
      progress: () => ({ value: stats.towersBuilt, target: 100 })
    },
    {
      id: "ACH_PLATFORMS_100",
      name: "Who Needs Roads?",
      category: "Engineering",
      icon: "▤",
      description: "Build 100 Platforms across all runs.",
      progress: () => ({ value: stats.platformsBuilt, target: 100 })
    },
    {
      id: "ACH_EVOLUTIONS_10",
      name: "Natural Selection Had Help",
      category: "Engineering",
      icon: "Y",
      description: "Choose 10 tower evolutions.",
      progress: () => ({ value: stats.evolutionsChosen, target: 10 })
    },
    {
      id: "ACH_MAXED_TOWERS_10",
      name: "Overqualified Hardware",
      category: "Engineering",
      icon: "X",
      description: "Raise 10 towers to level 10.",
      progress: () => ({ value: stats.maxedTowers, target: 10 })
    },
    {
      id: "ACH_MAX_ALL_TYPES",
      name: "The Full Orchestra",
      category: "Engineering",
      icon: "五",
      description: "Raise Plasma, Frost, Sniper, Tesla and Cannon to level 10 at least once.",
      progress: () => ({ value: maxedTowerTypeCount(), target: 5 })
    },
    {
      id: "ACH_RESEARCH_25",
      name: "Lab Rat",
      category: "Research",
      icon: "◈",
      description: "Research 25 nodes in the Research Laboratory.",
      progress: () => {
        const research = researchProgress();
        return { value: research.nodes, target: Math.min(25, Math.max(1, research.nodeTotal)) };
      }
    },
    {
      id: "ACH_RESEARCH_ALL",
      name: "Touch Grass Protocol",
      category: "Research",
      icon: "✣",
      description: "Research the entire tree and complete all six Tower Synergies.",
      progress: () => {
        const research = researchProgress();
        return { value: research.combined, target: Math.max(1, research.combinedTotal) };
      }
    }
  ];

  function markDirty() {
    dirty = true;
  }

  function flushProfile() {
    if (!dirty) return;
    try {
      saveProfile();
      dirty = false;
      saveTimer = 0;
    } catch {
      // The game remains playable when local storage is unavailable.
    }
  }

  function formattedValue(value) {
    const number = Math.max(0, Math.floor(finiteNumber(value)));
    if (number >= 1000000) {
      const digits = number >= 10000000 ? 0 : 1;
      return `${(number / 1000000).toFixed(digits).replace(/\.0$/, "")}M`;
    }
    if (number >= 1000) {
      const digits = number >= 100000 ? 0 : 1;
      return `${(number / 1000).toFixed(digits).replace(/\.0$/, "")}K`;
    }
    return String(number);
  }

  function definitionProgress(definition) {
    const raw = definition.progress();
    const target = Math.max(1, finiteNumber(raw.target, 1));
    const value = Math.max(0, finiteNumber(raw.value));
    return { value, target, ratio: Math.min(1, value / target) };
  }

  function achievementUnlocked(id) {
    return Boolean(unlocked[id]);
  }

  function steamBridgeUnlock(id) {
    const bridgeCalls = [
      () => globalThis.__BIOCORE_STEAM__?.unlockAchievement?.(id),
      () => globalThis.electronAPI?.unlockSteamAchievement?.(id),
      () => globalThis.Steamworks?.achievement?.activate?.(id),
      () => globalThis.steamworks?.achievement?.activate?.(id),
      () => globalThis.greenworks?.activateAchievement?.(id)
    ];
    for (const invoke of bridgeCalls) {
      try {
        const result = invoke();
        if (result !== undefined) {
          if (result && typeof result.catch === "function") result.catch(() => {});
          return true;
        }
      } catch {
        // The browser build has no Steam bridge. The event adapter remains active.
      }
    }
    return false;
  }

  function showAchievementToast(definition) {
    if (!toastStack) return;
    const toast = document.createElement("article");
    toast.className = "achievement-toast";
    toast.innerHTML = `
      <div class="achievement-toast-icon" aria-hidden="true">${definition.icon}</div>
      <div class="achievement-toast-copy">
        <small>ACHIEVEMENT UNLOCKED</small>
        <b>${definition.name}</b>
        <span>${definition.description}</span>
      </div>
    `;
    toastStack.appendChild(toast);
    requestAnimationFrame(() => toast.classList.add("visible"));
    window.setTimeout(() => {
      toast.classList.remove("visible");
      window.setTimeout(() => toast.remove(), 220);
    }, 4200);
  }

  function unlockAchievement(definition, showToast) {
    if (!definition || achievementUnlocked(definition.id)) return false;
    unlocked[definition.id] = Date.now();
    markDirty();
    const detail = {
      id: definition.id,
      steamId: definition.id,
      name: definition.name,
      category: definition.category,
      version: VERSION
    };
    steamBridgeUnlock(definition.id);
    globalThis.dispatchEvent(new CustomEvent(ACHIEVEMENT_EVENT, { detail }));
    if (showToast) showAchievementToast(definition);
    return true;
  }

  function unlockedCount() {
    return achievementDefinitions.reduce(
      (total, definition) => total + (achievementUnlocked(definition.id) ? 1 : 0),
      0
    );
  }

  function evaluateAchievements(showToasts = true) {
    let changed = false;
    achievementDefinitions.forEach(definition => {
      if (achievementUnlocked(definition.id)) return;
      const progress = definitionProgress(definition);
      if (progress.value >= progress.target) {
        changed = unlockAchievement(definition, showToasts) || changed;
      }
    });
    updateMenuAchievementCount();
    if (changed && achievementsOpen()) renderAchievements();
    return changed;
  }

  function updateMenuAchievementCount() {
    if (menuCount) menuCount.textContent = `${unlockedCount()} / ${achievementDefinitions.length}`;
  }

  function cardVisible(definition, progress) {
    const isUnlocked = achievementUnlocked(definition.id);
    if (activeFilter === "unlocked") return isUnlocked;
    if (activeFilter === "in-progress") {
      return !isUnlocked && progress.value > 0 && progress.value < progress.target;
    }
    return true;
  }

  function renderAchievements() {
    if (!grid) return;
    const count = unlockedCount();
    const completion = count / Math.max(1, achievementDefinitions.length);
    if (summaryRing) {
      summaryRing.querySelector("strong").textContent = count;
      summaryRing.querySelector("span").textContent = `of ${achievementDefinitions.length}`;
    }
    if (summaryText) summaryText.textContent = `${Math.round(completion * 100)}% synchronized`;
    if (summaryFill) summaryFill.style.width = `${completion * 100}%`;
    updateMenuAchievementCount();

    const cards = achievementDefinitions.map(definition => {
      const progress = definitionProgress(definition);
      if (!cardVisible(definition, progress)) return "";
      const isUnlocked = achievementUnlocked(definition.id);
      const progressText = isUnlocked
        ? "Complete"
        : `${formattedValue(progress.value)} / ${formattedValue(progress.target)}`;
      return `
        <article class="achievement-card ${isUnlocked ? "unlocked" : ""}" data-category="${definition.category}" data-achievement-id="${definition.id}">
          <div class="achievement-card-icon" aria-hidden="true">${isUnlocked ? definition.icon : "?"}</div>
          <div class="achievement-card-copy">
            <small>${definition.category} Achievement</small>
            <b>${definition.name}</b>
            <p>${definition.description}</p>
            <div class="achievement-progress">
              <div class="achievement-progress-track"><i style="width:${progress.ratio * 100}%"></i></div>
              <span>${progressText}</span>
            </div>
          </div>
          <div class="achievement-card-state">${isUnlocked ? "Unlocked" : `${Math.floor(progress.ratio * 100)}%`}</div>
        </article>
      `;
    }).join("");

    grid.innerHTML = cards || `
      <article class="achievement-empty-state">
        <b>No achievements in this filter yet.</b>
        <span>Return to All to view every available challenge.</span>
      </article>
    `;
  }

  function achievementsOpen() {
    return Boolean(screen && !screen.classList.contains("hidden"));
  }

  function openAchievements() {
    if (!screen) return;
    evaluateAchievements(false);
    renderAchievements();
    screen.classList.remove("hidden");
    screen.setAttribute("aria-hidden", "false");
    if (ui.mainMenu) ui.mainMenu.inert = true;
    backButton?.focus({ preventScroll: true });
  }

  function closeAchievements() {
    if (!screen) return;
    screen.classList.add("hidden");
    screen.setAttribute("aria-hidden", "true");
    if (ui.mainMenu) ui.mainMenu.inert = false;
    menuButton?.focus({ preventScroll: true });
  }

  function survivalTerminology(value) {
    if (typeof value !== "string") return value;
    return value.replace(/\bEndless\b/g, "Survival").replace(/\bendless\b/g, "survival");
  }

  function normalizeDefinitionTerminology(definition) {
    if (!definition || typeof definition !== "object") return;
    [
      "name",
      "text",
      "description",
      "reward",
      "terrain",
      "threats",
      "mechanicText",
      "introText",
      "type"
    ].forEach(key => {
      if (typeof definition[key] === "string") {
        definition[key] = survivalTerminology(definition[key]);
      }
    });
  }

  function configureSurvivalTerminology() {
    const researchTree = globalThis.__bioCoreResearchTree136
      || globalThis.__bioCoreResearchTree133
      || globalThis.__bioCoreResearchTree127;
    [
      modeDefinitions,
      endlessVariantDefinitions,
      mapDefinitions,
      arsenalDefinitions,
      researchTree?.nodes,
      researchTree?.synergies,
      typeof perkPool !== "undefined" ? perkPool : null
    ].forEach(collection => {
      if (Array.isArray(collection)) collection.forEach(normalizeDefinitionTerminology);
    });
  }

  function normalizeVisibleTerminology(root) {
    if (!root) return;
    [root, ...root.querySelectorAll("[title], [aria-label]")].forEach(element => {
      ["title", "aria-label"].forEach(attribute => {
        if (!element.hasAttribute?.(attribute)) return;
        const value = element.getAttribute(attribute);
        const normalized = survivalTerminology(value);
        if (normalized !== value) element.setAttribute(attribute, normalized);
      });
    });
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let node = walker.nextNode();
    while (node) {
      const normalized = survivalTerminology(node.nodeValue);
      if (normalized !== node.nodeValue) node.nodeValue = normalized;
      node = walker.nextNode();
    }
  }

  function configureDifficultyScaling() {
    const balance = globalThis.__bioCoreBalance129;
    const profiles = balance?.difficultyProfiles;
    if (profiles) {
      Object.assign(profiles.survivor, {
        hp: 1,
        count: 1,
        damage: 1,
        speed: 1,
        armorBonus: 0,
        eliteSquads: false,
        summary: "Campaign threat x1: standard enemy HP, horde size and Reactor damage."
      });
      Object.assign(profiles.veteran, {
        hp: 2,
        count: 2,
        damage: 2,
        speed: 1,
        armorBonus: 0,
        eliteSquads: false,
        summary: "Campaign threat x2: enemy HP, horde size and Reactor damage are doubled."
      });
      Object.assign(profiles.apocalypse, {
        hp: 4,
        count: 4,
        damage: 4,
        speed: 1,
        armorBonus: 0,
        eliteSquads: false,
        summary: "Campaign threat x4: twice Veteran and four times Novice enemy HP, horde size and Reactor damage."
      });
    }

    const campaignDescriptions = {
      survivor: {
        name: "Novice",
        multiplier: 1,
        reward: "Campaign threat x1. Complete the Campaign to unlock Veteran and the Novice completion achievement."
      },
      veteran: {
        name: "Veteran",
        multiplier: 2,
        reward: "Campaign threat x2. Enemy HP, horde size and Reactor damage are doubled. Complete it to unlock Apocalypse and the Veteran achievement."
      },
      apocalypse: {
        name: "Apocalypse",
        multiplier: 4,
        reward: "Campaign threat x4, exactly x2 Veteran. Complete it to unlock the final Campaign achievement."
      }
    };

    difficultyDefinitions.forEach(definition => {
      const copy = campaignDescriptions[definition.id];
      if (!copy) return;
      definition.name = copy.name;
      definition.multiplier = copy.multiplier;
      definition.reward = copy.reward;
      delete definition.endlessUnlock;
    });

    const campaignMode = modeDefinitions.find(mode => mode.id === "campaign");
    const survivalMode = modeDefinitions.find(mode => mode.id === "endless");
    if (campaignMode) {
      campaignMode.name = "Campaign";
      campaignMode.text = "Finite story missions with permanent Research progression and three Campaign difficulty tiers.";
    }
    if (survivalMode) {
      survivalMode.name = "Survival";
      survivalMode.text = "Infinite score challenge. Choose Ranked rules or a Research-enabled run, then hold the arena for as long as possible.";
    }
  }

  function enhanceMenuCards() {
    const modeCards = [...document.querySelectorAll("#modeList .mode-card")];
    modeCards.forEach((card, index) => {
      const definition = modeDefinitions[index];
      if (!definition) return;
      card.dataset.modeId = definition.id;
      card.setAttribute("aria-pressed", String(state.runMode === definition.id));
    });
    const definitions = state.runMode === "endless" ? endlessVariantDefinitions : difficultyDefinitions;
    const difficultyCards = [...document.querySelectorAll("#difficultyList .difficulty-card")];
    difficultyCards.forEach((card, index) => {
      const definition = definitions[index];
      if (!definition) return;
      card.dataset.difficultyId = definition.id;
      const active = state.runMode === "endless"
        ? state.endlessVariantId === definition.id
        : state.selectedDifficultyId === definition.id;
      card.setAttribute("aria-pressed", String(active));
    });
    if (difficultyColumnTitle) {
      difficultyColumnTitle.textContent = state.runMode === "endless" ? "Survival Rules" : "Difficulty";
    }
  }

  function scheduleInspectorRefresh(tower) {
    if (inspectorRefreshQueued || state.selectedPlacedTower !== tower || state.screen !== "game") return;
    inspectorRefreshQueued = true;
    requestAnimationFrame(() => {
      inspectorRefreshQueued = false;
      if (state.selectedPlacedTower !== tower || !state.towers.includes(tower) || state.screen !== "game") return;
      buildTowerInspector();
      ui.towerInspector.classList.remove("xp-updated-v140");
      void ui.towerInspector.offsetWidth;
      ui.towerInspector.classList.add("xp-updated-v140");
      window.setTimeout(() => ui.towerInspector.classList.remove("xp-updated-v140"), 280);
    });
  }

  function observeTower(tower, countConstruction = true) {
    if (!tower || typeof tower !== "object") return;
    if (!seenTowers.has(tower)) {
      seenTowers.add(tower);
      if (countConstruction) {
        stats.towersBuilt += 1;
        markDirty();
      }
    }
    if ((tower.level || 1) >= 10 && !seenMaxedTowers.has(tower)) {
      seenMaxedTowers.add(tower);
      stats.maxedTowers += 1;
      if (["plasma", "frost", "sniper", "tesla", "cannon"].includes(tower.id)) {
        stats.maxedTowerTypes[tower.id] = true;
      }
      markDirty();
    }
    if (tower.evolution && !seenEvolutions.has(tower)) {
      seenEvolutions.add(tower);
      stats.evolutionsChosen += 1;
      markDirty();
    }
  }

  function observeRuntimeEntities() {
    state.towers.forEach(tower => observeTower(tower));
    const platforms = globalThis.__bioCoreSiege124?.state?.platforms || [];
    platforms.forEach(platform => {
      if (seenPlatforms.has(platform)) return;
      seenPlatforms.add(platform);
      stats.platformsBuilt += 1;
      markDirty();
    });
    if (state.runMode === "endless") {
      if (state.wave > stats.survivalHighestWave) {
        stats.survivalHighestWave = state.wave;
        markDirty();
      }
      if (state.score > stats.survivalHighestScore) {
        stats.survivalHighestScore = state.score;
        markDirty();
      }
    }
  }

  configureSurvivalTerminology();
  configureDifficultyScaling();

  const buildModeListBefore140 = buildModeList;
  buildModeList = function buildModeListV140(...args) {
    const result = buildModeListBefore140(...args);
    enhanceMenuCards();
    normalizeVisibleTerminology(ui.modeList);
    return result;
  };

  const buildDifficultyListBefore140 = buildDifficultyList;
  buildDifficultyList = function buildDifficultyListV140(...args) {
    const result = buildDifficultyListBefore140(...args);
    enhanceMenuCards();
    normalizeVisibleTerminology(ui.difficultyList);
    return result;
  };

  const buildMapListBefore140 = buildMapList;
  buildMapList = function buildMapListV140(...args) {
    const result = buildMapListBefore140(...args);
    enhanceMenuCards();
    normalizeVisibleTerminology(ui.mainMenu);
    return result;
  };

  const gainTowerExperienceBefore140 = gainTowerExperience;
  gainTowerExperience = function gainTowerExperienceV140(tower, amount) {
    const previousLevel = tower?.level || 1;
    const previousXp = tower?.xp || 0;
    const result = gainTowerExperienceBefore140(tower, amount);
    observeTower(tower, false);
    if ((tower?.level || 1) !== previousLevel || (tower?.xp || 0) !== previousXp) {
      scheduleInspectorRefresh(tower);
    }
    return result;
  };

  const applyTowerEvolutionBefore140 = applyTowerEvolution;
  applyTowerEvolution = function applyTowerEvolutionV140(tower, evolutionId) {
    const result = applyTowerEvolutionBefore140(tower, evolutionId);
    observeTower(tower, false);
    evaluateAchievements(true);
    return result;
  };

  const placeTowerBefore140 = placeTower;
  placeTower = function placeTowerV140(...args) {
    const existing = new Set(state.towers);
    const result = placeTowerBefore140(...args);
    state.towers.forEach(tower => {
      if (!existing.has(tower)) observeTower(tower, true);
    });
    return result;
  };

  const completeWaveBefore140 = completeWave;
  completeWave = function completeWaveV140(...args) {
    const previousWave = state.wave;
    const mode = state.runMode;
    const result = completeWaveBefore140(...args);
    const advanced = Math.max(0, state.wave - previousWave);
    if (advanced > 0) {
      stats.wavesCompleted += advanced;
      if (mode === "endless") {
        stats.survivalHighestWave = Math.max(stats.survivalHighestWave, state.wave);
        stats.survivalHighestScore = Math.max(stats.survivalHighestScore, state.score);
      }
      markDirty();
      evaluateAchievements(true);
    }
    return result;
  };

  const completeRunBefore140 = completeRun;
  completeRun = function completeRunV140(result, ...args) {
    const wasEnded = state.runEnded;
    const mode = state.runMode;
    const stability = state.stability;
    const victory = result === true || result === "victory";
    const output = completeRunBefore140(result, ...args);
    if (!wasEnded && state.runEnded) {
      if (mode === "campaign" && victory) {
        if (stability >= 99.5) stats.perfectCampaignMissions += 1;
        if (stability <= 5) stats.closeCallVictories += 1;
      }
      if (mode === "endless") {
        stats.survivalHighestWave = Math.max(stats.survivalHighestWave, state.wave);
        stats.survivalHighestScore = Math.max(stats.survivalHighestScore, state.score);
      }
      markDirty();
      evaluateAchievements(true);
      flushProfile();
    }
    return output;
  };

  const buildArsenalBefore140 = buildArsenal;
  buildArsenal = function buildArsenalV140(...args) {
    const result = buildArsenalBefore140(...args);
    normalizeVisibleTerminology(ui.arsenalScreen || ui.arsenalGrid);
    queueMicrotask(() => {
      evaluateAchievements(true);
      if (achievementsOpen()) renderAchievements();
    });
    return result;
  };

  const setScreenBefore140 = setScreen;
  setScreen = function setScreenV140(nextScreen, ...args) {
    if (nextScreen !== "menu" && achievementsOpen()) closeAchievements();
    const result = setScreenBefore140(nextScreen, ...args);
    queueMicrotask(() => normalizeVisibleTerminology(document.querySelector(".game-panel")));
    return result;
  };

  const updateBefore140 = update;
  let achievementFrame140 = 1;
  const spawnEnemyBefore140 = spawnEnemy;
  spawnEnemy = function spawnEnemyV140(...args) {
    const beforeLength = state.enemies.length;
    const result = spawnEnemyBefore140(...args);
    for (let index = beforeLength; index < state.enemies.length; index += 1) {
      const enemy = state.enemies[index];
      enemy.achievementObservedHp140 = Math.max(0, finiteNumber(enemy.hp));
    }
    if (result && !Number.isFinite(result.achievementObservedHp140)) {
      result.achievementObservedHp140 = Math.max(0, finiteNumber(result.hp));
    }
    return result;
  };
  globalThis.__bioCoreEnemyLifecycle144?.addDeathListener?.(enemy => {
    if (!globalThis.__bioCoreSiege124?.enabled?.()) return;
    const remainingHp = Math.max(0, finiteNumber(enemy.hp));
    const observedHp = Number.isFinite(enemy.achievementObservedHp140)
      ? enemy.achievementObservedHp140
      : remainingHp;
    const damage = Math.max(0, observedHp - remainingHp);
    if (damage > 0) stats.damage += damage;
    stats.kills += 1;
    if (enemy.boss) stats.bossKills += 1;
    enemy.achievementObservedHp140 = remainingHp;
    markDirty();
  });
  update = function updateV140(delta) {
    if (globalThis.__bioCoreSiege124?.enabled?.()) {
      const result = updateBefore140(delta);
      let frameDamage = 0;
      state.enemies.forEach(enemy => {
        const remainingHp = Math.max(0, finiteNumber(enemy.hp));
        const observedHp = Number.isFinite(enemy.achievementObservedHp140)
          ? enemy.achievementObservedHp140
          : remainingHp;
        if (remainingHp < observedHp) frameDamage += observedHp - remainingHp;
        enemy.achievementObservedHp140 = remainingHp;
      });
      if (frameDamage > 0) {
        stats.damage += frameDamage;
        markDirty();
      }
      observeRuntimeEntities();
      const frameSeconds = Math.max(0, finiteNumber(delta));
      evaluationTimer += frameSeconds;
      saveTimer += frameSeconds;
      if (evaluationTimer >= 0.45) {
        evaluationTimer = 0;
        evaluateAchievements(true);
      }
      if (dirty && saveTimer >= 2) flushProfile();
      return result;
    }
    const enemySnapshots = state.enemies.slice();
    enemySnapshots.forEach(enemy => {
      enemy.achievementHpBefore140 = Math.max(0, finiteNumber(enemy.hp));
      enemy.achievementBossBefore140 = Boolean(enemy.boss);
    });
    const result = updateBefore140(delta);
    achievementFrame140 += 1;
    if (achievementFrame140 >= 2147483000) achievementFrame140 = 1;
    state.enemies.forEach(enemy => {
      enemy.achievementSurvivorFrame140 = achievementFrame140;
    });
    let frameDamage = 0;
    let frameKills = 0;
    let frameBossKills = 0;

    enemySnapshots.forEach(enemy => {
      const remainingHp = Math.max(0, finiteNumber(enemy.hp));
      if (remainingHp < enemy.achievementHpBefore140) {
        frameDamage += enemy.achievementHpBefore140 - remainingHp;
      }
      if (enemy.achievementSurvivorFrame140 !== achievementFrame140 && enemy.hp <= 0) {
        frameKills += 1;
        if (enemy.achievementBossBefore140) frameBossKills += 1;
      }
    });

    if (frameDamage > 0 || frameKills > 0 || frameBossKills > 0) {
      stats.damage += frameDamage;
      stats.kills += frameKills;
      stats.bossKills += frameBossKills;
      markDirty();
    }

    observeRuntimeEntities();
    const frameSeconds = Math.max(0, finiteNumber(delta));
    evaluationTimer += frameSeconds;
    saveTimer += frameSeconds;
    if (evaluationTimer >= 0.45) {
      evaluationTimer = 0;
      evaluateAchievements(true);
    }
    if (dirty && saveTimer >= 2) flushProfile();
    return result;
  };

  menuButton?.addEventListener("click", openAchievements);
  backButton?.addEventListener("click", closeAchievements);
  screen?.addEventListener("click", event => {
    if (event.target === screen) closeAchievements();
  });
  filters?.addEventListener("click", event => {
    const button = event.target.closest("[data-achievement-filter]");
    if (!button) return;
    activeFilter = button.dataset.achievementFilter;
    filters.querySelectorAll("button").forEach(item => {
      item.classList.toggle("active", item === button);
    });
    renderAchievements();
  });
  window.addEventListener("keydown", event => {
    if (event.key !== "Escape" || !achievementsOpen()) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    closeAchievements();
  }, true);
  window.addEventListener("beforeunload", flushProfile);

  buildModeList();
  buildDifficultyList();
  buildMapList();
  evaluateAchievements(false);
  updateMenuAchievementCount();
  normalizeVisibleTerminology(document.querySelector(".game-panel"));
  flushProfile();

  globalThis.__bioCoreAchievements140 = {
    version: VERSION,
    eventName: ACHIEVEMENT_EVENT,
    definitions: achievementDefinitions.map(definition => ({
      id: definition.id,
      steamId: definition.id,
      name: definition.name,
      category: definition.category,
      description: definition.description
    })),
    open: openAchievements,
    close: closeAchievements,
    evaluate: evaluateAchievements,
    render: renderAchievements,
    flush: flushProfile,
    snapshot: () => ({
      version: VERSION,
      unlocked: achievementDefinitions
        .filter(definition => achievementUnlocked(definition.id))
        .map(definition => definition.id),
      stats: {
        ...stats,
        maxedTowerTypes: { ...stats.maxedTowerTypes }
      },
      achievements: achievementDefinitions.map(definition => ({
        id: definition.id,
        unlocked: achievementUnlocked(definition.id),
        ...definitionProgress(definition)
      }))
    }),
    steamManifest: () => achievementDefinitions.map(definition => ({
      api_name: definition.id,
      display_name: definition.name,
      description: definition.description
    }))
  };

  globalThis.__bioCoreV140 = {
    version: VERSION,
    campaignDifficulty: () => ({
      id: state.selectedDifficultyId,
      name: currentDifficulty().name,
      multiplier: currentDifficulty().multiplier,
      profile: { ...(globalThis.__bioCoreBalance129?.difficultyProfiles?.[state.selectedDifficultyId] || {}) }
    }),
    towerExperience: tower => ({
      level: tower?.level || 1,
      xp: tower?.xp || 0,
      required: towerXpToNextLevel(tower?.level || 1)
    })
  };
})();
