const CACHE="vendafacil-shell-v10";
const ASSETS=["./","./index.html","./styles.css","./app.js","./vendor/pdf.min.js","./vendor/pdf.worker.min.js","./manifest.webmanifest","./icon.svg","./icon-192.png","./icon-512.png"];
self.addEventListener("install",e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS))));
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==CACHE).map(k=>caches.delete(k))))));
self.addEventListener("fetch",e=>{
  if(e.request.method!=="GET")return;
  const u=new URL(e.request.url);
  if(u.origin!==location.origin)return;
  e.respondWith((async()=>{
    const hit=await caches.match(e.request);
    if(hit)return hit;
    try{
      const response=await fetch(e.request);
      if(response.ok&&response.type==="basic"){
        const copy=response.clone();
        caches.open(CACHE).then(c=>c.put(e.request,copy));
      }
      return response;
    }catch(error){
      if(e.request.mode==="navigate")return caches.match("./index.html");
      throw error;
    }
  })());
});