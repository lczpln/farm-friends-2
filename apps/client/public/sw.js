// The page owns downloads and pruning. Only serve exact versioned game files.
// Navigation and the bundle stay on the network so each launch sees the current release.
const scope = self.registration.scope
const assets = new URL('assets/', scope).href
const maps = new URL('maps/', scope).href

self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))
self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET' || request.headers.has('range')) return
  if (!request.url.startsWith(assets) && !request.url.startsWith(maps)) return
  if (!new URL(request.url).searchParams.has('v')) return
  event.respondWith(
    caches.match(request, { cacheName: 'ff2-assets:' + scope })
      .catch(() => undefined)
      .then((hit) => hit || fetch(request)),
  )
})
