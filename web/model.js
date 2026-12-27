export const MAX_FILE = 8 * 1024 * 1024;
export const MAX_PACKAGE = 24 * 1024 * 1024;
export const kinds = {
  jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', pdf: 'application/pdf'
};

const str = (maxLength = 250) => ({type:'string', minLength:1, maxLength});
const id = {...str(80), pattern:'^[a-z0-9]+(?:-[a-z0-9]+)*$'};
const url = {...str(1800), format:'https-url'};
const file = {...str(150), pattern:'^[a-z0-9][a-z0-9-]{0,100}\\.(?:jpe?g|png|webp|pdf)$'};
const obj = (properties, required = Object.keys(properties)) => ({
  type:'object', additionalProperties:false, properties, required
});
const int = (minimum, maximum) => ({type:'integer', minimum, maximum});
const num = (minimum, maximum) => ({type:'number', minimum, maximum});
const arr = (items, minItems = 0, maxItems = 200) => ({type:'array', items, minItems, maxItems});
const en = (...values) => ({type:'string', enum:values});
const label = obj({pt:str(), en:str()});
const prose = obj({pt:str(12000), en:str(12000)});
const ids = arr(id);
const citations = arr(id, 1);
const certainty = en('documented','estimate','interpretation','hypothesis','disputed');
const year = {type:'integer',minimum:-100000,maximum:100000,not:{const:0}};
const date = obj({year,month:int(1,12),day:int(1,31)},['year']);
const coordinate = {type:'array',prefixItems:[num(-180,180),num(-90,90)],minItems:2,maxItems:2};
const period = obj({id,title:label,start:year,end:year});
const evidence = {certainty,sources:citations};
const entries = {
  periods:arr(period,1),
  categories:arr(obj({id,title:label}),1),
  sources:arr(obj({id,title:str(500),publisher:str(250),url,note:prose},['id','title','publisher','url']),1),
  resources:arr(obj({
    id,title:label,description:prose,kind:en('photograph','document','map','artwork','diagram','reconstruction'),
    file,creator:str(250),credit:str(500),license:str(250),rights:url,sources:citations
  },['id','title','description','kind','creator','credit','license','sources']),1,80),
  places:arr(obj({id,title:label,body:prose,coordinate,sources:citations},['id','title','coordinate','sources'])),
  routes:arr(obj({id,title:label,body:prose,points:arr(id,2),event:id,sources:citations},['id','title','points','sources'])),
  territories:arr(obj({id,title:label,body:prose,boundary:en('documented','approximate','contemporary'),
    start:year,end:year,geometry:arr(arr(coordinate,3,2000),1,30),sources:citations},['id','title','boundary','start','end','geometry','sources'])),
  entities:arr(obj({id,title:label,kind:en('person','institution','people','organisation','programme'),body:prose,sources:citations})),
  entityLinks:arr(obj({id,from:id,to:id,body:prose,...evidence})),
  events:arr(obj({
    id,title:label,body:prose,start:date,end:date,approximate:{type:'boolean'},category:id,...evidence,
    places:ids,entities:ids,resources:ids
  },['id','title','body','start','category','certainty','sources']),1),
  context:arr(obj({id,title:label,body:prose,...evidence})),
  eventLinks:arr(obj({id,from:id,to:id,kind:en('cause','consequence','association','comparison'),body:prose,...evidence})),
  indicators:arr(obj({
    id,title:label,body:prose,columns:arr(label,2,8),rows:arr(obj({
      label,cells:arr({anyOf:[label,{type:'number'}]},1,7),sources:citations
    }),1,100),chartColumn:int(1,7),unit:label,...evidence
  },['id','title','body','columns','rows','certainty','sources'])),
  tour:arr(obj({id,title:label,body:prose,event:id,sources:citations},['id','title','body','sources']))
};
export const narrativeSchema = obj({
  version:{const:1},id,title:label,summary:prose,scope:prose,cover:id,
  regions:arr(label,1,12),themes:arr(label,1,12),...entries
},['version','id','title','summary','scope','cover','regions','themes','periods','categories','sources','resources','events']);
export const packageSchema = {$schema:'https://json-schema.org/draft/2020-12/schema',
  $id:'https://proftug4.github.io/Historia/schema/package-v1.json',
  ...obj({narrative:narrativeSchema,files:arr(obj({name:file,base64:{...str(Math.ceil(MAX_FILE / 3) * 4),pattern:'^[A-Za-z0-9+/]+={0,2}$'}}),0,80)})
};

