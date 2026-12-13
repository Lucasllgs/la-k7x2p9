/* Lançaulas — service worker: cache offline + atualização automática.
   Estratégia: rede primeiro (com limite de 4 s) para sempre pegar a versão nova quando há internet;
   se estiver sem internet (ou lenta), usa a cópia guardada. */
const VERSAO = "2.3";
const CACHE = "lancaulas-" + VERSAO;
const ARQUIVOS = ["./", "index.html", "manifest.webmanifest", "icons/icon-192.png", "icons/icon-512.png", "icons/icon-maskable-512.png", "icons/apple-touch-icon.png", "icons/favicon-32.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(ARQUIVOS.map(u => fetch(u, { cache: "reload" }).then(r => r.ok && c.put(u, r)).catch(() => {})))).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("lancaulas-") && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener("fetch", e => {
  const req = e.request; if (req.method !== "GET") return;
  const url = new URL(req.url); if (url.origin !== location.origin) return;
  const chave = req.mode === "navigate" ? "index.html" : req;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const rede = fetch(req, { cache: "no-cache" }).then(r => { if (r && r.ok) cache.put(chave, r.clone()); return r; });
    const limite = new Promise((_, rej) => setTimeout(() => rej(new Error("lento")), 4000));
    try { return await Promise.race([rede, limite]); }
    catch (_) {
      const guardado = await cache.match(chave) || await cache.match("index.html");
      if (guardado) { rede.catch(() => {}); return guardado; }
      try { return await rede; } catch (_) { return new Response("Sem conexão e o app ainda não foi guardado no aparelho.", { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" } }); }
    }
  })());
});
