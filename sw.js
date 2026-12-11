/* Bubblesheet service worker: lets the app open and run without a connection.
   scripts/build.mjs fills in VERSION and SHELL when it builds _site/, so this file is a template here.

   What it keeps, and how:
   - The app itself (index.html, assets/): saved when the worker installs. Pages load from the network
     first and fall back to the saved copy after a few seconds or when offline.
   - Question banks and bank/manifest.json: network first, saved copy when offline. Private banks are
     saved only as the encrypted files from the site; the decrypted questions are never stored.
   - Question images (bank/img/): saved when shown. The app decides what to keep (the paper in progress
     first, then questions seen before, newest first) and trims this cache to its size limit.
   - Fonts: saved on first use.
   Requests to api.github.com (answers, refs, CT slices) are never handled here: the app does those. */
'use strict';
var VERSION = '__VERSION__';
var SHELL = __SHELL__;
var SHELL_CACHE = 'bs-shell-' + VERSION, DATA_CACHE = 'bs-data-1', MEDIA_CACHE = 'bs-media-1', FONT_CACHE = 'bs-fonts-1';
var SCOPE = self.registration.scope; // e.g. https://quarkstack.github.io/bubblesheet/
var PAGE_WAIT = 3500, DATA_WAIT = 4000; // ms before a slow network gives way to the saved copy

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(SHELL_CACHE).then(function (c) {
    return c.addAll(SHELL.map(function (u) { return new Request(new URL(u, SCOPE).href, { cache: 'reload' }); }));
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (names) {
    return Promise.all(names.filter(function (n) { return /^bs-shell-/.test(n) && n !== SHELL_CACHE; }).map(function (n) { return caches.delete(n); }));
  }).then(function () { return self.clients.claim(); }));
});

function noop() {}
function fromCaches(key, name) {
  return caches.open(name).then(function (c) { return c.match(key); }).then(function (hit) { return hit || caches.match(key); });
}
// Network first. A slow network gives way to the saved copy after `wait` ms (the network answer still
// refreshes the copy when it arrives). An error, or an HTTP error with a saved copy, uses the copy.
function networkFirst(req, name, key, wait, store) {
  var net = fetch(req).then(function (res) {
    if (store && res && res.ok && res.type === 'basic' && !res.redirected) {
      var copy = res.clone(); caches.open(name).then(function (c) { return c.put(key, copy); }).catch(noop);
    }
    return res;
  });
  return new Promise(function (resolve) {
    var done = false;
    function finish(r) { if (!done) { done = true; clearTimeout(timer); resolve(r); } }
    var timer = setTimeout(function () { fromCaches(key, name).then(function (hit) { if (hit) finish(hit); }); }, wait);
    net.then(function (res) {
      if (res.ok) return finish(res);
      fromCaches(key, name).then(function (hit) { finish(hit || res); });
    }, function () {
      fromCaches(key, name).then(function (hit) { finish(hit || Response.error()); });
    });
  });
}
function cacheFirst(req, name, key) {
  return fromCaches(key, name).then(function (hit) {
    if (hit) return hit;
    return fetch(req).then(function (res) {
      if (res && res.ok && res.type === 'basic') { var copy = res.clone(); caches.open(name).then(function (c) { return c.put(key, copy); }).catch(noop); }
      return res;
    }, function () {
      // Offline and this exact version isn't saved: any saved version of the file beats nothing.
      return caches.match(key, { ignoreSearch: true }).then(function (hit2) { return hit2 || Response.error(); });
    });
  });
}
// Google Fonts: fetched with CORS so the saved copy is a normal response (opaque ones are padded to
// several MB each in the storage count), then served from the saved copy.
function fontFetch(req, url) {
  return caches.open(FONT_CACHE).then(function (c) {
    return c.match(url.href).then(function (hit) {
      var net = fetch(url.href, { mode: 'cors', credentials: 'omit' }).then(function (res) {
        if (res && res.ok) c.put(url.href, res.clone()).catch(noop);
        return res;
      });
      if (hit) { net.catch(noop); return hit; } // the stylesheet changes rarely; the saved copy is fine
      return net.catch(function () { return fetch(req); }).catch(function () { return Response.error(); });
    });
  });
}

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') { e.respondWith(fontFetch(req, url)); return; }
  if (url.origin !== self.location.origin || req.url.indexOf(SCOPE) !== 0) return;
  if (url.searchParams.has('check')) return; // the app's update check must see the live site
  var rel = url.pathname.slice(new URL(SCOPE).pathname.length);
  if (req.mode === 'navigate') {
    var isIndex = rel === '' || rel === 'index.html';
    e.respondWith(networkFirst(req, SHELL_CACHE, SCOPE, PAGE_WAIT, isIndex));
    return;
  }
  if (req.cache === 'no-store') return; // the app asked for the live copy only (update checks)
  if (/^assets\//.test(rel)) { e.respondWith(cacheFirst(req, SHELL_CACHE, req.url)); return; }
  if (/^bank\/img\//.test(rel)) { url.search = ''; e.respondWith(cacheFirst(req, MEDIA_CACHE, url.href)); return; }
  if (/^bank\/(private\/)?[^/]+\.json$/.test(rel)) { url.search = ''; e.respondWith(networkFirst(req, DATA_CACHE, url.href, DATA_WAIT, true)); return; }
});
