import {moduleContent} from './module-content.js';
import {normalizeItinerary} from './itinerary.js';
export const VERSION='1.00 Alfa 20';
export const TYPES=['multipaís','erasmus','intercambio','día','empresa','fin de curso','deporte','senderismo','idiomas','ciencia'];
export const MODULES=['portada','presentación','itinerario','mapa','visitas','alojamiento','vuelos','autobuses','trenes','metro','comidas','meteorología','equipaje','normas','contactos','emergencias','moneda','idioma','documentación','avisos','actividades','gymkanas','cuestionarios','cuaderno','evaluación','familias','descargas','cultura','práctica','personalizado'];
const id=x=>typeof x==='string'&&/^[a-zA-Z0-9_-]{1,128}$/.test(x);
const date=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
export function validateTrip(t){
 const errors=[]; if(!t||typeof t!=='object')return ['excursión inválida'];
 if(![t.id,t.centerId,t.ownerId].every(id))errors.push('identificadores inválidos');
 if(typeof t.title!=='string'||!t.title.trim()||t.title.length>200)errors.push('título inválido');
 if(!TYPES.includes(t.type))errors.push('tipo inválido');
 if(!date(t.start)||!date(t.end)||t.end<t.start)errors.push('fechas inválidas');
 if(!Array.isArray(t.destinations)||!t.destinations.length||!t.destinations.every(d=>d&&typeof d.city==='string'&&d.city.trim()&&typeof d.country==='string'&&/^[A-Z]{2}$/.test(d.country)&&typeof d.timezone==='string'&&validZone(d.timezone)))errors.push('destinos inválidos');
 if(!Array.isArray(t.modules)||!t.modules.every(m=>MODULES.includes(m))||new Set(t.modules).size!==t.modules.length)errors.push('módulos inválidos');
 if(t.content!==undefined){try{moduleContent(t.content,t.modules);}catch(e){errors.push(e.message);}}
 if(t.itinerary!==undefined){try{normalizeItinerary(t.itinerary,t);}catch(e){errors.push(e.message);}}
 if(!['draft','published','archived'].includes(t.status))errors.push('estado inválido');
 return errors;
}
function validZone(z){try{new Intl.DateTimeFormat('es',{timeZone:z});return true}catch{return false}}
// Política de dominio de referencia. No sustituye las reglas de servidor.
export function can(user, action, trip, centers){
 if(user?.active!==true||!id(user.uid))return false;
 if(user.role==='superadmin')return ['manage','create','read','edit','publish','notice','share','delete','template'].includes(action);
 if(user.role!=='teacher'||!Object.hasOwn(centers,user.centerId)||centers[user.centerId]?.active!==true)return false;
 if(action==='create')return !trip||(trip.centerId===user.centerId&&trip.ownerId===user.uid);
 if(!trip||trip.centerId!==user.centerId)return false;
 if(trip.ownerId===user.uid)return ['read','edit','publish','notice','share','delete'].includes(action);
 const member=Object.hasOwn(trip.members??{},user.uid)?trip.members[user.uid]:null;
 if(member?.role==='editor')return ['read','edit'].includes(action)||(action==='publish'&&member.publish===true)||(action==='notice'&&member.notice===true);
 if(member?.role==='collaborator')return action==='read'||(action==='notice'&&member.notice===true);
 return false;
}
export function accessValid(access, now=Date.now()){
 return !!access&&access.enabled===true&&['student','family'].includes(access.audience)&&Number.isFinite(access.expiresAt)&&Number.isFinite(now)&&now<access.expiresAt;
}
