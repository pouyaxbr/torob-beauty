import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mobileInputPolicy} from '../src/lib/mobile-viewport.ts';
test('focus zoom limit is restricted to modern iOS Safari; other browsers retain scalable viewport',()=>{
 const safari='Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1';
 assert.deepEqual(mobileInputPolicy(safari),{safariFocusLimit:true,fieldSize:14});
 assert.deepEqual(mobileInputPolicy('Mozilla/5.0 (iPhone) AppleWebKit/605.1.15 CriOS/130.0 Mobile/15E148 Safari/604.1'),{safariFocusLimit:false,fieldSize:16});
 for(const ua of ['Mozilla/5.0 (Macintosh; Intel Mac OS X) Version/18.0 Safari/605.1.15','Mozilla/5.0 (Linux; Android 15) Chrome/130.0 Mobile Safari/537.36','']) assert.deepEqual(mobileInputPolicy(ua),{safariFocusLimit:false,fieldSize:14});
 assert.equal(mobileInputPolicy('Mozilla/5.0 (iPhone) AppleWebKit/605.1.15 Mobile/15E148').fieldSize,16);
});
