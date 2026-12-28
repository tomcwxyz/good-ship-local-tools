import test from 'node:test';
import assert from 'node:assert/strict';
import { compareGeometry,comparePixels,planPagePairs,formatPixelPercent } from '../src/lib/pdf-compare.js';

test('common scale honours page size and output caps',()=>{
  const g=compareGeometry({width:595,height:842},{width:832,height:1191});
  assert.ok(g.sizeChanged);assert.ok(g.width<=1700&&g.height<=1700&&g.width*g.height<=2500000);
  assert.ok(Math.abs(g.width/g.height-832/1191)<.002);
  assert.equal(compareGeometry({width:300,height:400},{width:300,height:400}).sizeChanged,false);
});
test('same pixels, threshold, one changed pixel and highlight bounds',()=>{
  const a=new Uint8ClampedArray([255,255,255,255,255,255,255,255,100,100,100,255,200,200,200,255]);
  const b=a.slice();b[0]=245;b[8]=0;
  const diff=comparePixels(a,b,2,2,{threshold:20});
  assert.equal(diff.changed,1);assert.equal(diff.percent,25);
  assert.deepEqual(diff.bounds,{x:0,y:1,width:1,height:1});
  assert.deepEqual([...diff.overlay.slice(8,12)],[173,0,91,255]);
  assert.equal(comparePixels(a,a,2,2).percent,0);
  assert.equal(comparePixels(a,b,2,2,{threshold:0,makeOverlay:false}).changed,2);
  assert.equal(comparePixels(a,b,2,2,{makeOverlay:false}).overlay,null);
});
test('pair plan honours manual offsets, chunk limit and unpaired pages',()=>{
  const p=planPagePairs(50,60,5,8);
  assert.equal(p.pairs.length,25);assert.deepEqual(p.pairs[0],{original:5,revised:8});
  assert.equal(p.pairedRemaining,21);assert.equal(p.unmatchedRevised,7);assert.equal(p.unmatchedOriginal,0);
  assert.throws(()=>planPagePairs(5,5,0,1));
  assert.equal(formatPixelPercent(.001),'<0.01%');
});
