/* BioCore Defense v139 adaptive audio runtime */
(() => {
  "use strict";

  const VERSION = 139;
  const STORAGE_KEY = "biocoreAudioSettingsV139";
  const LEGACY_STORAGE_KEYS = ["biocoreAudioSettingsV138", "biocoreAudioSettingsV137"];
  const LOCAL_FILE_MODE = window.location.protocol === "file:";
  const DEFAULTS = {
    master: 0.78,
    music: 0.64,
    sfx: 0.76,
    ui: 0.7,
    ambience: 0.52,
    reducedHigh: false,
    reducedBass: false,
    mono: false,
    muteUnfocused: true
  };

  const EVENT_COUNTS = {
    ui_hover: 3, ui_press_primary: 3, ui_press_secondary: 2, ui_back: 1, ui_confirm: 3,
    ui_cancel: 2, ui_error: 3, ui_tab_change: 2, ui_panel_open: 2, ui_panel_close: 2,
    ui_pause_on: 1, ui_pause_off: 1, ui_speed_2x: 1, ui_speed_1x: 1,
    ui_tutorial_open: 1, ui_tutorial_focus: 2, ui_tutorial_step_complete: 2,
    ui_tutorial_complete: 1, ui_tutorial_skip: 1, ui_campaign_node_select: 3,
    ui_mission_brief_open: 1, ui_mission_launch: 1, ui_draft_open: 1,
    ui_draft_card_pick: 3, ui_draft_lab_rare: 1, ui_lab_open: 1,
    ui_lab_branch_focus: 3, ui_lab_research_buy: 3, ui_lab_synergy_ready: 1,
    ui_lab_not_enough_cores: 2, sfx_grid_valid: 2, sfx_grid_invalid: 2,
    sfx_platform_place: 3, sfx_platform_damage: 4, sfx_platform_destroy: 3,
    sfx_platform_repair: 2, sfx_tower_install: 3, sfx_tower_upgrade: 3,
    sfx_tower_evolution_pick: 2, sfx_tower_apex_online: 2, sfx_tower_remove: 2,
    sfx_refinery_place: 2, sfx_refinery_batch_complete: 2, sfx_plasma_fire: 4,
    sfx_plasma_hit: 5, sfx_plasma_bounce: 3, sfx_plasma_overcharge: 3,
    sfx_plasma_fusion_fire: 3, sfx_frost_pulse: 4, sfx_frost_contact: 4, sfx_frost_freeze: 4,
    sfx_frost_shatter: 4, sfx_sniper_charge: 2, sfx_sniper_fire: 5,
    sfx_sniper_hit: 4, sfx_tesla_arc_start: 4, sfx_tesla_overheat: 3,
    sfx_cannon_fire: 5, sfx_cannon_impact: 5, sfx_cannon_aftershock: 3,
    sfx_enemy_spawn: 4, sfx_enemy_death: 6, sfx_enemy_brute_death: 3,
    sfx_enemy_split: 3, sfx_enemy_burrow: 3, sfx_enemy_flyer: 3,
    sfx_boss_warning: 1, sfx_boss_phase: 2, sfx_boss_death: 3,
    sfx_mother_roar: 2, sfx_orbital_warning: 1, sfx_orbital_strike: 2,
    sfx_reactor_hit: 4, sfx_reactor_critical: 1, sfx_reactor_stabilize: 2,
    sfx_wave_start: 2, sfx_wave_clear: 2, sfx_victory: 1, sfx_defeat: 1,
    sfx_orbital_laser_deploy: 2, sfx_solar_lance_deploy: 2,
    sfx_orbital_sweep_deploy: 2, sfx_gravity_well_deploy: 2,
    sfx_gravity_well_collapse: 2
  };

  const EVENT_GROUPS = {
    ui: new Set(Object.keys(EVENT_COUNTS).filter(id => id.startsWith("ui_"))),
    critical: new Set(Object.keys(EVENT_COUNTS).filter(id => /boss|reactor|victory|defeat|wave/.test(id))),
    abilities: new Set(Object.keys(EVENT_COUNTS).filter(id => /orbital|gravity|solar/.test(id))),
    towers: new Set(Object.keys(EVENT_COUNTS).filter(id => /plasma|frost|sniper|tesla|cannon|tower|platform|refinery|grid/.test(id)))
  };

  const AMBIENCE_BY_MAP = {
    harbor: "amb_map_harbor_loop",
    biomassRefinery: "amb_map_biomass_refinery_loop",
    twinBreach: "amb_map_twin_breach_loop",
    cryoCanyon: "amb_map_cryo_canyon_loop",
    orbitalHighway: "amb_map_orbital_highway_loop",
    shatteredDistrict: "amb_map_shattered_district_loop",
    brokenMetro: "amb_map_broken_metro_loop",
    motherNest: "amb_map_mother_nest_loop",
    reactorRing: "amb_map_reactor_ring_loop",
    movingConvoy: "amb_map_moving_convoy_loop",
    orbitalCore: "amb_map_ground_zero_loop"
  };

  const LOOP_GROUPS = {
    mus_menu_ai_core_loop: "music",
    mus_campaign_ruined_planet_loop: "music",
    mus_lab_neural_lattice_loop: "music",
    mus_combat_pulse_loop: "music",
    mus_combat_harmony_loop: "music",
    mus_combat_pressure_loop: "music",
    mus_combat_danger_loop: "music",
    mus_boss_foundation_loop: "music",
    mus_boss_mother_nest_loop: "music",
    mus_boss_orbital_sovereign_loop: "music",
    sfx_tesla_arc_loop: "towers",
    sfx_orbital_laser_loop: "abilities",
    sfx_solar_lance_loop: "abilities",
    sfx_orbital_sweep_loop: "abilities",
    sfx_gravity_well_loop: "abilities",
    sfx_refinery_idle_loop: "ambience",
    ...Object.fromEntries(Object.values(AMBIENCE_BY_MAP).map(id => [id, "ambience"]))
  };

  const GROUP_LIMITS = { ui: 4, towers: 22, enemies: 10, abilities: 5, critical: 6 };
  const BASE_GROUP_GAIN = { ui: 0.72, towers: 0.58, enemies: 0.5, abilities: 0.78, critical: 0.86, music: 0.82, ambience: 0.68 };
  const EVENT_COOLDOWNS = {
    ui_hover: 0.055, sfx_enemy_spawn: 0.32, sfx_enemy_death: 0.075,
    sfx_enemy_flyer: 0.45, sfx_frost_pulse: 0.42, sfx_frost_contact: 0.42, sfx_plasma_hit: 0.045,
    sfx_reactor_hit: 0.22, sfx_grid_valid: 0.12, sfx_grid_invalid: 0.12
  };

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function smoothstep(min, max, value) {
    const t = clamp((value - min) / Math.max(0.0001, max - min), 0, 1);
    return t * t * (3 - 2 * t);
  }

  function loadSettings() {
    try {
      const stored = localStorage.getItem(STORAGE_KEY)
        || LEGACY_STORAGE_KEYS.map(key => localStorage.getItem(key)).find(Boolean)
        || "{}";
      return { ...DEFAULTS, ...JSON.parse(stored) };
    } catch {
      return { ...DEFAULTS };
    }
  }

  function saveSettings(settings) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Local files can deny storage. Audio still works for this session.
    }
  }

  function groupForEvent(id) {
    if (EVENT_GROUPS.ui.has(id)) return "ui";
    if (EVENT_GROUPS.critical.has(id)) return "critical";
    if (EVENT_GROUPS.abilities.has(id)) return "abilities";
    if (EVENT_GROUPS.towers.has(id)) return "towers";
    return "enemies";
  }

  class AudioVoice {
    constructor(engine, id, group, loop = false) {
      this.engine = engine;
      this.id = id;
      this.group = group;
      this.loop = loop;
      this.target = 0;
      this.level = 0;
      this.startedAt = performance.now();
      this.priority = 0;
      this.panValue = 0;
      this.audio = new Audio(engine.pathFor(id));
      this.audio.preload = loop ? "auto" : "metadata";
      this.audio.loop = loop;
      this.audio.playsInline = true;
      this.audio.setAttribute("playsinline", "");
      this.audio.volume = 0;
      this.audio.addEventListener("ended", () => {
        if (!this.loop) this.engine.releaseVoice(this);
      });
      this.gain = null;
      this.panner = null;
      this.filter = null;
      this.connected = false;
    }

    connect() {
      const engine = this.engine;
      if (engine.localFileMode || !engine.context || this.connected) return;
      try {
        const source = engine.context.createMediaElementSource(this.audio);
        this.filter = engine.context.createBiquadFilter();
        this.filter.type = "lowpass";
        this.filter.frequency.value = engine.settings.reducedHigh && this.group !== "music" ? 7200 : 19000;
        this.panner = engine.context.createStereoPanner ? engine.context.createStereoPanner() : engine.context.createGain();
        if (this.panner.pan) this.panner.pan.value = engine.settings.mono ? 0 : this.panValue;
        this.gain = engine.context.createGain();
        this.gain.gain.value = 0;
        source.connect(this.filter).connect(this.panner).connect(this.gain).connect(engine.buses[this.group] || engine.buses.towers);
        this.connected = true;
      } catch {
        this.connected = false;
      }
    }

    play({ volume = 1, pan = 0, rate = 1, priority = 0, seek = null } = {}) {
      this.panValue = clamp(pan, -1, 1);
      this.priority = priority;
      this.startedAt = performance.now();
      this.target = clamp(volume, 0, 1.25);
      this.audio.playbackRate = clamp(rate, 0.75, 1.3);
      this.connect();
      if (this.panner?.pan) this.panner.pan.setValueAtTime(this.engine.settings.mono ? 0 : this.panValue, this.engine.context.currentTime);
      if (seek !== null && Number.isFinite(this.audio.duration) && this.audio.duration > 0) {
        this.audio.currentTime = seek % this.audio.duration;
      }
      this.audio.currentTime = seek === null ? 0 : this.audio.currentTime;
      const promise = this.audio.play();
      if (promise?.catch) promise.catch(() => this.engine.markBlocked());
      return this;
    }

    stop(fade = 0.08) {
      this.target = 0;
      if (fade <= 0) {
        this.level = 0;
        this.audio.pause();
        if (!this.loop) this.engine.releaseVoice(this);
      }
    }

    tick(dt) {
      const speed = this.target > this.level ? 5.2 : this.loop ? 2.8 : 14;
      this.level += (this.target - this.level) * (1 - Math.exp(-dt * speed));
      if (this.connected && this.gain) {
        this.gain.gain.setTargetAtTime(this.level, this.engine.context.currentTime, 0.025);
        this.audio.volume = 1;
      } else {
        this.audio.volume = clamp(this.level * this.engine.directGain(this.group), 0, 1);
      }
      if (this.loop && this.target <= 0.0001 && this.level < 0.002 && !this.audio.paused) {
        this.audio.pause();
      }
    }
  }

  class BioCoreAudioEngine {
    constructor() {
      this.version = VERSION;
      this.settings = loadSettings();
      this.extension = this.chooseExtension();
      this.localFileMode = LOCAL_FILE_MODE;
      this.context = null;
      this.masterInput = null;
      this.buses = {};
      this.voices = new Set();
      this.loops = new Map();
      this.activeByGroup = new Map();
      this.lastEventAt = new Map();
      this.lastVariant = new Map();
      this.unlocked = false;
      this.blocked = false;
      this.musicEpoch = performance.now() / 1000;
      this.currentScene = "";
      this.currentAmbience = "";
      this.duckUntil = 0;
      this.focused = document.visibilityState !== "hidden";
      this.lastTick = performance.now();
      this.telemetry = { eventsPlayed: 0, eventsLimited: 0, scenes: 0 };
      this.panel = null;
      this.bindUnlock();
      this.bindUiSounds();
      this.applySettings();
      requestAnimationFrame(time => this.tick(time));
    }

    chooseExtension() {
      const probe = document.createElement("audio");
      return probe.canPlayType('audio/ogg; codecs="vorbis"') ? "ogg" : "mp3";
    }

    pathFor(id) {
      return `audio/${this.extension}/${id}.${this.extension}`;
    }

    markBlocked() {
      this.blocked = true;
      document.querySelectorAll("[data-options-open], [data-audio-open]").forEach(button => button.classList.add("audio-needs-gesture"));
    }

    createGraph() {
      if (this.localFileMode || this.context) return;
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return;
      try {
        this.context = new AudioContextClass({ latencyHint: "interactive" });
        this.masterInput = this.context.createGain();
        const bass = this.context.createBiquadFilter();
        bass.type = "lowshelf";
        bass.frequency.value = 180;
        bass.gain.value = this.settings.reducedBass ? -8 : 0;
        this.bassFilter = bass;
        const high = this.context.createBiquadFilter();
        high.type = "lowpass";
        high.frequency.value = this.settings.reducedHigh ? 8500 : 20000;
        this.highFilter = high;
        this.masterGain = this.context.createGain();
        this.masterGain.gain.value = this.settings.master;
        this.masterInput.connect(bass).connect(high).connect(this.masterGain).connect(this.context.destination);
        ["ui", "towers", "enemies", "abilities", "critical", "music", "ambience"].forEach(group => {
          const bus = this.context.createGain();
          const category = group === "music" ? this.settings.music
            : group === "ambience" ? this.settings.ambience
              : group === "ui" ? this.settings.ui : this.settings.sfx;
          const duck = group === "music" && performance.now() < this.duckUntil ? 0.68 : 1;
          bus.gain.value = category * (BASE_GROUP_GAIN[group] || 0.6) * duck;
          bus.connect(this.masterInput);
          this.buses[group] = bus;
        });
        this.voices.forEach(voice => voice.connect());
      } catch {
        this.context = null;
      }
    }

    async unlock() {
      this.createGraph();
      if (this.context?.state === "suspended") {
        try { await this.context.resume(); } catch { /* continue with media elements */ }
      }
      this.unlocked = true;
      this.blocked = false;
      document.querySelectorAll("[data-options-open], [data-audio-open]").forEach(button => button.classList.remove("audio-needs-gesture"));
      this.applySettings();
      this.syncScene(true);
    }

    bindUnlock() {
      const unlock = () => this.unlock();
      window.addEventListener("pointerdown", unlock, { capture: true, passive: true });
      window.addEventListener("keydown", unlock, { capture: true });
      document.addEventListener("visibilitychange", () => {
        this.focused = document.visibilityState !== "hidden";
        this.applySettings();
      });
    }

    directGain(group) {
      const focus = this.settings.muteUnfocused && !this.focused ? 0 : 1;
      const category = group === "music" ? this.settings.music
        : group === "ambience" ? this.settings.ambience
          : group === "ui" ? this.settings.ui : this.settings.sfx;
      const duck = group === "music" && performance.now() < this.duckUntil ? 0.68 : 1;
      return this.settings.master * category * (BASE_GROUP_GAIN[group] || 0.6) * focus * duck;
    }

    applySettings() {
      saveSettings(this.settings);
      if (this.masterGain && this.context) {
        const focus = this.settings.muteUnfocused && !this.focused ? 0 : 1;
        this.masterGain.gain.setTargetAtTime(this.settings.master * focus, this.context.currentTime, 0.04);
        this.bassFilter.gain.setTargetAtTime(this.settings.reducedBass ? -8 : 0, this.context.currentTime, 0.04);
        this.highFilter.frequency.setTargetAtTime(this.settings.reducedHigh ? 8500 : 20000, this.context.currentTime, 0.04);
        Object.entries(this.buses).forEach(([group, bus]) => {
          const category = group === "music" ? this.settings.music
            : group === "ambience" ? this.settings.ambience
              : group === "ui" ? this.settings.ui : this.settings.sfx;
          const duck = group === "music" && performance.now() < this.duckUntil ? 0.68 : 1;
          bus.gain.setTargetAtTime(category * (BASE_GROUP_GAIN[group] || 0.6) * duck, this.context.currentTime, 0.04);
        });
      }
      this.voices.forEach(voice => {
        if (voice.panner?.pan && this.context) {
          voice.panner.pan.setTargetAtTime(this.settings.mono ? 0 : voice.panValue, this.context.currentTime, 0.03);
        }
        if (voice.filter && this.context) {
          voice.filter.frequency.setTargetAtTime(this.settings.reducedHigh && voice.group !== "music" ? 7200 : 19000, this.context.currentTime, 0.04);
        }
      });
      this.syncSettingsUi();
    }

    releaseVoice(voice) {
      this.voices.delete(voice);
      this.activeByGroup.get(voice.group)?.delete(voice);
    }

    enforceLimit(group, priority) {
      const set = this.activeByGroup.get(group) || new Set();
      this.activeByGroup.set(group, set);
      const limit = GROUP_LIMITS[group] || 12;
      if (set.size < limit) return true;
      const candidates = [...set].filter(voice => voice.priority <= priority).sort((a, b) => a.priority - b.priority || a.startedAt - b.startedAt);
      if (!candidates.length) {
        this.telemetry.eventsLimited += 1;
        return false;
      }
      candidates[0].stop(0);
      this.telemetry.eventsLimited += 1;
      return true;
    }

    eventAsset(id) {
      const count = EVENT_COUNTS[id] || 1;
      let variant = Math.floor(Math.random() * count) + 1;
      if (count > 1 && variant === this.lastVariant.get(id)) variant = variant % count + 1;
      this.lastVariant.set(id, variant);
      return `${id}_${String(variant).padStart(2, "0")}`;
    }

    play(id, options = {}) {
      if (!EVENT_COUNTS[id]) return null;
      const now = performance.now() / 1000;
      const cooldown = options.cooldown ?? EVENT_COOLDOWNS[id] ?? 0;
      if (now - (this.lastEventAt.get(id) || -Infinity) < cooldown) {
        this.telemetry.eventsLimited += 1;
        return null;
      }
      this.lastEventAt.set(id, now);
      const group = options.group || groupForEvent(id);
      const priority = options.priority ?? (group === "critical" ? 10 : group === "abilities" ? 7 : group === "ui" ? 6 : 2);
      if (!this.enforceLimit(group, priority)) return null;
      const asset = this.eventAsset(id);
      const voice = new AudioVoice(this, asset, group, false);
      this.voices.add(voice);
      if (!this.activeByGroup.has(group)) this.activeByGroup.set(group, new Set());
      this.activeByGroup.get(group).add(voice);
      const safePitch = group === "critical" || group === "ui";
      const rate = options.rate ?? (safePitch ? 1 : 0.98 + Math.random() * 0.04);
      const pan = this.settings.mono ? 0 : options.pan ?? this.worldPan(options.x);
      const playNow = () => voice.play({ volume: options.volume ?? 1, pan, rate, priority });
      if (options.delay) setTimeout(playNow, options.delay * 1000);
      else playNow();
      if (options.duck || group === "critical" || group === "abilities") {
        this.duck(options.duckDuration || (group === "abilities" ? 900 : 700));
      }
      this.telemetry.eventsPlayed += 1;
      return voice;
    }

    worldPan(x) {
      if (!Number.isFinite(x)) return 0;
      const width = typeof WORLD !== "undefined" && WORLD?.width ? WORLD.width : 1280;
      return clamp((x / width) * 2 - 1, -0.88, 0.88);
    }

    duck(milliseconds = 800) {
      this.duckUntil = Math.max(this.duckUntil, performance.now() + milliseconds);
      this.applySettings();
    }

    ensureLoop(id) {
      if (this.loops.has(id)) return this.loops.get(id);
      const group = LOOP_GROUPS[id] || "ambience";
      const voice = new AudioVoice(this, id, group, true);
      this.voices.add(voice);
      this.loops.set(id, voice);
      return voice;
    }

    setLoop(id, target, options = {}) {
      const voice = this.ensureLoop(id);
      voice.target = clamp(target, 0, 1.2);
      voice.panValue = options.pan || 0;
      voice.connect();
      if (voice.target > 0.001 && voice.audio.paused && this.unlocked) {
        const seek = options.sync ? Math.max(0, performance.now() / 1000 - this.musicEpoch) : null;
        voice.play({ volume: 0.001, pan: voice.panValue, priority: 1, seek });
        voice.target = clamp(target, 0, 1.2);
      }
      return voice;
    }

    setOnlySceneLoops(active) {
      Object.keys(LOOP_GROUPS).filter(id => id.startsWith("mus_")).forEach(id => {
        this.setLoop(id, active[id] || 0, { sync: id.startsWith("mus_combat") || id.startsWith("mus_boss") });
      });
    }

    syncScene(force = false) {
      if (typeof state === "undefined") return;
      const scene = state.screen || "menu";
      if (!force && scene === this.currentScene) return;
      this.currentScene = scene;
      this.telemetry.scenes += 1;
      if (scene === "menu") {
        this.setOnlySceneLoops({ mus_menu_ai_core_loop: 0.78 });
      } else if (scene === "campaign") {
        this.setOnlySceneLoops({ mus_campaign_ruined_planet_loop: 0.78 });
      } else if (scene === "arsenal") {
        this.setOnlySceneLoops({ mus_lab_neural_lattice_loop: 0.76 });
      } else if (scene === "game") {
        this.setOnlySceneLoops({ mus_combat_pulse_loop: 0.66, mus_combat_harmony_loop: 0.42 });
      } else {
        this.setOnlySceneLoops({});
      }
      this.syncAmbience(true);
    }

    syncAmbience(force = false) {
      if (typeof state === "undefined") return;
      const id = state.screen === "game" ? AMBIENCE_BY_MAP[currentMap?.()?.id] || "" : "";
      if (!force && id === this.currentAmbience) return;
      this.currentAmbience = id;
      Object.values(AMBIENCE_BY_MAP).forEach(asset => this.setLoop(asset, asset === id ? 0.72 : 0));
    }

    adaptiveMix() {
      if (typeof state === "undefined" || state.screen !== "game") return;
      const enemies = state.enemies || [];
      const count = enemies.length;
      const fronts = new Set(enemies.map(enemy => enemy.routeIndex || 0)).size;
      const boss = enemies.find(enemy => enemy.boss || enemy.type === "motherBeast" || enemy.type === "orbitalSovereign");
      const pressure = Math.max(smoothstep(18, 58, count), smoothstep(1, 4, fronts) * 0.72);
      const reactorDanger = 1 - smoothstep(20, 42, Number(state.stability ?? 100));
      const danger = Math.max(smoothstep(55, 115, count) * 0.8, reactorDanger);
      const paused = state.paused || state.runEnded || state.baseOverlayOpen;
      const bossMix = Boolean(boss);
      this.setLoop("mus_combat_pulse_loop", paused ? 0.2 : bossMix ? 0.16 : 0.66, { sync: true });
      this.setLoop("mus_combat_harmony_loop", paused ? 0.12 : bossMix ? 0.08 : 0.42 * (1 - danger * 0.22), { sync: true });
      this.setLoop("mus_combat_pressure_loop", paused || bossMix ? 0 : pressure * 0.72, { sync: true });
      this.setLoop("mus_combat_danger_loop", paused ? 0 : bossMix ? 0.12 : danger * 0.62, { sync: true });
      const mapId = currentMap?.()?.id;
      this.setLoop("mus_boss_foundation_loop", boss && mapId !== "motherNest" && mapId !== "orbitalCore" ? 0.74 : 0, { sync: true });
      this.setLoop("mus_boss_mother_nest_loop", boss && mapId === "motherNest" ? 0.82 : 0, { sync: true });
      this.setLoop("mus_boss_orbital_sovereign_loop", boss && mapId === "orbitalCore" ? 0.84 : 0, { sync: true });
    }

    buildSettingsUi() {
      const panel = document.createElement("section");
      panel.id = "audioSettings139";
      panel.className = "audio-settings-overlay hidden";
      panel.innerHTML = `
        <div class="audio-settings-card" role="dialog" aria-modal="true" aria-labelledby="audioSettingsTitle139">
          <div class="audio-settings-heading">
            <div><small>AUDIO SYSTEM v139</small><h2 id="audioSettingsTitle139">Sound and Music</h2></div>
            <button type="button" class="audio-settings-close" data-audio-close aria-label="Close audio settings">×</button>
          </div>
          <p class="audio-settings-description">Adaptive score, positional combat effects and individual mix controls.</p>
          <div class="audio-settings-sliders"></div>
          <div class="audio-settings-toggles"></div>
          <div class="audio-settings-footer"><span id="audioFormat139"></span><button type="button" data-audio-reset>Reset Mix</button></div>
        </div>`;
      document.querySelector(".game-panel")?.appendChild(panel);
      this.panel = panel;
      const sliders = [
        ["master", "Master"], ["music", "Music"], ["sfx", "Combat SFX"], ["ui", "Interface"], ["ambience", "Ambience"]
      ];
      const sliderHost = panel.querySelector(".audio-settings-sliders");
      sliders.forEach(([key, label]) => {
        const row = document.createElement("label");
        row.className = "audio-slider-row";
        row.innerHTML = `<span>${label}</span><input type="range" min="0" max="100" step="1" data-audio-setting="${key}"><output data-audio-output="${key}"></output>`;
        sliderHost.appendChild(row);
        row.querySelector("input").addEventListener("input", event => {
          this.settings[key] = Number(event.target.value) / 100;
          this.applySettings();
        });
      });
      const toggles = [
        ["reducedHigh", "Softer high frequencies", "Softens Tesla, Sniper and warning tones."],
        ["reducedBass", "Reduced bass", "Reduces Cannon, Gravity Well and boss low end."],
        ["mono", "Mono audio", "Centers positional effects for one speaker."],
        ["muteUnfocused", "Mute when unfocused", "Silences the game when another window is active."]
      ];
      const toggleHost = panel.querySelector(".audio-settings-toggles");
      toggles.forEach(([key, label, text]) => {
        const row = document.createElement("label");
        row.className = "audio-toggle-row";
        row.innerHTML = `<span><b>${label}</b><small>${text}</small></span><input type="checkbox" data-audio-setting="${key}"><i></i>`;
        toggleHost.appendChild(row);
        row.querySelector("input").addEventListener("change", event => {
          this.settings[key] = event.target.checked;
          this.applySettings();
          this.play("ui_confirm", { volume: 0.55 });
        });
      });
      panel.querySelector("[data-audio-close]").addEventListener("click", () => this.closeSettings());
      panel.querySelector("[data-audio-reset]").addEventListener("click", () => {
        this.settings = { ...DEFAULTS };
        this.applySettings();
        this.play("ui_confirm", { volume: 0.65 });
      });
      panel.addEventListener("pointerdown", event => {
        if (event.target === panel) this.closeSettings();
      });
      this.injectSettingsButtons();
      this.syncSettingsUi();
    }

    injectSettingsButtons() {
      const add = (host, label, className = "") => {
        if (!host || host.querySelector("[data-audio-open]")) return;
        const button = document.createElement("button");
        button.type = "button";
        button.dataset.audioOpen = "1";
        button.className = className;
        button.setAttribute("aria-label", "Sound and music settings");
        button.innerHTML = className.includes("hud-icon") ? '<span class="audio-speaker-glyph">◖))</span>' : label;
        button.addEventListener("click", () => this.openSettings());
        host.appendChild(button);
      };
      add(document.querySelector("#mainMenu .menu-actions"), "Audio");
      add(document.querySelector(".campaign-actions"), "Audio");
      add(document.querySelector(".arsenal-header"), "Audio", "audio-header-button");
      add(document.querySelector(".control-cluster"), "Audio", "hud-icon-button audio-hud-button");
    }

    syncSettingsUi() {
      if (!this.panel) return;
      Object.entries(this.settings).forEach(([key, value]) => {
        const input = this.panel.querySelector(`[data-audio-setting="${key}"]`);
        if (!input) return;
        if (input.type === "checkbox") input.checked = Boolean(value);
        else input.value = String(Math.round(Number(value) * 100));
        const output = this.panel.querySelector(`[data-audio-output="${key}"]`);
        if (output) output.textContent = `${Math.round(Number(value) * 100)}%`;
      });
      const format = this.panel.querySelector("#audioFormat139");
      if (format) {
        const transport = this.localFileMode ? "Local safe playback" : "Adaptive Web Audio mix";
        format.textContent = `${this.extension.toUpperCase()} - 48 kHz - ${transport}`;
      }
    }

    openSettings() {
      this.unlock();
      this.panel?.classList.remove("hidden");
      this.play("ui_panel_open", { volume: 0.7 });
    }

    closeSettings() {
      this.panel?.classList.add("hidden");
      this.play("ui_panel_close", { volume: 0.65 });
    }

    bindUiSounds() {
      let lastHover = null;
      document.addEventListener("pointerover", event => {
        const target = event.target.closest("button, .campaign-node, .arsenal-card, .research-node, .perk");
        if (!target || target === lastHover || target.disabled) return;
        lastHover = target;
        this.play("ui_hover", { volume: 0.32 });
      }, { passive: true });
      document.addEventListener("pointerout", event => {
        if (event.target.closest("button, .campaign-node, .arsenal-card, .research-node, .perk") === lastHover) lastHover = null;
      }, { passive: true });
      document.addEventListener("click", event => {
        const target = event.target.closest("button, .campaign-node, .arsenal-card, .research-node, .perk");
        if (!target || target.closest("#audioSettings139")) return;
        if (target.disabled || target.getAttribute("aria-disabled") === "true") {
          this.play("ui_error", { volume: 0.62 });
          return;
        }
        if (target.matches(".campaign-node")) this.play("ui_campaign_node_select", { volume: 0.68 });
        else if (target.id === "campaignStartButton") this.play("ui_mission_launch", { volume: 0.78, duck: true });
        else if (target.closest("#perkChoices")) this.play("ui_draft_card_pick", { volume: 0.72 });
        else if (/back|close|skip|cancel/i.test(`${target.id} ${target.className} ${target.textContent}`)) this.play("ui_back", { volume: 0.55 });
        else this.play("ui_press_primary", { volume: 0.45 });
      }, true);
      window.addEventListener("keydown", event => {
        if (event.code === "Escape" && !this.panel?.classList.contains("hidden")) this.closeSettings();
      });
    }

    tick(time) {
      const dt = clamp((time - this.lastTick) / 1000, 0, 0.1);
      this.lastTick = time;
      this.voices.forEach(voice => voice.tick(dt));
      this.applyDynamicBusDuck();
      requestAnimationFrame(next => this.tick(next));
    }

    applyDynamicBusDuck() {
      if (!this.context || !this.buses.music) return;
      const category = this.settings.music * BASE_GROUP_GAIN.music;
      const duck = performance.now() < this.duckUntil ? 0.68 : 1;
      this.buses.music.gain.setTargetAtTime(category * duck, this.context.currentTime, 0.06);
    }

    snapshot() {
      return {
        version: VERSION,
        unlocked: this.unlocked,
        blocked: this.blocked,
        extension: this.extension,
        localFileMode: this.localFileMode,
        transport: this.localFileMode ? "direct-media" : "web-audio",
        contextState: this.context?.state || "media-only",
        scene: this.currentScene,
        ambience: this.currentAmbience,
        activeVoices: this.voices.size,
        activeLoops: [...this.loops.entries()].filter(([, voice]) => voice.target > 0.01).map(([id, voice]) => ({ id, target: Number(voice.target.toFixed(3)), level: Number(voice.level.toFixed(3)) })),
        settings: { ...this.settings },
        telemetry: { ...this.telemetry }
      };
    }
  }

  const engine = new BioCoreAudioEngine();
  const monitor = {
    screen: null,
    mapId: null,
    runningWave: false,
    paused: false,
    speed: 1,
    stability: 100,
    runEnded: false,
    draftOpen: false,
    tutorialStep: "",
    tutorialActive: false,
    towers: new Map(),
    enemies: new Map(),
    platforms: new Map(),
    effects: new Map(),
    lastAdaptiveAt: 0,
    lastRefineryBatch: 0,
    finalStarted: false
  };

  function entitySnapshot() {
    return typeof state !== "undefined" && state ? state : null;
  }

  function towerSound(tower, kind = "fire") {
    const options = { x: tower.x, volume: 0.62 };
    if (tower.id === "plasma") {
      engine.play(tower.evolution === "fusion" ? "sfx_plasma_fusion_fire" : "sfx_plasma_fire", options);
      engine.play("sfx_plasma_hit", { x: tower.x, volume: 0.34, delay: 0.075 });
      if (tower.evolution === "fusion") engine.play("sfx_plasma_overcharge", { x: tower.x, volume: 0.4, delay: 0.09 });
    } else if (tower.id === "sniper") {
      engine.play("sfx_sniper_fire", { ...options, volume: 0.78, priority: 5 });
      engine.play("sfx_sniper_hit", { x: tower.x, volume: 0.52, delay: 0.08, priority: 4 });
    } else if (tower.id === "cannon") {
      engine.play("sfx_cannon_fire", { ...options, volume: 0.82, priority: 5 });
      engine.play("sfx_cannon_impact", { x: tower.x, volume: 0.72, delay: 0.11, priority: 5 });
      if (tower.evolution) engine.play("sfx_cannon_aftershock", { x: tower.x, volume: 0.36, delay: 0.34 });
    } else if (tower.id === "frost" && kind === "contact") {
      const targetScale = Math.min(1, 0.68 + (tower.frostHitTargetCount139 || 1) * 0.055);
      engine.play("sfx_frost_contact", {
        ...options,
        volume: 0.18 * targetScale,
        rate: 0.96 + Math.random() * 0.035,
        cooldown: 0.42
      });
    }
  }

  function monitorTowers(game) {
    const current = new Set(game.towers || []);
    for (const tower of current) {
      const previous = monitor.towers.get(tower);
      if (!previous) {
        engine.play(tower.id === "refinery" ? "sfx_refinery_place" : "sfx_tower_install", { x: tower.x, volume: 0.7 });
        monitor.towers.set(tower, {
          shots: tower.shotsFired || 0, level: tower.level || 1, evolution: tower.evolution || null,
          arc: Boolean(tower.arcActive), overheat: tower.overheatTimer || 0, pulse: tower.pulse || 0,
          charge: tower.chargeTimer || 0, frostContacts: tower.frostHitPulseCount139 || 0
        });
        continue;
      }
      const shots = tower.shotsFired || 0;
      if (shots > previous.shots && !["tesla", "frost", "refinery"].includes(tower.id)) towerSound(tower);
      if (tower.id === "frost" && (tower.frostHitPulseCount139 || 0) > previous.frostContacts) towerSound(tower, "contact");
      if (tower.id === "sniper" && (tower.chargeTimer || 0) > 0 && previous.charge <= 0) {
        engine.play("sfx_sniper_charge", { x: tower.x, volume: 0.34 });
      }
      if (tower.id === "tesla" && tower.arcActive && !previous.arc) {
        engine.play("sfx_tesla_arc_start", { x: tower.x, volume: 0.62 });
      }
      if (tower.id === "tesla" && (tower.overheatTimer || 0) > 0.2 && previous.overheat <= 0.2) {
        engine.play("sfx_tesla_overheat", { x: tower.x, volume: 0.48 });
      }
      if ((tower.level || 1) > previous.level) {
        engine.play((tower.level || 1) >= 10 ? "sfx_tower_apex_online" : "sfx_tower_upgrade", { x: tower.x, volume: 0.76 });
      }
      if (tower.evolution && tower.evolution !== previous.evolution) {
        engine.play("sfx_tower_evolution_pick", { x: tower.x, volume: 0.8, duck: true });
      }
      Object.assign(previous, {
        shots, level: tower.level || 1, evolution: tower.evolution || null,
        arc: Boolean(tower.arcActive), overheat: tower.overheatTimer || 0,
        pulse: tower.pulse || 0, charge: tower.chargeTimer || 0,
        frostContacts: tower.frostHitPulseCount139 || 0
      });
    }
    for (const [tower] of monitor.towers) {
      if (!current.has(tower)) {
        if (!game.runEnded) engine.play("sfx_tower_remove", { x: tower.x, volume: 0.56 });
        monitor.towers.delete(tower);
      }
    }
    const teslaActive = [...current].some(tower => tower.id === "tesla" && tower.arcActive);
    const refineryCount = [...current].filter(tower => tower.id === "refinery").length;
    engine.setLoop("sfx_tesla_arc_loop", teslaActive ? 0.52 : 0);
    engine.setLoop("sfx_refinery_idle_loop", refineryCount ? Math.min(0.42, 0.22 + refineryCount * 0.1) : 0);
  }

  function monitorPlatforms(game) {
    const list = globalThis.__bioCoreSiege124?.state?.platforms || [];
    const current = new Set(list);
    for (const platform of current) {
      const hp = platform.hp ?? platform.integrity ?? platform.health ?? 100;
      if (!monitor.platforms.has(platform)) {
        monitor.platforms.set(platform, hp);
        engine.play("sfx_platform_place", { x: platform.x, volume: 0.72 });
      } else {
        const previousHp = monitor.platforms.get(platform);
        if (hp < previousHp - 0.5) engine.play("sfx_platform_damage", { x: platform.x, volume: 0.42 });
        if (hp > previousHp + 0.5) engine.play("sfx_platform_repair", { x: platform.x, volume: 0.36 });
        monitor.platforms.set(platform, hp);
      }
    }
    for (const [platform] of monitor.platforms) {
      if (!current.has(platform)) {
        if (!game.runEnded) engine.play("sfx_platform_destroy", { x: platform.x, volume: 0.76 });
        monitor.platforms.delete(platform);
      }
    }
  }

  function enemyDeathEvent(enemy) {
    if (enemy.boss || /mother|sovereign|titan/i.test(enemy.type || "")) return "sfx_boss_death";
    if (enemy.large || enemy.radius >= 16 || /brute|convoy/i.test(enemy.type || "")) return "sfx_enemy_brute_death";
    if (enemy.splitsInto) return "sfx_enemy_split";
    return "sfx_enemy_death";
  }

  function monitorEnemies(game) {
    const current = new Set(game.enemies || []);
    for (const enemy of current) {
      const previous = monitor.enemies.get(enemy);
      if (!previous) {
        monitor.enemies.set(enemy, { hp: enemy.hp, half: false });
        if (enemy.boss || /mother|sovereign/i.test(enemy.type || "")) {
          engine.play(currentMap?.()?.id === "motherNest" ? "sfx_mother_roar" : "sfx_boss_warning", { x: enemy.pos?.x, volume: 0.92, priority: 10, duck: true });
        } else if (enemy.flying) {
          engine.play("sfx_enemy_flyer", { x: enemy.pos?.x, volume: 0.28 });
        } else {
          engine.play("sfx_enemy_spawn", { x: enemy.pos?.x, volume: 0.2 });
        }
        continue;
      }
      if ((enemy.boss || enemy.large) && !previous.half && enemy.hp <= enemy.maxHp * 0.5) {
        previous.half = true;
        engine.play("sfx_boss_phase", { x: enemy.pos?.x, volume: 0.82, priority: 9, duck: true });
      }
      previous.hp = enemy.hp;
    }
    for (const [enemy, previous] of monitor.enemies) {
      if (!current.has(enemy)) {
        if (previous.hp <= 0 || enemy.hp <= 0) {
          engine.play(enemyDeathEvent(enemy), { x: enemy.pos?.x, volume: enemy.boss ? 0.9 : 0.34, priority: enemy.boss ? 10 : 2, duck: Boolean(enemy.boss) });
        }
        monitor.enemies.delete(enemy);
      }
    }
  }

  function monitorAbilities(game) {
    const current = new Set(game.activeEffects || []);
    let laserMode = "";
    let gravityActive = false;
    for (const effect of current) {
      if (!monitor.effects.has(effect)) {
        monitor.effects.set(effect, effect.type);
        if (effect.type === "orbitalLaser") {
          const evolution = effect.evolutionId || game.runAbilities?.orbitalLaser?.evolution || "base";
          const deploy = evolution === "solarLance" ? "sfx_solar_lance_deploy" : evolution === "orbitalSweep" ? "sfx_orbital_sweep_deploy" : "sfx_orbital_laser_deploy";
          engine.play(deploy, { x: effect.x, volume: 0.92, priority: 10, duck: true, duckDuration: 1500 });
        } else if (effect.type === "gravityWell") {
          engine.play("sfx_gravity_well_deploy", { x: effect.x, volume: 0.9, priority: 10, duck: true, duckDuration: 1300 });
        }
      }
      if (effect.type === "orbitalLaser") laserMode = effect.evolutionId || "base";
      if (effect.type === "gravityWell") gravityActive = true;
    }
    for (const [effect, type] of monitor.effects) {
      if (!current.has(effect)) {
        if (type === "gravityWell") engine.play("sfx_gravity_well_collapse", { x: effect.x, volume: 0.74, priority: 8 });
        monitor.effects.delete(effect);
      }
    }
    engine.setLoop("sfx_orbital_laser_loop", laserMode === "base" ? 0.72 : 0);
    engine.setLoop("sfx_solar_lance_loop", laserMode === "solarLance" ? 0.76 : 0);
    engine.setLoop("sfx_orbital_sweep_loop", laserMode === "orbitalSweep" ? 0.74 : 0);
    engine.setLoop("sfx_gravity_well_loop", gravityActive ? 0.7 : 0);
  }

  function monitorTutorial() {
    const snapshot = globalThis.__bioCoreTutorial136?.snapshot?.();
    if (!snapshot) return;
    if (snapshot.active && !monitor.tutorialActive) engine.play("ui_tutorial_open", { volume: 0.72 });
    if (snapshot.active && snapshot.step !== monitor.tutorialStep && monitor.tutorialStep) {
      engine.play("ui_tutorial_step_complete", { volume: 0.65 });
      engine.play("ui_tutorial_focus", { volume: 0.44, delay: 0.18 });
    }
    if (!snapshot.active && monitor.tutorialActive && snapshot.completedByAction) engine.play("ui_tutorial_complete", { volume: 0.78 });
    monitor.tutorialActive = snapshot.active;
    monitor.tutorialStep = snapshot.step;
  }

  function monitorGameAudio() {
    const game = entitySnapshot();
    if (!game) {
      requestAnimationFrame(monitorGameAudio);
      return;
    }
    if (game.screen !== monitor.screen) {
      const previous = monitor.screen;
      monitor.screen = game.screen;
      engine.syncScene(true);
      if (game.screen === "arsenal") engine.play("ui_lab_open", { volume: 0.72 });
      if (game.screen === "campaign" && previous && previous !== "campaign") engine.play("ui_panel_open", { volume: 0.58 });
    }
    const mapId = currentMap?.()?.id || "";
    if (mapId !== monitor.mapId) {
      monitor.mapId = mapId;
      engine.syncAmbience(true);
    }
    if (game.screen === "game") {
      monitorTowers(game);
      monitorPlatforms(game);
      monitorEnemies(game);
      monitorAbilities(game);
      monitorTutorial();
      if (game.runningWave && !monitor.runningWave) engine.play("sfx_wave_start", { volume: 0.82, priority: 8, duck: true });
      if (!game.runningWave && monitor.runningWave && !game.runEnded) engine.play("sfx_wave_clear", { volume: 0.72, priority: 7 });
      if (game.paused !== monitor.paused) engine.play(game.paused ? "ui_pause_on" : "ui_pause_off", { volume: 0.56 });
      if (game.speed !== monitor.speed && Number.isFinite(game.speed)) engine.play(game.speed > 1 ? "ui_speed_2x" : "ui_speed_1x", { volume: 0.5 });
      if (game.stability < monitor.stability - 0.1) engine.play("sfx_reactor_hit", { volume: 0.72, priority: 9, duck: true });
      if (game.stability > monitor.stability + 4) engine.play("sfx_reactor_stabilize", { volume: 0.58 });
      if (game.stability < 35 && monitor.stability >= 35) engine.play("sfx_reactor_critical", { volume: 0.88, priority: 10, duck: true, duckDuration: 1200 });
      const refineryCount = game.towers?.filter(tower => tower.id === "refinery").length || 0;
      if (refineryCount && game.coins >= monitor.lastRefineryBatch + 12) {
        monitor.lastRefineryBatch = game.coins;
        engine.play("sfx_refinery_batch_complete", { volume: 0.34 });
      } else if (!monitor.lastRefineryBatch) monitor.lastRefineryBatch = game.coins || 0;
      const finalStarted = Boolean(game.orbitalCore95?.final?.started || game.orbitalCore93?.phase >= 3);
      if (finalStarted && !monitor.finalStarted) engine.play("sfx_orbital_warning", { volume: 0.92, priority: 10, duck: true });
      monitor.finalStarted = finalStarted;
    }
    const draftOpen = Boolean(document.getElementById("perkModal") && !document.getElementById("perkModal").classList.contains("hidden"));
    if (draftOpen && !monitor.draftOpen) {
      engine.play("ui_draft_open", { volume: 0.72 });
      if (document.querySelector("#perkChoices .ranked-lab, #perkChoices .legendary")) engine.play("ui_draft_lab_rare", { volume: 0.7, delay: 0.16 });
    }
    if (game.runEnded && !monitor.runEnded) {
      requestAnimationFrame(() => {
        const title = document.getElementById("resultTitle")?.textContent || "";
        engine.play(/victory/i.test(title) ? "sfx_victory" : "sfx_defeat", { volume: 0.94, priority: 10, duck: true, duckDuration: 2200 });
      });
    }
    monitor.runningWave = Boolean(game.runningWave);
    monitor.paused = Boolean(game.paused);
    monitor.speed = game.speed || 1;
    monitor.stability = Number(game.stability ?? 100);
    monitor.runEnded = Boolean(game.runEnded);
    monitor.draftOpen = draftOpen;
    if (performance.now() - monitor.lastAdaptiveAt > 180) {
      monitor.lastAdaptiveAt = performance.now();
      engine.adaptiveMix();
    }
    requestAnimationFrame(monitorGameAudio);
  }

  window.addEventListener("load", () => {
    engine.syncScene(true);
    requestAnimationFrame(monitorGameAudio);
  }, { once: true });

  const publicApi = {
    version: VERSION,
    engine,
    play: (id, options) => engine.play(id, options),
    openSettings: () => {
      if (globalThis.__bioCoreOptions139?.open) globalThis.__bioCoreOptions139.open("audio");
      else engine.openSettings();
    },
    closeSettings: () => {
      if (globalThis.__bioCoreOptions139?.close) globalThis.__bioCoreOptions139.close();
      else engine.closeSettings();
    },
    set: (key, value) => {
      if (!(key in engine.settings)) return false;
      engine.settings[key] = value;
      engine.applySettings();
      return true;
    },
    snapshot: () => engine.snapshot(),
    eventCounts: { ...EVENT_COUNTS },
    ambienceByMap: { ...AMBIENCE_BY_MAP }
  };
  globalThis.__bioCoreAudio139 = publicApi;
  globalThis.__bioCoreAudio138 = publicApi;
  globalThis.__bioCoreAudio137 = publicApi;
})();
