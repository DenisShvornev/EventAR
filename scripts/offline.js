import {
  copyFile,
  mkdir,
  readdir,
  readFile,
  writeFile,
} from "node:fs/promises";
import { createHash } from "node:crypto";
await mkdir("dist/licenses", { recursive: true });
for (const [source, name] of [
  ["LICENSE", "EventAR"],
  ["node_modules/three/LICENSE", "Three"],
  ["node_modules/pdfjs-dist/LICENSE", "PDF-js"],
])
  await copyFile(source, "dist/licenses/" + name + ".txt");
const paths = (await readdir("dist", { recursive: true, withFileTypes: true }))
  .filter((f) => f.isFile() && f.name !== "sw.js")
  .map((f) =>
    (f.parentPath + "/" + f.name)
      .replaceAll("\\", "/")
      .replace(/^.*?dist\//, ""),
  )
  .sort();
const hash = createHash("sha256");
for (const p of paths) hash.update(await readFile("dist/" + p));
const version = hash.digest("hex").slice(0, 16);
await writeFile(
  "dist/sw.js",
  `
const prefix='eventar:'+self.registration.scope+':';
const cacheName=prefix+'${version}';
const files=${JSON.stringify(paths)};
self.addEventListener('install',event=>event.waitUntil(
  caches.open(cacheName).then(cache=>cache.addAll(files)).then(()=>self.skipWaiting())
));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const k of await caches.keys()) if(k.startsWith(prefix) && k!==cacheName) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET' || !event.request.url.startsWith(self.registration.scope)) return;
  event.respondWith((async()=>{
    const cache=await caches.open(cacheName);
    // The static build has one representation, including for module CORS requests.
    const cached=await cache.match(event.request.mode==='navigate'?'index.html':event.request,{ignoreVary:true});
    return cached || fetch(event.request);
  })());
});`,
);
