import {el,json,normal,storyURL,textFor,yearText} from './dom.js';
import {mountStory} from './engine.js';

const portal='https://proftug4.github.io/exploratorium/';
const main=document.querySelector('main');
const getParams=()=>new URLSearchParams(location.search);
function preference() {
  try {return localStorage.getItem('historia-language');} catch {return null;}
}
let lang=(getParams().get('lang')??preference())==='en'?'en':'pt';
const t=(pt,en)=>lang==='pt'?pt:en;
const loc=value=>textFor(value,lang);
let catalogPromise,session,pageRender=0;
const worker='serviceWorker' in navigator&&isSecureContext?
  navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).catch(()=>null):Promise.resolve(null);

const updateNotice=el('aside',{class:'wrap notice',role:'status',hidden:true});
main.before(updateNotice);
let interacted=false;
for(const type of ['pointerdown','keydown','input','scroll'])
  addEventListener(type,()=>{interacted=true;},{once:true});

worker.then(reg=>{
  if(!reg)return;
  let requested;
  function offer() {
    const next=reg.waiting;
    if(!next||!navigator.serviceWorker.controller)return;
    updateNotice.hidden=false;
    if(interacted||location.search||location.hash||document.hidden)return;
    try {
      if(Date.now()-Number(sessionStorage.getItem('historia-reload'))<60000)return;
    } catch {return;}
    requested=next;
    next.postMessage({action:'activate-home'});
  }
  navigator.serviceWorker.addEventListener('controllerchange',()=>{
    if(!requested||navigator.serviceWorker.controller!==requested||interacted)return;
    requested=null;
    try {sessionStorage.setItem('historia-reload',String(Date.now()));} catch {return;}
    location.reload();
  });
  function watch() {
    const next=reg.installing;
    next?.addEventListener('statechange',()=>{if(next.state==='installed')offer();});
    offer();
  }
  reg.addEventListener('updatefound',watch);
  watch();
  const check=()=>reg.waiting?offer():reg.update().catch(()=>{});
  addEventListener('online',check);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)check();});
  setInterval(()=>{if(!document.hidden&&navigator.onLine)check();},15*60*1000);
});

function setChrome() {
  updateNotice.textContent=t('Nova versão disponível. Guarde o seu trabalho, feche todos os separadores do Historia e volte a abrir.',
    'Update available. Save your work, close all Historia tabs and reopen.');
  document.documentElement.lang=t('pt-PT','en');
  const skip=document.querySelector('#skip');
  skip.textContent=t('Saltar para o conteúdo','Skip to content');
  skip.onclick=e=>{e.preventDefault();main.focus();};
  const nav=document.querySelector('#nav');
  nav.setAttribute('aria-label',t('Navegação','Navigation'));
  nav.replaceChildren(
    el('a',{href:'./#catalog'},'Atlas'),
    el('a',{href:'./?editor'},'Editor'),
    el('a',{href:portal,class:'portal-link'},'Exploratorium ↗'),
    el('button',{type:'button',id:'language','aria-label':t('Switch to English','Mudar para português'),lang:t('en','pt-PT'),onclick:async()=>{
      lang=t('en','pt');
      try {localStorage.setItem('historia-language',lang);} catch {}
      const url=new URL(location.href);
      url.searchParams.delete('lang');
      history.replaceState(null,'',url);
      await render();
      document.querySelector('#language')?.focus();
    }},t('EN','PT')));
  document.querySelector('#footer').replaceChildren(
    el('a',{href:portal},'Exploratorium ↗'),
    el('a',{href:'https://github.com/proftug4/Historia'},t('Código e documentação','Code and documentation')),
    el('span',{class:'muted'},'v1.0'));
}

