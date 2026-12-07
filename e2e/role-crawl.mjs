// Role crawl: for every role, logs into admin web and visits every page its sidebar offers; for field
// roles (MANAGER, MR) also walks the mobile-web tabs and Operations tiles. Records page crashes, console
// errors, failed API calls (>=400), and NaN/undefined/[object Object] text. Screenshots go to e2e/out/.
// Usage: node e2e/role-crawl.mjs [ROLE ...]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { URLS, launchBrowser, attachMonitors, waitForIdle, loginAdminWeb, loginMobileWeb } from './helpers.mjs';

const pw = process.env.E2E_PASSWORD || 'Password123!';
const ACCOUNTS = {
  SUPER_ADMIN: process.env.E2E_RBAC_SUPERADMIN || 'superadmin@mbyte.app',
  COMPANY_ADMIN: process.env.E2E_RBAC_ADMIN || 'admin@novispharma.com',
  MANAGER: process.env.E2E_RBAC_MANAGER || 'suresh.menon@novispharma.com',
  MR: process.env.E2E_RBAC_MR || 'arun.kumar@novispharma.com',
};
const OPS_TILES = [
  // MR Operations workspace
  'Doctor Directory', 'Visual Aids Library', 'Commercial Orders', 'Collections & Receipts', 'Team Chat & Calls', 'PRODUCTS',
  'Expense Claims', 'MY SAMPLES', 'Shift Attendance', 'Campaigns', 'Training & Quizzes', 'Surveys & Feedback', 'Analysis',
  'APPLICATION SETTINGS', 'View Targets →',
  // Manager supervisory dashboard
  'MONITOR FIELD VISITS', 'PHYSICIAN DIRECTORY', 'PRODUCT CATALOGUE & PRICING', 'TERRITORY COMMERCIAL ORDERS',
  'PAYMENT COLLECTIONS & LEDGER', 'TERRITORY ALERTS & NOTIFICATIONS',
];
const BAD_TEXT = /\bNaN\b|\bundefined\b|\[object Object\]|Invalid Date/;
const outDir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'out');
fs.mkdirSync(outDir, { recursive: true });
const slug = (s) => s.replace(/[^a-z0-9]+/gi, '_').replace(/^_|_$/g, '').toLowerCase() || 'root';

const results = [];
function record(role, surface, where, mon, page, extra = []) {
  const s = mon.state;
  const issues = [
    ...s.pageErrors.map((e) => `CRASH ${e.split('\n')[0]}`),
    ...s.consoleErrors.map((e) => `CONSOLE ${e.slice(0, 200)}`),
    ...s.httpErrors.map((e) => `HTTP ${e.method} ${e.status} ${e.url.replace(/^https?:\/\/[^/]+/, '')} ${e.body.slice(0, 120)}`),
    ...extra,
  ];
  results.push({ role, surface, where, url: page.url(), issues: [...new Set(issues)] });
  mon.clear();
}

async function crawlWeb(browser, role) {
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  const mon = attachMonitors(page);
  await loginAdminWeb(page, { email: ACCOUNTS[role], password: pw });
  record(role, 'web', 'login→landing', mon, page);
  const hrefs = await page.$$eval('aside a[href^="/"], nav a[href^="/"]', (as) => [...new Set(as.map((a) => a.getAttribute('href')))]);
  for (const href of hrefs.filter((h) => h !== '/login' && !h.startsWith('/logout'))) {
    try {
      await page.goto(URLS.ADMIN + href, { waitUntil: 'domcontentloaded', timeout: 30000 });
      await waitForIdle(page, 1500);
      const txt = await page.evaluate(() => document.body.innerText);
      const extra = [];
      if (page.url().includes('/login')) extra.push('REDIRECTED to /login');
      const m = txt.match(BAD_TEXT);
      if (m) extra.push(`TEXT "${txt.slice(Math.max(0, m.index - 60), m.index + 40).replace(/\s+/g, ' ')}"`);
      if (/something went wrong|application error|unhandled runtime error/i.test(txt)) extra.push('ERROR BOUNDARY shown');
      await page.screenshot({ path: path.join(outDir, `${role}_web_${slug(href)}.png`) });
      record(role, 'web', href, mon, page, extra);
    } catch (e) {
      record(role, 'web', href, mon, page, [`NAV FAIL ${e.message.split('\n')[0]}`]);
    }
  }
}

async function crawlMobile(browser, role) {
  const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, permissions: ['geolocation'], geolocation: { latitude: 13.0827, longitude: 80.2707, accuracy: 10 } });
  const page = await ctx.newPage();
  const mon = attachMonitors(page, { ignoreConsole: [/shadow.*deprecated|useNativeDriver|pointerEvents is deprecated/i] });
  await loginMobileWeb(page, { email: ACCOUNTS[role], password: pw });
  record(role, 'mobile', 'login', mon, page);
  const clickText = async (t) => {
    const el = page.getByText(t, { exact: true }).last();
    if (!(await el.isVisible().catch(() => false))) return false;
    await el.click();
    await waitForIdle(page, 1200);
    return true;
  };
  const check = async (where) => {
    const txt = await page.evaluate(() => document.body.innerText);
    const m = txt.match(BAD_TEXT);
    await page.screenshot({ path: path.join(outDir, `${role}_mobile_${slug(where)}.png`) });
    record(role, 'mobile', where, mon, page, m ? [`TEXT "${txt.slice(Math.max(0, m.index - 60), m.index + 40).replace(/\s+/g, ' ')}"`] : []);
  };
  for (const tab of ['Visits', 'Directory', 'Orders', 'Chat', 'Operations']) {
    if (await clickText(tab)) await check(`tab:${tab}`);
    else results.push({ role, surface: 'mobile', where: `tab:${tab}`, url: page.url(), issues: ['TAB NOT FOUND'] });
  }
  for (const tile of OPS_TILES) {
    // fresh start per tile: some tiles switch tabs, others push screens, so goBack is unreliable
    await page.goto(URLS.MOBILE, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => /Operations/.test(document.body.innerText || ''), { timeout: 20000 }).catch(() => {});
    await clickText('Operations');
    if (!(await clickText(tile))) continue;
    await check(`ops:${tile}`);
  }
}

const only = process.argv.slice(2);
const roles = Object.keys(ACCOUNTS).filter((r) => !only.length || only.includes(r));
const browser = await launchBrowser();
try {
  for (const role of roles) {
    console.log(`\n### ${role} (${ACCOUNTS[role]})`);
    try { await crawlWeb(browser, role); } catch (e) { results.push({ role, surface: 'web', where: 'crawl', issues: [`ABORT ${e.message.split('\n')[0]}`] }); }
    if (role === 'MANAGER' || role === 'MR') {
      try { await crawlMobile(browser, role); } catch (e) { results.push({ role, surface: 'mobile', where: 'crawl', issues: [`ABORT ${e.message.split('\n')[0]}`] }); }
    }
  }
} finally {
  await browser.close();
}
fs.writeFileSync(path.join(outDir, 'role-crawl.json'), JSON.stringify(results, null, 2));
for (const r of results) {
  console.log(`${r.issues.length ? 'FAIL' : 'ok  '} ${r.role.padEnd(13)} ${r.surface.padEnd(6)} ${r.where}`);
  for (const i of r.issues) console.log(`       - ${i}`);
}
const bad = results.filter((r) => r.issues.length).length;
console.log(`\nRole crawl: ${results.length} screens, ${bad} with issues`);
process.exit(bad ? 1 : 0);
