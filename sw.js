// Lets ShotTwin open without internet. With internet the newest version is always used;
// the stored copy is only for when the network does not answer.
const STORE = "shottwin";
const FILES = ["./", "manifest.webmanifest", "icon-180.png", "icon-512.png"];

self.addEventListener("install", event => {
  self.skipWaiting();
  event.waitUntil(caches.open(STORE).then(store =>
    store.addAll(FILES.map(file => new Request(file, { cache: "no-cache" })))));
});

self.addEventListener("activate", event => event.waitUntil(self.clients.claim()));

async function answer(request) {
  const store = await caches.open(STORE);
  const isPage = request.mode === "navigate";
  const key = isPage ? "./" : request;
  const network = fetch(request.url, { cache: "no-cache" }).then(async response => {
    if (response.ok) await store.put(key, response.clone());
    return response;
  });
  network.catch(() => {}); // handled below; avoids a warning when the stored copy was used
  const tooSlow = new Promise(resolve => setTimeout(resolve, 4000, null));
  try {
    const response = await Promise.race([network, tooSlow]);
    if (response?.ok) return response;
  } catch {}
  return (await store.match(key)) || network;
}

self.addEventListener("fetch", event => {
  const { request } = event;
  const address = new URL(request.url);
  if (request.method !== "GET" || address.origin !== location.origin) return;
  const isPage = request.mode === "navigate";
  // Only our own files; other pages on this address are left alone.
  if (isPage ? !/\/(index\.html)?$/.test(address.pathname) : !FILES.some(file => file !== "./" && address.pathname.endsWith(`/${file}`))) return;
  event.respondWith(answer(request));
});
