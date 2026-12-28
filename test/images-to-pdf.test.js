import test from 'node:test';
import assert from 'node:assert/strict';
import { imagePdfLayout, imagePdfRasterSize, moveImage, validateImageSelection } from '../src/lib/images-to-pdf.js';

test('automatic pages fit portrait and landscape images without stretching', () => {
  for (const [w,h] of [[1000,2000],[2000,1000]]) {
    const r = imagePdfLayout(w,h,{marginMm:10});
    assert.equal(r.pageWidth > r.pageHeight, w > h);
    assert.ok(Math.abs(r.width/r.height-w/h)<1e-8);
    assert.ok(r.x >= 28.3 && r.y >= 28.3);
    assert.ok(Math.abs(2*r.x+r.width-r.pageWidth)<1e-8);
  }
});
test('fixed page sizes, empty margins and malformed options', () => {
  const r = imagePdfLayout(800,600,{paper:'letter',orientation:'portrait',marginMm:0});
  assert.equal(r.pageWidth,612); assert.equal(r.pageHeight,792);
  assert.equal(r.width,612); assert.throws(()=>imagePdfLayout(800,600,{marginMm:50}));
});
test('quality profiles downsample without upscaling; oversized source rejected', () => {
  assert.deepEqual(imagePdfRasterSize(800,600,'small'), {width:800,height:600,scaled:false});
  assert.deepEqual(imagePdfRasterSize(6000,3000,'balanced'), {width:2400,height:1200,scaled:true});
  assert.throws(()=>imagePdfRasterSize(10000,10000,'small'));
  assert.throws(()=>imagePdfRasterSize(100,100,'invalid'));
});
test('reorder does not mutate source; input limits do not silently omit files', () => {
  const items=['a','b','c']; assert.deepEqual(moveImage(items,0,2),['b','c','a']); assert.deepEqual(items,['a','b','c']);
  assert.equal(validateImageSelection([{name:'a.JPG',size:10},{name:'b.webp',size:12}]),22);
  assert.throws(()=>validateImageSelection([{name:'a.svg',size:10}]));
  assert.throws(()=>validateImageSelection([{name:'a.png',size:0}]));
  assert.throws(()=>validateImageSelection(Array(41).fill({name:'a.png',size:1})));
});
