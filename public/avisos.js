// Parte del service worker: muestra los avisos y abre la app al tocarlos.
self.addEventListener('push', e => {
  let n = {}
  try { n = e.data.json().notification ?? {} } catch { /* sin contenido */ }
  e.waitUntil(self.registration.showNotification(n.title ?? 'Planner', {
    body: n.body, tag: n.tag, renotify: !!n.tag, lang: 'es', icon: 'icono-192.png', data: { ir: n.navigate },
  }))
})

self.addEventListener('notificationclick', e => {
  e.notification.close()
  e.waitUntil((async () => {
    const [abierta] = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    if (abierta) return abierta.focus()
    return self.clients.openWindow(self.registration.scope)
  })())
})
