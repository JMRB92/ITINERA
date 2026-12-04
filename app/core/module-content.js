import {MODULES} from './model.js';
export function moduleContent(input,modules=MODULES){
 if(input===undefined)return {};
 if(!input||typeof input!=='object'||Array.isArray(input))throw Error('Contenido inválido');
 const out={};
 for(const [key,value] of Object.entries(input)){
  if(!MODULES.includes(key)||typeof value!=='string'||value.length>4000)throw Error('Contenido de módulo inválido');
  if(modules.includes(key)&&value.trim())out[key]=value.trim();
 }
 return out;
}
export function renderModuleText(doc,parent,value){
 const p=doc.createElement('p');p.style.whiteSpace='pre-wrap';p.textContent=value;parent.append(p);
}
