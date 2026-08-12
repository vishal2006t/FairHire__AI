import fs from 'node:fs';
import dns from 'node:dns';
import { execSync } from 'node:child_process';
import dotenv from 'dotenv';
import { MongoClient } from 'mongodb';

dotenv.config({ path: '.env.local', quiet: true });

const out = [];
const log = (...a) => out.push(a.join(' '));
const mask = (u) => String(u).replace(/\/\/([^:]+):[^@]+@/, '//$1:***@');

const uri = process.env.MONGODB_URI ?? '';
log('URI:', mask(uri));

const m = uri.match(/mongodb\+srv:\/\/([^:]+):([^@]+)@([^/?]+)([^?]*)\??(.*)$/);
if (!m) { log('NOT AN SRV URI'); fs.writeFileSync('diag-output.txt', out.join('\n')); process.exit(0); }
const [, user, pass, host, path, qs] = m;
log('host:', host, '| db path:', path, '| qs:', qs);

/* ---------------- 1. system DNS: TXT + SRV ---------------- */
let txtOpts = '';
let hosts = [];
try {
  const txt = execSync(`nslookup -type=TXT ${host}`, { encoding: 'utf8', timeout: 8000 });
  log('\n--- TXT raw ---\n' + txt.trim());
  const t = txt.match(/"([^"]+)"/);
  if (t) txtOpts = t[1];
  log('TXT options parsed:', txtOpts || '(none)');
} catch (e) { log('TXT lookup failed:', e.message); }

try {
  const srv = execSync(`nslookup -type=SRV _mongodb._tcp.${host}`, { encoding: 'utf8', timeout: 8000 });
  for (const line of srv.split('\n')) {
    const h = line.match(/svr hostname\s*=\s*(\S+)/i);
    if (h) hosts.push(h[1].trim().replace(/\.$/, ''));
  }
  log('SRV hosts:', hosts.join(', ') || '(none)');
} catch (e) { log('SRV lookup failed:', e.message); }

/* ---------------- helpers ---------------- */
async function tryConnect(label, connUri, opts = {}) {
  log(`\n=== ${label} ===`);
  log('uri:', mask(connUri));
  const c = new MongoClient(connUri, { serverSelectionTimeoutMS: 8000, connectTimeoutMS: 8000, ...opts });
  try {
    await c.connect();
    const r = await c.db('fairhire').command({ ping: 1 });
    log('RESULT: SUCCESS  ping=' + JSON.stringify(r));
    await c.close();
    return true;
  } catch (e) {
    log('RESULT: FAIL  ' + e.name + ': ' + e.message);
    if (e.code) log('  code: ' + e.code);
    try { await c.close(); } catch {}
    return false;
  }
}

log('\ncurrent node dns servers: ' + JSON.stringify(dns.getServers()));

/* ---------------- 2. baseline SRV ---------------- */
await tryConnect('A. SRV as-is (baseline)', uri);

/* ---------------- 3. SRV with public DNS resolvers ---------------- */
try {
  dns.setServers(['8.8.8.8', '1.1.1.1']);
  log('\nset node dns servers -> ' + JSON.stringify(dns.getServers()));
  await tryConnect('B. SRV after dns.setServers([8.8.8.8,1.1.1.1])', uri);
} catch (e) { log('setServers failed: ' + e.message); }

/* ---------------- 4. non-SRV standard URI ---------------- */
if (hosts.length) {
  const p = new URLSearchParams(qs);
  p.delete('appName');
  for (const kv of txtOpts.split('&')) {
    const [k, v] = kv.split('=');
    if (k && v) p.set(k, v);           // authSource + replicaSet straight from Atlas TXT
  }
  p.set('ssl', 'true');
  const std = `mongodb://${user}:${pass}@${hosts.map(h => h + ':27017').join(',')}${path}?${p.toString()}`;
  log('\nreplicaSet from TXT = ' + (p.get('replicaSet') ?? '(MISSING)'));
  await tryConnect('C. non-SRV standard URI', std);
  fs.writeFileSync('diag-uri.txt', std);
} else {
  log('\nskipping C: no SRV hosts resolved');
}

fs.writeFileSync('diag-output.txt', out.join('\n'));
process.exit(0);
