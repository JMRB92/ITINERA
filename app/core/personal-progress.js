// Voluntary device-local progress; no identity or credentials stored.
export function progressStore(storage,scope,allowed){
 if(!/^[a-z0-9:-]{1,80}$/.test(scope)||!Array.isArray(allowed)||allowed.some(x=>typeof x!=='string')||new Set(allowed).size!==allowed.length)throw Error('Ámbito inválido');
 const key='itinera:progress:'+scope;const valid=v=>{if(!Array.isArray(v)||v.some(x=>!allowed.includes(x))||new Set(v).size!==v.length)throw Error('Progreso inválido');return v;};
 return {read(){return valid(JSON.parse(storage.getItem(key)??'[]'));},save(v){storage.setItem(key,JSON.stringify(valid(v)));return [...v];},clear(){storage.removeItem(key);}};
}
