// Opt-in local recovery. No credentials. Not encrypted; never enable on shared devices.
import {MODULES} from './model.js';
const prefix='itinera.recovery.v1.';const ttl=24*3600000;
function key(uid){if(typeof uid!=='string'||! /^[A-Za-z0-9_-]{1,128}$/.test(uid))throw Error('Usuario inválido');return prefix+encodeURIComponent(uid);}
const text=(v,max)=>{if(v===undefined)return undefined;if(typeof v!=='string'||v.length>max)throw Error('Campo de copia inválido');return v;};
const array=(v,max,fn)=>{if(v===undefined)return undefined;if(!Array.isArray(v)||v.length>max)throw Error('Lista de copia inválida');return v.map(fn);};
const clean=input=>{
 if(!input||typeof input!=='object'||Array.isArray(input))throw Error('Copia inválida');
 const {title,type,start,end,destinations,modules,design,itinerary}=input;
 return {title:text(title,200),type:text(type,60),start:text(start,10),end:text(end,10),destinations:array(destinations,60,d=>({city:text(d.city,200),country:text(d.country,2),timezone:text(d.timezone,100)})),modules:array(modules,30,m=>{if(!MODULES.includes(m))throw Error('Módulo inválido');return m;}),design:design?{color:text(design.color,20),cover:text(design.cover,40),icon:text(design.icon,40)}:undefined,itinerary:array(itinerary,60,d=>({date:text(d.date,10),activities:array(d.activities,40,a=>{if(!Number.isFinite(a.duration))throw Error('Duración inválida');return {title:text(a.title,200),time:text(a.time,5),zone:text(a.zone,100),duration:a.duration};})}))};
};
const validMeta=(tripId,base)=>{if(tripId!==null&&!(typeof tripId==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(tripId)))throw Error('Identificador inválido');if(base!==null&&(!Number.isSafeInteger(base)||base<0))throw Error('Revisión inválida');};
export function recovery(storage,uid,now=()=>Date.now()) {const k=key(uid);return {
 save(input,tripId=null,base=null){validMeta(tripId,base);const at=now();if(!Number.isFinite(at))throw Error('Fecha inválida');const value={at,tripId,base,input:clean(input)};const json=JSON.stringify(value);if(json.length>300000)throw Error('Copia demasiado grande');storage.setItem(k,json);},
 read(){try{const raw=storage.getItem(k);if(!raw)return null;if(raw.length>300000)throw Error('Copia demasiado grande');const v=JSON.parse(raw);if(!Number.isFinite(v.at)||v.at>now()||now()-v.at>=ttl)throw Error('Copia caducada');validMeta(v.tripId??null,v.base??null);return {at:v.at,tripId:v.tripId??null,base:v.base??null,input:clean(v.input)};}catch{try{storage.removeItem(k);}catch{}return null;}},
 clear(){storage.removeItem(k);}
};}
