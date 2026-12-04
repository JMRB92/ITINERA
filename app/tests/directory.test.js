import {test} from 'node:test';import assert from 'node:assert/strict';import {sameCenterDirectory,directoryTarget} from '../core/directory.js';import {membershipPatch,transferPatch} from '../core/collaboration.js';
const a={uid:'a',name:'Ana',role:'teacher',active:true,centerId:'c'},e={...a,uid:'e',name:'Elena',email:'private@example.invalid',lastAuditId:'privado'},b={...e,uid:'b',centerId:'d'},s={...e,uid:'s',active:false},p={a,e,b,s,z:{uid:'z',role:'superadmin',active:true,name:'Admin'}},c={c:{active:true},d:{active:true}},t={id:'t',ownerId:'a',centerId:'c',status:'draft',members:{},revision:0};
test('directorio muestra solo docentes activos del mismo centro',()=>assert.deepEqual(sameCenterDirectory(a,c,p),[{uid:'e',name:'Elena'}]));
test('directorio no expone email ni auditoría',()=>assert.deepEqual(Object.keys(sameCenterDirectory(a,c,p)[0]).sort(),['name','uid']));
test('directorio rechaza perfil no autorizado',()=>assert.throws(()=>sameCenterDirectory({...a,uid:'x'},c,p)));
test('directorio rechaza centro desactivado',()=>assert.throws(()=>sameCenterDirectory(a,{c:{active:false}},p)));
test('directorio rechaza otro centro y suspensión',()=>{for(const uid of ['b','s','z'])assert.throws(()=>directoryTarget(a,c,p,uid));});
test('selección autorizada permite invitar y transferir en el núcleo local',()=>{const target=directoryTarget(a,c,p,'e');const next={...t,...membershipPatch(t,a,c,target,'editor',0)};assert.equal(transferPatch(next,a,c,target,1).ownerId,'e');});
