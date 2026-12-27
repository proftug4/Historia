const CORE='historia-core-__BUILD__';
const SHELL=['./','./index.html','./style.css','./app.js','./dom.js','./engine.js','./model.js','./editor.js',
  './catalog.json','./art/mark.svg','./art/serif.ttf','./art/hero.webp','./art/land.json'];
const origin=new URL(self.registration.scope);
const scoped=path=>new URL(path,origin).href;
self.addEventListener('install',event=>event.waitUntil(caches.open(CORE).then(cache=>
  cache.addAll(SHELL.map(path=>new Request(scoped(path),{cache:'reload'}))))));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const name of await caches.keys())if(name.startsWith('historia-core-')&&name!==CORE)await caches.delete(name);
  await clients.claim();
})()));
self.addEventListener('fetch',event=>{
  const url=new URL(event.request.url);
  if(event.request.method!=='GET'||!url.href.startsWith(origin.href))return;
  const path='./'+url.pathname.slice(origin.pathname.length);
  if(event.request.mode==='navigate'||SHELL.includes(path)) {
    event.respondWith((async()=>{
      const cache=await caches.open(CORE);
      const stored=await cache.match(scoped(event.request.mode==='navigate'?'./':path));
      return stored??fetch(event.request);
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
  if(event.data?.action!=='save-story'||!event.ports[0])return;
  event.waitUntil((async()=>{
    const port=event.ports[0];
    try {
      const core=await caches.open(CORE);
      const catalogue=await (await core.match(scoped('./catalog.json'))).json();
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
