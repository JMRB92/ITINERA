import {journalEntry,exportJournal} from './learning.js';
const KEY='itinera:journal:encrypted:v1', LEGACY='itinera:personal:17';
const enc=new TextEncoder(), dec=new TextDecoder('utf-8',{fatal:true});
const hex=b=>Array.from(b,x=>x.toString(16).padStart(2,'0')).join('');
function bytes(s){if(typeof s!=='string'||s.length%2||!/^[0-9a-f]*$/.test(s))throw Error('Copia cifrada inválida');return Uint8Array.from(s.match(/../g)??[],x=>parseInt(x,16));}
export async function unlockJournal(storage,password,crypto=globalThis.crypto){
 if(typeof password!=='string'||password.length<12||password.length>256)throw Error('Usa una contraseña de 12 a 256 caracteres');
 if(!crypto?.subtle)throw Error('Cifrado no disponible en este navegador');
 const raw=storage.getItem(KEY);let salt,entries=[];
 const existing=raw!==null;
 let envelope;
 if(existing){if(raw.length>3200000)throw Error('Copia demasiado grande');envelope=JSON.parse(raw);if(envelope.v!==1)throw Error('Versión desconocida');salt=bytes(envelope.salt);if(salt.length!==16)throw Error('Sal inválida');}else salt=crypto.getRandomValues(new Uint8Array(16));
 const material=await crypto.subtle.importKey('raw',enc.encode(password),'PBKDF2',false,['deriveKey']);
 const key=await crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:600000,hash:'SHA-256'},material,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
 if(existing){try{const iv=bytes(envelope.iv);if(iv.length!==12)throw Error();const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv},key,bytes(envelope.data));entries=JSON.parse(exportJournal(JSON.parse(dec.decode(plain))));}catch{throw Error('Contraseña incorrecta o copia dañada');}}
 let expected=raw,closed=false;
 const active=()=>{if(closed)throw Error('Diario bloqueado');};
 async function save(next){active();const plain=enc.encode(exportJournal(next));if(plain.length>1500000)throw Error('Diario demasiado grande');const iv=crypto.getRandomValues(new Uint8Array(12));const data=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,plain);active();if(storage.getItem(KEY)!==expected)throw Error('El diario cambió en otra sesión; vuelve a abrirlo');const value=JSON.stringify({v:1,salt:hex(salt),iv:hex(iv),data:hex(new Uint8Array(data))});storage.setItem(KEY,value);expected=value;entries=JSON.parse(dec.decode(plain));return structuredClone(entries);}
 if(!existing)await save([]);
 return {read(){active();return structuredClone(entries);},add(e){return save([...entries,journalEntry(e.date,e.place,e.note,e.reflection)]);},remove(i){active();if(!Number.isInteger(i)||i<0||i>=entries.length)throw Error('Entrada inexistente');return save(entries.filter((_,j)=>i!==j));},export(){active();return exportJournal(entries);},clear(){return save([]);},async migrate(){active();const legacy=storage.getItem(LEGACY);if(!legacy)return structuredClone(entries);if(legacy.length>1500000)throw Error('Copia antigua demasiado grande');const old=JSON.parse(exportJournal(JSON.parse(legacy)));const next=await save([...entries,...old]);if(storage.getItem(LEGACY)===legacy)storage.removeItem(LEGACY);return next;},lock(){closed=true;entries=[];}};
}
