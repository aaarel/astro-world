// Test harness: static server + Playwright (headless Chromium) + offline Three.js + fakes.
// Usage inside a suite:  const H = require('../harness');  await H.suite('name', async (t) => { ... });
'use strict';
const path = require('path');
const fs = require('fs');
const http = require('http');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..');
const THREE_VER = (() => {
  const head = fs.readFileSync(path.join(ROOT, 'src/head.html'), 'utf8');
  const m = head.match(/three@(\d+\.\d+\.\d+)\//);
  return m ? m[1] : '0.186.1';
})();
const THREE_DIR = path.join(ROOT, 'node_modules/three');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.txt': 'text/plain', '.woff2': 'font/woff2', '.woff': 'font/woff' };

function budgetMs(def) { const v = parseInt(process.env.BUDGET_MS, 10); return v > 0 ? v : def; }
// wall-clock slowness factor for performance assertions (CI runners render in software 2–3× slower)
const SLOW = parseFloat(process.env.BUDGET_MUL) || (process.env.CI ? 2.5 : 1);

// ─── static server (binds all interfaces so 127.0.0.1 and localhost are two origins) ───
function startServer(root = ROOT) {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      try {
        let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
        if (p === '/') p = '/index.html';
        const file = path.join(root, p);
        if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end('not found'); return; }
        res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*' });
        fs.createReadStream(file).pipe(res);
      } catch (e) { res.writeHead(500); res.end(String(e)); }
    });
    server.listen(0, '0.0.0.0', () => resolve({ port: server.address().port, close: () => new Promise(r => server.close(r)) }));
  });
}

// ─── browser ───
async function launch(opts = {}) {
  const args = ['--autoplay-policy=no-user-gesture-required', '--disable-dev-shm-usage', '--no-sandbox'];
  if (opts.gpu) args.push('--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl');
  else args.push('--disable-gpu');
  return chromium.launch({ args, headless: true });
}

// route pinned jsDelivr three.js to node_modules/three, stub Google Fonts
async function installRoutes(context) {
  await context.route(/https:\/\/cdn\.jsdelivr\.net\/npm\/three@[^/]+\/(.*)$/, async (route) => {
    const m = route.request().url().match(/three@[^/]+\/(.*?)(\?.*)?$/);
    const file = path.join(THREE_DIR, m[1]);
    if (fs.existsSync(file)) route.fulfill({ status: 200, contentType: 'text/javascript; charset=utf-8', body: fs.readFileSync(file), headers: { 'Access-Control-Allow-Origin': '*' } });
    else route.fulfill({ status: 404, body: 'missing ' + m[1] });
  });
  await context.route(/https:\/\/fonts\.(googleapis|gstatic)\.com\/.*/, (route) => route.fulfill({ status: 200, contentType: 'text/css', body: '' }));
}

const FAKES_DIR = path.join(__dirname, 'fakes');
async function newContext(browser, opts = {}) {
  const context = await browser.newContext({ viewport: opts.viewport || { width: 1280, height: 720 }, deviceScaleFactor: opts.dpr || 1, ignoreHTTPSErrors: true });
  await installRoutes(context);
  const fakes = opts.fakes === undefined ? ['gamepads', 'hid'] : opts.fakes;
  for (const f of fakes) {
    const file = path.join(FAKES_DIR, f + '.js');
    if (fs.existsSync(file)) await context.addInitScript({ path: file });
  }
  if (opts.initScript) await context.addInitScript(opts.initScript);
  return context;
}

// open the game and wait until window.__game exists (headless by default)
async function openGame(context, opts = {}) {
  const page = opts.page || await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); if (process.env.VERBOSE) console.log('[page]', m.text()); });
  page.__errors = errors;
  const q = Object.assign({ headless: 1, seed: process.env.SEED || 1 }, opts.query || {});
  const qs = Object.entries(q).filter(([, v]) => v !== undefined && v !== null && v !== false).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&');
  const host = opts.host || 'localhost';
  const url = `http://${host}:${opts.port}/${opts.path || 'index.html'}${qs ? '?' + qs : ''}`;
  await page.goto(url, { waitUntil: 'load', timeout: opts.timeout || 30000 });
  await page.waitForFunction(() => window.__game && window.__game.ready, null, { timeout: opts.timeout || 30000 });
  return page;
}

