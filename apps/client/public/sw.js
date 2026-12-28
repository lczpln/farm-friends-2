// The page owns the initial download. Cache auxiliary music only when a map first plays it.
const scope = self.registration.scope
const assets = new URL('assets/', scope).href
const maps = new URL('maps/', scope).href

self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))

// A release may discard obsolete files only while it is current and alone.
// An unreachable deployment or another tab just defers cleanup to a later launch.
async function canPrune(event) {
  const response = await fetch(new URL('asset-revision.txt', scope), { cache: 'no-store' })
  if (!response.ok || (await response.text()) !== event.data.revision) return false
  const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
  return !windows.some((client) => client.id !== event.source.id && client.url.startsWith(scope))
}
self.addEventListener('message', (event) => {
  if (event.data?.type !== 'check-release' || !event.ports[0]) return
  event.waitUntil(
    canPrune(event)
      .catch(() => false)
      .then((ok) => event.ports[0].postMessage(ok)),
  )
})

// The server's notifications (shared `push/pushEvents.ts`). Browsers want every push to show one.
self.addEventListener('push', (event) => {
  const { title, body, icon, tag } = event.data.json()
  const picture = (name) => new URL('pwa/' + name, scope).href
  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      tag,
      lang: 'pt-BR',
      icon: picture(icon),
      // Android's status bar keeps only its shape.
      badge: picture('aviso-96.png'),
    }),
  )
})
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
      const open = windows.find((client) => client.url.startsWith(scope))
      return open ? open.focus() : self.clients.openWindow(scope)
    }),
  )
})

// Only complete, version-matched audio survives a visit. A partial range or a
// response from a newer build must never replace the bytes of this version.
async function cacheMusic(url, response) {
  const version = new URL(url).searchParams.get('v')
  if (response.status !== 200 || response.redirected || !/^[0-9a-f]{12}$/.test(version)) return
  const hash = await crypto.subtle.digest('SHA-256', await response.clone().arrayBuffer())
  const prefix = Array.from(new Uint8Array(hash, 0, 6), (byte) => byte.toString(16).padStart(2, '0')).join('')
  if (prefix !== version) return
  const cache = await caches.open('ff2-assets:' + scope)
  await cache.put(url, response.clone())
}

// Audio elements often request just the first bytes or seek within a track.
// Cached files are complete, decoded bodies. Don't forward full-length or compression headers.
async function serve(request) {
  const hit = await caches.match(request.url, { cacheName: 'ff2-assets:' + scope })
  if (!hit) {
    const response = await fetch(request)
    // The page verifies and writes the initial download itself.
    if (request.cache !== 'force-cache' && request.url.startsWith(assets + 'audio/music/')) {
      await cacheMusic(request.url, response).catch(() => {}) // A full cache must not interrupt playback.
    }
    return response
  }
  const range = request.headers.get('range')
  if (!range) return hit
  const match = /^bytes=(\d*)-(\d*)$/i.exec(range)
  if (!match || (!match[1] && !match[2]) || request.headers.has('if-range')) return hit
  const blob = await hit.blob()
  const start = match[1] ? Number(match[1]) : Math.max(0, blob.size - Number(match[2]))
  const end = match[1] && match[2] ? Math.min(blob.size - 1, Number(match[2])) : blob.size - 1
  if (start > end) return new Response(null, { status: 416, headers: { 'Content-Range': 'bytes */' + blob.size } })
  return new Response(blob.slice(start, end + 1, blob.type), {
    status: 206,
    headers: {
      'Accept-Ranges': 'bytes',
      'Content-Range': `bytes ${start}-${end}/${blob.size}`,
      'Content-Length': String(end - start + 1),
    },
  })
}

// Vite embeds the notice and sign directly in the installed worker. The scene is optional.
const notice = '__ENTRY_NOTICE__'
async function offlinePage() {
  const cacheName = 'ff2-assets:' + scope
  let background
  try {
    const found = await Promise.all(
      [notice.sunrise, notice.wideSunrise].map((path) => caches.match(new URL(path, scope), { cacheName })),
    )
    background = found.every((response) => response?.url)
  } catch {
    // Storage may be disabled or evicted. The installed worker already contains the controls.
  }
  const sunrise = background
    ? `<picture><source media="(min-aspect-ratio: 10/17)" srcset="${notice.wideSunrise}">
      <img class="sunrise" src="${notice.sunrise}" alt=""></picture>`
    : ''
  return new Response(
    `<!doctype html><html lang="pt-BR">
    <meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
    <title>Farm Friends</title>
    <style>
    body{margin:0;background:#000}
    main{position:relative;height:100vh;background:linear-gradient(#588bcc,#ffc989)}
    .sunrise,.sign,.notice{position:absolute;left:50%;transform:translateX(-50%);image-rendering:pixelated}
    .sunrise{width:100%;height:100%;object-fit:cover;object-position:50% 25%}
    .sign{width:min(90%,50.625vh);top:max(7%,env(safe-area-inset-top))}
    .notice{top:49%;transform:translate(-50%,-50%)}
    ${notice.css}
    </style>
    <main>${sunrise}<img class="sign" src="${notice.sign}" alt="Farm Friends">${notice.offline}</main></html>`,
    { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } },
  )
}

self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET') return
  // No cached app shell or login. A standalone cold launch still explains the need for a connection.
  if (request.mode === 'navigate' && new URL(request.url).pathname === new URL(scope).pathname) {
    event.respondWith(fetch(request).catch(offlinePage))
    return
  }
  if (!request.url.startsWith(assets) && !request.url.startsWith(maps)) return
  if (!new URL(request.url).searchParams.has('v')) return
  event.respondWith(serve(request).catch(() => fetch(request)))
})
