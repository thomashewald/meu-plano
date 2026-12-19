// Service worker do "Meu plano": abre sem internet e mostra os avisos.
const CACHE = 'meu-plano-v2';
const ARQUIVOS = ['./', './index.html', './manifest.webmanifest', './icone-192.png', './icone-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ARQUIVOS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('meu-plano-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// Só os arquivos deste site. Banco e login nunca passam pelo cache.
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin) return;
  if (r.mode === 'navigate') {
    e.respondWith(fetch(r).then(resp => {
      if (resp.ok && new URL(r.url).pathname.replace(/index\.html$/, '') === new URL('./', self.registration.scope).pathname) { const copia = resp.clone(); caches.open(CACHE).then(c => c.put('./index.html', copia)) } return resp;
    }).catch(() => caches.match('./index.html')));
    return;
  }
  e.respondWith(caches.match(r).then(x => x || fetch(r)));
});

// O aviso chega sem conteúdo. O texto sai do horário de Fortaleza, sem nome de remédio.
const MOMENTOS = [
  [420, 'Bom dia! Hora do jejum'], [450, 'Hora do café da manhã'], [720, 'Hora do almoço'],
  [900, 'Item da tarde'], [1080, 'Hora do jantar'], [1230, 'Antes de dormir'],
];
function texto() {
  const p = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Fortaleza', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date());
  const m = +p.find(x => x.type === 'hour').value * 60 + +p.find(x => x.type === 'minute').value;
  const achado = [...MOMENTOS].reverse().find(([h]) => m >= h && m < h + 40);
  return achado ? achado[1] : 'Abra o app para ver o que falta registrar';
}
self.addEventListener('push', e => {
  let t = null;
  try { t = e.data && e.data.text() } catch (x) {}
  e.waitUntil(self.registration.showNotification('Meu plano', {
    body: t || texto(), icon: 'icone-192.png', tag: 'meu-plano', renotify: true,
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => {
    const c = cs.find(x => x.url.startsWith(self.registration.scope));
    return c ? c.focus() : self.clients.openWindow('./');
  }));
});
