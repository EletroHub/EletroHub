self.addEventListener('install', event => event.waitUntil(self.skipWaiting()))
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()))

self.addEventListener('push', event => {
  let payload = { title: 'Vectorbase for Engineering', body: 'Ke një njoftim të ri.', url: '/' }
  if (event.data) {
    try { payload = { ...payload, ...event.data.json() } }
    catch { payload.body = event.data.text() || payload.body }
  }
  event.waitUntil(self.registration.showNotification(payload.title || 'Vectorbase for Engineering', {
    body: payload.body || 'Ke një njoftim të ri.',
    icon: '/student-icon-192.png',
    badge: '/student-icon-192.png',
    tag: payload.tag || 'vectorbase-student-' + Date.now(),
    renotify: true,
    data: { url: payload.url || '/' },
  }))
})

self.addEventListener('notificationclick', event => {
  event.notification.close()
  const target = new URL(event.notification.data?.url || '/', self.location.origin).href
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    for (const client of windows) {
      if (client.url.startsWith(self.location.origin) && 'focus' in client) {
        if ('navigate' in client) await client.navigate(target)
        await client.focus()
        return
      }
    }
    if (self.clients.openWindow) await self.clients.openWindow(target)
  })())
})
