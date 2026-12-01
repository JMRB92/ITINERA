import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const places=JSON.parse(readFileSync('data/monuments/index.json','utf8')).places;
test('doce referencias geográficas con fuente y sin confundirlas con entradas',()=>{assert.equal(places.length,12);for(const p of places){const l=p.locationReference;assert.ok(Number.isFinite(l.latitude)&&Math.abs(l.latitude)<=90);assert.ok(Number.isFinite(l.longitude)&&Math.abs(l.longitude)<=180);assert.equal(new URL(l.source).protocol,'https:');assert.equal(l.purpose,'reference-only');assert.equal(l.entranceVerified,false);assert.equal(p.status,'pending-review');}});
