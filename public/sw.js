/**
 * ClassFlow AI — Service Worker v4
 *
 * Fixes:
 *  - Prevents net::ERR_FAILED caused by returning redirected responses
 *    (e.g. "/" -> "/home" or trailing-slash 308 redirects) to navigation requests.
 *  - Removes trailing slashes from PRECACHE_PAGES to match native Next.js routing.
 *  - Skips /api/* routes explicitly.
 *  - Bumps CACHE_VERSION to invalidate stale v3 caches.
 */

const CACHE_VERSION = 'classflow-ai-v4';
const STATIC_CACHE = `${CACHE_VERSION}-static`;
const DYNAMIC_CACHE = `${CACHE_VERSION}-dynamic`;
const FONT_CACHE = `${CACHE_VERSION}-fonts`;

// Canonical routes without trailing slashes (skip "/" since it redirects to "/home")
const PRECACHE_PAGES = [
  '/home',
  '/schedule',
  '/tasks',
  '/notes',
  '/question-papers',
  '/attendance',
  '/faculty',
  '/profile',
  '/calendar',
  '/focus',
  '/portal',
  '/drive',
  '/pdf',
];

const PRECACHE_ASSETS = [
  '/manifest.json',
  '/favicon.ico',
  '/icon-192.png',
  '/icon-512.png',
];

// ─── INSTALL: Pre-cache non-redirected app shell pages ───────────────────────

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const staticCache = await caches.open(STATIC_CACHE);
      await staticCache.addAll(PRECACHE_ASSETS).catch(() => {});

      for (const url of PRECACHE_PAGES) {
        try {
          const res = await fetch(url, { redirect: 'follow' });
          if (res.ok && !res.redirected) {
            await staticCache.put(url, res);
          }
        } catch {
          // Ignore individual precache failures during install
        }
      }

      self.skipWaiting();
    })()
  );
});

// ─── ACTIVATE: Clean up all older caches (including poisoned v3) ─────────────

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const cacheNames = await caches.keys();
      await Promise.all(
        cacheNames
          .filter((name) => name.startsWith('classflow-ai-') && !name.startsWith(CACHE_VERSION))
          .map((name) => caches.delete(name))
      );
      self.clients.claim();
    })()
  );
});

// ─── FETCH: Safe caching strategy (never return redirected nav responses) ───

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Only handle same-origin GET requests
  if (request.method !== 'GET') return;
  if (url.origin !== self.location.origin) return;

  // Never intercept API routes or Next.js internal data/RSC requests
  if (url.pathname.startsWith('/api/')) return;
  if (request.headers.get('RSC') === '1') return;

  // Never intercept the root redirect route "/" — let the browser follow HTTP redirect natively
  if (request.mode === 'navigate' && url.pathname === '/') return;

  // Next.js immutable static assets: Cache-First
  if (url.pathname.startsWith('/_next/static/')) {
    event.respondWith(cacheFirst(request, STATIC_CACHE));
    return;
  }

  // Next.js image optimization: Cache-First
  if (url.pathname.startsWith('/_next/image')) {
    event.respondWith(cacheFirst(request, DYNAMIC_CACHE));
    return;
  }

  // App icons / manifest / static images: Cache-First
  if (
    url.pathname.match(/\.(png|ico|svg|webp|jpg|jpeg|woff2?)$/) ||
    url.pathname === '/manifest.json'
  ) {
    event.respondWith(cacheFirst(request, STATIC_CACHE));
    return;
  }

  // HTML navigation requests: Network-First with safe non-redirected fallback
  if (request.mode === 'navigate' || request.headers.get('Accept')?.includes('text/html')) {
    event.respondWith(networkFirstNavigation(request, DYNAMIC_CACHE));
    return;
  }

  // Everything else: Network with cache fallback
  event.respondWith(networkWithCacheFallback(request, DYNAMIC_CACHE));
});

// ─── SYNC: Background sync for queued mutations ──────────────────────────────

self.addEventListener('sync', (event) => {
  if (event.tag === 'timetable-sync') {
    event.waitUntil(flushSyncQueue());
  }
});

// ─── MESSAGE: Force update from UI ───────────────────────────────────────────

self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') {
    self.skipWaiting();
  }
  if (event.data === 'CACHE_PAGES') {
    caches.open(DYNAMIC_CACHE).then(async (cache) => {
      for (const url of PRECACHE_PAGES) {
        try {
          const res = await fetch(url, { redirect: 'follow' });
          if (res.ok && !res.redirected) {
            await cache.put(url, res);
          }
        } catch {
          // ignore
        }
      }
    });
  }
});

// ─── Strategy helpers ────────────────────────────────────────────────────────

/**
 * Strip the `redirected` flag from a fetched Response so Chrome never aborts
 * navigation requests with net::ERR_FAILED.
 */
async function stripRedirect(response) {
  if (!response.redirected) return response;
  const body = await response.arrayBuffer();
  return new Response(body, {
    status: response.status,
    statusText: response.statusText,
    headers: response.headers,
  });
}

async function cacheFirst(request, cacheName) {
  const cached = await caches.match(request);
  if (cached) return cached;

  try {
    const networkResponse = await fetch(request);
    if (networkResponse.ok && !networkResponse.redirected) {
      const cache = await caches.open(cacheName);
      cache.put(request, networkResponse.clone());
    }
    return networkResponse;
  } catch {
    return new Response('Offline', { status: 503, statusText: 'Service Unavailable' });
  }
}

async function networkFirstNavigation(request, cacheName) {
  try {
    const networkResponse = await fetch(request);
    const safeResponse = await stripRedirect(networkResponse);
    if (safeResponse.ok && !networkResponse.redirected) {
      const cache = await caches.open(cacheName);
      cache.put(request, safeResponse.clone());
    }
    return safeResponse;
  } catch {
    const cached =
      (await caches.match(request)) ||
      (await caches.match('/home'));
    if (cached) {
      return stripRedirect(cached);
    }
    return new Response('<h1>Offline</h1><p>Please reconnect to continue.</p>', {
      status: 503,
      headers: { 'Content-Type': 'text/html' },
    });
  }
}

async function networkWithCacheFallback(request, cacheName) {
  try {
    const networkResponse = await fetch(request);
    if (networkResponse.ok && !networkResponse.redirected) {
      const cache = await caches.open(cacheName);
      cache.put(request, networkResponse.clone());
    }
    return networkResponse;
  } catch {
    const cached = await caches.match(request);
    return cached || new Response('Offline', { status: 503 });
  }
}

// ─── Background sync flush ───────────────────────────────────────────────────

async function flushSyncQueue() {
  try {
    const clients = await self.clients.matchAll({ type: 'window' });
    for (const client of clients) {
      client.postMessage({ type: 'FLUSH_SYNC_QUEUE' });
    }
  } catch (e) {
    console.error('[SW] flushSyncQueue failed:', e);
  }
}
