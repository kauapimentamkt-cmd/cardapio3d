/* Pratô Cardápio — avisos de pedido pronto (notificação push) */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) { d = { title: 'Seu pedido está pronto!', body: e.data && e.data.text() }; }
  e.waitUntil((async () => {
    const abertos = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    // avisa a página aberta para mostrar o aviso na hora
    abertos.forEach(c => c.postMessage({ tipo: 'pedido-pronto' }));
    // se o cliente está olhando o cardápio agora, o aviso aparece dentro da página
    if (abertos.some(c => c.visibilityState === 'visible' && c.focused)) return;
    await self.registration.showNotification(d.title || 'Seu pedido está pronto!', {
      body: d.body || '',
      icon: d.icon || undefined,
      tag: d.tag || 'pedido',
      renotify: true,
      requireInteraction: true,
      vibrate: [300, 150, 300, 150, 300],
      data: { url: d.url || self.registration.scope }
    });
  })());
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || self.registration.scope;
  e.waitUntil((async () => {
    const abertos = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const alvo = abertos.find(c => c.url.split('#')[0] === url) || abertos.find(c => c.url.startsWith(self.registration.scope) && !c.url.includes('/painel/'));
    if (alvo) { await alvo.focus(); alvo.postMessage({ tipo: 'pedido-pronto' }); return; }
    await self.clients.openWindow(url);
  })());
});
