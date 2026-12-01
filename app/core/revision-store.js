import {splitItinerary,joinItinerary} from './normalized.js';
import {can,validateTrip} from './model.js';
import {revision,checkedPatch} from './collaboration.js';
import {editPatch} from './teacher-model.js';
import {designOf} from './editor-model.js';
// Private candidate repository with injected storage. NOT a Firebase adapter.
// Single synchronous setItem gives local atomicity only within a single caller; no inter-tab CAS.
const prefix='itinera.private.revisions.v1.';
const key=(uid,id)=>prefix+encodeURIComponent(uid)+'.'+encodeURIComponent(id);
const ensure=(actor,trip,centers,action)=>{if(actor?.role!=='teacher'||!can(actor,action,trip,centers)||validateTrip(trip).length)throw Error('Acceso denegado');};
function safeMeta(trip){
 const {id,centerId,ownerId,title,type,start,end,destinations,modules,status,members,design,revision:rev,memberChange}=trip;
 const meta={id,centerId,ownerId,title,type,start,end,destinations:destinations.map(({city,country,timezone})=>({city,country,timezone})),modules:[...modules],status};
 if(members!==undefined){meta.members=Object.fromEntries(Object.entries(members).map(([uid,m])=>{if(!/^[A-Za-z0-9_-]{1,128}$/.test(uid)||!['editor','collaborator'].includes(m?.role))throw Error('Miembro inválido');return [uid,{role:m.role,...(typeof m.publish==='boolean'?{publish:m.publish}:{}),...(typeof m.notice==='boolean'?{notice:m.notice}:{})}];}));}
 if(design!==undefined)meta.design=designOf(design);if(rev!==undefined)meta.revision=rev;if(typeof memberChange==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(memberChange))meta.memberChange=memberChange;
 return meta;
}
function pack(trip,actor){return {meta:safeMeta(trip),data:splitItinerary(trip),actorUid:actor.uid};}
function unpack(item){if(!item?.meta||!item?.data)throw Error('Revisión inválida');const t={...safeMeta(item.meta),itinerary:joinItinerary(item.data,item.meta)};if(validateTrip(t).length)throw Error('Revisión inválida');return t;}
export function localRevisionStore(storage,actor,centers,{maxVersions=10,maxBytes=750000}={}){
 if(!Number.isSafeInteger(maxVersions)||maxVersions<2||!Number.isSafeInteger(maxBytes)||maxBytes<1)throw Error('Límites inválidos');
 const get=(id)=>{const raw=storage.getItem(key(actor.uid,id));if(raw===null)return null;const v=JSON.parse(raw);if(!Array.isArray(v)||!v.length||v.length>maxVersions)throw Error('Historial inválido');let last=-1;for(const entry of v){const t=unpack(entry);if(t.id!==id||revision(t)<=last)throw Error('Historial inválido');last=revision(t);}return v;};
 const write=(id,v)=>{const raw=JSON.stringify(v.slice(-maxVersions));if(new TextEncoder().encode(raw).length>maxBytes)throw Error('Historial demasiado grande');storage.setItem(key(actor.uid,id),raw);};
 const current=(id)=>{const v=get(id);if(!v)throw Error('Sin historial');const t=unpack(v.at(-1));ensure(actor,t,centers,'read');return {v,t};};
 return {
  init(t){ensure(actor,t,centers,'edit');if(get(t.id))throw Error('Ya existe historial');write(t.id,[pack(t,actor)]);},
  read(id){return current(id).t;},
  history(id){const {v}=current(id);return v.map(x=>({revision:revision(x.meta),actorUid:x.actorUid}));},
  edit(id,expected,input){const {v,t}=current(id);ensure(actor,t,centers,'edit');const next={...t,...checkedPatch(t,expected,editPatch(t,input,actor,centers))};write(id,[...v,pack(next,actor)]);return next;},
  restore(id,expected,target){const {v,t}=current(id);ensure(actor,t,centers,'edit');const old=v.find(x=>revision(x.meta)===target);if(!old)throw Error('Revisión ausente');const restored=unpack(old);const next={...t,...checkedPatch(t,expected,editPatch(t,restored,actor,centers))};write(id,[...v,pack(next,actor)]);return next;},
  clear(id){storage.removeItem(key(actor.uid,id));}
 };
}