// ─── tiny assertion + suite runner (stops at first failure, hard budget) ───
class Fail extends Error {}
const t = {
  ok(v, msg) { if (!v) throw new Fail(msg || 'expected truthy'); },
  eq(a, b, msg) { if (a !== b) throw new Fail(`${msg || 'eq'}: ${JSON.stringify(a)} !== ${JSON.stringify(b)}`); },
  near(a, b, tol, msg) { if (!(Math.abs(a - b) <= tol)) throw new Fail(`${msg || 'near'}: ${a} not within ${tol} of ${b}`); },
  gt(a, b, msg) { if (!(a > b)) throw new Fail(`${msg || 'gt'}: ${a} <= ${b}`); },
  lt(a, b, msg) { if (!(a < b)) throw new Fail(`${msg || 'lt'}: ${a} >= ${b}`); },
  includes(s, sub, msg) { if (!String(s).includes(sub)) throw new Fail(`${msg || 'includes'}: ${JSON.stringify(String(s).slice(0, 200))} lacks ${JSON.stringify(sub)}`); },
  fail(msg) { throw new Fail(msg); },
};

async function suite(name, fn, { budget = 60000, gpu = false } = {}) {
  const started = Date.now();
  const ms = budgetMs(budget);
  const timer = setTimeout(() => { console.error(`[${name}] TIMEOUT after ${ms} ms`); process.exit(3); }, ms);
  let browser, server;
  const cases = [];
  let current = null;
  const ctx = {
    t,
    get page() { return current && current.page; },
    async case(title, body) {
      const c0 = Date.now();
      process.stdout.write(`  • ${title} ... `);
      try { await body(); console.log(`ok (${Date.now() - c0} ms)`); cases.push({ title, ok: true }); }
      catch (e) { console.log(`FAIL (${Date.now() - c0} ms)\n    ${e.stack || e}`); cases.push({ title, ok: false, error: String(e.message || e) }); throw e; }
    },
    async open(opts = {}) {
      const context = await newContext(browser, opts);
      const page = await openGame(context, Object.assign({ port: server.port }, opts));
      current = { context, page };
      return page;
    },
    get port() { return server.port; },
    get browser() { return browser; },
    newContext: (o) => newContext(browser, o),
    openGame: (c, o) => openGame(c, Object.assign({ port: server.port }, o)),
    ROOT, THREE_VER,
  };
  let failed = false;
  try {
    server = await startServer();
    browser = await launch({ gpu });
    console.log(`[${name}] start (budget ${ms} ms${gpu ? ', gpu' : ''})`);
    await fn(ctx);
  } catch (e) {
    failed = true;
    if (!(e instanceof Fail)) console.error(`[${name}] ERROR ${e.stack || e}`);
  } finally {
    clearTimeout(timer);
    try { if (browser) await browser.close(); } catch (e) { /* ignore */ }
    try { if (server) await server.close(); } catch (e) { /* ignore */ }
  }
  const n = cases.length, nOk = cases.filter(c => c.ok).length;
  console.log(`[${name}] ${failed ? 'FAILED' : 'passed'} ${nOk}/${n} in ${Date.now() - started} ms`);
  process.exit(failed ? 1 : 0);
}

// Run the route robot inside an open page. Returns the robot report.
// test/robot_steps/*.js (one file per world family) extend the robot with mechanic-specific steps.
async function runRobot(page, { stage, diff = 'easy', budgetMs: rb = 60000, trace = process.env.TRACE } = {}) {
  const robotSrc = fs.readFileSync(path.join(__dirname, 'robot.js'), 'utf8');
  await page.evaluate(robotSrc);
  const stepsDir = path.join(__dirname, 'robot_steps');
  if (fs.existsSync(stepsDir)) for (const f of fs.readdirSync(stepsDir).filter(f => f.endsWith('.js')).sort()) await page.evaluate(fs.readFileSync(path.join(stepsDir, f), 'utf8'));
  return page.evaluate(({ stage, diff, rb, trace }) => window.__robot.run({ stage, diff, budgetMs: rb, trace }), { stage, diff, rb, trace });
}

module.exports = { startServer, launch, newContext, openGame, suite, t, runRobot, ROOT, THREE_VER, budgetMs, SLOW };
