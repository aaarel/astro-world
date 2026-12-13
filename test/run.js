#!/usr/bin/env node
// Runs every suite in test/suites in parallel (one per CPU), each with a hard budget.
// Stops at the first failure and prints a pass/fail table.
//   node test/run.js            all suites
//   node test/run.js robot      suites whose file name contains "robot"
'use strict';
const { spawn } = require('child_process');
const os = require('os');
const fs = require('fs');
const path = require('path');

const SUITES_DIR = path.join(__dirname, 'suites');
const filter = process.argv.slice(2).filter(a => !a.startsWith('-'));
const keepGoing = process.argv.includes('--all');
const files = fs.readdirSync(SUITES_DIR).filter(f => f.endsWith('.js')).sort()
  .filter(f => !filter.length || filter.some(x => f.includes(x)));
if (!files.length) { console.error('no suites match', filter); process.exit(2); }

function budgetOf(file) {
  const src = fs.readFileSync(path.join(SUITES_DIR, file), 'utf8');
  const m = src.match(/@budget\s+(\d+)/);
  const base = m ? parseInt(m[1], 10) : 60000;
  // CI runners (2–4 shared vCPUs, software WebGL) are 2–3× slower than a workstation
  const mul = parseFloat(process.env.BUDGET_MUL) || (process.env.CI ? 2.5 : 1);
  return Math.round(base * mul);
}

const maxPar = Math.max(1, Math.min(parseInt(process.env.JOBS, 10) || os.cpus().length, 16));
const queue = files.slice();
const results = [];
let running = 0, stop = false;
const started = Date.now();

function runOne(file) {
  return new Promise((resolve) => {
    const budget = budgetOf(file);
    const t0 = Date.now();
    const child = spawn(process.execPath, [path.join(SUITES_DIR, file)], { env: Object.assign({}, process.env, { BUDGET_MS: String(budget), BUDGET_MUL: String(parseFloat(process.env.BUDGET_MUL) || (process.env.CI ? 2.5 : 1)) }), stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    child.stdout.on('data', d => { out += d; });
    child.stderr.on('data', d => { out += d; });
    const killer = setTimeout(() => { out += `\n[runner] killed after ${budget + 5000} ms\n`; child.kill('SIGKILL'); }, budget + 5000);
    child.on('exit', (code) => {
      clearTimeout(killer);
      resolve({ file, code, ms: Date.now() - t0, out, budget });
    });
  });
}

async function pump() {
  while (queue.length && !stop) {
    if (running >= maxPar) { await new Promise(r => setTimeout(r, 50)); continue; }
    const file = queue.shift();
    running++;
    runOne(file).then((r) => {
      running--;
      results.push(r);
      const ok = r.code === 0;
      console.log(`${ok ? 'PASS' : 'FAIL'}  ${r.file.padEnd(28)} ${String(r.ms).padStart(6)} ms / ${r.budget}`);
      if (!ok) {
        console.log(r.out.split('\n').map(l => '      ' + l).join('\n'));
        if (!keepGoing) stop = true;
      } else if (process.env.VERBOSE) console.log(r.out);
    });
  }
  while (running > 0) await new Promise(r => setTimeout(r, 50));
}

pump().then(() => {
  const failed = results.filter(r => r.code !== 0);
  console.log('\n' + '─'.repeat(60));
  console.log(`suite${' '.repeat(24)}result   time`);
  for (const r of results.sort((a, b) => a.file.localeCompare(b.file))) console.log(`${r.file.padEnd(28)} ${r.code === 0 ? 'pass  ' : 'FAIL  '} ${r.ms} ms`);
  const skipped = files.length - results.length;
  console.log(`${results.length - failed.length}/${files.length} passed${skipped ? `, ${skipped} not run` : ''} in ${Date.now() - started} ms`);
  process.exit(failed.length ? 1 : 0);
});
