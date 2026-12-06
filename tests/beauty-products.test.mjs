import {test} from 'node:test';
import assert from 'node:assert/strict';
import {beautyProductGroups} from '../src/lib/beauty/products.ts';
test('product discovery follows audience and category without reusing mens grooming for women',()=>{
 assert.ok(!beautyProductGroups('hair','women').some(p=>/اصلاح|ریش/.test(p.query)));
 assert.ok(beautyProductGroups('hair','men').some(p=>/اصلاح/.test(p.query)));
 assert.deepEqual(beautyProductGroups('skin','men'),beautyProductGroups('skin','women'));
 for(const category of ['nails','makeup','lashes','spa','medical'])assert.deepEqual(beautyProductGroups(category,'men'),[]);
 assert.deepEqual(beautyProductGroups('medical','women'),[]);
 for(const audience of ['men','women'])for(const category of ['hair','skin','nails','makeup','lashes']){
 const groups=beautyProductGroups(category,audience);assert.equal(new Set(groups.map(p=>p.id)).size,groups.length);
 }
});
