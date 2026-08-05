(() => {
  "use strict";

  const root = document.documentElement;
  const android = /Android/i.test(navigator.userAgent);
  const appleMobile = /iPhone|iPad|iPod/i.test(navigator.userAgent);
  let wakeLock = null;

  root.classList.add("mobile-app");

  function updateViewportHeight() {
    const viewportHeight = window.visualViewport?.height || window.innerHeight;
    root.style.setProperty("--biocore-app-height", `${Math.max(1, viewportHeight)}px`);
  }

  async function keepScreenAwake() {
    if (!("wakeLock" in navigator) || document.visibilityState !== "visible") return;
    try {
      wakeLock = await navigator.wakeLock.request("screen");
    } catch {
      wakeLock = null;
    }
  }

  async function enterImmersiveMode() {
    if (android && !document.fullscreenElement && root.requestFullscreen) {
      try {
        await root.requestFullscreen({ navigationUI: "hide" });
      } catch {
        // The native wrapper can already be fullscreen on some Android versions.
      }
    }
    await keepScreenAwake();
  }

  function dispatchBackAction() {
    window.dispatchEvent(new KeyboardEvent("keydown", {
      key: "Escape",
      code: "Escape",
      bubbles: true,
      cancelable: true
    }));
  }

  function isMainMenuVisible() {
    const menu = document.getElementById("mainMenu");
    return Boolean(menu && !menu.classList.contains("hidden"));
  }

  try {
    history.replaceState({ biocoreMobile: true }, document.title);
    history.pushState({ biocoreMobileGuard: true }, document.title);
  } catch {
    // Local WebViews can restrict history in rare device configurations.
  }

  window.addEventListener("popstate", () => {
    if (isMainMenuVisible()) return;
    dispatchBackAction();
    try {
      history.pushState({ biocoreMobileGuard: true }, document.title);
    } catch {
      // The visible HUD still provides a menu button.
    }
  });

  window.addEventListener("resize", updateViewportHeight, { passive: true });
  window.visualViewport?.addEventListener("resize", updateViewportHeight, { passive: true });
  window.visualViewport?.addEventListener("scroll", updateViewportHeight, { passive: true });

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
      updateViewportHeight();
      keepScreenAwake();
    } else {
      wakeLock = null;
    }
  });

  document.addEventListener("contextmenu", event => event.preventDefault());
  document.addEventListener("touchmove", event => {
    if (event.touches.length > 1) event.preventDefault();
  }, { passive: false });
  document.addEventListener("gesturestart", event => event.preventDefault(), { passive: false });
  document.addEventListener("pointerdown", enterImmersiveMode, { once: true, capture: true });

  updateViewportHeight();

  globalThis.__BIOCORE_MOBILE__ = Object.freeze({
    version: 149,
    android,
    appleMobile,
    enterImmersiveMode
  });
})();
