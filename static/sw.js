// Service worker Dasbor GitHub — PWA shell cache.
// Aset shell: stale-while-revalidate, jadi deploy baru tidak pernah
// membuat pengguna terjebak JS/CSS lama walau versi cache lupa dinaikkan.
const CACHE_NAME = "ghdash-v20";
const SHELL_ASSETS = [
  "/",
  "/style.css?v=0.5.9",
  "/animations.css?v=0.5.9",
  "/i18n.js?v=0.5.9",
  "/app.js?v=0.5.9",
  "/features.js?v=0.5.9",
  "/repo-detail.js?v=0.5.9",
  "/animations.js?v=0.5.9",
  "/dialog-toast.js?v=0.5.9",
  "/icon.svg",
  "/icon-192.png",
  "/icon-512.png",
  "/manifest.webmanifest",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(SHELL_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Navigasi: network-first agar HTML+aset selalu satu versi;
  // cache hanya cadangan offline.
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put("/", copy));
          return response;
        })
        .catch(() => caches.match("/"))
    );
    return;
  }

  // API: network-only, respons data tidak disimpan di cache.
  // Offline -> JSON error yang sama bentuknya dengan API.
  if (url.pathname.startsWith("/api/")) {
    event.respondWith(
      fetch(request).catch(
        () =>
          new Response(
            JSON.stringify({
              error: {
                code: "offline",
                message: "Tidak ada koneksi internet. Coba lagi saat online.",
              },
            }),
            {
              status: 503,
              headers: { "Content-Type": "application/json" },
            }
          )
      )
    );
    return;
  }

  // Aset shell: tampilkan cache dulu (cepat/offline), perbarui di latar.
  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const cached = await cache.match(request);
      const network = fetch(request)
        .then((response) => {
          if (response.ok) cache.put(request, response.clone());
          return response;
        })
        .catch(() => cached);
      event.waitUntil(network.catch(() => null));
      return cached || network;
    })
  );
});
