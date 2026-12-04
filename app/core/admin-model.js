const identifier=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x);
const name=x=>typeof x==='string'&&x.trim().length>0&&x.length<=160;
export function centerRecord(input){if(!identifier(input.id)||!name(input.name)||typeof input.active!=='boolean')throw Error('Centro inválido');return {name:input.name.trim(),active:input.active};}
export function teacherRecord(input,centers){if(!identifier(input.uid)||!identifier(input.centerId)||!name(input.name)||typeof input.active!=='boolean'||!Object.hasOwn(centers,input.centerId)||(input.active&&!centers[input.centerId].active))throw Error('Perfil inválido');return {uid:input.uid,role:'teacher',centerId:input.centerId,active:input.active,name:input.name.trim()};}
export function assertAdmin(p){if(p?.role!=='superadmin'||p.active!==true||!identifier(p.uid))throw Error('Acceso denegado');}
export function filterRecords(records,query='',active='all'){const q=query.trim().toLocaleLowerCase('es');return records.filter(x=>(active==='all'||x.active===(active==='active'))&&[x.id,x.uid,x.name,x.centerId,x.title].some(v=>typeof v==='string'&&v.toLocaleLowerCase('es').includes(q)));}
