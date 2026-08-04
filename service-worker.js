"use strict";

const VERSION = "v148";
const CORE_CACHE = `biocore-core-${VERSION}`;
const RUNTIME_CACHE = `biocore-runtime-${VERSION}`;
const CORE_ASSETS = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./styles.css",
  "./v140.css",
  "./script.js",
  "./ground-zero-v103.js",
  "./horde-v110.js",
  "./siege-v124.js",
  "./research-v133.js",
  "./balance-v129.js",
  "./audio-v139.js",
  "./options-v139.js",
  "./v140.js",
  "./siege-scale-v144.js",
  "./metro-combat-v146.js",
  "./tactical-v146.js",
  "./opening-balance-v148.js",
  "./campaign-rewards-v147.js",
  "./mobile-bootstrap.js",
  "./icons/biocore-icon.svg",
  "./icons/biocore-icon-192.png",
  "./icons/biocore-icon-512.png",
  "./icons/biocore-touch-180.png"
];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CORE_CACHE)
      .then(cache => cache.addAll(CORE_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys.filter(key => key.startsWith("biocore-") && ![CORE_CACHE, RUNTIME_CACHE].includes(key))
          .map(key => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

async function navigationResponse(request) {
  try {
    const response = await fetch(request);
    const cache = await caches.open(RUNTIME_CACHE);
    cache.put(request, response.clone());
    return response;
  } catch {
    return (await caches.match(request)) || caches.match("./index.html", { ignoreSearch: true });
  }
}

async function cacheFirst(request) {
  const cached = await caches.match(request, { ignoreSearch: true });
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) {
    const cache = await caches.open(RUNTIME_CACHE);
    cache.put(request, response.clone());
  }
  return response;
}

async function staleWhileRevalidate(request) {
  const cached = await caches.match(request, { ignoreSearch: true });
  const network = fetch(request).then(async response => {
    if (response.ok) {
      const cache = await caches.open(RUNTIME_CACHE);
      cache.put(request, response.clone());
    }
    return response;
  }).catch(() => null);
  return cached || network || Response.error();
}

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(navigationResponse(request));
    return;
  }
  if (url.pathname.includes("/audio/")) {
    event.respondWith(cacheFirst(request));
    return;
  }
  event.respondWith(staleWhileRevalidate(request));
});

