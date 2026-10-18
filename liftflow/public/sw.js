// `npm run build` (scripts/precache.mjs) fills in VERSION and PRECACHE in out/sw.js: every
// page and asset of that build, so the whole app works offline after the first visit,
// including pages never opened. Under `next dev` they stay empty and pages are cached as
// they are visited.
const VERSION = "dev";
const PRECACHE = [];

const CACHE_NAME = `liftflow-${VERSION}`;
const APP_SHELL = [
  "/",
  "/manifest.webmanifest",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/apple-touch-icon.png",
  "/favicon-32x32.png",
];
// On a weak gym signal, wait this long for a fresh page before using the saved one.
const NETWORK_TIMEOUT_MS = 3500;

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll([...new Set([...APP_SHELL, ...PRECACHE])])));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))),
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) {
    return;
  }

  // Build assets have content hashes in their names, so a cached copy is always right.
  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(cacheFirst(event, request));
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(navigate(event, request, url));
    return;
  }

  event.respondWith(networkFirst(event, request));
});

async function cacheFirst(event, request) {
  const cached = await caches.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) save(event, request, response.clone());
  return response;
}

async function networkFirst(event, request) {
  try {
    const response = await fetch(request);
    if (response.ok) save(event, request, response.clone());
    return response;
  } catch (error) {
    const cached = await caches.match(request);
    if (cached) return cached;
    throw error;
  }
}

// Pages: fresh from the network when it answers in time, otherwise the saved copy. Pages are
// saved under their path without the query (/workout/?day=Monday is /workout/).
async function navigate(event, request, url) {
  const key = url.pathname.endsWith("/") ? url.pathname : `${url.pathname}/`;
  const fromNetwork = fetch(request).then((response) => {
    if (response.ok && !response.redirected) save(event, key, response.clone());
    return response;
  });
  // Keep the fetch alive to refresh the cache even if the saved copy answers first.
  event.waitUntil(fromNetwork.catch(() => {}));

  const timeout = new Promise((resolve) => setTimeout(resolve, NETWORK_TIMEOUT_MS, null));
  const response = await Promise.race([fromNetwork.catch(() => null), timeout]);
  if (response) return response;

  const cached = (await caches.match(key)) || (await caches.match(request, { ignoreSearch: true }));
  if (cached) return cached;
  // Nothing saved for this page: wait for the network after all, then fall back to Home.
  return fromNetwork.catch(async () => (await caches.match("/")) || Response.error());
}

function save(event, key, response) {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.put(key, response)));
}
