import {assertAdmin} from './admin-model.js';
export function auditRecord(actor,kind,targetId){assertAdmin(actor);if(!['center.save','teacher.save'].includes(kind)||typeof targetId!=='string'||!/^[a-zA-Z0-9_-]{1,128}$/.test(targetId))throw Error('Actuación inválida');return {actorUid:actor.uid,kind,targetId};}
