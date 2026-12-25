import test from 'node:test';
import assert from 'node:assert/strict';
import { formatRepo } from '../src/status.js';

test('formata projeto com commits e alterações', () => {
  const t = formatRepo({ name: 'app', branch: 'main', dirty: 2, commits: ['2026-12-25 a', '2026-12-24 b'] });
  assert.equal(t, '- app (branch main, 2 arquivos alterados sem commit): último commit 2026-12-25 a; antes: 2026-12-24 b');
});

test('formata projeto limpo e sem commits', () => {
  const t = formatRepo({ name: 'novo', branch: 'main', dirty: 0, commits: [] });
  assert.equal(t, '- novo (branch main, sem alterações pendentes): sem commits');
});
