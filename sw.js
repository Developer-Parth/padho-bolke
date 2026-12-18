// Offline shell. The app has to open cold with no network, so this caches the
// seven files the page needs and serves them when the network is gone.
//
// Shape, and why:
//   - the cache name carries the build version, so a new deploy installs a new
//     cache and the old ones are deleted on activate;
//   - pages and scripts are network-first with a short timeout, so a live build
//     is never masked by a cached one for more than one slow load;
//   - skipWaiting and clients.claim, so an update takes effect on the next load
//     instead of waiting for every tab to close;
//   - /api/ is never intercepted. A cached transcription would be a real bug.
importScripts("build.js");

var CACHE = "padho-bolke-" + self.PB_BUILD;
var SHELL = self.PB_SHELL;
var NETWORK_TIMEOUT_MS = 2500;

function shellPaths() {
  return SHELL.map(function (path) {
    try { return new URL(path, self.location.href).pathname; } catch (e) { return path; }
  });
}
var PATHS = shellPaths();

function fromCache(request) {
  return caches.open(CACHE).then(function (cache) {
    return cache.match(request, { ignoreSearch: true });
  });
}

function putInCache(request, response) {
  if (!response || !response.ok) return;
  var copy = response.clone();
  caches.open(CACHE).then(function (cache) { cache.put(request, copy); }).catch(function () {});
}

// Network first, cache second, and never wait on a network that is not there.
function networkFirst(request) {
  var network = fetch(request).then(function (response) {
    putInCache(request, response);
    return response;
  });
  return new Promise(function (resolve) {
    var settled = false;
    var timer = setTimeout(function () {
      if (settled) return;
      settled = true;
      fromCache(request).then(function (hit) { resolve(hit || network); })
        .catch(function () { resolve(network); });
    }, NETWORK_TIMEOUT_MS);

    network.then(function (response) {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(response);
    }).catch(function () {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      fromCache(request).then(function (hit) { resolve(hit || Response.error()); })
        .catch(function () { resolve(Response.error()); });
    });
  });
}

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE)
      .then(function (cache) {
        return cache.addAll(SHELL.map(function (path) {
          return new Request(path, { cache: "reload" });
        }));
      })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys()
      .then(function (keys) {
        return Promise.all(keys.map(function (key) {
          if (key !== CACHE && key.indexOf("padho-bolke-") === 0) return caches.delete(key);
          return null;
        }));
      })
      .then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function (event) {
  var request = event.request;
  if (request.method !== "GET") return;

  var url;
  try { url = new URL(request.url); } catch (e) { return; }
  if (url.origin !== self.location.origin) return;
  // The transcription route spends a metered quota and must never be served
  // from a cache. Leave it entirely alone.
  if (url.pathname.indexOf("/api/") === 0) return;
  if (PATHS.indexOf(url.pathname) < 0) return;

  event.respondWith(networkFirst(request));
});
