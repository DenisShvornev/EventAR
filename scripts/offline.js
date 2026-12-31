import {
  cp,
  copyFile,
  mkdir,
  readdir,
  readFile,
  writeFile,
} from "node:fs/promises";
import { createHash } from "node:crypto";
await mkdir("dist/licenses", { recursive: true });
for (const [source, name] of [
  ["LICENSE", "PopUpSpace"],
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
const { GITHUB_RUN_NUMBER: run, GITHUB_SHA: sha } = process.env;
const build = /^\d+$/.test(run) && /^[a-f0-9]{40}$/.test(sha)
  ? "#" + run + " · " + sha.slice(0, 7)
  : "local-" + hash.copy().digest("hex").slice(0, 8);
const version = hash.update(build).digest("hex").slice(0, 16);
const html = await readFile("dist/index.html", "utf8");
await writeFile("dist/index.html", html.replace('data-build="dev"', 'data-build="' + build + '"'));
// Keep the published version outside the offline cache.
await writeFile("dist/version.json", JSON.stringify({ build }));
const shell = "index-" + version + ".html";
await copyFile("dist/index.html", "dist/" + shell);
await writeFile(
  "dist/sw.js",
  `
const prefix='eventar:'+self.registration.scope+':';
const cacheName=prefix+'${version}';
const shell=${JSON.stringify(shell)};
const files=${JSON.stringify(paths.filter(p => p !== "index.html"))};
self.addEventListener('install',event=>event.waitUntil(
  caches.open(cacheName).then(cache=>cache.addAll([...files,shell].map(path=>new Request(new URL(path,self.registration.scope),{cache:'reload'})))).then(()=>self.skipWaiting())
));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  const previous=(await caches.keys()).filter(k=>k.startsWith(prefix) && k!==cacheName);
  for(const k of previous.slice(0,-1)) await caches.delete(k);
  await self.clients.claim();
  // Only an explicit recovery link is redirected during a legacy upgrade.
  const recovery=new URL('update.html',self.registration.scope).pathname;
  for(const client of await self.clients.matchAll({type:'window'})) {
    // The new navigation's fetch can only finish AFTER activation completes.
    if(new URL(client.url).pathname===recovery) client.navigate(self.registration.scope).catch(()=>{});
  }
})()));
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET' || !event.request.url.startsWith(self.registration.scope)) return;
  event.respondWith((async()=>{
    const cache=await caches.open(cacheName);
    if(event.request.mode==='navigate') {
      const path=new URL(event.request.url).pathname;
      if(path===new URL('update.html',self.registration.scope).pathname) return Response.redirect(self.registration.scope);
      if([self.registration.scope,new URL('index.html',self.registration.scope).href].includes(new URL(path,self.registration.scope).href)) {
        try {
          const online=await fetch(event.request,{cache:'no-store'});
          if(online.ok) return online;
        } catch { /* Offline: use the shell installed with this bundle. */ }
        return cache.match(shell);
      }
    }
    // The static build has one representation, including for module CORS requests.
    const cached=await cache.match(event.request,{ignoreVary:true});
    if(!cached && new URL(event.request.url).pathname.startsWith(new URL('assets/',self.registration.scope).pathname)) {
      for(const name of (await caches.keys()).filter(k=>k.startsWith(prefix) && k!==cacheName)) {
        const older=await (await caches.open(name)).match(event.request,{ignoreVary:true});
        if(older) return older;
      }
    }
    return cached || fetch(event.request);
  })());
});`,
);

// iOS-only binary. Keep it out of the shared offline precache and Vite transforms.
await cp("node_modules/@8thwall/engine-binary/dist", "dist/world-v1", { recursive: true });
