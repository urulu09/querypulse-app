// Verifies every challenge in Node:
//  - the reference solution runs and returns rows
//  - the solution passes its own check (also when reformatted / aliased)
//  - the known-wrong query is rejected
//  - the starter code is not already a correct answer
//  - every terminal scenario can be completed with its listed solution commands
import initSqlJs from 'sql.js';
import { CHALLENGES } from '../src/data/challenges.js';
import { checkChallenge, runQuery } from '../src/check.js';
import { SCENARIOS } from '../src/data/scenarios.js';
import { createSession } from '../src/terminal.js';

const SQL = await initSqlJs();
let failures = 0;
const fail = (msg) => { failures++; console.log('  ✗ ' + msg); };

console.log(`SQL challenges (${CHALLENGES.length})`);
const ids = new Set();
for (const [i, c] of CHALLENGES.entries()) {
  const label = `${String(i + 1).padStart(2)}. ${c.id}`;
  const before = failures;
  if (ids.has(c.id)) fail(`${label}: duplicate id`);
  ids.add(c.id);
  for (const f of ['title', 'task', 'hint']) {
    if (!c[f]?.es || !c[f]?.en) fail(`${label}: missing ${f}.es/en`);
  }
  let exp;
  try {
    exp = runQuery(SQL, c.schema, c.solution);
  } catch (e) {
    fail(`${label}: solution errors: ${e.message}`);
    continue;
  }
  if (!exp.values.length) fail(`${label}: solution returns no rows`);
  const self = checkChallenge(SQL, c, c.solution).verdict;
  if (!self.ok) fail(`${label}: solution fails its own check`);
  // Same answer written differently (lowercase, aliases, reversed row order) must still pass.
  const reshaped = `SELECT * FROM (${c.solution.replace(/;\s*$/, '')}) AS t`;
  if (!checkChallenge(SQL, c, reshaped).verdict.ok) fail(`${label}: wrapped solution rejected`);
  if (!c.ordered) {
    const reversed = `${reshaped} ORDER BY 1 DESC`;
    if (!checkChallenge(SQL, c, reversed).verdict.ok) fail(`${label}: reordered solution rejected`);
  }
  let wrongVerdict;
  try {
    wrongVerdict = checkChallenge(SQL, c, c.wrong).verdict;
  } catch (e) {
    fail(`${label}: wrong query errors (${e.message}) — should be a valid but wrong query`);
  }
  if (wrongVerdict?.ok) fail(`${label}: wrong query was accepted`);
  let starterOk = false;
  try { starterOk = checkChallenge(SQL, c, c.starter).verdict.ok; } catch { /* starter is incomplete: fine */ }
  if (starterOk) fail(`${label}: starter code already passes`);
  if (failures === before) console.log(`  ✓ ${label}  (${exp.values.length} rows, wrong → ${wrongVerdict?.reason})`);
}

console.log(`\nTerminal scenarios (${SCENARIOS.length})`);
for (const s of SCENARIOS) {
  const before = failures;
  const sess = createSession(s);
  for (const cmd of s.solution) {
    const r = sess.run(cmd);
    if (r.clear) continue;
  }
  if (!sess.done) fail(`${s.id}: not completed after solution (stuck at step ${sess.step + 1})`);
  // Unknown command must not advance anything.
  const fresh = createSession(s);
  fresh.run('rm -rf /');
  fresh.run('foobar');
  if (fresh.step !== 0) fail(`${s.id}: junk commands advanced the scenario`);
  if (failures === before) console.log(`  ✓ ${s.id}  (${s.steps.length} steps)`);
}

console.log(failures ? `\n${failures} problem(s)` : '\nAll checks passed.');
process.exit(failures ? 1 : 0);
