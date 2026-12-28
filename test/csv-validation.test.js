import test from 'node:test';
import assert from 'node:assert/strict';
import { validateCsvRecords, csvValidationReport, dropSyntheticFinalRecord } from '../src/lib/csv-validation.js';

test('duplicate and blank headings remain observable; malformed records and duplicates counted', () => {
  const result = validateCsvRecords([['Name',' name ',''],['Ada','001','x'],['Ada','001','x'],['Jo'],['','','']], {requiredColumns:[1]});
  assert.equal(result.counts.header,2);
  assert.equal(result.counts.width,1);
  assert.equal(result.counts.duplicates,1);
  assert.equal(result.counts.blank,1);
  assert.equal(result.counts.required,2);
  assert.equal(result.counts.missing,5);
});
test('report excludes raw cell contents, names and duplicate headings', () => {
  const result = validateCsvRecords([['Confidential client name','Risk'],['Sensitive person','=HYPERLINK("private")']], {parseErrors:[{row:1,code:'MissingQuotes',message:'Sensitive person'}]});
  const report=JSON.stringify(csvValidationReport(result,{hasHeader:true,encoding:'utf-8',delimiter:','}));
  assert.ok(!report.includes('Confidential'));
  assert.ok(!report.includes('Sensitive person'));
  assert.ok(!report.includes('HYPERLINK'));
  assert.equal(result.counts.formula,1); assert.equal(result.counts.parse,1);
});
test('no header uses first record for width; signed numbers are not formula flags', () => {
  const result=validateCsvRecords([['-12.3','001'],['+12','@SUM(A1)']],{hasHeader:false});
  assert.equal(result.counts.formula,1);
  assert.equal(result.dataRecords,2);
  assert.deepEqual(result.columns,['Column 1','Column 2']);
});
test('only terminal synthetic record removed; bounded details retain full counts', () => {
  assert.deepEqual(dropSyntheticFinalRecord([['a'],[''],['']],'a\n\n'),[['a'],['']]);
  assert.deepEqual(dropSyntheticFinalRecord([['a'],['']],'a\n""'),[['a'],['']]);
  const result=validateCsvRecords([['x'],...Array.from({length:350},()=>[''])]);
  assert.equal(result.counts.blank,350); assert.equal(result.details.length,200); assert.equal(result.truncated,true);
});
