export function el(tag,attrs={},...children) {
  const node=document.createElement(tag);
  for(const [key,value] of Object.entries(attrs)) {
    if (value===undefined || value===null || value===false) continue;
    if (key.startsWith('on')) node.addEventListener(key.slice(2),value);
    else if (key==='class') node.className=value;
    else node.setAttribute(key,value===true?'':value);
  }
  append(node,children);
  return node;
}
export function append(node,children) {
  for(const child of children.flat(Infinity)) if(child!==null&&child!==undefined&&child!==false) {
    node.append(child instanceof Node?child:document.createTextNode(String(child)));
  }
}
export function svg(tag,attrs={}) {
  const node=document.createElementNS('http://www.w3.org/2000/svg',tag);
  for(const [key,value] of Object.entries(attrs)) node.setAttribute(key,value);
  return node;
}
export const textFor=(value,lang)=>value?.[lang]??value?.pt??'';
export const para=(value,lang)=>textFor(value,lang).split(/\n\s*\n/).filter(Boolean).map(line=>el('p',{},line));
export const normal=value=>value.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu,'');
export const storyURL=(id,event)=>'./?n='+encodeURIComponent(id)+(event?'&e='+encodeURIComponent(event):'');
export function yearText(year,lang) {return year<0?Math.abs(year)+(lang==='pt'?' a.E.C.':' BCE'):String(year);}
export function dateText(date,lang) {
  if(!date.month)return yearText(date.year,lang);
  const months=lang==='pt'?['Jan.','Fev.','Mar.','Abr.','Mai.','Jun.','Jul.','Ago.','Set.','Out.','Nov.','Dez.']:['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  return [date.day,months[date.month-1],yearText(date.year,lang)].filter(Boolean).join(' ');
}
export function eventDate(event,lang) {
  return (event.approximate?(lang==='pt'?'c. ':'c. '):'')+dateText(event.start,lang)+(event.end?' – '+dateText(event.end,lang):'');
}
export async function json(url) {
  const result=await fetch(url);
  if(!result.ok) throw new Error(String(result.status)+' '+url);
  return result.json();
}
