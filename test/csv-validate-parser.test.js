import test from 'node:test';
import assert from 'node:assert/strict';
import Papa from 'papaparse';
import { dropSyntheticFinalRecord, validateCsvRecords } from '../src/lib/csv-validation.js';

test('parser preserves duplicate headings and quoted multiline logical records',()=>{
  const source='Name,Name,ID\r\n"First\r\nLast",x,001\r\nJo,y\r\n';
  const parsed=Papa.parse(source,{header:false,delimiter:',',skipEmptyLines:false,dynamicTyping:false});
  const data=dropSyntheticFinalRecord(parsed.data,source);
  assert.equal(data.length,3);
  assert.equal(data[1][2],'001');
  const result=validateCsvRecords(data,{parseErrors:parsed.errors});
  assert.equal(result.counts.header,1);
  assert.equal(result.counts.width,1);
  assert.equal(result.details.find(d=>d.kind==='width').record,3);
});
test('parser errors are counted rather than displaying raw messages',()=>{
  const source='ID,Note\n001,"unterminated';
  const parsed=Papa.parse(source,{header:false,delimiter:',',skipEmptyLines:false,dynamicTyping:false});
  const result=validateCsvRecords(parsed.data,{parseErrors:parsed.errors});
  assert.ok(result.counts.parse>=1);
});
