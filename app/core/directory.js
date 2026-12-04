import {can} from './model.js';
const validId=s=>typeof s==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(s);
// Local projection of authoritative profiles. No remote directory is enabled yet.
export function sameCenterDirectory(actor,centers,profiles){
 const actual=validId(actor?.uid)&&Object.hasOwn(profiles,actor.uid)?profiles[actor.uid]:null;
 if(!actual||actual.uid!==actor.uid||actual.role!=='teacher'||actual.active!==true||actual.centerId!==actor.centerId||!can(actual,'create',null,centers))throw Error('Directorio no autorizado');
 return Object.entries(profiles).flatMap(([uid,p])=>uid!==actual.uid&&validId(uid)&&p?.uid===uid&&p.role==='teacher'&&p.active===true&&p.centerId===actual.centerId&&typeof p.name==='string'&&p.name.trim()&&p.name.length<=160?[{uid,name:p.name.trim()}]:[]).sort((a,b)=>a.name.localeCompare(b.name,'es')||a.uid.localeCompare(b.uid));
}
export function directoryTarget(actor,centers,profiles,uid){if(!sameCenterDirectory(actor,centers,profiles).some(x=>x.uid===uid))throw Error('Profesor no disponible');const p=profiles[uid];return {uid:p.uid,role:'teacher',active:true,centerId:p.centerId};}
