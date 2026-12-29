const generation='__BUILD__';
const CORE='historia-core-'+generation;
const SHELL=__SHELL__;
const catalogPath='./releases/'+generation+'/catalog.json';
const origin=new URL(self.registration.scope);
const scoped=path=>new URL(path,origin).href;
self.addEventListener('install',event=>event.waitUntil(caches.open(CORE).then(cache=>
  cache.addAll(Object.entries(SHELL).map(([path,integrity])=>new Request(scoped(path),{cache:'reload',integrity}))))));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const name of await caches.keys())if(name.startsWith('historia-core-')&&name!==CORE)await caches.delete(name);
  await clients.claim();
})()));
self.addEventListener('fetch',event=>{
  const url=new URL(event.request.url);
  if(event.request.method!=='GET'||!url.href.startsWith(origin.href))return;
  const path='./'+url.pathname.slice(origin.pathname.length);
  if(event.request.mode==='navigate'||Object.hasOwn(SHELL,path)) {
    event.respondWith((async()=>{
      const cache=await caches.open(CORE);
      const key=event.request.mode==='navigate'?'./index.html':path;
      const stored=await cache.match(scoped(key));
      return stored??fetch(scoped(key),{integrity:SHELL[key]});
    })());
  } else if(/^\.\/stories\/[a-z0-9-]+\/[a-f0-9]{12}\//.test(path)) {
    event.respondWith((async()=>{
      const cached=await caches.match(event.request);
      if(cached)return cached;
      const result=await fetch(event.request);
      if(result.ok) {
        const cache=await caches.open(CORE);
        await cache.put(event.request,result.clone()).catch(()=>{});
      }
      return result;
    })());
  }
});
self.addEventListener('message',event=>{
  if(event.data?.action==='activate-home') {
    event.waitUntil((async()=>{
      const tabs=(await clients.matchAll({type:'window',includeUncontrolled:true}))
        .filter(tab=>tab.url.startsWith(origin.href));
      if(tabs.length===1&&tabs[0].id===event.source.id&&
        !new URL(tabs[0].url).search&&self.registration.waiting===self.serviceWorker)
        await self.skipWaiting();
    })());
    return;
  }
  if(event.data?.action!=='save-story'||!event.ports[0])return;
  event.waitUntil((async()=>{
    const port=event.ports[0];
    try {
      const core=await caches.open(CORE);
      const catalogue=await (await core.match(scoped(catalogPath))).json();
      const item=catalogue.stories.find(story=>story.id===event.data.id&&story.revision===event.data.revision);
      if(!item)throw new Error('Story unavailable');
      const prefix='historia-story-'+item.id+'-';
      const name=prefix+item.revision;
      const requests=[item.manifest,item.cover];
      const result=await fetch(scoped(item.manifest)).catch(()=>core.match(scoped(item.manifest)));
      if(!result?.ok)throw new Error('Manifest unavailable');
      const narrative=await result.json();
      for(const resource of narrative.resources)if(resource.file)requests.push(item.base+'assets/'+resource.file);
      const cache=await caches.open(name);
      await cache.addAll([...new Set(requests)].map(scoped));
      await cache.put(scoped('./__historia-offline/'+item.id),new Response(JSON.stringify(item),{headers:{'content-type':'application/json'}}));
      for(const key of await caches.keys())if(key.startsWith(prefix)&&key.length===name.length&&key!==name)await caches.delete(key);
      port.postMessage({ok:true});
    } catch {port.postMessage({ok:false});}
  })());
});
