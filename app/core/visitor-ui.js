import {unlockJournal} from './encrypted-journal.js';
import {renderInteractive} from './interactive-modules.js';
import {renderModuleText} from './module-content.js';
import {programPdf,familyPdf} from './pdf-export.js';
import {ESSENTIALS,convertMoney,localTime,currentActivity} from './travel-tools.js';
import {checkedPublicData} from './compact.js';
// Only text nodes are created for excursion content. Never render remote HTML.
export function renderVisitor(container,data,audience,now=Date.now()){
 const value=checkedPublicData(data,audience);container.replaceChildren();if(!value){container.hidden=true;return false;}
 const doc=container.ownerDocument;
 const add=(parent,tag,text)=>{const el=doc.createElement(tag);el.textContent=text;parent.append(el);return el;};
 add(container,'h2',value.title);add(container,'p',`${value.start} — ${value.end}`);
 add(container,'p',value.destinations.map(d=>`${d.city} (${d.country})`).join(' · '));
 const sections=add(container,'h3','Apartados de la excursión');const list=doc.createElement('ul');for(const m of value.modules)add(list,'li',m);container.append(list);for(const m of value.modules){if(value.content?.[m]){add(container,'h3',m);if(!renderInteractive(doc,container,m,value.content[m]))renderModuleText(doc,container,value.content[m]);}}
 if(value.itinerary){const timeline=currentActivity(value.itinerary,now);add(container,'h3','Actividad actual y siguiente');add(container,'p',timeline.current.length?'En curso: '+timeline.current.map(a=>a.title).join(' · '):'No hay actividades en curso.');add(container,'p',timeline.next?'Siguiente: '+timeline.next.date+' · '+timeline.next.time+' · '+timeline.next.title:'No hay próximas actividades.');add(container,'h3','Itinerario');for(const day of value.itinerary){add(container,'h4',day.date);for(const a of day.activities)add(container,'p',`${a.time} · ${a.title} (${a.duration} min; ${a.zone})`);}}
 if(value.modules.includes('mapa')){add(container,'h3','Mapa de destinos');for(const d of value.destinations){const a=add(container,'a','Ver '+d.city+' en el mapa');a.href='https://www.openstreetmap.org/search?query='+encodeURIComponent(d.city+', '+d.country);a.target='_blank';a.rel='noopener noreferrer';container.append(doc.createElement('p'));}}
 if(value.modules.includes('descargas')||value.modules.includes('itinerario')){const b=add(container,'button','Descargar programa PDF');b.type='button';b.onclick=()=>{try{const bytes=(audience==='family'?familyPdf:programPdf)(value);const url=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}));const a=doc.createElement('a');a.href=url;a.download='programa-itinera.pdf';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}catch{add(container,'p','No se pudo generar el programa.');}};}
 if(value.modules.includes('meteorología')||value.modules.includes('práctica')){add(container,'h3','Hora en destino');for(const d of value.destinations)add(container,'p',d.city+': '+localTime(d.timezone,now));}
 if(value.modules.includes('equipaje')){const section=doc.createElement('section');add(section,'h3','Lista de equipaje');for(const item of ESSENTIALS){const l=doc.createElement('label'),c=doc.createElement('input');c.type='checkbox';l.append(c,' '+item);section.append(l,doc.createElement('br'));}container.append(section);}
 if(value.modules.includes('moneda')){const section=doc.createElement('section');add(section,'h3','Conversor de moneda');const amount=doc.createElement('input'),rate=doc.createElement('input');for(const [field,label] of [[amount,'Importe'],[rate,'Cambio por unidad (manual)']]){field.type='number';field.min='0';field.step='any';const l=doc.createElement('label');l.append(label,field);section.append(l);}const result=add(section,'p','Introduce un tipo de cambio actualizado.');const btn=add(section,'button','Convertir');btn.type='button';btn.onclick=()=>{try{if(!amount.value||!rate.value)throw Error('Introduce ambos datos');result.textContent=String(convertMoney(Number(amount.value),Number(rate.value)));}catch(e){result.textContent=e.message;}};container.append(section);}
 if(audience==='student'&&value.modules.includes('cuaderno')){
 const section=doc.createElement('section');add(section,'h3','Mi cuaderno de viaje');add(section,'p','Diario cifrado en este dispositivo. No se envía al centro.');const consent=doc.createElement('input');consent.type='checkbox';const label=add(section,'label','');label.append(consent,' Uso un dispositivo personal');const pass=doc.createElement('input');pass.type='password';pass.placeholder='Contraseña de al menos 12 caracteres';pass.setAttribute('aria-label','Contraseña del cuaderno');section.append(pass);
 const status=add(section,'p','Bloqueado');const actions=doc.createElement('div');actions.hidden=true;let store=null,busy=false;
 const field=(name,type)=>{const l=add(actions,'label',name);const input=doc.createElement(type==='textarea'?'textarea':'input');if(type!=='textarea')input.type=type;l.append(input);return input;};
 const date=field('Fecha','date'),place=field('Lugar','text'),note=field('Experiencia','textarea'),reflection=field('Reflexión','textarea');date.value=value.start;const entries=doc.createElement('div');actions.append(entries);
 const render=()=>{entries.replaceChildren();for(const e of store.read()){add(entries,'h4',e.date+' · '+e.place);renderModuleText(doc,entries,e.note);renderModuleText(doc,entries,e.reflection);}};
 const btn=(host,title,fn)=>{const b=add(host,'button',title);b.type='button';b.onclick=async()=>{if(busy)return;busy=true;try{await fn();}catch(e){status.textContent=e.message;}finally{busy=false;}};};
 btn(section,'Abrir cuaderno',async()=>{if(!consent.checked)throw Error('Confirma que es un dispositivo personal');const password=pass.value;pass.value='';store?.lock();store=null;actions.hidden=true;const opened=await unlockJournal(localStorage,password);if(!section.isConnected){opened.lock();return;}store=opened;actions.hidden=false;render();status.textContent='Cuaderno abierto';});
 btn(actions,'Guardar entrada',async()=>{await store.add({date:date.value,place:place.value,note:note.value,reflection:reflection.value});note.value='';reflection.value='';render();});
 btn(actions,'Exportar diario',()=>{const url=URL.createObjectURL(new Blob([store.export()],{type:'application/json'}));const a=doc.createElement('a');a.href=url;a.download='cuaderno.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});
 btn(actions,'Bloquear',()=>{store?.lock();store=null;entries.replaceChildren();note.value='';reflection.value='';actions.hidden=true;status.textContent='Bloqueado';});section.append(actions);container.append(section);
 }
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
