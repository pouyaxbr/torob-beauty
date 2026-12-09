// Runs only against the explicitly configured synthetic probe inventory.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
const { MIXIN_URL, DEMO_ADMIN_KEY } = process.env;
const BEAUTY_URL = process.env.BEAUTY_URL || process.env.SPORT_URL;
assert.ok(BEAUTY_URL && MIXIN_URL && DEMO_ADMIN_KEY, 'Set BEAUTY_URL, MIXIN_URL, DEMO_ADMIN_KEY');
async function call(base, path, body, auth = true) {
  const response = await fetch(new URL(path, base), {
    method: body ? 'POST' : 'GET',
    headers: { 'Content-Type': 'application/json', ...(auth ? {Authorization: `Bearer ${DEMO_ADMIN_KEY}`} : {}) },
    ...(body ? {body: JSON.stringify(body)} : {}), signal: AbortSignal.timeout(20000),
  });
  return { status: response.status, body: await response.json() };
}
assert.equal((await call(BEAUTY_URL, '/api/health')).body.service, 'beauty');
assert.equal((await call(MIXIN_URL, '/api/health')).body.service, 'mixin');
const slots = (await call(BEAUTY_URL, '/api/slots')).body;
assert.ok(Array.isArray(slots) && slots.length, 'No test inventory');
const slot = slots.find(s => s.available);
assert.ok(slot, 'No free test slot; use fresh synthetic data');
assert.equal((await call(MIXIN_URL, '/api/admin/slots', {slotId: slot.id, available: false}, false)).status, 401);
assert.equal((await call(MIXIN_URL, '/api/admin/slots', {slotId: slot.id, available: false})).status, 200);
assert.equal((await call(BEAUTY_URL, '/api/slots')).body.find(s => s.id === slot.id).available, false);
assert.equal((await call(MIXIN_URL, '/api/admin/slots', {slotId: slot.id, available: true})).status, 200);
const requests = Array.from({length: 8}, () => ({slotId: slot.id, requestId: randomUUID()}));
const results = await Promise.all(requests.map(body => call(BEAUTY_URL, '/api/reservations', body)));
assert.equal(results.filter(r => r.status === 200 && r.body.ok).length, 1);
assert.equal(results.filter(r => r.status === 409).length, 7);
const winner = results.findIndex(r => r.status === 200);
const retry = await call(BEAUTY_URL, '/api/reservations', requests[winner]);
assert.equal(retry.body.replayed, true);
assert.equal((await call(BEAUTY_URL, '/api/slots')).body.find(s => s.id === slot.id).available, false);
console.log('PASS: two services, capacity propagation, authorization, one winner, idempotent retry. No payment occurred.');
