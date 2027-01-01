'use strict';

var scopeUrl = new URL(self.registration.scope);
var appRoot = new URL('./', scopeUrl);
var scopeCachePrefix = 'daily-riff-shell:' + encodeURIComponent(appRoot.pathname) + ':';
var cacheName = scopeCachePrefix + 'v2';
var appShell = [
  appRoot.href,
  new URL('deck.js', appRoot).href,
  new URL('decks.js', appRoot).href,
  new URL('manage-decks.js', appRoot).href,
  new URL('challenge.js', appRoot).href,
  new URL('challenge-ui.js', appRoot).href,
  new URL('offline.js', appRoot).href,
  new URL('made-by.svg', appRoot).href,
  new URL('manifest.webmanifest', appRoot).href
];

function isInScope(url) {
  return url.origin === appRoot.origin && url.href.indexOf(appRoot.href) === 0;
}

function isAppRoot(url) {
  return url.origin === appRoot.origin &&
    (url.pathname === appRoot.pathname || url.pathname === appRoot.pathname + 'index.html');
}

function isAppShellResource(url) {
  return appShell.some(function (asset) {
    return new URL(asset).pathname === url.pathname;
  });
}

async function networkFirst(request, url) {
  var cache = null;
  var networkResponse = null;
  var networkError = null;
  var rootNavigation = request.mode === 'navigate' && isAppRoot(url);
  var cacheKey = rootNavigation ? appRoot.href : request;
  try {
    cache = await caches.open(cacheName);
  } catch (error) {}
  try {
    networkResponse = await fetch(request);
    if (networkResponse.ok) {
      if (cache && (rootNavigation || !url.search)) {
        try {
          await cache.put(cacheKey, networkResponse.clone());
        } catch (error) {}
      }
      return networkResponse;
    }
  } catch (error) {
    networkError = error;
  }

  var cachedResponse = null;
  if (cache) {
    try {
      cachedResponse = await cache.match(cacheKey);
    } catch (error) {}
    if (cachedResponse) return cachedResponse;
  }
  if (networkResponse) return networkResponse;
  throw networkError;
}

self.addEventListener('install', function (event) {
  event.waitUntil(caches.open(cacheName).then(function (cache) {
    return cache.addAll(appShell);
  }).then(function () {
    return self.skipWaiting();
  }));
});

self.addEventListener('activate', function (event) {
  event.waitUntil(caches.keys().then(function (names) {
    return Promise.all(names.map(function (name) {
      if (name.indexOf(scopeCachePrefix) === 0 && name !== cacheName) return caches.delete(name);
      return false;
    }));
  }).then(function () {
    return self.clients.claim();
  }));
});

self.addEventListener('fetch', function (event) {
  var request = event.request;
  var url = new URL(request.url);
  if (request.method !== 'GET' || !isInScope(url) ||
      !(isAppShellResource(url) || (request.mode === 'navigate' && isAppRoot(url)))) return;
  event.respondWith(networkFirst(request, url));
});
