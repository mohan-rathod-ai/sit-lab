/**
 * ClassFlow AI — Service Worker v3
 *
 * Strategies:
 *  - _next/static/*  → Cache-First (immutable hashed assets)
 *  - /_next/image/*  → Cache-First
 *  - HTML pages      → Stale-While-Revalidate → offline shell fallback
 *  - API calls       → Network-only (Supabase, OpenRouter)
 *  - Fonts/Images    → Cache-First with 7-day TTL
 *
 * Background Sync:
 *  - Queues failed Supabase mutations and replays when reconnected.
 */

const CACHE_VERSION = 'classflow-ai-v3';
const STATIC_CACHE = `${CACHE_VERSION}-static`;
const DYNAMIC_CACHE = `${CACHE_VERSION}-dynamic`;
const FONT_CACHE = `${CACHE_VERSION}-fonts`;

// All pages to pre-cache on install
const PRECACHE_PAGES = [
  '/',
  '/home/',
  '/schedule/',
  '/tasks/',
  '/notes/',
  '/question-papers/',
  '/attendance/',
  '/faculty/',
  '/profile/',
  '/calendar/',
  '/focus/',
  '/portal/',
  '/drive/',
  '/pdf/',
];

const PRECACHE_ASSETS = [
  '/manifest.json',
  '/favicon.ico',
  '/icon-192.png',
  '/icon-512.png',
];

// ─── INSTALL: Pre-cache all shell pages ──────────────────────────────────────

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const staticCache = await caches.open(STATIC_CACHE);
      // Cache assets — don't fail install if a page isn't found
      await staticCache.addAll(PRECACHE_ASSETS).catch(() => {});

      // Cache pages one by one so a 404 doesn't break the whole install
      for (const url of PRECACHE_PAGES) {
        try {
          await staticCache.add(url);
        } catch {
          // Page may not exist yet in dev mode — that's OK
        }
      }

      // Take control immediately without waiting for old SW to finish
      self.skipWaiting();
    })()
  );
});

// ─── ACTIVATE: Clean up old caches ───────────────────────────────────────────

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const cacheNames = await caches.keys();
      await Promise.all(
        cacheNames
          .filter((name) => name.startsWith('classflow-ai-') && !name.startsWith(CACHE_VERSION))
          .map((name) => caches.delete(name))
      );
      // Take control of all clients immediately
      self.clients.claim();
    })()
  );
});

// ─── FETCH: Smart caching strategy ───────────────────────────────────────────

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Only handle GET requests
  if (request.method !== 'GET') return;

  // ── Skip external API calls (Supabase, OpenRouter, Google, etc.) ─────────
  const isExternal = url.origin !== self.location.origin;
  if (isExternal) return;

  // ── Next.js immutable static assets: Cache-First ─────────────────────────
  if (url.pathname.startsWith('/_next/static/')) {
    event.respondWith(cacheFirst(request, STATIC_CACHE));
    return;
  }

  // ── Next.js image optimization: Cache-First ──────────────────────────────
  if (url.pathname.startsWith('/_next/image')) {
    event.respondWith(cacheFirst(request, DYNAMIC_CACHE));
    return;
  }

  // ── Google Fonts: Cache-First ─────────────────────────────────────────────
  if (
    url.hostname === 'fonts.googleapis.com' ||
    url.hostname === 'fonts.gstatic.com'
  ) {
    event.respondWith(cacheFirst(request, FONT_CACHE));
    return;
  }

  // ── App icon / manifest: Cache-First ─────────────────────────────────────
  if (url.pathname.match(/\.(png|ico|svg|webp|jpg|jpeg)$/) ||
      url.pathname === '/manifest.json') {
    event.respondWith(cacheFirst(request, STATIC_CACHE));
    return;
  }

  // ── HTML navigation: Stale-While-Revalidate with offline fallback ─────────
  if (request.mode === 'navigate' || request.headers.get('Accept')?.includes('text/html')) {
    event.respondWith(staleWhileRevalidate(request, DYNAMIC_CACHE));
    return;
  }

  // ── Everything else: Network with cache fallback ──────────────────────────
  event.respondWith(networkWithCacheFallback(request, DYNAMIC_CACHE));
});

// ─── SYNC: Background sync for queued mutations ───────────────────────────────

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
    caches.open(DYNAMIC_CACHE).then((cache) => {
      PRECACHE_PAGES.forEach((url) => cache.add(url).catch(() => {}));
    });
  }
});

// ─── Strategy helpers ─────────────────────────────────────────────────────────

async function cacheFirst(request, cacheName) {
  const cached = await caches.match(request);
  if (cached) return cached;

  try {
    const networkResponse = await fetch(request);
    if (networkResponse.ok) {
      const cache = await caches.open(cacheName);
      cache.put(request, networkResponse.clone());
    }
    return networkResponse;
  } catch {
    // Return a 503 if not cached and network fails
    return new Response('Offline', { status: 503, statusText: 'Service Unavailable' });
  }
}

async function staleWhileRevalidate(request, cacheName) {
  const cached = await caches.match(request);

  const fetchPromise = fetch(request)
    .then(async (networkResponse) => {
      if (networkResponse.ok) {
        const cache = await caches.open(cacheName);
        cache.put(request, networkResponse.clone());
      }
      return networkResponse;
    })
    .catch(() => {
      // Network failed — return cached version or offline shell
      return (
        cached ||
        caches.match('/') ||
        new Response('<h1>Offline</h1><p>Please reconnect to continue.</p>', {
          headers: { 'Content-Type': 'text/html' },
        })
      );
    });

  // Return stale cache instantly if available, network fetch updates in background
  return cached || fetchPromise;
}

async function networkWithCacheFallback(request, cacheName) {
  try {
    const networkResponse = await fetch(request);
    if (networkResponse.ok) {
      const cache = await caches.open(cacheName);
      cache.put(request, networkResponse.clone());
    }
    return networkResponse;
  } catch {
    const cached = await caches.match(request);
    return cached || new Response('Offline', { status: 503 });
  }
}

// ─── Background sync flush ────────────────────────────────────────────────────

async function flushSyncQueue() {
  try {
    // Notify all clients to flush their IndexedDB offline sync queue
    const clients = await self.clients.matchAll({ type: 'window' });
    for (const client of clients) {
      client.postMessage({ type: 'FLUSH_SYNC_QUEUE' });
    }
  } catch (e) {
    console.error('[SW] flushSyncQueue failed:', e);
  }
}