function shape(value,schema,path,errors) {
  const fail = text => errors.push(path + ' · ' + text);
  if (schema.anyOf) {
    if (!schema.anyOf.some(option => {const issues=[];shape(value,option,path,issues);return !issues.length;})) fail('anyOf');
    return;
  }
  if ('const' in schema && value !== schema.const) fail('const: ' + schema.const);
  if (schema.not && value === schema.not.const) fail('not: ' + value);
  if (schema.enum && !schema.enum.includes(value)) fail(schema.enum.join(' / '));
  switch (schema.type) {
    case 'object':
      if (!value || typeof value !== 'object' || Array.isArray(value)) {fail('object');return;}
      for (const field of schema.required) if (!Object.hasOwn(value,field)) fail('required: ' + field);
      for (const field of Object.keys(value)) {
        if (!Object.hasOwn(schema.properties,field)) fail('unknown: ' + field);
        else shape(value[field],schema.properties[field],path+'.'+field,errors);
      }
      break;
    case 'array':
      if (!Array.isArray(value) || value.length < schema.minItems || value.length > schema.maxItems) {fail('array: '+schema.minItems+'–'+schema.maxItems);return;}
      value.forEach((item,i)=>shape(item,schema.items ?? schema.prefixItems[i],path+'['+i+']',errors));
      break;
    case 'string':
      if (typeof value !== 'string') {fail('string');return;}
      if (value.length < (schema.minLength ?? 0) || value.length > (schema.maxLength ?? Infinity) || !value.trim()) fail('length');
      if (schema.pattern && value.length <= schema.maxLength && !new RegExp(schema.pattern).test(value)) fail('pattern');
      if (schema.format === 'https-url' && !safeURL(value)) fail('HTTPS URL');
      break;
    case 'boolean':
      if (typeof value !== 'boolean') fail('boolean');
      break;
    case 'integer':
    case 'number':
      if (!Number.isFinite(value) || (schema.type === 'integer' && !Number.isInteger(value)) || value < schema.minimum || value > schema.maximum) fail(schema.type);
  }
}
export function safeURL(text) {
  try {
    const url = new URL(text);
    return /^https:\/\//i.test(text) && url.protocol === 'https:' && !url.username && !url.password ? url.href : null;
  } catch {return null;}
}
export function absoluteYear(year) {return year < 0 ? year + 1 : year;}
export function dateNumber(date, end = false) {
  return absoluteYear(date.year) + ((date.month ?? (end ? 12 : 1))-1)/12 + ((date.day ?? (end ? 31 : 1))-1)/372;
}
function validDate(date) {
  if (!date.day) return true;
  if (!date.month) return false;
  const y = absoluteYear(date.year);
  const leap = y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0);
  return date.day <= [31,leap?29:28,31,30,31,30,31,31,30,31,30,31][date.month-1];
}
export function validateNarrative(narrative) {
  const errors=[];
  shape(narrative,narrativeSchema,'narrative',errors);
  if (errors.length) return errors;
  const groups = new Map(Object.keys(entries).map(key => [key,new Set()]));
  for (const [key,set] of groups) for (const item of narrative[key] ?? []) {
    if (set.has(item.id)) errors.push(key+'.'+item.id+' · duplicate');
    set.add(item.id);
  }
  const check = (group,ids,path) => {
    for (const ref of ids ?? []) if (!groups.get(group).has(ref)) errors.push(path+' → '+group+'/'+ref);
  };
  const cover = narrative.resources.find(r=>r.id===narrative.cover);
  if (!cover?.file || cover.file.endsWith('.pdf')) errors.push('cover · local image required');
  for (const [key] of groups) for (const item of narrative[key] ?? []) {
    const path=key+'.'+item.id;
    check('sources',item.sources,path);
    if (key==='resources' && !item.file && !item.sources.length) errors.push(path+' · document source required');
    if (['periods','territories'].includes(key) && item.start>item.end) errors.push(path+' · reversed years');
    if (key==='events') {
      if (!validDate(item.start) || (item.end && (!validDate(item.end) || dateNumber(item.end,true)<dateNumber(item.start)))) errors.push(path+' · invalid date or range');
      check('categories',[item.category],path);
      for (const group of ['places','entities','resources']) check(group,item[group],path);
    }
    if (key==='routes') check('places',item.points,path);
    if (['routes','tour'].includes(key) && item.event) check('events',[item.event],path);
    if (['eventLinks','entityLinks'].includes(key)) {
      check(key==='eventLinks'?'events':'entities',[item.from,item.to],path);
      if (item.from===item.to) errors.push(path+' · self reference');
    }
    if (key==='indicators') {
      for (const row of item.rows) {
        check('sources',row.sources,path);
        if (row.cells.length+1!==item.columns.length) errors.push(path+' · inconsistent columns');
        if (item.chartColumn && (typeof row.cells[item.chartColumn-1]!=='number' || row.cells[item.chartColumn-1]<0)) errors.push(path+' · chart requires nonnegative numeric column');
      }
    }
  }
  const first=Math.min(...narrative.periods.map(p=>p.start));
  const last=Math.max(...narrative.periods.map(p=>p.end));
  for (const event of narrative.events) if (event.start.year<first || (event.end??event.start).year>last) errors.push('events.'+event.id+' · outside narrative scope');
  return errors;
}
export function decodeFile(base64) {return Uint8Array.from(atob(base64),character=>character.charCodeAt(0));}
export function encodeFile(bytes) {
  let binary='';
  for (let i=0;i<bytes.length;i+=16384) binary+=String.fromCharCode(...bytes.subarray(i,i+16384));
  return btoa(binary);
}
export function fileMatches(name,bytes) {
  const prefix = (sequence,offset=0)=>sequence.every((b,i)=>bytes[offset+i]===b);
  const ascii = (text,offset)=>prefix(Array.from(text,c=>c.charCodeAt(0)),offset);
  switch (name.split('.').at(-1)) {
    case 'jpg':case 'jpeg':return prefix([255,216,255]);
    case 'png':return prefix([137,80,78,71,13,10,26,10]);
    case 'webp':return ascii('RIFF',0)&&ascii('WEBP',8);
    case 'pdf':return ascii('%PDF-',0);
    default:return false;
  }
}
export function validatePackage(pack) {
  const errors=[];
  shape(pack,packageSchema,'package',errors);
  if (errors.length) return errors;
  errors.push(...validateNarrative(pack.narrative));
  const names=new Set();
  let size=0;
  for (const file of pack.files) {
    if (names.has(file.name)) errors.push('files.'+file.name+' · duplicate');
    names.add(file.name);
    let bytes;
    try { bytes=decodeFile(file.base64); } catch { errors.push('files.'+file.name+' · invalid base64'); continue; }
    size+=bytes.length;
    if (bytes.length>MAX_FILE || !fileMatches(file.name,bytes)) errors.push('files.'+file.name+' · invalid media');
  }
  if (size>MAX_PACKAGE) errors.push('files · total size');
  const used=new Set(pack.narrative.resources.flatMap(r=>r.file?[r.file]:[]));
  for (const name of used) if (!names.has(name)) errors.push('files.'+name+' · missing');
  for (const name of names) if (!used.has(name)) errors.push('files.'+name+' · unreferenced');
  return errors;
}
export async function readPackage(file) {
  if (file.size > Math.ceil(MAX_PACKAGE/3)*4 + 2*1024*1024) throw new Error('Package size limit');
  const data=JSON.parse(await file.text());
  const issues=validatePackage(data);
  if (issues.length) throw new Error(issues.slice(0,15).join('\n'));
  return data;
}
