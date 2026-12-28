import test from 'node:test';
import assert from 'node:assert/strict';
import { textFromItems, extractTextPages, formatPages } from '../src/lib/pdf-text.js';

const item = (str,y,hasEOL = false) => ({str, transform:[1,0,0,1,0,y], hasEOL});
test('extractor preserves explicit line endings and baseline changes', () => {
  assert.equal(textFromItems([item('Hello',50),item('world',50,true),item('Next',50),item('line',20),{}]), 'Hello world\nNext\nline');
  assert.equal(textFromItems([{str:'   ',hasEOL:true}]), '');
});
test('selected pages remain ordered, empty pages are distinguishable and pages are cleaned up', async () => {
  const cleaned = [], report = [];
  const doc = {numPages:4, async getPage(number) {
    return { async getTextContent() { return {items:number === 3 ? [] : [item('Text ' + number,30)]}; },
      cleanup() { cleaned.push(number); } };
  }};
  const pages = await extractTextPages(doc,2,4,(n,last) => report.push([n,last]));
  assert.deepEqual(pages,[{number:2,text:'Text 2'},{number:3,text:''},{number:4,text:'Text 4'}]);
  assert.deepEqual(cleaned,[2,3,4]); assert.deepEqual(report,[[2,4],[3,4],[4,4]]);
  assert.match(formatPages(pages), /--- Page 3 ---/);
  assert.equal(formatPages(pages,false),'Text 2\n\n\n\nText 4');
});
test('invalid, reversed, and oversized ranges fail before reading any pages', async () => {
  const doc = { numPages:2000, getPage() { throw new Error('should not read'); } };
  for (const [a,b] of [[0,2],[2,1],[1.5,2],[1,2001],[1,251],[Infinity,Infinity]]) {
    await assert.rejects(extractTextPages(doc,a,b), /choose/i);
  }
});
