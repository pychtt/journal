// เปิดแอปได้ตอน offline: ลองเน็ตก่อน ถ้าไม่ได้ใช้ของที่แคชไว้
const CACHE = "planner-v14";
const FILES = ["./", "index.html", "styles.css", "app.js", "planner.js", "templates.js", "manifest.webmanifest", "icon-180.png", "icon-512.png"];

// cache: "reload" / "no-cache" กัน Safari หยิบไฟล์เก่าจาก HTTP cache มาใช้หลังอัปเดตแอป
self.addEventListener("install", (e) => e.waitUntil(caches.open(CACHE)
  .then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: "reload" })))).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(caches.keys()
  .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    fetch(e.request, { cache: "no-cache" })
      .then((res) => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
        return res;
      })
      .catch(() => caches.match(e.request))
  );
});
