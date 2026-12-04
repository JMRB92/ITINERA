import {renderModuleText} from './module-content.js';
import {programPdf,familyPdf} from './pdf-export.js';
import {currentActivity} from './travel-tools.js';
import {checkedPublicData} from './compact.js';
// Only text nodes are created for excursion content. Never render remote HTML.
export function renderVisitor(container,data,audience,now=Date.now()){
 const value=checkedPublicData(data,audience);container.replaceChildren();if(!value){container.hidden=true;return false;}
 const doc=container.ownerDocument;
 const add=(parent,tag,text)=>{const el=doc.createElement(tag);el.textContent=text;parent.append(el);return el;};
 add(container,'h2',value.title);add(container,'p',`${value.start} — ${value.end}`);
 add(container,'p',value.destinations.map(d=>`${d.city} (${d.country})`).join(' · '));
 const sections=add(container,'h3','Apartados de la excursión');const list=doc.createElement('ul');for(const m of value.modules)add(list,'li',m);container.append(list);for(const m of value.modules){if(value.content?.[m]){add(container,'h3',m);renderModuleText(doc,container,value.content[m]);}}
 if(value.itinerary){const timeline=currentActivity(value.itinerary,now);add(container,'h3','Actividad actual y siguiente');add(container,'p',timeline.current.length?'En curso: '+timeline.current.map(a=>a.title).join(' · '):'No hay actividades en curso.');add(container,'p',timeline.next?'Siguiente: '+timeline.next.date+' · '+timeline.next.time+' · '+timeline.next.title:'No hay próximas actividades.');add(container,'h3','Itinerario');for(const day of value.itinerary){add(container,'h4',day.date);for(const a of day.activities)add(container,'p',`${a.time} · ${a.title} (${a.duration} min; ${a.zone})`);}}
 if(value.modules.includes('mapa')){add(container,'h3','Mapa de destinos');for(const d of value.destinations){const a=add(container,'a','Ver '+d.city+' en el mapa');a.href='https://www.openstreetmap.org/search?query='+encodeURIComponent(d.city+', '+d.country);a.target='_blank';a.rel='noopener noreferrer';container.append(doc.createElement('p'));}}
 if(value.modules.includes('descargas')||value.modules.includes('itinerario')){const b=add(container,'button','Descargar programa PDF');b.type='button';b.onclick=()=>{try{const bytes=(audience==='family'?familyPdf:programPdf)(value);const url=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}));const a=doc.createElement('a');a.href=url;a.download='programa-itinera.pdf';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}catch{add(container,'p','No se pudo generar el programa.');}};}
 container.hidden=false;return true;
}
// Injection point for a future verified read-only backend. No backend is enabled in Alfa 10.
export function mountVisitor({code,button,status,out,audience,lookup,hash=''}){
 if(typeof lookup!=='function')return;
 let generation=0;code.disabled=false;button.disabled=false;
 async function open(){const g=++generation;out.hidden=true;out.replaceChildren();const token=code.value.trim().toLowerCase();if(!/^[a-f0-9]{32}$/.test(token)){status.textContent='Código no válido.';return;}
 status.textContent='Consultando…';try{const data=await lookup(token,audience);if(g!==generation)return;if(!renderVisitor(out,data,audience)){status.textContent='Acceso no disponible, revocado o caducado.';return;}status.textContent='Excursión disponible.';}catch{if(g===generation)status.textContent='No se ha podido consultar la excursión.';}}
 code.addEventListener('input',()=>{generation++;out.replaceChildren();out.hidden=true;status.textContent='Introduce el código de acceso.';});button.addEventListener('click',open);
 code.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();open();}});
 if(/^#[a-f0-9]{32}$/.test(hash)){code.value=hash.slice(1);open();}
 return {open,clear(){generation++;code.value='';out.replaceChildren();out.hidden=true;}};
}
