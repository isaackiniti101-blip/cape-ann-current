const cacheName = "cape-ann-v2";
const home = new URL("./", self.location.href).href;
self.addEventListener("install", (e) =>
  e.waitUntil(
    (async () => {
      const cache = await caches.open(cacheName);
      const response = await fetch(home, { cache: "reload" });
      if (!response.ok) throw Error("No shell");
      const html = await response.clone().text();
      const files = [
        ...html.matchAll(/(?:src|href)="([^"]+\/assets\/[^"]+)"/g),
      ].map((m) => m[1]);
      await cache.addAll([
        ...files,
        "./chart.json",
        "./relief.png",
        "./manifest.webmanifest",
        "./icon.svg",
        "./apple.png",
        "./192.png",
        "./512.png",
      ]);
      await cache.put(home, response);
      await forecast(cache).catch(() => {});
      await self.skipWaiting();
    })(),
  ),
);
self.addEventListener("activate", (e) =>
  e.waitUntil(
    (async () => {
      await caches.delete("cape-ann-v1");
      await self.clients.claim();
    })(),
  ),
);
async function forecast(cache) {
  const url = home + "forecast.json";
  try {
    const response = await fetch(url, { cache: "no-store" });
    if (!response.ok || !(await response.clone().json()).frames?.length)
      throw Error();
    await cache.put(url, response.clone());
    return response;
  } catch {
    const old = await cache.match(url);
    if (!old) return Response.error();
    return new Response(old.body, {
      headers: { "Content-Type": "application/json", "X-Cached": "true" },
    });
  }
}
self.addEventListener("fetch", (e) => {
  if (!e.request.url.startsWith(home) || e.request.method !== "GET") return;
  e.respondWith(
    (async () => {
      const cache = await caches.open(cacheName);
      if (e.request.url === home + "forecast.json") return forecast(cache);
      if (e.request.mode === "navigate") {
        try {
          const res = await fetch(e.request);
          if (res.ok) {
            const html = await res.clone().text();
            const assets = [
              ...html.matchAll(/(?:src|href)="([^"]+\/assets\/[^"]+)"/g),
            ].map((m) => m[1]);
            if (assets.length) await cache.addAll(assets);
            await cache.put(home, res.clone());
            return res;
          }
        } catch {}
        return (await cache.match(home)) || Response.error();
      }
      return (
        (await cache.match(e.request, { ignoreVary: true })) || fetch(e.request)
      );
    })(),
  );
});
