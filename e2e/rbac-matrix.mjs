// RBAC matrix: derives every GET route and its @Roles from the backend controllers, then calls each
// route as every role (and anonymously) and checks allow/deny matches the declaration. Also flags 5xx.
// Usage: node e2e/rbac-matrix.mjs   (needs the backend on API_URL; accounts via E2E_RBAC_* env vars)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { URLS, apiLogin } from './helpers.mjs';

const pw = process.env.E2E_PASSWORD || 'Password123!';
const ACCOUNTS = {
  SUPER_ADMIN: process.env.E2E_RBAC_SUPERADMIN || 'superadmin@mbyte.app',
  COMPANY_ADMIN: process.env.E2E_RBAC_ADMIN || 'admin@novispharma.com',
  MANAGER: process.env.E2E_RBAC_MANAGER || 'suresh.menon@novispharma.com',
  MR: process.env.E2E_RBAC_MR || 'arun.kumar@novispharma.com',
};
const ROLES = Object.keys(ACCOUNTS);
const DUMMY_ID = '00000000-0000-4000-8000-000000000000';

const modulesDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../backend/src/modules');

export function parseRoutes(src) {
  const routes = [];
  const base = (src.match(/@Controller\(\s*['"`]?([^'"`)]*)['"`]?\s*\)/) || [])[1] ?? '';
  const classIdx = src.indexOf('export class');
  const classRoles = [...src.slice(0, classIdx).matchAll(/@Roles\(([^)]*)\)/g)].flatMap((m) => roleList(m[1]));
  const classPublic = /@Public\(\)/.test(src.slice(0, classIdx));
  let pending = [];
  for (const line of src.slice(classIdx).split('\n')) {
    const t = line.trim();
    if (t.startsWith('@')) { pending.push(t); continue; }
    if (pending.length && /^(async\s+)?\w+\s*\(/.test(t)) {
      const get = pending.find((d) => /^@Get\(/.test(d));
      if (get) {
        const sub = (get.match(/@Get\(\s*['"`]([^'"`]*)['"`]/) || [])[1] ?? '';
        const roles = pending.filter((d) => d.startsWith('@Roles(')).flatMap((d) => roleList(d.slice(7, -1)));
        routes.push({
          path: '/' + [base, sub].filter(Boolean).join('/').replace(/\/+/g, '/').replace(/^\//, ''),
          roles: roles.length ? roles : classRoles,
          isPublic: classPublic || pending.some((d) => d.startsWith('@Public(')),
          streams: pending.some((d) => /@Sse|@Res\(|Header\(['"]Content-Type['"],\s*['"]text\/event-stream/.test(d)) || /@Res\(/.test(t),
        });
      }
      pending = [];
    } else if (t && !t.startsWith('//') && !t.startsWith('*') && !t.startsWith('/*') && !t.endsWith(',') && !t.startsWith(')')) {
      // multi-line decorator args keep accumulating; anything else resets
      if (!pending.length || !/^[\w'"`{}\[\]:.\s,]+$/.test(t)) pending = [];
    }
  }
  return routes;
}
function roleList(s) { return [...s.matchAll(/RoleType\.(\w+)|['"](\w+)['"]/g)].map((m) => m[1] || m[2]); }

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(path.join(dir, e.name)) : e.name.endsWith('.controller.ts') ? [path.join(dir, e.name)] : []);
}

async function call(route, token) {
  const url = URLS.API + route.path.replace(/:\w+/g, DUMMY_ID) + (route.path.includes('export') ? '' : '?limit=5');
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 8000);
  try {
    const res = await fetch(url, { headers: token ? { Authorization: `Bearer ${token}` } : {}, signal: ctrl.signal });
    const body = await res.text().catch(() => '');
    return { status: res.status, msg: body.slice(0, 160) };
  } catch (e) {
    return { status: e.name === 'AbortError' ? 'stream/timeout' : 'ERR', msg: String(e.message) };
  } finally { clearTimeout(timer); }
}

async function main() {
  // self-check of the parser on a known snippet
  const probe = parseRoutes(`@Controller('x')\nexport class X {\n  @Get(':id')\n  @Roles(RoleType.MR, RoleType.MANAGER)\n  async a() {}\n  @Get()\n  b() {}\n}`);
  if (probe.length !== 2 || probe[0].path !== '/x/:id' || probe[0].roles.join() !== 'MR,MANAGER' || probe[1].roles.length) {
    throw new Error('parseRoutes self-check failed: ' + JSON.stringify(probe));
  }

  const routes = walk(modulesDir).flatMap((f) => parseRoutes(fs.readFileSync(f, 'utf8')).map((r) => ({ ...r, file: path.basename(f) })));
  const tokens = {};
  for (const r of ROLES) tokens[r] = (await apiLogin({ email: ACCOUNTS[r], password: pw })).accessToken;

  const findings = [];
  let checks = 0;
  for (const route of routes) {
    if (route.streams) continue;
    if (!route.isPublic) {
      const anon = await call(route, null);
      checks++;
      if (anon.status !== 401) findings.push({ kind: 'ANON_NOT_401', route: route.path, role: 'anonymous', ...anon });
    }
    for (const role of ROLES) {
      const res = await call(route, tokens[role]);
      checks++;
      const allowed = route.isPublic || !route.roles.length || role === 'SUPER_ADMIN' || route.roles.includes(role);
      if (typeof res.status === 'number' && res.status >= 500) findings.push({ kind: 'SERVER_ERROR', route: route.path, role, ...res });
      else if (!allowed && res.status !== 403) findings.push({ kind: 'PRIVILEGE_LEAK', route: route.path, role, declared: route.roles.join('|'), ...res });
      else if (allowed && (res.status === 403 || res.status === 401)) findings.push({ kind: 'WRONGLY_DENIED', route: route.path, role, declared: route.roles.join('|') || '(any)', ...res });
    }
  }

  console.log(`RBAC matrix: ${routes.length} GET routes, ${checks} checks, ${findings.length} findings`);
  const byKind = {};
  for (const f of findings) (byKind[f.kind] ||= []).push(f);
  for (const [kind, list] of Object.entries(byKind)) {
    console.log(`\n## ${kind} (${list.length})`);
    for (const f of list) console.log(`  ${f.role.padEnd(13)} ${String(f.status).padEnd(5)} ${f.route}${f.declared ? `  [declared: ${f.declared}]` : ''}\n      ${f.msg.replace(/\s+/g, ' ')}`);
  }
  process.exit(findings.some((f) => f.kind !== 'WRONGLY_DENIED') ? 1 : 0);
}

main().catch((e) => { console.error(e); process.exit(1); });
