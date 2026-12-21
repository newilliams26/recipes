self.addEventListener('install',event=>{
  event.waitUntil(caches.open(cacheName).then(cache=>cache.addAll(assets)))
})

self.addEventListener('activate',event=>{
  event.waitUntil(caches.keys().then(keys=>Promise.all(
    keys.filter(key=>key.startsWith('recipe-box-') && key!==cacheName).map(key=>caches.delete(key))
  )).then(()=>self.clients.claim()))
})

self.addEventListener('fetch',event=>{
  const request = event.request
  const url = new URL(request.url)
  if(request.method!=='GET' || url.origin!==self.location.origin || !assets.includes(url.pathname)) return
  if(url.pathname==='/' && request.mode!=='navigate') return
  event.respondWith(caches.open(cacheName).then(async cache=>{
    const hit = await cache.match(url.pathname,{ignoreVary:true})
    return hit || fetch(request)
  }))
})
