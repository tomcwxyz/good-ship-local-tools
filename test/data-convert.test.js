import test from 'node:test';
import assert from 'node:assert/strict';
import { csvTable } from '../src/lib/data-convert.js';

test('CSV table includes every named field in order of first occurrence', () => {
  assert.deepEqual(csvTable([{id:'00123', name:'A'},{id:'00456', extra:'preserve me'}]), {
    fields:['id','name','extra'], data:[['00123','A',''],['00456','','preserve me']]
  });
});
test('missing properties cannot read inherited values', () => {
  assert.deepEqual(csvTable([JSON.parse('{"constructor":"literal","__proto__":"keep"}'),{}]), {
    fields:['constructor','__proto__'], data:[['literal','keep'],['','']]
  });
});
test('mixed and nested input is not silently dropped', () => {
  assert.deepEqual(csvTable([{x:1}, false, null, [2]]), {
    fields:['value'], data:[['{"x":1}'],[false],[''],['[2]']]
  });
  assert.deepEqual(csvTable([{nested:{a:1},zero:0,flag:false}]), {
    fields:['nested','zero','flag'], data:[['{"a":1}',0,false]]
  });
});
test('empty records are explicitly rejected instead of creating ambiguous CSV', () => {
  assert.throws(() => csvTable([{},{}]), /no named columns/i);
  assert.deepEqual(csvTable([]), {fields:[],data:[]});
});
