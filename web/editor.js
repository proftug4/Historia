import {el} from './dom.js';
import {mountStory} from './engine.js';
import {decodeFile,encodeFile,fileMatches,kinds,MAX_FILE,narrativeSchema,readPackage,validatePackage} from './model.js';

const initial=()=>({narrative:{version:1,id:'',title:{pt:'',en:''},summary:{pt:'',en:''},scope:{pt:'',en:''},cover:'',
  regions:[],themes:[],periods:[],categories:[],sources:[],resources:[],events:[]},files:[]});
const names={
 id:['Identificador estável','Stable identifier'],title:['Título','Title'],summary:['Descrição','Summary'],scope:['Âmbito e limites temporais','Scope and time limits'],
 cover:['Recurso de capa','Cover resource'],regions:['Regiões','Regions'],themes:['Temas','Themes'],periods:['Períodos','Periods'],categories:['Categorias','Categories'],
 sources:['Fontes','Sources'],resources:['Recursos','Resources'],places:['Localizações','Places'],routes:['Rotas','Routes'],territories:['Territórios','Territories'],
 entities:['Personagens e entidades','People and entities'],entityLinks:['Relações entre entidades','Entity relationships'],events:['Acontecimentos','Events'],
 context:['Contexto','Context'],eventLinks:['Relações entre acontecimentos','Event relationships'],indicators:['Indicadores e comparações','Indicators and comparisons'],
 tour:['Visita guiada','Guided tour'],start:['Início','Start'],end:['Fim','End'],year:['Ano','Year'],month:['Mês','Month'],day:['Dia','Day'],
 publisher:['Instituição ou editor','Institution or publisher'],url:['Endereço HTTPS','HTTPS address'],note:['Nota','Note'],description:['Descrição','Description'],
 kind:['Tipo','Type'],file:['Ficheiro local','Local file'],creator:['Autor','Creator'],credit:['Crédito e proveniência','Credit and provenance'],
 license:['Licença','Licence'],rights:['Endereço dos direitos','Rights URL'],body:['Texto','Text'],coordinate:['Longitude, latitude','Longitude, latitude'],
 points:['Pontos na ordem da rota','Ordered waypoints'],event:['Acontecimento','Event'],geometry:['Contornos','Outlines'],boundary:['Tipo de fronteira','Boundary type'],
 from:['Origem','From'],to:['Destino','To'],approximate:['Aproximada','Approximate'],category:['Categoria','Category'],certainty:['Grau de certeza','Certainty'],
 columns:['Colunas','Columns'],rows:['Linhas','Rows'],label:['Rótulo','Label'],cells:['Células','Cells'],chartColumn:['Coluna numérica do gráfico','Numeric chart column'],
 unit:['Unidade','Unit'],pt:['Português','Portuguese'],en:['Inglês','English'],documented:['Documentado','Documented'],estimate:['Estimativa','Estimate'],
 interpretation:['Interpretação','Interpretation'],hypothesis:['Hipótese','Hypothesis'],disputed:['Incerto ou controverso','Uncertain or disputed'],
 contemporary:['Contemporânea','Contemporary'],photograph:['Fotografia','Photograph'],document:['Documento','Document'],map:['Mapa','Map'],
 artwork:['Obra artística','Artwork'],diagram:['Diagrama','Diagram'],reconstruction:['Reconstrução','Reconstruction'],person:['Pessoa','Person'],
 institution:['Instituição','Institution'],people:['Povo','People'],organisation:['Organização','Organisation'],programme:['Programa','Programme'],
 cause:['Causa','Cause'],consequence:['Consequência','Consequence'],association:['Associação','Association'],comparison:['Comparação','Comparison']
};
function openDB() {
  return new Promise((resolve,reject)=>{
    const request=indexedDB.open('historia-drafts-v1',1);
    request.onupgradeneeded=()=>request.result.createObjectStore('draft');
    request.onerror=()=>reject(request.error);
    request.onsuccess=()=>resolve(request.result);
  });
}
async function draft(mode,data) {
  const db=await openDB();
  try {
    return await new Promise((resolve,reject)=>{
      const tx=db.transaction('draft',mode);
      const store=tx.objectStore('draft');
      const req=mode==='readwrite'?store.put(data,'current'):store.get('current');
      tx.oncomplete=()=>resolve(req.result);
      tx.onabort=()=>reject(tx.error);
      tx.onerror=()=>reject(tx.error);
    });
  } finally {db.close();}
}
function blank(schema) {
  if(schema.anyOf)return blank(schema.anyOf[0]);
  if(schema.enum)return schema.enum[0];
  if(schema.type==='object')return Object.fromEntries(schema.required.map(key=>[key,blank(schema.properties[key])]));
  if(schema.type==='array')return schema.prefixItems?schema.prefixItems.map(blank):[];
  if(schema.type==='number'||schema.type==='integer')return schema.not?.const===0?2000:schema.minimum??0;
  return schema.type==='boolean'?false:'';
}
function download(name,value) {
  const url=URL.createObjectURL(new Blob([value],{type:'application/json'}));
  const anchor=el('a',{href:url,download:name});
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
export function mountEditor(root,{lang,session}={}) {
  const t=(pt,en)=>lang==='pt'?pt:en;
  const name=key=>names[key]?.[lang==='pt'?0:1]??key;
  const state=session??{data:null};
  let data=state.data??initial();
  const opened=state.opened??new Set(['metadata','events']);
  state.opened=opened;
  const status=el('div',{class:'notice',role:'status','aria-live':'polite'});
  const form=el('div',{class:'editor stack'});
  const preview=el('section',{'aria-label':t('Pré-visualização','Preview'),class:'stack'});
  const files=el('section',{class:'block stack'});
  let previewURLs=[];
  const clearPreview=()=>{
    previewURLs.forEach(URL.revokeObjectURL);
    previewURLs=[];
    preview.replaceChildren();
  };
  state.dispose?.();
  state.dispose=clearPreview;
  const message=value=>{status.textContent=value;};
  const touch=()=>{state.data=data;};
  const reset=value=>{data=value;touch();clearPreview();draw();};
  const act=(pt,en,callback,attrs={})=>el('button',{type:'button',onclick:callback,...attrs},t(pt,en));
  function validate() {
    const issues=validatePackage(data);
    status.replaceChildren(el('p',{},issues.length?t('Corrija os campos indicados.','Fix the fields below.'):t('Pacote válido.','Valid package.')),
      ...(issues.length?[el('ul',{},issues.slice(0,24).map(error=>el('li',{},error)))]:[]));
    return !issues.length;
  }
  const loadFile=el('input',{type:'file',accept:'.json,application/json',hidden:true,'aria-label':t('Pacote a importar','Package to import'),onchange:async event=>{
    const file=event.target.files[0];
    if(!file)return;
    try {
      const next=await readPackage(file);
      if(!state.data||confirm(t('Substituir o conteúdo aberto pelo pacote importado?','Replace the open content with the imported package?'))) {
        reset(next);message(t('Pacote importado. Guarde o rascunho neste navegador.','Package imported. Save the draft in this browser.'));
      }
    } catch(error){message(t('Importação rejeitada. ','Import rejected. ')+error.message);}
    finally{event.target.value='';}
  }});
  const toolbar=el('div',{class:'edit-toolbar row'},
    act('Novo','New',()=>{if(!state.data||confirm(t('Começar um novo rascunho?','Start a new draft?'))){reset(initial());message('');}}),
    act('Guardar rascunho','Save draft',async()=>{
      try{await draft('readwrite',data);touch();message(t('Rascunho guardado neste navegador.','Draft saved in this browser.'));}
      catch{message(t('Falhou a gravação local.','Could not save locally.'));}
    }),
    act('Importar pacote','Import package',()=>loadFile.click()),loadFile,act('Validar','Validate',validate),
    act('Pré-visualizar','Preview',()=>{
      if(!validate())return;
      clearPreview();
      const urls=new Map(data.files.map(file=>{
        const url=URL.createObjectURL(new Blob([decodeFile(file.base64)],{type:kinds[file.name.split('.').at(-1)]}));
        previewURLs.push(url);return [file.name,url];
      }));
      mountStory(preview,structuredClone(data.narrative),{lang,assetURL:file=>urls.get(file),preview:true});
      preview.scrollIntoView();
    }),
    act('Exportar pacote','Export package',()=>{if(validate())download(data.narrative.id+'.historia.json',JSON.stringify(data,null,2));},{class:'primary'}));
  root.replaceChildren(el('section',{class:'wrap pad stack'},
    el('a',{href:'./'},t('← Catálogo','← Catalogue')),el('h1',{},t('Editor de narrativas','Story editor')),
    el('p',{},t('Guarde o rascunho neste navegador. Exporte para partilhar ou entregar a quem publica o atlas.',
      'Save the draft in this browser. Export to share or submit to the atlas publisher.')),toolbar,status,files,form),preview);
  draw();
  if(!session?.data)draft('readonly').then(saved=>{if(saved&&!state.data&&root.contains(form))reset(saved);}).catch(()=>{});
  return state;

  function references(key,group,schema) {
    if(key==='cover')return 'resources';
    if(key==='category')return 'categories';
    if(key==='event')return 'events';
    if(key==='points')return 'places';
    if(['from','to'].includes(key))return group==='entityLinks'?'entities':'events';
    if(['sources','places','entities','resources'].includes(key)&&schema.pattern?.endsWith('*$'))return key;
    return null;
  }
  function field(schema,value,write,key,path,group) {
    const title=key==='approximate'&&schema.type==='boolean'?t('Data aproximada','Approximate date'):name(key);
    if(schema.anyOf) {
      let selected=typeof value==='number'?1:0;
      const control=el('div');
      const render=()=>control.replaceChildren(field(schema.anyOf[selected],value,write,key,path,group));
      const select=el('select',{onchange:e=>{selected=Number(e.target.value);value=blank(schema.anyOf[selected]);write(value);render();}},
        el('option',{value:0,selected:selected===0},t('Texto bilingue','Bilingual text')),el('option',{value:1,selected:selected===1},t('Número','Number')));
      render();
      return el('div',{class:'stack'},el('label',{class:'field'},title,select),control);
    }
    if(schema.type==='object')return el('fieldset',{},el('legend',{},title),el('div',{class:'form-grid'},
      Object.entries(schema.properties).map(([child,def])=>optional(def,value,child,schema.required.includes(child),path+'.'+child,group))));
    if(schema.type==='array') {
      const list=el('div',{class:'stack'});
      const move=(i,j)=>{[value[i],value[j]]=[value[j],value[i]];touch();render();};
      function render() {
        list.replaceChildren(...value.map((item,i)=>el('fieldset',{},el('legend',{},title+' '+(i+1)),
          field(schema.items??schema.prefixItems[i],item,next=>{value[i]=next;touch();},
            schema.prefixItems?(i===0?'Longitude':t('Latitude','Latitude')):key,path+'['+i+']',group),
          schema.items?el('div',{class:'row'},
            act('↑ Subir','↑ Move up',()=>move(i,i-1),{disabled:i===0}),
            act('↓ Descer','↓ Move down',()=>move(i,i+1),{disabled:i===value.length-1}),
            act('Remover','Remove',()=>{value.splice(i,1);touch();render();})):null)));
      }
      render();
      return el('div',{class:'stack'},list,schema.items?act('Acrescentar','Add',()=>{
        if(value.length<schema.maxItems){value.push(blank(schema.items));touch();render();list.lastElementChild?.querySelector('input,select,textarea')?.focus();}
      },{'aria-label':t('Acrescentar ','Add ')+title}):null);
    }
    let control;
    const relation=references(key,group,schema);
    if(schema.enum)control=el('select',{onchange:e=>write(e.target.value)},
      schema.enum.map(option=>el('option',{value:option,selected:value===option},name(option))));
    else if(key==='file'||relation) {
      const options=current=>{
        const entries=key==='file'?data.files.map(file=>[file.name,file.name]):(data.narrative[relation]??[]).filter(item=>item.id).map(item=>[
          item.id,(typeof item.title==='string'?item.title:item.title?.[lang])||item.id]);
        if(current&&!entries.some(([id])=>id===current))entries.push([current,current]);
        return [el('option',{value:''},'—'),...entries.map(([id,label])=>el('option',{value:id,selected:id===current},label))];
      };
      control=el('select',{onfocus:e=>e.target.replaceChildren(...options(e.target.value)),onchange:e=>write(e.target.value)},options(value));
    } else if(schema.type==='boolean')control=el('input',{type:'checkbox',checked:value,onchange:e=>write(e.target.checked)});
    else if(schema.type==='integer'||schema.type==='number')control=el('input',{type:'number',step:schema.type==='integer'?'1':'any',
      min:schema.minimum,max:schema.maximum,value,oninput:e=>write(e.target.value===''?null:e.target.valueAsNumber)});
    else {
      const attrs={maxlength:schema.maxLength,oninput:e=>write(e.target.value)};
      control=schema.maxLength>2000?el('textarea',attrs,value):el('input',{...attrs,type:schema.format?'url':'text',value,placeholder:key==='id'?'exemplo-1':null});
    }
    return el('label',{class:'field',title:path},title,control);
  }
  function optional(schema,object,key,required,path,group) {
    const wrapper=el('div');
    function render() {
      const exists=Object.hasOwn(object,key);
      wrapper.replaceChildren(...(exists?[field(schema,object[key],next=>{object[key]=next;touch();},key,path,group)]:
        [act('Definir','Set',()=>{object[key]=blank(schema);touch();render();},{'aria-label':t('Definir ','Set ')+name(key)}),el('small',{},' '+name(key))]),
        ...(!required&&exists?[act('Limpar','Clear',()=>{delete object[key];touch();render();},{'aria-label':t('Limpar ','Clear ')+name(key)})]:[]));
    }
    render();
    return wrapper;
  }
  function drawFiles() {
    const upload=el('input',{type:'file',accept:'.jpg,.jpeg,.png,.webp,.pdf',onchange:async event=>{
      const file=event.target.files[0];
      if(!file)return;
      const filename=file.name.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu,'').replace(/[^a-z0-9.-]+/g,'-');
      try {
        if(file.size>MAX_FILE||!/^[a-z0-9][a-z0-9-]{0,100}\.(?:jpe?g|png|webp|pdf)$/.test(filename))throw new Error();
        const bytes=new Uint8Array(await file.arrayBuffer());
        if(!fileMatches(filename,bytes))throw new Error();
        if(data.files.some(item=>item.name===filename)){message(t('Já existe um ficheiro com este nome.','A file with this name already exists.'));return;}
        data.files.push({name:filename,base64:encodeFile(bytes)});touch();drawFiles();
        message(t('Ficheiro acrescentado. Associe-o a um recurso.','File added. Associate it with a resource.'));
      } catch{message(t('Ficheiro inválido ou demasiado grande.','Invalid or oversized file.'));}
    }});
    files.replaceChildren(el('h2',{},t('Ficheiros do pacote','Package files')),
      el('label',{class:'field'},t('Acrescentar imagem ou PDF (até 8 MiB)','Add image or PDF (up to 8 MiB)'),upload),
      ...(data.files.length?[el('ul',{},data.files.map(file=>el('li',{class:'row','data-file':file.name},el('span',{},file.name),
        act('Remover ficheiro','Remove file',()=>{data.files=data.files.filter(item=>item!==file);touch();drawFiles();}))))]:[]));
  }
  function draw() {
    drawFiles();
    const schema=narrativeSchema;
    const meta=['id','title','summary','scope','cover','regions','themes'];
    const detail=(key,title,node)=>el('details',{open:opened.has(key),ontoggle:e=>{
      if(e.target.open)opened.add(key);else opened.delete(key);
    }},el('summary',{},title),node);
    form.replaceChildren(detail('metadata',t('Metadados','Metadata'),el('div',{class:'form-grid'},
      meta.map(key=>optional(schema.properties[key],data.narrative,key,true,'narrative.'+key,key)))),
      ...Object.keys(schema.properties).filter(key=>!meta.includes(key)&&key!=='version').map(key=>
        detail(key,name(key),optional(schema.properties[key],data.narrative,key,schema.required.includes(key),'narrative.'+key,key))));
  }
}
