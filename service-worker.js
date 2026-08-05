"use strict";

const CACHE_NAME = "biocore-defense-v149";
const APP_SHELL = [
  "./",
  "./index.html",
  "./styles.css",
  "./v140.css",
  "./v149.css",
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
  "./opening-balance-v147.js",
  "./campaign-rewards-v147.js",
  "./mobile-bootstrap.js",
  "./v149.js",
  "./audio/manifest-v139.json",
  "./manifest.webmanifest",
  "./icons/biocore-192.png",
  "./icons/biocore-512.png",
  "./icons/apple-touch-icon.png"
];

self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(APP_SHELL)));
  self.skipWaiting();
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys().then(keys => Promise.all(
      keys.filter(key => key.startsWith("biocore-defense-") && key !== CACHE_NAME)
        .map(key => caches.delete(key))
    ))
  );
  self.clients.claim();
});

self.addEventListener("fetch", event => {
  if (event.request.method !== "GET") return;
  const requestUrl = new URL(event.request.url);
  if (requestUrl.origin !== self.location.origin) return;

  event.respondWith(
    caches.match(event.request).then(cached => {
      if (cached) return cached;
      return fetch(event.request).then(response => {
        if (!response || !response.ok) return response;
        const copy = response.clone();
        caches.open(CACHE_NAME).then(cache => cache.put(event.request, copy));
        return response;
      }).catch(() => {
        if (event.request.mode === "navigate") return caches.match("./index.html");
        return Response.error();
      });
    })
  );
});
