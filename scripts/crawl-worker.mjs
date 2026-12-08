// Optional long-running scheduler or one-shot invocation from a hosted scheduler.
import { serviceUrl } from '../src/lib/service-url.ts';

const base = process.env.INVENTORY_SERVICE_URL, key = process.env.INVENTORY_SERVICE_KEY;
if (!base || !key) throw Error('Inventory service configuration is missing');
const domain = process.argv.includes('--referrals') ? 'referrals' : process.env.CRAWL_DOMAIN;
const path = domain === 'referrals' ? '/referral-crawl' : domain === 'sport' ? '/crawl' : '/beauty-crawl';
const interval = 15 * 60 * 1000;

async function run() {
  try {
    const response = await fetch(serviceUrl(path, base), { method: 'POST',
      headers: { authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(65000) });
    if (!response.ok) throw Error('HTTP ' + response.status);
    const result = await response.json();
    console.log(new Date().toISOString(), JSON.stringify(result));
    return result.status !== 'error';
  } catch (error) {
    console.error(new Date().toISOString(), error.message);
    return false;
  }
}
if (process.argv.includes('--once')) {
  if (!await run()) process.exitCode = 1;
} else {
  console.log(`Crawler worker ${path}, every 15 minutes. Ctrl+C to stop.`);
  for (;;) {
    const started = Date.now();
    await run();
    await new Promise(resolve => setTimeout(resolve, Math.max(1000, interval - (Date.now() - started))));
  }
}
