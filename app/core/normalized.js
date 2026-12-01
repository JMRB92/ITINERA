import {normalizeItinerary} from './itinerary.js';
import {revision} from './collaboration.js';
import {can,validateTrip} from './model.js';
// Candidate migration: immutable revision snapshots, not yet connected to production.
export function splitItinerary(trip){
 if(validateTrip(trip).length)throw Error('Excursión inválida');
 const rev=revision(trip), days=normalizeItinerary(trip.itinerary??[],trip);
 return {tripId:trip.id,revision:rev,days:days.map((d,i)=>({id:d.date,date:d.date,order:i,count:d.activities.length})),activities:days.flatMap(d=>d.activities.map((a,i)=>({dayId:d.date,id:String(i).padStart(2,'0'),order:i,...a})))};
}
const exact=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
export function joinItinerary(snapshot,trip){
 if(!exact(snapshot,['tripId','revision','days','activities']))throw Error('Campos de revisión inválidos');
 if(snapshot.tripId!==trip.id||snapshot.revision!==revision(trip)||!Array.isArray(snapshot.days)||!Array.isArray(snapshot.activities))throw Error('Revisión inválida');
 if(snapshot.days.length>60||snapshot.activities.length>2400||!snapshot.days.every(d=>exact(d,['id','date','order','count'])&&Number.isInteger(d.count)&&d.count>=0&&d.count<=40)||!snapshot.activities.every(a=>exact(a,['dayId','id','order','title','time','zone','duration'])))throw Error('Documentos inválidos');
 const days=[...snapshot.days].sort((a,b)=>a.order-b.order);let used=0;
 const result=days.map((d,i)=>{if(d.id!==d.date||d.order!==i)throw Error('Orden de días inválido');const aa=snapshot.activities.filter(a=>a.dayId===d.id).sort((a,b)=>a.order-b.order);if(aa.length!==d.count)throw Error('Actividades incompletas');used+=aa.length;return {date:d.date,activities:aa.map((a,j)=>{if(a.order!==j||a.id!==String(j).padStart(2,'0'))throw Error('Orden inválido');return {title:a.title,time:a.time,zone:a.zone,duration:a.duration};})};});
 if(used!==snapshot.activities.length)throw Error('Actividad huérfana');return normalizeItinerary(result,trip);
}
export function historySnapshot(trip,actor,centers){if(!can(actor,'read',trip,centers)||validateTrip(trip).length)throw Error('Acceso denegado');return {tripId:trip.id,revision:revision(trip),actorUid:actor.uid,data:splitItinerary(trip)};}
export function quotaEstimate(days,activities,opens=1){if(![days,activities,opens].every(n=>Number.isSafeInteger(n)&&n>=0)||days>60||activities>days*40)throw Error('Cantidades inválidas');return {documents:1+days+activities,reads:(1+days+activities)*opens,writes:1+days+activities};}
