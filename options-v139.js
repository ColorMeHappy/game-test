/* BioCore Defense v139 unified game options */
(() => {
  "use strict";

  const VERSION = 139;
  const STORAGE_KEY = "biocoreOptionsV139";
  const AUDIO_DEFAULTS = {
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
  const DEFAULTS = {
    graphicsQuality: "high",
    screenShake: 0.72,
    flashIntensity: 0.78,
    reducedMotion: false,
    pauseWhenUnfocused: true,
    quickKeys: true,
    spaceAction: "smart"
  };
  const QUALITY = {
    high: { width: 1920, height: 1080 },
    balanced: { width: 1600, height: 900 },
    performance: { width: 1280, height: 720 }
  };

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function loadSettings() {
    try {
      return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}") };
    } catch {
      return { ...DEFAULTS };
    }
  }

  function saveSettings() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // A local browser can deny storage. Settings still work for this session.
    }
  }

  const settings = loadSettings();
  let panel = null;
  let activeTab = "audio";
  let pausedByOptions = false;

  function audioApi() {
    return globalThis.__bioCoreAudio139 || globalThis.__bioCoreAudio138 || null;
  }

  function audioSettings() {
    return { ...AUDIO_DEFAULTS, ...(audioApi()?.snapshot?.().settings || {}) };
  }

  function rangeRow(key, label, value, type = "game") {
    const setting = type === "audio" ? "data-options-audio" : "data-options-game";
    return `
      <label class="options-range-row">
        <span>${label}</span>
        <input type="range" min="0" max="100" step="1" value="${Math.round(value * 100)}" ${setting}="${key}">
        <output data-options-output="${key}">${Math.round(value * 100)}%</output>
      </label>
    `;
  }

  function toggleRow(key, title, description, checked, type = "game") {
    const setting = type === "audio" ? "data-options-audio" : "data-options-game";
    return `
      <label class="options-toggle-row">
        <span><b>${title}</b><small>${description}</small></span>
        <input type="checkbox" ${setting}="${key}" ${checked ? "checked" : ""}>
        <i aria-hidden="true"></i>
      </label>
    `;
  }

  function buildPanel() {
    if (panel) return panel;
    const audio = audioSettings();
    panel = document.createElement("section");
    panel.id = "gameOptions139";
    panel.className = "game-options-overlay hidden";
    panel.setAttribute("aria-hidden", "true");
    panel.innerHTML = `
      <div class="game-options-card" role="dialog" aria-modal="true" aria-labelledby="gameOptionsTitle139">
        <header class="game-options-header">
          <div>
            <small>SYSTEM CONFIGURATION</small>
            <h2 id="gameOptionsTitle139">Options</h2>
          </div>
          <button type="button" class="game-options-close" data-options-close aria-label="Close options">x</button>
        </header>
        <nav class="game-options-tabs" aria-label="Options sections">
          <button type="button" class="active" data-options-tab="audio">Audio</button>
          <button type="button" data-options-tab="graphics">Graphics</button>
          <button type="button" data-options-tab="controls">Controls</button>
        </nav>
        <div class="game-options-content">
          <section class="game-options-section" data-options-section="audio">
            <div class="options-section-copy">
              <b>Sound mix</b>
              <span>Balance the soundtrack, combat sounds, interface and map ambience separately.</span>
            </div>
            <div class="options-range-group">
              ${rangeRow("master", "Master", audio.master, "audio")}
              ${rangeRow("music", "Music", audio.music, "audio")}
              ${rangeRow("sfx", "Combat SFX", audio.sfx, "audio")}
              ${rangeRow("ui", "Interface", audio.ui, "audio")}
              ${rangeRow("ambience", "Ambience", audio.ambience, "audio")}
            </div>
            <div class="options-toggle-grid">
              ${toggleRow("reducedHigh", "Softer highs", "Reduces sharp effects and bright transients.", audio.reducedHigh, "audio")}
              ${toggleRow("reducedBass", "Reduced bass", "Lowers heavy sub frequencies.", audio.reducedBass, "audio")}
              ${toggleRow("mono", "Mono audio", "Combines positional sound into one channel.", audio.mono, "audio")}
              ${toggleRow("muteUnfocused", "Mute in background", "Silences the game when the tab is hidden.", audio.muteUnfocused, "audio")}
            </div>
          </section>
          <section class="game-options-section hidden" data-options-section="graphics">
            <div class="options-section-copy">
              <b>Rendering quality</b>
              <span>Quality changes the internal canvas resolution without changing the interface size.</span>
            </div>
            <div class="graphics-quality-grid">
              <button type="button" data-options-quality="high"><b>High</b><span>1920 x 1080</span></button>
              <button type="button" data-options-quality="balanced"><b>Balanced</b><span>1600 x 900</span></button>
              <button type="button" data-options-quality="performance"><b>Performance</b><span>1280 x 720</span></button>
            </div>
            <div class="options-range-group compact">
              ${rangeRow("screenShake", "Screen shake", settings.screenShake)}
              ${rangeRow("flashIntensity", "Flash intensity", settings.flashIntensity)}
            </div>
            <div class="options-toggle-grid">
              ${toggleRow("reducedMotion", "Reduced motion", "Disables decorative transitions and animated emphasis.", settings.reducedMotion)}
            </div>
            <button type="button" class="options-secondary-action" data-options-fullscreen>Toggle fullscreen</button>
          </section>
          <section class="game-options-section hidden" data-options-section="controls">
            <div class="options-section-copy">
              <b>Input behavior</b>
              <span>Mouse, touch and keyboard can be used together at any time.</span>
            </div>
            <div class="options-toggle-grid">
              ${toggleRow("quickKeys", "Quick build keys", "Enables number keys, F and X shortcuts.", settings.quickKeys)}
              ${toggleRow("pauseWhenUnfocused", "Pause when unfocused", "Pauses an active battle when the tab loses focus.", settings.pauseWhenUnfocused)}
            </div>
            <div class="options-choice-row">
              <span><b>Space key</b><small>Choose what Space does during a battle.</small></span>
              <div class="options-segmented">
                <button type="button" data-options-space="smart">Smart</button>
                <button type="button" data-options-space="pause">Pause only</button>
              </div>
            </div>
            <div class="controls-reference">
              <div><kbd>Mouse / Touch</kbd><span>Build, select and aim</span></div>
              <div><kbd>Space</kbd><span>Wave or pause</span></div>
              <div><kbd>F</kbd><span>Battle speed</span></div>
              <div><kbd>1 - 6</kbd><span>Select tower</span></div>
              <div><kbd>X</kbd><span>Cancel action</span></div>
              <div><kbd>O</kbd><span>Open options</span></div>
              <div><kbd>Esc</kbd><span>Close panel</span></div>
            </div>
            <button type="button" class="options-secondary-action" data-options-reset-tutorial>Reset first mission tutorial</button>
          </section>
        </div>
        <footer class="game-options-footer">
          <span id="optionsStatus139" aria-live="polite">Settings save automatically.</span>
          <div>
            <button type="button" class="options-reset" data-options-reset>Reset all</button>
            <button type="button" class="options-done" data-options-close>Done</button>
          </div>
        </footer>
      </div>
    `;
    document.querySelector(".game-panel")?.appendChild(panel);
    bindPanel();
    syncPanel();
    return panel;
  }

  function status(message) {
    const node = panel?.querySelector("#optionsStatus139");
    if (node) node.textContent = message;
  }

  function applyGraphics() {
    const quality = QUALITY[settings.graphicsQuality] || QUALITY.high;
    const gameCanvas = document.getElementById("game");
    if (gameCanvas && (gameCanvas.width !== quality.width || gameCanvas.height !== quality.height)) {
      gameCanvas.width = quality.width;
      gameCanvas.height = quality.height;
    }
    document.body.dataset.graphicsQuality = settings.graphicsQuality;
    document.body.classList.toggle("options-reduced-motion", Boolean(settings.reducedMotion));
  }

  function setGameSetting(key, value) {
    if (!(key in DEFAULTS)) return false;
    if (key === "screenShake" || key === "flashIntensity") value = clamp(Number(value), 0, 1);
    if (key === "graphicsQuality" && !QUALITY[value]) value = "high";
    settings[key] = value;
    saveSettings();
    applyGraphics();
    syncPanel();
    return true;
  }

  function setAudioSetting(key, value) {
    const audio = audioApi();
    if (!audio?.set) return false;
    audio.set(key, value);
    syncPanel();
    return true;
  }

  function selectTab(tab) {
    activeTab = ["audio", "graphics", "controls"].includes(tab) ? tab : "audio";
    panel?.querySelectorAll("[data-options-tab]").forEach(button => {
      const selected = button.dataset.optionsTab === activeTab;
      button.classList.toggle("active", selected);
      button.setAttribute("aria-selected", String(selected));
    });
    panel?.querySelectorAll("[data-options-section]").forEach(section => {
      section.classList.toggle("hidden", section.dataset.optionsSection !== activeTab);
    });
  }

  function syncPanel() {
    if (!panel) return;
    const audio = audioSettings();
    panel.querySelectorAll("[data-options-audio]").forEach(input => {
      const key = input.dataset.optionsAudio;
      if (!(key in audio)) return;
      if (input.type === "checkbox") input.checked = Boolean(audio[key]);
      else input.value = String(Math.round(Number(audio[key]) * 100));
      const output = panel.querySelector(`[data-options-output="${key}"]`);
      if (output) output.textContent = `${Math.round(Number(audio[key]) * 100)}%`;
    });
    panel.querySelectorAll("[data-options-game]").forEach(input => {
      const key = input.dataset.optionsGame;
      if (!(key in settings)) return;
      if (input.type === "checkbox") input.checked = Boolean(settings[key]);
      else input.value = String(Math.round(Number(settings[key]) * 100));
      const output = panel.querySelector(`[data-options-output="${key}"]`);
      if (output) output.textContent = `${Math.round(Number(settings[key]) * 100)}%`;
    });
    panel.querySelectorAll("[data-options-quality]").forEach(button => {
      button.classList.toggle("active", button.dataset.optionsQuality === settings.graphicsQuality);
    });
    panel.querySelectorAll("[data-options-space]").forEach(button => {
      button.classList.toggle("active", button.dataset.optionsSpace === settings.spaceAction);
    });
    selectTab(activeTab);
  }

  function resetTutorial() {
    if (typeof profile === "undefined" || !profile) return;
    profile.tutorials = {
      ...(profile.tutorials || {}),
      firstCampaignTutorialComplete: false,
      firstCampaignTutorialSkipped: false,
      firstCampaignTutorialVersion: 0
    };
    if (typeof saveProfile === "function") saveProfile();
    status("First mission tutorial will appear on the next eligible run.");
  }

  function resetAll() {
    Object.assign(settings, DEFAULTS);
    saveSettings();
    Object.entries(AUDIO_DEFAULTS).forEach(([key, value]) => audioApi()?.set?.(key, value));
    applyGraphics();
    syncPanel();
    status("Default settings restored.");
  }

  function bindPanel() {
    panel.querySelectorAll("[data-options-close]").forEach(button => button.addEventListener("click", close));
    panel.querySelectorAll("[data-options-tab]").forEach(button => {
      button.addEventListener("click", () => selectTab(button.dataset.optionsTab));
    });
    panel.querySelectorAll("[data-options-audio]").forEach(input => {
      input.addEventListener("input", () => {
        const value = input.type === "checkbox" ? input.checked : Number(input.value) / 100;
        setAudioSetting(input.dataset.optionsAudio, value);
      });
    });
    panel.querySelectorAll("[data-options-game]").forEach(input => {
      input.addEventListener("input", () => {
        const value = input.type === "checkbox" ? input.checked : Number(input.value) / 100;
        setGameSetting(input.dataset.optionsGame, value);
      });
    });
    panel.querySelectorAll("[data-options-quality]").forEach(button => {
      button.addEventListener("click", () => setGameSetting("graphicsQuality", button.dataset.optionsQuality));
    });
    panel.querySelectorAll("[data-options-space]").forEach(button => {
      button.addEventListener("click", () => setGameSetting("spaceAction", button.dataset.optionsSpace));
    });
    panel.querySelector("[data-options-fullscreen]")?.addEventListener("click", async () => {
      try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else await document.querySelector(".game-panel")?.requestFullscreen?.();
      } catch {
        status("Fullscreen is unavailable in this browser mode.");
      }
    });
    panel.querySelector("[data-options-reset-tutorial]")?.addEventListener("click", resetTutorial);
    panel.querySelector("[data-options-reset]")?.addEventListener("click", resetAll);
    panel.addEventListener("pointerdown", event => {
      if (event.target === panel) close();
    });
  }

  function open(tab = "audio") {
    buildPanel();
    activeTab = tab;
    if (typeof state !== "undefined" && state?.screen === "game" && !state.paused) {
      state.paused = true;
      pausedByOptions = true;
      if (typeof syncUI === "function") syncUI();
    } else {
      pausedByOptions = false;
    }
    audioApi()?.engine?.unlock?.();
    panel.classList.remove("hidden");
    panel.setAttribute("aria-hidden", "false");
    selectTab(activeTab);
    panel.querySelector("[data-options-close]")?.focus();
  }

  function close() {
    if (!panel || panel.classList.contains("hidden")) return;
    panel.classList.add("hidden");
    panel.setAttribute("aria-hidden", "true");
    if (
      pausedByOptions
      && typeof state !== "undefined"
      && state?.screen === "game"
      && !state.baseOverlayOpen
      && !state.runEnded
    ) {
      state.paused = false;
      if (typeof syncUI === "function") syncUI();
    }
    pausedByOptions = false;
  }

  function bindOpenButtons() {
    document.querySelectorAll("#optionsButton, #campaignOptionsButton, #resultOptionsButton").forEach(button => {
      button.dataset.optionsOpen = "1";
      if (button.dataset.optionsBound) return;
      button.dataset.optionsBound = "1";
      button.addEventListener("click", () => open("audio"));
    });
    document.querySelectorAll("[data-audio-open], .audio-hud-button").forEach(button => button.remove());
  }

  window.addEventListener("keydown", event => {
    if (event.code === "Escape" && panel && !panel.classList.contains("hidden")) {
      event.preventDefault();
      event.stopImmediatePropagation();
      close();
      return;
    }
    if (event.code === "KeyO" && !event.ctrlKey && !event.metaKey && !event.altKey) {
      event.preventDefault();
      event.stopImmediatePropagation();
      if (panel && !panel.classList.contains("hidden")) close();
      else open("audio");
      return;
    }
    if (typeof state === "undefined" || state?.screen !== "game") return;
    if (!settings.quickKeys && /^(KeyF|KeyX|Digit[1-6]|Numpad[1-6])$/.test(event.code)) {
      event.preventDefault();
      event.stopImmediatePropagation();
      return;
    }
    if (settings.spaceAction === "pause" && event.code === "Space") {
      event.preventDefault();
      event.stopImmediatePropagation();
      if (!state.runEnded && !state.baseOverlayOpen && typeof togglePause === "function") togglePause();
    }
  }, true);

  document.addEventListener("visibilitychange", () => {
    if (
      document.visibilityState === "hidden"
      && settings.pauseWhenUnfocused
      && typeof state !== "undefined"
      && state?.screen === "game"
      && !state.paused
      && !state.runEnded
      && !state.baseOverlayOpen
    ) {
      state.paused = true;
      if (typeof syncUI === "function") syncUI();
    }
  });

  applyGraphics();
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bindOpenButtons, { once: true });
  } else {
    bindOpenButtons();
  }
  window.addEventListener("load", bindOpenButtons, { once: true });

  globalThis.__bioCoreOptions139 = {
    version: VERSION,
    open,
    close,
    get: key => settings[key],
    set: setGameSetting,
    snapshot: () => ({ version: VERSION, open: Boolean(panel && !panel.classList.contains("hidden")), activeTab, settings: { ...settings } })
  };
})();
