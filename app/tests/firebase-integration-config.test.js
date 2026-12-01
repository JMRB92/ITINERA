import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {firebaseWebConfig,productionEnabled,config,emulator} from '../core/firebase-config.js';
import {authorizedProfile} from '../core/firebase-client.js';
import {assertAdmin} from '../core/admin-model.js';
test('configuración web del proyecto real sin credenciales privadas ni conexión activa',()=>{assert.equal(firebaseWebConfig.projectId,'itinera-33a29');assert.equal(firebaseWebConfig.authDomain,'itinera-33a29.firebaseapp.com');assert.deepEqual(Object.keys(firebaseWebConfig).sort(),['apiKey','appId','authDomain','messagingSenderId','projectId','storageBucket'].sort());assert.equal(config,null);assert.equal(productionEnabled,false);assert.equal(emulator,false);assert.ok(Object.isFrozen(firebaseWebConfig));});
test('perfil mínimo superadministrador sin centro ni credenciales',()=>{const p={uid:'admin-demo',role:'superadmin',active:true,name:'Administrador ITINERA'};assert.doesNotThrow(()=>assertAdmin(p));assert.equal(authorizedProfile(p,'admin-demo','admin',null),true);assert.equal(authorizedProfile(p,'otro','admin',null),false);assert.equal(authorizedProfile({...p,active:false},p.uid,'admin',null),false);assert.equal(authorizedProfile(p,p.uid,'teacher',null),false);});
test('el servidor exige coincidencia de UID en ambos roles y mantiene el acceso público cerrado',()=>{const rules=readFileSync('firestore.rules','utf8');for(const role of ['admin','teacher']){const fn=rules.split('function '+role+'(')[1].split('}')[0];assert.match(fn,/profile\(\)\.uid == request\.auth\.uid/);}assert.match(rules,/match \/\{document=\*\*\} \{ allow read, write: if false; \}/);});
