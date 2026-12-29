// Parte del service worker. Al activarse una versión nueva, recarga las páginas que quedaron en una
// versión anterior a Actualizacion.tsx, que no saben hacerlo solas. Las demás contestan y se dejan.
self.addEventListener('activate', e => e.waitUntil((async () => {
  await self.clients.claim()
  const paginas = await self.clients.matchAll({ type: 'window' })
  // Sin esperar la recarga: la página nueva necesita que el service worker ya esté activo
  for (const p of paginas) void preguntar(p).then(sabe => { if (!sabe) return p.navigate(p.url) }).catch(() => {})
})()))

const preguntar = p => new Promise(listo => {
  const { port1, port2 } = new MessageChannel()
  port1.onmessage = () => listo(true)
  setTimeout(() => listo(false), 1500)
  p.postMessage('se-actualiza-sola', [port2])
})
