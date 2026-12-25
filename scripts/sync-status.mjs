// Gera o resumo dos repos git de PROJECTS_DIR e grava no Redis (chave projects:status).
// Sem credenciais do Redis, só imprime o que seria enviado.
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { formatRepo } from '../src/status.js';

const ROOT = process.env.PROJECTS_DIR ?? 'd:/_dev';
const EXCLUDE = (process.env.EXCLUDE ?? '').split(',').filter(Boolean);
const git = (dir, ...args) => execFileSync('git', ['-C', dir, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
const lines = (s) => s.split('\n').filter(Boolean);

const repos = readdirSync(ROOT)
  .filter((n) => !EXCLUDE.includes(n) && existsSync(join(ROOT, n, '.git')))
  .map((name) => {
    const dir = join(ROOT, name);
    let commits = [];
    try {
      commits = lines(git(dir, 'log', '-5', '--format=%ad %s', '--date=short')).map((c) => c.slice(0, 100));
    } catch {} // repo sem commits
    try {
      return formatRepo({
        name,
        branch: git(dir, 'branch', '--show-current') || '(detached)',
        dirty: lines(git(dir, 'status', '--porcelain')).length,
        commits,
      });
    } catch {
      console.error(`pulado (git falhou): ${name}`); // ex.: "dubious ownership"
      return null;
    }
  })
  .filter(Boolean);

const text = `Atualizado em ${new Date().toISOString().slice(0, 16).replace('T', ' ')}\n${repos.join('\n')}`;
console.log(text);

if (process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL) {
  const { Redis } = await import('@upstash/redis');
  await Redis.fromEnv().set('projects:status', text);
  console.log(`\nEnviado (${repos.length} projetos).`);
} else {
  console.log('\nSem credenciais do Redis: nada foi enviado.');
}
