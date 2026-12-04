import {moduleContent} from './module-content.js';
import {validateTrip,can,accessValid} from './model.js';
const clean=(v,max=200)=>typeof v==='string'?v.trim().slice(0,max):'';
export const AUDIENCES=Object.freeze(['student','family']);
export function validateMembers(trip,profiles){
 const errors=[];
 const owner=Object.hasOwn(profiles,trip.ownerId)?profiles[trip.ownerId]:null;
 if(!owner||owner.role!=='teacher'||owner.active!==true||owner.centerId!==trip.centerId)errors.push('propietario no autorizado');
 for(const [uid,m] of Object.entries(trip.members??{})){
  const p=Object.hasOwn(profiles,uid)?profiles[uid]:null;
  if(uid===trip.ownerId||!p||p.role!=='teacher'||p.active!==true||p.centerId!==trip.centerId||!['editor','collaborator'].includes(m?.role)|| (m.role==='collaborator'&&m.publish===true)) errors.push('miembro inválido: '+uid);
 }
 return errors;
}
// Proyección explícita: nunca copiar el documento privado completo.
export function projectTrip(trip,audience){
 if(!AUDIENCES.includes(audience)||validateTrip(trip).length)throw new Error('Publicación inválida');
 const allowed=audience==='family'?['portada','presentación','itinerario','mapa','visitas','alojamiento','vuelos','autobuses','trenes','metro','comidas','meteorología','equipaje','normas','emergencias','moneda','idioma','avisos','familias','descargas','cultura','práctica']:trip.modules.filter(m=>!['familias','contactos','documentación','personalizado'].includes(m));
 const modules=trip.modules.filter(m=>allowed.includes(m));const content=moduleContent(trip.content,modules);return {...(Object.keys(content).length?{content}:{}),title:clean(trip.title),start:trip.start,end:trip.end,type:trip.type,destinations:trip.destinations.map(d=>({city:clean(d.city),country:d.country,timezone:d.timezone})),modules:trip.modules.filter(m=>allowed.includes(m)),audience};
}
export function resolveAccess(access,snapshot,now=Date.now()){
 if(!accessValid(access,now)||!snapshot||snapshot.audience!==access.audience||snapshot.revision!==access.revision||snapshot.status!=='published'||snapshot.tripId!==access.tripId)return null;
 return snapshot.data?.audience===access.audience?snapshot.data:null;
}
export function mayPublish(user,trip,centers,profiles){return validateTrip(trip).length===0&&validateMembers(trip,profiles).length===0&&can(user,'publish',trip,centers);}
