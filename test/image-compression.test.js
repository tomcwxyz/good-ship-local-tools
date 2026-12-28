import test from 'node:test';
import assert from 'node:assert/strict';
import { compressWithTarget, chooseCompressionMime, validateCompressionSelection, reductionPercent } from '../src/lib/image-compression.js';

const source={width:1000,height:800,originalBytes:100000};
const opts={mime:'image/jpeg',quality:.9,maxEdge:0,targetBytes:30000,allowResize:false};
const blob=(size,type)=>({size,type});
test('target compression tries quality before reducing dimensions',async()=>{
  const seen=[];
  const output=await compressWithTarget(source,opts,async(w,h,type,q)=>{
    seen.push({w,h,q});return blob(Math.round(50000*q),type);
  });
  assert.equal(output.targetMet,true);
  assert.equal(output.width,1000);
  assert.ok(output.quality<.62);
  assert.ok(seen.every(x=>x.w===1000&&x.h===800));
});
test('optional bounded resizing reaches size target without upscaling',async()=>{
  const output=await compressWithTarget(source,{...opts,targetBytes:10000,allowResize:true},async(w,h,t,q)=>blob(Math.round(w*h*q/20),t));
  assert.equal(output.targetMet,true);assert.ok(output.width<1000);
  assert.ok(Math.abs(output.width/output.height-1.25)<.01);
  assert.ok(output.attempts<=25);
});
test('PNG does not use a misleading quality control and an unattainable target is reported',async()=>{
  const output=await compressWithTarget(source,{...opts,mime:'image/png',targetBytes:1000},async(w,h,t,q)=>{
    assert.equal(q,undefined);return blob(110000,t);
  });
  assert.equal(output.targetMet,false);assert.equal(output.attempts,1);assert.ok(output.reduction<0);
});
test('without target only one encoding and no automatic resize',async()=>{
  const output=await compressWithTarget(source,{...opts,targetBytes:0,maxEdge:500},async(w,h,t,q)=>blob(20000,t));
  assert.equal(output.targetMet,null);assert.equal(output.width,500);assert.equal(output.height,400);
  assert.equal(output.attempts,1);assert.equal(output.reduction,80);
});
test('reject browser format fallback, invalid source and inputs that exceed bounds',async()=>{
  await assert.rejects(compressWithTarget(source,opts,async()=>blob(1000,'image/png')),/did not encode/);
  await assert.rejects(compressWithTarget({...source,width:10000,height:10000},opts,async()=>blob(1000,'image/jpeg')),/source limit/);
  assert.throws(()=>validateCompressionSelection([{name:'a.svg',size:1}]));
  assert.throws(()=>validateCompressionSelection(Array(31).fill({name:'a.png',size:1})));
  assert.equal(chooseCompressionMime('image/webp','keep'),'image/webp');
  assert.equal(reductionPercent(100,150),-50);
});
