// Service worker til push-beskeder. Den viser notifikationen, når en besked kommer,
// også når appen er lukket, og åbner den rigtige side, når man trykker på den.
// Den gemmer ikke sider i cache, så nye versioner af appen kommer frem som før.

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()))

self.addEventListener('push', (event) => {
  let data = {}
  try {
    data = event.data ? event.data.json() : {}
  } catch {
    data = { body: event.data ? event.data.text() : '' }
  }
  const title = data.title || 'EnergizeMe'
  const options = {
    body: data.body || '',
    icon: '/icon-512.png',
    badge: '/favicon.png',
    tag: data.tag,
    renotify: !!data.tag,
    data: { url: data.url || '/' },
  }
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      // Har man appen åben foran sig, viser den selv et banner. iPhone kræver dog altid en notifikation.
      const ios = /iPhone|iPad|iPod/.test(self.navigator.userAgent)
      const focused = list.some((c) => c.focused && c.visibilityState === 'visible')
      if (focused && !ios) return
      return self.registration.showNotification(title, options)
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = new URL((event.notification.data && event.notification.data.url) || '/', self.location.origin).href
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      const open = list.find((c) => c.url.startsWith(self.location.origin))
      if (open) return open.focus().then((c) => c && c.navigate(url))
      return self.clients.openWindow(url)
    }),
  )
})
