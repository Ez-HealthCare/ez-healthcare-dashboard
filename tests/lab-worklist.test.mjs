import assert from 'node:assert/strict';
import {test} from 'node:test';
import {groupLabWorklist} from '../lib/lab-worklist.ts';
test('12 orders form 3 visit groups without losing services; priority precedes FIFO',()=>{
 const items=Array.from({length:12},(_,i)=>({stepId:String(i),visitId:String(Math.floor(i/4)),patientName:'Same name',sequenceOrder:4-i%4,isPriority:i===8,createdAt:`2026-12-14T0${Math.floor(i/4)}:00:00Z`}));
 const result=groupLabWorklist(items);assert.equal(result.length,3);assert.deepEqual(result.map(x=>x.visitId),['2','0','1']);assert.equal(result.flatMap(x=>x.steps).length,12);assert.deepEqual(result[0].steps.map(x=>x.sequenceOrder),[1,2,3,4]);assert.equal(new Set(result.flatMap(x=>x.steps).map(x=>x.stepId)).size,12);
});
test('filtering retains visit identity; empty list is empty',()=>{assert.deepEqual(groupLabWorklist([]),[]);assert.equal(groupLabWorklist([{visitId:'a',stepId:'s',sequenceOrder:1}])[0].visitId,'a');});