const boundaries=[1,500,1500,1800,1900];
function yearBand(year) {
  if(year<0)return t('Antes da era comum','Before the Common Era');
  if(year<500)return t('Antiguidade','Antiquity');
  if(year<1500)return '500–1499';
  if(year<1800)return '1500–1799';
  if(year<1900)return '1800–1899';
  return t('1900 em diante','1900 onwards');
}
const yearBands=item=>[item.start,item.end,...boundaries.filter(y=>y>item.start&&y<item.end)].map(yearBand);
function home(items) {
  document.title='Historia — Explore the past';
  const results=el('div',{class:'cards',id:'results'});
  const count=el('span',{class:'muted',role:'status'});
  const lookup=key=>[...new Set(items.flatMap(item=>item[key].map(loc)))].sort((a,b)=>a.localeCompare(b,lang));
  const bands=[...new Set(items.flatMap(yearBands))];
  const search=el('input',{id:'search',type:'search',placeholder:t('Título, região ou tema…','Title, region or theme…'),oninput:apply});
  const select=(name,options)=>el('select',{'aria-label':name,onchange:apply},
    el('option',{value:''},t('Todos','All')),options.map(option=>el('option',{value:option},option)));
  const region=select(t('Região','Region'),lookup('regions'));
  const theme=select(t('Tema','Theme'),lookup('themes'));
  const period=select(t('Período','Period'),bands);
  function apply() {
    const matches=items.filter(item=>{
      const catalogueText=[item.title,item.summary,...item.themes,...item.regions].flatMap(value=>Object.values(value)).join(' ');
      return normal(catalogueText).includes(normal(search.value.trim()))&&
        (!region.value||item.regions.map(loc).includes(region.value))&&
        (!theme.value||item.themes.map(loc).includes(theme.value))&&
        (!period.value||yearBands(item).includes(period.value));
    });
    count.textContent=matches.length+' '+(matches.length===1?t('narrativa','story'):t('narrativas','stories'));
    results.replaceChildren(...matches.map(item=>el('a',{class:'card',href:storyURL(item.id)},
      el('img',{src:item.cover,alt:'',width:640,height:396,loading:'lazy'}),
      el('div',{class:'card-body'},el('span',{class:'eyebrow'},yearText(item.start,lang)+' — '+yearText(item.end,lang)),
        el('h3',{},loc(item.title)),el('p',{},loc(item.summary)),el('strong',{},t('Explorar narrativa','Explore story')+' ↗')))));
    if(!matches.length)results.append(el('p',{class:'notice'},t('Nenhuma narrativa corresponde à pesquisa.','No stories match your search.')));
  }
  const label=(text,control)=>el('label',{},text,control);
  main.replaceChildren(el('section',{class:'hero'},
    el('img',{src:new URL('./art/hero.webp',import.meta.url),alt:'',fetchpriority:'high',width:1536,height:768}),
    el('div',{class:'wrap hero-inner'},el('p',{class:'eyebrow'},t('Atlas interactivo · Exploratorium','Interactive atlas · Exploratorium')),
      el('h1',{},t('Explora o passado.','Explore the past.')),
      el('p',{},t('Viaja por acontecimentos, lugares e documentos que ajudam a compreender como o mundo mudou.','Travel through events, places and documents that help explain how the world changed.')),
      el('a',{href:'#catalog',class:'button primary'},t('Explorar narrativas','Explore stories')+' ↓')),
    el('a',{class:'hero-credit',href:'https://commons.wikimedia.org/wiki/File:Cantino_planisphere_1502.jpg'},t('Planisfério de Cantino, 1502 · domínio público','Cantino planisphere, 1502 · public domain'))),
    el('section',{class:'wrap catalog',id:'catalog'},
      el('div',{class:'section-top'},el('h2',{},t('Narrativas históricas','Historical stories')),count),
      el('div',{class:'filters'},label(t('Pesquisar','Search'),search),label(t('Período','Period'),period),
        label(t('Região','Region'),region),label(t('Tema','Theme'),theme)),results));
  apply();
}

async function saveOffline(item) {
  if(!await worker)throw new Error('Service worker unavailable');
  const active=(await navigator.serviceWorker.ready).active;
  const channel=new MessageChannel();
  const reply=new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(new Error('Offline timeout')),45000);
    channel.port1.onmessage=({data})=>{clearTimeout(timer);channel.port1.close();data.ok?resolve():reject(new Error('Offline cache'));};
  });
  active.postMessage({action:'save-story',id:item.id,revision:item.revision},[channel.port2]);
  return reply;
}

async function archivedStory(id) {
  if(!('caches' in window))return;
  const marker=await caches.match(new URL('./__historia-offline/'+id,location.href));
  if(!marker)return;
  const item=await marker.json();
  const cached=await caches.match(new URL(item.manifest,location.href));
  if(cached)return {item,narrative:await cached.json()};
}

async function loadStory(item) {
  // A recently visited manifest alone does not guarantee that its assets exist.
  if(!navigator.onLine) {
    const saved=await archivedStory(item.id);
    if(saved)return saved;
  }
  try {return {item,narrative:await json(item.manifest)};}
  catch(error) {
    const saved=await archivedStory(item.id);
    if(saved)return saved;
    throw error;
  }
}
async function render() {
  const ticket=++pageRender;
  setChrome();
  const params=getParams();
  try {
    if(params.has('editor')){
      const {mountEditor}=await import('./editor.js');
      if(ticket!==pageRender)return;
      document.title=t('Editor · Historia','Editor · Historia');
      session=mountEditor(main,{lang,session});
      return;
    }
    catalogPromise??=json(new URL('./catalog.json',import.meta.url)).catch(error=>{catalogPromise=undefined;throw error;});
    const {stories}=await catalogPromise;
    if(ticket!==pageRender)return;
    if(!params.has('n')) {
      home(stories);
      if(location.hash==='#catalog')document.querySelector('#catalog').scrollIntoView();
      return;
    }
    const entry=stories.find(story=>story.id===params.get('n'));
    if(!entry)throw new Error('Story unavailable');
    const {item,narrative}=await loadStory(entry);
    if(ticket!==pageRender)return;
    document.title=loc(narrative.title)+' · Historia';
    mountStory(main,narrative,{lang,eventId:params.get('e'),assetURL:file=>item.base+'assets/'+file,
      onEvent:id=>{if(getParams().get('e')!==id)history.pushState(null,'',storyURL(item.id,id));},
      onOffline:item.revision===entry.revision&&'serviceWorker' in navigator?()=>saveOffline(item):null});
    if(params.has('e'))main.querySelector('[data-event-detail]')?.focus({preventScroll:false});
  } catch {
    if(ticket!==pageRender)return;
    main.replaceChildren(el('section',{class:'wrap pad stack'},el('h1',{},t('Conteúdo indisponível','Content unavailable')),
      el('p',{},t('Verifique o endereço ou volte a tentar com ligação à Internet.','Check the address or try again with an Internet connection.')),
      el('a',{href:'./'},t('Voltar ao catálogo','Back to catalogue'))));
  }
}
addEventListener('popstate',render);
render();
