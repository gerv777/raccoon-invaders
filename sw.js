'use strict';

/*
 * Service worker di Raccoon Invaders.
 * Strategia: risponde subito dalla cache (quindi anche in modalità aereo) e
 * intanto aggiorna la copia dalla rete.
 * A ogni pubblicazione aumenta VERSION: il gioco si ricarica da solo con la
 * nuova versione (vedi la fine di index.html). Senza aumentarla, la modifica
 * si vede solo alla seconda apertura. I file nuovi vanno aggiunti ad ASSETS.
 */
const PREFIX = 'raccoon-invaders-';
const VERSION = 'v10';
const CACHE = PREFIX + VERSION;

const ASSETS = [
  './', // index.html
  'bubble/', // Procioni in bolla (bubble/index.html)
  'bubble/manifest.json',
  'bubble/icons/icon-192.png',
  'bubble/icons/icon-512.png',
  'bubble/icons/apple-touch-icon.png',
  'manifest.json',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/apple-touch-icon.png',
].map(path => new URL(path, self.registration.scope).href);

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // 'reload' evita di salvare copie vecchie dalla cache HTTP
    await cache.addAll(ASSETS.map(url => new Request(url, { cache: 'reload' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    // Elimina solo le vecchie cache di questo gioco
    const names = await caches.keys();
    await Promise.all(names
      .filter(name => name.startsWith(PREFIX) && name !== CACHE)
      .map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

/** Riconduce la richiesta a una voce di ASSETS ("/index.html?x=1" -> "/"). */
function assetFor(request) {
  const url = new URL(request.url);
  const href = (url.origin + url.pathname).replace(/\/index\.html$/, '/');
  return ASSETS.includes(href) ? href : null;
}

async function refresh(asset) {
  const response = await fetch(asset, { cache: 'no-cache' });
  if (response.ok && !response.redirected) {
    const cache = await caches.open(CACHE);
    await cache.put(asset, response.clone());
  }
  return response;
}

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const asset = assetFor(event.request);
  if (!asset) return; // tutto il resto segue il percorso normale

  const update = refresh(asset);
  event.waitUntil(update.catch(() => { /* offline: resta la copia in cache */ }));
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    return (await cache.match(asset)) || update;
  })());
});
