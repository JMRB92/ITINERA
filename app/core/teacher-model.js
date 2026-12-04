import {moduleContent} from './module-content.js';
import {normalizeItinerary} from './itinerary.js';
import {designOf} from './editor-model.js';
import {validateTrip,can} from './model.js';
const fail=()=>{throw Error('Operación no autorizada o datos inválidos');};
export function draft(input,user,centers,id){
 const t={id,centerId:user?.centerId,ownerId:user?.uid,title:typeof input.title==='string'?input.title.trim():input.title,type:input.type,start:input.start,end:input.end,destinations:Array.isArray(input.destinations)?input.destinations.map(d=>({city:d.city,country:d.country,timezone:d.timezone})):[],modules:Array.isArray(input.modules)?[...input.modules]:['portada','itinerario','mapa'],status:'draft',members:{}};
 if(input.content!==undefined)t.content=moduleContent(input.content,t.modules);
 if(input.itinerary!==undefined)t.itinerary=normalizeItinerary(input.itinerary,t);
 if(input.design!==undefined)t.design=designOf(input.design);
 if(!can(user,'create',t,centers)||validateTrip(t).length)fail();return t;
}
export function duplicateTrip(t,user,centers,id){if(!can(user,'read',t,centers)||id===t.id)fail();return draft({...t,title:t.title.slice(0,191)+' (copia)'},user,centers,id);}
export function archivePatch(t,user,centers,restore=false){if(!can(user,'share',t,centers)||t.ownerId!==user.uid||t.status!==(restore?'archived':'draft'))fail();return {status:restore?'draft':'archived'};}
export function editPatch(t,input,user,centers){if(!can(user,'edit',t,centers)||t.status!=='draft')fail();const next=draft({...t,...input}, { ...user,uid:t.ownerId },centers,t.id);return Object.fromEntries(['title','type','start','end','destinations','modules',...(next.content?['content']:[]),...(next.design?['design']:[]),...(next.itinerary?['itinerary']:[])].map(k=>[k,next[k]]));}
export function filterTrips(trips,q='',status='all'){const norm=s=>String(s??'').normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase();return trips.filter(t=>(status==='all'||t.status===status)&&norm([t.title,t.type,...(t.destinations??[]).map(d=>d.city)].join(' ')).includes(norm(q.trim())));}
export function templateDraft(template,user,centers,id,dates){if(template?.schemaVersion!==1||template.status!=='approved')fail();return draft({...template.trip,...dates},user,centers,id);}
