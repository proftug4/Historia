import {el,svg,para,textFor,storyURL,yearText,eventDate,json} from './dom.js';
import {absoluteYear,dateNumber,safeURL} from './model.js';

const labels={
  overview:['Visão geral','Overview'],timeline:['Cronologia','Timeline'],map:['Geografia','Geography'],
  entities:['Entidades','People & entities'],context:['Contexto','Context'],resources:['Documentos','Documents'],
  indicators:['Indicadores','Comparisons'],tour:['Visita guiada','Guided tour'],
  documented:['Documentado','Documented'],estimate:['Estimativa','Estimate'],interpretation:['Interpretação','Interpretation'],
  hypothesis:['Hipótese','Hypothesis'],disputed:['Controverso ou incerto','Disputed or uncertain'],
  approximate:['Aproximada','Approximate'],contemporary:['Contemporânea','Contemporary'],
  photograph:['Fotografia','Photograph'],document:['Documento','Document'],artwork:['Obra artística','Artwork'],
  diagram:['Diagrama','Diagram'],reconstruction:['Reconstrução','Reconstruction'],
  person:['Pessoa','Person'],institution:['Instituição','Institution'],people:['Povo','People'],
  organisation:['Organização','Organisation'],programme:['Programa','Programme'],
  cause:['Causa','Cause'],consequence:['Consequência','Consequence'],
  association:['Associação','Association'],comparison:['Comparação','Comparison']
};
let mapData;
export function mountStory(root,n,{lang='pt',eventId,assetURL,onEvent,onOffline,preview=false}={}) {
  const t=(pt,en)=>lang==='pt'?pt:en;
  const loc=value=>textFor(value,lang);
  const lbl=key=>labels[key]?.[lang==='pt'?0:1]??key;
  const cover=n.resources.find(r=>r.id===n.cover);
  const lookup=group=>new Map((n[group]??[]).map(item=>[item.id,item]));
  const events=lookup('events'),places=lookup('places'),entities=lookup('entities'),sources=lookup('sources'),resources=lookup('resources'),categories=lookup('categories');
  const chronology=[...events.values()].sort((a,b)=>dateNumber(a.start)-dateNumber(b.start));
  const start=Math.min(...n.periods.map(p=>p.start));
  const end=Math.max(...n.periods.map(p=>p.end));
  const span=yearText(start,lang)+' – '+yearText(end,lang);
  const available=[['overview',true],['timeline',events.size],['map',places.size||n.territories?.length],['entities',entities.size],
    ['context',n.context?.length||n.eventLinks?.length],['resources',resources.size],
    ['indicators',n.indicators?.length],['tour',n.tour?.length]].filter(([,exists])=>exists).map(([key])=>key);
  let tab=eventId?'timeline':'overview', selected=events.get(eventId), chartZoom=1, filter='', filterPeriod='', step=0;
  let selectedPlace='', territoryYear=end, routeId='', viewScale=1, mapShift=[0,0];
  const content=el('section',{class:'wrap story-body',id:preview?'preview-content':'story-content'});
  const tabs=el('div',{class:'wrap'});
  const chip=text=>el('span',{class:'chip'},text);
  const imageFor=(r,attrs={})=>r?.file&&!r.file.endsWith('.pdf')?el('img',{src:assetURL(r.file),alt:loc(r.title),...attrs}):null;
  const refs=(ids,details=true)=>{
    if(!ids?.length)return null;
    const list=el('ul',{},ids.map(id=>{
      const source=sources.get(id);
      if(!source)return null;
      return el('li',{},el('a',{href:safeURL(source.url),rel:'noopener noreferrer'},source.title),
        ' · '+source.publisher,source.note?el('small',{},' — '+loc(source.note)):null);
    }));
    return details?el('details',{},el('summary',{},t('Fontes','Sources')),list):list;
  };
  const eventButton=(item,extra={})=>el('button',{type:'button',onclick:()=>goEvent(item.id),...extra},loc(item.title));
  const signal=item=>el('div',{class:'row'},chip(lbl(item.certainty)),item.approximate?chip(t('Data aproximada','Approximate date')):null);
  const asset=r=>r.file && !r.file.endsWith('.pdf')?imageFor(r,{loading:'lazy'}):null;
  function goEvent(id) {
    selected=events.get(id);
    if(!selected)return;
    if(tab==='timeline' && !displayedEvents().includes(selected)){filter='';filterPeriod='';}
    onEvent?.(id);
    const old=content.querySelector('.timeline-pan')?.scrollLeft;
    show('timeline');
    const pane=content.querySelector('.timeline-pan');
    if(old&&pane)pane.scrollLeft=old;
    content.querySelector('[data-event-detail]')?.focus({preventScroll:false});
  }
  function show(next) {
    tab=next;
    for(const button of tabs.children)button.setAttribute('aria-pressed',button.dataset.tab===tab?'true':'false');
    const sections={overview:overview,timeline:timeline,map:map,entities:entitySection,context:context,resources:resourceSection,indicators:indicatorSection,tour:tour};
    content.replaceChildren(el('h2',{},lbl(next)),sections[next]());
  }
  for(const key of available)tabs.append(el('button',{type:'button','data-tab':key,'aria-controls':content.id,onclick:()=>show(key)},lbl(key)));
  const offlineStatus=el('span',{role:'status',class:'muted'});
  root.replaceChildren(el('section',{class:'story-hero'},
    imageFor(cover,{alt:''}),el('div',{class:'wrap'},
      preview?null:el('a',{href:'./'},t('← Catálogo','← Catalogue')),
      el('p',{class:'eyebrow'},span),el('h1',{},loc(n.title)),...para(n.summary,lang),
      el('div',{class:'row'},available.includes('tour')?el('button',{type:'button',class:'primary',onclick:()=>{
        show('tour');content.querySelector('h2').scrollIntoView();
      }},t('Iniciar visita','Start tour')+' →'):null,
      onOffline?el('button',{type:'button',onclick:async event=>{
        const button=event.currentTarget;
        button.disabled=true;
        offlineStatus.textContent=t('A descarregar…','Downloading…');
        try {await onOffline();offlineStatus.textContent=t('Disponível offline neste navegador.','Available offline in this browser.');}
        catch {offlineStatus.textContent=t('O descarregamento falhou.','Download failed.');}
        finally {button.disabled=false;}
      }},t('Guardar para offline','Save for offline')):null,offlineStatus))),
    el('nav',{class:'tabs','aria-label':t('Secções da narrativa','Story sections')},tabs),content);
  show(tab);

  function overview() {
    return el('div',{class:'content-grid'},
      el('section',{class:'block stack'},el('h3',{},t('Âmbito histórico','Historical scope')),...para(n.scope,lang),
        el('div',{class:'row'},n.regions.map(value=>chip(loc(value))),n.themes.map(value=>chip(loc(value))))),
      el('section',{class:'block stack'},el('h3',{},t('Períodos','Periods')),el('div',{class:'compact'},n.periods.map(p=>
        el('button',{type:'button',onclick:()=>{filterPeriod=p.id;filter='';selected=undefined;show('timeline');content.querySelector('select')?.focus();}},
          loc(p.title)+' · '+yearText(p.start,lang)+'–'+yearText(p.end,lang)))),refs(n.sources.map(s=>s.id))));
  }
  function displayedEvents() {
    const period=n.periods.find(item=>item.id===filterPeriod);
    return chronology.filter(item=>(!filter||item.category===filter)&&
      (!period||item.start.year<=period.end&&(item.end??item.start).year>=period.start));
  }
  function timeline() {
    const matches=displayedEvents();
    const period=n.periods.find(item=>item.id===filterPeriod);
    const first=absoluteYear(period?.start??start);
    const last=absoluteYear(period?.end??end)+1;
    const interval=last-first;
    const percent=year=>Math.min(100,Math.max(0,(year-first)/interval*100));
    const stage=el('div',{class:'timeline-stage',style:'width:'+chartZoom*100+'%'});
    const grid=el('div',{class:'time-grid'});
    const tickEvery=Math.max(1,Math.ceil(interval/5));
    for(let tick=first;tick<last;tick+=tickEvery)grid.append(el('span',{class:'tick',style:'left:'+percent(tick)+'%'},yearText(tick<=0?tick-1:tick,lang)));
    const lanes=[];
    for(const event of matches) {
      const left=percent(dateNumber(event.start));
      const width=Math.max(0,percent(dateNumber(event.end??event.start,Boolean(event.end)))-left);
      const visualEnd=left+Math.max(width,20/chartZoom);
      let lane=lanes.findIndex(occupied=>occupied<left);
      if(lane<0)lane=lanes.length;
      lanes[lane]=visualEnd;
      grid.append(eventButton(event,{class:'event-mark'+(event.approximate?' approx':''),'aria-current':selected?.id===event.id?'true':null,
        'aria-label':eventDate(event,lang)+' · '+loc(event.title),
        style:'left:min('+left+'%,calc(100% - 28px));top:'+(31+lane*33)+'px;width:min(max(28px,'+Math.max(width,12/chartZoom)+'%),calc(100% - '+left+'% + 18px));'}));
    }
    stage.style.minHeight=Math.max(84,lanes.length*33+39)+'px';
    stage.append(grid);
    const pan=el('div',{class:'timeline-pan',tabindex:0,'aria-label':t('Friso cronológico proporcional','Proportional timeline')},stage);
    function changeZoom(change) {
      const current=stage.offsetWidth;
      chartZoom=Math.max(1,Math.min(16,chartZoom*change));
      const relative=(pan.scrollLeft+pan.clientWidth/2)/current;
      stage.style.width=chartZoom*100+'%';
      pan.scrollLeft=Math.max(0,relative*stage.offsetWidth-pan.clientWidth/2);
    }
    const select=(name,value,items,action)=>el('label',{class:'field'},name,el('select',{onchange:e=>{
      action(e.target.value);selected=displayedEvents().includes(selected)?selected:undefined;show('timeline');
      content.querySelectorAll('select')[name===lbl('timeline')?0:(e.target.dataset.period?1:0)]?.focus();
    },'data-period':items===n.periods?'true':null},el('option',{value:'',selected:!value},t('Todos','All')),
    items.map(item=>el('option',{value:item.id,selected:item.id===value},loc(item.title)))));
    const active=selected??matches[0];
    return el('div',{},eventId&&!events.has(eventId)?el('p',{class:'notice'},t('Endereço de acontecimento desconhecido.','Unknown event address.')):null,
      el('div',{class:'row'},select(t('Categoria','Category'),filter,n.categories,v=>{filter=v;}),
        select(t('Período','Period'),filterPeriod,n.periods,v=>{filterPeriod=v;}),
        el('button',{type:'button','aria-label':t('Reduzir ampliação','Zoom out'),onclick:()=>changeZoom(.5)},'−'),
        el('button',{type:'button','aria-label':t('Aumentar ampliação','Zoom in'),onclick:()=>changeZoom(2)},'+')),
      pan,el('div',{class:'content-grid'},el('div',{class:'block compact'},matches.length?matches.map(item=>
        eventButton(item,{'aria-current':active?.id===item.id?'true':null,'aria-label':eventDate(item,lang)+' · '+loc(item.title)})):
        el('p',{},t('Nenhum acontecimento para estes filtros.','No events match these filters.'))),
      active?eventDetail(active):null));
  }
  function eventDetail(item) {
    const links=(n.eventLinks??[]).filter(link=>link.from===item.id||link.to===item.id);
    return el('article',{class:'block stack',tabindex:-1,'data-event-detail':true},
      el('p',{class:'eyebrow'},eventDate(item,lang)+' · '+loc(categories.get(item.category)?.title)),el('h3',{},loc(item.title)),signal(item),...para(item.body,lang),
      item.places?.length?el('div',{class:'row'},item.places.map(id=>el('button',{type:'button',onclick:()=>{selectedPlace=id;show('map');}},loc(places.get(id).title)))):null,
      item.entities?.length?el('p',{class:'muted'},item.entities.map(id=>loc(entities.get(id).title)).join(' · ')):null,
      item.resources?.map(id=>{const r=resources.get(id);return el('figure',{class:'resource'},asset(r),el('figcaption',{},loc(r.title)+' · '+r.credit+' · '+r.license),' ',refs(r.sources));}),
      links.length?el('div',{class:'stack'},links.map(link=>el('div',{},chip(lbl(link.kind)+' · '+lbl(link.certainty)),...para(link.body,lang),eventButton(events.get(link.from===item.id?link.to:link.from)),refs(link.sources)))):null,
      refs(item.sources),preview?null:el('a',{href:storyURL(n.id,item.id)},t('Endereço permanente','Permanent link')));
  }
  function map() {
    const width=720,height=360;
    const plot=svg('svg',{viewBox:'0 0 720 360',class:'map-svg',role:'group','aria-label':t('Mapa interactivo','Interactive map')});
    const layer=svg('g');
    const coast=svg('g',{'aria-hidden':'true'});
    const precision=el('p',{class:'muted'});
    const info=el('div',{class:'block stack'});
    const placeOptions=el('select',{'aria-label':t('Localização','Location'),onchange:e=>{selectedPlace=e.target.value;paint();}},
      el('option',{value:''},t('Seleccionar localização','Select a location')),
      [...places.values()].map(p=>el('option',{value:p.id,selected:p.id===selectedPlace},loc(p.title))));
    const routes=n.routes??[],territories=n.territories??[];
    const routeOptions=routes.length?el('select',{'aria-label':t('Rota','Route'),onchange:e=>{routeId=e.target.value;paint();}},
      el('option',{value:''},t('Todas as rotas','All routes')),routes.map(r=>el('option',{value:r.id,selected:r.id===routeId},loc(r.title)))):null;
    const project=([lon,lat])=>[(lon+180)*2,(90-lat)*2];
    const shape=(points,close=false)=>points.map((c,i)=>(i?'L':'M')+project(c).join(' ')).join(' ')+(close?' Z':'');
    function transform() {
      const [x,y]=mapShift;
      plot.setAttribute('viewBox',[(width-width/viewScale)/2+x,(height-height/viewScale)/2+y,width/viewScale,height/viewScale].join(' '));
    }
    function paint() {
      layer.replaceChildren();
      const available=territories.filter(item=>item.start<=territoryYear&&item.end>=territoryYear);
      for(const area of available)for(const ring of area.geometry)layer.append(svg('path',{d:shape(ring,true),class:'map-territory '+area.boundary}));
      const drawn=routes.filter(item=>!routeId||item.id===routeId);
      for(const route of drawn) {
        const path=route.points.map(id=>places.get(id).coordinate);
        const segments=[];let segment=[];
        for(const point of path) {
          if(segment.length&&Math.abs(point[0]-segment.at(-1)[0])>180){segments.push(segment);segment=[];}
          segment.push(point);
        }
        segments.push(segment);
        for(const line of segments)layer.append(svg('path',{d:shape(line),class:'map-route','aria-hidden':'true'}));
      }
      for(const p of places.values()) {
        const [cx,cy]=project(p.coordinate);
        const mark=svg('circle',{cx,cy,r:5,tabindex:0,role:'button','aria-label':loc(p.title),'aria-pressed':p.id===selectedPlace,
          class:'map-point'+(p.id===selectedPlace?' selected':'')});
        const activate=()=>{selectedPlace=p.id;placeOptions.value=p.id;paint();[...layer.querySelectorAll('circle')][[...places.keys()].indexOf(p.id)]?.focus();};
        mark.addEventListener('click',activate);
        mark.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();activate();}});
        layer.append(mark);
      }
      const place=places.get(selectedPlace);
      const related=place?chronology.filter(e=>e.places?.includes(place.id)):[];
      info.replaceChildren(
        ...(place?[el('section',{class:'stack'},el('h3',{},loc(place.title)),...para(place.body,lang),related.map(item=>eventButton(item)),refs(place.sources))]:[]),
        ...drawn.map(r=>el('section',{class:'stack'},el('h3',{},loc(r.title)),...para(r.body,lang),
          el('p',{class:'muted'},r.points.map(id=>loc(places.get(id).title)).join(' → ')),r.event?eventButton(events.get(r.event)):null,refs(r.sources))),
        ...available.map(item=>el('section',{class:'stack'},el('h3',{},loc(item.title)),chip(lbl(item.boundary)),...para(item.body,lang),refs(item.sources))));
      if(!info.textContent.trim())info.append(el('p',{},t('Seleccione um ponto para consultar os acontecimentos associados.','Select a point to see related events.')));
      precision.textContent=t('Base contemporânea de costas e terras. As linhas de rota ligam pontos de passagem e são esquemáticas.','Contemporary land and coast basemap. Route lines connect waypoints schematically.');
    }
    const zoom=factor=>{viewScale=Math.max(1,Math.min(8,viewScale*factor));if(viewScale===1)mapShift=[0,0];transform();};
    function pan(dx,dy) {
      const limitX=(width-width/viewScale)/2;
      const limitY=(height-height/viewScale)/2;
      mapShift=[Math.min(limitX,Math.max(-limitX,mapShift[0]+dx)),Math.min(limitY,Math.max(-limitY,mapShift[1]+dy))];
      transform();
    }
    const tools=el('div',{class:'row'},placeOptions,routeOptions,
      el('button',{type:'button','aria-label':t('Aproximar mapa','Zoom in on map'),onclick:()=>zoom(2)},'+'),
      el('button',{type:'button','aria-label':t('Afastar mapa','Zoom out on map'),onclick:()=>zoom(.5)},'−'),
      [['←',-50,0,t('Oeste','West')],['→',50,0,t('Este','East')],['↑',0,-50,t('Norte','North')],['↓',0,50,t('Sul','South')]].map(([label,x,y,name])=>
        el('button',{type:'button','aria-label':name,onclick:()=>pan(x/viewScale,y/viewScale)},label)));
    if(territories.length) {
      const years=[...new Set(territories.flatMap(item=>[item.start,item.end]))].sort((a,b)=>a-b);
      if (!years.includes(territoryYear))territoryYear=years.at(-1);
      tools.append(el('label',{class:'field'},t('Fronteiras por ano','Boundaries by year'),el('select',{onchange:e=>{territoryYear=Number(e.target.value);paint();}},
        years.map(year=>el('option',{value:year,selected:year===territoryYear},yearText(year,lang))))));
    }
    plot.append(coast,layer);
    transform();paint();
    mapData??=json(new URL('./art/land.json',import.meta.url)).catch(()=>null);
    mapData.then(data=>{
      if(!data){precision.textContent+=' '+t('Base cartográfica indisponível.','Basemap unavailable.');return;}
      for(const ring of data)coast.append(svg('path',{d:shape(ring,true),class:'map-land'}));
    });
    return el('div',{class:'stack'},tools,plot,precision,el('small',{},'Natural Earth · '+t('domínio público','public domain')),info);
  }
  function entitySection() {
    return el('div',{class:'cards'},[...entities.values()].map(item=>{
      const related=chronology.filter(event=>event.entities?.includes(item.id));
      const links=(n.entityLinks??[]).filter(link=>link.from===item.id||link.to===item.id);
      return el('article',{class:'block stack'},chip(lbl(item.kind)),el('h3',{},loc(item.title)),...para(item.body,lang),
        related.length?el('div',{class:'row'},related.map(event=>eventButton(event))):null,
        links.map(link=>el('div',{},el('strong',{},loc(entities.get(link.from===item.id?link.to:link.from).title)),signal(link),...para(link.body,lang),refs(link.sources))),
        refs(item.sources));
    }));
  }
  function context() {
    return el('div',{class:'cards'},
      (n.context??[]).map(item=>el('article',{class:'block stack'},el('h3',{},loc(item.title)),signal(item),...para(item.body,lang),refs(item.sources))),
      (n.eventLinks??[]).map(item=>el('article',{class:'block stack'},chip(lbl(item.kind)),signal(item),...para(item.body,lang),
        el('div',{class:'row'},eventButton(events.get(item.from)),eventButton(events.get(item.to))),refs(item.sources))));
  }
  function resourceSection() {
    return el('div',{class:'cards'},[...resources.values()].map(item=>el('figure',{class:'block resource stack'},
      asset(item),el('figcaption',{class:'stack'},chip(lbl(item.kind)),el('h3',{},loc(item.title)),...para(item.description,lang),
        el('p',{},item.creator+' · '+item.credit+' · ',item.rights?el('a',{href:safeURL(item.rights)},item.license):item.license),
        item.file?.endsWith('.pdf')?el('a',{href:assetURL(item.file),download:item.file},t('Descarregar PDF','Download PDF')):null,
        refs(item.sources,false)))));
  }
  function indicatorSection() {
    const formatted=new Intl.NumberFormat(lang==='pt'?'pt-PT':'en');
    return el('div',{class:'stack'},n.indicators.map(item=>{
      const peak=item.chartColumn?Math.max(1,...item.rows.map(row=>row.cells[item.chartColumn-1])):1;
      return el('article',{class:'block stack'},el('h3',{},loc(item.title)),signal(item),...para(item.body,lang),
        el('div',{class:'table-wrap'},el('table',{},el('thead',{},el('tr',{},item.columns.map(col=>el('th',{scope:'col'},loc(col))),
          el('th',{scope:'col'},t('Fontes','Sources')))),el('tbody',{},item.rows.map(row=>el('tr',{},
            el('th',{scope:'row'},loc(row.label)),row.cells.map((cell,i)=>el('td',{},typeof cell==='number'?formatted.format(cell):loc(cell),
              typeof cell==='number'&&item.unit?' '+loc(item.unit):null,
              item.chartColumn===i+1?el('span',{class:'bar',style:'width:'+Math.max(0,cell/peak*100)+'%','aria-hidden':'true'}):null)),
            el('td',{},refs(row.sources))))))),refs(item.sources));
    }));
  }
  function tour() {
    const item=n.tour[step];
    const move=delta=>{step+=delta;show('tour');content.querySelector('h3')?.focus();};
    return el('article',{class:'block stack'},
      el('p',{class:'eyebrow'},t('Etapa','Step')+' '+(step+1)+' / '+n.tour.length),el('h3',{tabindex:-1},loc(item.title)),...para(item.body,lang),
      item.event?eventButton(events.get(item.event)):null,refs(item.sources),
      el('div',{class:'row'},el('button',{type:'button',disabled:step===0,onclick:()=>move(-1)},t('← Anterior','← Previous')),
        el('button',{type:'button',class:'primary',disabled:step===n.tour.length-1,onclick:()=>move(1)},t('Seguinte →','Next →'))));
  }
}
