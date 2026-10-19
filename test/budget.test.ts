import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { CAP, DEFAULT_BUDGET, NODE, PAGE, VIEW, budgetLine, readBudgets } from '../src/memory.ts';

// The budgets a phone (or any small device) dials down with, without editing the source.
const SMALL = { OPTCHAT_NODE: '256', OPTCHAT_VIEW: '8000', OPTCHAT_CAP: '4000', OPTCHAT_PAGE: '3500' };

test('nothing set: every budget keeps Victor\'s recipe value', () => {
  assert.deepEqual(readBudgets({}), DEFAULT_BUDGET);
  // The module's own environment has no OPTCHAT_* budget in it (test/support.ts sandboxes the rest), so what it exports is the default too.
  assert.deepEqual({ node: NODE, view: VIEW, cap: CAP, page: PAGE }, DEFAULT_BUDGET);
  assert.equal(budgetLine(), 'node 512 B · view 128,000 B · cap 30,000 B · page 25,000 B');
});

test('a valid override takes effect, key by key, and is what the module exports', () => {
  const warned: string[] = [];
  assert.deepEqual(readBudgets(SMALL, message => warned.push(message)), { node: 256, view: 8000, cap: 4000, page: 3500 });
  assert.deepEqual(warned, [], 'a value in range warns about nothing');
  assert.deepEqual(readBudgets({ OPTCHAT_VIEW: '8000' }), { ...DEFAULT_BUDGET, view: 8000 });
  assert.deepEqual(readBudgets({ OPTCHAT_NODE: '1024' }), { ...DEFAULT_BUDGET, node: 1024 });
  // An empty value is an unset one, as in `OPTCHAT_VIEW= pi`.
  assert.deepEqual(readBudgets({ OPTCHAT_VIEW: '' }), DEFAULT_BUDGET);
});

test('a value that is not a whole number of bytes above zero falls back to its default, with one warning', () => {
  for (const raw of ['abc', '0', '-1', '12.5', '8000kb', 'NaN', 'Infinity', '1e', '  ', '1,000']) {
    const warned: string[] = [];
    const budget = readBudgets({ OPTCHAT_VIEW: raw }, message => warned.push(message));
    assert.equal(budget.view, DEFAULT_BUDGET.view, `OPTCHAT_VIEW=${raw} falls back to the default`);
    assert.deepEqual(budget, DEFAULT_BUDGET, `only the bad key changes: ${raw}`);
    assert.equal(warned.length, 1, `OPTCHAT_VIEW=${raw} warns exactly once`);
    assert.match(warned[0], /^OPTCHAT_VIEW=.* is not a whole number of bytes above zero; using the default 128000\.$/);
  }
});

test('an absurd size is clamped to one that works, with a warning', () => {
  const warned: string[] = [];
  // A view has to hold at least one node, or no summary line fits in it.
  assert.deepEqual(readBudgets({ OPTCHAT_VIEW: '256' }, message => warned.push(message)), { ...DEFAULT_BUDGET, view: DEFAULT_BUDGET.node });
  assert.match(warned[0], /^OPTCHAT_VIEW=256 cannot hold one 512-byte node; using 512\.$/);
  // A zoom page has to fit the capped text, or a page would lose its middle.
  const capped: string[] = [];
  assert.deepEqual(readBudgets({ OPTCHAT_CAP: '4000' }, message => capped.push(message)), { ...DEFAULT_BUDGET, cap: 4000, page: 4000 });
  assert.match(capped[0], /^OPTCHAT_PAGE=25000 is larger than the 4000-byte capped text; using 4000/);
  // A page already under the cap is left alone, and a raised node leaves the default view alone.
  const quiet: string[] = [];
  assert.deepEqual(readBudgets({ OPTCHAT_CAP: '4000', OPTCHAT_PAGE: '3500', OPTCHAT_NODE: '2048' }, message => quiet.push(message)),
    { node: 2048, view: 128_000, cap: 4000, page: 3500 });
  assert.deepEqual(quiet, []);
});

test('the status line prints the budgets in force, marking the ones the environment dialled away', () => {
  const warned: string[] = [];
  const budget = readBudgets({ OPTCHAT_NODE: '4096', OPTCHAT_VIEW: '1024' }, message => warned.push(message));
  assert.deepEqual(budget, { node: 4096, view: 4096, cap: 30_000, page: 25_000 });
  assert.equal(warned.length, 1);
  assert.equal(budgetLine(), 'node 512 B · view 128,000 B · cap 30,000 B · page 25,000 B', 'the line prints the budgets in force, not a passed-in set');
});

test('the environment dials the constants the module exports, as a separate process sees them', () => {
  const root = fileURLToPath(new URL('..', import.meta.url));
  const read = (env: Record<string, string>) => JSON.parse(execFileSync(process.execPath,
    ['--import', 'tsx', '--eval', "import('./src/memory.ts').then(m => console.log(JSON.stringify({ ...m.BUDGET, line: m.budgetLine() })))"],
    { cwd: root, env: { ...process.env, ...env }, encoding: 'utf8' }).trim().split('\n').at(-1) ?? '') as Record<string, unknown>;
  assert.deepEqual(read({}), { ...DEFAULT_BUDGET, line: 'node 512 B · view 128,000 B · cap 30,000 B · page 25,000 B' });
  assert.deepEqual(read(SMALL), { node: 256, view: 8000, cap: 4000, page: 3500,
    line: 'node 256 B (default 512) · view 8,000 B (default 128,000) · cap 4,000 B (default 30,000) · page 3,500 B (default 25,000)' });
  // A bad value in the real environment falls back and says so on stderr, once, at import.
  const bad = execFileSync(process.execPath,
    ['--import', 'tsx', '--eval', "import('./src/memory.ts').then(m => console.log(m.VIEW))"],
    { cwd: root, env: { ...process.env, OPTCHAT_VIEW: 'soon' }, encoding: 'utf8' });
  assert.equal(bad.trim().split('\n').at(-1), '128000');
});
