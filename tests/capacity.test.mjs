import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';

test('database capacity, retry identity, and access restrictions', async () => {
  const db = new PGlite();
  try {
    await db.exec('create role anon; create role authenticated; create role service_role bypassrls;');
    await db.exec(await readFile(new URL('../supabase/migrations/202611240001_deployment_probe.sql', import.meta.url), 'utf8'));
    const slot = '10000000-0000-4000-8000-000000000003';
    const request = randomUUID();
    const reserve = async (id, key) => (await db.query('select public.probe_reserve($1, $2) as result', [id, key])).rows[0].result;
    // PGlite serializes queries; live deployment test checks independent HTTP requests.
    const results = await Promise.all(Array.from({length: 8}, (_, i) => reserve(slot, i === 0 ? request : randomUUID())));
    assert.equal(results.filter(r => r.ok).length, 1);
    assert.equal((await reserve(slot, request)).replayed, true);
    assert.equal((await reserve('10000000-0000-4000-8000-000000000001', request)).reason, 'request_id_reused');
    const reopened = await db.query('select public.probe_set_available($1, true) as result', [slot]);
    assert.equal(reopened.rows[0].result.ok, false);
    assert.equal((await db.query('select count(*)::int as n from public.probe_reservations')).rows[0].n, 1);
    await db.exec('set role anon;');
    await assert.rejects(() => db.query('select * from public.probe_reservations'), /permission denied/);
    await assert.rejects(() => reserve(slot, randomUUID()), /permission denied/);
  } finally { await db.close(); }
});
